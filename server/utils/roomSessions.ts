import type { H3Event } from 'h3'
import { and, desc, eq, gt, sql } from 'drizzle-orm'
import * as schema from '../db/schema'
import { trackServer } from './analytics'
import { useDrizzle } from './drizzle'

// Sessões de jogo (FT2/T1.5). Uma sessão existe enquanto o mestre (dono) está conectado à sala; é
// QUALIFICADA quando soma `quorum` minutos (30) com 2 ou mais pessoas conectadas, mestre incluído.
// Alimentada pelo heartbeat das streams do dono em events.get.ts (≈ 1 tick por minuto), com a
// contagem da lista de presença que o heartbeat já busca: zero comandos Redis a mais.
// Uma sessão sem tick por 15 minutos deixa de ser a aberta (não há job de fechamento).

/** Namespace do `pg_advisory_xact_lock(ns, room_id)`, para não colidir com outras travas. */
const LOCK_NAMESPACE = 7_401
const OPEN_WINDOW = sql`now() - interval '15 minutes'`

/** Minutos com 2+ pessoas para qualificar; `SESSION_QUALIFY_MINUTES` sobrepõe (ex.: 2 em testes). */
function quorumMinutes(): number {
    const value = Number(process.env.SESSION_QUALIFY_MINUTES)
    return Number.isInteger(value) && value > 0 ? value : 30
}

async function findOpenSession(roomId: number): Promise<number | null> {
    const [open] = await useDrizzle()
        .select({ id: schema.roomSessionsTable.id })
        .from(schema.roomSessionsTable)
        .where(and(eq(schema.roomSessionsTable.roomId, roomId), gt(schema.roomSessionsTable.lastTickAt, OPEN_WINDOW)))
        .orderBy(desc(schema.roomSessionsTable.lastTickAt))
        .limit(1)
    return open?.id ?? null
}

/** Sessão aberta da sala, criando uma se preciso (com trava por sala: duas abas não criam duas). */
async function openSession(room: { id: number, userId: string }): Promise<number> {
    const existing = await findOpenSession(room.id)
    if (existing) return existing
    return useDrizzle().transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(${LOCK_NAMESPACE}, ${room.id})`)
        const [open] = await tx
            .select({ id: schema.roomSessionsTable.id })
            .from(schema.roomSessionsTable)
            .where(and(eq(schema.roomSessionsTable.roomId, room.id), gt(schema.roomSessionsTable.lastTickAt, OPEN_WINDOW)))
            .orderBy(desc(schema.roomSessionsTable.lastTickAt))
            .limit(1)
        if (open) return open.id
        // Um minuto no passado: o primeiro tick já conta.
        const [created] = await tx
            .insert(schema.roomSessionsTable)
            .values({ roomId: room.id, ownerId: room.userId, lastTickAt: sql`now() - interval '1 minute'` })
            .returning({ id: schema.roomSessionsTable.id })
        return created!.id
    })
}

/**
 * Um tick da sessão: `participants` é quantas pessoas estão conectadas agora (mestre incluído).
 * O UPDATE só vale se o último tick tem mais de 55 s, então ticks de duas abas do mestre (ou
 * duas instâncias) no mesmo minuto não contam em dobro: o que perde a corrida não altera nada.
 * Nunca lança: a medição não pode derrubar a stream.
 */
export async function tickRoomSession(event: H3Event | null, room: { id: number, userId: string }, participants: number): Promise<void> {
    try {
        const sessionId = await openSession(room)
        const n = Math.max(1, Math.trunc(participants))
        const quorum = quorumMinutes()
        const rows = await useDrizzle().execute(sql`
            update room_sessions set
                last_tick_at = now(),
                max_participants = greatest(max_participants, ${n}),
                minutes_with_2plus = minutes_with_2plus + (case when ${n} >= 2 then 1 else 0 end),
                qualified_at = case
                    when qualified_at is null and minutes_with_2plus + (case when ${n} >= 2 then 1 else 0 end) >= ${quorum}
                    then now() else qualified_at end
            where id = ${sessionId} and last_tick_at < now() - interval '55 seconds'
            returning (qualified_at = now()) as just_qualified, max_participants
        `) as unknown as { just_qualified: boolean | null, max_participants: number }[]
        const row = rows[0]
        if (row?.just_qualified) {
            trackServer(event, 'session_qualified', {
                roomId: room.id,
                userId: room.userId,
                props: { participants: row.max_participants },
            })
        }
    } catch (error) {
        console.error(`Erro ao registrar o tick da sessão da sala ${room.id}:`, error)
    }
}
