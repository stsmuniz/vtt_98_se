import { and, eq } from 'drizzle-orm'

// Sala de Exemplo (FT4/T2.3). Corpo: { mode: 'auto' | 'restore' }.
// - auto: só na primeira vez. A marca de "conta inicializada" (linha em user_onboarding) e a
//   clonagem vão na MESMA transação: duas abas ao mesmo tempo -> a segunda espera a primeira no
//   insert e cai no `do nothing`; se a clonagem falhar, nada fica marcado e a próxima visita tenta
//   de novo. Excluir a sala depois NÃO faz criar outra.
// - restore: sempre cria uma cópia nova (nunca sobrescreve) e aponta sampleRoomId para ela.
//   5 por hora por usuário.
// Resposta: { created, roomId, code }. Com `created: false` (já inicializada), roomId/code são os
// da cópia atual, se ainda existir.
export default defineEventHandler(async (event) => {
    const session = await auth.api.getSession({ headers: event.headers })
    if (!session?.user) {
        throw createError({ statusCode: 401, statusMessage: 'Não autorizado.' })
    }
    const userId = session.user.id

    const body = await readBody<{ mode?: unknown }>(event).catch(() => null)
    const mode = body?.mode
    if (mode !== 'auto' && mode !== 'restore') {
        throw createError({ statusCode: 400, statusMessage: 'Modo inválido.' })
    }

    // Criar a sala de exemplo é criar uma sala: obedece à chave geral `roomCreation` (T4.4).
    await requireFlag('roomCreation')

    if (mode === 'restore') {
        await enforceRateLimit(event, [{ key: `sample-restore:user:${userId}`, max: 5, window: 60 * 60 }],
            'Você já restaurou a Sala de Exemplo várias vezes na última hora. Tente de novo mais tarde.')
    }

    const db = useDrizzle()
    const ob = tables.userOnboardingTable

    const result = await db.transaction(async (tx) => {
        if (mode === 'auto') {
            const claimed = await tx.insert(ob).values({ userId })
                .onConflictDoNothing()
                .returning({ userId: ob.userId })
            if (!claimed.length) return null
        }
        const copy = await cloneSampleRoom(userId, tx)
        const values = { sampleRoomId: copy.roomId, sampleRoomVersion: copy.version, sampleCreatedAt: new Date() }
        await tx.insert(ob).values({ userId, ...values })
            .onConflictDoUpdate({ target: ob.userId, set: values })
        return copy
    })

    if (!result) {
        const [room] = await db
            .select({ id: tables.roomsTable.id, code: tables.roomsTable.code })
            .from(ob)
            .innerJoin(tables.roomsTable, and(eq(tables.roomsTable.id, ob.sampleRoomId), eq(tables.roomsTable.userId, userId)))
            .where(eq(ob.userId, userId))
        return { created: false, roomId: room?.id ?? null, code: room?.code ?? null }
    }

    trackServer(event, 'sample_room_created', { userId, roomId: result.roomId, props: { origin: mode } })
    trackServer(event, 'room_created', {
        userId,
        roomId: result.roomId,
        props: { has_password: false, require_approval: result.requireApproval, from_sample: true },
    })
    return { created: true, roomId: result.roomId, code: result.code }
})
