<script setup lang="ts">
/**
 * Administração > Usuários: lista de contas com busca e filtros, e as ações de conta
 * (useAdminUserActions). Em modo seletor (`mode: 'pick'`, aberto pelo app de E-mail) entrega a
 * conta escolhida a quem abriu.
 */
import type { ListViewColumn, ListViewItem, ListViewSort } from '~/utils/listView'
import type { MenuDef, MenuItemDef } from '~/utils/menu'
import { formatWhen, useAdmin } from '~~/composables/useAdmin'
import { accountStatus, useAdminUserActions, type AdminUserRef } from '~~/composables/useAdminUserActions'
import { useDesktop } from '~~/composables/useDesktop'
import { useWindow } from '~~/composables/useWindow'
import { useWindowManager } from '~~/composables/useWindowManager'

const props = withDefaults(defineProps<{ mode?: 'browse' | 'pick'; confirmLabel?: string }>(), { mode: 'browse', confirmLabel: 'Adicionar' })

interface AdminUserRow extends AdminUserRef {
  emailVerified: boolean
  banReason: string | null
  banExpires: string | null
  createdAt: string
  itemCount: number
  lastSeen: string | null
}

const win = useWindow()
const wm = useWindowManager()
const desktop = useDesktop()
const admin = useAdmin()
const actions = useAdminUserActions(win.id)
const isPick = computed(() => props.mode === 'pick')

const PAGE_SIZE = 200
const search = ref('')
const debouncedSearch = ref('')
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (v) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { debouncedSearch.value = v; page.value = 1 }, 300)
})
const filter = ref<'all' | 'admins' | 'banned' | 'unverified'>('all')
const page = ref(1)
watch(filter, () => { page.value = 1 })

const { data, pending, refresh } = useAsyncData(
  `admin:users:${win.id}`,
  () => $fetch<{ items: AdminUserRow[]; total: number }>('/api/v1/admin/users', {
    query: { q: debouncedSearch.value || undefined, filter: filter.value, page: page.value, pageSize: PAGE_SIZE },
  }),
  { watch: [debouncedSearch, filter, page], server: false },
)
watch(admin.revision, () => refresh())

type UserItem = ListViewItem & { row: AdminUserRow }
const items = computed<UserItem[]>(() => (data.value?.items ?? []).map(row => ({
  id: row.id,
  name: row.name,
  icon: row.role === 'admin' ? 'computer' : row.banned ? 'lock' : 'user',
  row,
})))
const columns: ListViewColumn<UserItem>[] = [
  { key: 'name', label: 'Nome', width: 180 },
  { key: 'email', label: 'E-mail', width: 220, value: i => i.row.email },
  { key: 'role', label: 'Papel', width: 110, value: i => (i.row.role === 'admin' ? 'Administrador' : 'Usuário') },
  { key: 'status', label: 'Situação', width: 170, value: i => accountStatus(i.row) },
  { key: 'items', label: 'Itens', width: 60, align: 'right', value: i => i.row.itemCount },
  { key: 'lastSeen', label: 'Último acesso', width: 140, value: i => (i.row.lastSeen ? new Date(i.row.lastSeen) : null), format: i => formatWhen(i.row.lastSeen) },
  { key: 'createdAt', label: 'Cadastro', width: 140, value: i => new Date(i.row.createdAt), format: i => formatWhen(i.row.createdAt) },
]
const sort = ref<ListViewSort | null>({ key: 'createdAt', dir: 'desc' })
const view = ref<'icons' | 'list' | 'details'>('details')
const selected = ref<string | number | null>(null)
const selectedRow = computed(() => items.value.find(i => i.id === selected.value)?.row ?? null)
const total = computed(() => data.value?.total ?? 0)
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

function confirmPick() {
  const u = selectedRow.value
  if (u) wm.resolvePick(win.id, { id: u.id, name: u.name, email: u.email })
}

function onOpen(item: ListViewItem) {
  const row = (item as UserItem).row
  if (isPick.value) wm.resolvePick(win.id, { id: row.id, name: row.name, email: row.email })
  else actions.openProperties(row)
}

const selfId = computed(() => desktop.user.value?.id)

