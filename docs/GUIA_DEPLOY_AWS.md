# Guia Operacional Completo de Deploy na AWS (AWS Academy Learner Lab)

> Runbook técnico e operacional do **EDULYTICS** para provisionar, proteger, monitorar, testar ponta a ponta, fazer rollback e desligar a arquitetura em nuvem **S3/CloudFront + EC2 (Docker + Nginx TLS) + Amazon RDS PostgreSQL 17** na região `us-east-1` (`#152`–`#184`).

---

## 1. Visão Arquitetural, Limites do AWS Academy e Estimativa de Custos (`#173`)

### 1.1 Topologia de Produção

```text
Navegador (HTTPS 443)
  ├──► Amazon CloudFront (ou S3 Website Endpoint) ──► SPA React/Vite (dist/)
  └──► Amazon EC2 Nginx (:443 TLS -> :8080 interno) ──► Spring Boot API (/api/v1 + JWT)
                                                             │ JDBC TLS (5432, sslmode=require)
                                                             ▼
                                                    Amazon RDS PostgreSQL 17 (Privado)
```

### 1.2 Estimativa de Custos e Estratégia de Economia (`us-east-1`)

O **AWS Academy Learner Lab** fornece crédito fixo por sessão/disciplina (tipicamente US$ 50–US$ 100) e pausa instâncias quando o laboratório é encerrado, porém **armazenamento EBS/RDS e Elastic IPs ociosos continuam consumindo créditos**.

| Recurso AWS | Configuração Recomendada | Custo Médio por Hora Ativa | Estratégia de Economia |
| --- | --- | --- | --- |
| **Amazon RDS** | `db.t3.micro`, PostgreSQL 17, 20 GiB `gp3`, Single-AZ | ~US$ 0,017/h (+ ~US$ 2,30/mês storage) | Pausar (**Stop**) instância fora das aulas/testes; evitar Multi-AZ |
| **Amazon EC2** | `t3.small` (2 vCPU, 2 GiB RAM — ideal para `gradle bootJar` + Nginx), 20 GiB `gp3`, Amazon Linux 2023 | ~US$ 0,021/h | Pausar (**Stop**) instância ao fim de cada sessão; usar IP elástico apenas se necessário (ou DuckDNS) |
| **Amazon S3 + CloudFront** | Bucket `monitoramento-academico-frontend-2026` (< 50 MB) | < US$ 0,01/mês | Cache longo para `/assets/*` e invalidação sob demanda |
| **Total em Demonstração** | Stack ativa ~20 horas/mês | **< US$ 1,50/mês em computação** | Executar **Stop RDS + Stop EC2** após cada validação |

> **Atenção aos limites do AWS Academy**: IAM customizado (`CreateRole`, `CreatePolicy`), ACM em certas regiões e CloudFront OAC (Origin Access Control) podem ser bloqueados pela política de permissões do Learner Lab (`docs/frontend-s3.md`). Este guia apresenta exatamente os contornos testados usando `LabRole`, **Let's Encrypt** na EC2 e **S3 Website Origin** no CloudFront (ou entrega combinada via Nginx HTTPS).

---

## 2. Segurança, Menor Privilégio e Gestão de Segredos (`#165`, `#166`)

1. **Princípio do Menor Privilégio no AWS Academy (`#166`)**:
   - Utilizar exclusivamente a role pré-aprovada **`LabRole`** quando a instância EC2 precisar publicar métricas no CloudWatch (`monitor-health.sh`) ou sincronizar S3.
   - Nunca gravar `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` ou `AWS_SESSION_TOKEN` em arquivos do repositório ou scripts (`tests/devops.test.js` Gate 1 bloqueia qualquer credencial versionada).
   - No RDS, manter separado o usuário administrativo (`postgres`) do usuário restrito da aplicação (`monitoramento_app`), concedendo apenas permissões no banco `monitoramento_academico`.
