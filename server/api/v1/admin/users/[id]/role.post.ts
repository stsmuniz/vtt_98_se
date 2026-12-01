import { eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/** Promove a administrador ou volta a usuário comum. `{ role: 'admin' | 'user' }`. */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const body = await readBody<{ role?: unknown }>(event)
    const role = body?.role
    if (role !== 'admin' && role !== 'user') {
        throw createError({ statusCode: 400, statusMessage: 'Papel inválido.' })
    }
    const target = await loadTargetUser(event, admin, {
        forbidSelf: 'Você não pode mudar o seu próprio papel (assim sempre sobra ao menos um administrador).',
    })
    if (target.banned && role === 'admin') {
        throw createError({ statusCode: 400, statusMessage: 'Reative a conta antes de torná-la administradora.' })
    }
    const previous = target.role ?? 'user'
    if (previous === role) return { ok: true }

    await useDrizzle().update(schema.user).set({ role }).where(eq(schema.user.id, target.id))
    await logAdminAction(admin, 'user.role', { type: 'user', id: target.id, label: userLabel(target) }, { from: previous, to: role })
    return { ok: true }
})
