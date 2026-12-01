<script setup lang="ts">
/**
 * Administração > Moderação: tokens, documentos, cenários, cenas e salas de TODOS os usuários
 * (ou de um só, com `userId`), mais recentes primeiro. Somente leitura + excluir (com motivo e
 * aviso opcional por e-mail ao dono) e, nas salas, fechar.
 */
import type { IconName } from '~/utils/icons'
import type { ListViewColumn, ListViewItem, ListViewSort } from '~/utils/listView'
import type { MenuDef, MenuItemDef } from '~/utils/menu'
import { formatWhen, useAdmin } from '~~/composables/useAdmin'
import { useDesktop } from '~~/composables/useDesktop'
import { useDialog } from '~~/composables/useDialog'
import { useWindow } from '~~/composables/useWindow'

type Kind = 'tokens' | 'documents' | 'scenarios' | 'scenes' | 'rooms'

const props = defineProps<{ userId?: string; userName?: string; kind?: Kind }>()

interface ContentRow {
  id: number
  name: string
  tags: string[] | null
  createdAt: string | null
  updatedAt: string | null
  userId: string
  ownerName: string
  ownerEmail: string
  image?: string | null
  fullImage?: string | null
  width?: number
  height?: number
  tokenCount?: number
  code?: string
  isOpen?: boolean
  hasPassword?: boolean
}

const KINDS: { id: Kind; label: string; singular: string; icon: IconName }[] = [
  { id: 'tokens', label: 'Tokens', singular: 'token', icon: 'token' },
  { id: 'documents', label: 'Documentos', singular: 'documento', icon: 'image' },
  { id: 'scenarios', label: 'Cenários', singular: 'cenário', icon: 'scenario' },
  { id: 'scenes', label: 'Cenas', singular: 'cena', icon: 'scene' },
  { id: 'rooms', label: 'Salas', singular: 'sala', icon: 'room' },
]

const win = useWindow()
const desktop = useDesktop()
const dialog = useDialog()
const admin = useAdmin()

const kind = ref<Kind>(props.kind ?? 'tokens')
// Reaberta com outro tipo (ex.: "Ver…" de outra linha nas propriedades do usuário): troca a aba.
watch(() => props.kind, (k) => { if (k) kind.value = k })
const kindInfo = computed(() => KINDS.find(k => k.id === kind.value)!)
const PAGE_SIZE = 120
const page = ref(1)
const search = ref('')
const debouncedSearch = ref('')
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (v) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { debouncedSearch.value = v; page.value = 1 }, 300)
})
watch(kind, () => { page.value = 1; selected.value = null })

const { data, pending, refresh } = useAsyncData(
  `admin:content:${win.id}`,
  () => $fetch<{ items: ContentRow[]; total: number }>(`/api/v1/admin/content/${kind.value}`, {
    query: { userId: props.userId || undefined, q: debouncedSearch.value || undefined, page: page.value, pageSize: PAGE_SIZE },
  }),
  { watch: [kind, debouncedSearch, page], server: false },
)
watch(admin.revision, () => refresh())

type ContentItem = ListViewItem & { row: ContentRow }
const items = computed<ContentItem[]>(() => (data.value?.items ?? []).map(row => ({ id: row.id, name: row.name, icon: kindInfo.value.icon, row })))
const columns = computed<ListViewColumn<ContentItem>[]>(() => [
  { key: 'name', label: 'Nome', width: 200 },
  { key: 'owner', label: 'Dono', width: 200, value: i => `${i.row.ownerName} <${i.row.ownerEmail}>` },
  ...(kind.value === 'rooms'
    ? [
        { key: 'code', label: 'Código', width: 110, value: (i: ContentItem) => i.row.code ?? '' },
        { key: 'open', label: 'Situação', width: 90, value: (i: ContentItem) => (i.row.isOpen ? 'Aberta' : 'Fechada') },
      ]
    : []),
  ...(kind.value === 'scenes' ? [{ key: 'tokens', label: 'Itens na mesa', width: 100, align: 'right' as const, value: (i: ContentItem) => i.row.tokenCount ?? 0 }] : []),
  { key: 'createdAt', label: 'Criado em', width: 140, value: i => (i.row.createdAt ? new Date(i.row.createdAt) : null), format: i => formatWhen(i.row.createdAt) },
  { key: 'tags', label: 'Tags', width: 160, value: i => (i.row.tags ?? []).join(', ') },
])
const sort = ref<ListViewSort | null>(null)
const view = ref<'thumbs' | 'details'>('thumbs')
const selected = ref<string | number | null>(null)
const selectedRow = computed(() => items.value.find(i => i.id === selected.value)?.row ?? null)
const total = computed(() => data.value?.total ?? 0)
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

