# Plano de Execução e Evidências — Projeto Integrador II (EDULYTICS)

> **Escopo temático**: DevOps, Ciência de Dados e Computação em Nuvem  
> **Instituição**: SENAI Gaspar Ricardo Júnior — Sorocaba (SP) · Análise e Desenvolvimento de Sistemas (2026)  
> **Equipe**: Cauã Felipe Carvalho, Guilherme Castro de Oliveira, Guilherme Stecker de Almeida, Johann Arruda Andrade e Kevin Paião Reisauskas  
> **Demanda SAGA SENAI**: `12430` — Sistema de Monitoramento do Desempenho Acadêmico de Estudantes (**EDULYTICS**)

---

## 1. Etapa 1 — Definição do Problema, Usuário, Valor e Escopo

### 1.1 Problema e Usuário Tomador de Decisão
Em muitas instituições de ensino, registros de chamada, notas de avaliações e ocorrências pedagógicas ficam isolados em planilhas distintas, impedindo a identificação antecipada de estudantes em risco de reprovação por falta (corte oficial de **75%**) ou queda de desempenho.
- **Usuário principal**: **Docentes**, que registram aulas, presenças, avaliações, observações e planos de acompanhamento, e tomam decisões baseadas nos indicadores de risco.
- **Usuário secundário**: **Alunos**, que consultam de forma autenticada e isolada suas próprias frequências, médias ponderadas e comentários autorizados (`visivelAluno = true`, LGPD).

### 1.2 Perguntas Respondidas e Valor Esperado
1. Qual é a taxa de frequência por aluno e por turma, considerando `ATRASO` como presença e `FALTA_JUSTIFICADA` como ausência (com justificativa obrigatória)?
2. Qual o percentual de estudantes abaixo do limite mínimo institucional de **75%**?
3. Existe correlação estatística (Pearson *r*) entre assiduidade e média ponderada de notas, e quais alunos apresentam maior **Score de Risco Acadêmico (`0–100`)** para intervenção pedagógica prioritária?

### 1.3 Delimitação de Escopo (v1 vs Fora de Escopo)
- **Escopo principal (v1)**: Fluxo completo integrado de dados sintéticos (CSV/ETL + API REST), banco relacional PostgreSQL/Flyway, backend Spring Boot (`1.1.0`), frontend React 19, esteiras CI/CD GitHub Actions e arquitetura em nuvem AWS.
- **Fora do escopo v1 (`ADR-004`)**: perfil separado de Coordenador, envio real de e-mail SMTP/SES e conexão física com CLPs/sensores industriais reais (extensão opcional permanece desacoplada sem substituir o núcleo de dados, nuvem e DevOps).

---

## 2. Etapa 2 — Dados, Armazenamento e Arquitetura

### 2.1 Origem, Formato, Qualidade e Tratamento dos Dados
- **Fontes**: arquivos CSV sintéticos 100% fictícios em `data/sample/` e `data_science/data/raw/` (com coluna `origem` rastreável) e lançamentos diretos na API `/api/v1` (incluindo importação CSV via `POST /api/v1/importacoes/frequencias`).
- **Validações ETL (`data_science/src/edulytics_ds/etl.py`)**:
  - Conferência de schema e colunas obrigatórias (`validate_csv_schemas`);
  - Validação de datas no padrão ISO `YYYY-MM-DD`;
  - Rejeição de notas fora da faixa `[0, valor_total]`;
  - Bloqueio de presenças/notas duplicadas e chaves estrangeiras órfãs;
  - Exigência de justificativa não vazia quando `status_presenca = FALTA_JUSTIFICADA` (`#133`);
  - Exportação auditável em `rejected/rejeitados.csv`, `etl_report.json` e `etl_execution_log.json`.

