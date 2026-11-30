# EDULYTICS — Monitoramento do Desempenho Acadêmico de Estudantes

> Plataforma web voltada ao acompanhamento pedagógico integral de estudantes, reunindo frequência, avaliações, observações comportamentais, planos de acompanhamento e indicadores para apoio à decisão docente, com painel dedicado para consulta estudantil.

[![Demanda SAGA SENAI](https://img.shields.io/badge/SAGA%20SENAI-Demanda%2012430-1767d2)](https://plataforma.gpinovacao.senai.br/plataforma/demandas-da-industria/interna/12430)

---

## 1. Problema Atendido e Público-Alvo

Muitas plataformas educacionais restringem o acompanhamento acadêmico ao registro isolado de notas e faltas. Essa visão limitada dificulta a identificação precoce de dificuldades de aprendizagem, queda gradual de engajamento ou fatores comportamentais e sociais que impactam o desempenho do estudante.

- **Público-alvo principal**: **Docentes** (registro de aulas, chamadas com checklist pedagógico, avaliações/notas, observações qualitativas, planos de acompanhamento e leitura de indicadores).
- **Público-alvo secundário**: **Alunos** (consulta segura e isolada à própria frequência, notas e observações autorizadas para visualização estudantil).

---

## 2. Integrantes e Orientação

- **Instituição**: SENAI Gaspar Ricardo Júnior — Sorocaba (SP), 2026
- **Curso**: Tecnólogo em Análise e Desenvolvimento de Sistemas
- **Integrantes**:
  - Cauã Felipe Carvalho
  - Guilherme Castro de Oliveira
  - Guilherme Stecker de Almeida
  - Johann Arruda Andrade
  - Kevin Paião Reisauskas
- **Orientador (Frameworks Front-End)**: Prof. Deivison Takatu

---

## 3. Tecnologias Utilizadas e Justificativas

| Camada | Tecnologias | Justificativa |
|---|---|---|
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router DOM | Componentização reaproveitável, build rápido, estilização consistente e roteamento SPA com proteção por perfil. |
| **Integração REST** | `fetch` nativo (`apiClient`), JWT Bearer, RFC 7807 (`ProblemDetail`) | Comunicação desacoplada com `/api/v1` sem dependências pesadas, tratamento padronizado de erros e suporte a `AbortController`. |
| **Backend** | Java 17, Spring Boot, Spring Data JPA, Spring Security | API RESTful em camadas (*package-by-feature*), validação robusta e documentação OpenAPI/Swagger. |
| **Banco de Dados** | PostgreSQL 17.11 (Amazon RDS) | Integridade referencial, constraints de domínio e suporte a `JSONB` para trilha de auditoria LGPD e checklists. |
| **Testes** | `node:test` (`npm test`), ESLint, Vite Build | Validação automatizada de cálculos acadêmicos, transporte HTTP, contratos `/api/v1`, regras RBAC e LGPD. |

---

## 4. Funcionalidades Principais (v1)

- **Autenticação JWT e Controle por Perfil (`/login`)**: login integrado a `/api/v1/auth/login`, restauração de sessão em `/api/v1/auth/me` e redirecionamento automático para `Professor` ou `Aluno` (sem perfil Coordenação na v1, conforme issue `#67`).
- **Catálogo e Contexto Acadêmico Global (`/professor/cursos`, `/professor/visao-geral`)**: busca, filtro, ordenação e paginação de cursos, além de seleção persistente de `Curso → Turma → Disciplina` compartilhada entre todas as telas docentes.
- **Aulas e Controle de Frequência (`/professor/frequencia`)**: criação/finalização/cancelamento de aulas e chamada em lote com os 4 status (`PRESENTE`, `AUSENTE`, `FALTA_JUSTIFICADA`, `ATRASO`), justificativa, checklist de aula e observação.
- **Avaliações e Lançamento de Notas (`/professor/avaliacoes`)**: criação e correção de avaliações e lançamento de notas por aluno com validação de intervalo (`0 <= nota <= valorTotal`).
- **Aprendizagem e Planos de Acompanhamento (`/professor/aprendizagem`)**: comentários pedagógicos tipificados (`COMPORTAMENTO`, `DESEMPENHO`, `SAUDE`, `SOCIAL`) com flag LGPD `visivelAluno` (`false` por padrão) e gestão de planos individuais.
- **Indicadores, Predições (Ciência de Dados) e Relatórios (`/professor/desempenho`, `/professor/relatorios`)**: cálculo de taxa de frequência (corte oficial de **75%**, contando `ATRASO` como presença e `FALTA_JUSTIFICADA` como ausência), média ponderada (0–10), **Correlação de Pearson ($r$)**, **Regressão Linear OLS ($R^2$)**, **Nota Projetada**, **Probabilidade Logística de Risco (`1–99%`)**, **Perfil Comportamental** (`ENGAJADO`, `OSCILANTE`, `DESENGAJAMENTO_PROGRESSIVO`), **Tendência** (`ALTA`, `ESTAVEL`, `QUEDA`), **Recomendação Pedagógica**, exportação CSV e impressão PDF.
- **Área do Aluno (`/aluno`)**: painel individual com taxa de frequência, média ponderada, notas, chamadas e somente observações pedagógicas autorizadas (`visivelAluno = true`).

---

## 5. Arquitetura e Modelo de Dados

### 5.1 Fluxo da Solução

```text
Frontend React/Vite (BrowserRouter + AuthContext + AcademicContext + apiClient)
        │  HTTPS / JSON (Authorization: Bearer <JWT> · RFC 7807 ProblemDetail)
        ▼
Backend Spring Boot (/api/v1/*) [ou adaptador Mock /api/v1 em desenvolvimento offline]
        │  JPA / Flyway
        ▼
PostgreSQL 17.11 (Amazon RDS — monitoramento_academico)
```

### 5.2 Diagrama de Entidade-Relacionamento (v1 — atualizado sem `COORDENADOR`, issue `#67`)

```mermaid
erDiagram
  CARGO ||--o{ USUARIO : "classifica"
  USUARIO ||--o{ AUDITORIA : "gera"
  USUARIO ||--o| PROFESSOR : "autentica"
  USUARIO ||--o| ALUNO : "autentica"

  CURSO ||--o{ TURMA : "possui"
  PERIODO ||--o{ TURMA : "vigencia"
  TURMA ||--o{ DISCIPLINA_TURMA : "oferta"
  DISCIPLINA ||--o{ DISCIPLINA_TURMA : "compoe"

  PROFESSOR ||--o{ PROFESSOR_DISCIPLINA_TURMA : "leciona"
  DISCIPLINA_TURMA ||--o{ PROFESSOR_DISCIPLINA_TURMA : "aloca"

  ALUNO ||--o{ MATRICULA : "possui"
  TURMA ||--o{ MATRICULA : "matricula"

  DISCIPLINA_TURMA ||--o{ AULA : "possui"
  PROFESSOR ||--o{ AULA : "ministra"
  AULA ||--o{ FREQUENCIA : "registra"
  ALUNO ||--o{ FREQUENCIA : "tem"

  DISCIPLINA_TURMA ||--o{ AVALIACAO : "aplica"
  PROFESSOR ||--o{ AVALIACAO : "elabora"
  PERIODO ||--o{ AVALIACAO : "pertence"
  AVALIACAO ||--o{ ALUNO_AVALIACAO : "gera"
  ALUNO ||--o{ ALUNO_AVALIACAO : "recebe"

  ALUNO ||--o{ COMENTARIO : "recebe"
  PROFESSOR ||--o{ COMENTARIO : "registra"
  DISCIPLINA_TURMA |o--o{ COMENTARIO : "contextualiza"

  ALUNO ||--o{ PLANO_ACOMPANHAMENTO : "possui"
  PROFESSOR ||--o{ PLANO_ACOMPANHAMENTO : "elabora"
  DISCIPLINA_TURMA |o--o{ PLANO_ACOMPANHAMENTO : "contextualiza"
```

---

## 6. Instalação, Configuração e Execução Local

### Pré-requisitos
- Node.js 20+ e npm
- (Opcional, para integração com API real) Java 17+ e backend Spring Boot em execução

### Passo a Passo

1. **Instale as dependências**:
   ```bash
   npm install
   ```

2. **Modo 100% Local Offline com Mock (sem AWS, sem Java, sem Docker e sem APIs externas)**:
   - Ideal para demonstrações garantidas mesmo sem internet ou com a sessão do AWS Academy pausada.
   - O simulador local (`src/services/mockApiServer.js`) espelha 100% o contrato `/api/v1` e a massa completa do backend (**4 professores, 4 cursos, 5 turmas, 8 disciplinas, 38 alunos, 30 aulas, 15 avaliações, predições OLS/Pearson, gráficos de Ciência de Dados e LGPD**), com persistência em `localStorage`:
   ```bash
   npm run dev:mock       # Inicia servidor local 100% offline (ignora .env)
   npm run build:mock     # Gera bundle estático dist/ 100% standalone offline
   npm run preview:mock   # Compila e serve a versão 100% offline em http://localhost:4173
   ```
   - **Plano B automático em produção/HTTP**: você também pode abrir qualquer ambiente com `?mode=mock` na URL (ex.: `/login?mode=mock`) ou clicar no botão **"Usar Modo Local (Mock)"** exibido automaticamente caso a API/AWS esteja fora do ar. Para retornar à API real, use `?mode=auto` ou o link **"Voltar para API (HTTP)"**.

   > **Credenciais de demonstração (idênticas no modo Mock 100% offline e no backend Spring Boot / RDS)**:
   > - **Professores**: `ana@exemplo.com`, `bruno@exemplo.com`, `camila@exemplo.com`, `rodrigo@exemplo.com` (senha `123456`)
   > - **Alunos (38 ativos)**: `carla@exemplo.com`, `diego@exemplo.com`, `elisa@exemplo.com`, `felipe@exemplo.com`, entre outros (senha `123456`)

3. **Modo Integrado com API HTTP (Local ou AWS)**:
   ```bash
   cp .env.example .env
   ```
   Ajuste `VITE_API_URL` (ex.: `https://<SEU-IP>.sslip.io` ou `http://localhost:8080`) e `VITE_API_MODE=http`, e execute:
   ```bash
   npm run dev:http
   ```
   Antes de subir a stack Docker, defina `PGADMIN_DEFAULT_PASSWORD` no `.env` com uma senha forte e única.

4. **Execute o servidor HTTP local de contrato (opcional, para testar modo `http` sem JVM)**:
   ```bash
   npm run api:mock
   ```

5. **Execute testes unitários, integração HTTP real, quality gates DevOps, lint e build**:
   ```bash
   npm test
   npm run test:devops
   npm run lint
   npm run build
   ```

6. **Ou execute toda a stack via Docker Compose (PostgreSQL + pgAdmin + Backend + Frontend Nginx)**:
   ```bash
   docker compose up --build
   ```
   Localmente, o pgAdmin fica disponível em `http://localhost:5050`. Use `PGADMIN_DEFAULT_EMAIL` e `PGADMIN_DEFAULT_PASSWORD` do `.env` para entrar. Na primeira vez, adicione um servidor PostgreSQL com host `db`, porta `5432` e as credenciais `DB_NAME`, `DB_USERNAME` e `DB_PASSWORD` do `.env`. Para nuvem, defina `PGADMIN_BIND_ADDRESS=0.0.0.0` somente se a porta estiver protegida por um proxy/ingress HTTPS e regras de rede que impeçam acesso direto à porta HTTP do pgAdmin. O pgAdmin é uma ferramenta de administração: alterações feitas diretamente no banco não passam pelas validações ou regras da API.

---

## 7. Documentação Complementar e Entregáveis

- **Plano Oficial PI II (Fonte Editável + PDF)**: [`docs/plano-projeto-integrador-ii.md`](./docs/plano-projeto-integrador-ii.md) · [`docs/plano-projeto-integrador-ii.pdf`](./docs/plano-projeto-integrador-ii.pdf)
- **Registros de Decisões Arquiteturais (ADRs)**: [`docs/decisoes/`](./docs/decisoes/README.md)
- **Normalização 3FN, Views e Consultas SQL**: [`docs/BANCO_3FN_E_CONSULTAS.md`](./docs/BANCO_3FN_E_CONSULTAS.md)
- **Arquitetura de Rede, Protocolos e Escalabilidade**: [`docs/REDES_ARQUITETURA.md`](./docs/REDES_ARQUITETURA.md)
- **Roteiro de Demonstração, Aceite e Retrospectiva**: [`docs/ROTEIRO_DEMONSTRACAO_E_RETROSPECTIVA.md`](./docs/ROTEIRO_DEMONSTRACAO_E_RETROSPECTIVA.md)
- **Amostras CSV Sintéticas (Prontas para Teste)**: [`data/sample/`](./data/sample/README.md)
- **Dicionário de Dados & Governança LGPD**: [`docs/DICIONARIO_DADOS_LGPD.md`](./docs/DICIONARIO_DADOS_LGPD.md)
- **Módulo de Ciência de Dados (ETL, Analytics & Gráficos)**: [`data_science/README.md`](./data_science/README.md)
- **Documentação Técnica do Frontend e Integrações**: [`DOCUMENTACAO_TECNICA.md`](./DOCUMENTACAO_TECNICA.md)
- **Integração HTTP, Testes, Logs e Rollback DevOps/CI**: [`docs/DEVOPS_INTEGRACAO.md`](./docs/DEVOPS_INTEGRACAO.md)
- **Planejamento Arquitetural Completo (Banco, Backend, Frontend)**: [`docs/plano/`](./docs/plano/00-visao-geral.md)
- **Relatório Acadêmico (Mini TCC ABNT)**: [`docs/MiniTCC_frontend2026.pdf`](./docs/MiniTCC_frontend2026.pdf)
- **Deploy Estático em Nuvem (Amazon S3)**: [`docs/frontend-s3.md`](./docs/frontend-s3.md)
- **Guia Operacional Completo AWS (EC2/RDS/S3/HTTPS/Rollback)**: [`docs/GUIA_DEPLOY_AWS.md`](./docs/GUIA_DEPLOY_AWS.md)
- **Wiki Técnica Estruturada (Arquitetura, Predições DS, Seeder)**: [`docs/wiki/Home.md`](./docs/wiki/Home.md)

---

## 8. Mapa Rastreável de Evidências (Projeto Integrador II)

| Dimensão | O que é comprovado | Onde verificar no repositório |
| --- | --- | --- |
| **Problema e valor** | Escopo v1, usuários, perguntas e critérios de aceite | [`docs/plano-projeto-integrador-ii.md`](./docs/plano-projeto-integrador-ii.md), [`docs/plano/00-visao-geral.md`](./docs/plano/00-visao-geral.md), [`docs/decisoes/ADR-004`](./docs/decisoes/ADR-004-escopo-v1-e-extensao-opcional.md) |
| **Qualidade dos dados** | Datasets com `origem`, validação/limpeza, rejeições, Pearson, risco | [`data/sample/`](./data/sample/README.md), [`data_science/src/edulytics_ds/etl.py`](./data_science/src/edulytics_ds/etl.py), [`analytics.py`](./data_science/src/edulytics_ds/analytics.py) |
| **Banco e 3FN** | Migrações Flyway `V1`–`V4`, constraints LGPD, views, funções e backup | [`V1..V4`](./backend_spring/src/main/resources/db/migration/V4__constraints_e_views_academicas.sql), [`docs/BANCO_3FN_E_CONSULTAS.md`](./docs/BANCO_3FN_E_CONSULTAS.md), [`infra/database/`](./infra/database/04_funcoes_e_procedures_postgres.sql) |
| **Código e testes** | Lint, Ruff, Jest/Node tests, MockMvc, Full-Stack E2E e Pytest | [`tests/`](./tests/realBackendE2E.test.js), [`ApiIntegrationTest.java`](./backend_spring/src/test/java/com/edulytics/backend_spring/integration/ApiIntegrationTest.java), [`test_pipeline.py`](./data_science/tests/test_pipeline.py) |
| **Entrega e nuvem** | Dockerfiles, compose, S3, topologia AWS, artefatos SHA e versão `1.1.0` | [`.github/workflows/`](./.github/workflows/ci.yml), [`docs/frontend-s3.md`](./docs/frontend-s3.md), [`docs/REDES_ARQUITETURA.md`](./docs/REDES_ARQUITETURA.md) |
| **Segurança** | JWT stateless, RBAC, `SAUDE` LGPD em 3 camadas, zero segredos | [`SecurityConfig.java`](./backend_spring/src/main/java/com/edulytics/backend_spring/security/SecurityConfig.java), [`tests/devops.test.js`](./tests/devops.test.js), [`ADR-003`](./docs/decisoes/ADR-003-seguranca-jwt-e-lgpd.md) |
| **Observabilidade** | Logs HTTP SLF4J, `/actuator/health`, `/actuator/info`, métricas e rollback | [`RequestLoggingFilter.java`](./backend_spring/src/main/java/com/edulytics/backend_spring/common/config/RequestLoggingFilter.java), [`docs/DEVOPS_INTEGRACAO.md`](./docs/DEVOPS_INTEGRACAO.md), [`docs/ROTEIRO_DEMONSTRACAO_E_RETROSPECTIVA.md`](./docs/ROTEIRO_DEMONSTRACAO_E_RETROSPECTIVA.md) |

---

## 9. Como Acessar na Nuvem AWS, Arquitetura Explicada, Seeder e Predições

### 9.1 Links Públicos & Credenciais da Aplicação

- **Aplicação Web & API REST `/api/v1` (HTTPS)**: `https://54-87-140-243.sslip.io`
- **Swagger UI / OpenAPI JSON**: `https://54-87-140-243.sslip.io/swagger-ui/index.html` · `https://54-87-140-243.sslip.io/v3/api-docs`
- **pgAdmin 4 HTTPS (banco privado Amazon RDS)**: `https://54-87-140-243.sslip.io/pgadmin/` *(acesso administrativo com credenciais em `.env` na EC2, sem expor porta `5050` ou `5432`)*
- **Healthcheck / Versão**: `https://54-87-140-243.sslip.io/actuator/health` · `https://54-87-140-243.sslip.io/actuator/info`
- **Hospedagem Estática S3**: `http://edulytics-frontend-301771136171.s3-website-us-east-1.amazonaws.com` *(bucket `edulytics-frontend-301771136171`; CloudFront bloqueado por política IAM do AWS Academy Learner Lab)*
- **Credenciais de Demonstração** *(senha `123456` com hash BCrypt)*:
  - **Professores**: `ana@exemplo.com` (`TSI-1A`) ou `bruno@exemplo.com` (`ADS-2B`)
  - **Alunos (`TSI-1A`)**: `carla@exemplo.com`, `diego@exemplo.com`, `elisa@exemplo.com`, `gabriel@exemplo.com`, `helena@exemplo.com`, `igor@exemplo.com`, `juliana@exemplo.com`, `lucas@exemplo.com`
  - **Alunos (`ADS-2B`)**: `felipe@exemplo.com`, `mariana@exemplo.com`, `nicolas@exemplo.com`, `olivia@exemplo.com`, `pedro@exemplo.com`, `rafaela@exemplo.com`, `samuel@exemplo.com`, `thiago@exemplo.com`

### 9.2 Por que esta arquitetura foi escolhida e para que serve cada peça?

| Peça | O que é / Para que serve | Por que está na arquitetura |
| --- | --- | --- |
| **`sslip.io`** | Serviço DNS público gratuito baseado no próprio IP (`54-87-140-243.sslip.io` → `54.87.140.243`). | ACs como Let's Encrypt exigem um nome DNS válido (não emitem TLS padrão para IP puro). `sslip.io` resolve automaticamente sem custo de domínio. |
| **Let's Encrypt / Certbot** | Autoridade certificadora gratuita que emite certificado HTTPS/TLS 1.3. | Garante cadeado válido nos navegadores, protege tokens JWT/LGPD em trânsito e evita bloqueio de *Mixed Content*. |
| **Nginx Reverse Proxy** | Porta de entrada `80 → 443` em [`infra/aws/nginx.ec2.conf`](./infra/aws/nginx.ec2.conf). | Unifica Frontend (`/`), API (`/api/v1/`), Swagger (`/swagger-ui/`) e pgAdmin (`/pgadmin/`) na **mesma origem HTTPS**, mantendo as portas `8080`, `5050` e `5432` fechadas à Internet. |
| **Amazon EC2 (`t3.small`)** | Servidor Linux na VPC rodando containers Docker + `systemd` (`edulytics.service`) + `logrotate`. | Executa backend, proxy TLS e pgAdmin isolados com reinício automático após reboot e retenção de logs por 14 dias. |
| **Amazon RDS PostgreSQL 17** | Banco relacional gerenciado privado (`PubliclyAccessible=false`, `TLSv1.3`, backup 7d + snapshot). | Isola dados em serviço gerenciado; seu Security Group (`sg-edulytics-rds`) aceita porta `5432` **somente** da EC2. |
| **Amazon S3 (SSE-S3)** | Armazenamento estático para `dist/` com policy de leitura pública e ACLs bloqueadas. | Cumpre entrega estática S3; como `cloudfront:*` dá `AccessDenied` no AWS Academy, o Nginx TLS da EC2 entrega a aplicação principal em HTTPS. |
| **Flyway (`V1`–`V5`)** | Controle versionado de schema SQL + índices compostos (`V5`) + constraints LGPD (`V4`). | Reproduz o mesmo esquema validado em H2, Docker local e RDS AWS. |
| **CloudWatch & Gitleaks** | Logs (`/edulytics/ec2/api`), métricas (`HealthUp`, `Http5xxLast5m`), alarmes e scanner CI. | Monitora indisponibilidade/erros `5xx` em produção e impede vazamento acidental de segredos no Git. |

### 9.3 Como o banco é populado (`DevSeedConfig.java` — Seeder) e Predições de Ciência de Dados

- **Seeder Transacional (`DevSeedConfig.java`)**: antes de o Tomcat abrir a porta `8080` (`SmartInitializingSingleton` + `TransactionTemplate`, evitando *race condition*), o backend verifica se `usuario` está vazio e insere atomicamente **2 professores, 16 estudantes ativos, 2 cursos, 2 turmas, 4 disciplinas, 12 aulas, 96 frequências, 6 avaliações, 48 notas, 14 observações pedagógicas/LGPD e 5 planos de acompanhamento**. Novos dados também podem ser carregados via `POST /api/v1/importacoes/frequencias/arquivo` usando [`data/sample/`](./data/sample/README.md).
- **Predições Comportamentais & de Desempenho** *(detalhes em [`docs/wiki/Ciencia-de-Dados-e-Predicoes.md`](./docs/wiki/Ciencia-de-Dados-e-Predicoes.md))*:
  - **Regressão Linear OLS ($\hat{y} = \beta_1 \cdot \text{freq} + \beta_0$) & Correlação de Pearson ($r$)**: modela a relação entre assiduidade e média ponderada na turma.
  - **Nota Projetada (`notaProjetada`)**: combina histórico ponderado (60%), projeção da regressão OLS (40%) e ponderação comportamental (`POSITIVO`/`ATENCAO`/`NEGATIVO`).
  - **Score Explicável (`0–100`), Probabilidade Logística (`1–99%`), Perfil Comportamental (`ENGAJADO` / `OSCILANTE` / `DESENGAJAMENTO_PROGRESSIVO`), Tendência (`ALTA` / `ESTAVEL` / `QUEDA`) e Recomendação Pedagógica**: disponíveis em tempo real no painel docente (`DesempenhoPage.jsx`), em `GET /api/v1/indicadores/analytics` e no pipeline batch Python (`data_science/` + simulador opcional de telemetria [`telemetry.py`](./data_science/src/edulytics_ds/telemetry.py)).
- **Observação AWS Academy Learner Lab**: sessões do laboratório possuem créditos limitados e pausam EC2/RDS automaticamente ao encerrar (podendo alterar o IP público da EC2 e o subdomínio `*.sslip.io`). Para religar toda a stack e atualizar automaticamente `.env`, certificado Let's Encrypt e S3 em uma nova sessão, execute `.\infra\aws\resume-aws-session.ps1` (Windows) ou `bash infra/aws/resume-aws-session.sh` (Linux/macOS), conforme detalhado em [`docs/GUIA_DEPLOY_AWS.md`](./docs/GUIA_DEPLOY_AWS.md).
