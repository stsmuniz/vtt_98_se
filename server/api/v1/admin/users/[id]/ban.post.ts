import { and, eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/**
 * Suspende a conta: `{ reason, days?: number | null, closeRooms?: boolean }`. A pessoa sai de todas
 * as sessões e o login passa a ser recusado (plugin admin do better-auth) até `banExpires` (ou para
 * sempre, sem `days`). `closeRooms` fecha as salas abertas dela (visitantes desconectados).
 */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const body = await readBody<{ reason?: unknown, days?: unknown, closeRooms?: unknown }>(event)
    const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 500) : ''
    if (!reason) throw createError({ statusCode: 400, statusMessage: 'Informe o motivo da suspensão.' })
    const days = body?.days == null || body.days === '' ? null : Number(body.days)
    if (days !== null && (!Number.isInteger(days) || days < 1 || days > 3650)) {
        throw createError({ statusCode: 400, statusMessage: 'Prazo inválido (de 1 a 3650 dias, ou vazio para indeterminado).' })
    }

    const target = await loadTargetUser(event, admin, {
        forbidSelf: 'Você não pode suspender a sua própria conta.',
        forbidAdmin: 'Não é possível suspender um administrador. Remova o papel de administrador antes.',
    })

    const banExpires = days ? new Date(Date.now() + days * 86_400_000) : null
    const db = useDrizzle()
    await db.update(schema.user).set({ banned: true, banReason: reason, banExpires }).where(eq(schema.user.id, target.id))
    const sessionsRevoked = await revokeAllSessions(target.id)

    let closedRooms: string[] = []
    if (body?.closeRooms === true) {
        const rooms = await db.select({ id: schema.roomsTable.id, code: schema.roomsTable.code })
            .from(schema.roomsTable)
            .where(and(eq(schema.roomsTable.userId, target.id), eq(schema.roomsTable.isOpen, true)))
        for (const room of rooms) await closeRoomAsAdmin(room.id)
        closedRooms = rooms.map(r => r.code)
    }

    await logAdminAction(admin, 'user.ban', { type: 'user', id: target.id, label: userLabel(target) }, {
        reason, days, banExpires, sessionsRevoked, closedRooms,
    })
    return { ok: true, banExpires }
})
