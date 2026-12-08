<script setup lang="ts">
/** Administração > Log de auditoria: tudo o que os administradores fizeram (somente leitura). */
import type { ListViewColumn, ListViewItem, ListViewSort } from '~/utils/listView'
import type { MenuDef } from '~/utils/menu'
import { formatWhen, useAdmin } from '~~/composables/useAdmin'
import { useDesktop } from '~~/composables/useDesktop'
import { useWindow } from '~~/composables/useWindow'

interface AuditRow {
  id: number
  adminId: string | null
  adminName: string
  action: string
  targetType: string | null
  targetId: string | null
  targetLabel: string | null
  details: Record<string, unknown> | null
  createdAt: string
}

const ACTION_LABEL: Record<string, string> = {
  'user.role': 'Mudou o papel',
  'user.ban': 'Suspendeu conta',
  'user.unban': 'Reativou conta',
  'user.revoke-sessions': 'Encerrou sessões',
  'user.verify-email': 'Confirmou e-mail',
  'user.resend-verification': 'Reenviou confirmação',
  'user.reset-password': 'Pediu redefinição de senha',
  'user.delete': 'Excluiu conta',
  'content.delete': 'Excluiu conteúdo',
  'room.close': 'Fechou sala',
  'report.update': 'Tratou denúncia',
  'mail.send': 'Enviou e-mail',
  'announcement.create': 'Criou aviso',
  'announcement.update': 'Alterou aviso',
  'announcement.delete': 'Excluiu aviso',
  'flags.update': 'Mudou chaves do sistema',
}
const FILTERS = [
  { value: '', label: 'Todas as ações' },
  { value: 'user.', label: 'Contas' },
  { value: 'content.delete', label: 'Conteúdo excluído' },
  { value: 'room.close', label: 'Salas fechadas' },
  { value: 'report.update', label: 'Denúncias' },
  { value: 'mail.send', label: 'E-mails' },
  { value: 'announcement.', label: 'Avisos' },
  { value: 'flags.update', label: 'Configuração do Sistema (chaves)' },
]

const win = useWindow()
const desktop = useDesktop()
const admin = useAdmin()

const PAGE_SIZE = 200
const action = ref('')
const page = ref(1)
const search = ref('')
const debouncedSearch = ref('')
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (v) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { debouncedSearch.value = v; page.value = 1 }, 300)
})
watch(action, () => { page.value = 1 })

const { data, pending, refresh } = useAsyncData(
  `admin:audit:${win.id}`,
  () => $fetch<{ items: AuditRow[]; total: number }>('/api/v1/admin/audit', {
    query: { action: action.value || undefined, q: debouncedSearch.value || undefined, page: page.value, pageSize: PAGE_SIZE },
  }),
  { watch: [action, debouncedSearch, page], server: false },
)
watch(admin.revision, () => refresh())

type AuditItem = ListViewItem & { row: AuditRow }
const items = computed<AuditItem[]>(() => (data.value?.items ?? []).map(row => ({
  id: row.id,
  name: ACTION_LABEL[row.action] ?? row.action,
  icon: 'log',
  row,
})))
const columns: ListViewColumn<AuditItem>[] = [
  { key: 'createdAt', label: 'Data', width: 140, value: i => new Date(i.row.createdAt), format: i => formatWhen(i.row.createdAt) },
  { key: 'name', label: 'Ação', width: 190 },
  { key: 'target', label: 'Alvo', width: 280, value: i => i.row.targetLabel ?? '' },
  { key: 'admin', label: 'Administrador', width: 220, value: i => i.row.adminName },
]
const sort = ref<ListViewSort | null>({ key: 'createdAt', dir: 'desc' })
const selected = ref<string | number | null>(null)
const selectedRow = computed(() => items.value.find(i => i.id === selected.value)?.row ?? null)
const total = computed(() => data.value?.total ?? 0)
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

