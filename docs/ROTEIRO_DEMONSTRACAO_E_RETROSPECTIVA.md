# Roteiro de Demonstração Ponta a Ponta, Critérios de Aceite e Retrospectiva

> Documento de apoio à **Etapa 5 — Analisar e demonstrar** do guia *Orientação ao aluno para o Projeto Integrador II*.

---

## 1. Roteiro Cronometrado de Demonstração

| Bloco | Tempo | O que demonstrar ao vivo | Evidência / Comando |
| --- | --- | --- | --- |
| **1. Problema & Dados** | 2 min | Apresentar o problema de acompanhamento escolar e os datasets sintéticos (`data/sample/`) com origem e conformidade LGPD. | `data/sample/README.md`, `docs/DICIONARIO_DADOS_LGPD.md` |
| **2. Pipeline ETL & Indicadores** | 3 min | Executar o pipeline Python exibindo limpeza, rejeição de duplicidades/notas inválidas/`FALTA_JUSTIFICADA` sem justificativa, log JSON, Pearson e gráficos PNG. | `PYTHONPATH=data_science/src python -m edulytics_ds.pipeline --raw-dir data/sample --output-dir data_science/data/demo` |
| **3. Fluxo Web & Regras** | 4 min | Logar como Professor (`ana@exemplo.com`): criar aula (`PLANEJADA -> REALIZADA`), registrar chamada (regra `FALTA_JUSTIFICADA`), importar CSV com rejeições, registrar comentário `SAUDE` (bloqueado no painel do aluno `#136`), visualizar `Desempenho` (corte 75%, Pearson, score de risco) e testar `/aluno` (`carla@exemplo.com`). | Aplicação rodando local (`docker compose up`) ou URL AWS |
| **4. DevOps, CI/CD & Erro/Recuperação** | 3 min | Mostrar execução dos 4 workflows no GitHub Actions (lint, testes unitários/contrato/MockMvc/Full-Stack E2E, `pytest`/`ruff`, Docker build, `upload-artifact`), log estruturado `RequestLoggingFilter`, `/actuator/health`, `/actuator/info` e procedimento de rollback. | `.github/workflows/*.yml`, `docs/DEVOPS_INTEGRACAO.md` |

---

## 2. Demonstração de Alteração Passando pelo Fluxo Git/CI e Investigação de Erro

1. **Alteração passando pelas verificações**:
   - Criar branch `feature/...` a partir de `develop`, realizar commit atômico, abrir Pull Request para `develop` e observar os 4 checks (`ci.yml`, `backend-ci.yml`, `fullstack-e2e.yml`, `data-science-ci.yml`) executando automaticamente e gerando artefatos com o SHA do commit.
2. **Demonstração de log de erro e recuperação**:
   - Simular erro de regra de negócio (`422` ao enviar `FALTA_JUSTIFICADA` sem justificativa via API/CSV) ou indisponibilidade controlada do banco:
     - O backend registra no log: `HTTP POST /api/v1/aulas/1/frequencias -> status=422` e responde `ProblemDetail` (RFC 7807).
     - Em caso de falha de serviço (`status=DOWN` em `/actuator/health`), investigar com `docker compose logs --tail=120 backend db` e recuperar ou executar rollback conforme [`docs/DEVOPS_INTEGRACAO.md`](./DEVOPS_INTEGRACAO.md).

---

## 3. Comparação com os Critérios de Aceite (Guia PI II, pág. 2)

| Critério de Aceite do Guia | Status Atual | Comprovação no Repositório |
| --- | --- | --- |
| Importar arquivo CSV válido torna registros disponíveis para consulta | **Atendido** | `POST /api/v1/importacoes/frequencias`, UI em `FrequenciaPage.jsx` e pipeline Python (`etl.py`) |
| Nota inválida, presença duplicada ou falta sem justificativa rejeitada com motivo | **Atendido** | `ImportacaoService.java`, `_clean_frequencias` / `_clean_notas` em `etl.py`, `etl_report.json`, `rejected/rejeitados.csv` |
| Painel permite filtrar por turma e período exibindo >= 2 indicadores calculados | **Atendido** | `DesempenhoPage.jsx` (seletor turma/período letivo/mês + frequência 75%, média ponderada, Pearson, risco e aderência de aulas) |
| Serviço executável seguindo o README e pronto para demonstração em nuvem | **Atendido (local/S3) / EC2+RDS pendente** | `README.md`, `docker-compose.yml`, `docs/frontend-s3.md`; implantação manual EC2+RDS mapeada como última etapa |
| Alteração no código dispara pipeline e testes aprovados geram artefato identificável | **Atendido** | 4 workflows em `.github/workflows/` com `upload-artifact` versionado por `${{ github.sha }}` e `/actuator/info` `1.1.0` |
| Equipe exibe log de erro e explica investigação e recuperação/rollback | **Atendido** | `RequestLoggingFilter`, `etl_execution_log.json`, `GET /api/v1/auditoria` e Seção 5 de `docs/DEVOPS_INTEGRACAO.md` |

---

## 4. Preparação Individual e Retrospectiva da Equipe

- **Domínio individual esperado na banca**: cada integrante deve saber explicar (i) origem/limpeza dos dados em `etl.py` e fórmulas em `analytics.py`, (ii) topologia S3/CloudFront + EC2 + RDS, (iii) o papel de cada um dos 4 pipelines CI/CD e (iv) decisões das ADRs (`docs/decisoes/`).
- **Lições aprendidas (Retrospectiva)**:
  - Padronizar cards do GitHub Project com User Story + Critérios de Aceite + DoD antes de codificar evita retrabalho entre frontend, backend e dados.
  - Automatizar testes E2E reais contra o JAR do Spring Boot (`fullstack-e2e.yml`) detectou divergências sutis de DTO/validação antes da entrega em nuvem.
  - Manter `ddl-auto=validate` com Flyway garantiu zero surpresas entre entidades JPA e o esquema SQL.
- **Próximas melhorias pós-consolidação**:
  1. Concluir provisionamento manual de EC2 + RDS + CloudFront HTTPS na AWS Academy Learner Lab.
  2. Habilitar envio SMTP/SES para recuperação de senha por e-mail.
  3. Explorar extensão opcional de telemetria de sala (`ADR-004`).
