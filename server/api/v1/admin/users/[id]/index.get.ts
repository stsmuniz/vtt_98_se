import { desc, eq, sql } from 'drizzle-orm'
import * as schema from '#server/db/schema'

type Counts = { tokens: number, documents: number, scenarios: number, scenes: number, rooms: number, openRooms: number }

/** Detalhes de um usuário: conta, quantidade de itens por tipo e sessões abertas. */
export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    const id = getRouterParam(event, 'id') ?? ''
    const db = useDrizzle()
    const { user, session } = schema

    const [account] = await db.select({
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        role: user.role,
        banned: user.banned,
        banReason: user.banReason,
        banExpires: user.banExpires,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
    }).from(user).where(eq(user.id, id))
    if (!account) throw createError({ statusCode: 404, statusMessage: 'Usuário não encontrado.' })

    const [countRows, sessions] = await Promise.all([
        db.execute<Counts>(sql`select
            (select count(*)::int from tokens where user_id = ${id}) as "tokens",
            (select count(*)::int from documents where user_id = ${id}) as "documents",
            (select count(*)::int from scenarios where user_id = ${id}) as "scenarios",
            (select count(*)::int from scenes where user_id = ${id}) as "scenes",
            (select count(*)::int from rooms where user_id = ${id}) as "rooms",
            (select count(*)::int from rooms where user_id = ${id} and is_open) as "openRooms"`),
        db.select({
            id: session.id,
            createdAt: session.createdAt,
            updatedAt: session.updatedAt,
            expiresAt: session.expiresAt,
            ipAddress: session.ipAddress,
            userAgent: session.userAgent,
        }).from(session).where(eq(session.userId, id)).orderBy(desc(session.updatedAt)),
    ])

    return { ...account, counts: countRows[0] as Counts, sessions }
})
