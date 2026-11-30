import { useEffect, useId, useRef } from 'react'
import './Modal.css'

export default function Modal({ titulo, onFechar, children }) {
  const idTitulo = useId()
  const botaoFechar = useRef(null)

  useEffect(() => {
    botaoFechar.current?.focus()

    function aoApertarTecla(evento) {
      if (evento.key === 'Escape') onFechar()
    }

    document.addEventListener('keydown', aoApertarTecla)
    return () => document.removeEventListener('keydown', aoApertarTecla)
  }, [onFechar])

  return (
    <div className="modal-fundo" onClick={onFechar}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="modal-topo">
          <h2 id={idTitulo}>{titulo}</h2>
          <button
            type="button"
            className="modal-fechar"
            onClick={onFechar}
            ref={botaoFechar}
            aria-label="Fechar"
          >
            ✕
          </button>
        </header>

        <div className="modal-corpo">{children}</div>
      </div>
    </div>
  )
}