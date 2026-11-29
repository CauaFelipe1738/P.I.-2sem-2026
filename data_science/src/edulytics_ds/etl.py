"""Pipeline ETL de ingestão, validação e limpeza dos datasets acadêmicos (#48, #49)."""

from __future__ import annotations

import json
import re
import time
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd

VALID_STATUS_PRESENCA = {"PRESENTE", "AUSENTE", "FALTA_JUSTIFICADA", "ATRASO"}
ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

REQUIRED_COLUMNS: dict[str, set[str]] = {
    "turmas.csv": {"turma_id", "curso_nome", "nome_turma", "periodo_nome", "turno", "origem"},
    "alunos.csv": {"aluno_id", "turma_id", "nome_completo", "matricula_escolar", "data_ingresso", "status_matricula", "origem"},
    "aulas.csv": {"aula_id", "turma_id", "disciplina_nome", "data_aula", "horario_inicio", "horario_fim", "status", "origem"},
    "frequencias.csv": {"frequencia_id", "aula_id", "aluno_id", "status_presenca", "justificativa", "data_registro", "origem"},
    "avaliacoes.csv": {"avaliacao_id", "turma_id", "periodo_nome", "disciplina_nome", "nome_avaliacao", "data_avaliacao", "valor_total", "peso", "origem"},
    "notas.csv": {"nota_id", "avaliacao_id", "aluno_id", "nota", "data_registro", "origem"},
    "comentarios.csv": {"comentario_id", "aluno_id", "turma_id", "tipo", "classificacao", "visivel_aluno", "data_comentario", "origem"},
}


def validate_csv_schemas(raw_dir: str | Path) -> dict[str, list[str]]:
    """Valida existência, encoding UTF-8 e colunas obrigatórias de todos os CSVs de entrada."""
    raw_path = Path(raw_dir)
    schema_summary: dict[str, list[str]] = {}
    for filename, expected_cols in REQUIRED_COLUMNS.items():
        file_path = raw_path / filename
        if not file_path.exists():
            raise FileNotFoundError(f"Arquivo CSV obrigatório ausente: {file_path}")
        df_head = pd.read_csv(file_path, nrows=0, encoding="utf-8")
        present_cols = {str(col).strip() for col in df_head.columns}
        missing = sorted(expected_cols - present_cols)
        if missing:
            raise ValueError(f"Colunas obrigatórias ausentes em {filename}: {', '.join(missing)}")
        schema_summary[filename] = [str(col).strip() for col in df_head.columns]
    return schema_summary


def _parse_iso_date(value: Any) -> bool:
    text = str(value).strip()
    if not ISO_DATE_RE.match(text):
        return False
    parsed = pd.to_datetime(text, format="%Y-%m-%d", errors="coerce")
    return not pd.isna(parsed)


def _clean_frequencias(
    df_raw: pd.DataFrame,
    valid_aula_ids: set[int],
    valid_aluno_ids: set[int],
) -> tuple[pd.DataFrame, list[dict[str, Any]]]:
    valid_rows: list[dict[str, Any]] = []
    rejected: list[dict[str, Any]] = []
    seen_pairs: set[tuple[int, int]] = set()

    for _, row in df_raw.iterrows():
        rec = row.to_dict()
        reasons: list[str] = []

        try:
            aula_id = int(rec["aula_id"])
            aluno_id = int(rec["aluno_id"])
        except (KeyError, TypeError, ValueError):
            rec["tabela"] = "frequencias"
            rec["motivo_rejeicao"] = "ID_INVALIDO"
            rejected.append(rec)
            continue

        if aula_id not in valid_aula_ids:
            reasons.append("FK_AULA_INEXISTENTE")
        if aluno_id not in valid_aluno_ids:
            reasons.append("FK_ALUNO_INEXISTENTE")

        status = str(rec.get("status_presenca", "")).strip().upper()
        justificativa = "" if pd.isna(rec.get("justificativa")) else str(rec.get("justificativa")).strip()
        if status not in VALID_STATUS_PRESENCA:
            reasons.append("STATUS_PRESENCA_INVALIDO")
        elif status == "FALTA_JUSTIFICADA" and not justificativa:
            reasons.append("FALTA_JUSTIFICADA_SEM_JUSTIFICATIVA")

        if not _parse_iso_date(rec.get("data_registro", "")):
            reasons.append("DATA_REGISTRO_INVALIDA")

        if not reasons and (aula_id, aluno_id) in seen_pairs:
            reasons.append("DUPLICIDADE_AULA_ALUNO")

        if reasons:
            rec["tabela"] = "frequencias"
            rec["motivo_rejeicao"] = "|".join(reasons)
            rejected.append(rec)
            continue

        seen_pairs.add((aula_id, aluno_id))
        rec["aula_id"] = aula_id
        rec["aluno_id"] = aluno_id
        rec["status_presenca"] = status
        rec["justificativa"] = justificativa
        valid_rows.append(rec)

    return pd.DataFrame(valid_rows, columns=df_raw.columns), rejected


