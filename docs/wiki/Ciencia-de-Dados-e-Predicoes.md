# Ciência de Dados e Predições Comportamentais & de Desempenho

> O diferencial analítico do **EDULYTICS** está em combinar dados quantitativos (frequência e notas ponderadas) com registros qualitativos comportamentais (`COMPORTAMENTO`, `DESEMPENHO`, `SAUDE`, `SOCIAL`) em **paridade exata** entre Backend Java, Frontend React e Pipeline Python (`data_science/`).

---

## 1. Modelos Estatísticos e Preditivos Implementados

1. **Correlação Linear de Pearson ($r$)**:
   - Mede a associação linear entre taxa de frequência (`%`) e média ponderada (`0–10`) da turma/curso.
2. **Regressão Linear Simples por Mínimos Quadrados Ordinários (OLS)**:
   - Ajusta $\hat{y} = \beta_1 \cdot \text{frequência} + \beta_0$ e calcula o coeficiente de determinação $R^2$, exibindo a equação em tempo real no painel docente (`/professor/desempenho`) e em `analytics_summary.json`.
3. **Nota Projetada (`notaProjetada`, 0.0–10.0)**:
   - Combina desempenho atual (60%) com projeção da regressão OLS dada a assiduidade do estudante (40%), aplicando ajuste comportamental conforme observações pedagógicas positivas (`+0.35`, teto `+0.8`) e de atenção/negativas (`-0.45`, teto `-1.5`).
4. **Score Explicável de Risco (`0–100`) & Probabilidade Logística (`1–99%`)**:
   - Até **50 pts**: déficit de frequência abaixo do corte oficial de **75%** (`ATRASO` conta como presença; `FALTA_JUSTIFICADA` conta como ausência).
   - Até **35 pts**: déficit de média ponderada abaixo de `7.0` (penalidade adicional abaixo de `6.0`).
   - Até **15 pts**: ocorrências comportamentais/pedagógicas `ATENCAO` ou `NEGATIVO`.
   - Probabilidade logística calibrada: $P(\text{risco}) = \frac{100}{1 + e^{-(\text{score} - 45)/14}}$.
5. **Perfil Comportamental, Tendência & Recomendação Pedagógica**:
   - **Perfil Comportamental**: `DESENGAJAMENTO_PROGRESSIVO` (`freq < 75%` ou $\ge 2$ ocorrências de atenção), `OSCILANTE` (`freq < 85%`, `1` ocorrência ou $\ge 2$ atrasos) ou `ENGAJADO`.
   - **Tendência Temporal (`ALTA`, `ESTAVEL`, `QUEDA`)**: compara a nota normalizada mais recente com a avaliação diagnóstica inicial (`|delta| >= 0.5`).
   - **Recomendação Pedagógica**: sugestão acionável automática para o docente abrir plano de acompanhamento, aplicar lista guiada ou indicar monitoria.

---

## 2. Pipeline Batch Python (`data_science/`) & Telemetria (`#219`)

- **Schema Check + ETL Auditável (`etl.py`)**: valida encoding UTF-8 e colunas obrigatórias antes de ingerir CSVs (`data_science/data/raw/` ou extração TLS direta do Amazon RDS via `infra/aws/run-analytics-cloud.sh`), segregando inválidos em `rejeitados.csv` e gravando métricas em `etl_execution_log.json`.
- **Visualizações PNG (`charts.py`)**: gera `frequencia_por_turma.png`, `correlacao_frequencia_nota.png` e `distribuicao_risco.png`.
- **Simulador de Telemetria (`telemetry.py`, `#219`)**: estima ocupação de sala (`%`), temperatura média (`°C`) e índice de conforto térmico (`ADEQUADO`/`ATENCAO`/`DESCONFORTAVEL`) de forma determinística e desacoplada de sensores físicos.
