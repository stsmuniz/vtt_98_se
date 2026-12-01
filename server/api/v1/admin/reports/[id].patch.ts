import { eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/** Resolve, descarta ou reabre uma denúncia. Corpo: `{ status, note? }`. */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const id = parseIdParam(event)
    const body = await readBody<{ status?: unknown, note?: unknown }>(event)
    const status = body?.status
    if (status !== 'open' && status !== 'resolved' && status !== 'dismissed') {
        throw createError({ statusCode: 400, statusMessage: 'Situação inválida.' })
    }
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 1000) : ''
    const reopening = status === 'open'

    const [row] = await useDrizzle().update(schema.reportsTable).set({
        status,
        resolutionNote: reopening ? null : (note || null),
        resolvedBy: reopening ? null : admin.id,
        resolvedAt: reopening ? null : new Date(),
    }).where(eq(schema.reportsTable.id, id)).returning()
    if (!row) throw createError({ statusCode: 404, statusMessage: 'Denúncia não encontrada.' })

    await logAdminAction(admin, 'report.update', {
        type: 'report',
        id,
        label: `Denúncia #${id} (${row.targetType}${row.roomCode ? ` na sala ${row.roomCode}` : ''})`,
    }, { status, note })
    return { ok: true }
})
