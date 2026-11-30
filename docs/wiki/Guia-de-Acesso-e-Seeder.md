# Guia de Acesso e População Automática do Banco (Seeder `DevSeedConfig`)

---

## 1. Endpoints Públicos (AWS Academy `us-east-1`)

- **Aplicação Web & API REST (HTTPS)**: `https://54-87-140-243.sslip.io`
- **Swagger UI (OpenAPI Interativo)**: `https://54-87-140-243.sslip.io/swagger-ui/index.html`
- **Especificação OpenAPI JSON**: `https://54-87-140-243.sslip.io/v3/api-docs`
- **Healthcheck / Versão**: `https://54-87-140-243.sslip.io/actuator/health` · `/actuator/info`
- **pgAdmin 4 HTTPS (RDS Privado)**: `https://54-87-140-243.sslip.io/pgadmin/` *(credenciais de infraestrutura mantidas no `.env` da EC2 e entregues privadamente à equipe)*
- **Amazon S3 (Site Estático)**: `http://edulytics-frontend-301771136171.s3-website-us-east-1.amazonaws.com`

---

## 2. Contas de Demonstração (Aplicação Web / Swagger)

> Senha padrão de demonstração no ambiente de desenvolvimento/apresentação: `123456` (armazenada com hash BCrypt cost 10).

- **Docentes**: `ana@exemplo.com` (`Ana Martins` — turma `TSI-1A`), `bruno@exemplo.com` (`Bruno Almeida` — turma `ADS-2B`)
- **Estudantes (`TSI-1A`)**: `carla@exemplo.com` (engajada), `diego@exemplo.com`, `elisa@exemplo.com` (risco/queda), `gabriel@exemplo.com` (engajado), `helena@exemplo.com` (oscilante), `igor@exemplo.com` (risco alto), `juliana@exemplo.com`, `lucas@exemplo.com` (oscilante)
- **Estudantes (`ADS-2B`)**: `felipe@exemplo.com`, `mariana@exemplo.com` (engajada), `nicolas@exemplo.com` (risco alto), `olivia@exemplo.com`, `pedro@exemplo.com` (risco alto), `rafaela@exemplo.com`, `samuel@exemplo.com` (oscilante), `thiago@exemplo.com` (risco/queda)

---

## 3. Como o Banco é Populado Automaticamente (`DevSeedConfig.java`)

1. Na inicialização da API Spring Boot, o **Flyway** aplica em ordem as migrações `V1` (schema base), `V2` (planos e extensões v1), `V3` (`ON DELETE CASCADE`), `V4` (constraints `CHECK`/LGPD e views SQL) e `V5` (índices compostos `#245`).
2. Antes do servidor Tomcat abrir a porta HTTP (`8080`), o bean `DevSeedConfig` (`@Profile("!prod")`, usando `SmartInitializingSingleton` + `TransactionTemplate` para eliminar *race conditions*) verifica `if (usuarioRepository.count() > 0) return;`.
3. Se o banco estiver vazio, popula automaticamente em uma transação atômica:
   - **2 professores**, **16 alunos ativos** (+ 1 conta inativa `inativo@exemplo.com`), **2 cursos**, **2 períodos letivos**, **2 turmas** (`TSI-1A` e `ADS-2B`), **4 disciplinas**, **12 aulas realizadas**, **96 registros de frequência**, **6 avaliações corrigidas**, **48 notas**, **14 comentários pedagógicos/LGPD** e **5 planos de acompanhamento**.
4. Também é possível realizar cargas incrementais pela interface web ou `POST /api/v1/importacoes/frequencias/arquivo` usando os CSVs prontos em `data/sample/`.