def _clean_notas(
    df_raw: pd.DataFrame,
    avaliacoes_map: dict[int, float],
    valid_aluno_ids: set[int],
) -> tuple[pd.DataFrame, list[dict[str, Any]]]:
    valid_rows: list[dict[str, Any]] = []
    rejected: list[dict[str, Any]] = []
    seen_pairs: set[tuple[int, int]] = set()

    for _, row in df_raw.iterrows():
        rec = row.to_dict()
        reasons: list[str] = []

        try:
            avaliacao_id = int(rec["avaliacao_id"])
            aluno_id = int(rec["aluno_id"])
            nota = float(rec["nota"])
        except (KeyError, TypeError, ValueError):
            rec["tabela"] = "notas"
            rec["motivo_rejeicao"] = "VALOR_NUMERICO_INVALIDO"
            rejected.append(rec)
            continue

        if avaliacao_id not in avaliacoes_map:
            reasons.append("FK_AVALIACAO_INEXISTENTE")
        if aluno_id not in valid_aluno_ids:
            reasons.append("FK_ALUNO_INEXISTENTE")

        valor_total = avaliacoes_map.get(avaliacao_id)
        if nota < 0:
            reasons.append("NOTA_NEGATIVA")
        elif valor_total is not None and nota > valor_total:
            reasons.append("NOTA_ACIMA_VALOR_TOTAL")

        if not _parse_iso_date(rec.get("data_registro", "")):
            reasons.append("DATA_REGISTRO_INVALIDA")

        if not reasons and (avaliacao_id, aluno_id) in seen_pairs:
            reasons.append("DUPLICIDADE_AVALIACAO_ALUNO")

        if reasons:
            rec["tabela"] = "notas"
            rec["motivo_rejeicao"] = "|".join(reasons)
            rejected.append(rec)
            continue

        seen_pairs.add((avaliacao_id, aluno_id))
        rec["avaliacao_id"] = avaliacao_id
        rec["aluno_id"] = aluno_id
        rec["nota"] = nota
        valid_rows.append(rec)

    return pd.DataFrame(valid_rows, columns=df_raw.columns), rejected


