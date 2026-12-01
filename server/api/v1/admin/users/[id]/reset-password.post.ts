/**
 * Envia à pessoa o e-mail de "redefinir senha" (o mesmo de "Esqueci a senha"). O admin nunca vê
 * nem define a senha de ninguém.
 */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const target = await loadTargetUser(event, admin)
    await auth.api.requestPasswordReset({ body: { email: target.email, redirectTo: '/redefinir-senha' } })
    await logAdminAction(admin, 'user.reset-password', { type: 'user', id: target.id, label: userLabel(target) })
    return { ok: true }
})
