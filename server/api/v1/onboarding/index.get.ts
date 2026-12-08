import { and, eq } from 'drizzle-orm'

// Estado da primeira experiência da conta (FT4/T2.3). O desktop chama ao abrir: se `initialized`
// for falso e `available` verdadeiro, pede a Sala de Exemplo automática (POST sample-room).
export default defineEventHandler(async (event) => {
    const session = await auth.api.getSession({ headers: event.headers })
    if (!session?.user) {
        throw createError({ statusCode: 401, statusMessage: 'Não autorizado.' })
    }

    const db = useDrizzle()
    const [row] = await db
        .select({
            sampleRoomId: tables.userOnboardingTable.sampleRoomId,
            state: tables.userOnboardingTable.state,
            sampleRoomCode: tables.roomsTable.code,
        })
        .from(tables.userOnboardingTable)
        .leftJoin(tables.roomsTable, and(
            eq(tables.roomsTable.id, tables.userOnboardingTable.sampleRoomId),
            eq(tables.roomsTable.userId, session.user.id),
        ))
        .where(eq(tables.userOnboardingTable.userId, session.user.id))

    return {
        initialized: !!row,
        sampleRoomId: row?.sampleRoomCode ? row.sampleRoomId : null,
        sampleRoomCode: row?.sampleRoomCode ?? null,
        state: row?.state ?? {},
        available: await isSampleRoomAvailable(),
    }
})
