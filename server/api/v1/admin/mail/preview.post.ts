/** Pré-visualização do e-mail de administrador (o HTML que o destinatário vai receber). */
export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    const body = await readBody<{ body?: unknown, name?: unknown }>(event)
    const text = typeof body?.body === 'string' ? body.body.slice(0, ADMIN_MAIL_MAX_BODY) : ''
    const name = typeof body?.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 120) : 'Fulano'
    return adminMail({ name, body: text })
})