def run_etl(
    raw_dir: str | Path,
    processed_dir: str | Path,
    rejected_dir: str | Path,
    output_dir: str | Path,
) -> dict[str, Any]:
    """Executa carregamento, validação referencial/domínio, deduplicação e geração de relatório ETL."""
    started_at = time.perf_counter()
    raw_path = Path(raw_dir)
    proc_path = Path(processed_dir)
    rej_path = Path(rejected_dir)
    out_path = Path(output_dir)
    for directory in (proc_path, rej_path, out_path):
        directory.mkdir(parents=True, exist_ok=True)

    schema_summary = validate_csv_schemas(raw_path)

    turmas = pd.read_csv(raw_path / "turmas.csv")
    alunos = pd.read_csv(raw_path / "alunos.csv")
    aulas = pd.read_csv(raw_path / "aulas.csv")
    frequencias_raw = pd.read_csv(raw_path / "frequencias.csv")
    avaliacoes = pd.read_csv(raw_path / "avaliacoes.csv")
    notas_raw = pd.read_csv(raw_path / "notas.csv")
    comentarios = pd.read_csv(raw_path / "comentarios.csv")

    valid_turma_ids = set(turmas["turma_id"].astype(int))
    alunos = alunos[alunos["turma_id"].astype(int).isin(valid_turma_ids)].copy()
    valid_aluno_ids = set(alunos["aluno_id"].astype(int))

    aulas = aulas[aulas["turma_id"].astype(int).isin(valid_turma_ids)].copy()
    aulas = aulas[aulas["data_aula"].apply(_parse_iso_date)].copy()
    valid_aula_ids = set(aulas["aula_id"].astype(int))

    avaliacoes = avaliacoes[
        avaliacoes["turma_id"].astype(int).isin(valid_turma_ids)
        & (avaliacoes["valor_total"].astype(float) > 0)
        & (avaliacoes["peso"].astype(float) > 0)
        & avaliacoes["data_avaliacao"].apply(_parse_iso_date)
    ].copy()
    avaliacoes_map = {
        int(r["avaliacao_id"]): float(r["valor_total"])
        for _, r in avaliacoes.iterrows()
    }

    frequencias_clean, rej_freq = _clean_frequencias(frequencias_raw, valid_aula_ids, valid_aluno_ids)
    notas_clean, rej_notas = _clean_notas(notas_raw, avaliacoes_map, valid_aluno_ids)
    comentarios_clean = comentarios[
        comentarios["aluno_id"].astype(int).isin(valid_aluno_ids)
        & comentarios["turma_id"].astype(int).isin(valid_turma_ids)
        & comentarios["data_comentario"].apply(_parse_iso_date)
    ].copy()

    turmas.to_csv(proc_path / "turmas.csv", index=False)
    alunos.to_csv(proc_path / "alunos.csv", index=False)
    aulas.to_csv(proc_path / "aulas.csv", index=False)
    frequencias_clean.to_csv(proc_path / "frequencias.csv", index=False)
    avaliacoes.to_csv(proc_path / "avaliacoes.csv", index=False)
    notas_clean.to_csv(proc_path / "notas.csv", index=False)
    comentarios_clean.to_csv(proc_path / "comentarios.csv", index=False)

    rejeitados = rej_freq + rej_notas
    pd.DataFrame(rejeitados).to_csv(rej_path / "rejeitados.csv", index=False)

    motivos = Counter(item["motivo_rejeicao"] for item in rejeitados)
    report = {
        "frequencias": {
            "lidos": int(len(frequencias_raw)),
            "validos": int(len(frequencias_clean)),
            "rejeitados": int(len(rej_freq)),
        },
        "notas": {
            "lidos": int(len(notas_raw)),
            "validos": int(len(notas_clean)),
            "rejeitados": int(len(rej_notas)),
        },
        "total_lidos": int(len(frequencias_raw) + len(notas_raw)),
        "total_validos": int(len(frequencias_clean) + len(notas_clean)),
        "total_rejeitados": int(len(rejeitados)),
        "motivos": dict(motivos),
    }
    (out_path / "etl_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    duration_ms = round((time.perf_counter() - started_at) * 1000.0, 2)
    execution_log = {
        "executed_at_utc": datetime.now(timezone.utc).isoformat(),
        "duration_ms": duration_ms,
        "raw_dir": str(raw_path),
        "schema_valid": True,
        "arquivos_validados": sorted(schema_summary.keys()),
        "totais_por_tabela": {
            "turmas": int(len(turmas)),
            "alunos": int(len(alunos)),
            "aulas": int(len(aulas)),
            "frequencias_validas": int(len(frequencias_clean)),
            "avaliacoes": int(len(avaliacoes)),
            "notas_validas": int(len(notas_clean)),
            "comentarios_validos": int(len(comentarios_clean)),
        },
        "total_rejeitados": report["total_rejeitados"],
        "rejeicoes_por_motivo": dict(motivos),
    }
    (out_path / "etl_execution_log.json").write_text(
        json.dumps(execution_log, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    return report