2. **Variáveis de ambiente fora do Git (`#165`)**:
   - Na EC2, copiar [`infra/aws/.env.ec2.example`](../infra/aws/.env.ec2.example) para `/opt/edulytics/repo/infra/aws/.env` e restringir leitura:
     ```bash
     chmod 600 /opt/edulytics/repo/infra/aws/.env
     ```
   - Gerar `JWT_SECRET` criptograficamente forte diretamente no servidor:
     ```bash
     openssl rand -base64 48
     ```

---

## 3. Provisionamento do Amazon RDS PostgreSQL 17 (`#155`, `#156`, `#157`, `#170`, `#171`)

### 3.1 Security Groups (Isolamento de VPC)

1. Criar **`sg-edulytics-ec2`**:
   - Inbound: `TCP 80` (`0.0.0.0/0`), `TCP 443` (`0.0.0.0/0`), `TCP 22` (**apenas `Meu IP/32`** da equipe).
2. Criar **`sg-edulytics-rds`**:
   - Inbound: **`TCP 5432`** tendo como **Origem (`Source`) exclusivamente o Security Group `sg-edulytics-ec2`** (nunca `0.0.0.0/0`).

### 3.2 Instância Amazon RDS

1. Console RDS → **Create database** (`Standard create`):
   - Engine: **PostgreSQL 17** (`Free tier` / `Dev/Test`).
   - DB instance identifier: `edulytics-db` | Class: `db.t3.micro`.
   - Storage: `20 GiB gp3` (desmarcar Storage autoscaling se quiser teto rígido).
   - Connectivity: mesma VPC da EC2 | **Public access: `No`** | VPC security group: `sg-edulytics-rds`.
   - Additional configuration:
     - Initial database name: `monitoramento_academico`
     - **Backup retention period**: `7 days` (`#171`)
     - Criptografia em repouso habilitada.

### 3.3 Validação TLS e Estratégia Limpa do Flyway `V1`–`V4` (`#157`, `#170`)

> **Importante**: o backend Spring Boot possui migrações Flyway completas (`V1__schema_inicial.sql` até `V4__constraints_e_views_academicas.sql`) com `spring.jpa.hibernate.ddl-auto=validate` e inicialização automática de usuários com hash BCrypt válido (`DataInitializer`). Se o banco `monitoramento_academico` no RDS tiver tabelas antigas pré-Flyway de experimentos anteriores, execute primeiro um backup (`pg_dump`) e aponte para um schema/banco limpo (ou recrie o database) antes de iniciar a API, evitando erro de baseline do Flyway.

Da instância EC2, teste conectividade TLS com o RDS:

```bash
psql "host=<RDS_ENDPOINT> port=5432 dbname=monitoramento_academico user=postgres sslmode=require" -c "SELECT version();"
```

Crie o usuário dedicado da aplicação (`#166`) caso ainda não exista:

```sql
CREATE USER monitoramento_app WITH PASSWORD '<SENHA_FORTE>';
GRANT ALL PRIVILEGES ON DATABASE monitoramento_academico TO monitoramento_app;
\c monitoramento_academico
GRANT ALL ON SCHEMA public TO monitoramento_app;
```

Ao subir o container `backend` pela primeira vez, o Flyway executará automaticamente `V1`–`V4`, e você pode conferir o histórico via:

```bash
psql "host=<RDS_ENDPOINT> port=5432 dbname=monitoramento_academico user=monitoramento_app sslmode=require" \
  -c "SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;"
```

Para criar **snapshot manual pré-apresentação (`#171`)**: Console RDS → `edulytics-db` → **Actions → Take snapshot** (`edulytics-pre-banca-2026`). Também está disponível backup/restore lógico em [`infra/database/backup_restore.sh`](../infra/database/backup_restore.sh).

---

## 4. Provisionamento da Amazon EC2 + Docker + Nginx HTTPS (`#158`–`#165`, `#180`, `#181`)

### 4.1 Criação da Instância

1. Console EC2 → **Launch instance**:
   - AMI: **Amazon Linux 2023 AMI (64-bit x86)**
   - Instance type: **`t3.small`** (recomendado para compilar o JAR Gradle em container sem falta de RAM; `t3.micro` funciona com swap de 2 GB configurado)
   - Network/Security Group: `sg-edulytics-ec2` | Auto-assign public IP: `Enable`
   - IAM instance profile: `LabRole`
   - Storage: `20 GiB gp3`

