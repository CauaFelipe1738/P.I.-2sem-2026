import assert from 'node:assert/strict'

const rawApiUrl = (process.env.CLOUD_API_URL || process.argv[2] || '').trim().replace(/\/+$/, '')
const rawFrontUrl = (process.env.CLOUD_FRONTEND_URL || process.argv[3] || '').trim().replace(/\/+$/, '')

if (!rawApiUrl) {
  console.error('Uso: CLOUD_API_URL=https://api.seu-dominio.tld [CLOUD_FRONTEND_URL=https://app.seu-dominio.tld] node infra/aws/smoke-test-cloud.mjs')
  process.exit(1)
}

const profEmail = process.env.CLOUD_PROF_EMAIL || 'ana@exemplo.com'
const profPassword = process.env.CLOUD_PROF_PASSWORD || '123456'
const alunoEmail = process.env.CLOUD_ALUNO_EMAIL || 'carla@exemplo.com'
const alunoPassword = process.env.CLOUD_ALUNO_PASSWORD || '123456'
const timeoutMs = Number(process.env.CLOUD_TIMEOUT_MS || 15000)

async function requestJson(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { ...options, signal: controller.signal })
    const text = await response.text()
    let data = null
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = text
      }
    }
    return { status: response.status, headers: response.headers, data }
  } finally {
    clearTimeout(timer)
  }
}

async function run() {
  console.log(`[1/6] Verificando saude da API em ${rawApiUrl}/actuator/health...`)
  const health = await requestJson(`${rawApiUrl}/actuator/health`)
  assert.equal(health.status, 200, `Esperado HTTP 200 em /actuator/health, obtido ${health.status}`)
  assert.equal(health.data?.status, 'UP', `Esperado status=UP em /actuator/health, obtido ${JSON.stringify(health.data)}`)

  console.log(`[2/6] Verificando metadados de versao em ${rawApiUrl}/actuator/info...`)
  const info = await requestJson(`${rawApiUrl}/actuator/info`)
  assert.equal(info.status, 200, `Esperado HTTP 200 em /actuator/info, obtido ${info.status}`)
  assert.ok(info.data?.app?.version, 'Esperado campo app.version em /actuator/info')
  console.log(`      Versao detectada: ${info.data.app.name || 'EDULYTICS'} v${info.data.app.version}`)

  console.log(`[3/6] Autenticando Professor (${profEmail}) via POST /api/v1/auth/login...`)
  const profLogin = await requestJson(`${rawApiUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: profEmail, senha: profPassword }),
  })
  assert.equal(profLogin.status, 200, `Falha no login do professor: HTTP ${profLogin.status}`)
  assert.ok(profLogin.data?.accessToken, 'Token JWT ausente na resposta de login do professor')

  console.log('[4/6] Consultando GET /api/v1/indicadores/analytics autenticado...')
  const analytics = await requestJson(`${rawApiUrl}/api/v1/indicadores/analytics`, {
    headers: { Authorization: `Bearer ${profLogin.data.accessToken}` },
  })
  assert.equal(analytics.status, 200, `Esperado HTTP 200 em /api/v1/indicadores/analytics, obtido ${analytics.status}`)
  assert.equal(analytics.data?.cortePresencaPercentual, 75, 'Regra de corte oficial 75% deve estar presente')
  assert.ok(Array.isArray(analytics.data?.resumoPorTurma), 'resumoPorTurma deve ser um array')

  console.log(`[5/6] Validando isolamento LGPD do Aluno (${alunoEmail}) em GET /api/v1/me/desempenho...`)
  const alunoLogin = await requestJson(`${rawApiUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: alunoEmail, senha: alunoPassword }),
  })
  assert.equal(alunoLogin.status, 200, `Falha no login do aluno: HTTP ${alunoLogin.status}`)
  assert.ok(alunoLogin.data?.accessToken, 'Token JWT ausente na resposta de login do aluno')

  const meu = await requestJson(`${rawApiUrl}/api/v1/me/desempenho`, {
    headers: { Authorization: `Bearer ${alunoLogin.data.accessToken}` },
  })
  assert.equal(meu.status, 200, `Esperado HTTP 200 em /api/v1/me/desempenho, obtido ${meu.status}`)
  assert.ok(meu.data?.aluno?.nomeCompleto, 'Dados do aluno autenticado ausentes')
  assert.ok(
    Array.isArray(meu.data?.comentarios) && meu.data.comentarios.every((c) => c.visivelAluno === true),
    'Violacao LGPD: comentario nao autorizado (visivelAluno != true) retornado no painel do aluno',
  )

  if (rawFrontUrl) {
    console.log(`[6/6] Validando SPA e fallback de rotas em ${rawFrontUrl}...`)
    for (const route of ['/', '/login']) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const res = await fetch(`${rawFrontUrl}${route}`, { signal: controller.signal })
        assert.equal(res.status, 200, `Rota ${route} retornou HTTP ${res.status}`)
        const html = await res.text()
        assert.match(html, /<div id="root"><\/div>/, `HTML de ${route} nao contem #root da SPA`)
      } finally {
        clearTimeout(timer)
      }
    }
  } else {
    console.log('[6/6] CLOUD_FRONTEND_URL nao informada; validacao de rotas SPA ignorada.')
  }

  console.log('SMOKE TEST NUVEM CONCLUIDO COM SUCESSO.')
}

run().catch((err) => {
  console.error('FALHA NO SMOKE TEST NUVEM:', err?.message || err)
  process.exit(1)
})
