/**
 * Registro de aplicativos da área de trabalho.
 *
 * Tudo o que a área de trabalho mostra — ícones, itens do menu Iniciar, janelas
 * abertas — vem daqui, como dados. Nenhum layout lista ferramentas à mão
 * (isso permite reaproveitar o registro num futuro shell mobile).
 */
import { defineAsyncComponent, type Component } from 'vue'
import type { IconName } from '~/utils/icons'
import type { WinEntry } from '~~/composables/useWindowManager'

export interface AppDefinition {
  id: string
  title: string
  icon: IconName
  /** Ícone na área de trabalho (pastas usam o ícone de pasta). */
  desktopIcon?: IconName
  component: Component
  /** Props passadas sempre (ex.: qual recurso a pasta mostra). */
  defaultProps?: Record<string, unknown>
  /** Título dinâmico (ex.: "Editar token: Goblin"). */
  titleFor?: (props: Record<string, unknown>) => string
  /**
   * Chave da instância: mesma chave = mesma janela (foca em vez de abrir outra).
   * null = instância única do app.
   */
  instanceKey?: (props: Record<string, unknown>) => string | null
  size: { w: number; h: number }
  minSize?: { w: number; h: number }
  resizable?: boolean
  variant?: WinEntry['variant']
  /** Conteúdo com margem interna (componentes antigos que esperavam o padding da janela). */
  padded?: boolean
  /** Onde aparece no menu Iniciar. */
  startMenu?: 'programs' | 'accessories' | null
  /** Mostra na área de trabalho (só para quem tem conta). */
  onDesktop?: boolean
  /** Disponível para visitantes sem conta (salas). */
  guestAllowed?: boolean
  /** Só administradores abrem (e veem) o app. O servidor confere de novo em /api/v1/admin/**. */
  adminOnly?: boolean
}

/**
 * Selo do ícone de uma pasta: as pastas (Tokens, Documentos, Cenários, Cenas, Salas) usam todas a
 * imagem de pasta, e o selo (o mesmo ícone que identifica o item dentro da pasta) as diferencia.
 */
export const folderOverlay = (app: AppDefinition): IconName | undefined => (app.desktopIcon ? app.icon : undefined)

const lazy = (loader: () => Promise<{ default: Component }>) => defineAsyncComponent(loader)

const explorer = lazy(() => import('~/components/apps/ExplorerApp.vue'))
/** Pasta normal = uma janela por recurso; seletor (pick) = uma por janela dona. */
const explorerKey = (props: Record<string, unknown>) =>
  props.mode === 'pick' ? `pick:${props.ownerId ?? 'desktop'}` : null
const PICK_TITLES: Record<string, string> = { tokens: 'Selecionar token', documents: 'Selecionar documento', scenarios: 'Selecionar cenário', scenes: 'Selecionar cena', rooms: 'Selecionar sala' }
const explorerTitle = (kind: string) => (props: Record<string, unknown>) =>
  props.mode === 'pick' ? String(props.title ?? PICK_TITLES[kind]) : ''

