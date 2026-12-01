import { inArray } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/** Destinatários por envio: comunicação individual/selecionada, não envio em massa. */
const ADMIN_MAIL_MAX_RECIPIENTS = 50

/**
 * Envia o e-mail de administrador (modelo fixo, texto do meio livre) a usuários escolhidos.
 * Corpo: `{ userIds: string[], subject, body }`. Um e-mail por destinatário (cada um com o próprio
 * nome); falhas não interrompem os demais e voltam na resposta. O envio inteiro (assunto, corpo e
 * destinatários) fica no log de auditoria, que é também o histórico "Enviados".
 */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const body = await readBody<{ userIds?: unknown, subject?: unknown, body?: unknown }>(event)

    const subject = typeof body?.subject === 'string' ? body.subject.trim() : ''
    const text = typeof body?.body === 'string' ? body.body.trim() : ''
    if (!subject || subject.length > ADMIN_MAIL_MAX_SUBJECT) {
        throw createError({ statusCode: 400, statusMessage: `Informe o assunto (até ${ADMIN_MAIL_MAX_SUBJECT} caracteres).` })
    }
    if (!text || text.length > ADMIN_MAIL_MAX_BODY) {
        throw createError({ statusCode: 400, statusMessage: `Escreva a mensagem (até ${ADMIN_MAIL_MAX_BODY} caracteres).` })
    }
    const ids = Array.isArray(body?.userIds) ? [...new Set(body.userIds.filter((id): id is string => typeof id === 'string'))] : []
    if (!ids.length) throw createError({ statusCode: 400, statusMessage: 'Escolha ao menos um destinatário.' })
    if (ids.length > ADMIN_MAIL_MAX_RECIPIENTS) {
        throw createError({ statusCode: 400, statusMessage: `No máximo ${ADMIN_MAIL_MAX_RECIPIENTS} destinatários por envio.` })
    }

    const recipients = await useDrizzle()
        .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email })
        .from(schema.user).where(inArray(schema.user.id, ids))
    if (!recipients.length) throw createError({ statusCode: 400, statusMessage: 'Nenhum destinatário encontrado.' })

    const sent: string[] = []
    const failed: { email: string, error: string }[] = []
    for (const r of recipients) {
        try {
            await sendMail({ to: { email: r.email, name: r.name }, subject, ...adminMail({ name: r.name, body: text }) })
            sent.push(r.email)
        } catch (error) {
            console.error('[admin] falha ao enviar e-mail', { to: r.email, error })
            failed.push({ email: r.email, error: (error as Error).message })
        }
    }

    await logAdminAction(admin, 'mail.send', {
        type: 'mail',
        label: `${subject} (${sent.length} de ${recipients.length})`,
    }, { subject, body: text, recipients: recipients.map(r => ({ id: r.id, name: r.name, email: r.email })), sent, failed })

    return { sent: sent.length, failed }
})
