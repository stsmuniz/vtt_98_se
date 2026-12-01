/**
 * Avisos do sistema (Administração > Avisos): ao abrir a área de trabalho, mostra numa caixa de
 * mensagem cada aviso vigente que este navegador ainda não viu. Visitantes de sala (sem conta) só
 * veem os de "Atenção". "Já visto" fica no localStorage (conveniência por navegador: sem ele, o
 * aviso só aparece de novo).
 */
import { useDialog } from '~~/composables/useDialog'

interface ActiveAnnouncement { id: number; title: string; body: string; severity: 'info' | 'warning' }

const SEEN_KEY = 'vtt98:announcements-seen'
let shownThisPage = false

function readSeen(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter((n): n is number => typeof n === 'number') : []
  } catch {
    return []
  }
}

function markSeen(id: number) {
  try {
    // Só os últimos 50: avisos antigos já não voltam (o servidor só devolve os vigentes).
    localStorage.setItem(SEEN_KEY, JSON.stringify([...readSeen().filter(n => n !== id), id].slice(-50)))
  } catch { /* sem localStorage: o aviso aparece de novo na próxima visita */ }
}

export function useAnnouncements() {
  const dialog = useDialog()

  async function showUnseen(opts: { guest: boolean }) {
    if (shownThisPage) return
    shownThisPage = true
    let list: ActiveAnnouncement[]
    try {
      list = await $fetch<ActiveAnnouncement[]>('/api/announcements/active')
    } catch {
      return
    }
    const seen = new Set(readSeen())
    for (const a of list) {
      if (seen.has(a.id) || (opts.guest && a.severity !== 'warning')) continue
      await dialog.alert(a.body, { title: a.title, icon: a.severity === 'warning' ? 'warning' : 'info' })
      markSeen(a.id)
    }
  }

  return { showUnseen }
}
