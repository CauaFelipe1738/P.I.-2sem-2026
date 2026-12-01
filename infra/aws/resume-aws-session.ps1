<#
.SYNOPSIS
  Retoma a stack EDULYTICS (RDS + EC2 + Nginx HTTPS sslip.io + S3) em uma nova sessao do AWS Academy Learner Lab.

.DESCRIPTION
  Quando a sessao de 4h do AWS Academy encerra, a AWS pausa RDS e EC2 e o IP publico dinamico da EC2 muda ao ligar novamente,
  invalidando a URL sslip.io e o certificado Let's Encrypt anteriores. Este script automatiza a recuperacao completa:
    1. Valida a sessao AWS CLI ativa (--profile academy).
    2. Liga o Amazon RDS (edulytics-db) e a Amazon EC2 (edulytics-api) caso estejam parados.
    3. Opcionalmente associa um Elastic IP (-AttachElasticIp) para fixar o dominio sslip.io.
    4. Atualiza APP_DOMAIN e CORS_ALLOWED_ORIGINS no .env da EC2 via AWS SSM (sem precisar abrir SSH porta 22).
    5. Reemite o certificado Let's Encrypt automaticamente se o dominio sslip.io mudou.
    6. Opcionalmente recompila a aplicacao (-RebuildApp), sincroniza o bucket S3 e executa o smoke test E2E.

.EXAMPLE
  .\infra\aws\resume-aws-session.ps1

.EXAMPLE
  .\infra\aws\resume-aws-session.ps1 -Profile academy -RebuildApp -AttachElasticIp
#>
[CmdletBinding()]
param(
  [string]$Profile = 'academy',
  [string]$Region = 'us-east-1',
  [string]$Ec2TagName = 'edulytics-api',
  [string]$Ec2Id = '',
  [string]$RdsId = 'edulytics-db',
  [string]$S3Bucket = '',
  [string]$Branch = 'develop',
  [switch]$AttachElasticIp,
  [switch]$RebuildApp,
  [switch]$SkipS3,
  [switch]$SkipSmokeTest
)

$ErrorActionPreference = 'Stop'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Assert-AwsOk([string]$Step) {
  if ($LASTEXITCODE -ne 0) {
    throw "Falha no AWS CLI ($LASTEXITCODE) durante: $Step"
  }
}

function Invoke-SsmBash([string]$InstanceId, [string]$BashScript, [string]$Comment, [int]$TimeoutSec = 900) {
  $tmpFile = Join-Path ([System.IO.Path]::GetTempPath()) ("edulytics-ssm-" + [guid]::NewGuid().ToString('N') + '.json')
  try {
    $lines = $BashScript -replace "`r`n", "`n" -split "`n"
    $payload = @{
      commands         = $lines
      executionTimeout = @("$TimeoutSec")
    }
    [System.IO.File]::WriteAllText($tmpFile, ($payload | ConvertTo-Json -Depth 5), $utf8NoBom)

    $cmdId = aws ssm send-command `
      --profile $Profile --region $Region `
      --instance-ids $InstanceId `
      --document-name 'AWS-RunShellScript' `
      --comment $Comment `
      --timeout-seconds $TimeoutSec `
      --parameters "file://$tmpFile" `
      --query 'Command.CommandId' --output text
    Assert-AwsOk "ssm send-command ($Comment)"
    Write-Host "  SSM CommandId=$cmdId aguardando conclusao..."

    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while ((Get-Date) -lt $deadline) {
      Start-Sleep -Seconds 6
      $ErrorActionPreference = 'Continue'
      $invRaw = aws ssm get-command-invocation `
        --profile $Profile --region $Region `
        --command-id $cmdId --instance-id $InstanceId `
        --query '{Status:Status,ResponseCode:ResponseCode,Stdout:StandardOutputContent,Stderr:StandardErrorContent}' `
        --output json 2>$null
      $invCode = $LASTEXITCODE
      $ErrorActionPreference = 'Stop'
      if ($invCode -ne 0 -or -not $invRaw) { continue }
      $inv = $invRaw | ConvertFrom-Json
      if ($inv.Status -in @('Success', 'Failed', 'Cancelled', 'TimedOut')) {
        if ($inv.Stdout) { Write-Host $inv.Stdout }
        if ($inv.Stderr) { Write-Host "--- STDERR ---`n$($inv.Stderr)" }
        if ($inv.Status -ne 'Success') {
          throw "Comando SSM falhou ($($inv.Status), exit=$($inv.ResponseCode)): $Comment"
        }
        return $inv
      }
    }
    throw "Timeout aguardando comando SSM $cmdId"
  } finally {
    if (Test-Path $tmpFile) { Remove-Item -Force $tmpFile -ErrorAction SilentlyContinue }
  }
}

