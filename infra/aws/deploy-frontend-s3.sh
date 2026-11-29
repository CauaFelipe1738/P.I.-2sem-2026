#!/usr/bin/env bash
set -euo pipefail

# Build de producao do frontend React/Vite e publicacao no Amazon S3 + invalidacao opcional do CloudFront.

S3_BUCKET="${S3_BUCKET:-monitoramento-academico-frontend-2026}"
AWS_REGION="${AWS_REGION:-us-east-1}"
VITE_API_URL="${VITE_API_URL:-}"
VITE_API_MODE="${VITE_API_MODE:-http}"
CLOUDFRONT_DISTRIBUTION_ID="${CLOUDFRONT_DISTRIBUTION_ID:-}"
ALLOW_HTTP="${ALLOW_HTTP:-0}"

if [[ -z "${VITE_API_URL}" && "${VITE_API_MODE}" == "http" ]]; then
  echo "Aviso: VITE_API_URL vazio; o bundle assumira mesma origem (Nginx Proxy Reverso HTTPS)."
elif [[ -n "${VITE_API_URL}" && "${VITE_API_URL}" != https://* && "${ALLOW_HTTP}" != "1" ]]; then
  echo "Erro: VITE_API_URL deve usar HTTPS em nuvem (${VITE_API_URL}). Defina ALLOW_HTTP=1 apenas em testes controlados." >&2
  exit 1
fi

echo "[1/4] Instalando dependencias limpas e compilando frontend..."
npm ci
VITE_API_URL="${VITE_API_URL}" VITE_API_MODE="${VITE_API_MODE}" npm run build

echo "[2/4] Sincronizando assets estaticos com s3://${S3_BUCKET}..."
aws s3 sync dist/ "s3://${S3_BUCKET}/" \
  --region "${AWS_REGION}" \
  --delete \
  --exclude "index.html" \
  --cache-control "public, max-age=31536000, immutable"

echo "[3/4] Publicando index.html com Cache-Control no-cache para SPA..."
aws s3 cp dist/index.html "s3://${S3_BUCKET}/index.html" \
  --region "${AWS_REGION}" \
  --cache-control "no-cache, no-store, must-revalidate" \
  --content-type "text/html; charset=utf-8"

if [[ -n "${CLOUDFRONT_DISTRIBUTION_ID}" ]]; then
  echo "[4/4] Invalidando cache no CloudFront (${CLOUDFRONT_DISTRIBUTION_ID})..."
  aws cloudfront create-invalidation \
    --distribution-id "${CLOUDFRONT_DISTRIBUTION_ID}" \
    --paths "/*" >/dev/null
else
  echo "[4/4] CLOUDFRONT_DISTRIBUTION_ID nao informado; etapa de invalidacao CDN ignorada."
fi

echo "Deploy do frontend no S3 concluido com sucesso."
