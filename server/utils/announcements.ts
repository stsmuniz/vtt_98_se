import type { AnnouncementSeverity } from '../db/schema'

/** Limites e validação dos avisos do sistema (Administração > Avisos). */
export const ANNOUNCEMENT_MAX_TITLE = 100
export const ANNOUNCEMENT_MAX_BODY = 2000

export function parseAnnouncementBody(body: Record<string, unknown> | null | undefined) {
    if (!body || typeof body !== 'object') throw createError({ statusCode: 400, statusMessage: 'Nenhum dado enviado.' })
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const text = typeof body.body === 'string' ? body.body.trim() : ''
    if (!title || title.length > ANNOUNCEMENT_MAX_TITLE) {
        throw createError({ statusCode: 400, statusMessage: `Informe o título (até ${ANNOUNCEMENT_MAX_TITLE} caracteres).` })
    }
    if (!text || text.length > ANNOUNCEMENT_MAX_BODY) {
        throw createError({ statusCode: 400, statusMessage: `Escreva o aviso (até ${ANNOUNCEMENT_MAX_BODY} caracteres).` })
    }
    const severity: AnnouncementSeverity = body.severity === 'warning' ? 'warning' : 'info'
    const date = (value: unknown, field: string): Date | null => {
        if (value == null || value === '') return null
        const d = new Date(String(value))
        if (Number.isNaN(d.getTime())) throw createError({ statusCode: 400, statusMessage: `Data inválida em "${field}".` })
        return d
    }
    const startsAt = date(body.startsAt, 'Início') ?? new Date()
    const endsAt = date(body.endsAt, 'Fim')
    if (endsAt && endsAt <= startsAt) {
        throw createError({ statusCode: 400, statusMessage: 'O fim precisa ser depois do início.' })
    }
    return { title, body: text, severity, startsAt, endsAt }
}
