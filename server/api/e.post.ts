import { inArray } from 'drizzle-orm'
import { isFlagOn } from '#server/utils/featureFlags'
import * as schema from '#server/db/schema'
import {
    CLIENT_EVENT_PROPS,
    MAX_EVENT_BATCH_BYTES,
    MAX_EVENT_VALUE_LENGTH,
    MAX_EVENTS_PER_BATCH,
    isClientEventType,
    sanitizeEventProps,
} from '../../lib/analyticsEvents'

/**
 * Lote de eventos de medição vindos do navegador (`app/utils/track.ts`, via `sendBeacon`).
 * Corpo: `{ anon?: string, events: [{ type, room?, props? }] }`.
 *
 * - Tipos fora de CLIENT_EVENT_TYPES e chaves fora da lista de cada tipo são descartados.
 * - O usuário vem da sessão (opcional); o cliente nunca manda `userId`. O `room` (código) é
 *   resolvido para o id aqui.
 * - Sempre 204: um lote ruim ou uma falha de gravação só vão para o log. Os únicos erros
 *   visíveis são o corpo grande demais (413) e o limite por IP (429).
 * - A proteção contra CSRF é a de server/middleware/origin.ts (o `sendBeacon` manda o `Origin`
 *   do próprio site).
 */
export default defineEventHandler(async (event) => {
    setResponseHeader(event, 'Cache-Control', 'no-store')

    const declaredLength = Number(getRequestHeader(event, 'content-length'))
    if (declaredLength > MAX_EVENT_BATCH_BYTES) {
        throw createError({ statusCode: 413, statusMessage: 'Lote de eventos grande demais.' })
    }

    // Chave geral `analytics` (T4.4): desligada, o lote é ignorado sem tocar no Redis nem no banco.
    if (!(await isFlagOn('analytics'))) return sendNoContent(event)

    await enforceRateLimit(event, [{ key: `e:ip:${clientIp(event)}`, max: 60, window: 60 }])

    const raw = await readRawBody(event, 'utf8').catch(() => undefined)
    if (!raw) return sendNoContent(event)
    if (new TextEncoder().encode(raw).length > MAX_EVENT_BATCH_BYTES) {
        throw createError({ statusCode: 413, statusMessage: 'Lote de eventos grande demais.' })
    }

    let body: unknown
    try {
        body = JSON.parse(raw)
    } catch {
        return sendNoContent(event)
    }
    if (!body || typeof body !== 'object') return sendNoContent(event)
    const { anon, events } = body as { anon?: unknown, events?: unknown }
    if (!Array.isArray(events) || !events.length) return sendNoContent(event)

    const accepted = events
        .slice(0, MAX_EVENTS_PER_BATCH)
        .filter((item): item is { type: keyof typeof CLIENT_EVENT_PROPS, room?: unknown, props?: unknown } =>
            !!item && typeof item === 'object' && isClientEventType((item as { type?: unknown }).type))
    if (!accepted.length) return sendNoContent(event)

    try {
        const anonId = typeof anon === 'string' && anon && anon.length <= MAX_EVENT_VALUE_LENGTH ? anon : null
        const session = await auth.api.getSession({ headers: event.headers }).catch(() => null)
        const userId = session?.user?.id ?? null

        const db = useDrizzle()
        const codes = [...new Set(accepted
            .map(item => item.room)
            .filter((code): code is string => typeof code === 'string' && !!code && code.length <= 32))]
        const roomIds = new Map<string, number>()
        if (codes.length) {
            const rooms = await db
                .select({ id: schema.roomsTable.id, code: schema.roomsTable.code })
                .from(schema.roomsTable)
                .where(inArray(schema.roomsTable.code, codes))
            for (const room of rooms) roomIds.set(room.code, room.id)
        }

        await db.insert(schema.analyticsEventsTable).values(accepted.map(item => ({
            type: item.type,
            userId,
            anonId,
            roomId: typeof item.room === 'string' ? roomIds.get(item.room) ?? null : null,
            props: sanitizeEventProps(CLIENT_EVENT_PROPS[item.type], item.props),
        })))
    } catch (error) {
        console.error('Erro ao gravar o lote de eventos de medição:', error)
    }

    return sendNoContent(event)
})
