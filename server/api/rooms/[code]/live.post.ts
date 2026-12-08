import { eq } from 'drizzle-orm'
import { roomsTable } from '#server/db/schema.ts'
import { createError, getRouterParam, readBody } from 'h3'

// Medição (`table_activity`): no máximo um evento por sala por minuto nesta instância. O `kind`
// diz se o que mudou desde o último POST visto aqui foram os desenhos ou os tokens. Só memória
// local: nenhum comando Redis a mais (outra instância pode gravar o seu, o que não atrapalha a
// pergunta "a mesa teve atividade?").
const ACTIVITY_INTERVAL_MS = 60_000
const lastActivity = new Map<string, { at: number, drawings: string }>()

function trackTableActivity(event: Parameters<typeof trackServer>[0], room: { id: number, code: string, userId: string }, snapshot: object) {
    const drawings = JSON.stringify((snapshot as { drawings?: unknown }).drawings ?? [])
    const previous = lastActivity.get(room.code)
    const now = Date.now()
    if (previous && now - previous.at < ACTIVITY_INTERVAL_MS) {
        previous.drawings = drawings
        return
    }
    if (lastActivity.size > 1000) {
        for (const [code, item] of lastActivity) if (now - item.at > ACTIVITY_INTERVAL_MS) lastActivity.delete(code)
    }
    lastActivity.set(room.code, { at: now, drawings })
    trackServer(event, 'table_activity', {
        userId: room.userId,
        roomId: room.id,
        props: { kind: previous && previous.drawings !== drawings ? 'drawing' : 'token' },
    })
}

// Recebe a transmissão ao vivo de edições de token do dono da sala (arrastar, redimensionar,
// duplicar, remover, atributos) e replica para quem está com a stream de eventos aberta (ver
// events.get.ts) — sem tocar no banco. Substitui a mensagem `snapshot:live` que antes ia por
// WebSocket; só o dono manda algo ao vivo, então um POST comum resolve.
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
        throw createError({ statusCode: 403, statusMessage: 'Apenas o dono da sala pode transmitir alterações.' })
    }

    const body = await readBody<{ snapshot?: unknown }>(event)
    if (!body?.snapshot) {
        throw createError({ statusCode: 400, statusMessage: 'Nenhum snapshot enviado.' })
    }
    const tokens = (body.snapshot as { tokens?: unknown }).tokens
    if (typeof body.snapshot !== 'object' || !Array.isArray(tokens)) {
        throw createError({ statusCode: 400, statusMessage: 'Estado da sala inválido.' })
    }
    // Imagens dos tokens: só as aceitas (ver server/utils/imageUrls.ts); as que já estão gravadas
    // na sala continuam valendo. O rascunho vai direto para o navegador de todos os visitantes.
    await assertAllowedTokenImages(tokens, session.user.id, room.snapshot?.tokens ?? [])

    // Desenhos: validados e normalizados (limites de quantidade/tamanho) antes de irem a todos.
    const snapshot = withParsedDrawings(body.snapshot as object)

    await Promise.all([
        setRoomLiveSnapshot(code, snapshot),
        broadcastSnapshotLive(code, snapshot),
    ])

    trackTableActivity(event, room, snapshot)

    return { ok: true }
})
