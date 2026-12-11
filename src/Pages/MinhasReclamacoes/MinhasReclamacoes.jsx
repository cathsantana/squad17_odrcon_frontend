import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import BotaoSair from '../../Components/BotaoSair/BotaoSair.jsx'
import ModalClienteReclamacao from '../../Components/ModalClienteReclamacao/ModalClienteReclamacao.jsx'
import {
  formatarDataCurta,
  infoStatusManifestacao,
} from '../../utils/manifestacaoStatus.js'
import '../Admin/GerenciarReclamacoes/GerenciarReclamacoes.css'
import './MinhasReclamacoes.css'

const FILTROS_INICIAIS = {
  texto: '',
  status: '',
  dataInicio: '',
  dataFim: '',
  temPropostaPendente: false,
  temAnexo: false,
}

export default function MinhasReclamacoes() {
  const navigate = useNavigate()
  const [reclamacoes, setReclamacoes] = useState([])
  const [perfil, setPerfil] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS)
  const [selecionadaId, setSelecionadaId] = useState(null)

  const selecionada = useMemo(
    () => reclamacoes.find((r) => r.idManifestacao === selecionadaId) ?? null,
    [reclamacoes, selecionadaId]
  )

  useEffect(() => {
    const controller = new AbortController()

    async function carregar() {
      setCarregando(true)
      setErro('')
      try {
        const [respostaSessao, resposta] = await Promise.all([
          fetch('/api/auth/me', {
            credentials: 'include',
            cache: 'no-store',
            signal: controller.signal,
          }),
          fetch('/api/reclamacao/minhas', {
            credentials: 'include',
            cache: 'no-store',
            signal: controller.signal,
          }),
        ])

        if (respostaSessao.status === 401 || resposta.status === 401) {
          navigate('/login', { replace: true })
          return
        }

        if (respostaSessao.ok) {
          const sessao = await respostaSessao.json().catch(() => null)
          setPerfil(sessao?.perfil ?? '')
        }

        if (!resposta.ok) {
          throw new Error('Não foi possível carregar suas reclamações.')
        }

        const dados = await resposta.json()
        setReclamacoes(Array.isArray(dados) ? dados : [])
      } catch (error) {
        if (controller.signal.aborted) return
        setErro(error.message || 'Não foi possível conectar ao servidor.')
      } finally {
        if (!controller.signal.aborted) setCarregando(false)
      }
    }

    carregar()
    return () => controller.abort()
  }, [navigate])

  const filtradas = useMemo(() => {
    return reclamacoes.filter((r) => {
      const texto = filtros.texto.trim().toLowerCase()
      if (texto) {
        const haystack = [r.protocoloUnico, r.descricaoOriginal]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(texto)) return false
      }

      if (filtros.status && r.status !== filtros.status) return false

      if (filtros.dataInicio) {
        const inicio = new Date(filtros.dataInicio + 'T00:00:00')
        if (new Date(r.criadoEm) < inicio) return false
      }
      if (filtros.dataFim) {
        const fim = new Date(filtros.dataFim + 'T23:59:59')
        if (new Date(r.criadoEm) > fim) return false
      }

      if (filtros.temPropostaPendente && !r.temPropostaPendente) return false
      if (filtros.temAnexo && !r.temAnexo) return false

      return true
    })
  }, [reclamacoes, filtros])

  function atualizarFiltro(campo, valor) {
    setFiltros((prev) => ({ ...prev, [campo]: valor }))
  }

  function limparFiltros() {
    setFiltros(FILTROS_INICIAIS)
  }

  function atualizarReclamacaoLocal(idManifestacao, novosDados) {
    setReclamacoes((prev) =>
      prev.map((r) =>
        r.idManifestacao === idManifestacao ? { ...r, ...novosDados } : r
      )
    )
  }

  return (
    <div className="minhas-wrapper">
      <header className="minhas-header">
        <div className="minhas-brand">
          ODRCON
          <span>
            {perfil === 'COLABORADOR' ? 'Área do Colaborador' : 'Área do Cliente'}
          </span>
        </div>

        <div className="minhas-header-acoes">
          <Link to="/cliente" className="minhas-header-link">
            {perfil === 'COLABORADOR'
              ? '← Área do colaborador'
              : '← Área do cliente'}
          </Link>
          <Link
            to="/cliente/nova"
            className="minhas-header-link minhas-header-link--primario"
          >
            Nova reclamação
          </Link>
          <BotaoSair />
        </div>
      </header>

      <main className="minhas-conteudo">
        <section className="gerenciar" aria-labelledby="minhas-title">
          {/* ── BARRA LATERAL DE FILTROS ── */}
          <aside className="gerenciar-sidebar" aria-label="Filtros">
            <h2>Filtros</h2>

            <div className="filtro-grupo">
              <label htmlFor="minhas-filtro-texto">Pesquisar</label>
              <input
                id="minhas-filtro-texto"
                type="text"
                placeholder="Protocolo ou palavras-chave..."
                value={filtros.texto}
                onChange={(e) => atualizarFiltro('texto', e.target.value)}
              />
            </div>

            <hr className="filtro-separador" />

            <div className="filtro-grupo">
              <label htmlFor="minhas-filtro-status">Status</label>
              <select
                id="minhas-filtro-status"
                value={filtros.status}
                onChange={(e) => atualizarFiltro('status', e.target.value)}
              >
                <option value="">Todos os status</option>
                <option value="RECEBIDO">Recebido</option>
                <option value="EM_ACORDO">Em acordo</option>
                <option value="AGUARDANDO_ASSINATURA">Aguardando assinatura</option>
                <option value="RESOLVIDA">Resolvida</option>
              </select>
            </div>

            <hr className="filtro-separador" />

            <div className="filtro-grupo">
              <label>Período de criação</label>
              <div className="filtro-datas">
                <input
                  id="minhas-filtro-data-inicio"
                  type="date"
                  aria-label="Data inicial"
                  value={filtros.dataInicio}
                  onChange={(e) => atualizarFiltro('dataInicio', e.target.value)}
                />
                <input
                  id="minhas-filtro-data-fim"
                  type="date"
                  aria-label="Data final"
                  value={filtros.dataFim}
                  onChange={(e) => atualizarFiltro('dataFim', e.target.value)}
                />
              </div>
            </div>

            <hr className="filtro-separador" />

            <div className="filtro-grupo">
              <label>Filtros extras</label>
              <div className="filtro-checks">
                <label className="filtro-check-label" htmlFor="minhas-filtro-proposta">
                  <input
                    id="minhas-filtro-proposta"
                    type="checkbox"
                    checked={filtros.temPropostaPendente}
                    onChange={(e) =>
                      atualizarFiltro('temPropostaPendente', e.target.checked)
                    }
                  />
                  Com proposta pendente
                </label>
                <label className="filtro-check-label" htmlFor="minhas-filtro-anexo">
                  <input
                    id="minhas-filtro-anexo"
                    type="checkbox"
                    checked={filtros.temAnexo}
                    onChange={(e) => atualizarFiltro('temAnexo', e.target.checked)}
                  />
                  Com arquivo anexo
                </label>
              </div>
            </div>

            <hr className="filtro-separador" />

            <button
              className="filtro-limpar"
              type="button"
              onClick={limparFiltros}
            >
              Limpar filtros
            </button>
          </aside>

          {/* ── LISTA DE RECLAMAÇÕES ── */}
          <div className="gerenciar-lista">
            <div className="gerenciar-topo">
              <h1 id="minhas-title" className="gerenciar-titulo">
                Minhas reclamações
              </h1>
              {!carregando && !erro && (
                <span className="gerenciar-contador" aria-live="polite">
                  {filtradas.length} de {reclamacoes.length} registro
                  {reclamacoes.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>

            {carregando && (
              <div className="gerenciar-estado" role="status">
                <p>Carregando reclamações...</p>
              </div>
            )}

            {!carregando && erro && (
              <div className="gerenciar-estado" role="alert">
                <p>{erro}</p>
              </div>
            )}

            {!carregando && !erro && filtradas.length === 0 && (
              <div className="gerenciar-estado">
                <p>
                  {reclamacoes.length === 0
                    ? 'Você ainda não fez nenhuma reclamação.'
                    : 'Nenhuma reclamação encontrada com os filtros aplicados.'}
                </p>
              </div>
            )}

            {!carregando &&
              !erro &&
              filtradas.map((r) => {
                const { badgeClasse, badgeLabel } = infoStatusManifestacao(r.status)
                return (
                  <button
                    key={r.idManifestacao}
                    className="reclamacao-card"
                    type="button"
                    onClick={() => setSelecionadaId(r.idManifestacao)}
                    aria-label={`Reclamação ${r.protocoloUnico}, status ${badgeLabel}`}
                  >
                    <div className="card-linha-topo">
                      <span className="card-protocolo">{r.protocoloUnico}</span>
                      <span className="card-data">{formatarDataCurta(r.criadoEm)}</span>
                    </div>

                    <p className="card-desc">{r.descricaoOriginal}</p>

                    <div className="card-badges">
                      <span className={`badge ${badgeClasse}`}>{badgeLabel}</span>
                      {r.anonimo && (
                        <span className="badge badge--anonimo">Anônima</span>
                      )}
                      <span
                        className={`badge ${
                          !r.anonimo && r.desejaAcordo ? 'badge--com-acordo' : 'badge--sem-acordo'
                        }`}
                      >
                        {!r.anonimo && r.desejaAcordo ? 'Com acordo' : 'Sem acordo'}
                      </span>
                    </div>
                  </button>
                )
              })}
          </div>
        </section>
      </main>

      {selecionada && (
        <ModalClienteReclamacao
          reclamacao={selecionada}
          onFechar={() => setSelecionadaId(null)}
          onAtualizar={atualizarReclamacaoLocal}
        />
      )}
    </div>
  )
}
