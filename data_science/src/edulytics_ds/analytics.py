"""Cálculos de indicadores acadêmicos, correlação estatística e score explicável de risco (#50)."""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

CORTE_PRESENCA_PERCENTUAL = 75
PRESENCA_CONTABILIZADA = {"PRESENTE", "ATRASO"}
CLASSIFICACOES_ALERTA = {"ATENCAO", "NEGATIVO"}


def is_presenca_contabilizada(status_presenca: str) -> bool:
    return str(status_presenca).strip().upper() in PRESENCA_CONTABILIZADA


def calcular_taxa_frequencia(statuses: list[str]) -> int | None:
    if not statuses:
        return None
    presentes = sum(1 for st in statuses if is_presenca_contabilizada(st))
    return round((presentes * 100.0) / len(statuses))


def calcular_media_ponderada(notas_e_pesos: list[tuple[float, float, float]]) -> float | None:
    """Normaliza notas na escala 0-10 a partir de tuplas (nota, valor_total, peso)."""
    soma_ponderada = 0.0
    soma_pesos = 0.0
    for nota, valor_total, peso in notas_e_pesos:
        if valor_total <= 0 or peso <= 0:
            continue
        normalizada = (nota / valor_total) * 10.0
        soma_ponderada += normalizada * peso
        soma_pesos += peso
    if soma_pesos <= 0.0:
        return None
    return round(soma_ponderada / soma_pesos, 1)


def calcular_correlacao_pearson(xs: list[float], ys: list[float]) -> float | None:
    if len(xs) < 2 or len(xs) != len(ys):
        return None
    arr_x = np.asarray(xs, dtype=float)
    arr_y = np.asarray(ys, dtype=float)
    if np.std(arr_x) == 0.0 or np.std(arr_y) == 0.0:
        return None
    r = float(np.corrcoef(arr_x, arr_y)[0, 1])
    if np.isnan(r):
        return None
    return round(r, 2)


def ajustar_regressao_linear(
    xs: list[float],
    ys: list[float],
    pearson_r: float | None = None,
) -> dict[str, Any] | None:
    """Ajusta regressão linear simples (OLS) entre frequência (%) e média ponderada."""
    if len(xs) < 2 or len(xs) != len(ys):
        return None
    arr_x = np.asarray(xs, dtype=float)
    arr_y = np.asarray(ys, dtype=float)
    mean_x = float(np.mean(arr_x))
    mean_y = float(np.mean(arr_y))
    dx = arr_x - mean_x
    den_x = float(np.sum(dx * dx))
    if den_x == 0.0:
        return None
    num = float(np.sum(dx * (arr_y - mean_y)))
    slope_raw = num / den_x
    intercept_raw = mean_y - slope_raw * mean_x
    slope = round(slope_raw, 3)
    intercept = round(intercept_raw, 2)
    r_val = pearson_r if pearson_r is not None else calcular_correlacao_pearson(xs, ys)
    r2 = round(r_val * r_val, 2) if r_val is not None else None
    sinal = " + " if intercept >= 0 else " - "
    equacao = f"nota = {slope:.3f} * freq{sinal}{abs(intercept):.2f}"
    return {
        "inclinacao": slope,
        "intercepto": intercept,
        "r_quadrado": r2,
        "equacao": equacao,
    }


