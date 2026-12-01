import { eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/** Marca o e-mail como confirmado (ex.: a pessoa não recebe o e-mail de confirmação). */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const target = await loadTargetUser(event, admin)
    if (target.emailVerified) return { ok: true }
    await useDrizzle().update(schema.user).set({ emailVerified: true }).where(eq(schema.user.id, target.id))
    await logAdminAction(admin, 'user.verify-email', { type: 'user', id: target.id, label: userLabel(target) })
    return { ok: true }
})
