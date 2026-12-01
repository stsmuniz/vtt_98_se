import { eq } from 'drizzle-orm'
import * as schema from '#server/db/schema'

/**
 * Exclui um item de qualquer usuário (moderação). Corpo: `{ reason, notify?: boolean }`.
 * - imagens: apagadas do Blob só se nenhuma outra linha as usa;
 * - sala: visitantes recebem `room:closed` e o estado no Redis é limpo;
 * - cenário: as cenas dele vão junto (ON DELETE CASCADE).
 * `notify` manda ao dono um e-mail com o motivo.
 */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const kind = readContentKind(event)
    const id = parseIdParam(event)
    const body = await readBody<{ reason?: unknown, notify?: unknown }>(event)
    const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 500) : ''
    if (!reason) throw createError({ statusCode: 400, statusMessage: 'Informe o motivo da exclusão.' })

    const table = CONTENT_TABLES[kind] as any
    const db = useDrizzle()
    const [row] = await db.select().from(table).where(eq(table.id, id)) as Record<string, any>[]
    if (!row) throw createError({ statusCode: 404, statusMessage: 'Item não encontrado.' })

    // Cenário: as cenas que o usam também somem — as imagens delas entram na limpeza.
    const urls = rowImageUrls(kind, row)
    let cascadedScenes: number[] = []
    if (kind === 'scenarios') {
        const scenes = await db.select({ id: schema.scenesTable.id, tokens: schema.scenesTable.tokens })
            .from(schema.scenesTable).where(eq(schema.scenesTable.scenarioId, id))
        cascadedScenes = scenes.map(s => s.id)
        scenes.forEach(s => urls.push(...rowImageUrls('scenes', s)))
    }

    await db.delete(table).where(eq(table.id, id))

    if (kind === 'rooms') {
        await broadcastRoomClosed(row.code)
        await purgeRoomState(row.code)
    }
    const blobsDeleted = await deleteUnreferencedBlobs(urls)

    const [owner] = await db.select({ name: schema.user.name, email: schema.user.email })
        .from(schema.user).where(eq(schema.user.id, row.userId))

    let notified = false
    if (body?.notify === true && owner) {
        try {
            const what = `${CONTENT_SINGULAR[kind]} "${row.name}"`
            await sendMail({
                to: { email: owner.email, name: owner.name },
                subject: 'Um item da sua conta foi removido - VTT 98 SE',
                ...adminMail({
                    name: owner.name,
                    body: `Um administrador do VTT 98 SE removeu o seguinte item da sua conta: ${what}.\n\nMotivo: ${reason}\n\nSe você acha que isso foi um engano, responda a este e-mail.`,
                }),
            })
            notified = true
        } catch (error) {
            console.error('[moderação] falha ao avisar o dono por e-mail', error)
        }
    }

    await logAdminAction(admin, 'content.delete', {
        type: kind,
        id,
        label: `${row.name}${owner ? ` (de ${owner.name} <${owner.email}>)` : ''}`,
    }, { reason, ownerId: row.userId, notified, blobsDeleted, cascadedScenes, ...(kind === 'rooms' ? { code: row.code } : {}) })

    return { ok: true, notified, blobsDeleted }
})
