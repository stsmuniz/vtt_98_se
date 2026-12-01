import { eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/** Fecha uma sala de qualquer usuário sem apagá-la (o mestre pode reabrir). Corpo: `{ reason }`. */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    if (readContentKind(event) !== 'rooms') {
        throw createError({ statusCode: 400, statusMessage: 'Só salas podem ser fechadas.' })
    }
    const id = parseIdParam(event)
    const body = await readBody<{ reason?: unknown }>(event).catch(() => null)
    const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 500) : ''

    const room = await closeRoomAsAdmin(id)
    if (!room) throw createError({ statusCode: 404, statusMessage: 'Sala não encontrada.' })

    const [owner] = await useDrizzle().select({ name: schema.user.name, email: schema.user.email })
        .from(schema.user).where(eq(schema.user.id, room.userId))
    await logAdminAction(admin, 'room.close', {
        type: 'rooms',
        id,
        label: `${room.name} [${room.code}]${owner ? ` (de ${owner.name} <${owner.email}>)` : ''}`,
    }, { reason, code: room.code })
    return { ok: true }
})