### 4.2 Bootstrap Automatizado (`#180`, `#181`)

Conecte via SSH e execute o bootstrap oficial do repositório:

```bash
curl -fsSL https://raw.githubusercontent.com/CauaFelipe1738/P.I.-2sem-2026/develop/infra/aws/ec2-bootstrap.sh -o ec2-bootstrap.sh
sudo bash ec2-bootstrap.sh
```

O script configura automaticamente:
- Docker Engine + Docker Compose v2 + cliente `postgresql` + `git`;
- Serviço `systemd` **`/etc/systemd/system/edulytics.service`** com restart automático após reboot da EC2 (`#181`);
- Rotação e retenção de logs **`/etc/logrotate.d/edulytics`** (14 dias compactados) somado à rotação `json-file` (`10m` x `5`) definida em [`infra/aws/docker-compose.ec2.yml`](../infra/aws/docker-compose.ec2.yml) (`#180`).

### 4.3 Variáveis de Ambiente e Subida Inicial (`#162`, `#163`, `#165`)

1. Copie e preencha `/opt/edulytics/repo/infra/aws/.env` a partir de `.env.ec2.example`:
   ```bash
   cd /opt/edulytics/repo/infra/aws
   cp .env.ec2.example .env
   chmod 600 .env
   nano .env
   ```
   Preencha `DB_URL`, `DB_PASSWORD`, `JWT_SECRET` (`openssl rand -base64 48`), `CORS_ALLOWED_ORIGINS=https://<DOMINIO_FRONTEND>` e `APP_DOMAIN=<DOMINIO_API>`.

2. **DNS para HTTPS (sem custo)**: crie um subdomínio gratuito (ex.: **DuckDNS** apontando para o IP público da EC2) para usar certificado **Let's Encrypt** válido sem aviso no navegador.

3. **Emissão do Certificado TLS (`#160`, `#161`)**:
   - Primeiro, ative temporariamente a configuração HTTP bootstrap para responder o desafio ACME:
     ```bash
     cd /opt/edulytics/repo/infra/aws
     cp nginx.ec2.http-bootstrap.conf nginx.active.conf
     ```
     (Ou suba um container Nginx/Certbot standalone na porta 80 antes de iniciar `edulytics.service`):
     ```bash
     sudo docker run --rm -p 80:80 -v /etc/letsencrypt:/etc/letsencrypt \
       certbot/certbot certonly --standalone \
       --cert-name edulytics \
       -d <DOMINIO_API> \
       --email <EMAIL_EQUIPE> --agree-tos --no-eff-email
     ```
   - Em seguida, inicie toda a stack Docker com TLS ativo (`nginx.ec2.conf`):
     ```bash
     sudo systemctl start edulytics.service
     ```

4. **Validação pública da API (`#164`)**:
   ```bash
   curl -fsS https://<DOMINIO_API>/actuator/health
   curl -fsS https://<DOMINIO_API>/actuator/info
   ```

---

## 5. Publicação do Frontend HTTPS: Amazon S3 + CloudFront (e Opção Nginx) (`#152`–`#154`)

Para eliminar bloqueio de *Mixed Content* entre frontend e API, escolha um dos dois caminhos abaixo:

### Caminho A — Amazon S3 Static Website + CloudFront HTTPS (contornando bloqueio OAC da AWS Academy)

1. No bucket **`monitoramento-academico-frontend-2026`** (`us-east-1`):
   - Ativar **Static website hosting** (`index.html` e Error document `index.html`).
   - Aplicar a política somente leitura [`infra/frontend/s3-bucket-policy.json`](../infra/frontend/s3-bucket-policy.json).
