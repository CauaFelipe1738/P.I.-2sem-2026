#!/usr/bin/env bash
set -euo pipefail

# Retoma a stack EDULYTICS (RDS + EC2 + Nginx HTTPS sslip.io + S3) em uma nova sessao do AWS Academy Learner Lab.
# Uso:
#   AWS_PROFILE=academy AWS_REGION=us-east-1 bash infra/aws/resume-aws-session.sh
# Opcoes via variaveis de ambiente:
#   EC2_TAG_NAME=edulytics-api  EC2_ID=""  RDS_ID=edulytics-db  BRANCH=develop  # gitleaks:allow
#   ATTACH_EIP=0|1  REBUILD_APP=0|1  SKIP_S3=0|1  SKIP_SMOKE=0|1

AWS_PROFILE="${AWS_PROFILE:-academy}"
AWS_REGION="${AWS_REGION:-us-east-1}"
EC2_TAG_NAME="${EC2_TAG_NAME:-edulytics-api}"
EC2_ID="${EC2_ID:-}"
RDS_ID="${RDS_ID:-edulytics-db}"
S3_BUCKET="${S3_BUCKET:-}"
BRANCH="${BRANCH:-develop}"
ATTACH_EIP="${ATTACH_EIP:-0}"
REBUILD_APP="${REBUILD_APP:-0}"
SKIP_S3="${SKIP_S3:-0}"
SKIP_SMOKE="${SKIP_SMOKE:-0}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

echo "[1/7] Validando credenciais da sessao AWS Academy (profile=${AWS_PROFILE}, region=${AWS_REGION})..."
if ! ACCOUNT_ID="$(aws sts get-caller-identity --profile "${AWS_PROFILE}" --region "${AWS_REGION}" --query 'Account' --output text 2>/dev/null)"; then
  cat >&2 <<EOF
Erro: credenciais expiradas ou ausentes para o perfil '${AWS_PROFILE}'.
No AWS Academy Learner Lab:
  1. Clique em 'Start Lab' e aguarde ficar verde.
  2. Abra 'AWS Details' -> 'AWS CLI: Show'.
  3. Atualize ~/.aws/credentials sob [${AWS_PROFILE}] e execute novamente.
EOF
  exit 1
fi

S3_BUCKET="${S3_BUCKET:-edulytics-frontend-${ACCOUNT_ID}}"
S3_WEBSITE_URL="http://${S3_BUCKET}.s3-website-${AWS_REGION}.amazonaws.com"
echo "  Sessao ativa na conta ${ACCOUNT_ID}"

echo "[2/7] Verificando Amazon RDS (${RDS_ID})..."
RDS_STATUS="$(aws rds describe-db-instances --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
  --db-instance-identifier "${RDS_ID}" --query 'DBInstances[0].DBInstanceStatus' --output text)"
echo "  RDS status atual: ${RDS_STATUS}"
if [[ "${RDS_STATUS}" == "stopped" ]]; then
  echo "  Iniciando RDS ${RDS_ID}..."
  aws rds start-db-instance --profile "${AWS_PROFILE}" --region "${AWS_REGION}" --db-instance-identifier "${RDS_ID}" >/dev/null
fi
if [[ "${RDS_STATUS}" != "available" ]]; then
  echo "  Aguardando RDS ficar available..."
  aws rds wait db-instance-available --profile "${AWS_PROFILE}" --region "${AWS_REGION}" --db-instance-identifier "${RDS_ID}"
fi

echo "[3/7] Verificando Amazon EC2 (${EC2_TAG_NAME})..."
if [[ -z "${EC2_ID}" ]]; then
  EC2_ID="$(aws ec2 describe-instances --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
    --filters "Name=tag:Name,Values=${EC2_TAG_NAME}" "Name=instance-state-name,Values=pending,running,stopping,stopped" \
    --query 'Reservations[0].Instances[0].InstanceId' --output text)"
fi
if [[ -z "${EC2_ID}" || "${EC2_ID}" == "None" ]]; then
  echo "Erro: instancia EC2 '${EC2_TAG_NAME}' nao encontrada na conta ${ACCOUNT_ID}." >&2
  exit 1
fi

EC2_STATE="$(aws ec2 describe-instances --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
  --instance-ids "${EC2_ID}" --query 'Reservations[0].Instances[0].State.Name' --output text)"
echo "  EC2 ${EC2_ID} estado atual: ${EC2_STATE}"
if [[ "${EC2_STATE}" == "stopping" ]]; then
  aws ec2 wait instance-stopped --profile "${AWS_PROFILE}" --region "${AWS_REGION}" --instance-ids "${EC2_ID}"
  EC2_STATE="stopped"
