# ADR-001 — Arquitetura de Dados, Migrações Flyway e Pipeline ETL Python

- **Data**: 2026-11-29
- **Status**: Aceita

## Contexto
O sistema precisa garantir persistência transacional confiável para a aplicação web (`/api/v1`) e, ao mesmo tempo, demonstrar ingestão de dados CSV com limpeza, tratamento de duplicidades/anomalias, cálculo de indicadores estatísticos (corte de 75%, média ponderada, correlação de Pearson e score explicável de risco) e geração de gráficos e relatórios auditáveis.

## Decisão
1. **Banco relacional único (`PostgreSQL 17` em produção / `H2 MODE=PostgreSQL` no CI)**: esquema normalizado até a 3ª Forma Normal (3FN), gerenciado exclusivamente por migrações versionadas **Flyway** (`V1` a `V4`) com `spring.jpa.hibernate.ddl-auto=validate`.
2. **Processamento analítico em duas frentes sincronizadas**:
   - **Online na API Spring Boot**: endpoint `GET /api/v1/indicadores/analytics` e importação CSV `POST /api/v1/importacoes/frequencias`.
   - **Batch em Python (`data_science/`)**: pipeline CLI (`etl.py` -> `analytics.py` -> `charts.py`) usando exatamente as mesmas regras matemáticas (`ATRASO` = presença, `FALTA_JUSTIFICADA` = ausência com justificativa obrigatória, corte 75% e pesos de risco).
3. **Datasets fictícios padronizados**: versionados em [`data/sample/`](../../data/sample/README.md) e [`data_science/data/raw/`](../../data_science/README.md) com coluna `origem`, casos válidos e casos sujos controlados para comprovar rejeição com motivo explícito.

## Alternativas Descartadas
- Utilizar `hibernate.ddl-auto=update`: descartado por mascarar divergências de schema e não versionar constraints, índices e views SQL.
- Manter apenas planilhas manuais sem camada relacional: descartado por impedir rastreabilidade, integridade referencial e consultas em tempo real.

## Consequências e Riscos
- Qualquer evolução de tabela ou regra de banco requer uma nova migração Flyway (`V5__...`) validada automaticamente no `backend-ci.yml`.
- A paridade matemática entre Python e Java exige testes cobrindo ambos os motores sempre que pesos do score ou regras de presença mudarem.
