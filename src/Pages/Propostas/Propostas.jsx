import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import '../Login/Login.css'
import '../Admin/GerenciarReclamacoes/ModalReclamacao.css'
import './Propostas.css'
import { infoStatusProposta } from '../../utils/manifestacaoStatus.js'

export default function Propostas() {
  const { idManifestacao } = useParams()
  const [resultado, setResultado] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    async function carregarPropostas() {
      try {
        const resposta = await fetch(
          `/api/solucoes/reclamacao/${encodeURIComponent(idManifestacao)}`,
          { credentials: 'include', signal: controller.signal },
        )

        const mensagens = {
          401: 'Entre na sua conta para consultar as propostas.',
          403: 'Sua conta não tem acesso às propostas desta manifestação.',
          404: 'Manifestação não encontrada.',
        }

        if (!resposta.ok) {
          throw new Error(
            mensagens[resposta.status] ?? 'Não foi possível consultar as propostas.',
          )
        }

        const propostas = await resposta.json()
        if (!Array.isArray(propostas)) {
          throw new Error('A API não retornou uma lista de propostas.')
        }

        if (!controller.signal.aborted) {
          setResultado({ idManifestacao, propostas })
        }
      } catch (erro) {
        if (!controller.signal.aborted) {
          setResultado({ idManifestacao, erro: erro.message })
        }
      }
    }

    carregarPropostas()
    return () => controller.abort()
  }, [idManifestacao])

  const consulta = resultado?.idManifestacao === idManifestacao ? resultado : null

  return (
    <main className="login-page propostas-page">
      <section className="propostas-card" aria-labelledby="propostas-title">
        <header className="propostas-header">
          <span className="login-brand">ODRCON</span>
          <h1 id="propostas-title">Propostas de solução</h1>
          <p className="propostas-subtitulo">Manifestação #{idManifestacao}</p>
        </header>

        {!consulta ? (
          <p className="propostas-vazio" role="status">Carregando propostas...</p>
        ) : consulta.erro ? (
          <p className="login-error" role="alert">{consulta.erro}</p>
        ) : consulta.propostas.length === 0 ? (
          <p className="propostas-vazio">Nenhuma proposta registrada.</p>
        ) : (
          <div className="propostas-lista">
            {consulta.propostas.map((proposta) => {
              const statusInfo = infoStatusProposta(proposta.statusProposta)
              return (
                <article key={proposta.idProposta} className="proposta-card">
                  <div className="proposta-topo">
                    <span className="proposta-autor">
                      {proposta.autorExibicao || 'Autor não registrado'}
                    </span>
                    <span className={`proposta-status ${statusInfo.classe}`}>
                      {statusInfo.label}
                    </span>
                  </div>
                  <p className="proposta-desc">{proposta.descricaoProposta}</p>
                </article>
              )
            })}
          </div>
        )}

        <div className="propostas-links">
          <Link to="/cliente/minhas" className="propostas-voltar">
            Minhas reclamações
          </Link>
          <Link to="/" className="propostas-voltar">
            Voltar ao início
          </Link>
        </div>
      </section>
    </main>
  )
}