2. No **Amazon CloudFront** → **Create distribution**:
   - **Origin domain**: colar a URL do **S3 Website Endpoint** (ex.: `monitoramento-academico-frontend-2026.s3-website-us-east-1.amazonaws.com`) em vez de selecionar o bucket REST com OAC — isso contorna a restrição de criação de OAC registrada em [`docs/frontend-s3.md`](frontend-s3.md).
   - **Viewer protocol policy**: `Redirect HTTP to HTTPS`.
   - **Custom error responses (`#153`)**: adicionar duas regras para rotas React Router:
     - HTTP Error Code **`403`** → Customize Error Response = Yes → Response Page Path = `/index.html` → HTTP Response Code = **`200`**.
     - HTTP Error Code **`404`** → Customize Error Response = Yes → Response Page Path = `/index.html` → HTTP Response Code = **`200`**.
3. Publicar o build apontando `VITE_API_URL` para a API HTTPS da EC2:
   ```bash
   VITE_API_URL=https://<DOMINIO_API> CLOUDFRONT_DISTRIBUTION_ID=<DIST_ID> \
     bash infra/aws/deploy-frontend-s3.sh
   ```

### Caminho B — Alternativa Unificada HTTPS via Nginx da EC2 (caso CloudFront esteja indisponível na conta)

Se a conta AWS Academy restringir CloudFront, o próprio [`infra/aws/nginx.ec2.conf`](../infra/aws/nginx.ec2.conf) já está pronto para servir `dist/` em **`/`** na mesma origem HTTPS da API `/api/`:
1. Na EC2, compile o frontend sem `VITE_API_URL` (mesma origem):
   ```bash
   cd /opt/edulytics/repo
   npm ci && VITE_API_MODE=http npm run build
   sudo systemctl restart edulytics.service
   ```
2. Configure `CORS_ALLOWED_ORIGINS=https://<DOMINIO_EC2>` no `.env` da EC2.

---

## 6. Logs, Monitoração de Disponibilidade/5xx e Batch Ciência de Dados (`#169`, `#180`, `#183`, `#184`)

### 6.1 Consulta de Logs na EC2 (`#169`)

```bash
cd /opt/edulytics/repo/infra/aws
docker compose -f docker-compose.ec2.yml logs -f --tail=150 backend nginx
cat /var/log/edulytics/monitor.log
```

### 6.2 Monitoramento de Disponibilidade e Alerta HTTP 5xx (`#183`)

Agende no crontab da EC2 (`sudo crontab -e`) o script [`infra/aws/monitor-health.sh`](../infra/aws/monitor-health.sh):

```cron
*/5 * * * * API_URL=https://<DOMINIO_API> ENABLE_CLOUDWATCH=1 /opt/edulytics/repo/infra/aws/monitor-health.sh
```

Ele registra o status `/actuator/health` e a contagem de erros `5xx` dos últimos 5 minutos em `/var/log/edulytics/monitor.log` e publica métricas customizadas `Edulytics/API` (`HealthUp` e `Http5xxLast5m`) no Amazon CloudWatch quando `ENABLE_CLOUDWATCH=1`.

### 6.3 Pipeline Analítico Python em Batch contra o Amazon RDS (`#184`)

Na EC2 (ou via túnel/bastion autorizado na mesma VPC):

```bash
pip install -r /opt/edulytics/repo/data_science/requirements.txt
DB_HOST=<RDS_ENDPOINT> DB_NAME=monitoramento_academico DB_USERNAME=monitoramento_app PGPASSWORD=<SENHA_RDS> \
  bash /opt/edulytics/repo/infra/aws/run-analytics-cloud.sh
```

Para validar o fluxo rapidamente sem RDS conectado:
```bash
USE_SAMPLE=1 bash infra/aws/run-analytics-cloud.sh
```

---

## 7. Runbook Operacional: Inicialização, Smoke Test E2E, Rollback e Desligamento (`#167`, `#168`, `#172`)

### 7.1 Inicialização Rápida e Retomada de Nova Sessão AWS Academy (Antes da Aula / Banca)

