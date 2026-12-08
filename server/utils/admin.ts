import type { H3Event } from 'h3'
import { eq } from 'drizzle-orm'
import * as schema from '../db/schema'

/**
 * Ferramentas de administração (server/api/v1/admin/**).
 *
 * O papel vem da coluna `user.role` (plugin `admin` do better-auth). Todo handler de admin chama
 * `requireAdmin` — a guarda global de /api/v1 só garante que há sessão — e toda ação que altera
 * algo grava `logAdminAction` (log de auditoria, app "Log de auditoria").
 */

export type AdminUser = { id: string, name: string, email: string, role?: string | null }

export const isAdminRole = (role: unknown) => role === 'admin'

/** Sessão de administrador obrigatória: 401 sem sessão, 403 sem o papel. */
export async function requireAdmin(event: H3Event): Promise<AdminUser> {
    const user = await requireUser(event) as AdminUser
    if (!isAdminRole(user.role)) {
        throw createError({ statusCode: 403, statusMessage: 'Acesso restrito a administradores.' })
    }
    return user
}

export type AdminAction =
    | 'user.role'
    | 'user.ban'
    | 'user.unban'
    | 'user.revoke-sessions'
    | 'user.verify-email'
    | 'user.resend-verification'
    | 'user.reset-password'
    | 'user.delete'
    | 'content.delete'
    | 'room.close'
    | 'report.update'
    | 'mail.send'
    | 'announcement.create'
    | 'announcement.update'
    | 'announcement.delete'
    | 'flags.update'

export async function logAdminAction(
    admin: AdminUser,
    action: AdminAction,
    target: { type?: string, id?: string | number, label?: string } = {},
    details?: Record<string, unknown>,
) {
    try {
        await useDrizzle().insert(schema.adminAuditLogTable).values({
            adminId: admin.id,
            adminName: `${admin.name} <${admin.email}>`,
            action,
            targetType: target.type ?? null,
            targetId: target.id == null ? null : String(target.id),
            targetLabel: target.label ?? null,
            details: details ?? null,
        })
    } catch (error) {
        // A ação já aconteceu; um log que falhou não deve virar erro para o admin, mas fica no log do servidor.
        console.error('[admin] falha ao gravar o log de auditoria', { action, target, error })
    }
}

/** Paginação simples `?page=&pageSize=` (1-based), com teto. */
export function readPagination(event: H3Event, defaultSize = 50, maxSize = 200) {
    const query = getQuery(event)
    const page = Math.max(1, Math.floor(Number(query.page) || 1))
    const pageSize = Math.min(maxSize, Math.max(1, Math.floor(Number(query.pageSize) || defaultSize)))
    return { page, pageSize, offset: (page - 1) * pageSize }
}

/** Texto de busca `?q=` (aparado e limitado), ou null. */
export function readSearch(event: H3Event): string | null {
    const q = getQuery(event).q
    if (typeof q !== 'string') return null
    const trimmed = q.trim().slice(0, 100)
    return trimmed || null
}

/** Escapa `%`/`_` para usar o texto num ILIKE. */
export const likePattern = (text: string) => `%${text.replace(/[\%_]/g, c => `\${c}`)}%`

/**
 * Fecha uma sala por moderação (mesmo efeito de o mestre desmarcar "Sala aberta"): os jogadores
 * conectados são desconectados, o histórico de dados recomeça e ninguém além do mestre entra.
 */
export async function closeRoomAsAdmin(roomId: number) {
    const [room] = await useDrizzle()
        .update(schema.roomsTable)
        .set({ isOpen: false })
        .where(eq(schema.roomsTable.id, roomId))
        .returning()
    if (!room) return null
    try {
        // Sem o snapshot: o do banco é o último SALVO e faria todos voltarem a ele (ver rooms/[id]/index.patch.ts).
        const { snapshot: _snapshot, ...withoutSnapshot } = publicRoomResource(room) as Record<string, unknown>
        await broadcastRoomUpdate(room.code, withoutSnapshot)
        await broadcastRoomShut(room.code)
        await resetDiceLog(room.code)
    } catch (error) {
        console.error(`[admin] falha ao avisar a sala ${room.code} do fechamento`, error)
    }
    return room
}