export const APPS: AppDefinition[] = [
  {
    id: 'tokens',
    title: 'Tokens',
    icon: 'token',
    desktopIcon: 'folder',
    component: explorer,
    defaultProps: { resource: 'tokens' },
    instanceKey: explorerKey,
    titleFor: explorerTitle('tokens'),
    size: { w: 820, h: 560 },
    minSize: { w: 420, h: 300 },
    startMenu: 'programs',
    onDesktop: true,
  },
  {
    id: 'documents',
    title: 'Documentos',
    icon: 'image',
    desktopIcon: 'folder',
    component: explorer,
    defaultProps: { resource: 'documents' },
    instanceKey: explorerKey,
    titleFor: explorerTitle('documents'),
    size: { w: 820, h: 560 },
    minSize: { w: 420, h: 300 },
    startMenu: 'programs',
    onDesktop: true,
  },
  {
    id: 'scenarios',
    title: 'Cenários',
    icon: 'scenario',
    desktopIcon: 'folder',
    component: explorer,
    defaultProps: { resource: 'scenarios' },
    instanceKey: explorerKey,
    titleFor: explorerTitle('scenarios'),
    size: { w: 820, h: 560 },
    minSize: { w: 420, h: 300 },
    startMenu: 'programs',
    onDesktop: true,
  },
  {
    id: 'scenes',
    title: 'Cenas',
    icon: 'scene',
    desktopIcon: 'folder',
    component: explorer,
    defaultProps: { resource: 'scenes' },
    instanceKey: explorerKey,
    titleFor: explorerTitle('scenes'),
    size: { w: 820, h: 560 },
    minSize: { w: 420, h: 300 },
    startMenu: 'programs',
    onDesktop: true,
  },
  {
    id: 'rooms',
    title: 'Salas',
    icon: 'room',
    desktopIcon: 'folder',
    component: explorer,
    defaultProps: { resource: 'rooms' },
    instanceKey: explorerKey,
    titleFor: explorerTitle('rooms'),
    size: { w: 820, h: 560 },
    minSize: { w: 420, h: 300 },
    startMenu: 'programs',
    onDesktop: true,
  },
  {
    id: 'dice',
    title: 'Rolador de Dados',
    icon: 'dice',
    component: lazy(() => import('~/components/DiceRoller.vue')),
    size: { w: 480, h: 680 },
    minSize: { w: 400, h: 520 },
    variant: 'tool',
    startMenu: 'accessories',
    onDesktop: true,
    guestAllowed: true,
  },
  {
    id: 'dice-room',
    title: 'Dados da Sala',
    icon: 'dice',
    component: lazy(() => import('~/components/DiceRoller.vue')),
    defaultProps: { scope: 'room' },
    size: { w: 480, h: 680 },
    minSize: { w: 400, h: 520 },
    variant: 'tool',
    guestAllowed: true,
  },
  {
    id: 'dice-result-room',
    title: 'Resultado da Rolagem (Sala)',
    icon: 'dice',
    component: lazy(() => import('~/components/apps/DiceResultWindow.vue')),
    defaultProps: { scope: 'room' },
    size: { w: 400, h: 260 },
    minSize: { w: 280, h: 200 },
    variant: 'tool',
    guestAllowed: true,
  },
  {
    id: 'dice-result',
    title: 'Resultado da Rolagem',
    icon: 'dice',
    component: lazy(() => import('~/components/apps/DiceResultWindow.vue')),
    size: { w: 400, h: 260 },
    minSize: { w: 280, h: 200 },
    variant: 'tool',
    guestAllowed: true,
  },
  {
    id: 'resource-form',
    title: 'Formulário',
    icon: 'edit',
    component: lazy(() => import('~/components/apps/ResourceFormApp.vue')),
    instanceKey: props => `${props.resource}:${props.id ?? 'novo'}`,
    size: { w: 640, h: 560 },
    minSize: { w: 380, h: 320 },
  },
  {
    id: 'room-wizard',
    title: 'Assistente para Adicionar Sala',
    icon: 'room',
    component: lazy(() => import('~/components/apps/RoomWizardApp.vue')),
    size: { w: 600, h: 440 },
    minSize: { w: 360, h: 360 },
    variant: 'dialog',
    resizable: false,
  },
  {
    id: 'properties',
    title: 'Propriedades',
    icon: 'properties',
    component: lazy(() => import('~/components/apps/PropertiesApp.vue')),
    instanceKey: props => `${props.resource}:${props.id}`,
    size: { w: 400, h: 480 },
    minSize: { w: 320, h: 360 },
    variant: 'dialog',
  },
  {
    id: 'image-viewer',
    title: 'Visualizador de imagens',
    icon: 'image',
    component: lazy(() => import('~/components/apps/ImageViewerApp.vue')),
    instanceKey: props => String(props.src),
    size: { w: 720, h: 520 },
    minSize: { w: 300, h: 220 },
    // Visitantes da sala (sem conta) abrem os documentos da mesa neste visualizador.
    guestAllowed: true,
  },
  {
    id: 'settings',
    title: 'Propriedades de Vídeo',
    icon: 'display',
    component: lazy(() => import('~/components/apps/SettingsApp.vue')),
    size: { w: 460, h: 540 },
    minSize: { w: 360, h: 460 },
    variant: 'dialog',
    resizable: false,
  },
  {
    id: 'control-panel',
    title: 'Painel de Controle',
    icon: 'control-panel',
    component: lazy(() => import('~/components/apps/ControlPanelApp.vue')),
    size: { w: 520, h: 360 },
    minSize: { w: 320, h: 240 },
  },
  {
    id: 'status-manager',
    title: 'Status',
    icon: 'warning',
    component: lazy(() => import('~/components/apps/StatusManagerApp.vue')),
    size: { w: 560, h: 400 },
    minSize: { w: 360, h: 260 },
  },
  {
    id: 'status-form',
    title: 'Status',
    icon: 'edit',
    component: lazy(() => import('~/components/apps/StatusFormApp.vue')),
    instanceKey: props => String(props.rowId ?? 'novo'),
    size: { w: 340, h: 220 },
    minSize: { w: 300, h: 200 },
    variant: 'dialog',
    resizable: false,
  },
  {
    id: 'user-account',
    title: 'Conta do usuário',
    icon: 'users',
    component: lazy(() => import('~/components/apps/UserAccountApp.vue')),
    size: { w: 560, h: 540 },
    minSize: { w: 360, h: 460 },
    variant: 'dialog',
    resizable: false,
  },
  {
    id: 'report',
    title: 'Denunciar',
    icon: 'warning',
    component: lazy(() => import('~/components/apps/ReportApp.vue')),
    // Uma por alvo (a sala, ou cada imagem).
    instanceKey: props => `${props.roomCode}:${props.imageUrl ?? 'sala'}`,
    size: { w: 460, h: 460 },
    minSize: { w: 360, h: 380 },
    variant: 'dialog',
    guestAllowed: true,
  },
  // ---- Administração (adminOnly) ----
  {
    id: 'admin',
    title: 'Administração',
    icon: 'computer',
    component: lazy(() => import('~/components/apps/ControlPanelApp.vue')),
    defaultProps: { panel: 'admin' },
    size: { w: 640, h: 400 },
    minSize: { w: 320, h: 240 },
    adminOnly: true,
  },
  {
    id: 'admin-users',
    title: 'Usuários',
    icon: 'users',
    component: lazy(() => import('~/components/apps/admin/AdminUsersApp.vue')),
    size: { w: 900, h: 520 },
    minSize: { w: 480, h: 300 },
    adminOnly: true,
  },
  {
    id: 'admin-user',
    title: 'Propriedades do usuário',
    icon: 'properties',
    component: lazy(() => import('~/components/apps/admin/AdminUserApp.vue')),
    instanceKey: props => String(props.userId),
    size: { w: 500, h: 560 },
    minSize: { w: 420, h: 460 },
    variant: 'dialog',
    adminOnly: true,
  },
  {
    id: 'admin-content',
    title: 'Moderação',
    icon: 'image',
    component: lazy(() => import('~/components/apps/admin/AdminContentApp.vue')),
    // Uma janela por filtro de usuário ("Ver conteúdo" de um usuário abre outra).
    instanceKey: props => (props.userId ? String(props.userId) : null),
    titleFor: props => (props.userName ? `Moderação: ${props.userName}` : ''),
    size: { w: 900, h: 580 },
    minSize: { w: 520, h: 320 },
    adminOnly: true,
  },
  {
    id: 'admin-reports',
    title: 'Denúncias',
    icon: 'warning',
    component: lazy(() => import('~/components/apps/admin/AdminReportsApp.vue')),
    size: { w: 900, h: 520 },
    minSize: { w: 480, h: 300 },
    adminOnly: true,
  },
  {
    id: 'admin-mail',
    title: 'E-mail',
    icon: 'mail',
    component: lazy(() => import('~/components/apps/admin/AdminMailApp.vue')),
    size: { w: 720, h: 600 },
    minSize: { w: 480, h: 440 },
    adminOnly: true,
  },
  {
    id: 'admin-announcements',
    title: 'Avisos do sistema',
    icon: 'info',
    component: lazy(() => import('~/components/apps/admin/AdminAnnouncementsApp.vue')),
    size: { w: 760, h: 460 },
    minSize: { w: 440, h: 280 },
    adminOnly: true,
  },
  {
    id: 'admin-announcement-form',
    title: 'Aviso',
    icon: 'edit',
    component: lazy(() => import('~/components/apps/admin/AdminAnnouncementFormApp.vue')),
    instanceKey: props => String(props.announcementId ?? 'novo'),
    size: { w: 480, h: 480 },
    minSize: { w: 400, h: 440 },
    variant: 'dialog',
    adminOnly: true,
  },
  {
    id: 'admin-stats',
    title: 'Estatísticas',
    icon: 'monitor',
    component: lazy(() => import('~/components/apps/admin/AdminStatsApp.vue')),
    size: { w: 640, h: 560 },
    minSize: { w: 420, h: 360 },
    adminOnly: true,
  },
  {
    id: 'admin-funnel',
    title: 'Funil',
    icon: 'search',
    component: lazy(() => import('~/components/apps/admin/AdminFunnelApp.vue')),
    size: { w: 980, h: 640 },
    minSize: { w: 520, h: 360 },
    adminOnly: true,
  },
  {
    id: 'admin-system-config',
    title: 'Configuração do Sistema',
    icon: 'computer',
    component: lazy(() => import('~/components/apps/admin/AdminSystemConfigApp.vue')),
    size: { w: 720, h: 540 },
    minSize: { w: 520, h: 440 },
    variant: 'dialog',
    adminOnly: true,
  },
  {
    id: 'admin-audit',
    title: 'Log de auditoria',
    icon: 'log',
    component: lazy(() => import('~/components/apps/admin/AdminAuditApp.vue')),
    size: { w: 900, h: 520 },
    minSize: { w: 480, h: 300 },
    adminOnly: true,
  },
  {
    id: 'admin-prompt',
    title: 'Administração',
    icon: 'edit',
    component: lazy(() => import('~/components/apps/admin/AdminPromptApp.vue')),
    // Um diálogo por janela dona (o `ownerKey` vem de quem abriu).
    instanceKey: props => String(props.ownerKey ?? 'desktop'),
    size: { w: 440, h: 380 },
    minSize: { w: 360, h: 260 },
    variant: 'dialog',
    adminOnly: true,
  },
  {
    id: 'help',
    title: 'Manual do VTT 98 SE',
    icon: 'help',
    component: lazy(() => import('~/components/apps/HelpManualApp.vue')),
    size: { w: 780, h: 560 },
    minSize: { w: 420, h: 320 },
    startMenu: null,
    guestAllowed: true,
  },
]

const byId = new Map(APPS.map(a => [a.id, a]))

export function getApp(id: string): AppDefinition | undefined {
  return byId.get(id)
}

/** Id da janela: sempre começa pelo app, para chaves iguais de apps diferentes não colidirem. */
export function appInstanceId(app: AppDefinition, props: Record<string, unknown> = {}): string {
  const key = app.instanceKey?.(props)
  return key ? `app:${app.id}:${key}` : `app:${app.id}`
}
