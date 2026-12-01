import { eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/** Altera um aviso do sistema (mesmo corpo da criação). */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const id = parseIdParam(event)
    const values = parseAnnouncementBody(await readBody(event))
    const [row] = await useDrizzle().update(schema.announcementsTable).set(values).where(eq(schema.announcementsTable.id, id)).returning()
    if (!row) throw createError({ statusCode: 404, statusMessage: 'Aviso não encontrado.' })
    await logAdminAction(admin, 'announcement.update', { type: 'announcement', id, label: row.title }, values)
    return row
})
