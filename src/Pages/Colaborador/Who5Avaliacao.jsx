import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import BotaoSair from '../../Components/BotaoSair/BotaoSair.jsx'
import { enviarAvaliacaoWho5 } from '../../api.js'
import './Who5Avaliacao.css'

const PERFIS_PERMITIDOS = ['COLABORADOR', 'ADMIN', 'RESPONSAVEL']

const QUESTOES_WHO5 = [
  {
    id: 'q1',
    numero: 1,
    texto: 'Senti-me alegre e de bom humor',
  },
  {
    id: 'q2',
    numero: 2,
    texto: 'Senti-me calmo(a) e relaxado(a)',
  },
  {
    id: 'q3',
    numero: 3,
    texto: 'Senti-me ativo(a) e vigoroso(a)',
  },
  {
    id: 'q4',
    numero: 4,
    texto: 'Acordei sentindo-me descansado(a) e disposto(a)',
  },
  {
    id: 'q5',
    numero: 5,
    texto: 'O meu dia a dia tem sido cheio de coisas que me interessam',
  },
]

const ESCALA_WHO5 = [
  { valor: 5, rotulo: 'O tempo todo' },
  { valor: 4, rotulo: 'A maior parte do tempo' },
  { valor: 3, rotulo: 'Mais da metade do tempo' },
  { valor: 2, rotulo: 'Menos da metade do tempo' },
  { valor: 1, rotulo: 'Algumas vezes' },
  { valor: 0, rotulo: 'Em nenhum momento' },
]

const RESPOSTAS_INICIAIS = {
  q1: null,
  q2: null,
  q3: null,
  q4: null,
  q5: null,
}

