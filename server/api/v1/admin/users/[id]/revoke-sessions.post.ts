/** Encerra todas as sessões do usuário (ele precisa entrar de novo em todos os navegadores). */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const target = await loadTargetUser(event, admin, {
        forbidSelf: 'Para sair das suas próprias sessões, use Iniciar > Efetuar logoff.',
    })
    const count = await revokeAllSessions(target.id)
    await logAdminAction(admin, 'user.revoke-sessions', { type: 'user', id: target.id, label: userLabel(target) }, { count })
    return { ok: true, count }
})
