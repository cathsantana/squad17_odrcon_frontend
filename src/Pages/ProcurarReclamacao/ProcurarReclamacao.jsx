import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import BarraBusca from '../../Components/BarraBusca/BarraBusca.jsx'
import Modal from '../../Components/Modal/Modal.jsx'
import ModalClienteReclamacao from '../../Components/ModalClienteReclamacao/ModalClienteReclamacao.jsx'
import ModalReclamacao from '../Admin/GerenciarReclamacoes/ModalReclamacao.jsx'
import {
  formatarDataCurta,
  formatarDataHora,
  infoStatusManifestacao,
} from '../../utils/manifestacaoStatus.js'
import '../Login/Login.css'
import '../Admin/GerenciarReclamacoes/GerenciarReclamacoes.css'
import '../Admin/GerenciarReclamacoes/ModalReclamacao.css'
import './ProcurarReclamacao.css'

const PERFIS_EQUIPE = ['ADMIN', 'RESPONSAVEL']

export default function ProcurarReclamacao() {
  const location = useLocation()
  const protocolo = location.state?.protocolo ?? ''

  const [resultado, setResultado] = useState(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [sessao, setSessao] = useState(null)
  const [protocoloModalAberto, setProtocoloModalAberto] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    async function verificarSessao() {
      try {
        const resposta = await fetch('/api/auth/me', {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        })

        if (!resposta.ok) {
          setSessao(null)
          return
        }

        setSessao(await resposta.json())
      } catch {
        if (!controller.signal.aborted) {
          setSessao(null)
        }
      }
    }

    verificarSessao()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const codigo = protocolo.trim()

    if (!codigo) {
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
          { credentials: 'include', cache: 'no-store', signal: controller.signal }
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

  const codigoAtivo = protocolo.trim()
  const resultadoVisivel = codigoAtivo ? resultado : null
  const erroVisivel = codigoAtivo ? erro : ''
  const modalAberto = Boolean(
    resultadoVisivel && protocoloModalAberto === resultadoVisivel.protocoloUnico
  )

  const ehEquipe = Boolean(sessao && PERFIS_EQUIPE.includes(sessao.perfil))
  const ehCliente = ['CLIENTE', 'COLABORADOR'].includes(sessao?.perfil)
  const podeInteragir = Boolean(sessao && resultadoVisivel?.podeInteragir)

  function atualizarResultadoLocal(idManifestacao, novosDados) {
    setResultado((prev) =>
      prev && prev.idManifestacao === idManifestacao
        ? { ...prev, ...novosDados }
        : prev
    )
  }

  const statusInfo = infoStatusManifestacao(resultadoVisivel?.status)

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
          {erroVisivel && (
            <p className="login-error" role="alert">
              {erroVisivel}
            </p>
          )}

          {resultadoVisivel && (
            <div className="procurar-lista">
              <button
                type="button"
                className="reclamacao-card"
                onClick={() =>
                  setProtocoloModalAberto(resultadoVisivel.protocoloUnico)
                }
                aria-label={`Expandir reclamação ${resultadoVisivel.protocoloUnico}, status ${statusInfo.badgeLabel}`}
              >
                <div className="card-linha-topo">
                  <span className="card-protocolo">
                    {resultadoVisivel.protocoloUnico}
                  </span>
                  <span className="card-data">
                    {formatarDataCurta(resultadoVisivel.criadoEm)}
                  </span>
                </div>

                <p className="card-desc">{resultadoVisivel.descricaoOriginal}</p>

                <div className="card-badges">
                  <span className={`badge ${statusInfo.badgeClasse}`}>
                    {statusInfo.badgeLabel}
                  </span>
                  {resultadoVisivel.anonimo && (
                    <span className="badge badge--anonimo">Anônima</span>
                  )}
                  {resultadoVisivel.desejaAcordo !== null &&
                    resultadoVisivel.desejaAcordo !== undefined && (
                      <span
                        className={`badge ${
                          resultadoVisivel.desejaAcordo
                            ? 'badge--com-acordo'
                            : 'badge--sem-acordo'
                        }`}
                      >
                        {resultadoVisivel.desejaAcordo
                          ? 'Com acordo'
                          : 'Sem acordo'}
                      </span>
                    )}
                </div>
              </button>
              <p className="procurar-dica">
                Clique na reclamação acima para expandir os detalhes.
              </p>
            </div>
          )}
        </div>

        <div className="procurar-links">
          {ehCliente && (
            <>
              <Link to="/cliente" className="procurar-voltar">
                {sessao?.perfil === 'COLABORADOR'
                  ? 'Voltar à área do colaborador'
                  : 'Voltar à área do cliente'}
              </Link>
              <Link to="/cliente/minhas" className="procurar-voltar">
                Minhas reclamações
              </Link>
            </>
          )}
          {ehEquipe && (
            <Link to="/admin" className="procurar-voltar">
              Voltar à área administrativa
            </Link>
          )}
          {!sessao && (
            <Link to="/login" className="procurar-voltar">
              Fazer login
            </Link>
          )}
          <Link to="/" className="procurar-voltar">
            Página inicial
          </Link>
        </div>
      </section>

      {modalAberto && ehEquipe && podeInteragir && (
        <ModalReclamacao
          reclamacao={resultadoVisivel}
          onFechar={() => setProtocoloModalAberto(null)}
          onAtualizar={atualizarResultadoLocal}
        />
      )}

      {modalAberto && ehCliente && podeInteragir && (
        <ModalClienteReclamacao
          reclamacao={resultadoVisivel}
          onFechar={() => setProtocoloModalAberto(null)}
          onAtualizar={atualizarResultadoLocal}
        />
      )}

      {modalAberto && !podeInteragir && (
        <Modal
          titulo={`Reclamação — ${resultadoVisivel.protocoloUnico}`}
          onFechar={() => setProtocoloModalAberto(null)}
        >
          <style>{`.modal { max-width: 760px !important; }`}</style>

          <section className="modal-secao">
            <h3 className="modal-secao-titulo">Detalhes</h3>

            <div className="detalhe-grid">
              <div className="detalhe-item">
                <span className="detalhe-label">Protocolo</span>
                <span className="detalhe-valor detalhe-mono">
                  {resultadoVisivel.protocoloUnico}
                </span>
              </div>
              <div className="detalhe-item">
                <span className="detalhe-label">Status</span>
                <span className={`detalhe-badge ${statusInfo.detalheClasse}`}>
                  {statusInfo.label}
                </span>
              </div>
              <div className="detalhe-item">
                <span className="detalhe-label">Registrada em</span>
                <span className="detalhe-valor">
                  {formatarDataHora(resultadoVisivel.criadoEm)}
                </span>
              </div>
              <div className="detalhe-item">
                <span className="detalhe-label">Solicitante</span>
                <span className="detalhe-valor">
                  {resultadoVisivel.anonimo ? 'Anônimo' : 'Identificado'}
                </span>
              </div>
            </div>

            <div className="detalhe-descricao">
              {resultadoVisivel.descricaoOriginal}
            </div>
          </section>

          <section className="modal-secao">
            <h3 className="modal-secao-titulo">Acompanhamento e interação</h3>
            <div className="procurar-bloqueio-box">
              <p>
                {!sessao
                  ? 'Você está visualizando apenas os detalhes públicos deste protocolo. Faça login para visualizar anexos, propostas de solução e interagir com esta reclamação.'
                  : 'Somente visualização: apenas o solicitante identificado desta reclamação ou a equipe responsável pela empresa podem visualizar anexos e interagir.'}
              </p>
              {!sessao && (
                <Link to="/login" className="procurar-login-link">
                  Fazer login
                </Link>
              )}
            </div>
          </section>
        </Modal>
      )}
    </main>
  )
}