### 2.2 Modelo de Dados e Regras de Negócio
- **Banco Relacional**: PostgreSQL 17 (`Amazon RDS` em nuvem / `postgres:17-alpine` no Docker Compose / H2 `MODE=PostgreSQL` no CI), normalizado até a 3ª Forma Normal (`docs/BANCO_3FN_E_CONSULTAS.md`).
- **Evolução Controlada (Flyway `V1`–`V4` com `ddl-auto=validate`)**:
  - `V1` e `V2`: tabelas acadêmicas, índices, seeds, `visivel_aluno` (`FALSE` por padrão) e `auditoria` LGPD;
  - `V3`: `ON DELETE CASCADE` para frequências ao excluir aula e notas ao excluir avaliação (`#139`);
  - `V4`: constraints `ck_periodo_datas`, `ck_aula_horarios`, `ck_frequencia_falta_justificada`, `ck_comentario_saude_lgpd` e views SQL `vw_frequencia_alunos` e `vw_desempenho_turmas`.
- **Recursos Avançados PostgreSQL**: funções `fn_calcular_frequencia_aluno` e `sp_registrar_auditoria` em `infra/database/04_funcoes_e_procedures_postgres.sql` + script `infra/database/backup_restore.sh`.

### 2.3 Indicadores Analíticos e Limitações
1. **Taxa de Frequência & Corte 75%**: `(PRESENTE + ATRASO) / total_registros × 100`.
2. **Média Ponderada (0–10)**: normalização `(nota / valor_total × 10)` ponderada pelo peso de cada avaliação.
3. **Correlação de Pearson (*r*)**: associação linear entre frequência e nota por estudante (retorna `null` em variância nula).
4. **Score Explicável de Risco (`0–100`)**: soma ponderada de déficit de frequência (até 50 pts), déficit de nota (até 35 pts) e ocorrências `ATENCAO`/`NEGATIVO` (até 15 pts), classificada em `BAIXO`, `MEDIO` e `ALTO`.
5. **Aderência de Aulas (`%`)**: percentual de aulas `REALIZADA` frente às aulas não canceladas por turma e por mês.
- **Limitações**: base sintética de demonstração com amostragem reduzida; o score orienta a atenção humana docente e nunca decide reprovação automaticamente (`data_science/README.md`).

### 2.4 Fluxo da Solução e Nuvem AWS
- **Fluxo mínimo**: `CSVs / UI Docente` → `ETL / Validação (/api/v1 + Python)` → `PostgreSQL (Flyway V1–V4)` → `Analytics / Indicadores (75%, Pearson, Risco)` → `Frontend React + Swagger` → `AWS (S3/CloudFront HTTPS + EC2 Nginx/Docker + RDS)` → `Logs SLF4J, Actuator e Auditoria LGPD`.
- **Variáveis de ambiente e segredos**: 100% externalizados (`.env.example`, sem credenciais no Git). Consulte `docs/decisoes/ADR-002-estrategia-nuvem-aws.md` e `docs/REDES_ARQUITETURA.md`.

---

## 3. Etapa 3 & Etapa 4 — Implementação, Versionamento e Entrega Automatizada

### 3.1 Segurança e Conformidade LGPD
- Autenticação JWT stateless (`HS256`) + BCrypt (`cost 10`) e RBAC estrito (`PROFESSOR` vs `ALUNO`).
- Proteção LGPD em 3 camadas para comentários de `SAUDE`: UI oculta visibilidade (`#136`), Backend trava `visivelAluno = false` e Banco garante via `ck_comentario_saude_lgpd`.
- Varredura automatizada contra vazamento de segredos (`DevOps Gate 1`) e `npm audit` em CI.

