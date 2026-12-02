import { Link } from 'react-router-dom'
import ComprovanteReclamacao from '../../Components/ComprovanteReclamacao/ComprovanteReclamacao.jsx'

export default function ConfirmacaoEnvio({ registro, onNovaReclamacao }) {
  return (
    <main className="confirmacao-envio">
      <h2 role="status">Reclamação enviada com sucesso</h2>
      {registro.protocolo && <p>Protocolo: {registro.protocolo}</p>}

      <ComprovanteReclamacao idManifestacao={registro.idManifestacao} />

      <p className="confirmacao-links">
        <Link to="/cliente/minhas">Ver minhas reclamações</Link>
        <button type="button" onClick={onNovaReclamacao}>Registrar outra reclamação</button>
      </p>
    </main>
  )
}
