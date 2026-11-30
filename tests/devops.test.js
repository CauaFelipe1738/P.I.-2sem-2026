import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import test from 'node:test'

const ROOT = process.cwd()

const SCAN_EXTENSIONS = new Set([
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.json',
  '.yml',
  '.yaml',
  '.md',
  '.conf',
  '.properties',
  '.gradle',
  '.java',
  '.sql',
  '.sh',
  '.py',
])

const IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'dist-ssr',
  '.gradle',
  'build',
])

function walkRepoFiles(dir, result = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkRepoFiles(fullPath, result)
    } else if (
      SCAN_EXTENSIONS.has(path.extname(entry.name)) ||
      entry.name.startsWith('Dockerfile') ||
      entry.name === '.env.example' ||
      entry.name === 'docker-compose.yml'
    ) {
      result.push(fullPath)
    }
  }
  return result
}

const SECRET_PATTERNS = [
  { name: 'AWS Access Key ID', regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'Private Key Block', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
  { name: 'RDS URL com credenciais hardcoded', regex: /jdbc:postgresql:\/\/[^/\s]*rds\.amazonaws\.com[^"\s]*password=[^&\s$]+/gi },
  { name: 'GitHub PAT Token', regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g },
  { name: 'JWT hardcoded em configuração', regex: /JWT_SECRET=(?!\s*$|\$\{)[A-Za-z0-9+/=_-]{24,}/g },
]

test('DevOps Gate 1: nenhum segredo ou credencial real está exposto no repositório (#40)', () => {
  assert.equal(fs.existsSync(path.join(ROOT, '.env')), false, 'Arquivo .env real não deve existir versionado na raiz')

  const files = walkRepoFiles(ROOT)
  assert.ok(files.length > 10)

  const findings = []
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8')
    for (const pattern of SECRET_PATTERNS) {
      const matches = content.match(pattern.regex)
      if (matches?.length) {
        findings.push(`${path.relative(ROOT, file)} -> ${pattern.name}`)
      }
    }
  }

  assert.deepEqual(findings, [], `Possíveis segredos detectados: ${findings.join('; ')}`)
})

test('DevOps Gate 2: contrato .env.example e regras de proteção no .gitignore estão presentes', () => {
  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8')
  assert.match(envExample, /^VITE_API_URL=/m)
  assert.match(envExample, /^VITE_API_MODE=/m)
  assert.match(envExample, /^PGADMIN_DEFAULT_EMAIL=/m)
  assert.match(envExample, /^PGADMIN_DEFAULT_PASSWORD=/m)
  assert.match(envExample, /^PGADMIN_PORT=/m)
  assert.match(envExample, /^PGADMIN_BIND_ADDRESS=/m)

  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8')
  assert.match(gitignore, /^\.env$/m)
  assert.match(gitignore, /^!\.env\.example$/m)
  assert.match(gitignore, /^node_modules$/m)
  assert.match(gitignore, /^dist$/m)
})

test('DevOps Gate 3: pipeline CI/CD GitHub Actions (.github/workflows/ci.yml) define lint, testes e build (#45)', () => {
  const ciPath = path.join(ROOT, '.github', 'workflows', 'ci.yml')
  assert.equal(fs.existsSync(ciPath), true, 'Workflow .github/workflows/ci.yml deve existir')

  const ci = fs.readFileSync(ciPath, 'utf8')
  assert.match(ci, /pull_request:/)
  assert.match(ci, /branches:\s*\[.*develop.*main.*\]/s)
  assert.match(ci, /npm ci/)
  assert.match(ci, /npm run lint/)
  assert.match(ci, /npm run test:unit/)
  assert.match(ci, /npm run test:integration/)
  assert.match(ci, /npm run build/)
  assert.match(ci, /npm run test:devops/)
})

test('DevOps Gate 4: manifestos Dockerfile.frontend, infra/nginx.conf e docker-compose.yml são válidos', () => {
  const dockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile.frontend'), 'utf8')
  assert.match(dockerfile, /FROM node:22-alpine AS build/)
  assert.match(dockerfile, /FROM nginx:1\.27-alpine/)
  assert.match(dockerfile, /npm ci/)
  assert.match(dockerfile, /npm run build/)
  assert.match(dockerfile, /HEALTHCHECK/)

  const nginxConf = fs.readFileSync(path.join(ROOT, 'infra', 'nginx.conf'), 'utf8')
  assert.match(nginxConf, /try_files \$uri \$uri\/ \/index\.html/)
  assert.match(nginxConf, /location \/api\//)
  assert.match(nginxConf, /location \/actuator\//)
  assert.match(nginxConf, /X-Content-Type-Options/)
  assert.match(nginxConf, /location = \/healthz/)

  const compose = fs.readFileSync(path.join(ROOT, 'docker-compose.yml'), 'utf8')
  assert.match(compose, /^\s*db:/m)
  assert.match(compose, /^\s*pgadmin:/m)
  assert.match(compose, /^\s*backend:/m)
  assert.match(compose, /^\s*frontend:/m)
  assert.match(compose, /postgres:17-alpine/)
  assert.match(compose, /dpage\/pgadmin4/)
  assert.match(compose, /\$\{PGADMIN_DEFAULT_PASSWORD:\?/)
  assert.match(compose, /\$\{PGADMIN_BIND_ADDRESS:-127\.0\.0\.1\}:\$\{PGADMIN_PORT:-5050\}:80/)
  assert.match(compose, /pgadmin_data:\/var\/lib\/pgadmin/)
  assert.match(compose, /healthcheck:/m)
  assert.match(compose, /\$\{JWT_SECRET:-/)
})

test('DevOps Gate 5 (E2E Smoke): bundle dist/ serve rotas SPA e assets compilados com HTTP 200 (#57)', async (t) => {
  const distDir = path.join(ROOT, 'dist')
  const indexHtmlPath = path.join(distDir, 'index.html')

  if (!fs.existsSync(indexHtmlPath)) {
    t.skip('dist/index.html ausente antes de npm run build (obrigatório em CI pós-build)')
    return
  }

  const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8')
  assert.match(indexHtml, /<div id="root"><\/div>/)
  const assetRefs = [...indexHtml.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
  assert.ok(assetRefs.length >= 1, 'dist/index.html deve referenciar assets compilados')

  for (const ref of assetRefs) {
    const assetFile = path.join(distDir, ref.replace(/^\//, ''))
    assert.equal(fs.existsSync(assetFile), true, `Asset referenciado ausente: ${ref}`)
  }

  const staticServer = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0]
    const candidate = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath.replace(/^\//, ''))
    const targetFile = fs.existsSync(candidate) && fs.statSync(candidate).isFile() ? candidate : indexHtmlPath
    const ext = path.extname(targetFile)
    const contentType =
      ext === '.js'
        ? 'application/javascript; charset=utf-8'
        : ext === '.css'
          ? 'text/css; charset=utf-8'
          : 'text/html; charset=utf-8'
    res.writeHead(200, { 'Content-Type': contentType })
    fs.createReadStream(targetFile).pipe(res)
  })

  await new Promise((resolve) => staticServer.listen(0, '127.0.0.1', resolve))
  const port = staticServer.address().port

  try {
    for (const spaRoute of ['/', '/login', '/professor/frequencia', '/aluno']) {
      const resp = await fetch(`http://127.0.0.1:${port}${spaRoute}`)
      assert.equal(resp.status, 200, `Rota SPA ${spaRoute} deve responder 200`)
      const html = await resp.text()
      assert.match(html, /<div id="root"><\/div>/)
    }

    const assetResp = await fetch(`http://127.0.0.1:${port}${assetRefs[0]}`)
    assert.equal(assetResp.status, 200)
    const assetText = await assetResp.text()
    assert.ok(assetText.length > 100)
  } finally {
    await new Promise((resolve) => staticServer.close(resolve))
  }
})

test('DevOps Gate 6: artefatos de Ciência de Dados, Dicionário LGPD e workflow data-science-ci existem (#38, #48, #49, #50)', () => {
  const dsCiPath = path.join(ROOT, '.github', 'workflows', 'data-science-ci.yml')
  assert.equal(fs.existsSync(dsCiPath), true)
  const dsCi = fs.readFileSync(dsCiPath, 'utf8')
  assert.match(dsCi, /pytest/)
  assert.match(dsCi, /edulytics_ds\.pipeline/)

  assert.equal(fs.existsSync(path.join(ROOT, 'data_science', 'requirements.txt')), true)
  assert.equal(fs.existsSync(path.join(ROOT, 'docs', 'DICIONARIO_DADOS_LGPD.md')), true)

  for (const csvName of ['turmas.csv', 'alunos.csv', 'aulas.csv', 'frequencias.csv', 'avaliacoes.csv', 'notas.csv', 'comentarios.csv']) {
    const csvPath = path.join(ROOT, 'data_science', 'data', 'raw', csvName)
    assert.equal(fs.existsSync(csvPath), true, `Dataset bruto ausente: ${csvName}`)
    const content = fs.readFileSync(csvPath, 'utf8')
    assert.match(content, /origem/, `Dataset ${csvName} deve conter coluna de origem`)
  }
})

test('DevOps Gate 7: entregáveis obrigatórios (PDF legível, fonte MD, ADRs, data/sample e scripts DB) existem', () => {
  const pdfPath = path.join(ROOT, 'docs', 'plano-projeto-integrador-ii.pdf')
  assert.equal(fs.existsSync(pdfPath), true, 'PDF obrigatório docs/plano-projeto-integrador-ii.pdf ausente')
  const pdfBuf = fs.readFileSync(pdfPath)
  assert.ok(pdfBuf.length > 5000, 'docs/plano-projeto-integrador-ii.pdf parece vazio ou incompleto')
  assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-', 'Arquivo deve possuir assinatura %PDF- válida')

  const mdSourcePath = path.join(ROOT, 'docs', 'plano-projeto-integrador-ii.md')
  assert.equal(fs.existsSync(mdSourcePath), true, 'Fonte editável docs/plano-projeto-integrador-ii.md ausente')

  for (const adr of [
    'README.md',
    'ADR-001-arquitetura-dados-e-etl.md',
    'ADR-002-estrategia-nuvem-aws.md',
    'ADR-003-seguranca-jwt-e-lgpd.md',
    'ADR-004-escopo-v1-e-extensao-opcional.md',
  ]) {
    assert.equal(fs.existsSync(path.join(ROOT, 'docs', 'decisoes', adr)), true, `ADR ausente: ${adr}`)
  }

  assert.equal(fs.existsSync(path.join(ROOT, 'data', 'sample', 'README.md')), true)
  assert.equal(fs.existsSync(path.join(ROOT, 'data', 'sample', 'frequencias.csv')), true)
  assert.equal(fs.existsSync(path.join(ROOT, 'infra', 'database', '04_funcoes_e_procedures_postgres.sql')), true)
  assert.equal(fs.existsSync(path.join(ROOT, 'infra', 'database', 'backup_restore.sh')), true)
})

test('DevOps Gate 8: manifestos de implantação AWS, smoke test nuvem e guia operacional estão íntegros', () => {
  const composeEc2Path = path.join(ROOT, 'infra', 'aws', 'docker-compose.ec2.yml')
  assert.equal(fs.existsSync(composeEc2Path), true, 'infra/aws/docker-compose.ec2.yml ausente')
  const composeEc2 = fs.readFileSync(composeEc2Path, 'utf8')
  assert.match(composeEc2, /restart:\s*unless-stopped/)
  assert.match(composeEc2, /max-size:\s*"?10m"?/)
  assert.match(composeEc2, /sslmode=require/)
  assert.match(composeEc2, /JPA_DDL_AUTO/)
  assert.match(composeEc2, /^\s*pgadmin:/m)

  const nginxTlsPath = path.join(ROOT, 'infra', 'aws', 'nginx.ec2.conf')
  assert.equal(fs.existsSync(nginxTlsPath), true, 'infra/aws/nginx.ec2.conf ausente')
  const nginxTls = fs.readFileSync(nginxTlsPath, 'utf8')
  assert.match(nginxTls, /listen\s+443\s+ssl;/)
  assert.match(nginxTls, /Strict-Transport-Security/)
  assert.match(nginxTls, /location\s+\/api\//)
  assert.match(nginxTls, /location\s+\/swagger-ui\//)
  assert.match(nginxTls, /location\s+\/v3\/api-docs\//)
  assert.match(nginxTls, /location\s+\/pgadmin\//)
  assert.match(nginxTls, /try_files\s+\$uri\s+\$uri\/\s+\/index\.html;/)

  assert.equal(
    fs.existsSync(path.join(ROOT, 'infra', 'aws', 'pgadmin-servers.json')),
    true,
    'infra/aws/pgadmin-servers.json ausente',
  )

  assert.equal(
    fs.existsSync(path.join(ROOT, 'infra', 'aws', 'nginx.ec2.http-bootstrap.conf')),
    true,
    'infra/aws/nginx.ec2.http-bootstrap.conf ausente',
  )

  const envEc2Path = path.join(ROOT, 'infra', 'aws', '.env.ec2.example')
  assert.equal(fs.existsSync(envEc2Path), true, 'infra/aws/.env.ec2.example ausente')
  const envEc2 = fs.readFileSync(envEc2Path, 'utf8')
  assert.match(envEc2, /^DB_URL=/m)
  assert.match(envEc2, /^JWT_SECRET=/m)
  assert.match(envEc2, /^CORS_ALLOWED_ORIGINS=/m)

  for (const scriptFile of [
    'ec2-bootstrap.sh',
    'deploy-frontend-s3.sh',
    'smoke-test-cloud.mjs',
    'monitor-health.sh',
    'run-analytics-cloud.sh',
    'resume-aws-session.ps1',
    'resume-aws-session.sh',
  ]) {
    assert.equal(
      fs.existsSync(path.join(ROOT, 'infra', 'aws', scriptFile)),
      true,
      `Script AWS ausente: infra/aws/${scriptFile}`,
    )
  }

  assert.equal(
    fs.existsSync(path.join(ROOT, 'scripts', 'run-vite-mode.mjs')),
    true,
    'Wrapper multiplataforma scripts/run-vite-mode.mjs ausente',
  )

  const guiaPath = path.join(ROOT, 'docs', 'GUIA_DEPLOY_AWS.md')
  assert.equal(fs.existsSync(guiaPath), true, 'docs/GUIA_DEPLOY_AWS.md ausente')
  const guia = fs.readFileSync(guiaPath, 'utf8')
  for (const keyword of ['Amazon RDS', 'Amazon EC2', 'HTTPS', 'Rollback', 'AWS Academy']) {
    assert.match(guia, new RegExp(keyword, 'i'), `Seção obrigatória ausente em docs/GUIA_DEPLOY_AWS.md: ${keyword}`)
  }
})
