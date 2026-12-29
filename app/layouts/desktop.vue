<script setup lang="ts">
/**
 * Área de trabalho do VTT 98 SE: papel de parede, ícones, janelas, barra de
 * tarefas e menu Iniciar. Atende /dashboard, o editor de cenas e a sala — como
 * as três rotas usam este layout, ele continua montado ao navegar entre elas,
 * e as janelas abertas sobrevivem à troca de página.
 *
 * Teclado (um único listener):
 *   F1 = Ajuda · Alt+I ou Ctrl+Esc = menu Iniciar · Alt+W (Shift volta) = alternar janelas
 *   o resto vai para a janela ativa (atalhos registrados com useWindow().shortcuts).
 */
import { useWindowManager, type WinEntry } from '~~/composables/useWindowManager'
import { useDesktop } from '~~/composables/useDesktop'
import { useDialog } from '~~/composables/useDialog'
import { useAnnouncements } from '~~/composables/useAnnouncements'
import { useSampleRoom } from '~~/composables/useSampleRoom'
import { useCoarsePointer } from '~~/composables/useCoarsePointer'
import { TOUCH_MODE_CLASSES, touchModeClasses } from '~~/lib/touchMode'
import { menusRegistry } from '~~/composables/useWindow'
import { parseMenuLabel } from '~/utils/menu'
import { usePreferences } from '~~/composables/usePreferences'
import { useSystemSounds } from '~~/composables/useSystemSounds'

const wm = useWindowManager()
const route = useRoute()
const desktop = useDesktop()
const dialog = useDialog()
const announcements = useAnnouncements()
const sampleRoom = useSampleRoom()
const coarse = useCoarsePointer()
const prefs = usePreferences()
const sounds = useSystemSounds()

// ---------- preferências: papel de parede e escala ----------
const WALLPAPER_URLS: Record<string, string | null> = {
  none: null,
  clouds: '/assets/backgrounds/clouds_background.jpg',
  setup: '/assets/backgrounds/setup_wallpaper.png',
}

const desktopStyle = computed(() => {
  const p = prefs.preferences.value
  const url = WALLPAPER_URLS[p.wallpaper] ?? null
  const style: Record<string, string> = { backgroundColor: p.backgroundColor }
  if (url) {
    style.backgroundImage = `url(${url})`
    style.backgroundRepeat = p.wallpaperMode === 'tile' ? 'repeat' : 'no-repeat'
    style.backgroundPosition = 'center'
    style.backgroundSize = p.wallpaperMode === 'stretch' ? '100% 100%' : 'auto'
  }
  return style
})

/** Escala efetiva: "Automática" alinha a fonte pixel aos pixels físicos em telas de alta densidade. */
const devicePixelRatio = ref(1)
const uiScale = computed(() => {
  const s = prefs.preferences.value.uiScale
  if (s !== 'auto') return s
  const dpr = devicePixelRatio.value
  return dpr < 1.5 ? 1 : Math.round(dpr) / dpr
})

watch(uiScale, (s) => {
  if (import.meta.client) document.documentElement.style.setProperty('--ui-scale', String(s))
}, { immediate: true })

function updateDpr() {
  devicePixelRatio.value = window.devicePixelRatio || 1
}

const areaEl = ref<HTMLElement | null>(null)
let resizeObserver: ResizeObserver | null = null

// ---------- alternador de janelas (Alt+W) ----------
const switcher = reactive({ open: false, index: 0, list: [] as WinEntry[] })

function stepSwitcher(direction: 1 | -1) {
  if (!switcher.open) {
    switcher.list = wm.switchOrder()
    if (!switcher.list.length) return
    switcher.open = true
    switcher.index = 0
  }
  const n = switcher.list.length
  switcher.index = (switcher.index + direction + n) % n
}

function finishSwitcher() {
  if (!switcher.open) return
  const chosen = switcher.list[switcher.index]
  switcher.open = false
  if (chosen) wm.focus(chosen.id)
}

function activeWindowHasMenuKey(key: string): boolean {
  const id = wm.state.value.activeId
  const menus = id ? menusRegistry(id).value : undefined
  return Boolean(menus?.some(m => parseMenuLabel(m.label).accessKey === key))
}

/**
 * Capítulo do manual para o F1, conforme a janela ativa (como a ajuda sensível ao contexto do
 * Windows). Sem janela ativa ou sem capítulo específico, abre o manual no começo.
 */