> **Por que o link `*.sslip.io` sai do ar ao mudar de sessão no AWS Academy?**
> Ao encerrar o ciclo de 4h do Learner Lab, a AWS pausa automaticamente o **RDS** e a **EC2**. Quando você inicia uma nova sessão (`Start Lab`) e religa a EC2 sem um **Elastic IP** fixo, a instância recebe um **novo IP público** — invalidando o subdomínio `sslip.io` anterior, o `CORS_ALLOWED_ORIGINS` e o certificado Let's Encrypt emitido para o IP antigo.

**Retomada em 1 comando (recomendado — usa AWS SSM, sem precisar abrir porta SSH 22):**

1. No **AWS Academy Learner Lab**, clique em **`Start Lab`** (aguarde o ícone verde), abra **`AWS Details → AWS CLI: Show`** e atualize as credenciais temporárias em `~/.aws/credentials` sob `[academy]`.
2. Execute o script automatizado de retomada:
   - **Windows (PowerShell)**:
     ```powershell
     .\infra\aws\resume-aws-session.ps1
     # Opcional: fixar IP com Elastic IP e recompilar código mais recente:
     .\infra\aws\resume-aws-session.ps1 -AttachElasticIp -RebuildApp
     ```
   - **Linux / macOS / Git Bash**:
     ```bash
     AWS_PROFILE=academy bash infra/aws/resume-aws-session.sh
     # Opcional: ATTACH_EIP=1 REBUILD_APP=1 AWS_PROFILE=academy bash infra/aws/resume-aws-session.sh
     ```
   O script liga o **RDS (`edulytics-db`)** e a **EC2 (`edulytics-api`)**, obtém o novo IP público, atualiza `APP_DOMAIN` e `CORS_ALLOWED_ORIGINS` no `.env` da EC2 via SSM, reemite o certificado **Let's Encrypt** para o novo `<IP>.sslip.io` se necessário, sobe os containers Docker, sincroniza o **S3** e executa o **Smoke Test E2E (`npm run test:smoke:cloud`)**, exibindo todas as URLs HTTPS prontas.

**Alternativa manual (caso prefira via Console/SSH):**
1. Iniciar sessão no **AWS Academy Learner Lab** (`Start Lab`).
2. Se estiverem paradas, iniciar primeiro a instância **RDS (`edulytics-db`)** e depois a **EC2 (`edulytics-api`)**.
3. Caso o IP público da EC2 tenha mudado ao reiniciar, atualizar o IP no registro DNS (ex.: DuckDNS ou novo `<IP>.sslip.io` + Certbot).
4. Conferir que o serviço subiu automaticamente via systemd:
   ```bash
   ssh -i <CHAVE.pem> ec2-user@<IP_EC2> "sudo systemctl status edulytics.service --no-pager"
   ```
5. Executar o **Smoke Test E2E na nuvem (`#172`)** a partir da máquina local ou CI:
   ```bash
   CLOUD_API_URL=https://<DOMINIO_API> CLOUD_FRONTEND_URL=https://<DOMINIO_FRONTEND> \
     npm run test:smoke:cloud
   ```
   O teste valida `/actuator/health`, `/actuator/info`, login JWT do professor, `/api/v1/indicadores/analytics` (corte 75%), login JWT do aluno com filtro LGPD (`visivelAluno === true` em `/api/v1/me/desempenho`) e as rotas SPA do frontend.

### 7.2 Procedimento de Rollback (`#168`)

- **Rollback de Backend / Nginx na EC2**:
  ```bash
  cd /opt/edulytics/repo
  git fetch origin --tags
  git checkout <tag-ou-commit-estavel>
  sudo systemctl reload edulytics.service
  CLOUD_API_URL=https://<DOMINIO_API> npm run test:smoke:cloud
  ```
- **Rollback de Frontend no Amazon S3**:
  ```bash
  git checkout <tag-ou-commit-estavel>
  VITE_API_URL=https://<DOMINIO_API> CLOUDFRONT_DISTRIBUTION_ID=<DIST_ID> \
    bash infra/aws/deploy-frontend-s3.sh
  ```
- **Rollback de Banco no Amazon RDS**:
  - Restaurar o snapshot manual (`Actions → Restore snapshot` no Console RDS) ou restaurar o dump lógico mais recente usando [`infra/database/backup_restore.sh`](../infra/database/backup_restore.sh).

