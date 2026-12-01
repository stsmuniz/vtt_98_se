import { and, asc, gt, isNull, lte, or } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/**
 * Avisos do sistema vigentes agora (público: a área de trabalho mostra a quem entra, e os de
 * `warning` também aparecem para visitantes de sala). Sem dados de quem criou.
 */
export default defineEventHandler(async (event) => {
    setResponseHeader(event, 'Cache-Control', 'no-store')
    const a = schema.announcementsTable
    const now = new Date()
    return useDrizzle().select({
        id: a.id,
        title: a.title,
        body: a.body,
        severity: a.severity,
        startsAt: a.startsAt,
    }).from(a)
        .where(and(lte(a.startsAt, now), or(isNull(a.endsAt), gt(a.endsAt, now))))
        .orderBy(asc(a.startsAt), asc(a.id))
        .limit(10)
})
