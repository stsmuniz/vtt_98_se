import { and, asc, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/**
 * Lista de usuários para o app Administração > Usuários.
 * `?q=` (nome ou e-mail), `?filter=all|admins|banned|unverified`, `?sort=created|name|email|lastSeen`,
 * `?dir=asc|desc`, `?page=`/`?pageSize=`.
 */
const SORTS = {
    created: schema.user.createdAt,
    name: schema.user.name,
    email: schema.user.email,
} as const

export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    const { page, pageSize, offset } = readPagination(event)
    const query = getQuery(event)
    const q = readSearch(event)
    const { user } = schema

    const conditions: (SQL | undefined)[] = []
    if (q) conditions.push(or(ilike(user.name, likePattern(q)), ilike(user.email, likePattern(q))))
    if (query.filter === 'admins') conditions.push(eq(user.role, 'admin'))
    if (query.filter === 'banned') conditions.push(eq(user.banned, true))
    if (query.filter === 'unverified') conditions.push(eq(user.emailVerified, false))
    const where = and(...conditions)

    // Nas subconsultas o id precisa do nome da tabela: o Drizzle escreve `"id"` sozinho num select
    // de uma tabela só, e aí ele seria o da tabela de dentro.
    const userId = sql.raw('"user"."id"')
    const itemCount = sql<number>`(
        (select count(*) from tokens where tokens.user_id = ${userId}) +
        (select count(*) from documents where documents.user_id = ${userId}) +
        (select count(*) from scenarios where scenarios.user_id = ${userId}) +
        (select count(*) from scenes where scenes.user_id = ${userId}) +
        (select count(*) from rooms where rooms.user_id = ${userId})
    )::int`
    // `session.updated_at` é timestamp sem fuso (gravado em UTC): devolve em ISO com "Z".
    const lastSeen = sql<string | null>`(select to_char(max(s.updated_at), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from session s where s.user_id = ${userId})`

    const descending = query.dir !== 'asc'
    const sortKey = typeof query.sort === 'string' ? query.sort : 'created'
    const orderBy = sortKey === 'lastSeen'
        ? sql`${lastSeen} ${sql.raw(descending ? 'desc' : 'asc')} nulls last`
        : (descending ? desc : asc)(SORTS[sortKey as keyof typeof SORTS] ?? user.createdAt)

    const db = useDrizzle()
    const [rows, totals] = await Promise.all([
        db.select({
            id: user.id,
            name: user.name,
            email: user.email,
            emailVerified: user.emailVerified,
            role: user.role,
            banned: user.banned,
            banReason: user.banReason,
            banExpires: user.banExpires,
            createdAt: user.createdAt,
            itemCount,
            lastSeen,
        }).from(user).where(where).orderBy(orderBy, asc(user.id)).limit(pageSize).offset(offset),
        db.select({ total: sql<number>`count(*)::int` }).from(user).where(where),
    ])

    return { items: rows, total: totals[0]?.total ?? 0, page, pageSize }
})