def calcular_risco_estudante(
    taxa_frequencia: int | None,
    media_ponderada: float | None,
    ocorrencias_atencao: int,
    ocorrencias_positivas: int = 0,
    total_atrasos: int = 0,
    regressao: dict[str, Any] | None = None,
    notas_cronologicas: list[float] | None = None,
) -> dict[str, Any]:
    """Calcula score explicável (0-100), nota projetada e predição comportamental."""
    fatores: list[str] = []
    freq_pts = 0
    nota_pts = 0

    if taxa_frequencia is not None and taxa_frequencia < CORTE_PRESENCA_PERCENTUAL:
        deficit = CORTE_PRESENCA_PERCENTUAL - taxa_frequencia
        freq_pts = min(50, round(deficit * 1.5) + (10 if taxa_frequencia < 65 else 0))
        fatores.append(f"Frequência em {taxa_frequencia}% (abaixo do corte de {CORTE_PRESENCA_PERCENTUAL}%)")

    if media_ponderada is not None and media_ponderada < 7.0:
        nota_pts = min(35, round((7.0 - media_ponderada) * 10.0) + (5 if media_ponderada < 6.0 else 0))
        rotulo = "crítica (< 6.0)" if media_ponderada < 6.0 else "abaixo de 7.0"
        fatores.append(f"Média ponderada {rotulo}: {media_ponderada}")

    obs_pts = min(15, round(max(0, ocorrencias_atencao) * 7.5))
    if ocorrencias_atencao > 0:
        fatores.append(f"{ocorrencias_atencao} registro(s) pedagógico(s) de atenção/negativo")

    score = min(100, freq_pts + nota_pts + obs_pts)
    if score >= 55:
        nivel = "ALTO"
    elif score >= 25:
        nivel = "MEDIO"
    else:
        nivel = "BAIXO"

    regressao_pred: float | None = None
    if regressao is not None and taxa_frequencia is not None:
        regressao_pred = max(0.0, min(10.0, regressao["inclinacao"] * taxa_frequencia + regressao["intercepto"]))

    if media_ponderada is not None and regressao_pred is not None:
        nota_base: float | None = 0.60 * media_ponderada + 0.40 * regressao_pred
    elif media_ponderada is not None:
        nota_base = media_ponderada
    else:
        nota_base = regressao_pred

    nota_projetada: float | None = None
    if nota_base is not None:
        ajuste = min(0.8, max(0, ocorrencias_positivas) * 0.35) - min(1.5, max(0, ocorrencias_atencao) * 0.45)
        nota_projetada = round(max(0.0, min(10.0, nota_base + ajuste)), 1)

    probabilidade_risco = max(1, min(99, round(100.0 / (1.0 + math.exp(-(score - 45.0) / 14.0)))))

    if (taxa_frequencia is not None and taxa_frequencia < CORTE_PRESENCA_PERCENTUAL) or ocorrencias_atencao >= 2:
        perfil = "DESENGAJAMENTO_PROGRESSIVO"
    elif (taxa_frequencia is not None and taxa_frequencia < 85) or ocorrencias_atencao == 1 or total_atrasos >= 2:
        perfil = "OSCILANTE"
    else:
        perfil = "ENGAJADO"

    tendencia = "ESTAVEL"
    if notas_cronologicas and len(notas_cronologicas) >= 2:
        delta = notas_cronologicas[-1] - notas_cronologicas[0]
        if delta >= 0.5:
            tendencia = "ALTA"
        elif delta <= -0.5:
            tendencia = "QUEDA"

    if nivel == "ALTO":
        recomendacao = "Abrir plano imediato, contato ativo e tutoria semanal de recuperação."
    elif nivel == "MEDIO" or tendencia == "QUEDA":
        recomendacao = "Acompanhar assiduidade e aplicar lista guiada antes da próxima avaliação."
    else:
        recomendacao = "Manter engajamento e convidar para atividade de extensão ou monitoria."

    return {
        "risk_score": score,
        "nivel_risco": nivel,
        "fatores": fatores,
        "nota_projetada": nota_projetada,
        "probabilidade_risco_percentual": probabilidade_risco,
        "perfil_comportamental": perfil,
        "tendencia_desempenho": tendencia,
        "recomendacao_pedagogica": recomendacao,
    }