const HELP_TOPIC_BY_APP: Record<string, string> = {
  tokens: 'pastas', documents: 'pastas', scenarios: 'pastas', scenes: 'pastas', rooms: 'pastas', properties: 'pastas',
  'room-wizard': 'salas', 'image-viewer': 'cenarios', dice: 'dados-e-iniciativa', 'dice-room': 'dados-e-iniciativa',
  settings: 'configuracoes', 'user-account': 'conta',
  'control-panel': 'painel-de-controle', 'status-manager': 'status', 'status-form': 'status',
  report: 'salas',
  admin: 'administracao', 'admin-users': 'administracao', 'admin-user': 'administracao', 'admin-content': 'administracao',
  'admin-reports': 'administracao', 'admin-mail': 'administracao', 'admin-announcements': 'administracao',
  'admin-announcement-form': 'administracao', 'admin-stats': 'administracao', 'admin-funnel': 'administracao', 'admin-system-config': 'administracao', 'admin-audit': 'administracao',
  'admin-prompt': 'administracao',
}
const HELP_TOPIC_BY_RESOURCE: Record<string, string> = { tokens: 'tokens', documents: 'documentos', scenarios: 'cenarios', scenes: 'cenas-e-editor', rooms: 'salas' }
const HELP_TOPIC_BY_INLINE: Record<string, string> = { 'tokens-da-cena': 'cenas-e-editor', iniciativa: 'dados-e-iniciativa', 'token-config': 'salas', 'token-atributos': 'tokens' }

function helpTopicForActiveWindow(): string | undefined {
  const entry = wm.active.value
  if (!entry) return undefined
  if (entry.kind === 'route') return route.path.startsWith('/rooms') ? 'salas' : 'cenas-e-editor'
  if (entry.kind === 'inline') {
    const key = entry.id.replace(/^inline:/, '')
    return Object.entries(HELP_TOPIC_BY_INLINE).find(([k]) => key.includes(k))?.[1]
      ?? (route.path.startsWith('/rooms') ? 'salas' : 'cenas-e-editor')
  }
  if (entry.appId === 'resource-form') return HELP_TOPIC_BY_RESOURCE[String(entry.props?.resource)]
  return entry.appId ? HELP_TOPIC_BY_APP[entry.appId] : undefined
}

function onKeyDown(event: KeyboardEvent) {
  // Com uma caixa de mensagem aberta, só ela responde ao teclado.
  if (dialog.queue.value.length) return

  if (event.key === 'F1') {
    event.preventDefault()
    // Dentro do próprio manual, F1 não troca de capítulo.
    desktop.openHelp(wm.active.value?.appId === 'help' ? undefined : helpTopicForActiveWindow())
    return
  }
  // Alt+I abre o Iniciar, a não ser que a janela ativa tenha um menu com a letra I (Inserir, Ir):
  // como no Windows, o menu da janela tem prioridade — e Ctrl+Esc continua abrindo o Iniciar.
  const startCombo = (event.altKey && !event.ctrlKey && event.key.toLowerCase() === 'i' && !activeWindowHasMenuKey('i'))
    || (event.ctrlKey && event.key === 'Escape')
  if (startCombo) {
    event.preventDefault()
    desktop.startMenuOpen.value = !desktop.startMenuOpen.value
    return
  }
  if (event.altKey && !event.ctrlKey && event.key.toLowerCase() === 'w') {
    event.preventDefault()
    stepSwitcher(event.shiftKey ? -1 : 1)
    return
  }
  if (event.key === 'Escape' && switcher.open) {
    switcher.open = false
    return
  }
  if (desktop.startMenuOpen.value) return
  wm.dispatchKey(event)
}

function onKeyUp(event: KeyboardEvent) {
  if (event.key === 'Alt') finishSwitcher()
}

function onWindowBlur() {
  // Alt+Tab do sistema com o alternador aberto: fecha sem trocar.
  switcher.open = false
}

/**
 * Clique no papel de parede (ou nos ícones): nenhuma janela ativa. Cliques em
 * menus, caixas de mensagem e barra de tarefas não contam — eles ficam fora da
 * área de trabalho e não podem tirar o foco da janela que os abriu.
 */
function onDesktopPointerDown(event: PointerEvent) {
  const t = event.target as HTMLElement
  if (t.closest('.desktop-area') && !t.closest('.wm-frame')) wm.blurAll()
}