function openImage(row: ContentRow | null = selectedRow.value) {
  const src = row?.fullImage || row?.image
  if (!row || !src) return
  desktop.openApp('image-viewer', { src, name: row.name }, { title: `${row.name} - Visualizador de imagens` })
}

function openOwner(row: ContentRow | null = selectedRow.value) {
  if (row) desktop.openApp('admin-user', { userId: row.userId }, { title: `Propriedades de ${row.ownerName}` })
}

async function remove(row: ContentRow | null = selectedRow.value) {
  if (!row) return
  const k = kindInfo.value
  const cascade = kind.value === 'scenarios' ? '\nAs cenas que usam este cenário também serão excluídas.' : ''
  const room = kind.value === 'rooms' ? '\nQuem estiver na sala será desconectado.' : ''
  const values = await admin.prompt<{ reason: string; notify: boolean }>({
    title: `Excluir ${k.singular}`,
    icon: 'warning',
    message: `Excluir ${k.singular} "${row.name}" de ${row.ownerName} (${row.ownerEmail})? Não há como desfazer.${cascade}${room}`,
    fields: [
      { key: 'reason', type: 'textarea', label: 'Motivo (vai para o log e, se marcado, para o dono):', required: true, maxlength: 500 },
      { key: 'notify', type: 'checkbox', label: 'Avisar o dono por e-mail', value: true },
    ],
    okLabel: 'Excluir',
    ownerId: win.id,
  })
  if (!values) return
  const result = await admin.call(
    () => $fetch<{ notified: boolean }>(`/api/v1/admin/content/${kind.value}/${row.id}`, { method: 'DELETE', body: values }),
    'Não foi possível excluir o item.',
  )
  if (!result) return
  selected.value = null
  admin.bump()
  if (values.notify && !result.notified) {
    await dialog.alert('O item foi excluído, mas o e-mail para o dono não pôde ser enviado.', { title: 'Moderação', icon: 'warning' })
  }
}

async function closeRoom(row: ContentRow | null = selectedRow.value) {
  if (!row || kind.value !== 'rooms' || !row.isOpen) return
  const values = await admin.prompt<{ reason: string }>({
    title: 'Fechar sala',
    icon: 'question',
    message: `Fechar a sala "${row.name}" [${row.code}]? Quem estiver nela é desconectado; o mestre pode reabri-la.`,
    fields: [{ key: 'reason', type: 'textarea', label: 'Motivo (fica no log de auditoria):', required: true, maxlength: 500 }],
    okLabel: 'Fechar sala',
    ownerId: win.id,
  })
  if (!values) return
  const ok = await admin.call(() => $fetch(`/api/v1/admin/content/rooms/${row.id}/close`, { method: 'POST', body: values }), 'Não foi possível fechar a sala.')
  if (ok !== null) admin.bump()
}

function itemActions(row: ContentRow | null): MenuItemDef[] {
  return [
    { id: 'ver', label: '&Ver imagem', icon: 'image', default: true, disabled: !row?.image, action: () => openImage(row) },
    { id: 'dono', label: 'Propriedades do &dono', icon: 'user', disabled: !row, action: () => openOwner(row) },
    ...(kind.value === 'rooms'
      ? [{ id: 'fechar-sala', label: '&Fechar sala…', icon: 'lock' as IconName, disabled: !row?.isOpen, action: () => closeRoom(row) }]
      : []),
    { type: 'separator' },
    { id: 'excluir', label: 'E&xcluir…', icon: 'delete', shortcut: 'Del', disabled: !row, action: () => remove(row) },
  ]
}

