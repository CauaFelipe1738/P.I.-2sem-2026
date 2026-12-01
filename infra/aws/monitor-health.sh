#!/usr/bin/env bash
set -euo pipefail

# Monitoramento basico de disponibilidade (/actuator/health) e deteccao de erros HTTP 5xx na EC2.
# Pode ser agendado via cron a cada 5 minutos:
# */5 * * * * API_URL=https://api.seu-dominio.tld /opt/edulytics/repo/infra/aws/monitor-health.sh

API_URL="${API_URL:-http://127.0.0.1}"
COMPOSE_FILE="${COMPOSE_FILE:-/opt/edulytics/repo/infra/aws/docker-compose.ec2.yml}"
LOG_FILE="${LOG_FILE:-/var/log/edulytics/monitor.log}"
ENABLE_CLOUDWATCH="${ENABLE_CLOUDWATCH:-0}"
AWS_REGION="${AWS_REGION:-us-east-1}"
ALERT_THRESHOLD_5XX="${ALERT_THRESHOLD_5XX:-5}"

TIMESTAMP_UTC="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
mkdir -p "$(dirname "${LOG_FILE}")"

HEALTH_STATUS="DOWN"
HTTP_CODE="$(curl -sS -m 10 -o /tmp/edulytics-health.json -w "%{http_code}" "${API_URL%/}/actuator/health" || echo "000")"
if [[ "${HTTP_CODE}" == "200" ]] && grep -q '"UP"' /tmp/edulytics-health.json 2>/dev/null; then
  HEALTH_STATUS="UP"
fi

ERRORS_5XX=0
if command -v docker >/dev/null 2>&1 && [[ -f "${COMPOSE_FILE}" ]]; then
  RAW_5XX="$( (docker compose -f "${COMPOSE_FILE}" logs --since 5m nginx 2>/dev/null || true) | grep -Ec '" [5][0-9]{2} ' || true )"
  ERRORS_5XX="$(printf '%s' "${RAW_5XX}" | tr -dc '0-9')"
  ERRORS_5XX="${ERRORS_5XX:-0}"
fi

ALERT_FLAG="OK"
if [[ "${HEALTH_STATUS}" != "UP" || "${ERRORS_5XX}" -ge "${ALERT_THRESHOLD_5XX}" ]]; then
  ALERT_FLAG="ALERTA"
fi

echo "${TIMESTAMP_UTC} status=${HEALTH_STATUS} http=${HTTP_CODE} errors_5xx_5m=${ERRORS_5XX} state=${ALERT_FLAG}" >> "${LOG_FILE}"

if [[ "${ENABLE_CLOUDWATCH}" == "1" ]] && command -v aws >/dev/null 2>&1; then
  HEALTH_VAL=0
  [[ "${HEALTH_STATUS}" == "UP" ]] && HEALTH_VAL=1
  aws cloudwatch put-metric-data \
    --region "${AWS_REGION}" \
    --namespace "Edulytics/API" \
    --metric-name "HealthUp" \
    --value "${HEALTH_VAL}" \
    --unit Count >/dev/null || true
  aws cloudwatch put-metric-data \
    --region "${AWS_REGION}" \
    --namespace "Edulytics/API" \
    --metric-name "Http5xxLast5m" \
    --value "${ERRORS_5XX}" \
    --unit Count >/dev/null || true
fi

if [[ "${ALERT_FLAG}" != "OK" ]]; then
  echo "${TIMESTAMP_UTC} [${ALERT_FLAG}] health=${HEALTH_STATUS} http=${HTTP_CODE} errors_5xx_5m=${ERRORS_5XX}" >&2
  exit 1
fi
