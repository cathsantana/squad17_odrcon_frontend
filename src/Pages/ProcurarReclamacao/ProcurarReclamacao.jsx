import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import '../Login/Login.css'
import './ProcurarReclamacao.css'
import BarraBusca from '../../Components/BarraBusca/BarraBusca.jsx'

const STATUS = {
  RECEBIDO: 'Recebida',
  ABERTA: 'Aberta',
}

export default function ProcurarReclamacao() {
  const location = useLocation()
  const protocolo = location.state?.protocolo ?? ''

  const [resultado, setResultado] = useState(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [clienteLogado, setClienteLogado] = useState(false)

  useEffect(() => {
  const controller = new AbortController()

  async function verificarSessao() {
    try {
      const resposta = await fetch('/api/auth/me', {
        credentials: 'include',
        cache: 'no-store',
        signal: controller.signal,
      })

      if (!resposta.ok) return

      const sessao = await resposta.json()
      setClienteLogado(sessao.perfil === 'CLIENTE')
    } catch {
      // Sem sessão ou sem conexão: o link simplesmente não aparece.
    }
  }

  verificarSessao()
  return () => controller.abort()
}, [])

  useEffect(() => {
    const codigo = protocolo.trim()

    if (!codigo) {
      setResultado(null)
      setErro('')
      return
    }

    const controller = new AbortController()

    async function buscar() {
      setCarregando(true)
      setErro('')
      setResultado(null)

      try {
        const resposta = await fetch(
          `/api/reclamacao/protocolo/${encodeURIComponent(codigo)}`,
          { credentials: 'include', signal: controller.signal }
        )

        if (resposta.status === 404) {
          setErro('Protocolo não encontrado.')
          return
        }
        if (!resposta.ok) throw new Error()

        setResultado(await resposta.json())
      } catch {
        if (controller.signal.aborted) return
        setErro('Erro ao buscar. Tente novamente.')
      } finally {
        if (!controller.signal.aborted) setCarregando(false)
      }
    }

    buscar()
    return () => controller.abort()
  }, [protocolo])

  const data = resultado ? new Date(resultado.criadoEm) : null
  const dataFormatada =
    data && !Number.isNaN(data.getTime()) ? data.toLocaleString('pt-BR') : ''

  return (
    <main className="login-page procurar-page">
      <section className="procurar-card" aria-labelledby="procurar-title">
        <h1 id="procurar-title">Procurar reclamação</h1>
        <p className="procurar-descricao">
          Digite o protocolo para consultar o andamento de uma reclamação.
        </p>

        <BarraBusca />

        <div className="procurar-resultado">
          {carregando && <p role="status">Buscando...</p>}
          {erro && <p className="login-error" role="alert">{erro}</p>}

          {resultado && (
            <article className="procurar-detalhes">
              <dl>
                <div>
                  <dt>Protocolo</dt>
                  <dd>{resultado.protocoloUnico}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{STATUS[resultado.status] ?? resultado.status}</dd>
                </div>
                {dataFormatada && (
                  <div>
                    <dt>Enviada em</dt>
                    <dd>{dataFormatada}</dd>
                  </div>
                )}
              </dl>

              <section className="procurar-texto">
                <h2>Descrição</h2>
                <p>{resultado.descricaoOriginal}</p>
              </section>
            </article>
          )}
        </div>

         <div className="procurar-links">
          {clienteLogado && (
            <Link to="/cliente" className="procurar-voltar">
              Voltar à área do cliente
            </Link>
          )}
          <Link to="/" className="procurar-voltar">
            Página inicial
          </Link>
        </div>
      </section>
    </main>
  )
}