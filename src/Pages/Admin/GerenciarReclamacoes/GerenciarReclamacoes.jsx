import { useEffect, useMemo, useState } from 'react'
import ModalReclamacao from './ModalReclamacao.jsx'
import './GerenciarReclamacoes.css'

function formatarData(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function badgeStatus(status) {
  if (!status) return { classe: 'badge--outro', label: '—' }
  const s = status.toUpperCase()
  if (s === 'RECEBIDO')              return { classe: 'badge--recebido',    label: 'Recebido' }
  if (s === 'EM_ACORDO')             return { classe: 'badge--acordo',      label: 'Em acordo' }
  if (s === 'AGUARDANDO_ASSINATURA') return { classe: 'badge--assinatura',  label: 'Ag. assinatura' }
  if (s === 'RESOLVIDA')             return { classe: 'badge--resolvido',   label: 'Resolvida' }
  return { classe: 'badge--outro', label: status }
}

const FILTROS_INICIAIS = {
  texto: '',
  status: '',
  tipoUsuario: '',
  dataInicio: '',
  dataFim: '',
  temPropostaPendente: false,
  temAnexo: false,
}

export default function GerenciarReclamacoes() {
  const [reclamacoes, setReclamacoes] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS)
  const [selecionadaId, setSelecionadaId] = useState(null)  // ID da reclamação aberta no modal

  const selecionada = useMemo(
    () => reclamacoes.find((r) => r.idManifestacao === selecionadaId) ?? null,
    [reclamacoes, selecionadaId]
  )

  // ── Busca todas as reclamações da empresa via novo endpoint admin ──
  useEffect(() => {
    const controller = new AbortController()

    async function carregar() {
      setCarregando(true)
      setErro('')
      try {
        const resposta = await fetch('/api/reclamacao/admin', {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        })

        if (resposta.status === 401) {
          throw new Error('Sessão expirada. Faça login novamente.')
        }
        if (resposta.status === 403) {
          throw new Error('Sem permissão para acessar as reclamações.')
        }
        if (!resposta.ok) {
          throw new Error('Não foi possível carregar as reclamações.')
        }

        const dados = await resposta.json()
        if (!Array.isArray(dados)) throw new Error('Resposta inválida do servidor.')
        setReclamacoes(dados)
      } catch (err) {
        if (controller.signal.aborted) return
        setErro(err.message || 'Erro ao carregar reclamações.')
      } finally {
        if (!controller.signal.aborted) setCarregando(false)
      }
    }

    carregar()
    return () => controller.abort()
  }, [])

  // ── Filtragem local sobre o array completo ──
  const filtradas = useMemo(() => {
    return reclamacoes.filter((r) => {
      const texto = filtros.texto.trim().toLowerCase()
      if (texto) {
        const haystack = [
          r.protocoloUnico,
          r.descricaoOriginal,
        ].join(' ').toLowerCase()
        if (!haystack.includes(texto)) return false
      }

      if (filtros.status && r.status !== filtros.status) return false

      if (filtros.tipoUsuario === 'identificada' && r.anonimo !== false) return false
      if (filtros.tipoUsuario === 'anonima'      && r.anonimo !== true)  return false

      if (filtros.dataInicio) {
        const inicio = new Date(filtros.dataInicio + 'T00:00:00')
        if (new Date(r.criadoEm) < inicio) return false
      }
      if (filtros.dataFim) {
        const fim = new Date(filtros.dataFim + 'T23:59:59')
        if (new Date(r.criadoEm) > fim) return false
      }

      if (filtros.temPropostaPendente && !r.temPropostaPendente) return false
      if (filtros.temAnexo            && !r.temAnexo)            return false

      return true
    })
  }, [reclamacoes, filtros])

  function atualizarFiltro(campo, valor) {
    setFiltros((prev) => ({ ...prev, [campo]: valor }))
  }

  function limparFiltros() {
    setFiltros(FILTROS_INICIAIS)
  }

  // Atualiza o card na lista (ex: status mudou após aceitar proposta)
  function atualizarReclamacaoLocal(idManifestacao, novosDados) {
    setReclamacoes((prev) =>
      prev.map((r) =>
        r.idManifestacao === idManifestacao ? { ...r, ...novosDados } : r
      )
    )
  }

  return (
    <section className="gerenciar">

      {/* ── BARRA LATERAL DE FILTROS ── */}
      <aside className="gerenciar-sidebar" aria-label="Filtros">
        <h2>Filtros</h2>

        {/* Pesquisa por texto */}
        <div className="filtro-grupo">
          <label htmlFor="filtro-texto">Pesquisar</label>
          <input
            id="filtro-texto"
            type="text"
            placeholder="Protocolo ou palavras-chave..."
            value={filtros.texto}
            onChange={(e) => atualizarFiltro('texto', e.target.value)}
          />
        </div>

        <hr className="filtro-separador" />

        {/* Filtro por status */}
        <div className="filtro-grupo">
          <label htmlFor="filtro-status">Status</label>
          <select
            id="filtro-status"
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

        {/* Filtro por tipo de usuário */}
        <div className="filtro-grupo">
          <label htmlFor="filtro-tipo">Tipo de solicitante</label>
          <select
            id="filtro-tipo"
            value={filtros.tipoUsuario}
            onChange={(e) => atualizarFiltro('tipoUsuario', e.target.value)}
          >
            <option value="">Todos</option>
            <option value="identificada">Identificada</option>
            <option value="anonima">Anônima</option>
          </select>
        </div>

        <hr className="filtro-separador" />

        {/* Filtro por data */}
        <div className="filtro-grupo">
          <label>Período de criação</label>
          <div className="filtro-datas">
            <input
              id="filtro-data-inicio"
              type="date"
              aria-label="Data inicial"
              value={filtros.dataInicio}
              onChange={(e) => atualizarFiltro('dataInicio', e.target.value)}
            />
            <input
              id="filtro-data-fim"
              type="date"
              aria-label="Data final"
              value={filtros.dataFim}
              onChange={(e) => atualizarFiltro('dataFim', e.target.value)}
            />
          </div>
        </div>

        <hr className="filtro-separador" />

        {/* Filtros extras por checkbox */}
        <div className="filtro-grupo">
          <label>Filtros extras</label>
          <div className="filtro-checks">
            <label className="filtro-check-label" htmlFor="filtro-proposta">
              <input
                id="filtro-proposta"
                type="checkbox"
                checked={filtros.temPropostaPendente}
                onChange={(e) => atualizarFiltro('temPropostaPendente', e.target.checked)}
              />
              Com proposta pendente
            </label>
            <label className="filtro-check-label" htmlFor="filtro-anexo">
              <input
                id="filtro-anexo"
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
          id="btn-limpar-filtros"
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
          <h1 className="gerenciar-titulo">Reclamações</h1>
          {!carregando && !erro && (
            <span className="gerenciar-contador" aria-live="polite">
              {filtradas.length} de {reclamacoes.length} registro{reclamacoes.length !== 1 ? 's' : ''}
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
                ? 'Nenhuma reclamação registrada ainda.'
                : 'Nenhuma reclamação encontrada com os filtros aplicados.'}
            </p>
          </div>
        )}

        {!carregando && !erro && filtradas.map((r) => {
          const { classe, label } = badgeStatus(r.status)
          return (
            <button
              key={r.idManifestacao}
              id={`reclamacao-${r.idManifestacao}`}
              className="reclamacao-card"
              type="button"
              onClick={() => setSelecionadaId(r.idManifestacao)}
              aria-label={`Reclamação ${r.protocoloUnico}, status ${label}`}
            >
              <div className="card-linha-topo">
                <span className="card-protocolo">{r.protocoloUnico}</span>
                <span className="card-data">{formatarData(r.criadoEm)}</span>
              </div>

              <p className="card-desc">{r.descricaoOriginal}</p>

              <div className="card-badges">
                <span className={`badge ${classe}`}>{label}</span>
                {r.anonimo && (
                  <span className="badge badge--anonimo">Anônima</span>
                )}
                <span className={`badge ${!r.anonimo && r.desejaAcordo ? 'badge--com-acordo' : 'badge--sem-acordo'}`}>
                  {!r.anonimo && r.desejaAcordo ? 'Com acordo' : 'Sem acordo'}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {/* ── MODAL DE DETALHES ── */}
      {selecionada && (
        <ModalReclamacao
          reclamacao={selecionada}
          onFechar={() => setSelecionadaId(null)}
          onAtualizar={atualizarReclamacaoLocal}
        />
      )}
    </section>
  )
}
