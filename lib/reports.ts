/** Denúncias: categorias e limites compartilhados entre o diálogo da sala e o servidor. */
import type { ReportReason, ReportStatus, ReportTargetType } from '../server/db/schema'

export type { ReportReason, ReportStatus, ReportTargetType }

export const REPORT_REASONS: { value: ReportReason, label: string }[] = [
  { value: 'inappropriate', label: 'Conteúdo impróprio (nudez, violência explícita, ódio)' },
  { value: 'harassment', label: 'Assédio ou ameaça' },
  { value: 'copyright', label: 'Violação de direitos autorais' },
  { value: 'spam', label: 'Spam ou golpe' },
  { value: 'other', label: 'Outro motivo' },
]

export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  inappropriate: 'Conteúdo impróprio',
  harassment: 'Assédio ou ameaça',
  copyright: 'Direitos autorais',
  spam: 'Spam ou golpe',
  other: 'Outro',
}

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  open: 'Aberta',
  resolved: 'Resolvida',
  dismissed: 'Descartada',
}

export const REPORT_TARGET_LABEL: Record<ReportTargetType, string> = {
  room: 'Sala',
  image: 'Imagem',
  user: 'Usuário',
}

export const REPORT_MAX_MESSAGE = 1000
export const REPORT_MAX_NAME = 60