Write-Host '[1/7] Validando credenciais da sessao AWS Academy...'
$ErrorActionPreference = 'Continue'
$identityRaw = aws sts get-caller-identity --profile $Profile --region $Region --output json 2>$null
$idExit = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($idExit -ne 0 -or -not $identityRaw) {
  Write-Error @"
Credenciais expiradas ou ausentes para o perfil '$Profile'.
No AWS Academy Learner Lab:
  1. Clique em 'Start Lab' e aguarde o icone verde.
  2. Abra 'AWS Details' -> 'AWS CLI: Show'.
  3. Copie aws_access_key_id, aws_secret_access_key e aws_session_token para ~/.aws/credentials sob [$Profile].
  4. Execute este script novamente.
"@
  exit 1
}

$identity = $identityRaw | ConvertFrom-Json
$accountId = $identity.Account
if (-not $S3Bucket) { $S3Bucket = "edulytics-frontend-$accountId" }
$s3WebsiteUrl = "http://$S3Bucket.s3-website-$Region.amazonaws.com"
Write-Host "  Sessao ativa: Account=$accountId Arn=$($identity.Arn)"

Write-Host "[2/7] Verificando Amazon RDS ($RdsId)..."
$ErrorActionPreference = 'Continue'
$rdsRaw = aws rds describe-db-instances --profile $Profile --region $Region --db-instance-identifier $RdsId --output json 2>$null
$rdsExit = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($rdsExit -ne 0 -or -not $rdsRaw) {
  throw "Instancia RDS '$RdsId' nao encontrada na conta $accountId ($Region). Se voce trocou de conta/lab no AWS Academy, provisione novamente seguindo docs/GUIA_DEPLOY_AWS.md."
}
$rds = ($rdsRaw | ConvertFrom-Json).DBInstances[0]
Write-Host "  RDS atual: Status=$($rds.DBInstanceStatus) Endpoint=$($rds.Endpoint.Address)"
if ($rds.DBInstanceStatus -eq 'stopped') {
  Write-Host '  Iniciando Amazon RDS...'
  aws rds start-db-instance --profile $Profile --region $Region --db-instance-identifier $RdsId | Out-Null
  Assert-AwsOk 'rds start-db-instance'
}
if ($rds.DBInstanceStatus -ne 'available') {
  Write-Host '  Aguardando RDS ficar available (pode levar 2-5 min)...'
  aws rds wait db-instance-available --profile $Profile --region $Region --db-instance-identifier $RdsId
  Assert-AwsOk 'rds wait db-instance-available'
}
$rdsEndpoint = aws rds describe-db-instances --profile $Profile --region $Region --db-instance-identifier $RdsId --query 'DBInstances[0].Endpoint.Address' --output text
Assert-AwsOk 'rds endpoint'
Write-Host "  RDS disponivel: $rdsEndpoint"

