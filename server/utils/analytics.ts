import type { H3Event } from 'h3'
import { waitUntil } from '@vercel/functions'
import * as schema from '../db/schema'
import { SERVER_EVENT_PROPS, isServerEventType, sanitizeEventProps, type ServerEventType } from '../../lib/analyticsEvents'
import { useDrizzle } from './drizzle'
import { isFlagOn } from './featureFlags'

// Eventos de medição gravados pelo próprio servidor (catálogo em lib/analyticsEvents.ts).
// Bloqueadores de anúncio não os alcançam, e o cliente não consegue forjá-los.

/**
 * Mantém a função viva até `promise` terminar, sem atrasar a resposta. Na Vercel quem garante isso
 * é o `waitUntil` do `@vercel/functions` (o `event.waitUntil` do Nitro, no preset Node, só guarda
 * a promise numa lista); fora dela, a promise só segue em segundo plano. A promise deve tratar os
 * próprios erros.
 */
export function keepAliveUntil(event: H3Event | null, promise: Promise<unknown>): void {
    event?.waitUntil?.(promise)
    waitUntil(promise)
}

export interface TrackServerData {
    userId?: string | null
    anonId?: string | null
    roomId?: number | null
    props?: Record<string, unknown>
}

/**
 * Grava um evento sem atrasar a resposta (`keepAliveUntil`) e sem nunca lançar erro: a medição
 * não pode derrubar a rota que a chama.
 */
export function trackServer(event: H3Event | null, type: ServerEventType, data: TrackServerData = {}): void {
    try {
        if (!isServerEventType(type)) {
            console.error(`trackServer: tipo de evento desconhecido (${String(type)}).`)
            return
        }
        // Chave geral `analytics` (T4.4): desligada, nada é gravado.
        const promise = isFlagOn('analytics')
            .then(async (on) => {
                if (!on) return
                await useDrizzle()
                    .insert(schema.analyticsEventsTable)
                    .values({
                        type,
                        userId: data.userId ?? null,
                        anonId: data.anonId ?? null,
                        roomId: data.roomId ?? null,
                        props: sanitizeEventProps(SERVER_EVENT_PROPS[type], data.props),
                    })
            })
            .catch((error: unknown) => {
                console.error(`Erro ao gravar o evento de medição "${type}":`, error)
            })
        keepAliveUntil(event, promise)
    } catch (error) {
        console.error(`Erro ao registrar o evento de medição "${type}":`, error)
    }
}
