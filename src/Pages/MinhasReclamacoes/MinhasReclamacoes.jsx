import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../Login/Login.css'
import './MinhasReclamacoes.css'
import ItemReclamacao from '../../Components/ItemReclamacao/ItemReclamacao.jsx'
import Modal from '../../Components/Modal/Modal.jsx'
import ComprovanteReclamacao from '../../Components/ComprovanteReclamacao/ComprovanteReclamacao.jsx'

const STATUS = {
  RECEBIDO: 'Recebida',
  ABERTA: 'Aberta',
}

function formatarDataCompleta(valor) {
  const data = new Date(valor)
  return Number.isNaN(data.getTime()) ? '' : data.toLocaleString('pt-BR')
}

export default function MinhasReclamacoes() {
  const navigate = useNavigate()
  const [reclamacoes, setReclamacoes] = useState([])
  const [selecionada, setSelecionada] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [propostas, setPropostas] = useState([])  //Aceitar/recusar proposta
  const [carregandoPropostas, setCarregandoPropostas] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function carregar() {
      try {
        const resposta = await fetch('/api/reclamacao/minhas', {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        })

        if (resposta.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        if (!resposta.ok) {
          throw new Error('Não foi possível carregar suas reclamações.')
        }

        setReclamacoes(await resposta.json())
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

  async function carregarPropostas(idManifestacao) { //Carrega a proposta daquela reclamacao especifica
    setCarregandoPropostas(true)
    try {
      const resposta = await fetch(`/api/solucoes/reclamacao/${idManifestacao}`, {
        credentials: 'include',
      })
      if (resposta.ok) {
        const dados = await resposta.json()
        setPropostas(dados)
      } else {
        setPropostas([])
      }
    } catch (e) {
      setPropostas([])
    } finally {
      setCarregandoPropostas(false)
    }
  }

  async function responderProposta(idProposta, acao) { //Aceitar/Recusar proposta
    try {
      const resposta = await fetch(`/api/solucoes/${idProposta}/${acao}`, {
        method: 'PATCH',
        credentials: 'include',
      })

      if (!resposta.ok) {
        const mensagemErro = await resposta.text()
        alert(mensagemErro || `Erro ao ${acao} proposta.`)
        return
      }

      // Recarrega as propostas para atualizar o status na tela
      if (selecionada) {
        carregarPropostas(selecionada.idManifestacao)
      }
    } catch (error) {
      alert('Não foi possível conectar ao servidor.')
    }
  }

  return (
    <main className="login-page minhas-page">
      <section className="minhas-card" aria-labelledby="minhas-title">
        <h1 id="minhas-title">Minhas reclamações</h1>

        {carregando ? (
          <p role="status">Carregando...</p>
        ) : erro ? (
          <p className="login-error" role="alert">{erro}</p>
        ) : reclamacoes.length === 0 ? (
          <p>Você ainda não fez nenhuma reclamação.</p>
        ) : (
          <div className="minhas-lista">
            {reclamacoes.map((item) => (
             <ItemReclamacao
                key={item.idManifestacao}
                protocolo={item.protocoloUnico}
                descricao={item.descricaoOriginal}
                data={item.criadoEm}
                onClick={() => {
                  setSelecionada(item)
                  carregarPropostas(item.idManifestacao)
                }}
              />
            ))}
          </div>
        )}

        <Link to="/cliente" className="minhas-voltar">
          Voltar à área do cliente
        </Link>
      </section>

      {selecionada && (
        <Modal titulo="Reclamação" onFechar={() => setSelecionada(null)}>
          <dl className="minhas-detalhes">
            <div>
              <dt>Protocolo</dt>
              <dd>{selecionada.protocoloUnico}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{STATUS[selecionada.status] ?? selecionada.status}</dd>
            </div>
            {formatarDataCompleta(selecionada.criadoEm) && (
              <div>
                <dt>Enviada em</dt>
                <dd>{formatarDataCompleta(selecionada.criadoEm)}</dd>
              </div>
            )}
          </dl>

          <section className="minhas-descricao">
            <h3>Descrição</h3>
            <p>{selecionada.descricaoOriginal}</p>
          </section>

          {selecionada.anonimo === false && (
            <ComprovanteReclamacao
              key={selecionada.idManifestacao}
              idManifestacao={selecionada.idManifestacao}
            />
          )}

          <section className="minhas-propostas">
            <h3>Propostas de Solução</h3>
            {carregandoPropostas ? (
              <p>Carregando propostas...</p>
            ) : propostas.length === 0 ? (
              <p className="minhas-propostas-vazia">Nenhuma proposta registrada para esta reclamação.</p>
            ) : (
              <div className="minhas-propostas-lista">
                {propostas.map((prop) => (
                  <div key={prop.idProposta} className="minhas-proposta-item">
                    <p className="minhas-proposta-texto">{prop.descricaoProposta}</p>
                    <p className="minhas-proposta-info">
                      <strong>Autor:</strong> {prop.autorExibicao} | <strong>Status:</strong> {prop.statusProposta}
                    </p>
                    {prop.statusProposta === 'PENDENTE' && (
                      <div className="minhas-proposta-acoes">
                        <button 
                          type="button"
                          className="btn-aceitar"
                          onClick={() => responderProposta(prop.idProposta, 'aceitar')}
                        >
                          Aceitar
                        </button>
                        <button 
                          type="button"
                          className="btn-recusar"
                          onClick={() => responderProposta(prop.idProposta, 'recusar')}
                        >
                          Recusar
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </Modal>
      )}
    </main>
  )
}