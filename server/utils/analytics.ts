import type { H3Event } from 'h3'
import { waitUntil } from '@vercel/functions'
import * as schema from '../db/schema'
import { SERVER_EVENT_PROPS, isServerEventType, sanitizeEventProps, type ServerEventType } from '../../lib/analyticsEvents'
import { useDrizzle } from './drizzle'

// Eventos de medição gravados pelo próprio servidor (catálogo em lib/analyticsEvents.ts).
// Bloqueadores de anúncio não os alcançam, e o cliente não consegue forjá-los.

export interface TrackServerData {
    userId?: string | null
    anonId?: string | null
    roomId?: number | null
    props?: Record<string, unknown>
}

/**
 * Grava um evento sem atrasar a resposta e sem nunca lançar erro: a medição não pode derrubar
 * a rota que a chama. Na Vercel, o `waitUntil` do `@vercel/functions` mantém a função viva até
 * o insert terminar (o `event.waitUntil` do Nitro, no preset Node, só guarda a promise numa
 * lista); fora dela, a promise só segue em segundo plano.
 */
export function trackServer(event: H3Event | null, type: ServerEventType, data: TrackServerData = {}): void {
    try {
        if (!isServerEventType(type)) {
            console.error(`trackServer: tipo de evento desconhecido (${String(type)}).`)
            return
        }
        const promise = useDrizzle()
            .insert(schema.analyticsEventsTable)
            .values({
                type,
                userId: data.userId ?? null,
                anonId: data.anonId ?? null,
                roomId: data.roomId ?? null,
                props: sanitizeEventProps(SERVER_EVENT_PROPS[type], data.props),
            })
            .then(() => undefined)
            .catch((error: unknown) => {
                console.error(`Erro ao gravar o evento de medição "${type}":`, error)
            })
        event?.waitUntil?.(promise)
        waitUntil(promise)
    } catch (error) {
        console.error(`Erro ao registrar o evento de medição "${type}":`, error)
    }
}
