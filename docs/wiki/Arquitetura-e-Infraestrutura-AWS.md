# Arquitetura e Infraestrutura na Nuvem AWS (`us-east-1`)

> Explicação didática do papel de cada serviço e tecnologia utilizada no ambiente de produção em nuvem do EDULYTICS.

---

## Diagrama de Fluxo

```text
Navegador (Docente / Aluno)
   │  HTTPS (porta 443) · Domínio DNS 54-87-140-243.sslip.io (Certificado Let's Encrypt)
   ▼
[Nginx Reverse Proxy TLS — Container Docker na Amazon EC2]
   ├── /                     ──► SPA React/Vite compilada (estáticos locais /dist)
   ├── /api/v1/*             ──► Spring Boot API (container privado :8080 · JWT Stateless)
   ├── /swagger-ui*, /v3/*   ──► Swagger UI / OpenAPI 3 (documentação interativa HTTPS)
   ├── /actuator/health|info ──► Healthcheck e versão em execução (1.1.0)
   └── /pgadmin/             ──► pgAdmin 4 (container privado :80 · senha em .env)
                                        │
                                        │ PostgreSQL Wire Protocol + TLSv1.3 (porta 5432)
                                        │ Liberado APENAS no Security Group sg-edulytics-rds <- sg-edulytics-ec2
                                        ▼
                       [Amazon RDS PostgreSQL 17.11 — Privado]
```

---

## Para que serve cada peça (e por que foi escolhida)

| Componente / Serviço | O que faz | Por que usamos nesta arquitetura |
| --- | --- | --- |
| **`sslip.io`** | Serviço DNS público gratuito com wildcard baseado no próprio IP (ex.: `54-87-140-243.sslip.io` resolve para `54.87.140.243`). | Autoridades certificadoras confiáveis (Let's Encrypt) não emitem certificados TLS padrão para IPs puros nem para `*.amazonaws.com`. O `sslip.io` dá um nome DNS real na hora, sem precisar comprar domínio nem cadastrar cartão. |
| **Let's Encrypt / Certbot** | Autoridade certificadora gratuita que emite certificado X.509 (`TLS 1.2/1.3`) reconhecido por todos os navegadores. | Elimina avisos de "site inseguro" e bloqueios de *Mixed Content* ao trafegar tokens JWT e notas/dados estudantis (LGPD). |
| **Nginx Reverse Proxy** (`infra/aws/nginx.ec2.conf`) | Porta de entrada única (`80 -> 443 HTTPS`) na EC2. | Roteia `/`, `/api/`, `/swagger-ui/`, `/v3/api-docs`, `/actuator/` e `/pgadmin/` sob **uma única origem HTTPS**, evitando problemas de CORS e escondendo portas internas (`8080`, `5050`). |
| **Amazon EC2 (`t3.small`, AL2023)** | Máquina virtual na VPC gerenciada via Docker Compose + `systemd` (`edulytics.service`) + `logrotate`. | Mantém backend Java 17, proxy Nginx e pgAdmin isolados em containers com reinício automático e logs rotacionados por 14 dias. |
| **Amazon RDS PostgreSQL 17** (`edulytics-db`) | Banco relacional gerenciado (`20 GiB gp3`, criptografado, backup automático 7 dias, snapshot manual). | Desacopla os dados da máquina EC2 (`PubliclyAccessible=false`). Mesmo se a EC2 for recriada, o banco permanece íntegro. |
| **Security Groups (`sg-077...` e `sg-0c0...`)** | Firewalls virtuais stateful da VPC AWS. | A porta `5432` do RDS aceita conexões **somente** originadas pelo Security Group da EC2; a porta `8080` e `5050` não ficam expostas à Internet. |
| **Amazon S3 (`edulytics-frontend-301771136171`)** | Bucket de hospedagem estática com criptografia `SSE-S3` (`AES256`). | Publica o bundle `dist/` em S3; como `cloudfront:*` retorna `AccessDenied` no AWS Academy Learner Lab, a entrega principal HTTPS aos usuários ocorre pelo Nginx TLS da EC2. |
| **Flyway (`V1`–`V5`)** | Controle versionado de schema SQL na inicialização do backend. | Garante paridade exata de tabelas, constraints `CHECK`, `ON DELETE CASCADE`, views analíticas e índices compostos entre H2/Docker/RDS. |
| **CloudWatch & Gitleaks** | Logs (`/edulytics/ec2/api`), métricas (`HealthUp`, `Http5xxLast5m`), alarmes e scanner de segredos no CI. | Detecta quedas da API ou picos `5xx` na nuvem e bloqueia commits acidentais com credenciais no Git. |
