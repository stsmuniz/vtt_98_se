import * as schema from '#server/db/schema'

/** Cria um aviso do sistema. Corpo: `{ title, body, severity, startsAt?, endsAt? }`. */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const values = parseAnnouncementBody(await readBody(event))
    const [row] = await useDrizzle().insert(schema.announcementsTable).values({ ...values, createdBy: admin.id }).returning()
    await logAdminAction(admin, 'announcement.create', { type: 'announcement', id: row!.id, label: row!.title }, values)
    return row
})
