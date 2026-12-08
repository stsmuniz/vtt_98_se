/**
 * Sala de Exemplo (FT4/T2.3), lado do cliente.
 *
 * - `initOnce()`: chamada pelo desktop na primeira montagem com sessão. Se a conta ainda não foi
 *   inicializada, pede a sala automática e oferece abri-la. Contas antigas também passam por aqui
 *   na próxima visita. Erros são silenciosos: a próxima visita tenta de novo.
 * - `restore()`: Arquivo > Restaurar Sala de Exemplo, na pasta Salas. Sempre cria uma cópia nova.
 *
 * Excluir a sala não a recria: o servidor marca a conta como inicializada na primeira cópia.
 */
import { resourceCacheKey, type ResourceKind } from '~/desktop/resources'
import { useDialog } from '~~/composables/useDialog'
import { useLoadingWindow } from '~~/composables/useLoadingWindow'
import { errorMessage } from '~~/composables/useResourceActions'

interface OnboardingStatus {
  initialized: boolean
  available: boolean
  sampleRoomId: number | null
  sampleRoomCode: string | null
}

interface SampleRoomResult { created: boolean; roomId: number | null; code: string | null }

const LIBRARY_KINDS: ResourceKind[] = ['rooms', 'scenes', 'scenarios', 'tokens', 'documents']
let initStarted = false

export function useSampleRoom() {
  const dialog = useDialog()
  const { withLoading } = useLoadingWindow()

  /** A cópia trouxe sala, cenas, cenários, tokens e documentos: atualiza toda pasta aberta. */
  async function refreshLibrary() {
    await refreshNuxtData(LIBRARY_KINDS.map(resourceCacheKey))
  }

  async function offerToOpen(code: string, message: string) {
    const choice = await dialog.ask({
      title: 'Sala de Exemplo',
      message,
      icon: 'info',
      buttons: [
        { label: 'Abrir', value: 'open', default: true },
        { label: 'Depois', value: 'later', cancel: true },
      ],
    })
    if (choice === 'open') await navigateTo(`/rooms/${code}`)
  }

  async function initOnce() {
    if (initStarted) return
    initStarted = true
    try {
      const status = await $fetch<OnboardingStatus>('/api/v1/onboarding')
      if (status.initialized || !status.available) return
      const result = await $fetch<SampleRoomResult>('/api/v1/onboarding/sample-room', { method: 'POST', body: { mode: 'auto' } })
      if (!result.created || !result.code) return
      await refreshLibrary()
      await offerToOpen(result.code,
        'Preparamos uma Sala de Exemplo para você testar: mapas, tokens e documentos prontos, já na mesa. Abrir agora?')
    } catch (error) {
      console.warn('[sampleRoom] não foi possível preparar a Sala de Exemplo:', error)
    }
  }

  async function restore() {
    let result: SampleRoomResult
    try {
      result = await withLoading(
        () => $fetch<SampleRoomResult>('/api/v1/onboarding/sample-room', { method: 'POST', body: { mode: 'restore' } }),
        'Preparando a Sala de Exemplo...',
      )
    } catch (error) {
      await dialog.alert(errorMessage(error, 'Não foi possível restaurar a Sala de Exemplo.'), { title: 'Erro', icon: 'error' })
      return
    }
    await refreshLibrary()
    if (result.code) {
      await offerToOpen(result.code,
        'Pronto: uma Sala de Exemplo nova está na pasta Salas, com as cenas, mapas, tokens e documentos dela. Abrir agora?')
    }
  }

  return { initOnce, restore }
}
