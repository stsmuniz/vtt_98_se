/**
 * Ações sobre uma conta, compartilhadas pela lista (AdminUsersApp) e pelas propriedades do
 * usuário (AdminUserApp). Cada uma confirma/pergunta o necessário, chama a rota de
 * /api/v1/admin/users/[id]/* e avisa as janelas abertas (`bump`). Devolve `true` se aconteceu.
 */
import { useAdmin } from '~~/composables/useAdmin'
import { useDesktop } from '~~/composables/useDesktop'
import { useDialog } from '~~/composables/useDialog'

export interface AdminUserRef {
  id: string
  name: string
  email: string
  role?: string | null
  banned?: boolean | null
  emailVerified?: boolean
}

export function useAdminUserActions(ownerId?: string) {
  const admin = useAdmin()
  const dialog = useDialog()
  const desktop = useDesktop()

  const post = (u: AdminUserRef, action: string, body?: Record<string, unknown>) =>
    $fetch(`/api/v1/admin/users/${encodeURIComponent(u.id)}/${action}`, { method: 'POST', body: body ?? {} })

  async function run(fn: () => Promise<unknown>, fallback: string, done?: string) {
    const result = await admin.call(fn, fallback)
    if (result === null) return false
    admin.bump()
    if (done) await dialog.alert(done, { title: 'Administração', icon: 'info' })
    return true
  }

  function openProperties(u: AdminUserRef) {
    desktop.openApp('admin-user', { userId: u.id }, { title: `Propriedades de ${u.name}` })
  }

  function viewContent(u: AdminUserRef) {
    desktop.openApp('admin-content', { userId: u.id, userName: u.name })
  }

  function sendMail(u: AdminUserRef) {
    desktop.openApp('admin-mail', { recipients: [{ id: u.id, name: u.name, email: u.email }] })
  }

  async function setRole(u: AdminUserRef, role: 'admin' | 'user') {
    const text = role === 'admin'
      ? `Tornar ${u.name} (${u.email}) ADMINISTRADOR?\n\nA conta passa a ver e excluir o conteúdo de todos os usuários e a usar estas ferramentas.`
      : `Remover o papel de administrador de ${u.name} (${u.email})?`
    if (!await dialog.confirm(text, { title: 'Papel do usuário', icon: 'warning' })) return false
    return run(() => post(u, 'role', { role }), 'Não foi possível mudar o papel.')
  }

  async function ban(u: AdminUserRef) {
    const values = await admin.prompt<{ reason: string; days: number | null; closeRooms: boolean }>({
      title: `Suspender ${u.name}`,
      icon: 'warning',
      message: `Suspender a conta ${u.email}? A pessoa sai de todas as sessões e não consegue entrar enquanto durar a suspensão.`,
      fields: [
        { key: 'reason', type: 'textarea', label: 'Motivo (fica no log de auditoria):', required: true, maxlength: 500 },
        { key: 'days', type: 'number', label: 'Duração em dias:', min: 1, max: 3650, hint: 'Vazio = por tempo indeterminado.', value: '' },
        { key: 'closeRooms', type: 'checkbox', label: 'Fechar também as salas abertas desta conta', value: true },
      ],
      okLabel: 'Suspender',
      ownerId,
    })
    if (!values) return false
    return run(() => post(u, 'ban', values), 'Não foi possível suspender a conta.')
  }

  async function unban(u: AdminUserRef) {
    if (!await dialog.confirm(`Reativar a conta ${u.email}?`, { title: 'Reativar conta', icon: 'question' })) return false
    return run(() => post(u, 'unban'), 'Não foi possível reativar a conta.')
  }

  async function revokeSessions(u: AdminUserRef) {
    if (!await dialog.confirm(`Encerrar todas as sessões de ${u.name}? A pessoa precisará entrar de novo em todos os navegadores.`, { title: 'Encerrar sessões', icon: 'question' })) return false
    return run(() => post(u, 'revoke-sessions'), 'Não foi possível encerrar as sessões.', 'Sessões encerradas.')
  }

  async function verifyEmail(u: AdminUserRef) {
    if (!await dialog.confirm(`Marcar o e-mail ${u.email} como confirmado sem que a pessoa clique no link?`, { title: 'Confirmar e-mail', icon: 'question' })) return false
    return run(() => post(u, 'verify-email'), 'Não foi possível confirmar o e-mail.')
  }

  async function resendVerification(u: AdminUserRef) {
    return run(() => post(u, 'resend-verification'), 'Não foi possível reenviar o e-mail de confirmação.', `E-mail de confirmação reenviado para ${u.email}.`)
  }

  async function resetPassword(u: AdminUserRef) {
    if (!await dialog.confirm(`Enviar para ${u.email} o e-mail de redefinição de senha?\nA senha atual continua valendo até a pessoa definir outra.`, { title: 'Redefinir senha', icon: 'question' })) return false
    return run(() => post(u, 'reset-password'), 'Não foi possível enviar o e-mail de redefinição.', `E-mail de redefinição enviado para ${u.email}.`)
  }

  async function remove(u: AdminUserRef) {
    const values = await admin.prompt<{ confirmEmail: string; reason: string }>({
      title: `Excluir a conta de ${u.name}`,
      icon: 'warning',
      message: `Excluir DEFINITIVAMENTE a conta ${u.email} e tudo o que ela tem (tokens, documentos, cenários, cenas, salas e imagens)? Não há como desfazer.\n\nPara confirmar, digite o e-mail da conta.`,
      fields: [
        { key: 'confirmEmail', type: 'text', label: 'E-mail da conta:', required: true, maxlength: 320 },
        { key: 'reason', type: 'textarea', label: 'Motivo (fica no log de auditoria):', required: true, maxlength: 500 },
      ],
      okLabel: 'Excluir conta',
      ownerId,
    })
    if (!values) return false
    return run(
      () => $fetch(`/api/v1/admin/users/${encodeURIComponent(u.id)}`, { method: 'DELETE', body: values }),
      'Não foi possível excluir a conta.',
      'Conta excluída.',
    )
  }

  return { openProperties, viewContent, sendMail, setRole, ban, unban, revokeSessions, verifyEmail, resendVerification, resetPassword, remove }
}

/** Situação da conta para as listas. */
export function accountStatus(u: { banned?: boolean | null; banExpires?: unknown; emailVerified?: boolean }): string {
  if (u.banned) {
    if (!u.banExpires) return 'Suspensa'
    const d = new Date(String(u.banExpires))
    return `Suspensa até ${d.toLocaleDateString('pt-BR')}`
  }
  return u.emailVerified ? 'Ativa' : 'E-mail não confirmado'
}