def run_analytics(processed_dir: str | Path, output_dir: str | Path | None = None) -> dict[str, Any]:
    """Calcula métricas globais, por turma, por período, correlação de Pearson e ranking de risco."""
    proc_path = Path(processed_dir)
    turmas = pd.read_csv(proc_path / "turmas.csv")
    alunos = pd.read_csv(proc_path / "alunos.csv")
    aulas = pd.read_csv(proc_path / "aulas.csv")
    frequencias = pd.read_csv(proc_path / "frequencias.csv")
    avaliacoes = pd.read_csv(proc_path / "avaliacoes.csv")
    notas = pd.read_csv(proc_path / "notas.csv")
    comentarios = pd.read_csv(proc_path / "comentarios.csv")

    freq_aula = frequencias.merge(aulas[["aula_id", "turma_id", "data_aula"]], on="aula_id", how="left")
    notas_av = notas.merge(
        avaliacoes[["avaliacao_id", "turma_id", "periodo_nome", "data_avaliacao", "valor_total", "peso"]],
        on="avaliacao_id",
        how="left",
    )

    # 1. Coleta métricas base e ajusta regressão linear OLS global
    perfis_base: list[dict[str, Any]] = []
    pearson_x: list[float] = []
    pearson_y: list[float] = []
    turma_nome_map = {int(r["turma_id"]): str(r["nome_turma"]) for _, r in turmas.iterrows()}

    for _, aluno_row in alunos.iterrows():
        aid = int(aluno_row["aluno_id"])
        tid = int(aluno_row["turma_id"])

        st_aluno = freq_aula[freq_aula["aluno_id"] == aid]["status_presenca"].tolist()
        taxa_aluno = calcular_taxa_frequencia(st_aluno)
        atrasos_aluno = sum(1 for st in st_aluno if str(st).strip().upper() == "ATRASO")

        notas_aluno_df = notas_av[notas_av["aluno_id"] == aid].sort_values(by=["data_avaliacao", "avaliacao_id"])
        tuplas_nota = [
            (float(r["nota"]), float(r["valor_total"]), float(r["peso"]))
            for _, r in notas_aluno_df.iterrows()
        ]
        notas_cronologicas = [
            (float(r["nota"]) / float(r["valor_total"])) * 10.0
            for _, r in notas_aluno_df.iterrows()
            if float(r["valor_total"]) > 0
        ]
        media_aluno = calcular_media_ponderada(tuplas_nota)

        if taxa_aluno is not None and media_aluno is not None:
            pearson_x.append(float(taxa_aluno))
            pearson_y.append(float(media_aluno))

        com_aluno = comentarios[comentarios["aluno_id"] == aid]
        cls_upper = com_aluno["classificacao"].astype(str).str.upper()
        occ_atencao = int(cls_upper.isin(CLASSIFICACOES_ALERTA).sum())
        occ_positivas = int((cls_upper == "POSITIVO").sum())

        perfis_base.append(
            {
                "aluno_id": aid,
                "aluno_nome": str(aluno_row["nome_completo"]),
                "turma_id": tid,
                "turma_nome": turma_nome_map.get(tid, ""),
                "taxa_frequencia": taxa_aluno,
                "media_ponderada": media_aluno,
                "ocorrencias_atencao": occ_atencao,
                "ocorrencias_positivas": occ_positivas,
                "total_atrasos": atrasos_aluno,
                "notas_cronologicas": notas_cronologicas,
            }
        )

    pearson_r = calcular_correlacao_pearson(pearson_x, pearson_y)
    regressao_linear = ajustar_regressao_linear(pearson_x, pearson_y, pearson_r)

    alunos_risco: list[dict[str, Any]] = []
    for base in perfis_base:
        risco = calcular_risco_estudante(
            base["taxa_frequencia"],
            base["media_ponderada"],
            base["ocorrencias_atencao"],
            ocorrencias_positivas=base["ocorrencias_positivas"],
            total_atrasos=base["total_atrasos"],
            regressao=regressao_linear,
            notas_cronologicas=base["notas_cronologicas"],
        )
        alunos_risco.append(
            {
                "aluno_id": base["aluno_id"],
                "aluno_nome": base["aluno_nome"],
                "turma_id": base["turma_id"],
                "turma_nome": base["turma_nome"],
                "taxa_frequencia": base["taxa_frequencia"],
                "media_ponderada": base["media_ponderada"],
                "ocorrencias_atencao": base["ocorrencias_atencao"],
                **risco,
            }
        )

    alunos_risco.sort(key=lambda item: (-item["risk_score"], item["aluno_nome"]))

    # Indicadores por turma
    resumo_turmas: list[dict[str, Any]] = []
    for _, turma_row in turmas.iterrows():
        tid = int(turma_row["turma_id"])
        statuses_turma = freq_aula[freq_aula["turma_id"] == tid]["status_presenca"].tolist()
        notas_turma_df = notas_av[notas_av["turma_id"] == tid]
        tuplas_turma = [
            (float(r["nota"]), float(r["valor_total"]), float(r["peso"]))
            for _, r in notas_turma_df.iterrows()
        ]
        alunos_turma = [a for a in alunos_risco if a["turma_id"] == tid and a["taxa_frequencia"] is not None]
        abaixo = sum(1 for a in alunos_turma if a["taxa_frequencia"] < CORTE_PRESENCA_PERCENTUAL)
        pct_abaixo = round((abaixo * 100.0) / len(alunos_turma)) if alunos_turma else None
        aulas_turma_df = aulas[(aulas["turma_id"] == tid) & (aulas["status"].astype(str).str.upper() != "CANCELADA")]
        aulas_realizadas = int((aulas_turma_df["status"].astype(str).str.upper() == "REALIZADA").sum())
        taxa_aderencia = (
            round((aulas_realizadas * 100.0) / len(aulas_turma_df))
            if len(aulas_turma_df) > 0
            else None
        )

        resumo_turmas.append(
            {
                "turma_id": tid,
                "nome_turma": str(turma_row["nome_turma"]),
                "curso_nome": str(turma_row["curso_nome"]),
                "total_alunos": len([a for a in alunos_risco if a["turma_id"] == tid]),
                "taxa_frequencia_media": calcular_taxa_frequencia(statuses_turma),
                "percentual_abaixo_75": pct_abaixo,
                "media_ponderada_notas": calcular_media_ponderada(tuplas_turma),
                "taxa_aderencia_aulas": taxa_aderencia,
            }
        )

    # Indicadores por período
    resumo_periodos: list[dict[str, Any]] = []
    for periodo_nome, grp in notas_av.groupby("periodo_nome"):
        tuplas_p = [
            (float(r["nota"]), float(r["valor_total"]), float(r["peso"]))
            for _, r in grp.iterrows()
        ]
        resumo_periodos.append(
            {
                "periodo_nome": str(periodo_nome),
                "media_ponderada_notas": calcular_media_ponderada(tuplas_p),
                "total_avaliacoes_lancadas": len(grp),
            }
        )

    com_freq = [a for a in alunos_risco if a["taxa_frequencia"] is not None]
    abaixo_global = sum(1 for a in com_freq if a["taxa_frequencia"] < CORTE_PRESENCA_PERCENTUAL)
    distribuicao_risco = {
        "BAIXO": sum(1 for a in alunos_risco if a["nivel_risco"] == "BAIXO"),
        "MEDIO": sum(1 for a in alunos_risco if a["nivel_risco"] == "MEDIO"),
        "ALTO": sum(1 for a in alunos_risco if a["nivel_risco"] == "ALTO"),
    }

    tuplas_globais = [
        (float(r["nota"]), float(r["valor_total"]), float(r["peso"]))
        for _, r in notas_av.iterrows()
    ]

    # Comparativo temporal mensal (aulas e frequência por mês YYYY-MM)
    comparativo_periodos: list[dict[str, Any]] = []
    if not freq_aula.empty and "data_aula" in freq_aula.columns:
        freq_mensal = freq_aula.dropna(subset=["data_aula"]).copy()
        freq_mensal["mes_referencia"] = freq_mensal["data_aula"].astype(str).str.slice(0, 7)
        for mes_ref, grp in sorted(freq_mensal.groupby("mes_referencia"), key=lambda kv: kv[0]):
            aulas_mes = aulas[aulas["data_aula"].astype(str).str.startswith(str(mes_ref))]
            aulas_validas_mes = aulas_mes[aulas_mes["status"].astype(str).str.upper() != "CANCELADA"]
            realizadas_mes = int((aulas_validas_mes["status"].astype(str).str.upper() == "REALIZADA").sum())
            comparativo_periodos.append(
                {
                    "mes_referencia": str(mes_ref),
                    "total_registros_frequencia": len(grp),
                    "taxa_frequencia_media": calcular_taxa_frequencia(grp["status_presenca"].tolist()),
                    "taxa_aderencia_aulas": (
                        round((realizadas_mes * 100.0) / len(aulas_validas_mes))
                        if len(aulas_validas_mes) > 0
                        else None
                    ),
                }
            )

    summary: dict[str, Any] = {
        "corte_presenca_percentual": CORTE_PRESENCA_PERCENTUAL,
        "taxa_frequencia_media_global": calcular_taxa_frequencia(freq_aula["status_presenca"].tolist()),
        "percentual_abaixo_75_global": round((abaixo_global * 100.0) / len(com_freq)) if com_freq else None,
        "media_ponderada_global": calcular_media_ponderada(tuplas_globais),
        "correlacao_pearson_frequencia_nota": pearson_r,
        "regressao_linear": regressao_linear,
        "distribuicao_risco": distribuicao_risco,
        "resumo_por_turma": resumo_turmas,
        "resumo_por_periodo": resumo_periodos,
        "comparativo_periodos": comparativo_periodos,
        "alunos_risco": alunos_risco,
    }

    if output_dir is not None:
        out_path = Path(output_dir)
        out_path.mkdir(parents=True, exist_ok=True)
        (out_path / "analytics_summary.json").write_text(
            json.dumps(summary, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )

    return summary
