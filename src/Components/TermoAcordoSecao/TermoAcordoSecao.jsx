import { useCallback, useEffect, useState } from 'react'
import { obterCsrf } from '../../api.js'
import { formatarDataHora } from '../../utils/manifestacaoStatus.js'
import './TermoAcordoSecao.css'

function selecionarTermoVigente(lista) {
  if (!Array.isArray(lista) || lista.length === 0) return null
  return (
    lista.find((t) => t.statusTermo === 'EMITIDO') ??
    lista.find((t) => t.statusTermo === 'RASCUNHO') ??
    lista[0]
  )
}

function etapaAtual(termo) {
  if (!termo) return 'AGUARDANDO_SOLICITANTE'
  if (termo.etapaAssinatura) return termo.etapaAssinatura
  if (termo.idAnexoPdf) return 'CONCLUIDA'
  if (termo.idAnexoPdfUsuario) return 'AGUARDANDO_EQUIPE'
  return 'AGUARDANDO_SOLICITANTE'
}

export default function TermoAcordoSecao({
  reclamacao,
  comAcordo,
  onAtualizar,
  perfilUsuario = 'CLIENTE',
}) {
  const [termo, setTermo] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [arquivoAssinado, setArquivoAssinado] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState('')
  const [sucessoEnvio, setSucessoEnvio] = useState('')

  const elegivel =
    !reclamacao?.anonimo &&
    Boolean(comAcordo) &&
    (reclamacao?.status === 'AGUARDANDO_ASSINATURA' ||
      reclamacao?.status === 'RESOLVIDA')

  const buscarTermos = useCallback(async (signal) => {
    const r = await fetch(
      `/api/termos-acordo/manifestacao/${reclamacao.idManifestacao}`,
      { credentials: 'include', cache: 'no-store', signal }
    )
    if (!r.ok) {
      throw new Error('Não foi possível carregar o termo de acordo.')
    }
    const dados = await r.json()
    return selecionarTermoVigente(dados)
  }, [reclamacao.idManifestacao])

  useEffect(() => {
    if (!elegivel) return
    const controller = new AbortController()

    buscarTermos(controller.signal)
      .then((vigente) => {
        setTermo(vigente)
        setErro('')
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setErro(err.message || 'Erro ao carregar termo de acordo.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCarregando(false)
      })

    return () => controller.abort()
  }, [elegivel, buscarTermos])

  if (!elegivel) {
    return null
  }

  const etapa = etapaAtual(termo)
  const ehCliente = perfilUsuario === 'CLIENTE'
  const ehEquipe = perfilUsuario === 'EQUIPE'
  const aguardandoMinhaVez =
    reclamacao.status === 'AGUARDANDO_ASSINATURA' &&
    termo?.statusTermo === 'EMITIDO' &&
    ((ehCliente && etapa === 'AGUARDANDO_SOLICITANTE') ||
      (ehEquipe && etapa === 'AGUARDANDO_EQUIPE'))

  async function enviarAssinado(event) {
    event.preventDefault()
    if (enviando || !termo || !arquivoAssinado) return

    setEnviando(true)
    setErroEnvio('')
    setSucessoEnvio('')

    try {
      const { headerName, token } = await obterCsrf()
      const formData = new FormData()
      formData.append('arquivo', arquivoAssinado)

      const resposta = await fetch(
        `/api/termos-acordo/${termo.idTermo}/assinar`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { [headerName]: token },
          body: formData,
        }
      )

      if (!resposta.ok) {
        const dados = await resposta.json().catch(() => null)
        throw new Error(
          dados?.erro ||
            'Não foi possível validar a assinatura do termo de acordo.'
        )
      }

      const termoAtualizado = await resposta.json()
      setTermo(termoAtualizado)
      setArquivoAssinado(null)

      if (etapaAtual(termoAtualizado) === 'CONCLUIDA') {
        setSucessoEnvio(
          'Assinaturas de ambas as partes verificadas! Reclamação marcada como resolvida.'
        )
        onAtualizar(reclamacao.idManifestacao, {
          status: 'RESOLVIDA',
          temPropostaPendente: false,
        })
      } else {
        setSucessoEnvio(
          'Sua assinatura foi verificada e registrada! Agora o termo aguarda a assinatura da empresa.'
        )
      }
    } catch (err) {
      setErroEnvio(
        err.message || 'Erro ao enviar o termo de acordo assinado.'
      )
    } finally {
      setEnviando(false)
    }
  }

  function rotuloBadgeTopo() {
    if (etapa === 'CONCLUIDA') return 'Assinado por ambas as partes'
    if (etapa === 'AGUARDANDO_EQUIPE') return 'Aguardando assinatura da empresa'
    if (termo?.statusTermo === 'EMITIDO') return 'Aguardando assinatura do solicitante'
    return termo?.statusTermo ?? '—'
  }

  return (
    <section className="modal-secao">
      <h3 className="modal-secao-titulo">Termo de Acordo (Assinatura em 2 Etapas)</h3>

      {carregando && (
        <p className="propostas-vazio" role="status">
          Carregando termo de acordo...
        </p>
      )}

      {!carregando && erro && (
        <p className="termo-erro" role="alert">
          {erro}
        </p>
      )}

      {!carregando && !erro && !termo && (
        <p className="propostas-vazio">
          Nenhum termo de acordo emitido para esta manifestação.
        </p>
      )}

      {!carregando && !erro && termo && (
        <div className="termo-secao-box">
          <div className="termo-topo">
            <div className="termo-meta">
              <span className="termo-versao">Versão {termo.versao}</span>
              {termo.emitidoEm && (
                <span className="termo-data">
                  Emitido em {formatarDataHora(termo.emitidoEm)}
                </span>
              )}
            </div>

            <span
              className={`termo-status-badge ${
                etapa === 'CONCLUIDA'
                  ? 'termo-status-badge--assinado'
                  : termo.statusTermo === 'EMITIDO'
                    ? 'termo-status-badge--emitido'
                    : ''
              }`}
            >
              {rotuloBadgeTopo()}
            </span>
          </div>

          {/* ── Linha do tempo sequencial (Solicitante → Empresa) ── */}
          <div className="termo-etapas">
            <div
              className={`termo-etapa ${
                etapa === 'AGUARDANDO_SOLICITANTE'
                  ? 'termo-etapa--ativa'
                  : 'termo-etapa--concluida'
              }`}
            >
              <span className="termo-etapa-titulo">
                1. Assinatura do Solicitante
              </span>
              <span className="termo-etapa-estado">
                {etapa === 'AGUARDANDO_SOLICITANTE'
                  ? 'Aguardando envio do solicitante'
                  : 'Concluída ✓'}
              </span>
              {termo.assinanteUsuario && (
                <span className="termo-etapa-detalhe">
                  Por: {termo.assinanteUsuario}
                </span>
              )}
              {termo.assinadoUsuarioEm && (
                <span className="termo-etapa-detalhe">
                  Em {formatarDataHora(termo.assinadoUsuarioEm)}
                </span>
              )}
            </div>

            <div
              className={`termo-etapa ${
                etapa === 'AGUARDANDO_EQUIPE'
                  ? 'termo-etapa--ativa'
                  : etapa === 'CONCLUIDA'
                    ? 'termo-etapa--concluida'
                    : ''
              }`}
            >
              <span className="termo-etapa-titulo">
                2. Assinatura da Empresa
              </span>
              <span className="termo-etapa-estado">
                {etapa === 'AGUARDANDO_SOLICITANTE'
                  ? 'Aguardando etapa 1'
                  : etapa === 'AGUARDANDO_EQUIPE'
                    ? 'Aguardando envio da empresa'
                    : 'Concluída ✓'}
              </span>
              {termo.assinanteEquipe && (
                <span className="termo-etapa-detalhe">
                  Por: {termo.assinanteEquipe}
                </span>
              )}
              {termo.assinadoEquipeEm && (
                <span className="termo-etapa-detalhe">
                  Em {formatarDataHora(termo.assinadoEquipeEm)}
                </span>
              )}
            </div>
          </div>

          <div className="termo-conteudo-box">
            <pre className="termo-conteudo-texto">{termo.conteudo}</pre>
          </div>

          {termo.statusTermo !== 'CANCELADO' && (
            <div className="termo-acoes-pdf">
              <a
                href={`/api/termos-acordo/${termo.idTermo}/pdf?inline=true`}
                target="_blank"
                rel="noopener noreferrer"
                className="termo-btn"
              >
                Visualizar PDF base
              </a>
              <a
                href={`/api/termos-acordo/${termo.idTermo}/pdf`}
                download={`termo-acordo-${reclamacao.protocoloUnico}-v${termo.versao}.pdf`}
                className={`termo-btn ${
                  etapa === 'AGUARDANDO_SOLICITANTE' && ehCliente
                    ? 'termo-btn--primario'
                    : ''
                }`}
              >
                Baixar PDF base para assinar
              </a>

              {termo.idAnexoPdfUsuario && (
                <a
                  href={`/api/anexos/${termo.idAnexoPdfUsuario}/arquivo?download=true`}
                  download
                  className={`termo-btn ${
                    etapa === 'AGUARDANDO_EQUIPE' && ehEquipe
                      ? 'termo-btn--primario'
                      : ''
                  }`}
                >
                  Baixar PDF assinado pelo solicitante
                </a>
              )}
            </div>
          )}

          {sucessoEnvio && (
            <div className="termo-assinado-ok" role="status">
              {sucessoEnvio}
            </div>
          )}

          {etapa === 'CONCLUIDA' && termo.idAnexoPdf ? (
            <>
              {!sucessoEnvio && (
                <div className="termo-assinado-ok" role="status">
                  Termo assinado digitalmente por ambas as partes e validado pelo
                  sistema.
                </div>
              )}
              <div className="termo-acoes-pdf">
                <a
                  href={`/api/anexos/${termo.idAnexoPdf}/arquivo`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="termo-btn"
                >
                  Visualizar PDF final assinado
                </a>
                <a
                  href={`/api/anexos/${termo.idAnexoPdf}/arquivo?download=true`}
                  download
                  className="termo-btn termo-btn--primario"
                >
                  Baixar PDF final assinado
                </a>
              </div>
            </>
          ) : aguardandoMinhaVez ? (
            <form className="termo-assinatura-form" onSubmit={enviarAssinado}>
              <p className="termo-assinatura-instrucao">
                {ehCliente
                  ? 'Passo 1 de 2: Baixe o PDF base acima, assine digitalmente em uma ferramenta compatível (ex.: Assinador Gov.br) e envie o documento abaixo. Depois disso, a empresa receberá o documento para a 2ª assinatura.'
                  : 'Passo 2 de 2: Baixe o "PDF assinado pelo solicitante" acima, adicione a assinatura digital da empresa no mesmo documento (sem remover a assinatura do usuário) e envie abaixo para validar e concluir a reclamação.'}
              </p>

              <input
                type="file"
                accept=".pdf,application/pdf"
                aria-label="Selecionar termo de acordo assinado em PDF"
                onChange={(e) => {
                  setArquivoAssinado(e.target.files?.[0] ?? null)
                  setErroEnvio('')
                  setSucessoEnvio('')
                }}
                disabled={enviando}
                required
              />

              {erroEnvio && (
                <p className="termo-erro" role="alert">
                  {erroEnvio}
                </p>
              )}

              <div>
                <button
                  type="submit"
                  className="termo-btn termo-btn--primario"
                  disabled={enviando || !arquivoAssinado}
                >
                  {enviando
                    ? 'Verificando assinatura...'
                    : ehCliente
                      ? 'Enviar minha assinatura (Passo 1)'
                      : 'Enviar assinatura da empresa e concluir (Passo 2)'}
                </button>
              </div>
            </form>
          ) : (
            reclamacao.status === 'AGUARDANDO_ASSINATURA' &&
            termo.statusTermo === 'EMITIDO' && (
              <p className="termo-aguardando-outro" role="status">
                {etapa === 'AGUARDANDO_SOLICITANTE'
                  ? 'Aguardando o solicitante baixar o PDF base, assinar digitalmente e enviar primeiro. Assim que ele enviar, o upload da empresa será liberado aqui.'
                  : 'Assinatura do solicitante já registrada. Agora aguardando a empresa baixar o PDF assinado pelo solicitante, adicionar a assinatura da empresa e concluir o acordo.'}
              </p>
            )
          )}
        </div>
      )}
    </section>
  )
}