function accountItems(u: AdminUserRow | null): MenuItemDef[] {
  const none = !u
  const isSelf = u?.id === selfId.value
  const isAdmin = u?.role === 'admin'
  return [
    { id: 'props', label: '&Propriedades', icon: 'properties', shortcut: 'Alt+Enter', disabled: none, action: () => u && actions.openProperties(u) },
    { id: 'conteudo', label: '&Ver conteúdo', icon: 'image', disabled: none, action: () => u && actions.viewContent(u) },
    { id: 'email', label: 'Enviar &e-mail…', icon: 'mail', disabled: none, action: () => u && actions.sendMail(u) },
    { type: 'separator' },
    u?.banned
      ? { id: 'reativar', label: '&Reativar conta…', disabled: none, action: () => u && actions.unban(u) }
      : { id: 'suspender', label: '&Suspender conta…', icon: 'lock', disabled: none || isSelf || isAdmin, action: () => u && actions.ban(u) },
    { id: 'sessoes', label: 'E&ncerrar sessões…', icon: 'logoff', disabled: none || isSelf, action: () => u && actions.revokeSessions(u) },
    { id: 'senha', label: 'Enviar e-mail de redefinir &senha…', icon: 'password', disabled: none, action: () => u && actions.resetPassword(u) },
    { id: 'confirmar', label: '&Marcar e-mail como confirmado…', disabled: none || u?.emailVerified, action: () => u && actions.verifyEmail(u) },
    { id: 'reenviar', label: 'Reen&viar e-mail de confirmação', disabled: none || u?.emailVerified, action: () => u && actions.resendVerification(u) },
    { type: 'separator' },
    isAdmin
      ? { id: 'rebaixar', label: 'Remover papel de &administrador…', disabled: none || isSelf, action: () => u && actions.setRole(u, 'user') }
      : { id: 'promover', label: 'Tornar &administrador…', icon: 'computer', disabled: none || Boolean(u?.banned), action: () => u && actions.setRole(u, 'admin') },
    { id: 'excluir', label: 'E&xcluir conta…', icon: 'delete', disabled: none || isSelf || isAdmin, action: () => u && actions.remove(u) },
  ]
}

