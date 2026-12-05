import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './BarraBusca.css'

export default function BarraBusca() {
  const navigate = useNavigate()
  const [protocolo, setProtocolo] = useState('')

  function buscar(evento) {
    evento.preventDefault()
    const codigo = protocolo.trim()
    if (!codigo) return
    navigate('/procurar', { state: { protocolo: codigo } })
  }

  return (
    <form className="barra-busca" role="search" onSubmit={buscar}>
      <button
        className="barra-busca-botao"
        type="submit"
        aria-label="Buscar"
        disabled={!protocolo.trim()}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="16.5" y1="16.5" x2="21" y2="21" />
        </svg>
      </button>
      <input
        className="barra-busca-input"
        type="text"
        value={protocolo}
        onChange={(e) => setProtocolo(e.target.value)}
        placeholder="Buscar reclamação..."
        aria-label="Buscar reclamação pelo protocolo"
      />
    </form>
  )
}