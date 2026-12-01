import { and, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/**
 * Lista de um tipo de conteúdo de todos os usuários, mais recentes primeiro (fila natural para
 * revisar envios). `?userId=` filtra por dono; `?q=` busca no nome do item, no nome/e-mail do dono
 * e (salas) no código.
 */
export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    const kind = readContentKind(event)
    const { page, pageSize, offset } = readPagination(event, 60)
    const q = readSearch(event)
    const userId = getQuery(event).userId
    const table = CONTENT_TABLES[kind] as any
    const { user } = schema

    const conditions: (SQL | undefined)[] = []
    if (typeof userId === 'string' && userId) conditions.push(eq(table.userId, userId))
    if (q) {
        const pattern = likePattern(q)
        conditions.push(or(
            ilike(table.name, pattern),
            ilike(user.name, pattern),
            ilike(user.email, pattern),
            kind === 'rooms' ? ilike(schema.roomsTable.code, pattern) : undefined,
        ))
    }
    const where = and(...conditions)

    // Campos comuns + os de cada tipo. Cena: a imagem de pré-visualização é a do cenário.
    const extra: Record<string, any> = {}
    if (kind === 'tokens' || kind === 'scenarios') Object.assign(extra, { image: table.image, width: table.width, height: table.height })
    if (kind === 'documents') Object.assign(extra, { image: table.image, fullImage: table.fullImage, width: table.width, height: table.height })
    if (kind === 'scenes') {
        Object.assign(extra, {
            image: schema.scenariosTable.image,
            width: table.width,
            height: table.height,
            tokenCount: sql<number>`coalesce(jsonb_array_length(${table.tokens}), 0)::int`,
        })
    }
    if (kind === 'rooms') {
        Object.assign(extra, {
            code: table.code,
            isOpen: table.isOpen,
            hasPassword: sql<boolean>`(${table.password} is not null)`,
            image: sql<string | null>`(select image from scenarios where scenarios.id = (select scenario_id from scenes where scenes.id = ${table.sceneId}))`,
        })
    }

    const db = useDrizzle()
    let listQuery = db.select({
        id: table.id,
        name: table.name,
        tags: table.tags,
        createdAt: table.createdAt,
        updatedAt: table.updatedAt,
        userId: table.userId,
        ownerName: user.name,
        ownerEmail: user.email,
        ...extra,
    }).from(table).innerJoin(user, eq(user.id, table.userId)).$dynamic()
    if (kind === 'scenes') listQuery = listQuery.leftJoin(schema.scenariosTable, eq(schema.scenariosTable.id, table.scenarioId))

    const [items, totals] = await Promise.all([
        listQuery.where(where).orderBy(desc(table.createdAt), desc(table.id)).limit(pageSize).offset(offset),
        db.select({ total: sql<number>`count(*)::int` }).from(table).innerJoin(user, eq(user.id, table.userId)).where(where),
    ])

    return { items, total: totals[0]?.total ?? 0, page, pageSize }
})
