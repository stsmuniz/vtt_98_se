import { eq } from 'drizzle-orm'
import { roomsTable } from '#server/db/schema.ts'
import { createError, getRouterParam, readBody } from 'h3'

// O jogador mexe no token que o mestre atribuiu a ele: posição e valores (atual/máximo) dos
// atributos. NADA além disso — visibilidade, cor, nome, tamanho etc. continuam só do mestre.
//
// O servidor não guarda o estado da mesa: o navegador do mestre é quem o mantém e o transmite
// (live.post.ts). Por isso aqui só se confere quem pode e o que pode, e a alteração já validada
// vai só ao mestre (`token:patch`), que a aplica e a transmite a todos como qualquer outra
// edição. Sem o mestre conectado não há quem aplique, então a requisição é recusada (409).

/** Quantidade de atributos que um token pode ter na prática (só um teto de sanidade). */
const MAX_ATTRIBUTES = 50
const MAX_VALUE_LENGTH = 20

function cleanValue(value: unknown): string | undefined {
    if (typeof value === 'number' && Number.isFinite(value)) return String(value).slice(0, MAX_VALUE_LENGTH)
    if (typeof value !== 'string') return undefined
    return value.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, MAX_VALUE_LENGTH)
}

export default defineEventHandler(async (event) => {
    const code = getRouterParam(event, 'code')
    if (!code) {
        throw createError({ statusCode: 400, statusMessage: 'Código da sala não informado.' })
    }

    const room = await useDrizzle().query.roomsTable.findFirst({
        where: eq(roomsTable.code, code),
    })
    if (!room) {
        throw createError({ statusCode: 404, statusMessage: 'Sala não encontrada.' })
    }

    const participant = await resolveRoomParticipant(event, room)
    if (participant.role === 'gm') {
        throw createError({ statusCode: 403, statusMessage: 'O mestre edita os tokens diretamente na mesa.' })
    }
    if (participant.id === 'anonimo') {
        throw createError({
            statusCode: 503,
            statusMessage: 'O serviço de tempo real está indisponível no momento. Tente novamente em instantes.',
        })
    }

    await enforceRateLimit(event, [{ key: `token-edit:${code}:${participant.id}`, max: 30, window: 10 }])

    const tokenId = await getAssignedTokenId(code, participant.id)
    if (tokenId === null) {
        throw createError({ statusCode: 403, statusMessage: 'O mestre não atribuiu nenhum token a você.' })
    }

    const body = await readBody<{ x?: unknown, y?: unknown, attributes?: unknown }>(event).catch(() => null)
    if (!body || typeof body !== 'object') {
        throw createError({ statusCode: 400, statusMessage: 'Alteração inválida.' })
    }

    const patch: { x?: number, y?: number, attributes?: { index: number, currentValue?: string, maxValue?: string }[] } = {}

    // Posição: dentro do mapa (canto superior esquerdo do token).
    const maxX = Math.max(0, Number(room.snapshot?.width) || 20_000)
    const maxY = Math.max(0, Number(room.snapshot?.height) || 20_000)
    if (body.x !== undefined || body.y !== undefined) {
        if (typeof body.x !== 'number' || typeof body.y !== 'number' || !Number.isFinite(body.x) || !Number.isFinite(body.y)) {
            throw createError({ statusCode: 400, statusMessage: 'Posição inválida.' })
        }
        patch.x = Math.min(maxX, Math.max(0, body.x))
        patch.y = Math.min(maxY, Math.max(0, body.y))
    }

    // Atributos: só `currentValue` e `maxValue`, por posição na lista.
    if (body.attributes !== undefined) {
        if (!Array.isArray(body.attributes) || body.attributes.length > MAX_ATTRIBUTES) {
            throw createError({ statusCode: 400, statusMessage: 'Atributos inválidos.' })
        }
        const attributes: NonNullable<typeof patch.attributes> = []
        for (const item of body.attributes as { index?: unknown, currentValue?: unknown, maxValue?: unknown }[]) {
            const index = item?.index
            if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= MAX_ATTRIBUTES) {
                throw createError({ statusCode: 400, statusMessage: 'Atributos inválidos.' })
            }
            const entry: (typeof attributes)[number] = { index }
            const currentValue = cleanValue(item.currentValue)
            const maxValue = cleanValue(item.maxValue)
            if (currentValue !== undefined) entry.currentValue = currentValue
            if (maxValue !== undefined) entry.maxValue = maxValue
            if (entry.currentValue !== undefined || entry.maxValue !== undefined) attributes.push(entry)
        }
        if (attributes.length) patch.attributes = attributes
    }

    if (patch.x === undefined && !patch.attributes) {
        throw createError({ statusCode: 400, statusMessage: 'Nada para alterar.' })
    }

    // Sem o mestre conectado ninguém aplica a alteração.
    const presence = await listPresence(code)
    if (!presence.some(p => p.role === 'gm')) {
        throw createError({ statusCode: 409, statusMessage: 'O mestre não está conectado à sala no momento.' })
    }

    await broadcastPlayerTokenPatch(code, { participantId: participant.id, tokenId, ...patch })
    return { ok: true }
})