const menus = computed<MenuDef[]>(() => [
  {
    id: 'arquivo',
    label: '&Arquivo',
    items: [...itemActions(selectedRow.value), { type: 'separator' }, { id: 'fechar', label: 'Fe&char', action: () => win.close() }],
  },
  {
    id: 'exibir',
    label: 'E&xibir',
    items: [
      ...KINDS.map(k => ({ id: `k-${k.id}`, type: 'radio' as const, label: k.label, checked: kind.value === k.id, action: () => { kind.value = k.id } })),
      { type: 'separator' },
      { id: 'v-thumbs', type: 'radio', label: '&Miniaturas', checked: view.value === 'thumbs', action: () => { view.value = 'thumbs' } },
      { id: 'v-details', type: 'radio', label: '&Detalhes', checked: view.value === 'details', action: () => { view.value = 'details' } },
      { type: 'separator' },
      { id: 'atualizar', label: 'A&tualizar', icon: 'refresh', shortcut: 'F5', action: () => refresh() },
    ],
  },
  {
    id: 'ajuda',
    label: 'Aj&uda',
    items: [{ id: 'ajuda-admin', label: '&Ajuda sobre a Administração', icon: 'help', shortcut: 'F1', action: () => desktop.openHelp('administracao') }],
  },
])
win.setMenus(menus.value)
watch(menus, m => win.setMenus(m))
win.shortcuts({ f5: () => refresh(), delete: () => remove() })

const ctx = reactive({ open: false, x: 0, y: 0, viaKeyboard: false })
function openContext(id: number, x: number, y: number, viaKeyboard = false) {
  selected.value = id
  Object.assign(ctx, { open: true, x, y, viaKeyboard })
}
function onListContext(payload: { item: ListViewItem; x: number; y: number; viaKeyboard: boolean }) {
  openContext(Number(payload.item.id), payload.x, payload.y, payload.viaKeyboard)
}

const searchId = useId()
const kindId = useId()
const statusText = computed(() => (pending.value && !data.value ? 'Carregando…' : `${total.value} ${kindInfo.value.label.toLowerCase()}`))
</script>

