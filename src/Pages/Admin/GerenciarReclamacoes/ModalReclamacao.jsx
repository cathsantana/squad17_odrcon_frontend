import { useCallback, useEffect, useState } from 'react'
import Modal from '../../../Components/Modal/Modal.jsx'
import './ModalReclamacao.css'

function formatarDataHora(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function badgeDetalheClasse(status) {
  if (!status) return 'detalhe-badge--outro'
  const s = status.toUpperCase()
  if (s === 'RECEBIDO')              return 'detalhe-badge--recebido'
  if (s === 'EM_ACORDO')             return 'detalhe-badge--acordo'
  if (s === 'AGUARDANDO_ASSINATURA') return 'detalhe-badge--assinatura'
  if (s === 'RESOLVIDA')             return 'detalhe-badge--resolvido'
  return 'detalhe-badge--outro'
}

function badgePropostaClasse(status) {
  if (!status) return 'proposta-status--pendente'
  const s = status.toUpperCase()
  if (s === 'PENDENTE')          return 'proposta-status--pendente'
  if (s === 'AGUARDANDO_ACORDO') return 'proposta-status--aguardando'
  if (s === 'ACEITA')            return 'proposta-status--aceita'
  if (s === 'CONCLUIDA')         return 'proposta-status--aceita'
  if (s === 'RECUSADA')          return 'proposta-status--recusada'
  return 'proposta-status--pendente'
}

function badgePropostaLabel(status) {
  if (!status) return 'Pendente'
  const s = status.toUpperCase()
  if (s === 'PENDENTE')          return 'Pendente'
  if (s === 'AGUARDANDO_ACORDO') return 'Aguardando acordo'
  if (s === 'ACEITA')            return 'Aceita'
  if (s === 'CONCLUIDA')         return 'Concluída'
  if (s === 'RECUSADA')          return 'Recusada'
  return status
}

// ── Helper CSRF ──────────────────────────────────────────────────────────────
async function obterCsrf() {
  const r = await fetch('/api/auth/csrf', {
    credentials: 'include',
    cache: 'no-store',
  })
  if (!r.ok) throw new Error('Não foi possível obter o token de segurança.')
  const { headerName, token } = await r.json()
  if (!headerName || !token) throw new Error('Token de segurança inválido.')
  return { headerName, token }
}

// ── Componente card de proposta / sugestão ───────────────────────────────────
function PropostaCard({ proposta, somenteLeitura, bloqueado, onAtualizar }) {
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState('')

  // Aceitar/Recusar apenas no modo COM ACORDO, para proposta DO SOLICITANTE em aberto
  const estaAberta =
    proposta.statusProposta === 'PENDENTE' ||
    proposta.statusProposta === 'AGUARDANDO_ACORDO'

  const podeAgir =
    !somenteLeitura &&
    !bloqueado &&
    estaAberta &&
    proposta.origemProposta === 'SOLICITANTE'

  async function agir(acao) {
    if (processando) return
    setProcessando(true)
    setErro('')
    try {
      const { headerName, token } = await obterCsrf()
      const resposta = await fetch(`/api/solucoes/${proposta.idProposta}/${acao}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { [headerName]: token },
      })
      if (!resposta.ok) {
        const msg = await resposta.text().catch(() => '')
        throw new Error(msg || `Não foi possível ${acao === 'aceitar' ? 'aceitar' : 'recusar'} a proposta.`)
      }
      onAtualizar(proposta.idProposta, acao === 'aceitar' ? 'ACEITA' : 'RECUSADA')
    } catch (err) {
      setErro(err.message || 'Ocorreu um erro.')
    } finally {
      setProcessando(false)
    }
  }

  return (
    <div className="proposta-card" id={`proposta-${proposta.idProposta}`}>
      <div className="proposta-topo">
        <span className="proposta-autor">{proposta.autorExibicao || 'Autor não registrado'}</span>
        {!somenteLeitura && (
          <span className={`proposta-status ${badgePropostaClasse(proposta.statusProposta)}`}>
            {badgePropostaLabel(proposta.statusProposta)}
          </span>
        )}
      </div>

      <p className="proposta-desc">{proposta.descricaoProposta}</p>

      {!somenteLeitura && proposta.desejaAcordo && proposta.origemProposta === 'SOLICITANTE' && (
        <p className="proposta-acordo">★ Solicitante deseja formalizar acordo</p>
      )}

      {/* Aceitar/Recusar apenas propostas do SOLICITANTE em aberto (modo COM ACORDO) */}
      {podeAgir && (
        <div className="proposta-acoes">
          <button
            id={`btn-aceitar-${proposta.idProposta}`}
            type="button"
            className="btn-aceitar"
            onClick={() => agir('aceitar')}
            disabled={processando}
          >
            {processando ? 'Aguarde...' : 'Aceitar'}
          </button>
          <button
            id={`btn-recusar-${proposta.idProposta}`}
            type="button"
            className="btn-recusar"
            onClick={() => agir('recusar')}
            disabled={processando}
          >
            {processando ? 'Aguarde...' : 'Recusar'}
          </button>
        </div>
      )}

      {erro && <p className="proposta-erro" role="alert">{erro}</p>}
    </div>
  )
}

// ── Componente principal do modal ────────────────────────────────────────────
export default function ModalReclamacao({ reclamacao, onFechar, onAtualizar }) {
  const [propostas, setPropostas] = useState([])
  const [carregandoPropostas, setCarregandoPropostas] = useState(true)
  const [erroPropostas, setErroPropostas] = useState('')

  // Form nova proposta
  const [descricao, setDescricao] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState('')
  const [envioOk, setEnvioOk] = useState(false)

  // Modalidade: COM ACORDO (negociação) vs SEM ACORDO (tratativa direta)
  const comAcordo =
    Boolean(reclamacao.desejaAcordo) ||
    propostas.some((p) => Boolean(p.desejaAcordo))

  // Bloquear formulário: reclamação já resolvida/aguardando assinatura OU já existe proposta aceita no modo acordo
  const bloqueioForm =
    reclamacao.status === 'RESOLVIDA' ||
    reclamacao.status === 'AGUARDANDO_ASSINATURA' ||
    (comAcordo && propostas.some((p) => p.statusProposta === 'ACEITA'))

  const mensagemBloqueio =
    reclamacao.status === 'AGUARDANDO_ASSINATURA'
      ? 'Esta reclamação está aguardando assinatura formal do acordo pelo solicitante. Não é possível enviar novas propostas.'
      : 'Esta reclamação já foi marcada como resolvida. Não é possível registrar novas alterações.'

  // ── Busca propostas ao abrir ──
  const buscarPropostas = useCallback(async () => {
    setCarregandoPropostas(true)
    setErroPropostas('')
    try {
      const r = await fetch(
        `/api/solucoes/reclamacao/${reclamacao.idManifestacao}`,
        { credentials: 'include', cache: 'no-store' }
      )
      if (!r.ok) throw new Error('Não foi possível carregar as propostas.')
      const dados = await r.json()
      setPropostas(Array.isArray(dados) ? dados : [])
    } catch (err) {
      setErroPropostas(err.message || 'Erro ao carregar propostas.')
    } finally {
      setCarregandoPropostas(false)
    }
  }, [reclamacao.idManifestacao])

  useEffect(() => {
    buscarPropostas()
  }, [buscarPropostas])

  // ── Atualiza proposta localmente após aceitar/recusar ──
  function atualizarProposta(idProposta, novoStatus) {
    setPropostas((prev) =>
      prev.map((p) =>
        p.idProposta === idProposta
          ? { ...p, statusProposta: novoStatus }
          : p
      )
    )
    if (novoStatus === 'ACEITA') {
      // Propaga o status correto para o card da lista:
      // se a proposta aceita desejava acordo → AGUARDANDO_ASSINATURA, caso contrário RESOLVIDA
      const propostaAceita = propostas.find((p) => p.idProposta === idProposta)
      const novoStatusReclamacao = propostaAceita?.desejaAcordo
        ? 'AGUARDANDO_ASSINATURA'
        : 'RESOLVIDA'
      onAtualizar(reclamacao.idManifestacao, {
        status: novoStatusReclamacao,
        temPropostaPendente: false,
      })
    }
    if (novoStatus === 'RECUSADA') {
      // Volta para EM_ACORDO enquanto não estiver finalizada
      onAtualizar(reclamacao.idManifestacao, { status: 'EM_ACORDO' })
    }
  }

  // ── Enviar nova proposta (COM ACORDO) ou resolver diretamente (SEM ACORDO) ──
  async function enviarAcao(e) {
    e.preventDefault()
    if (enviando || bloqueioForm) return

    const textoLimpo = descricao.trim()
    if (comAcordo && !textoLimpo) {
      setErroEnvio('Informe a descrição da proposta.')
      return
    }

    setEnviando(true)
    setErroEnvio('')
    setEnvioOk(false)

    try {
      const { headerName, token } = await obterCsrf()
      const endpoint = comAcordo
        ? `/api/solucoes/reclamacao/${reclamacao.idManifestacao}`
        : `/api/solucoes/reclamacao/${reclamacao.idManifestacao}/resolver`

      const resposta = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          [headerName]: token,
        },
        body: JSON.stringify({
          descricaoProposta: textoLimpo,
          desejaAcordo: false,
        }),
      })

      if (!resposta.ok) {
        const msg = await resposta.text().catch(() => '')
        throw new Error(
          msg || (comAcordo ? 'Não foi possível criar a proposta.' : 'Não foi possível resolver a reclamação.')
        )
      }

      setDescricao('')
      setEnvioOk(true)

      if (comAcordo) {
        await buscarPropostas()
        onAtualizar(reclamacao.idManifestacao, {
          status: 'EM_ACORDO',
          temPropostaPendente: true,
        })
      } else {
        if (textoLimpo) {
          await buscarPropostas()
        }
        onAtualizar(reclamacao.idManifestacao, {
          status: 'RESOLVIDA',
          temPropostaPendente: false,
        })
      }
    } catch (err) {
      setErroEnvio(err.message || 'Ocorreu um erro ao processar a solicitação.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      titulo={`Reclamação — ${reclamacao.protocoloUnico}`}
      onFechar={onFechar}
    >
      {/* Aplica classe extra para modal mais largo */}
      <style>{`.modal { max-width: 760px !important; }`}</style>

      {/* ── 1. Detalhes ── */}
      <section className="modal-secao">
        <h3 className="modal-secao-titulo">Detalhes</h3>

        <div className="detalhe-grid">
          <div className="detalhe-item">
            <span className="detalhe-label">Protocolo</span>
            <span className="detalhe-valor detalhe-mono">{reclamacao.protocoloUnico}</span>
          </div>
          <div className="detalhe-item">
            <span className="detalhe-label">Status</span>
            <span className={`detalhe-badge ${badgeDetalheClasse(reclamacao.status)}`}>
              {reclamacao.status || '—'}
            </span>
          </div>
          <div className="detalhe-item">
            <span className="detalhe-label">Registrada em</span>
            <span className="detalhe-valor">{formatarDataHora(reclamacao.criadoEm)}</span>
          </div>
          <div className="detalhe-item">
            <span className="detalhe-label">Solicitante</span>
            <span className="detalhe-valor">
              {reclamacao.anonimo ? 'Anônimo' : 'Identificado'}
            </span>
          </div>
        </div>

        <div className="detalhe-descricao">{reclamacao.descricaoOriginal}</div>
      </section>

      {/* ── 2. Histórico de propostas ou Ideias / Sugestões ── */}
      <section className="modal-secao">
        <h3 className="modal-secao-titulo">
          {comAcordo ? 'Histórico de propostas' : 'Ideias / Sugestões de Solução'}
        </h3>

        {carregandoPropostas && (
          <p className="propostas-vazio" role="status">Carregando registros...</p>
        )}
        {!carregandoPropostas && erroPropostas && (
          <p className="propostas-vazio" role="alert">{erroPropostas}</p>
        )}
        {!carregandoPropostas && !erroPropostas && propostas.length === 0 && (
          <p className="propostas-vazio">
            {comAcordo
              ? 'Nenhuma proposta registrada ainda.'
              : 'Nenhuma sugestão ou solução registrada ainda.'}
          </p>
        )}

        {!carregandoPropostas && !erroPropostas && propostas.length > 0 && (
          <div className="propostas-lista">
            {propostas.map((p) => (
              <PropostaCard
                key={p.idProposta}
                proposta={p}
                somenteLeitura={!comAcordo}
                bloqueado={bloqueioForm}
                onAtualizar={atualizarProposta}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── 3. Ação da equipe (Proposta de acordo ou Resolução direta) ── */}
      <section className="modal-secao">
        <h3 className="modal-secao-titulo">
          {comAcordo ? 'Criar nova proposta' : 'Resolução do Problema'}
        </h3>

        {bloqueioForm && (
          <p className="aviso-resolvida" role="status">
            {mensagemBloqueio}
          </p>
        )}

        <form
          id="form-nova-proposta"
          className="nova-proposta-form"
          onSubmit={enviarAcao}
        >
          <label htmlFor="nova-proposta-desc">
            {comAcordo
              ? 'Descrição da proposta'
              : 'O que foi feito para resolver (opcional)'}
          </label>
          <textarea
            id="nova-proposta-desc"
            value={descricao}
            onChange={(e) => { setDescricao(e.target.value); setEnvioOk(false) }}
            disabled={bloqueioForm || enviando}
            placeholder={
              comAcordo
                ? 'Descreva a proposta de solução...'
                : 'Descreva o que foi feito (ex.: Trocar a lâmpada do corredor)...'
            }
            maxLength={5000}
          />

          {erroEnvio && (
            <p className="nova-proposta-erro" role="alert">{erroEnvio}</p>
          )}
          {envioOk && (
            <p className="nova-proposta-sucesso" role="status">
              {comAcordo
                ? 'Proposta enviada com sucesso!'
                : 'Reclamação marcada como resolvida!'}
            </p>
          )}

          <button
            id="btn-enviar-proposta"
            type="submit"
            className={comAcordo ? 'btn-enviar-proposta' : 'btn-resolver-direto'}
            disabled={bloqueioForm || enviando || (comAcordo && !descricao.trim())}
          >
            {enviando
              ? (comAcordo ? 'Enviando...' : 'Salvando...')
              : (comAcordo ? 'Enviar proposta' : 'Marcar como Resolvida')}
          </button>
        </form>
      </section>
    </Modal>
  )
}
