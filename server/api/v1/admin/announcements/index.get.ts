import { desc, eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/** Todos os avisos do sistema (vigentes, agendados e encerrados), mais recentes primeiro. */
export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    const a = schema.announcementsTable
    return useDrizzle().select({
        id: a.id,
        title: a.title,
        body: a.body,
        severity: a.severity,
        startsAt: a.startsAt,
        endsAt: a.endsAt,
        createdAt: a.createdAt,
        createdByName: schema.user.name,
    }).from(a).leftJoin(schema.user, eq(schema.user.id, a.createdBy)).orderBy(desc(a.startsAt), desc(a.id))
})
