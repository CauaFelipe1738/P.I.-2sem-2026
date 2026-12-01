"""Simulador opcional de telemetria de sala de aula (ocupação e conforto térmico) (#219)."""

from __future__ import annotations

import random
from typing import Any

import pandas as pd


def simular_telemetria_salas(
    turmas_df: pd.DataFrame,
    resumo_turmas: list[dict[str, Any]],
    seed: int = 42,
) -> dict[str, Any]:
    """Gera série sintética e determinística de ocupação (%) e temperatura (°C) por turma."""
    rng = random.Random(seed)
    resumo_map = {int(item["turma_id"]): item for item in resumo_turmas}
    leituras: list[dict[str, Any]] = []

    for _, row in turmas_df.iterrows():
        tid = int(row["turma_id"])
        info = resumo_map.get(tid, {})
        base_freq = info.get("taxa_frequencia_media")
        freq_ref = float(base_freq) if base_freq is not None else 75.0
        ocupacao = max(35, min(100, round(freq_ref + rng.uniform(-6.0, 6.0))))
        temperatura_c = round(21.5 + (ocupacao / 100.0) * 3.8 + rng.uniform(-0.6, 0.6), 1)
        if 21.0 <= temperatura_c <= 25.0:
            conforto = "ADEQUADO"
        elif temperatura_c <= 26.5:
            conforto = "ATENCAO"
        else:
            conforto = "DESCONFORTAVEL"

        leituras.append(
            {
                "turma_id": tid,
                "nome_turma": str(row["nome_turma"]),
                "ocupacao_percentual": ocupacao,
                "temperatura_celsius": temperatura_c,
                "indice_conforto": conforto,
                "fonte": "simulador_iot_opcional",
            }
        )

    ocupacoes = [item["ocupacao_percentual"] for item in leituras]
    temps = [item["temperatura_celsius"] for item in leituras]
    return {
        "habilitado": True,
        "observacao": "Dados simulados de IoT/sala para demonstração (#219), sem dependência física no v1.",
        "ocupacao_media_percentual": round(sum(ocupacoes) / len(ocupacoes), 1) if ocupacoes else None,
        "temperatura_media_celsius": round(sum(temps) / len(temps), 1) if temps else None,
        "leituras_por_turma": leituras,
    }
