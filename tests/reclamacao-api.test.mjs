import test from 'node:test'
import assert from 'node:assert/strict'
import { registrarReclamacao } from '../src/api.js'

function mockCsrfEReclamacao(status, body, contentType = 'application/json') {
  return async (url) => {
    if (url === '/api/auth/csrf') {
      return new Response(
        JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'csrf-123' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }

    return new Response(
      typeof body === 'string' ? body : JSON.stringify(body),
      {
        status,
        headers: contentType ? { 'Content-Type': contentType } : {},
      },
    )
  }
}

test('registrarReclamacao exibe mensagem clara para 415 e 413', async () => {
  const originalFetch = globalThis.fetch

  try {
    globalThis.fetch = mockCsrfEReclamacao(415, { status: 415, error: 'Unsupported Media Type' })
    await assert.rejects(
      () => registrarReclamacao(new FormData()),
      /Tipo de arquivo não permitido/,
    )

    globalThis.fetch = mockCsrfEReclamacao(413, { status: 413, error: 'Payload Too Large' })
    await assert.rejects(
      () => registrarReclamacao(new FormData()),
      /excede o tamanho máximo permitido \(10 MB\)/,
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('registrarReclamacao usa texto com "reclamação" no fallback de erro e sucesso', async () => {
  const originalFetch = globalThis.fetch

  try {
    globalThis.fetch = mockCsrfEReclamacao(500, {}, 'application/json')
    await assert.rejects(
      () => registrarReclamacao(new FormData()),
      /Não foi possível registrar a reclamação\. Tente novamente\./,
    )

    globalThis.fetch = mockCsrfEReclamacao(201, { protocolo: '123456789' }, 'application/json')
    const ok = await registrarReclamacao(new FormData())
    assert.equal(ok.mensagem, 'Reclamação registrada com sucesso.')
    assert.equal(ok.protocolo, '123456789')
  } finally {
    globalThis.fetch = originalFetch
  }
})
