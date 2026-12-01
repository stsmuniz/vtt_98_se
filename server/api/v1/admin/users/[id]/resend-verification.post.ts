/** Reenvia o e-mail de confirmação de cadastro. */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const target = await loadTargetUser(event, admin)
    if (target.emailVerified) {
        throw createError({ statusCode: 400, statusMessage: 'Este e-mail já está confirmado.' })
    }
    await auth.api.sendVerificationEmail({ body: { email: target.email, callbackURL: '/confirmar-email?status=ok' } })
    await logAdminAction(admin, 'user.resend-verification', { type: 'user', id: target.id, label: userLabel(target) })
    return { ok: true }
})