<template>
  <div class="admin-window">
    <UiToolbar class="admin-toolbar" label="Ferramentas de Moderação">
      <label :for="kindId" class="admin-label">Tipo:</label>
      <select :id="kindId" v-model="kind" class="admin-select" data-test="admin-content-kind">
        <option v-for="k in KINDS" :key="k.id" :value="k.id">{{ k.label }}</option>
      </select>
      <UiToolbarSeparator />
      <UiToolbarButton label="Ver" icon="image" show-label :disabled="!selectedRow?.image" @click="openImage()" />
      <UiToolbarButton label="Dono" icon="user" show-label :disabled="!selectedRow" @click="openOwner()" />
      <UiToolbarButton label="Excluir" icon="delete" show-label :disabled="!selectedRow" data-test="admin-content-delete" @click="remove()" />
      <UiToolbarSeparator />
      <UiToolbarButton label="Miniaturas" icon="view-icons" :pressed="view === 'thumbs'" @click="view = 'thumbs'" />
      <UiToolbarButton label="Detalhes" icon="view-details" :pressed="view === 'details'" @click="view = 'details'" />
      <UiToolbarButton label="Atualizar" icon="refresh" @click="refresh()" />
      <UiToolbarSeparator />
      <label :for="searchId" class="admin-label">Procurar:</label>
      <input :id="searchId" v-model="search" type="search" class="admin-search" placeholder="Nome, dono ou código">
    </UiToolbar>

    <div class="admin-body">
      <AppsAdminSidebar :title="userName ? `${kindInfo.label} de ${userName}` : kindInfo.label" :icon="kindInfo.icon">
        <template v-if="selectedRow">
          <div v-if="selectedRow.image" class="preview-image">
            <img :src="selectedRow.image" :alt="`Imagem de ${selectedRow.name}`">
          </div>
          <p><strong>{{ selectedRow.name }}</strong></p>
          <dl>
            <dt>Dono:</dt>
            <dd>{{ selectedRow.ownerName }}<br>{{ selectedRow.ownerEmail }}</dd>
            <template v-if="selectedRow.code">
              <dt>Código:</dt>
              <dd>{{ selectedRow.code }} ({{ selectedRow.isOpen ? 'aberta' : 'fechada' }}{{ selectedRow.hasPassword ? ', com senha' : '' }})</dd>
            </template>
            <template v-if="selectedRow.width">
              <dt>Tamanho:</dt>
              <dd>{{ selectedRow.width }} x {{ selectedRow.height }} px</dd>
            </template>
            <dt>Criado em:</dt>
            <dd>{{ formatWhen(selectedRow.createdAt) }}</dd>
            <template v-if="selectedRow.tags?.length">
              <dt>Tags:</dt>
              <dd>{{ selectedRow.tags.join(', ') }}</dd>
            </template>
          </dl>
        </template>
        <template v-else>
          <p>{{ userName ? `Conteúdo de ${userName}.` : 'Conteúdo de todos os usuários, mais recente primeiro.' }}</p>
          <p>Selecione um item para ver os detalhes. Excluir pede um motivo, que fica no Log de auditoria.</p>
        </template>
      </AppsAdminSidebar>

      <div
        v-if="view === 'thumbs'"
        class="thumbs"
        role="listbox"
        :aria-label="kindInfo.label"
        data-test="admin-content-thumbs"
      >
        <p v-if="!items.length" class="thumbs-empty">{{ pending ? 'Carregando…' : 'Nenhum item.' }}</p>
        <button
          v-for="item in items"
          :key="item.id"
          type="button"
          role="option"
          class="thumb"
          :class="{ selected: item.id === selected }"
          :aria-selected="item.id === selected"
          :title="`${item.row.name} - ${item.row.ownerName}`"
          @click="selected = item.id"
          @dblclick="openImage(item.row)"
          @contextmenu.prevent="openContext(item.row.id, $event.clientX, $event.clientY)"
        >
          <span class="thumb-img">
            <img v-if="item.row.image" :src="item.row.image" alt="" loading="lazy">
            <UiIcon v-else :name="kindInfo.icon" :size="32" />
          </span>
          <span class="thumb-name">{{ item.row.name }}</span>
          <span class="thumb-owner">{{ item.row.ownerName }}</span>
        </button>
      </div>
      <UiListView
        v-else
        v-model:selected="selected"
        v-model:sort="sort"
        class="admin-list"
        :items="items"
        :columns="columns"
        view="details"
        :label="kindInfo.label"
        :empty-text="pending ? 'Carregando…' : 'Nenhum item.'"
        @open="openImage(($event as ContentItem).row)"
        @delete="remove(($event as ContentItem).row)"
        @context="onListContext"
      />
    </div>

    <div v-if="pageCount > 1" class="admin-pager">
      <button type="button" :disabled="page <= 1" @click="page--">&lt; Anterior</button>
      <span>Página {{ page }} de {{ pageCount }}</span>
      <button type="button" :disabled="page >= pageCount" @click="page++">Próxima &gt;</button>
    </div>

    <UiStatusBar>
      <UiStatusField grow>{{ statusText }}</UiStatusField>
      <UiStatusField grow>{{ selectedRow ? `${selectedRow.name} - ${selectedRow.ownerEmail}` : '' }}</UiStatusField>
    </UiStatusBar>

    <UiContextMenu
      :open="ctx.open"
      :x="ctx.x"
      :y="ctx.y"
      :via-keyboard="ctx.viaKeyboard"
      :items="itemActions(selectedRow)"
      :label="selectedRow?.name"
      @close="ctx.open = false"
    />
  </div>
</template>

<style scoped src="../../../assets/css/admin.css"></style>
<style scoped>
.thumbs {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  align-content: start;
  gap: var(--sp-2);
  padding: var(--sp-2);
  overflow: auto;
  min-height: 0;
  background: var(--c-window);
  box-shadow: var(--bevel-thin-sunken);
}
.thumbs-empty {
  grid-column: 1 / -1;
  margin: var(--sp-2);
}
.thumb {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
  min-height: 0;
  padding: var(--sp-1);
  background: transparent;
  box-shadow: none;
  border: 1px dotted transparent;
  text-align: center;
}
.thumb:focus-visible {
  border-color: var(--c-text);
  outline: none;
}
.thumb-img {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
  background: repeating-conic-gradient(#e0e0e0 0 25%, var(--c-window) 0 50%) 0 0 / 16px 16px;
  box-shadow: var(--bevel-thin-sunken);
}
.thumb-img img {
  max-width: 94px;
  max-height: 94px;
  object-fit: contain;
}
.thumb-name,
.thumb-owner {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.thumb-owner {
  color: var(--c-text-disabled);
}
.thumb.selected .thumb-name {
  background: var(--c-selection);
  color: var(--c-selection-text);
}
</style>