fi
if [[ "${EC2_STATE}" == "stopped" ]]; then
  aws ec2 start-instances --profile "${AWS_PROFILE}" --region "${AWS_REGION}" --instance-ids "${EC2_ID}" >/dev/null
fi
aws ec2 wait instance-running --profile "${AWS_PROFILE}" --region "${AWS_REGION}" --instance-ids "${EC2_ID}"

if [[ "${ATTACH_EIP}" == "1" ]]; then
  EXISTING_EIP="$(aws ec2 describe-addresses --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
    --filters "Name=instance-id,Values=${EC2_ID}" --query 'Addresses[0].PublicIp' --output text || true)"
  if [[ -z "${EXISTING_EIP}" || "${EXISTING_EIP}" == "None" ]]; then
    if ALLOC_ID="$(aws ec2 allocate-address --profile "${AWS_PROFILE}" --region "${AWS_REGION}" --domain vpc --query 'AllocationId' --output text 2>/dev/null)"; then
      aws ec2 associate-address --profile "${AWS_PROFILE}" --region "${AWS_REGION}" --instance-id "${EC2_ID}" --allocation-id "${ALLOC_ID}" >/dev/null
      echo "  Elastic IP associado (${ALLOC_ID})."
    else
      echo "  Aviso: nao foi possivel alocar Elastic IP no AWS Academy; seguindo com IP publico dinamico."
    fi
  fi
fi

PUBLIC_IP="$(aws ec2 describe-instances --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
  --instance-ids "${EC2_ID}" --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)"
APP_DOMAIN="${PUBLIC_IP//./-}.sslip.io"
echo "  EC2 ativa: IP=${PUBLIC_IP} -> https://${APP_DOMAIN}"

echo "[4/7] Aguardando SSM Agent Online em ${EC2_ID}..."
SSM_READY=0
for _ in $(seq 1 36); do
  PING="$(aws ssm describe-instance-information --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
    --filters "Key=InstanceIds,Values=${EC2_ID}" --query 'InstanceInformationList[0].PingStatus' --output text 2>/dev/null || true)"
  if [[ "${PING}" == "Online" ]]; then
    SSM_READY=1
    break
  fi
  sleep 5
done
if [[ "${SSM_READY}" -ne 1 ]]; then
  echo "Erro: SSM Agent nao ficou Online em ${EC2_ID}." >&2
  exit 1
fi

echo "[5/7] Atualizando .env, certificado Let's Encrypt e containers Docker via SSM..."
TMP_SSM_JSON="$(mktemp)"
trap 'rm -f "${TMP_SSM_JSON}"' EXIT

node -e '
const fs = require("fs");
const [outFile, appDomain, s3Url, branch, rebuild] = process.argv.slice(1);
const script = [
  "set -euo pipefail",
  "export HOME=/root",
  "REPO_DIR=/opt/edulytics/repo",
  "AWS_DIR=${REPO_DIR}/infra/aws",
  "ENV_FILE=${AWS_DIR}/.env",
  `APP_DOMAIN=${JSON.stringify(appDomain)}`,
  `S3_URL=${JSON.stringify(s3Url)}`,
  `BRANCH=${JSON.stringify(branch)}`,
  `REBUILD=${JSON.stringify(rebuild)}`,
  "test -f \"$ENV_FILE\"",
  "if [ \"$REBUILD\" = \"1\" ]; then",
  "  git -c safe.directory=\"$REPO_DIR\" -C \"$REPO_DIR\" fetch origin \"$BRANCH\"",
  "  git -c safe.directory=\"$REPO_DIR\" -C \"$REPO_DIR\" checkout -f -B ec2-live FETCH_HEAD",
  "  docker run --rm -v \"${REPO_DIR}:/app\" -w /app -e VITE_API_MODE=http -e VITE_API_URL= node:22-alpine sh -c \"npm ci && npm run build\"",
  "fi",
  "sed -i \"/^APP_DOMAIN=/d\" \"$ENV_FILE\"",
  "sed -i \"/^CORS_ALLOWED_ORIGINS=/d\" \"$ENV_FILE\"",
  "sed -i \"/^CERTBOT_EMAIL=/d\" \"$ENV_FILE\"",
  "{ echo \"APP_DOMAIN=${APP_DOMAIN}\"; echo \"CORS_ALLOWED_ORIGINS=https://${APP_DOMAIN},${S3_URL}\"; echo \"CERTBOT_EMAIL=noreply@${APP_DOMAIN}\"; } >> \"$ENV_FILE\"",
  "chmod 600 \"$ENV_FILE\"",
  "CERT_FILE=/etc/letsencrypt/live/edulytics/fullchain.pem",
  "NEED_CERT=1",
  "if [ -f \"$CERT_FILE\" ] && openssl x509 -in \"$CERT_FILE\" -noout -text 2>/dev/null | grep -q \"DNS:${APP_DOMAIN}\" && openssl x509 -in \"$CERT_FILE\" -noout -checkend 604800 >/dev/null 2>&1; then NEED_CERT=0; fi",
  "if [ \"$NEED_CERT\" -eq 1 ]; then",
  "  docker compose -f \"${AWS_DIR}/docker-compose.ec2.yml\" stop nginx || true",
  "  docker run --rm -p 80:80 -v /etc/letsencrypt:/etc/letsencrypt certbot/certbot certonly --standalone --cert-name edulytics --force-renewal -d \"${APP_DOMAIN}\" --register-unsafely-without-email --agree-tos --non-interactive",
  "fi",
  "cd \"$AWS_DIR\"",
  "if [ \"$REBUILD\" = \"1\" ]; then docker compose -f docker-compose.ec2.yml up -d --build; else docker compose -f docker-compose.ec2.yml up -d; fi",
  "docker compose -f docker-compose.ec2.yml up -d --force-recreate nginx",
  "READY=0; for i in $(seq 1 50); do if curl -fsS \"https://${APP_DOMAIN}/actuator/health\" 2>/dev/null | grep -q '\"UP\"'; then READY=1; break; fi; sleep 4; done",
  "test \"$READY\" -eq 1"
];
fs.writeFileSync(outFile, JSON.stringify({ commands: script, executionTimeout: ["900"] }));
' "${TMP_SSM_JSON}" "${APP_DOMAIN}" "${S3_WEBSITE_URL}" "${BRANCH}" "${REBUILD_APP}"