/** Detalhes legíveis (chave: valor), sem o corpo de e-mails longos. */
function detailLines(details: Record<string, unknown> | null): [string, string][] {
  if (!details) return []
  return Object.entries(details).map(([k, v]) => {
    let text: string
    if (v == null) text = '-'
    else if (typeof v === 'object') text = JSON.stringify(v)
    else text = String(v)
    return [k, text.length > 400 ? `${text.slice(0, 400)}…` : text]
  })
}

const menus = computed<MenuDef[]>(() => [
  {
    id: 'arquivo',
    label: '&Arquivo',
    items: [
      { id: 'alvo', label: 'Propriedades do &usuário', icon: 'user', disabled: selectedRow.value?.targetType !== 'user', action: () => openTarget() },
      { type: 'separator' },
      { id: 'fechar', label: 'Fe&char', action: () => win.close() },
    ],
  },
  {
    id: 'exibir',
    label: 'E&xibir',
    items: [
      ...FILTERS.map(f => ({ id: `f-${f.value || 'all'}`, type: 'radio' as const, label: f.label, checked: action.value === f.value, action: () => { action.value = f.value } })),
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

function openTarget(row = selectedRow.value) {
  if (row?.targetType === 'user' && row.targetId && row.action !== 'user.delete') {
    desktop.openApp('admin-user', { userId: row.targetId }, { title: `Propriedades: ${row.targetLabel}` })
  }
}

const searchId = useId()
const actionId = useId()
</script>

<template>
  <div class="admin-window">
    <UiToolbar class="admin-toolbar" label="Ferramentas do Log de auditoria">
      <label :for="actionId" class="admin-label">Mostrar:</label>
      <select :id="actionId" v-model="action" class="admin-select">
        <option v-for="f in FILTERS" :key="f.value" :value="f.value">{{ f.label }}</option>
      </select>
      <label :for="searchId" class="admin-label">Procurar:</label>
      <input :id="searchId" v-model="search" type="search" class="admin-search" placeholder="Alvo ou administrador">
      <UiToolbarButton label="Atualizar" icon="refresh" @click="refresh()" />
    </UiToolbar>

    <div class="admin-body">
      <AppsAdminSidebar title="Log de auditoria" icon="log">
        <template v-if="selectedRow">
          <p><strong>{{ ACTION_LABEL[selectedRow.action] ?? selectedRow.action }}</strong></p>
          <dl>
            <dt>Quando:</dt>
            <dd>{{ formatWhen(selectedRow.createdAt) }}</dd>
            <dt>Administrador:</dt>
            <dd>{{ selectedRow.adminName }}</dd>
            <template v-if="selectedRow.targetLabel">
              <dt>Alvo:</dt>
              <dd>{{ selectedRow.targetLabel }}</dd>
            </template>
            <template v-for="[k, v] in detailLines(selectedRow.details)" :key="k">
              <dt>{{ k }}:</dt>
              <dd class="detail">{{ v }}</dd>
            </template>
          </dl>
        </template>
        <template v-else>
          <p>Toda ação de administrador que altera algo fica registrada aqui. O registro não pode ser alterado nem apagado pelo aplicativo.</p>
        </template>
      </AppsAdminSidebar>

      <UiListView
        v-model:selected="selected"
        v-model:sort="sort"
        class="admin-list"
        :items="items"
        :columns="columns"
        view="details"
        label="Log de auditoria"
        :empty-text="pending ? 'Carregando…' : 'Nenhum registro.'"
        @open="openTarget(($event as AuditItem).row)"
      />
    </div>

    <div v-if="pageCount > 1" class="admin-pager">
      <button type="button" :disabled="page <= 1" @click="page--">&lt; Anterior</button>
      <span>Página {{ page }} de {{ pageCount }}</span>
      <button type="button" :disabled="page >= pageCount" @click="page++">Próxima &gt;</button>
    </div>

    <UiStatusBar>
      <UiStatusField grow>{{ total }} registro(s)</UiStatusField>
    </UiStatusBar>
  </div>
</template>

<style scoped src="../../../assets/css/admin.css"></style>
<style scoped>
.detail {
  white-space: pre-wrap;
  font-family: var(--font-mono);
}
</style>
