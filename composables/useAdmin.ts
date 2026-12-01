/**
 * Utilitários dos apps de Administração (app/components/apps/admin/*).
 *
 * - `call(fn, fallback)`: executa uma chamada a /api/v1/admin/**, mostra o erro numa caixa de
 *   mensagem e devolve `null` se falhar;
 * - `revision` / `bump()`: contador compartilhado. Toda ação que altera algo chama `bump()` e as
 *   listas abertas (Usuários, Moderação, Denúncias, Log…) recarregam ao ver o contador mudar;
 * - `prompt(...)`: diálogo com campos (motivo, prazo, aviso por e-mail…), ver AdminPromptApp.vue.
 */
import { errorMessage } from '~~/composables/useResourceActions'
import { useDesktop } from '~~/composables/useDesktop'
import { useDialog } from '~~/composables/useDialog'

export type AdminPromptField =
  | { key: string; type: 'text'; label: string; required?: boolean; maxlength?: number; placeholder?: string; value?: string }
  | { key: string; type: 'textarea'; label: string; required?: boolean; maxlength?: number; placeholder?: string; value?: string }
  | { key: string; type: 'number'; label: string; required?: boolean; min?: number; max?: number; hint?: string; value?: number | '' }
  | { key: string; type: 'checkbox'; label: string; value?: boolean }
  | { key: string; type: 'select'; label: string; options: { value: string; label: string }[]; value?: string }

export interface AdminPromptOptions {
  title: string
  message?: string
  icon?: 'warning' | 'info' | 'question' | 'error'
  fields: AdminPromptField[]
  okLabel?: string
  /** Janela dona (fecha junto) — passe `win.id`. */
  ownerId?: string
}

export function useAdmin() {
  const dialog = useDialog()
  const desktop = useDesktop()
  const revision = useState('admin-revision', () => 0)

  function bump() {
    revision.value++
  }

  async function call<T>(fn: () => Promise<T>, fallback: string): Promise<T | null> {
    try {
      return await fn()
    } catch (error) {
      await dialog.alert(errorMessage(error, fallback), { title: 'Erro', icon: 'error' })
      return null
    }
  }

  function prompt<T extends Record<string, unknown> = Record<string, unknown>>(opts: AdminPromptOptions): Promise<T | null> {
    const { ownerId, title, ...props } = opts
    return desktop.openForResult<T>('admin-prompt', { ...props, ownerKey: ownerId ?? 'desktop' }, { ownerId, title })
  }

  return { revision, bump, call, prompt, isAdmin: desktop.isAdmin }
}

/** Data e hora curtas em pt-BR, ou travessão. */
export function formatWhen(value: unknown): string {
  if (!value) return '-'
  const d = new Date(String(value))
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}
