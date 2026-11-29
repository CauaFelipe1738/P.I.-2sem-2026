#!/usr/bin/env bash
set -euo pipefail

# Execucao batch do modulo de Ciencia de Dados com dados do Amazon RDS (via psql TLS) ou amostra local.
# Uso dry-run (sem RDS): USE_SAMPLE=1 bash infra/aws/run-analytics-cloud.sh
# Uso RDS: DB_HOST=<rds> DB_NAME=monitoramento_academico DB_USERNAME=monitoramento_app PGPASSWORD=... bash infra/aws/run-analytics-cloud.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
RUN_ID="$(date -u +"%Y%m%dT%H%M%SZ")"
USE_SAMPLE="${USE_SAMPLE:-0}"
OUTPUT_DIR="${OUTPUT_DIR:-${REPO_ROOT}/data_science/data/output/cloud-${RUN_ID}}"
TMP_RAW_DIR="$(mktemp -d)"

cleanup() {
  rm -rf "${TMP_RAW_DIR}"
}
trap cleanup EXIT

if [[ "${USE_SAMPLE}" == "1" ]]; then
  RAW_SOURCE="${REPO_ROOT}/data/sample"
  echo "[1/2] Modo amostra selecionado: usando ${RAW_SOURCE}"
else
  : "${DB_HOST:?Defina DB_HOST (endpoint privado do Amazon RDS) ou use USE_SAMPLE=1}"
  : "${DB_NAME:=monitoramento_academico}"
  : "${DB_USERNAME:?Defina DB_USERNAME}"
  : "${PGPASSWORD:?Defina PGPASSWORD}"
  export PGPASSWORD PGSSLMODE="${PGSSLMODE:-require}"

  echo "[1/2] Exportando visao analitica do Amazon RDS (${DB_HOST}/${DB_NAME}) via TLS..."
  PSQL_BASE=(psql -h "${DB_HOST}" -p "${DB_PORT:-5432}" -U "${DB_USERNAME}" -d "${DB_NAME}" -v ON_ERROR_STOP=1)

  "${PSQL_BASE[@]}" -c "\copy (SELECT t.id AS turma_id, c.nome AS curso_nome, t.nome_turma, p.nome_periodo AS periodo_nome, UPPER(t.turno) AS turno, 'rds_cloud' AS origem FROM turma t JOIN curso c ON c.id = t.curso_id JOIN periodo p ON p.id = t.periodo_id ORDER BY t.id) TO '${TMP_RAW_DIR}/turmas.csv' WITH CSV HEADER"

  "${PSQL_BASE[@]}" -c "\copy (SELECT a.id AS aluno_id, m.turma_id, a.nome_completo, a.matricula AS matricula_escolar, TO_CHAR(a.data_ingresso, 'YYYY-MM-DD') AS data_ingresso, UPPER(m.status) AS status_matricula, 'rds_cloud' AS origem FROM aluno a JOIN matricula m ON m.aluno_id = a.id ORDER BY a.id) TO '${TMP_RAW_DIR}/alunos.csv' WITH CSV HEADER"

  "${PSQL_BASE[@]}" -c "\copy (SELECT au.id AS aula_id, dt.turma_id, d.nome AS disciplina_nome, TO_CHAR(au.data_aula, 'YYYY-MM-DD') AS data_aula, TO_CHAR(au.horario_inicio, 'HH24:MI') AS horario_inicio, TO_CHAR(au.horario_fim, 'HH24:MI') AS horario_fim, UPPER(au.status) AS status, 'rds_cloud' AS origem FROM aula au JOIN disciplina_turma dt ON dt.id = au.disciplina_turma_id JOIN disciplina d ON d.id = dt.disciplina_id ORDER BY au.id) TO '${TMP_RAW_DIR}/aulas.csv' WITH CSV HEADER"

  "${PSQL_BASE[@]}" -c "\copy (SELECT f.id AS frequencia_id, f.aula_id, f.aluno_id, UPPER(f.status_presenca) AS status_presenca, COALESCE(f.justificativa, '') AS justificativa, TO_CHAR(au.data_aula, 'YYYY-MM-DD') AS data_registro, 'rds_cloud' AS origem FROM frequencia f JOIN aula au ON au.id = f.aula_id ORDER BY f.id) TO '${TMP_RAW_DIR}/frequencias.csv' WITH CSV HEADER"

  "${PSQL_BASE[@]}" -c "\copy (SELECT av.id AS avaliacao_id, dt.turma_id, p.nome_periodo AS periodo_nome, d.nome AS disciplina_nome, av.nome_avaliacao, TO_CHAR(av.data_avaliacao, 'YYYY-MM-DD') AS data_avaliacao, av.valor_total, av.peso, 'rds_cloud' AS origem FROM avaliacao av JOIN disciplina_turma dt ON dt.id = av.disciplina_turma_id JOIN disciplina d ON d.id = dt.disciplina_id JOIN periodo p ON p.id = av.periodo_id ORDER BY av.id) TO '${TMP_RAW_DIR}/avaliacoes.csv' WITH CSV HEADER"

  "${PSQL_BASE[@]}" -c "\copy (SELECT aa.id AS nota_id, aa.avaliacao_id, aa.aluno_id, aa.nota, TO_CHAR(av.data_avaliacao, 'YYYY-MM-DD') AS data_registro, 'rds_cloud' AS origem FROM aluno_avaliacao aa JOIN avaliacao av ON av.id = aa.avaliacao_id WHERE aa.nota IS NOT NULL ORDER BY aa.id) TO '${TMP_RAW_DIR}/notas.csv' WITH CSV HEADER"

  "${PSQL_BASE[@]}" -c "\copy (SELECT co.id AS comentario_id, co.aluno_id, dt.turma_id, UPPER(co.tipo) AS tipo, UPPER(co.classificacao) AS classificacao, CASE WHEN co.visivel_aluno THEN 'true' ELSE 'false' END AS visivel_aluno, TO_CHAR(co.data_comentario, 'YYYY-MM-DD') AS data_comentario, 'rds_cloud' AS origem FROM comentario co LEFT JOIN disciplina_turma dt ON dt.id = co.disciplina_turma_id ORDER BY co.id) TO '${TMP_RAW_DIR}/comentarios.csv' WITH CSV HEADER"

  RAW_SOURCE="${TMP_RAW_DIR}"
fi

echo "[2/2] Executando pipeline analitico Python (saida em ${OUTPUT_DIR})..."
PYTHONPATH="${REPO_ROOT}/data_science/src" \
  python3 -m edulytics_ds.pipeline --raw-dir "${RAW_SOURCE}" --output-dir "${OUTPUT_DIR}"

echo "Pipeline batch concluido. Relatorios e graficos gravados em: ${OUTPUT_DIR}"