CMD_ID="$(aws ssm send-command --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
  --instance-ids "${EC2_ID}" --document-name 'AWS-RunShellScript' \
  --comment "Resume AWS session (${APP_DOMAIN})" --timeout-seconds 900 \
  --parameters "file://${TMP_SSM_JSON}" --query 'Command.CommandId' --output text)"
echo "  SSM CommandId=${CMD_ID} aguardando..."

while true; do
  sleep 6
  STATUS="$(aws ssm get-command-invocation --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
    --command-id "${CMD_ID}" --instance-id "${EC2_ID}" --query 'Status' --output text 2>/dev/null || echo 'Pending')"
  case "${STATUS}" in
    Success)
      aws ssm get-command-invocation --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
        --command-id "${CMD_ID}" --instance-id "${EC2_ID}" --query 'StandardOutputContent' --output text
      break
      ;;
    Failed|Cancelled|TimedOut)
      aws ssm get-command-invocation --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
        --command-id "${CMD_ID}" --instance-id "${EC2_ID}" --query '[StandardOutputContent,StandardErrorContent]' --output text >&2
      exit 1
      ;;
  esac
done

if [[ "${SKIP_S3}" != "1" ]]; then
  echo "[6/7] Atualizando bucket S3 (${S3_BUCKET})..."
  if aws s3api head-bucket --profile "${AWS_PROFILE}" --region "${AWS_REGION}" --bucket "${S3_BUCKET}" 2>/dev/null; then
    (cd "${REPO_ROOT}" && VITE_API_URL="https://${APP_DOMAIN}" VITE_API_MODE=http npm run build)
    aws s3 sync "${REPO_ROOT}/dist/" "s3://${S3_BUCKET}/" --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
      --delete --exclude "index.html" --cache-control "public, max-age=31536000, immutable"
    aws s3 cp "${REPO_ROOT}/dist/index.html" "s3://${S3_BUCKET}/index.html" --profile "${AWS_PROFILE}" --region "${AWS_REGION}" \
      --cache-control "no-cache, no-store, must-revalidate" --content-type "text/html; charset=utf-8"
  fi
fi

if [[ "${SKIP_SMOKE}" != "1" ]]; then
  echo "[7/7] Executando Smoke Test E2E em https://${APP_DOMAIN}..."
  (cd "${REPO_ROOT}" && CLOUD_API_URL="https://${APP_DOMAIN}" CLOUD_FRONTEND_URL="https://${APP_DOMAIN}" npm run test:smoke:cloud)
fi

echo ""
echo "====================================================================="
echo "  EDULYTICS AWS ONLINE E VALIDADO!"
echo "  Aplicacao Web & API : https://${APP_DOMAIN}"
echo "  Swagger UI          : https://${APP_DOMAIN}/swagger-ui/index.html"
echo "  pgAdmin 4 (HTTPS)   : https://${APP_DOMAIN}/pgadmin/"
echo "  Healthcheck         : https://${APP_DOMAIN}/actuator/health"
echo "  Site Estatico S3    : ${S3_WEBSITE_URL}"
echo "====================================================================="