Write-Host "[3/7] Verificando Amazon EC2 ($Ec2TagName)..."
if (-not $Ec2Id) {
  $Ec2Id = aws ec2 describe-instances --profile $Profile --region $Region `
    --filters "Name=tag:Name,Values=$Ec2TagName" 'Name=instance-state-name,Values=pending,running,stopping,stopped' `
    --query 'Reservations[0].Instances[0].InstanceId' --output text
  Assert-AwsOk 'describe-instances by tag'
}
if (-not $Ec2Id -or $Ec2Id -eq 'None') {
  throw "Instancia EC2 com tag Name=$Ec2TagName nao encontrada na conta $accountId ($Region). Provisione novamente seguindo docs/GUIA_DEPLOY_AWS.md."
}

$ec2State = aws ec2 describe-instances --profile $Profile --region $Region --instance-ids $Ec2Id --query 'Reservations[0].Instances[0].State.Name' --output text
Assert-AwsOk 'ec2 state'
Write-Host "  EC2 $Ec2Id estado atual: $ec2State"
if ($ec2State -eq 'stopping') {
  aws ec2 wait instance-stopped --profile $Profile --region $Region --instance-ids $Ec2Id
  $ec2State = 'stopped'
}
if ($ec2State -eq 'stopped') {
  Write-Host "  Iniciando EC2 $Ec2Id..."
  aws ec2 start-instances --profile $Profile --region $Region --instance-ids $Ec2Id | Out-Null
  Assert-AwsOk 'ec2 start-instances'
}
aws ec2 wait instance-running --profile $Profile --region $Region --instance-ids $Ec2Id
Assert-AwsOk 'ec2 wait instance-running'

