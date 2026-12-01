import { and, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/**
 * Log de auditoria (somente leitura). `?action=` (ex.: `mail.send`, ou prefixo `user.`),
 * `?adminId=`, `?targetId=`, `?q=` (alvo ou admin), paginado.
 */
export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    const { page, pageSize, offset } = readPagination(event, 100, 500)
    const query = getQuery(event)
    const q = readSearch(event)
    const log = schema.adminAuditLogTable

    const conditions: (SQL | undefined)[] = []
    if (typeof query.action === 'string' && query.action) {
        conditions.push(query.action.endsWith('.')
            ? ilike(log.action, `${query.action.replace(/[\\%_]/g, c => `\\${c}`)}%`)
            : eq(log.action, query.action))
    }
    if (typeof query.adminId === 'string' && query.adminId) conditions.push(eq(log.adminId, query.adminId))
    if (typeof query.targetId === 'string' && query.targetId) conditions.push(eq(log.targetId, query.targetId))
    if (q) conditions.push(or(ilike(log.targetLabel, likePattern(q)), ilike(log.adminName, likePattern(q))))
    const where = and(...conditions)

    const db = useDrizzle()
    const [items, totals] = await Promise.all([
        db.select().from(log).where(where).orderBy(desc(log.createdAt), desc(log.id)).limit(pageSize).offset(offset),
        db.select({ total: sql<number>`count(*)::int` }).from(log).where(where),
    ])
    return { items, total: totals[0]?.total ?? 0, page, pageSize }
})