### 3.2 Esteiras CI/CD (`GitHub Actions`)
1. **`.github/workflows/ci.yml`**: `npm ci`, `npm run lint`, `npm run test:unit`, `npm audit`, `npm run test:integration` (contrato HTTP TCP real), `npm run build`, `npm run test:devops` (Gates 1–7) e job `docker-build-verify` (build real das imagens `Dockerfile.frontend` e `backend_spring/Dockerfile`), publicando artefato `edulytics-frontend-dist-<sha>`.
2. **`.github/workflows/backend-ci.yml`**: JDK 17 + Gradle `./gradlew check bootJar`, validando Flyway `V1`–`V4`, regras de domínio e MockMvc, publicando `edulytics-backend-jar-<sha>`.
3. **`.github/workflows/fullstack-e2e.yml`**: empacota o JAR real do Spring Boot, aguarda `/actuator/health` = `UP` e executa `tests/realBackendE2E.test.js` com os serviços React em HTTP real.
4. **`.github/workflows/data-science-ci.yml`**: executa `ruff check`, `pytest -v data_science/tests`, roda `edulytics_ds.pipeline` sobre `data_science/data/raw` e `data/sample` e publica relatórios e gráficos PNG (`edulytics-data-science-output-<sha>`).

### 3.3 Observabilidade, Versão e Rollback
- Frontend exibe `v1.1.0` no rodapé; API expõe `GET /actuator/health`, `GET /actuator/info` (`1.1.0`) e `GET /actuator/metrics`.
- `RequestLoggingFilter` registra todas as requisições HTTP via SLF4J; `GET /api/v1/auditoria` exibe alterações e importações.
- Procedimentos de investigação de falha e rollback documentados em `docs/DEVOPS_INTEGRACAO.md` e `infra/database/backup_restore.sh`.

---

## 4. Etapa 5 — Checklist Final de Entrega (Guia PI II)

| Status | Critério do Guia | Evidência Verificável no Repositório |
| :---: | --- | --- |
| [x] | `docs/plano-projeto-integrador-ii.pdf` existe, abre e está legível | `docs/plano-projeto-integrador-ii.pdf` (validado em `DevOps Gate 7`) |
| [x] | `README.md` explica instalação, execução, arquitetura e links das evidências | `README.md` |
| [x] | Fonte editável do PDF está versionada e atualizada | `docs/plano-projeto-integrador-ii.md` |
| [x] | Problema, usuário, escopo e critérios de aceite estão definidos | `docs/plano/00-visao-geral.md` e Seção 1 deste plano |
| [x] | Dados possuem origem, formato, validação e tratamento documentados | `docs/DICIONARIO_DADOS_LGPD.md`, `data/sample/`, `etl.py` |
| [x] | Existem pelo menos dois indicadores com fórmula e interpretação | `analytics.py`, `IndicadoresService.java` e `data_science/README.md` |
| [~] | Aplicação ou API acessível e conectada ao armazenamento | Local (`docker-compose.yml`) e S3 (`docs/frontend-s3.md`) prontos; EC2 + RDS na última etapa manual |
| [x] | Pipeline executa build, testes e verificações compatíveis | `.github/workflows/ci.yml`, `backend-ci.yml`, `fullstack-e2e.yml`, `data-science-ci.yml` |
| [x] | Não há credenciais, tokens ou dados sigilosos no repositório | `DevOps Gate 1` em `tests/devops.test.js` |
| [x] | Versão implantada identificável e instrução de recuperação/rollback | `GET /actuator/info`, rodapé `AppShell.jsx`, `docs/DEVOPS_INTEGRACAO.md` |
| [x] | Logs ou métricas permitem investigar uma falha | `RequestLoggingFilter`, `/actuator/metrics`, `etl_execution_log.json` |
| [x] | Equipe consegue demonstrar alteração passando pelo fluxo e roteiro | `docs/ROTEIRO_DEMONSTRACAO_E_RETROSPECTIVA.md` |
| [x] | Escopo opcional não compromete segurança ou fluxo principal | `docs/decisoes/ADR-004-escopo-v1-e-extensao-opcional.md` |
| [x] | Apresentação compara resultados com critérios de aceite | `docs/ROTEIRO_DEMONSTRACAO_E_RETROSPECTIVA.md` |
