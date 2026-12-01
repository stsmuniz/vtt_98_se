import { createAccessControl } from 'better-auth/plugins/access'
import { defaultStatements } from 'better-auth/plugins/admin/access'

/**
 * Permissões do plugin `admin` do better-auth.
 *
 * Nenhum papel recebe permissão nas rotas /api/auth/admin/* do plugin: elas não gravam o log de
 * auditoria e incluem "impersonar", que decidimos não oferecer. O plugin fica só com o papel
 * (`user.role`) e o bloqueio de login de contas banidas; as ações de administração passam pelas
 * rotas próprias em server/api/v1/admin/** (requireAdmin + logAdminAction).
 */
export const adminAccessControl = createAccessControl(defaultStatements)

export const adminRoles = {
    admin: adminAccessControl.newRole({ user: [], session: [] }),
    user: adminAccessControl.newRole({ user: [], session: [] }),
}

export type UserRole = 'user' | 'admin'
