import type { H3Event } from 'h3'
import { eq } from 'drizzle-orm'
import * as schema from '../db/schema'

/**
 * Alvo de uma ação de admin sobre um usuário (rotas /api/v1/admin/users/[id]/*).
 * `forbidSelf`/`forbidAdmin` barram ações que não fazem sentido no próprio admin ou em outro admin
 * (suspender, excluir): para isso, rebaixe a conta antes — e ninguém muda o próprio papel, então
 * sempre sobra ao menos um administrador.
 */
export async function loadTargetUser(
    event: H3Event,
    admin: AdminUser,
    opts: { forbidSelf?: string, forbidAdmin?: string } = {},
) {
    const id = getRouterParam(event, 'id') ?? ''
    const [target] = await useDrizzle().select().from(schema.user).where(eq(schema.user.id, id))
    if (!target) throw createError({ statusCode: 404, statusMessage: 'Usuário não encontrado.' })
    if (opts.forbidSelf && target.id === admin.id) {
        throw createError({ statusCode: 400, statusMessage: opts.forbidSelf })
    }
    if (opts.forbidAdmin && isAdminRole(target.role)) {
        throw createError({ statusCode: 400, statusMessage: opts.forbidAdmin })
    }
    return target
}

export const userLabel = (u: { name: string, email: string }) => `${u.name} <${u.email}>`

/** Encerra todas as sessões do usuário (ele precisa entrar de novo). Devolve quantas eram. */
export async function revokeAllSessions(userId: string): Promise<number> {
    const rows = await useDrizzle()
        .delete(schema.session)
        .where(eq(schema.session.userId, userId))
        .returning({ id: schema.session.id })
    return rows.length
}
