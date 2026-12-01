import { eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/**
 * Exclui a conta e tudo o que ela tem (mesma limpeza de "Excluir conta" do próprio usuário:
 * linhas por ON DELETE CASCADE, imagens do Blob e estado das salas no Redis).
 * Corpo: `{ confirmEmail, reason }` — o e-mail digitado precisa bater, contra exclusão por engano.
 */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const body = await readBody<{ confirmEmail?: unknown, reason?: unknown }>(event)
    const target = await loadTargetUser(event, admin, {
        forbidSelf: 'Para excluir a sua própria conta, use Painel de Controle > Usuário.',
        forbidAdmin: 'Não é possível excluir um administrador. Remova o papel de administrador antes.',
    })
    if (typeof body?.confirmEmail !== 'string' || body.confirmEmail.trim().toLowerCase() !== target.email.toLowerCase()) {
        throw createError({ statusCode: 400, statusMessage: 'O e-mail digitado não confere com o da conta.' })
    }
    const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 500) : ''

    const assets = await collectUserAssets(target.id)
    await useDrizzle().delete(schema.user).where(eq(schema.user.id, target.id))
    await logAdminAction(admin, 'user.delete', { type: 'user', id: target.id, label: userLabel(target) }, {
        reason, images: assets.imageUrls.length, rooms: assets.roomCodes,
    })
    await purgeUserAssets(assets)
    return { ok: true }
})
