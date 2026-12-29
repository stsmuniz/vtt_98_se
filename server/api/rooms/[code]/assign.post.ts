import { eq } from 'drizzle-orm'
import { roomsTable } from '#server/db/schema.ts'
import { createError, getRouterParam, readBody } from 'h3'

// O mestre atribui um token da sala a um jogador (ou tira a atribuição com `tokenId: null`).
// Cada jogador tem no máximo um token, e um token só pode ser de um jogador. Quem tem token pode
// movê-lo e mudar os valores (atual/máximo) dos atributos dele — ver token.post.ts.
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

    const session = await auth.api.getSession({ headers: event.headers }).catch(() => null)
    if (!session?.user || session.user.id !== room.userId) {
        throw createError({ statusCode: 403, statusMessage: 'Apenas o dono da sala pode atribuir tokens.' })
    }

    await enforceRateLimit(event, [{ key: `assign:${code}`, max: 60, window: 60 }])

    const body = await readBody<{ participantId?: unknown, tokenId?: unknown }>(event).catch(() => null)
    const participantId = body?.participantId
    if (typeof participantId !== 'string' || !participantId || participantId === 'anonimo'
        || participantId === participantIdForUser(code, session.user.id)) {
        throw createError({ statusCode: 400, statusMessage: 'Participante inválido.' })
    }

    const removing = body?.tokenId === null
    const tokenId = body?.tokenId
    if (!removing && (typeof tokenId !== 'number' || !Number.isSafeInteger(tokenId))) {
        throw createError({ statusCode: 400, statusMessage: 'Token inválido.' })
    }

    const unavailable = () => createError({
        statusCode: 503,
        statusMessage: 'O serviço de tempo real está indisponível no momento. Tente novamente em instantes.',
    })

    try {
        if (removing) {
            await unassignParticipantToken(code, participantId)
        } else {
            // Só quem está na sala como jogador recebe token (nada de ids arbitrários).
            const presence = await listPresence(code)
            const target = presence.find(p => p.id === participantId)
            if (!target || target.role !== 'player') {
                throw createError({ statusCode: 404, statusMessage: 'Esse participante não está conectado à sala.' })
            }

            // O token tem de existir na sala agora (o rascunho ao vivo vale mais que o salvo) e não
            // pode ser um documento.
            const snapshot = (await getRoomLiveSnapshot(code) ?? room.snapshot) as { tokens?: { id: number, kind?: string }[] } | null
            const token = snapshot?.tokens?.find(t => t.id === tokenId)
            if (!token || token.kind === 'document') {
                throw createError({ statusCode: 404, statusMessage: 'Esse token não está na sala.' })
            }

            const current = await getTokenAssignments(code)
            const holderId = Object.keys(current).find(id => current[id] === tokenId && id !== participantId)
            if (holderId) {
                const holder = presence.find(p => p.id === holderId)
                throw createError({
                    statusCode: 409,
                    statusMessage: `Esse token já está atribuído a ${holder ? `"${holder.name}"` : 'outro participante'}. Remova a atribuição antes.`,
                })
            }

            await assignTokenToParticipant(code, participantId, tokenId as number)
        }
    } catch (error) {
        if ((error as { statusCode?: number })?.statusCode) throw error
        console.error(`Erro ao atribuir token na sala ${code} no Redis:`, error)
        throw unavailable()
    }

    const assignments = await getTokenAssignments(code)
    await broadcastAssignments(code, assignments)
    return { ok: true, assignments }
})