onMounted(() => {
  updateDpr()
  window.addEventListener('resize', updateDpr)
  // Som de inicialização depois de carregar as preferências (que podem tê-lo desligado).
  prefs.load().then(() => { if (!desktop.isGuest.value) sounds.playStartupOnce() })
  // Avisos do sistema, depois de saber se é visitante (sessão resolvida).
  const stopAnnouncements = watch(() => desktop.session.value.isPending, (pending) => {
    if (pending) return
    queueMicrotask(() => stopAnnouncements())
    announcements.showUnseen({ guest: desktop.isGuest.value })
  }, { immediate: true })
  // Sala de Exemplo automática (FT4/T2.3): só para quem tem conta, uma vez por conta, e só na
  // área de trabalho (não interromper quem entrou na sala de outra pessoa).
  const stopSampleRoom = watch(
    () => [desktop.session.value.isPending, route.path] as const,
    ([pending, path]) => {
      if (pending || desktop.isGuest.value || !path.startsWith('/dashboard')) return
      queueMicrotask(() => stopSampleRoom())
      sampleRoom.initOnce()
    },
    { immediate: true },
  )
  window.addEventListener('pointerdown', sounds.unlock, { once: true })
  window.addEventListener('keydown', sounds.unlock, { once: true })
  document.body.classList.add('desktop-mode')
  // Convenção única de toque/celular (mobile/AC-001): classes na body, reagem a girar e a trocar de ponteiro.
  watch(
    () => touchModeClasses({ coarse: coarse.value, areaWidth: wm.state.value.area.w, areaHeight: wm.state.value.area.h }),
    (classes) => {
      document.body.classList.remove(...TOUCH_MODE_CLASSES)
      if (classes.length) document.body.classList.add(...classes)
    },
    { immediate: true },
  )
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onWindowBlur)
  if (areaEl.value) {
    resizeObserver = new ResizeObserver(([e]) => {
      if (e) wm.setArea(Math.round(e.contentRect.width), Math.round(e.contentRect.height))
    })
    resizeObserver.observe(areaEl.value)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateDpr)
  document.documentElement.style.removeProperty('--ui-scale')
  document.body.classList.remove('desktop-mode', ...TOUCH_MODE_CLASSES)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', onWindowBlur)
  resizeObserver?.disconnect()
})
</script>

<template>
  <div class="desktop" :style="desktopStyle" data-test="desktop" @pointerdown="onDesktopPointerDown">
    <div ref="areaEl" class="desktop-area">
      <DesktopIcons v-if="!desktop.isGuest.value" />
      <div id="wm-layer" class="wm-layer">
        <DesktopWindowLayer />
      </div>
    </div>

    <!-- Páginas (editor, sala) renderizam aqui uma DesktopRouteWindow, que vai para #wm-layer -->
    <slot />

    <EditorJoeyPopup scope="local" fixed @new-roll="desktop.openApp('dice')" />
    <DesktopTaskbar />
    <DesktopWindowSwitcher v-if="switcher.open" :windows="switcher.list" :index="switcher.index" />
    <div id="popup-layer" class="popup-layer" />
    <DesktopShutdownDialog v-if="desktop.shutdownDialogOpen.value" />
    <DesktopShutdownScreen v-if="desktop.shuttingDown.value" />
  </div>
</template>

<style>
/* Só enquanto a área de trabalho está montada (a classe é removida ao sair, para não vazar no site). */
body.desktop-mode {
  margin: 0;
  overflow: hidden;
  background: var(--c-desktop);
  /* Escala da interface (Configurações > Aparência). O canvas do Konva desfaz o zoom. */
  zoom: var(--ui-scale, 1);
  /* Celular (mobile/AC-002): sem puxar-para-recarregar, sem zoom por toque duplo, texto sem ajuste automático. */
  overscroll-behavior: none;
  touch-action: manipulation;
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}
</style>

<style scoped>
.desktop {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: var(--c-desktop);
  font-family: var(--font-ui);
  font-size: var(--fs-1);
}

.desktop-area {
  position: absolute;
  inset: 0 0 var(--taskbar-total) 0;
  overflow: hidden;
}

.wm-layer {
  position: absolute;
  inset: 0;
  z-index: var(--z-windows);
  /* A camada não bloqueia os ícones; só as janelas recebem cliques. */
  pointer-events: none;
}

.popup-layer {
  position: absolute;
  inset: 0;
  z-index: var(--z-popup);
  pointer-events: none;
}
.popup-layer > :deep(*) {
  pointer-events: auto;
}
</style>
