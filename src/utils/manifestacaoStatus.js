export function formatarDataCurta(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export function formatarDataHora(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const STATUS_CONFIG = {
  RECEBIDO: {
    label: 'Recebido',
    badgeClasse: 'badge--recebido',
    detalheClasse: 'detalhe-badge--recebido',
  },
  ABERTA: {
    label: 'Aberta',
    badgeClasse: 'badge--recebido',
    detalheClasse: 'detalhe-badge--recebido',
  },
  EM_ACORDO: {
    label: 'Em acordo',
    badgeClasse: 'badge--acordo',
    detalheClasse: 'detalhe-badge--acordo',
  },
  AGUARDANDO_ASSINATURA: {
    label: 'Aguardando assinatura',
    badgeClasse: 'badge--assinatura',
    detalheClasse: 'detalhe-badge--assinatura',
    badgeLabel: 'Ag. assinatura',
  },
  RESOLVIDA: {
    label: 'Resolvida',
    badgeClasse: 'badge--resolvido',
    detalheClasse: 'detalhe-badge--resolvido',
  },
}

export function infoStatusManifestacao(status) {
  if (!status) {
    return {
      label: '—',
      badgeLabel: '—',
      badgeClasse: 'badge--outro',
      detalheClasse: 'detalhe-badge--outro',
    }
  }
  const chave = status.toUpperCase()
  const config = STATUS_CONFIG[chave]
  if (!config) {
    return {
      label: status,
      badgeLabel: status,
      badgeClasse: 'badge--outro',
      detalheClasse: 'detalhe-badge--outro',
    }
  }
  return {
    ...config,
    badgeLabel: config.badgeLabel ?? config.label,
  }
}

const PROPOSTA_STATUS_CONFIG = {
  PENDENTE: { label: 'Pendente', classe: 'proposta-status--pendente' },
  AGUARDANDO_ACORDO: { label: 'Aguardando acordo', classe: 'proposta-status--aguardando' },
  ACEITA: { label: 'Aceita', classe: 'proposta-status--aceita' },
  CONCLUIDA: { label: 'Concluída', classe: 'proposta-status--aceita' },
  RECUSADA: { label: 'Recusada', classe: 'proposta-status--recusada' },
}

export function infoStatusProposta(status) {
  if (!status) {
    return { label: 'Pendente', classe: 'proposta-status--pendente' }
  }
  return (
    PROPOSTA_STATUS_CONFIG[status.toUpperCase()] ?? {
      label: status,
      classe: 'proposta-status--pendente',
    }
  )
}
