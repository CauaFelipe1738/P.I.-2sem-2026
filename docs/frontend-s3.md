# Deploy do Frontend — Amazon S3

## 1. Objetivo

Disponibilizar o frontend do sistema Monitoramento Acadêmico na infraestrutura AWS, utilizando hospedagem de site estático no Amazon S3.

## 2. Infraestrutura

- Provedor: AWS Academy Learner Lab (`us-east-1`, conta `301771136171`).
- Hospedagem estática S3: bucket `edulytics-frontend-301771136171` (endpoint S3: `http://edulytics-frontend-301771136171.s3-website-us-east-1.amazonaws.com`, além do bucket histórico `monitoramento-academico-frontend-2026`).
- Endpoint público principal **HTTPS** (SPA + API na mesma origem via Nginx TLS + Let's Encrypt na EC2): `https://54-87-140-243.sslip.io`
- Tecnologia: React 19 + Vite 8 + Nginx Reverse Proxy HTTPS.
- Data da validação integrada em produção: 29/11/2026.

## 3. Processo de build

A partir do repositório da equipe, foram executados os comandos:

`npm ci`

`npm run build`

O processo gerou a pasta `dist`, contendo os arquivos estáticos necessários para a hospedagem.

## 4. Configuração da hospedagem

- Upload do conteúdo da pasta `dist` para a raiz do bucket.
- Ativação da hospedagem de site estático.
- Documento de índice: `index.html`.
- Documento de erro: `index.html`.
- Política de acesso público restrita à leitura dos objetos.
- Bloqueio de acesso público por ACLs.
- Criptografia de armazenamento SSE-S3.

## 5. Validação

A compilação foi concluída com sucesso (`npm run build`), o bundle foi publicado no Amazon S3 (`HTTP 200` no endpoint S3) e a entrega completa em **HTTPS** (`https://54-87-140-243.sslip.io`, com certificado Let's Encrypt válido até `2027-02-27`) foi validada de ponta a ponta contra o backend Spring Boot (`v1.1.0`) e Amazon RDS PostgreSQL `17.11` via `npm run test:smoke:cloud` (6/6 etapas aprovadas).

## 6. Segurança e limitações

Na política IAM do AWS Academy Learner Lab (`voclabs`), ações do **Amazon CloudFront** (`cloudfront:ListDistributions` e criação de OAC) retornam `AccessDenied`.

Como contorno arquitetural sem *Mixed Content*:
1. O bucket S3 (`edulytics-frontend-301771136171`) mantém hospedagem estática com SSE-S3 (`AES256`) e policy restrita a `s3:GetObject`, com ACLs bloqueadas.
2. O acesso público principal dos usuários ocorre integralmente em **HTTPS** via **Nginx Proxy Reverso (`nginx.ec2.conf`)** na Amazon EC2 (`https://54-87-140-243.sslip.io`), que entrega os estáticos da SPA com fallback para `/index.html` e faz o roteamento `/api/*` e `/actuator/*` para o Spring Boot sem expor a porta `8080`.

## 7. Atualização do frontend

Para publicar uma nova versão:

1. Atualizar o código-fonte do repositório.
2. Executar `npm ci`.
3. Executar `npm run build`.
4. Enviar os arquivos atualizados da pasta `dist` ao bucket S3.
5. Validar o funcionamento da nova versão pelo navegador.

## 8. Evidências

Os registros visuais da implantação serão armazenados no diretório `docs/evidencias`.