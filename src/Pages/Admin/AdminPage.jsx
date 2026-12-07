import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BotaoSair from '../../Components/BotaoSair/BotaoSair.jsx'
import Dashboard from '../Dashboard/Dashboard.jsx'
import GerenciarReclamacoes from './GerenciarReclamacoes/GerenciarReclamacoes.jsx'
import './AdminPage.css'

const PERFIS_EQUIPE = ['ADMIN', 'RESPONSAVEL', 'COLABORADOR']

export default function AdminPage() {
  const navigate = useNavigate()
  const [abaAtiva, setAbaAtiva] = useState('dashboard')
  const [sessao, setSessao] = useState(null)   // { idEmpresa, idUsuario, perfil }
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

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

        if (!PERFIS_EQUIPE.includes(dados.perfil)) {
          // Cliente tentando acessar área da equipe → redireciona
          navigate('/cliente', { replace: true })
          return
        }

        setSessao(dados)
      } catch (err) {
        if (controller.signal.aborted) return
        setErro(err.message || 'Erro ao verificar sessão.')
      } finally {
        if (!controller.signal.aborted) setCarregando(false)
      }
    }

    verificarSessao()
    return () => controller.abort()
  }, [navigate])

  if (carregando) {
    return (
      <div className="admin-page">
        <p className="admin-estado" role="status">Verificando sessão...</p>
      </div>
    )
  }

  if (erro) {
    return (
      <div className="admin-page">
        <p className="admin-estado" role="alert">
          {erro} <a href="/login">Ir para o login</a>
        </p>
      </div>
    )
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <span className="admin-brand">
            ODRCON
            <span>Área administrativa</span>
          </span>
        </div>
        <BotaoSair />
      </header>

      {/* Barra de navegação por abas */}
      <nav className="admin-tabs" aria-label="Navegação administrativa">
        <button
          id="tab-dashboard"
          className={`admin-tab${abaAtiva === 'dashboard' ? ' admin-tab--ativa' : ''}`}
          onClick={() => setAbaAtiva('dashboard')}
          aria-current={abaAtiva === 'dashboard' ? 'page' : undefined}
          type="button"
        >
          Dashboard
        </button>
        <button
          id="tab-reclamacoes"
          className={`admin-tab${abaAtiva === 'reclamacoes' ? ' admin-tab--ativa' : ''}`}
          onClick={() => setAbaAtiva('reclamacoes')}
          aria-current={abaAtiva === 'reclamacoes' ? 'page' : undefined}
          type="button"
        >
          Gerenciar Reclamações
        </button>
      </nav>

      <div className="admin-conteudo" role="main">
        {abaAtiva === 'dashboard' && <Dashboard mostrarBotaoSair={false} />}
        {abaAtiva === 'reclamacoes' && (
          <GerenciarReclamacoes idEmpresa={sessao?.idEmpresa} />
        )}
      </div>
    </div>
  )
}
