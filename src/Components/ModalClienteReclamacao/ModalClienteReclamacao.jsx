import { useCallback, useEffect, useState } from 'react'
import Modal from '../Modal/Modal.jsx'
import ListaAnexos from '../ListaAnexos/ListaAnexos.jsx'
import TermoAcordoSecao from '../TermoAcordoSecao/TermoAcordoSecao.jsx'
import { obterCsrf } from '../../api.js'
import {
  formatarDataHora,
  infoStatusManifestacao,
  infoStatusProposta,
} from '../../utils/manifestacaoStatus.js'
import '../../Pages/Admin/GerenciarReclamacoes/ModalReclamacao.css'

function PropostaClienteCard({ proposta, somenteLeitura, bloqueado, onAtualizar }) {
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState('')

  const estaAberta =
    proposta.statusProposta === 'PENDENTE' ||
    proposta.statusProposta === 'AGUARDANDO_ACORDO'

  const podeAgir =
    !somenteLeitura &&
    !bloqueado &&
    estaAberta &&
    proposta.origemProposta === 'EQUIPE'

  const statusInfo = infoStatusProposta(proposta.statusProposta)

  async function responder(acao) {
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
        throw new Error(msg || `Não foi possível ${acao} a proposta.`)
      }

      onAtualizar(proposta.idProposta, acao === 'aceitar' ? 'ACEITA' : 'RECUSADA')
    } catch (err) {
      setErro(err.message || 'Ocorreu um erro ao responder a proposta.')
    } finally {
      setProcessando(false)
    }
  }

  return (
    <div className="proposta-card" id={`cliente-proposta-${proposta.idProposta}`}>
      <div className="proposta-topo">
        <span className="proposta-autor">
          {proposta.autorExibicao || 'Autor não registrado'}
        </span>
        {!somenteLeitura && (
          <span className={`proposta-status ${statusInfo.classe}`}>
            {statusInfo.label}
          </span>
        )}
      </div>

      <p className="proposta-desc">{proposta.descricaoProposta}</p>

      {!somenteLeitura && proposta.desejaAcordo && proposta.origemProposta === 'SOLICITANTE' && (
        <p className="proposta-acordo">★ Você solicitou formalizar acordo</p>
      )}

      {podeAgir && (
        <div className="proposta-acoes">
          <button
            type="button"
            className="btn-aceitar"
            onClick={() => responder('aceitar')}
            disabled={processando}
          >
            {processando ? 'Aguarde...' : 'Aceitar'}
          </button>
          <button
            type="button"
            className="btn-recusar"
            onClick={() => responder('recusar')}
            disabled={processando}
          >
            {processando ? 'Aguarde...' : 'Recusar'}
          </button>
        </div>
      )}

      {erro && (
        <p className="proposta-erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}

export default function ModalClienteReclamacao({ reclamacao, onFechar, onAtualizar }) {
  const [propostas, setPropostas] = useState([])
  const [carregandoPropostas, setCarregandoPropostas] = useState(true)
  const [erroPropostas, setErroPropostas] = useState('')

  const [descricao, setDescricao] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState('')
  const [envioOk, setEnvioOk] = useState(false)

  const comAcordo =
    !reclamacao.anonimo &&
    (Boolean(reclamacao.desejaAcordo) ||
      propostas.some((p) => Boolean(p.desejaAcordo)))

  const bloqueioForm =
    reclamacao.status === 'RESOLVIDA' ||
    reclamacao.status === 'AGUARDANDO_ASSINATURA' ||
    (comAcordo && propostas.some((p) => p.statusProposta === 'ACEITA'))

  const mensagemBloqueio =
    reclamacao.status === 'AGUARDANDO_ASSINATURA'
      ? 'Esta reclamação está aguardando assinatura formal do acordo.'
      : 'Esta reclamação já foi concluída. Não é possível enviar novas propostas.'

  const buscarPropostas = useCallback(async (signal) => {
    const r = await fetch(
      `/api/solucoes/reclamacao/${reclamacao.idManifestacao}`,
      { credentials: 'include', cache: 'no-store', signal }
    )
    if (!r.ok) throw new Error('Não foi possível carregar as propostas.')
    const dados = await r.json()
    return Array.isArray(dados) ? dados : []
  }, [reclamacao.idManifestacao])

  useEffect(() => {
    const controller = new AbortController()
    buscarPropostas(controller.signal)
      .then((dados) => {
        setPropostas(dados)
        setErroPropostas('')
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setErroPropostas(err.message || 'Erro ao carregar propostas.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCarregandoPropostas(false)
      })
    return () => controller.abort()
  }, [buscarPropostas])

  function atualizarProposta(idProposta, novoStatus) {
    const atualizadas = propostas.map((p) =>
      p.idProposta === idProposta
        ? { ...p, statusProposta: novoStatus }
        : novoStatus === 'ACEITA' &&
            (p.statusProposta === 'PENDENTE' || p.statusProposta === 'AGUARDANDO_ACORDO')
          ? { ...p, statusProposta: 'RECUSADA' }
          : p
    )
    setPropostas(atualizadas)

    if (novoStatus === 'ACEITA') {
      const propostaAceita = propostas.find((p) => p.idProposta === idProposta)
      const novoStatusReclamacao =
        comAcordo || propostaAceita?.desejaAcordo
          ? 'AGUARDANDO_ASSINATURA'
          : 'RESOLVIDA'
      onAtualizar(reclamacao.idManifestacao, {
        status: novoStatusReclamacao,
        temPropostaPendente: false,
      })
    } else if (novoStatus === 'RECUSADA') {
      const aindaTemPendente = atualizadas.some(
        (p) => p.statusProposta === 'PENDENTE' || p.statusProposta === 'AGUARDANDO_ACORDO'
      )
      onAtualizar(reclamacao.idManifestacao, {
        status: 'EM_ACORDO',
        temPropostaPendente: aindaTemPendente,
      })
    }
  }

  async function enviarContraproposta(e) {
    e.preventDefault()
    if (enviando || bloqueioForm || !comAcordo) return

    const textoLimpo = descricao.trim()
    if (!textoLimpo) {
      setErroEnvio('Informe a descrição da sua proposta.')
      return
    }

    setEnviando(true)
    setErroEnvio('')
    setEnvioOk(false)

    try {
      const { headerName, token } = await obterCsrf()
      const resposta = await fetch(
        `/api/solucoes/reclamacao/${reclamacao.idManifestacao}`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            [headerName]: token,
          },
          body: JSON.stringify({
            descricaoProposta: textoLimpo,
            desejaAcordo: Boolean(reclamacao.desejaAcordo),
          }),
        }
      )

      if (!resposta.ok) {
        const msg = await resposta.text().catch(() => '')
        throw new Error(msg || 'Não foi possível enviar a proposta.')
      }

      setDescricao('')
      setEnvioOk(true)
      const atualizadas = await buscarPropostas()
      setPropostas(atualizadas)
      onAtualizar(reclamacao.idManifestacao, {
        status: 'EM_ACORDO',
        temPropostaPendente: true,
      })
    } catch (err) {
      setErroEnvio(err.message || 'Ocorreu um erro ao enviar a proposta.')
    } finally {
      setEnviando(false)
    }
  }

  const statusInfo = infoStatusManifestacao(reclamacao.status)

  return (
    <Modal
      titulo={`Reclamação — ${reclamacao.protocoloUnico}`}
      onFechar={onFechar}
    >
      <style>{`.modal { max-width: 760px !important; }`}</style>

      {/* ── 1. Detalhes ── */}
      <section className="modal-secao">
        <h3 className="modal-secao-titulo">Detalhes</h3>

        <div className="detalhe-grid">
          <div className="detalhe-item">
            <span className="detalhe-label">Protocolo</span>
            <span className="detalhe-valor detalhe-mono">
              {reclamacao.protocoloUnico}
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
              {formatarDataHora(reclamacao.criadoEm)}
            </span>
          </div>
          <div className="detalhe-item">
            <span className="detalhe-label">Modalidade</span>
            <span className="detalhe-valor">
              {comAcordo ? 'Com acordo' : 'Sem acordo'}
            </span>
          </div>
        </div>

        <div className="detalhe-descricao">{reclamacao.descricaoOriginal}</div>
      </section>

      {/* ── 2. Anexos ── */}
      <section className="modal-secao">
        <h3 className="modal-secao-titulo">Anexos</h3>
        <ListaAnexos idManifestacao={reclamacao.idManifestacao} />
      </section>

      {/* ── 2.5 Termo de Acordo (PDF e assinatura) ── */}
      <TermoAcordoSecao
        reclamacao={reclamacao}
        comAcordo={comAcordo}
        onAtualizar={onAtualizar}
        perfilUsuario="CLIENTE"
      />

      {/* ── 3. Propostas de solução ── */}
      <section className="modal-secao">
        <h3 className="modal-secao-titulo">
          {comAcordo ? 'Histórico de propostas' : 'Soluções e sugestões registradas'}
        </h3>

        {carregandoPropostas && (
          <p className="propostas-vazio" role="status">
            Carregando propostas...
          </p>
        )}
        {!carregandoPropostas && erroPropostas && (
          <p className="propostas-vazio" role="alert">
            {erroPropostas}
          </p>
        )}
        {!carregandoPropostas && !erroPropostas && propostas.length === 0 && (
          <p className="propostas-vazio">
            Nenhuma proposta registrada para esta reclamação.
          </p>
        )}

        {!carregandoPropostas && !erroPropostas && propostas.length > 0 && (
          <div className="propostas-lista">
            {propostas.map((prop) => (
              <PropostaClienteCard
                key={prop.idProposta}
                proposta={prop}
                somenteLeitura={!comAcordo}
                bloqueado={bloqueioForm}
                onAtualizar={atualizarProposta}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── 4. Enviar contraproposta (quando com acordo) ── */}
      {comAcordo && (
        <section className="modal-secao">
          <h3 className="modal-secao-titulo">Enviar nova proposta</h3>

          {bloqueioForm && (
            <p className="aviso-resolvida" role="status">
              {mensagemBloqueio}
            </p>
          )}

          <form className="nova-proposta-form" onSubmit={enviarContraproposta}>
            <label htmlFor="cliente-nova-proposta-desc">
              Descrição da proposta
            </label>
            <textarea
              id="cliente-nova-proposta-desc"
              value={descricao}
              onChange={(e) => {
                setDescricao(e.target.value)
                setEnvioOk(false)
              }}
              disabled={bloqueioForm || enviando}
              placeholder="Descreva uma nova proposta de solução..."
              maxLength={5000}
            />

            {erroEnvio && (
              <p className="nova-proposta-erro" role="alert">
                {erroEnvio}
              </p>
            )}
            {envioOk && (
              <p className="nova-proposta-sucesso" role="status">
                Proposta enviada com sucesso!
              </p>
            )}

            <button
              type="submit"
              className="btn-enviar-proposta"
              disabled={bloqueioForm || enviando || !descricao.trim()}
            >
              {enviando ? 'Enviando...' : 'Enviar proposta'}
            </button>
          </form>
        </section>
      )}
    </Modal>
  )
}
