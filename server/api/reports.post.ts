import { eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'
import { REPORT_MAX_MESSAGE, REPORT_MAX_NAME, REPORT_REASONS } from '../../lib/reports'

/**
 * Denúncia pública (sem conta: visitantes de sala também denunciam). Corpo:
 * `{ targetType: 'room' | 'image', roomCode, imageUrl?, reason, message?, reporterName? }`.
 * O dono denunciado é resolvido aqui pela sala (nunca vem do cliente). Limite por IP no Redis;
 * a proteção contra CSRF é a de server/middleware/origin.ts.
 */
export default defineEventHandler(async (event) => {
    const ip = clientIp(event)
    await enforceRateLimit(event, [
        { key: `report:${ip}:short`, max: 3, window: 60 },
        { key: `report:${ip}:day`, max: 20, window: 86_400 },
    ], 'Você enviou muitas denúncias em pouco tempo. Aguarde um pouco e tente de novo.')

    const body = await readBody<Record<string, unknown>>(event).catch(() => null)
    if (!body || typeof body !== 'object') throw createError({ statusCode: 400, statusMessage: 'Nenhum dado enviado.' })

    const targetType = body.targetType
    if (targetType !== 'room' && targetType !== 'image') {
        throw createError({ statusCode: 400, statusMessage: 'Tipo de denúncia inválido.' })
    }
    const reason = REPORT_REASONS.find(r => r.value === body.reason)?.value
    if (!reason) throw createError({ statusCode: 400, statusMessage: 'Escolha o motivo da denúncia.' })
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, REPORT_MAX_MESSAGE) : ''
    const reporterName = typeof body.reporterName === 'string' ? body.reporterName.trim().slice(0, REPORT_MAX_NAME) : ''

    const roomCode = typeof body.roomCode === 'string' ? body.roomCode.trim() : ''
    if (!roomCode || roomCode.length > 32) throw createError({ statusCode: 400, statusMessage: 'Sala não informada.' })
    const db = useDrizzle()
    const [room] = await db.select({ userId: schema.roomsTable.userId }).from(schema.roomsTable).where(eq(schema.roomsTable.code, roomCode))
    if (!room) throw createError({ statusCode: 404, statusMessage: 'Sala não encontrada.' })

    let imageUrl: string | null = null
    if (targetType === 'image') {
        // Só imagens que a própria aplicação serve (o admin vai abrir esta URL).
        if (!isAllowedImageUrl(body.imageUrl)) throw createError({ statusCode: 400, statusMessage: 'Imagem inválida.' })
        imageUrl = body.imageUrl as string
    }

    const session = await auth.api.getSession({ headers: event.headers }).catch(() => null)

    await db.insert(schema.reportsTable).values({
        targetType,
        roomCode,
        imageUrl,
        targetUserId: room.userId,
        reason,
        message: message || null,
        reporterUserId: session?.user?.id ?? null,
        reporterName: session?.user?.name ?? (reporterName || null),
    })

    return { ok: true }
})