if ($AttachElasticIp) {
  Write-Host '  Verificando/associando Elastic IP para estabilizar o dominio sslip.io...'
  $existingEip = aws ec2 describe-addresses --profile $Profile --region $Region `
    --filters "Name=instance-id,Values=$Ec2Id" --query 'Addresses[0].PublicIp' --output text
  if (-not $existingEip -or $existingEip -eq 'None') {
    $ErrorActionPreference = 'Continue'
    $allocRaw = aws ec2 allocate-address --profile $Profile --region $Region --domain vpc --output json 2>$null
    $allocExit = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($allocExit -eq 0 -and $allocRaw) {
      $alloc = $allocRaw | ConvertFrom-Json
      aws ec2 associate-address --profile $Profile --region $Region --instance-id $Ec2Id --allocation-id $alloc.AllocationId | Out-Null
      Assert-AwsOk 'associate-address'
      Write-Host "  Elastic IP associado: $($alloc.PublicIp)"
    } else {
      Write-Warning 'Nao foi possivel alocar Elastic IP (limite/politica AWS Academy). Seguindo com IP publico atual da EC2.'
    }
  } else {
    Write-Host "  Elastic IP ja associado: $existingEip"
  }
}

$publicIp = aws ec2 describe-instances --profile $Profile --region $Region --instance-ids $Ec2Id --query 'Reservations[0].Instances[0].PublicIpAddress' --output text
Assert-AwsOk 'ec2 public ip'
if (-not $publicIp -or $publicIp -eq 'None') {
  throw "EC2 $Ec2Id esta running mas sem IP publico atribuido."
}
$appDomain = ($publicIp -replace '\.', '-') + '.sslip.io'
Write-Host "  EC2 ativa: IP=$publicIp -> Dominio HTTPS=$appDomain"

Write-Host "[4/7] Aguardando SSM Agent ficar Online em $Ec2Id..."
$ssmReady = $false
for ($i = 0; $i -lt 36; $i++) {
  $ErrorActionPreference = 'Continue'
  $ping = aws ssm describe-instance-information --profile $Profile --region $Region `
    --filters "Key=InstanceIds,Values=$Ec2Id" `
    --query 'InstanceInformationList[0].PingStatus' --output text 2>$null
  $ErrorActionPreference = 'Stop'
  if ($ping -eq 'Online') { $ssmReady = $true; break }
  Start-Sleep -Seconds 5
}
if (-not $ssmReady) {
  throw "SSM Agent da EC2 $Ec2Id nao respondeu Online. Verifique se a role LabInstanceProfile esta anexada e a instancia terminou o boot."
}
Write-Host '  SSM Agent Online!'

Write-Host "[5/7] Atualizando .env, certificado TLS Let's Encrypt e containers Docker na EC2..."
$rebuildFlag = if ($RebuildApp) { '1' } else { '0' }
$remoteTemplate = @'
set -euo pipefail
export HOME=/root
REPO_DIR="/opt/edulytics/repo"
AWS_DIR="${REPO_DIR}/infra/aws"
ENV_FILE="${AWS_DIR}/.env"
APP_DOMAIN="__APP_DOMAIN__"
S3_URL="__S3_URL__"
BRANCH="__BRANCH__"
REBUILD="__REBUILD__"

if [ ! -f "$ENV_FILE" ]; then
  echo "ERRO: $ENV_FILE nao encontrado na EC2. Execute o provisionamento inicial (docs/GUIA_DEPLOY_AWS.md)." >&2
  exit 1
fi

if [ "$REBUILD" = "1" ]; then
  echo "[EC2] Atualizando codigo da branch $BRANCH..."
  git -c safe.directory="$REPO_DIR" -C "$REPO_DIR" fetch origin "$BRANCH"
  git -c safe.directory="$REPO_DIR" -C "$REPO_DIR" checkout -f -B ec2-live FETCH_HEAD
  echo "[EC2] Recompilando frontend SPA em modo HTTP same-origin..."
  docker run --rm -v "${REPO_DIR}:/app" -w /app -e VITE_API_MODE=http -e VITE_API_URL= node:22-alpine sh -c "npm ci && npm run build"
fi

echo "[EC2] Atualizando APP_DOMAIN e CORS_ALLOWED_ORIGINS em $ENV_FILE..."
sed -i "/^APP_DOMAIN=/d" "$ENV_FILE"
sed -i "/^CORS_ALLOWED_ORIGINS=/d" "$ENV_FILE"
sed -i "/^CERTBOT_EMAIL=/d" "$ENV_FILE"
{
  echo "APP_DOMAIN=${APP_DOMAIN}"
  echo "CORS_ALLOWED_ORIGINS=https://${APP_DOMAIN},${S3_URL}"
  echo "CERTBOT_EMAIL=noreply@${APP_DOMAIN}"
} >> "$ENV_FILE"
chmod 600 "$ENV_FILE"

CERT_FILE="/etc/letsencrypt/live/edulytics/fullchain.pem"
NEED_CERT=1
if [ -f "$CERT_FILE" ]; then
  if openssl x509 -in "$CERT_FILE" -noout -text 2>/dev/null | grep -q "DNS:${APP_DOMAIN}"; then
    if openssl x509 -in "$CERT_FILE" -noout -checkend 604800 >/dev/null 2>&1; then
      NEED_CERT=0
      echo "[EC2] Certificado Let's Encrypt ja valido para ${APP_DOMAIN}."
    fi
  fi
fi

if [ "$NEED_CERT" -eq 1 ]; then
  echo "[EC2] Emitindo certificado Let's Encrypt para novo dominio ${APP_DOMAIN}..."
  docker compose -f "${AWS_DIR}/docker-compose.ec2.yml" stop nginx || true
  docker run --rm -p 80:80 -v /etc/letsencrypt:/etc/letsencrypt \
    certbot/certbot certonly --standalone \
    --cert-name edulytics \
    --force-renewal \
    -d "${APP_DOMAIN}" \
    --register-unsafely-without-email --agree-tos --non-interactive
fi

echo "[EC2] Subindo stack Docker (backend + pgadmin + nginx)..."
cd "$AWS_DIR"
if [ "$REBUILD" = "1" ]; then
  docker compose -f docker-compose.ec2.yml up -d --build
else
  docker compose -f docker-compose.ec2.yml up -d
fi
docker compose -f docker-compose.ec2.yml up -d --force-recreate nginx

READY=0
for i in $(seq 1 50); do
  if curl -fsS "https://${APP_DOMAIN}/actuator/health" 2>/dev/null | grep -q '"UP"'; then
    READY=1
    echo "[EC2] API HTTPS saudavel na tentativa ${i}!"
    break
  fi
  sleep 4
done

if [ "$READY" -ne 1 ]; then
  docker compose -f docker-compose.ec2.yml logs --tail=80 backend nginx
  exit 1
fi
'@

$remoteScript = $remoteTemplate.
  Replace('__APP_DOMAIN__', $appDomain).
  Replace('__S3_URL__', $s3WebsiteUrl).
  Replace('__BRANCH__', $Branch).
  Replace('__REBUILD__', $rebuildFlag)

Invoke-SsmBash -InstanceId $Ec2Id -BashScript $remoteScript -Comment "Resume AWS session ($appDomain)" -TimeoutSec 900 | Out-Null

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

if (-not $SkipS3) {
  Write-Host "[6/7] Atualizando frontend estatico no bucket S3 ($S3Bucket) apontando para https://$appDomain..."
  $ErrorActionPreference = 'Continue'
  aws s3api head-bucket --profile $Profile --region $Region --bucket $S3Bucket 2>$null
  $bucketExists = ($LASTEXITCODE -eq 0)
  $ErrorActionPreference = 'Stop'
  if ($bucketExists) {
    Push-Location $repoRoot
    try {
      $env:VITE_API_URL = "https://$appDomain"
      $env:VITE_API_MODE = 'http'
      npm.cmd run build
      if ($LASTEXITCODE -ne 0) { throw 'npm run build falhou' }
    } finally {
      Remove-Item Env:VITE_API_URL, Env:VITE_API_MODE -ErrorAction SilentlyContinue
      Pop-Location
    }
    aws s3 sync "$repoRoot\dist" "s3://$S3Bucket/" --profile $Profile --region $Region --delete --exclude 'index.html' --cache-control 'public, max-age=31536000, immutable'
    Assert-AwsOk 's3 sync'
    aws s3 cp "$repoRoot\dist\index.html" "s3://$S3Bucket/index.html" --profile $Profile --region $Region --cache-control 'no-cache, no-store, must-revalidate' --content-type 'text/html; charset=utf-8'
    Assert-AwsOk 's3 cp index.html'
  } else {
    Write-Warning "Bucket S3 '$S3Bucket' nao encontrado; etapa S3 ignorada."
  }
} else {
  Write-Host '[6/7] Sincronizacao S3 ignorada (-SkipS3).'
}

if (-not $SkipSmokeTest) {
  Write-Host "[7/7] Executando Smoke Test E2E na nuvem contra https://$appDomain..."
  Push-Location $repoRoot
  try {
    $env:CLOUD_API_URL = "https://$appDomain"
    $env:CLOUD_FRONTEND_URL = "https://$appDomain"
    npm.cmd run test:smoke:cloud
    if ($LASTEXITCODE -ne 0) { throw 'Smoke test na nuvem falhou.' }
  } finally {
    Remove-Item Env:CLOUD_API_URL, Env:CLOUD_FRONTEND_URL -ErrorAction SilentlyContinue
    Pop-Location
  }
} else {
  Write-Host '[7/7] Smoke test ignorado (-SkipSmokeTest).'
}

Write-Host ''
Write-Host '====================================================================='
Write-Host '  EDULYTICS AWS ONLINE E VALIDADO!'
Write-Host '====================================================================='
Write-Host "  Aplicacao Web & API : https://$appDomain"
Write-Host "  Swagger UI          : https://$appDomain/swagger-ui/index.html"
Write-Host "  pgAdmin 4 (HTTPS)   : https://$appDomain/pgadmin/"
Write-Host "  Healthcheck         : https://$appDomain/actuator/health"
Write-Host "  Site Estatico S3    : $s3WebsiteUrl"
Write-Host '====================================================================='
