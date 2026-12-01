import { and, desc, eq, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import * as schema from '#server/db/schema'

/** Denúncias, mais recentes primeiro. `?status=open|resolved|dismissed|all` (padrão: open). */
export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    const { page, pageSize, offset } = readPagination(event)
    const status = getQuery(event).status
    const { reportsTable: r } = schema
    const targetUser = alias(schema.user, 'target_user')
    const resolver = alias(schema.user, 'resolver')

    const where = and(
        status === 'all' ? undefined : eq(r.status, (['open', 'resolved', 'dismissed'].includes(String(status)) ? status : 'open') as schema.ReportStatus),
    )

    const db = useDrizzle()
    const [items, totals, openCount] = await Promise.all([
        db.select({
            id: r.id,
            targetType: r.targetType,
            roomCode: r.roomCode,
            imageUrl: r.imageUrl,
            reason: r.reason,
            message: r.message,
            reporterName: r.reporterName,
            reporterUserId: r.reporterUserId,
            status: r.status,
            resolutionNote: r.resolutionNote,
            resolvedAt: r.resolvedAt,
            createdAt: r.createdAt,
            targetUserId: r.targetUserId,
            targetUserName: targetUser.name,
            targetUserEmail: targetUser.email,
            resolverName: resolver.name,
            roomId: schema.roomsTable.id,
            roomName: schema.roomsTable.name,
            roomIsOpen: schema.roomsTable.isOpen,
        }).from(r)
            .leftJoin(targetUser, eq(targetUser.id, r.targetUserId))
            .leftJoin(resolver, eq(resolver.id, r.resolvedBy))
            .leftJoin(schema.roomsTable, eq(schema.roomsTable.code, r.roomCode))
            .where(where).orderBy(desc(r.createdAt), desc(r.id)).limit(pageSize).offset(offset),
        db.select({ total: sql<number>`count(*)::int` }).from(r).where(where),
        db.select({ total: sql<number>`count(*)::int` }).from(r).where(eq(r.status, 'open')),
    ])

    return { items, total: totals[0]?.total ?? 0, open: openCount[0]?.total ?? 0, page, pageSize }
})