const menus = computed<MenuDef[]>(() => [
  {
    id: 'arquivo',
    label: '&Arquivo',
    items: isPick.value
      ? [{ id: 'fechar', label: '&Cancelar', action: () => win.close() }]
      : [...accountItems(selectedRow.value), { type: 'separator' }, { id: 'fechar', label: '&Fechar', action: () => win.close() }],
  },
  {
    id: 'exibir',
    label: 'E&xibir',
    items: [
      { id: 'f-todos', type: 'radio', label: '&Todos', checked: filter.value === 'all', action: () => { filter.value = 'all' } },
      { id: 'f-admins', type: 'radio', label: '&Administradores', checked: filter.value === 'admins', action: () => { filter.value = 'admins' } },
      { id: 'f-banidos', type: 'radio', label: '&Suspensos', checked: filter.value === 'banned', action: () => { filter.value = 'banned' } },
      { id: 'f-naoconf', type: 'radio', label: 'E-mail &não confirmado', checked: filter.value === 'unverified', action: () => { filter.value = 'unverified' } },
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
win.shortcuts({ f5: () => refresh() })

const ctx = reactive({ open: false, x: 0, y: 0, viaKeyboard: false })
function onContext(payload: { item: ListViewItem; x: number; y: number; viaKeyboard: boolean }) {
  if (isPick.value) return
  selected.value = payload.item.id
  Object.assign(ctx, { open: true, x: payload.x, y: payload.y, viaKeyboard: payload.viaKeyboard })
}

const searchId = useId()
const filterId = useId()
const statusText = computed(() => (pending.value && !data.value ? 'Carregando…' : `${total.value} conta(s)`))
</script>

<template>
  <div class="admin-window">
    <UiToolbar class="admin-toolbar" label="Ferramentas de Usuários">
      <template v-if="!isPick">
        <UiToolbarButton label="Propriedades" icon="properties" show-label :disabled="!selectedRow" @click="selectedRow && actions.openProperties(selectedRow)" />
        <UiToolbarButton label="Conteúdo" icon="image" show-label :disabled="!selectedRow" @click="selectedRow && actions.viewContent(selectedRow)" />
        <UiToolbarButton label="E-mail" icon="mail" show-label :disabled="!selectedRow" @click="selectedRow && actions.sendMail(selectedRow)" />
        <UiToolbarSeparator />
      </template>
      <UiToolbarButton label="Atualizar" icon="refresh" @click="refresh()" />
      <UiToolbarSeparator />
      <label :for="searchId" class="admin-label">Procurar:</label>
      <input :id="searchId" v-model="search" type="search" class="admin-search" placeholder="Nome ou e-mail" data-test="admin-users-search">
      <label :for="filterId" class="admin-label">Mostrar:</label>
      <select :id="filterId" v-model="filter" class="admin-select">
        <option value="all">Todos</option>
        <option value="admins">Administradores</option>
        <option value="banned">Suspensos</option>
        <option value="unverified">E-mail não confirmado</option>
      </select>
    </UiToolbar>

    <div class="admin-body">
      <AppsAdminSidebar title="Usuários" icon="users">
        <template v-if="selectedRow">
          <p><strong>{{ selectedRow.name }}</strong></p>
          <dl>
            <dt>E-mail:</dt>
            <dd>{{ selectedRow.email }}</dd>
            <dt>Papel:</dt>
            <dd>{{ selectedRow.role === 'admin' ? 'Administrador' : 'Usuário' }}</dd>
            <dt>Situação:</dt>
            <dd>{{ accountStatus(selectedRow) }}</dd>
            <template v-if="selectedRow.banned && selectedRow.banReason">
              <dt>Motivo da suspensão:</dt>
              <dd>{{ selectedRow.banReason }}</dd>
            </template>
            <dt>Itens:</dt>
            <dd>{{ selectedRow.itemCount }}</dd>
            <dt>Último acesso:</dt>
            <dd>{{ formatWhen(selectedRow.lastSeen) }}</dd>
            <dt>Cadastro:</dt>
            <dd>{{ formatWhen(selectedRow.createdAt) }}</dd>
          </dl>
        </template>
        <template v-else>
          <p>Contas cadastradas no VTT 98 SE.</p>
          <p>{{ isPick ? `Selecione uma conta e clique em "${confirmLabel}".` : 'Selecione uma conta para ver os detalhes. Clique com o botão direito para as ações.' }}</p>
        </template>
      </AppsAdminSidebar>

      <UiListView
        v-model:selected="selected"
        v-model:sort="sort"
        class="admin-list"
        data-test="admin-users-list"
        :items="items"
        :columns="columns"
        :view="view"
        label="Usuários"
        :empty-text="pending ? 'Carregando…' : 'Nenhuma conta encontrada.'"
        @open="onOpen"
        @properties="!isPick && actions.openProperties(($event as UserItem).row)"
        @context="onContext"
      />
    </div>

    <div v-if="pageCount > 1" class="admin-pager">
      <button type="button" :disabled="page <= 1" @click="page--">&lt; Anterior</button>
      <span>Página {{ page }} de {{ pageCount }}</span>
      <button type="button" :disabled="page >= pageCount" @click="page++">Próxima &gt;</button>
    </div>

    <div v-if="isPick" class="admin-pickbar">
      <button type="button" class="default" :disabled="!selectedRow" data-test="admin-users-pick" @click="confirmPick">{{ confirmLabel }}</button>
      <button type="button" @click="win.close()">Cancelar</button>
    </div>

    <UiStatusBar>
      <UiStatusField grow>{{ statusText }}</UiStatusField>
      <UiStatusField grow>{{ selectedRow?.email ?? '' }}</UiStatusField>
    </UiStatusBar>

    <UiContextMenu
      :open="ctx.open"
      :x="ctx.x"
      :y="ctx.y"
      :via-keyboard="ctx.viaKeyboard"
      :items="accountItems(selectedRow)"
      :label="selectedRow?.name"
      @close="ctx.open = false"
    />
  </div>
</template>

<style scoped src="../../../assets/css/admin.css"></style>
