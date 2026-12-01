import { eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/** Exclui um aviso do sistema. */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const id = parseIdParam(event)
    const [row] = await useDrizzle().delete(schema.announcementsTable).where(eq(schema.announcementsTable.id, id)).returning()
    if (!row) throw createError({ statusCode: 404, statusMessage: 'Aviso não encontrado.' })
    await logAdminAction(admin, 'announcement.delete', { type: 'announcement', id, label: row.title }, { body: row.body })
    return { ok: true }
})
