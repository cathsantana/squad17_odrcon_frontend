import { useEffect, useState } from 'react'
import { formatarDataHora } from '../../utils/manifestacaoStatus.js'
import './ListaAnexos.css'

export default function ListaAnexos({ idManifestacao }) {
  const [anexos, setAnexos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!idManifestacao) return
    const controller = new AbortController()

    async function carregar() {
      setCarregando(true)
      setErro('')
      try {
        const resposta = await fetch(
          `/api/anexos/manifestacao/${encodeURIComponent(idManifestacao)}`,
          {
            credentials: 'include',
            cache: 'no-store',
            signal: controller.signal,
          }
        )

        if (!resposta.ok) {
          throw new Error('Não foi possível carregar os anexos.')
        }

        const dados = await resposta.json()
        setAnexos(Array.isArray(dados) ? dados : [])
      } catch (err) {
        if (controller.signal.aborted) return
        setErro(err.message || 'Erro ao carregar os anexos.')
      } finally {
        if (!controller.signal.aborted) setCarregando(false)
      }
    }

    carregar()
    return () => controller.abort()
  }, [idManifestacao])

  if (carregando) {
    return (
      <p className="anexos-estado" role="status">
        Carregando anexos...
      </p>
    )
  }

  if (erro) {
    return (
      <p className="anexos-estado" role="alert">
        {erro}
      </p>
    )
  }

  if (anexos.length === 0) {
    return <p className="anexos-estado">Nenhum arquivo anexado.</p>
  }

  return (
    <ul className="anexos-lista">
      {anexos.map((anexo) => (
        <li key={anexo.idAnexo} className="anexo-item">
          <div className="anexo-info">
            <span className="anexo-tipo">{anexo.tipoAnexo}</span>
            <span className="anexo-nome">{anexo.nomeArquivo}</span>
            {anexo.criadoEmAnexo && (
              <span className="anexo-data">{formatarDataHora(anexo.criadoEmAnexo)}</span>
            )}
          </div>
          <div className="anexo-acoes">
            <a
              href={`/api/anexos/${anexo.idAnexo}/arquivo`}
              target="_blank"
              rel="noopener noreferrer"
              className="anexo-btn anexo-btn--primario"
            >
              Visualizar
            </a>
            <a
              href={`/api/anexos/${anexo.idAnexo}/arquivo?download=true`}
              download={anexo.nomeArquivo}
              className="anexo-btn"
            >
              Baixar
            </a>
          </div>
        </li>
      ))}
    </ul>
  )
}