export default function Who5Avaliacao() {
  const navigate = useNavigate()

  const [sessao, setSessao] = useState(null)
  const [carregandoSessao, setCarregandoSessao] = useState(true)
  const [erroSessao, setErroSessao] = useState('')

  const [respostas, setRespostas] = useState(RESPOSTAS_INICIAIS)
  const [tentouEnviar, setTentouEnviar] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState('')
  const [confirmacao, setConfirmacao] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function verificarSessao() {
      try {
        const resposta = await fetch('/api/auth/me', {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        })

        if (resposta.status === 401) {
          navigate('/login', { replace: true })
          return
        }

        if (!resposta.ok) {
          throw new Error('Não foi possível verificar sua sessão.')
        }

        const dados = await resposta.json()

        if (dados.perfil === 'CLIENTE') {
          navigate('/cliente', { replace: true })
          return
        }

        if (!PERFIS_PERMITIDOS.includes(dados.perfil)) {
          throw new Error('Seu perfil não possui acesso a esta avaliação.')
        }

        setSessao(dados)
      } catch (error) {
        if (controller.signal.aborted) return
        setErroSessao(
          error instanceof TypeError
            ? 'Não foi possível conectar ao servidor.'
            : error.message || 'Erro ao verificar sua sessão.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setCarregandoSessao(false)
        }
      }
    }

    verificarSessao()
    return () => controller.abort()
  }, [navigate])

  const questoesPendentes = QUESTOES_WHO5.filter(
    (q) => respostas[q.id] === null
  ).map((q) => q.id)

  const totalRespondidas = QUESTOES_WHO5.length - questoesPendentes.length
  const rotaRetorno = sessao?.perfil === 'COLABORADOR' ? '/cliente' : '/admin'
  const textoRetorno =
    sessao?.perfil === 'COLABORADOR'
      ? '← Voltar à área do colaborador'
      : '← Voltar à área administrativa'

  function selecionarResposta(questaoId, valor) {
    if (enviando || confirmacao) return
    setRespostas((prev) => ({ ...prev, [questaoId]: valor }))
    if (erroEnvio) setErroEnvio('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (enviando || confirmacao) return

    setTentouEnviar(true)
    setErroEnvio('')

    if (questoesPendentes.length > 0) {
      setErroEnvio(
        'Responda a todas as 5 afirmações considerando as últimas duas semanas antes de enviar.'
      )
      return
    }

    setEnviando(true)
    try {
      const resultado = await enviarAvaliacaoWho5(respostas)
      setConfirmacao(
        resultado.mensagem || 'Avaliação registrada com sucesso.'
      )
    } catch (error) {
      setErroEnvio(
        error instanceof TypeError
          ? 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
          : error.message || 'Não foi possível registrar sua avaliação.'
      )
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="who5-page">
      <header className="who5-header">
        <div className="who5-brand">
          ODRCON
          <span>Avaliação de Bem-Estar (WHO-5)</span>
        </div>

        <div className="who5-header-acoes">
          {sessao && (
            <Link to={rotaRetorno} className="who5-nav-link">
              {textoRetorno}
            </Link>
          )}
          <BotaoSair />
        </div>
      </header>

      <main className="who5-main">
        {carregandoSessao ? (
          <section className="who5-card" aria-busy="true">
            <p className="who5-estado" role="status">
              Verificando acesso...
            </p>
          </section>
        ) : erroSessao ? (
          <section className="who5-card">
            <p className="who5-alerta who5-alerta--erro" role="alert">
              {erroSessao}
            </p>
            <div className="who5-acoes-rodape">
              <Link to="/login" className="who5-btn-secundario">
                Ir para o login
              </Link>
            </div>
          </section>
        ) : (
          <section className="who5-card" aria-labelledby="who5-titulo">
            <header className="who5-intro">
              <h1 id="who5-titulo">
                Índice de Bem-Estar da OMS (WHO-5)
              </h1>
              <p className="who5-descricao">
                Este questionário breve avalia como você tem se sentido no dia a
                dia, contribuindo para o acompanhamento geral do bem-estar na
                organização.
              </p>
              <div className="who5-orientacao" role="note">
                <strong>Orientação:</strong> Para cada uma das 5 afirmações
                abaixo, selecione a alternativa que melhor descreve como você se
                sentiu <strong>nas últimas duas semanas</strong>.
              </div>
            </header>

            {confirmacao ? (
              <div
                className="who5-confirmacao"
                role="status"
                aria-live="polite"
              >
                <h2>Avaliação registrada</h2>
                <p>{confirmacao}</p>
                <p className="who5-confirmacao-detalhe">
                  Obrigado por participar. Este questionário já foi enviado nesta
                  sessão para evitar registros duplicados.
                </p>
                <div className="who5-acoes-rodape">
                  <Link to={rotaRetorno} className="who5-btn-primario">
                    {sessao.perfil === 'COLABORADOR'
                      ? 'Voltar para minhas opções'
                      : 'Voltar para área administrativa'}
                  </Link>
                </div>
              </div>
            ) : (
              <form
                className="who5-form"
                onSubmit={handleSubmit}
                noValidate
                aria-busy={enviando}
              >
                <div className="who5-progresso" aria-live="polite">
                  <span>
                    Respondidas: {totalRespondidas} de {QUESTOES_WHO5.length}
                  </span>
                </div>

                <div className="who5-questoes">
                  {QUESTOES_WHO5.map((questao) => {
                    const valorSelecionado = respostas[questao.id]
                    const pendente =
                      tentouEnviar && valorSelecionado === null

                    return (
                      <fieldset
                        key={questao.id}
                        className={`who5-questao${
                          pendente ? ' who5-questao--pendente' : ''
                        }`}
                      >
                        <legend className="who5-questao-legenda">
                          <span className="who5-questao-numero">
                            {questao.numero}.
                          </span>{' '}
                          {questao.texto}
                          {pendente && (
                            <span className="who5-tag-pendente">
                              Obrigatória
                            </span>
                          )}
                        </legend>

                        <div className="who5-opcoes">
                          {ESCALA_WHO5.map((opcao) => {
                            const marcada = valorSelecionado === opcao.valor
                            const inputId = `${questao.id}-opcao-${opcao.valor}`

                            return (
                              <label
                                key={opcao.valor}
                                htmlFor={inputId}
                                className={`who5-opcao${
                                  marcada ? ' who5-opcao--selecionada' : ''
                                }`}
                              >
                                <input
                                  id={inputId}
                                  type="radio"
                                  name={questao.id}
                                  value={opcao.valor}
                                  checked={marcada}
                                  disabled={enviando}
                                  onChange={() =>
                                    selecionarResposta(questao.id, opcao.valor)
                                  }
                                />
                                <span className="who5-opcao-valor">
                                  {opcao.valor}
                                </span>
                                <span className="who5-opcao-rotulo">
                                  {opcao.rotulo}
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </fieldset>
                    )
                  })}
                </div>

                {erroEnvio && (
                  <p className="who5-alerta who5-alerta--erro" role="alert">
                    {erroEnvio}
                  </p>
                )}

                <div className="who5-acoes-rodape">
                  <button
                    type="submit"
                    className="who5-btn-primario"
                    disabled={enviando}
                  >
                    {enviando ? 'Enviando respostas...' : 'Enviar avaliação'}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
