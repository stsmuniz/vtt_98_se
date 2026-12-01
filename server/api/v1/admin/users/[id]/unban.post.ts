import { eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/** Reativa uma conta suspensa. */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const target = await loadTargetUser(event, admin)
    if (!target.banned) return { ok: true }
    await useDrizzle().update(schema.user).set({ banned: false, banReason: null, banExpires: null }).where(eq(schema.user.id, target.id))
    await logAdminAction(admin, 'user.unban', { type: 'user', id: target.id, label: userLabel(target) }, { previousReason: target.banReason })
    return { ok: true }
})
