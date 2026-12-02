import { Link } from 'react-router-dom'
import '../Login/Login.css'
import ComprovanteReclamacao from '../../Components/ComprovanteReclamacao/ComprovanteReclamacao.jsx'

export default function ConfirmacaoEnvio({ registro, onNovaReclamacao }) {
  return (
    <main className="login-page">
      <section className="login-card reclamacao-card">
        <span className="login-brand">ODRCON</span>
        <h1 role="status">Reclamação enviada com sucesso</h1>
        {registro.protocolo && <p>Protocolo: {registro.protocolo}</p>}

        <ComprovanteReclamacao idManifestacao={registro.idManifestacao} />

        <p className="confirmacao-links">
          <Link to="/cliente/minhas">Ver minhas reclamações</Link>
          <button type="button" onClick={onNovaReclamacao}>Registrar outra reclamação</button>
        </p>
      </section>
    </main>
  )
}
