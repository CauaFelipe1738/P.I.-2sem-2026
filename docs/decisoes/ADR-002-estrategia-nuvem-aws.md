# ADR-002 — Estratégia de Implantação em Nuvem AWS (S3/CloudFront + EC2 + RDS)

- **Data**: 2026-11-29
- **Status**: Aceita

## Contexto
O projeto deve ser implantado em ambiente de demonstração na nuvem sem expor credenciais no repositório, respeitando limites orçamentários e operacionais do **AWS Academy Learner Lab** e garantindo comunicação segura (HTTPS) entre navegador, API REST e banco de dados.

## Decisão
1. **Frontend estático no Amazon S3 + CloudFront HTTPS**: o bundle React/Vite compilado (`dist/`) é hospedado em bucket S3 privado/somente-leitura para objetos públicos (`infra/frontend/s3-bucket-policy.json`, criptografia SSE-S3), servido via HTTPS pelo CloudFront com fallback SPA para `/index.html`.
2. **Backend Spring Boot em container na Amazon EC2 + proxy reverso Nginx TLS**: a API stateless JWT roda em container Docker gerenciado por variáveis de ambiente externas ao Git, atrás de Nginx com TLS/HTTPS.
3. **Banco gerenciado no Amazon RDS PostgreSQL 17**: isolado em sub-rede com Security Group aceitando porta `5432` exclusivamente a partir do Security Group da EC2 e conexão `sslmode=require`.
4. **Portabilidade DevOps**: toda a stack também sobe localmente via `docker-compose.yml` com as mesmas variáveis de ambiente documentadas em `.env.example`.

## Alternativas Descartadas
- Hospedar PostgreSQL dentro de container efêmero na própria EC2 em produção: descartado em favor do Amazon RDS para separar ciclo de vida da aplicação, backups automáticos e snapshots.
- Misturar frontend HTTPS com API HTTP pura: descartado por bloqueio de *Mixed Content* nos navegadores modernos.

## Consequências e Riscos
- Sessões do AWS Academy Learner Lab possuem expiração periódica; por isso é obrigatório manter runbook de inicialização, teste de `/actuator/health`, rollback e desligamento documentado.
