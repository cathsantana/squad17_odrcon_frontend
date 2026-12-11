import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import '../Login/Login.css'
import '../Cliente/Cliente.css'

import BotaoSair from '../../Components/BotaoSair/BotaoSair.jsx'

export default function Colaborador() {
  const navigate = useNavigate()
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function verificarSessao() {
      try {
        const resposta = await fetch('/api/auth/me', {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal
        })

        if (resposta.status === 401) {
          navigate('/login', { replace: true })
          return
        }

        if (!resposta.ok) {
          throw new Error('Nao foi possivel verificar sua sessao.')
        }

        const sessao = await resposta.json()

        if (sessao.perfil === 'CLIENTE') {
          navigate('/cliente', { replace: true })
          return
        }

        if (sessao.perfil !== 'COLABORADOR') {
          navigate('/', { replace: true })
          return
        }

        setCarregando(false)
      } catch (error) {
        if (controller.signal.aborted) return
        setErro(error.message)
        setCarregando(false)
      }
    }

    verificarSessao()
    return () => controller.abort()
  }, [navigate])

  return (
    <main className="login-page cliente-page">
      <div className="cliente-layout">

        <section className="cliente-area">
          <header className="cliente-header">
            <span className="login-brand">ODRCON</span>
            <h1>Área do Colaborador</h1>
          </header>

          {carregando ? (
            <p>Verificando acesso...</p>
          ) : erro ? (
            <p role="alert">{erro}</p>
          ) : (
            <>
              <p className="cliente-status">
                VOCÊ ESTÁ LOGADO
              </p>

              <p className="login-description cliente-description">
                Você está conectado à sua conta.
              </p>

              <nav className="cliente-navigation">

                <Link to="/procurar" className="cliente-button">
                  Procurar reclamação
                </Link>

                <Link to="/reclamacao" className="cliente-button">
                  Nova reclamação
                </Link>

                <Link to="/avaliacao" className="cliente-button">
                  Avaliação de bem-estar (WHO-5)
                </Link>

              </nav>
            </>
          )}

          <footer className="cliente-footer">
            <Link to="/" className="cliente-home-link">
              Página inicial
            </Link>

            <BotaoSair />
          </footer>
        </section>

        <aside className="cliente-faq">
          <header className="cliente-faq-header">
            <h2>Dúvidas frequentes</h2>
            <p>Saiba mais sobre a utilização da plataforma.</p>
          </header>

          <div className="cliente-faq-content">

            <article className="cliente-faq-item">
              <h3>Como faço uma reclamação?</h3>
              <p>Acesse Nova reclamação e preencha o formulário.</p>
            </article>

            <article className="cliente-faq-item">
              <h3>O que é o WHO-5?</h3>
              <p>
                É um questionário de cinco perguntas sobre seu
                bem-estar nas últimas duas semanas.
              </p>
            </article>

            <article className="cliente-faq-item">
              <h3>Quem pode responder ao WHO-5?</h3>
              <p>
                Funcionários da empresa com acesso autorizado
                à plataforma.
              </p>
            </article>

            <article className="cliente-faq-item">
              <h3>Quem pode visualizar os resultados?</h3>
              <p>
                Os indicadores são apresentados de forma coletiva
                à administração autorizada.
              </p>
            </article>

          </div>
        </aside>

      </div>
    </main>
  )
}
