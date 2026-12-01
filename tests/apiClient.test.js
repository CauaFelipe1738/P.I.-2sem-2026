import assert from 'node:assert/strict'
import test, { afterEach } from 'node:test'
import {
  ApiError,
  buildUrl,
  getApiMode,
  getDefaultApiMode,
  isConnectionFailureError,
  request,
  requestRoot,
  setRuntimeTransport,
  setStoredToken,
} from '../src/services/apiClient.js'

const originalFetch = globalThis.fetch
const originalWindow = globalThis.window

afterEach(() => {
  globalThis.fetch = originalFetch
  globalThis.window = originalWindow
  setRuntimeTransport(null)
  setStoredToken(null)
})

test('apiClient envia header Bearer e query params no modo HTTP', async () => {
  setRuntimeTransport('http')
  setStoredToken('jwt-demo-123')

  let capturedUrl = ''
  let capturedInit = null
  globalThis.fetch = async (url, init) => {
    capturedUrl = url
    capturedInit = init
    return new Response(JSON.stringify({ content: [{ id: 1 }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }

  const res = await request('/cursos', { query: { q: 'web', page: 0, empty: '' } })
  assert.equal(res.content.length, 1)
  assert.equal(capturedUrl, '/api/v1/cursos?q=web&page=0')
  assert.equal(capturedInit.headers.Authorization, 'Bearer jwt-demo-123')
})

test('apiClient trata 204 No Content retornando null', async () => {
  setRuntimeTransport('http')
  globalThis.fetch = async () => new Response(null, { status: 204 })

  const res = await request('/auth/logout', { method: 'POST' })
  assert.equal(res, null)
})

test('apiClient converte RFC 7807 ProblemDetail em ApiError e dispara evento no 401', async () => {
  setRuntimeTransport('http')
  let unauthorizedCount = 0
  globalThis.window = {
    dispatchEvent(evt) {
      if (evt.type === 'edulytics:unauthorized') unauthorizedCount += 1
    },
  }

  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        status: 401,
        title: 'Não autenticado',
        detail: 'Token expirado.',
        errors: { token: 'Expirado' },
      }),
      {
        status: 401,
        headers: { 'content-type': 'application/problem+json' },
      },
    )

  await assert.rejects(
    () => request('/auth/me'),
    (err) => {
      assert.ok(err instanceof ApiError)
      assert.equal(err.status, 401)
      assert.equal(err.detail, 'Token expirado.')
      assert.equal(err.errors.token, 'Expirado')
      return true
    },
  )
  assert.equal(unauthorizedCount, 1)
  assert.equal(getApiMode(), 'http')
})

test('apiClient rejeita com ApiError 408 em timeout e requestRoot chama rota sem prefixo /api/v1', async () => {
  setRuntimeTransport('http')
  let rootUrl = ''
  globalThis.fetch = async (url, init) => {
    rootUrl = url
    if (url.endsWith('/actuator/health')) {
      return new Response(JSON.stringify({ status: 'UP' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }
    return new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => {
        const abortErr = new Error('Aborted')
        abortErr.name = 'AbortError'
        reject(abortErr)
      })
    })
  }

  const health = await requestRoot('/actuator/health')
  assert.equal(rootUrl, '/actuator/health')
  assert.equal(health.status, 'UP')

  await assert.rejects(
    () => request('/lento', { timeoutMs: 25 }),
    (err) => err instanceof ApiError && err.status === 408,
  )
})

test('getApiMode respeita VITE_API_MODE=http em mesma origem sem VITE_API_URL e VITE_API_MODE=mock', () => {
  const prevMode = process.env.VITE_API_MODE
  const prevUrl = process.env.VITE_API_URL
  setRuntimeTransport(null)

  try {
    process.env.VITE_API_MODE = 'http'
    delete process.env.VITE_API_URL
    assert.equal(getApiMode(), 'http')
    assert.equal(buildUrl('/cursos'), '/api/v1/cursos')

    process.env.VITE_API_MODE = 'mock'
    assert.equal(getApiMode(), 'mock')
  } finally {
    if (prevMode === undefined) delete process.env.VITE_API_MODE
    else process.env.VITE_API_MODE = prevMode

    if (prevUrl === undefined) delete process.env.VITE_API_URL
    else process.env.VITE_API_URL = prevUrl
  }
})

test('getApiMode suporta query string ?mode=mock|http|auto e isConnectionFailureError identifica falhas de rede', () => {
  const prevMode = process.env.VITE_API_MODE
  setRuntimeTransport(null)
  process.env.VITE_API_MODE = 'http'

  try {
    assert.equal(getDefaultApiMode(), 'http')

    globalThis.window = { location: { search: '?mode=mock' } }
    assert.equal(getApiMode(), 'mock')

    globalThis.window = { location: { search: '?mode=auto' } }
    assert.equal(getApiMode(), 'http')

    assert.equal(isConnectionFailureError({ status: 0 }), true)
    assert.equal(isConnectionFailureError({ status: 408 }), true)
    assert.equal(isConnectionFailureError({ status: 503 }), true)
    assert.equal(isConnectionFailureError({ status: 401 }), false)
    assert.equal(isConnectionFailureError({ status: 422 }), false)
  } finally {
    if (prevMode === undefined) delete process.env.VITE_API_MODE
    else process.env.VITE_API_MODE = prevMode
  }
})
