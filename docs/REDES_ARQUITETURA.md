# Arquitetura de Rede, Comunicação e Escalabilidade — EDULYTICS

> Documentação técnica alinhada aos 8 critérios da **Rubrica de Redes (`#10`)** e à entrega em nuvem AWS do Projeto Integrador II.

---

## 1. Descrição da Comunicação do Sistema (Cliente-Servidor)

O sistema adota arquitetura web distribuída em **3 camadas lógicas** (Apresentação, Aplicação e Dados):

1. **Cliente (Navegador Web)**: carrega os arquivos estáticos HTML/CSS/JS da SPA React a partir do **Amazon S3 / CloudFront** (ou Nginx local em Docker).
2. **Camada de Aplicação (API REST `/api/v1`)**: após carregar no navegador, o cliente envia requisições HTTPS/JSON com cabeçalho `Authorization: Bearer <JWT>` para a instância **Amazon EC2** com proxy reverso **Nginx**, que encaminha internamente o tráfego HTTP ao container **Spring Boot** na porta `8080`.
3. **Camada de Dados**: o backend Spring Boot estabelece conexões TCP via driver **PostgreSQL JDBC (`sslmode=require`)** na porta `5432` com a instância gerenciada **Amazon RDS** em sub-rede privada/restrita.

---

## 2. Topologia de Rede Adotada

- **Topologia Lógica em Estrela Centralizada na Borda Proxy/API**: todas as estações clientes (docentes e alunos) comunicam-se via Internet com os pontos de entrada TLS (CloudFront para estáticos e Nginx/EC2 para `/api/v1`). Os clientes **nunca acessam o banco de dados diretamente**.
- **Segmentação em Zonas na VPC AWS**:
  - **Zona Pública**: CloudFront/S3 (frontend) e Nginx na EC2 (portas `80`/`443`).
  - **Zona Restrita/Privada**: porta `8080` (Spring Boot loopback/rede Docker interna) e porta `5432` (RDS PostgreSQL liberado apenas para o Security Group da EC2).

---

## 3. Protocolos Utilizados por Camada

| Protocolo | Camada / Uso no EDULYTICS | Justificativa |
| --- | --- | --- |
| **DNS** | Resolução de nomes dos domínios públicos (CloudFront, API EC2 e endpoint privado/VPC do RDS) | Desacopla nomes legíveis de endereços IP dinâmicos na nuvem. |
| **TCP/IP** | Transporte confiável orientado a conexão | Garante entrega ordenada de pacotes JSON REST e consultas SQL. |
| **TLS 1.2+ (HTTPS)** | Criptografia em trânsito entre navegador, CloudFront e Nginx/EC2 + `sslmode=require` no JDBC | Protege credenciais de login, tokens JWT e dados estudantis (LGPD). |
| **HTTP/1.1 & HTTP/2** | Métodos `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, status HTTP e erros RFC 7807 | Padronização RESTful entre React (`fetch`) e Spring Boot. |
| **PostgreSQL Wire Protocol (JDBC)** | Comunicação backend ↔ banco de dados na porta `5432` | Pool de conexões HikariCP gerenciado pelo Spring Data JPA. |

---

## 4. Endereçamento, Portas e Fluxo de Requisições

| Origem | Destino | Porta / Protocolo | Regra de Firewall / Security Group |
| --- | --- | --- | --- |
| Navegador (`0.0.0.0/0`) | CloudFront / S3 | `443` (HTTPS) | Público somente leitura (`s3:GetObject`) |
| Navegador (`0.0.0.0/0`) | Nginx (EC2) | `80 -> 443` (HTTPS) | Redireciona HTTP para HTTPS; CORS restrito à origem do frontend |
| Nginx (EC2) | Container `backend` | `8080` (HTTP local/Docker) | Porta `8080` fechada para a Internet externa |
| Container `backend` (EC2 SG) | Amazon RDS PostgreSQL | `5432` (TCP/TLS) | Inbound liberado **apenas** para o Security Group da EC2 |
| Equipe/Admin | EC2 (SSH) | `22` (TCP/SSH) | Restrito ao IP autorizado da equipe |

---

## 5. Segurança Básica de Rede e Aplicação

- **Criptografia em Trânsito**: HTTPS obrigatório no CloudFront/EC2 e TLS no JDBC (`sslmode=require`).
- **Autenticação Stateless e RBAC**: JWT `HS256` validado em cada requisição por `JwtAuthenticationFilter` e políticas por perfil em `SecurityConfig`.
- **Proteção contra Vazamento de Origem e CORS**: headers restritivos `CORS_ALLOWED_ORIGINS` e cabeçalhos HTTP de proteção (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`) definidos em [`infra/nginx.conf`](../infra/nginx.conf).
- **Segredos fora do Código**: validado automaticamente por [`tests/devops.test.js`](../tests/devops.test.js) (`DevOps Gate 1`).

---

## 6. Visão Geral de Escalabilidade

1. **Escalabilidade Horizontal da API**: por utilizar autenticação **JWT stateless** (sem sessão em memória HTTP), múltiplas réplicas do container `backend_spring` podem operar atrás de um **Application Load Balancer (ALB)** com Auto Scaling Group.
2. **Entrega Global de Estáticos**: o **Amazon CloudFront** distribui o bundle `dist/` em borda (CDN), reduzindo latência e carga na origem S3.
3. **Escalabilidade do Banco de Dados**: **Amazon RDS** permite upgrade vertical de classe de instância e criação de **Read Replicas** para separar cargas pesadas de relatórios/analytics (`GET /api/v1/indicadores/analytics`) das gravações transacionais.

---

## 7. Diagrama Lógico de Rede

```mermaid
flowchart LR
    User["Docente / Aluno (Navegador)"] -->|HTTPS 443 · DNS| CF["Amazon CloudFront / S3 (SPA React)"]
    User -->|HTTPS 443 · REST /api/v1 + JWT| Nginx["EC2 Nginx Proxy Reverso (TLS + CORS)"]
    subgraph VPC ["AWS VPC / Docker Network"]
        Nginx -->|HTTP 8080 interno| API["Spring Boot API (:8080)"]
        API -->|TCP 5432 JDBC SSL| RDS[("Amazon RDS PostgreSQL 17")]
    end
```