### 7.3 Desligamento Seguro Após Demonstração (`#167`, `#173`)

1. Capturar snapshot final caso tenha inserido dados importantes da banca.
2. Pausar (**Stop**) a instância EC2 no Console AWS.
3. Pausar (**Stop**) a instância Amazon RDS `edulytics-db` no Console AWS (evita consumo contínuo de créditos entre sessões).

---

## 8. Checklist Pós-Deploy para Fechar os Cards Restantes (`#154`, `#182`)

Assim que executar os passos acima no console AWS Academy:
1. Atualizar [`docs/frontend-s3.md`](frontend-s3.md) substituindo `INSERIR_URL_DO_SITE` pela URL HTTPS real e anexando prints em `docs/evidencias/` (`#154`).
2. Atualizar [`README.md`](../README.md) e [`docs/plano-projeto-integrador-ii.md`](plano-projeto-integrador-ii.md) com a URL pública de demonstração (`#182`).
3. Salvar a saída de `npm run test:smoke:cloud` e mover os cards AWS restantes do Kanban para `Done`.

---

## 9. Registro Verificado da Implantação Real na AWS (`us-east-1` — 29/11/2026)

| Recurso / Evidência | Identificador / Valor Verificado | Estado |
| --- | --- | --- |
| **Região / Conta AWS Academy** | `us-east-1` / conta `301771136171` (perfil `academy`, `LabInstanceProfile`) | Ativo |
| **VPC e Security Groups** | `vpc-0fb243699a94708f5` · EC2 `sg-077d75b5b0e659302` (`80/443` público, `22` `/32`) · RDS `sg-0c0bf7f51ce0ffff1` (`5432` somente EC2 SG) | Aplicado |
| **Amazon RDS PostgreSQL** | `edulytics-db` (`db.t3.micro`, PostgreSQL `17.11`, `20 GiB gp3`, `PubliclyAccessible=false`, backup 7 dias, snapshot `edulytics-initial-2026`) | `available` · Flyway `V1`–`V4` `t` · `TLSv1.3` |
| **Amazon EC2 (API + Proxy TLS)** | `i-0fa4892def05b26c3` (`t3.small`, Amazon Linux 2023, IP `54.87.140.243`, systemd `edulytics.service`, logrotate 14d) | `running` · Let's Encrypt válido até `2027-02-27` |
| **URL Pública HTTPS (SPA + API)** | `https://54-87-140-243.sslip.io` (`/actuator/health = UP`, `/actuator/info = 1.1.0`) | `npm run test:smoke:cloud` **6/6 PASS** |
| **Swagger UI & OpenAPI HTTPS** | `https://54-87-140-243.sslip.io/swagger-ui/index.html` e `/v3/api-docs` (`forward-headers-strategy=framework`) | Proxied para `backend:8080` pelo Nginx TLS |
| **pgAdmin 4 HTTPS (RDS TLS)** | `https://54-87-140-243.sslip.io/pgadmin/` (container `edulytics-pgadmin`, servidor `EDULYTICS RDS` pré-registrado via `pgadmin-servers.json`) | Portas `5050` e `5432` privadas; login por credencial em `.env` |
| **Amazon S3 (Site Estático)** | `edulytics-frontend-301771136171` (`http://edulytics-frontend-301771136171.s3-website-us-east-1.amazonaws.com`, SSE-S3 AES256) | `HTTP 200` (CloudFront bloqueado por IAM no Academy) |
| **Observabilidade CloudWatch** | Log Group `/edulytics/ec2/api` (14d) · Métricas `Edulytics/API` (`HealthUp`, `Http5xxLast5m`) · Alarmes `edulytics-api-health-down` e `edulytics-api-http-5xx` | Ativo (cron 5 min) |
| **Pipeline Ciência de Dados Batch** | Execução contra RDS via TLS (`run-analytics-cloud.sh` -> `cloud-live`) | `ETL 6 válidos / 0 rejeitados`, `Pearson r = 0.9`, 3 PNGs |
