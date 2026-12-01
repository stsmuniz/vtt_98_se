<script setup lang="ts">
/**
 * Administração > Avisos: avisos do sistema mostrados a quem entra (vigentes, agendados e
 * encerrados). Novo/Editar abrem AdminAnnouncementFormApp.
 */
import type { ListViewColumn, ListViewItem, ListViewSort } from '~/utils/listView'
import type { MenuDef } from '~/utils/menu'
import { formatWhen, useAdmin } from '~~/composables/useAdmin'
import { useDesktop } from '~~/composables/useDesktop'
import { useDialog } from '~~/composables/useDialog'
import { useWindow } from '~~/composables/useWindow'

interface AnnouncementRow {
  id: number
  title: string
  body: string
  severity: 'info' | 'warning'
  startsAt: string
  endsAt: string | null
  createdAt: string
  createdByName: string | null
}

const win = useWindow()
const desktop = useDesktop()
const dialog = useDialog()
const admin = useAdmin()

const { data, pending, refresh } = useAsyncData(
  `admin:announcements:${win.id}`,
  () => $fetch<AnnouncementRow[]>('/api/v1/admin/announcements'),
  { server: false },
)
watch(admin.revision, () => refresh())

function situation(a: AnnouncementRow): string {
  const now = Date.now()
  if (new Date(a.startsAt).getTime() > now) return 'Agendado'
  if (a.endsAt && new Date(a.endsAt).getTime() <= now) return 'Encerrado'
  return 'Vigente'
}

type AnnItem = ListViewItem & { row: AnnouncementRow }
const items = computed<AnnItem[]>(() => (data.value ?? []).map(row => ({ id: row.id, name: row.title, icon: row.severity === 'warning' ? 'warning' : 'info', row })))
const columns: ListViewColumn<AnnItem>[] = [
  { key: 'name', label: 'Título', width: 240 },
  { key: 'situation', label: 'Situação', width: 100, value: i => situation(i.row) },
  { key: 'severity', label: 'Tipo', width: 90, value: i => (i.row.severity === 'warning' ? 'Atenção' : 'Informação') },
  { key: 'startsAt', label: 'Início', width: 140, value: i => new Date(i.row.startsAt), format: i => formatWhen(i.row.startsAt) },
  { key: 'endsAt', label: 'Fim', width: 140, value: i => (i.row.endsAt ? new Date(i.row.endsAt) : null), format: i => (i.row.endsAt ? formatWhen(i.row.endsAt) : 'Sem fim') },
]
const sort = ref<ListViewSort | null>({ key: 'startsAt', dir: 'desc' })
const selected = ref<string | number | null>(null)
const selectedRow = computed(() => items.value.find(i => i.id === selected.value)?.row ?? null)

function openNew() {
  desktop.openApp('admin-announcement-form', {}, { title: 'Novo aviso' })
}
function openEdit(row = selectedRow.value) {
  if (row) desktop.openApp('admin-announcement-form', { announcementId: row.id, announcement: row }, { title: `Editar aviso: ${row.title}` })
}
async function endNow(row = selectedRow.value) {
  if (!row || situation(row) === 'Encerrado') return
  if (!await dialog.confirm(`Encerrar agora o aviso "${row.title}"? Ele deixa de aparecer para quem entrar.`, { title: 'Avisos', icon: 'question' })) return
  const ok = await admin.call(() => $fetch(`/api/v1/admin/announcements/${row.id}`, {
    method: 'PUT',
    body: { ...row, startsAt: new Date(Math.min(Date.now() - 1000, new Date(row.startsAt).getTime())).toISOString(), endsAt: new Date().toISOString() },
  }), 'Não foi possível encerrar o aviso.')
  if (ok !== null) admin.bump()
}
async function remove(row = selectedRow.value) {
  if (!row) return
  if (!await dialog.confirm(`Excluir o aviso "${row.title}"?`, { title: 'Avisos', icon: 'warning' })) return
  const ok = await admin.call(() => $fetch(`/api/v1/admin/announcements/${row.id}`, { method: 'DELETE' }), 'Não foi possível excluir o aviso.')
  if (ok !== null) {
    selected.value = null
    admin.bump()
  }
}

const menus = computed<MenuDef[]>(() => [
  {
    id: 'arquivo',
    label: '&Arquivo',
    items: [
      { id: 'novo', label: '&Novo aviso…', icon: 'new', action: openNew },
      { id: 'editar', label: '&Editar…', icon: 'edit', disabled: !selectedRow.value, action: () => openEdit() },
      { id: 'encerrar', label: 'Encerrar &agora…', disabled: !selectedRow.value || situation(selectedRow.value) === 'Encerrado', action: () => endNow() },
      { id: 'excluir', label: 'E&xcluir…', icon: 'delete', disabled: !selectedRow.value, action: () => remove() },
      { type: 'separator' },
      { id: 'fechar', label: 'Fe&char', action: () => win.close() },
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
</script>

<template>
  <div class="admin-window">
    <UiToolbar class="admin-toolbar" label="Ferramentas de Avisos">
      <UiToolbarButton label="Novo" icon="new" show-label data-test="admin-ann-new" @click="openNew" />
      <UiToolbarButton label="Editar" icon="edit" show-label :disabled="!selectedRow" @click="openEdit()" />
      <UiToolbarButton label="Excluir" icon="delete" show-label :disabled="!selectedRow" @click="remove()" />
      <UiToolbarSeparator />
      <UiToolbarButton label="Atualizar" icon="refresh" @click="refresh()" />
    </UiToolbar>

    <div class="admin-body">
      <AppsAdminSidebar title="Avisos do sistema" icon="info">
        <template v-if="selectedRow">
          <p><strong>{{ selectedRow.title }}</strong> ({{ situation(selectedRow) }})</p>
          <p class="body">{{ selectedRow.body }}</p>
          <dl>
            <dt>Criado por:</dt>
            <dd>{{ selectedRow.createdByName ?? '-' }} em {{ formatWhen(selectedRow.createdAt) }}</dd>
          </dl>
        </template>
        <template v-else>
          <p>Avisos vigentes aparecem numa caixa de mensagem para quem entra na área de trabalho (uma vez por navegador).</p>
          <p>Avisos de "Atenção" também aparecem para os visitantes das salas.</p>
        </template>
      </AppsAdminSidebar>

      <UiListView
        v-model:selected="selected"
        v-model:sort="sort"
        class="admin-list"
        :items="items"
        :columns="columns"
        view="details"
        label="Avisos"
        :empty-text="pending ? 'Carregando…' : 'Nenhum aviso.'"
        @open="openEdit(($event as AnnItem).row)"
        @delete="remove(($event as AnnItem).row)"
      />
    </div>

    <UiStatusBar>
      <UiStatusField grow>{{ items.length }} aviso(s)</UiStatusField>
    </UiStatusBar>
  </div>
</template>

<style scoped src="../../../assets/css/admin.css"></style>
<style scoped>
.body {
  white-space: pre-line;
}
</style>
