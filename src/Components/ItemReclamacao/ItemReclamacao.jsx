import './ItemReclamacao.css'

function resumir(texto, limite = 28) {
  const limpo = (texto ?? '').replace(/\s+/g, ' ').trim()
  return limpo.length > limite
    ? limpo.slice(0, limite).trimEnd() + '...'
    : limpo
}

function formatarData(valor) {
  const data = new Date(valor)
  if (!valor || Number.isNaN(data.getTime())) return null

  const dia = String(data.getDate()).padStart(2, '0')
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  const hora = String(data.getHours()).padStart(2, '0')
  const minuto = String(data.getMinutes()).padStart(2, '0')

  return { dia: `${dia}/${mes}`, hora: `${hora}h${minuto}` }
}

export default function ItemReclamacao({ protocolo, descricao, data, onClick }) {
  const quando = formatarData(data)

  return (
    <button type="button" className="item-reclamacao" onClick={onClick}>
      <span className="item-reclamacao-protocolo">{protocolo}</span>
      <span className="item-reclamacao-resumo">{resumir(descricao)}</span>
      {quando && (
        <span className="item-reclamacao-data">
          <span>{quando.dia}</span>
          <span>{quando.hora}</span>
        </span>
      )}
    </button>
  )
}