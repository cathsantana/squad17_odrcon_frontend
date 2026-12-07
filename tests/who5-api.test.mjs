import test from 'node:test'
import assert from 'node:assert/strict'
import { enviarAvaliacaoWho5 } from '../src/api.js'

test('enviarAvaliacaoWho5 envia payload sem email usando token CSRF e retorna mensagem no 201', async () => {
  const chamadas = []
  const originalFetch = globalThis.fetch

  globalThis.fetch = async (url, options) => {
    chamadas.push({ url, options })

    if (url === '/api/auth/csrf') {
      return new Response(
        JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'csrf-123' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }

    if (url === '/api/who5/avaliacoes') {
      return new Response(
        JSON.stringify({ mensagem: 'Avaliacao registrada com sucesso.' }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      )
    }

    throw new Error(`URL inesperada: ${url}`)
  }

  try {
    const respostas = { q1: 4, q2: 3, q3: 5, q4: 2, q5: 4 }
    const retorno = await enviarAvaliacaoWho5(respostas)

    assert.equal(retorno.mensagem, 'Avaliacao registrada com sucesso.')
    assert.equal(chamadas.length, 2)

    const post = chamadas[1]
    assert.equal(post.options.method, 'POST')
    assert.equal(post.options.credentials, 'include')
    assert.equal(post.options.headers['X-CSRF-TOKEN'], 'csrf-123')
    assert.equal(post.options.headers['Content-Type'], 'application/json')

    const corpo = JSON.parse(post.options.body)
    assert.equal('identificacao' in corpo, false)
    assert.deepEqual(corpo.avaliacao.respostas, respostas)
    assert.equal(typeof corpo.avaliacao.preenchidaEm, 'string')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('enviarAvaliacaoWho5 traduz erros 400, 401 e 403 do backend', async () => {
  const originalFetch = globalThis.fetch
  let statusAtual = 403
  let bodyAtual = { erros: ['Identificacao invalida.'] }

  globalThis.fetch = async (url) => {
    if (url === '/api/auth/csrf') {
      return new Response(
        JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'csrf-123' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response(JSON.stringify(bodyAtual), {
      status: statusAtual,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    await assert.rejects(
      () => enviarAvaliacaoWho5({ q1: 1, q2: 1, q3: 1, q4: 1, q5: 1 }),
      /Identificacao invalida\./,
    )

    statusAtual = 401
    bodyAtual = { erros: ['Faca login.'] }
    await assert.rejects(
      () => enviarAvaliacaoWho5({ q1: 1, q2: 1, q3: 1, q4: 1, q5: 1 }),
      /Faca login\./,
    )

    statusAtual = 400
    bodyAtual = { erros: ['Dados invalidos.'] }
    await assert.rejects(
      () => enviarAvaliacaoWho5({ q1: 1, q2: 1, q3: 1, q4: 1, q5: 1 }),
      /Dados invalidos\./,
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})
