import { useEffect, useId, useState } from 'react'
import './ComprovanteReclamacao.css'

const TAMANHO_MAXIMO = 10 * 1024 * 1024

async function mensagemDeErro(resposta, padrao) {
  const texto = resposta.headers.get('content-type')?.startsWith('text/plain')
    ? (await resposta.text()).trim()
    : ''
  return texto || padrao
}

export default function ComprovanteReclamacao({ idManifestacao }) {
  const base = `/api/reclamacao/${encodeURIComponent(idManifestacao)}/comprovante`
  const idArquivo = useId()

  const [situacao, setSituacao] = useState(null)
  const [arquivo, setArquivo] = useState(null)
  const [ocupado, setOcupado] = useState('')
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function consultar() {
      try {
        const resposta = await fetch(base, {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!resposta.ok) {
          throw new Error(await mensagemDeErro(resposta, 'Não foi possível consultar o comprovante.'))
        }
        setSituacao(await resposta.json())
      } catch (error) {
        if (controller.signal.aborted) return
        setErro(error instanceof TypeError ? 'Não foi possível conectar ao servidor.' : error.message)
      }
    }

    consultar()
    return () => controller.abort()
  }, [base, versao])

  async function baixar() {
    setOcupado('baixando')
    setErro('')
    try {
      const resposta = await fetch(`${base}/original`, { credentials: 'include', cache: 'no-store' })
      if (!resposta.ok) {
        throw new Error(await mensagemDeErro(resposta, 'Não foi possível baixar o comprovante.'))
      }
      const url = URL.createObjectURL(await resposta.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = `comprovante-reclamacao-${idManifestacao}.pdf`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setVersao((atual) => atual + 1)
    } catch (error) {
      setErro(error instanceof TypeError ? 'Não foi possível conectar ao servidor.' : error.message)
    } finally {
      setOcupado('')
    }
  }

  async function enviar(event) {
    event.preventDefault()
    const formulario = event.currentTarget
    setErro('')
    setSucesso('')

    if (!arquivo) {
      setErro('Selecione o arquivo PDF assinado.')
      return
    }
    if (!arquivo.name.toLowerCase().endsWith('.pdf')) {
      setErro('O comprovante assinado precisa ser um arquivo PDF.')
      return
    }
    if (arquivo.size > TAMANHO_MAXIMO) {
      setErro('O arquivo passa do limite de 10 MB.')
      return
    }

    setOcupado('enviando')
    try {
      const respostaCsrf = await fetch('/api/auth/csrf', { credentials: 'include', cache: 'no-store' })
      if (!respostaCsrf.ok) throw new Error('Não foi possível iniciar o envio.')
      const { headerName, token } = await respostaCsrf.json()

      const dados = new FormData()
      dados.append('arquivo', arquivo)

      const resposta = await fetch(`${base}/assinado`, {
        method: 'POST',
        credentials: 'include',
        headers: { [headerName]: token },
        body: dados,
      })
      if (!resposta.ok) {
        throw new Error(await mensagemDeErro(resposta, `Erro ao enviar (${resposta.status}).`))
      }

      setSucesso((await resposta.text()).trim())
      setArquivo(null)
      formulario.reset()
      setVersao((atual) => atual + 1)
    } catch (error) {
      setErro(error instanceof TypeError ? 'Não foi possível conectar ao servidor.' : error.message)
    } finally {
      setOcupado('')
    }
  }

  const enviadoEm = situacao?.assinadoEnviadoEm
    ? new Date(situacao.assinadoEnviadoEm).toLocaleString('pt-BR')
    : ''

  return (
    <section className="comprovante" aria-label="Comprovante de envio">
      <h3>Comprovante de envio</h3>

      {situacao && (
        <dl className="comprovante-situacao">
          <div>
            <dt>Comprovante original</dt>
            <dd>{situacao.originalDisponivel ? 'Disponível' : 'Será gerado ao baixar'}</dd>
          </div>
          <div>
            <dt>Documento assinado</dt>
            <dd>
              {situacao.assinadoRecebido
                ? `Recebido${enviadoEm ? ` em ${enviadoEm}` : ''} (assinatura não validada)`
                : 'Ainda não enviado'}
            </dd>
          </div>
        </dl>
      )}

      <ol className="comprovante-passos">
        <li>Baixe o comprovante em PDF.</li>
        <li>
          Assine no{' '}
          <a href="https://assinador.iti.br/" target="_blank" rel="noreferrer">
            assinador GOV.BR
          </a>
          .
        </li>
        <li>Envie aqui o PDF assinado.</li>
      </ol>

      <button type="button" className="comprovante-botao" onClick={baixar} disabled={ocupado !== ''}>
        {ocupado === 'baixando' ? 'Baixando...' : 'Baixar comprovante'}
      </button>

      <form className="comprovante-envio" onSubmit={enviar} noValidate>
        <label htmlFor={idArquivo}>PDF assinado (até 10 MB)</label>
        <input
          id={idArquivo}
          type="file"
          accept="application/pdf,.pdf"
          onChange={(event) => setArquivo(event.target.files[0] ?? null)}
        />
        <button type="submit" className="comprovante-botao" disabled={ocupado !== ''}>
          {ocupado === 'enviando' ? 'Enviando...' : 'Enviar documento assinado'}
        </button>
      </form>

      {erro && <p className="comprovante-aviso" role="alert">{erro}</p>}
      {sucesso && <p className="comprovante-aviso" role="status">{sucesso}</p>}
    </section>
  )
}
