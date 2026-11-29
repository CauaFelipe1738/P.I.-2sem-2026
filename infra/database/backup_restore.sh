#!/usr/bin/env bash
set -euo pipefail

# Rotina parametrizável de backup e restore lógico PostgreSQL (sem credenciais hardcoded).
# Uso:
#   DB_HOST=localhost DB_PORT=5432 DB_NAME=monitoramento_academico DB_USERNAME=edulytics PGPASSWORD=... ./infra/database/backup_restore.sh backup backups/edulytics.dump
#   DB_HOST=localhost DB_PORT=5432 DB_NAME=monitoramento_academico DB_USERNAME=edulytics PGPASSWORD=... ./infra/database/backup_restore.sh restore backups/edulytics.dump

MODE="${1:-}"
ARCHIVE_FILE="${2:-}"

if [[ -z "${MODE}" || -z "${ARCHIVE_FILE}" ]]; then
  echo "Uso: $0 <backup|restore> <arquivo.dump>" >&2
  exit 1
fi

: "${DB_HOST:?Defina DB_HOST}"
: "${DB_PORT:=5432}"
: "${DB_NAME:?Defina DB_NAME}"
: "${DB_USERNAME:?Defina DB_USERNAME}"
: "${PGPASSWORD:?Defina PGPASSWORD (via variável de ambiente segura)}"

export PGPASSWORD

case "${MODE}" in
  backup)
    mkdir -p "$(dirname "${ARCHIVE_FILE}")"
    pg_dump \
      --host="${DB_HOST}" \
      --port="${DB_PORT}" \
      --username="${DB_USERNAME}" \
      --dbname="${DB_NAME}" \
      --format=custom \
      --no-owner \
      --no-privileges \
      --file="${ARCHIVE_FILE}"
    echo "Backup concluído em: ${ARCHIVE_FILE}"
    ;;
  restore)
    if [[ ! -f "${ARCHIVE_FILE}" ]]; then
      echo "Arquivo não encontrado: ${ARCHIVE_FILE}" >&2
      exit 1
    fi
    pg_restore \
      --host="${DB_HOST}" \
      --port="${DB_PORT}" \
      --username="${DB_USERNAME}" \
      --dbname="${DB_NAME}" \
      --clean \
      --if-exists \
      --no-owner \
      --no-privileges \
      "${ARCHIVE_FILE}"
    echo "Restore concluído a partir de: ${ARCHIVE_FILE}"
    ;;
  *)
    echo "Modo inválido: ${MODE}. Use 'backup' ou 'restore'." >&2
    exit 1
    ;;
esac
