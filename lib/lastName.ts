/**
 * Último nome usado ao entrar numa sala (mobile/T-020, AC-021). Fica só no `localStorage` do
 * aparelho (nada vai ao servidor, então a política de privacidade não muda). Sem imports: o
 * `node --test` lê este arquivo direto.
 */
export const LAST_NAME_KEY = 'vtt98_nome'
const MAX = 30

interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function readLastName(storage: StorageLike | null = defaultStorage()): string {
  try {
    return (storage?.getItem(LAST_NAME_KEY) ?? '').trim().slice(0, MAX)
  } catch {
    return ''
  }
}

export function saveLastName(name: string, storage: StorageLike | null = defaultStorage()): void {
  const clean = name.trim().slice(0, MAX)
  if (!clean) return
  try {
    storage?.setItem(LAST_NAME_KEY, clean)
  } catch { /* armazenamento bloqueado (modo privado): segue sem lembrar */ }
}
