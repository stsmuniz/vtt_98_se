<script setup lang="ts">
/**
 * Administração > Denúncias: caixa de entrada das denúncias de salas e imagens (feitas por
 * usuários e visitantes na sala). Daqui o admin abre a imagem, o dono e a moderação, fecha a sala
 * e marca a denúncia como resolvida/descartada (com nota, no Log de auditoria).
 */
import type { ListViewColumn, ListViewItem, ListViewSort } from '~/utils/listView'
import type { MenuDef, MenuItemDef } from '~/utils/menu'
import { REPORT_REASON_LABEL, REPORT_STATUS_LABEL, REPORT_TARGET_LABEL, type ReportReason, type ReportStatus, type ReportTargetType } from '~~/lib/reports'
import { formatWhen, useAdmin } from '~~/composables/useAdmin'
import { useDesktop } from '~~/composables/useDesktop'
import { useWindow } from '~~/composables/useWindow'

interface ReportRow {
  id: number
  targetType: ReportTargetType
  roomCode: string | null
  imageUrl: string | null
  reason: ReportReason
  message: string | null
  reporterName: string | null
  reporterUserId: string | null
  status: ReportStatus
  resolutionNote: string | null
  resolvedAt: string | null
  createdAt: string
  targetUserId: string | null
  targetUserName: string | null
  targetUserEmail: string | null
  resolverName: string | null
  roomId: number | null
  roomName: string | null
  roomIsOpen: boolean | null
}

const win = useWindow()
const desktop = useDesktop()
const admin = useAdmin()

const status = ref<ReportStatus | 'all'>('open')
const { data, pending, refresh } = useAsyncData(
  `admin:reports:${win.id}`,
  () => $fetch<{ items: ReportRow[]; total: number; open: number }>('/api/v1/admin/reports', { query: { status: status.value, pageSize: 200 } }),
  { watch: [status], server: false },
)
watch(admin.revision, () => refresh())

type ReportItem = ListViewItem & { row: ReportRow }
const items = computed<ReportItem[]>(() => (data.value?.items ?? []).map(row => ({
  id: row.id,
  name: `#${row.id} ${REPORT_TARGET_LABEL[row.targetType]}${row.roomName ? `: ${row.roomName}` : ''}`,
  icon: row.status === 'open' ? 'warning' : 'info',
  row,
})))
const columns: ListViewColumn<ReportItem>[] = [
  { key: 'name', label: 'Denúncia', width: 220 },
  { key: 'reason', label: 'Motivo', width: 150, value: i => REPORT_REASON_LABEL[i.row.reason] },
  { key: 'target', label: 'Denunciado', width: 200, value: i => i.row.targetUserEmail ?? '-' },
  { key: 'reporter', label: 'Quem denunciou', width: 150, value: i => i.row.reporterName ?? 'Anônimo' },
  { key: 'status', label: 'Situação', width: 100, value: i => REPORT_STATUS_LABEL[i.row.status] },
  { key: 'createdAt', label: 'Data', width: 140, value: i => new Date(i.row.createdAt), format: i => formatWhen(i.row.createdAt) },
]
const sort = ref<ListViewSort | null>({ key: 'createdAt', dir: 'desc' })
const selected = ref<string | number | null>(null)
const selectedRow = computed(() => items.value.find(i => i.id === selected.value)?.row ?? null)

function openImage(row = selectedRow.value) {
  if (row?.imageUrl) desktop.openApp('image-viewer', { src: row.imageUrl, name: `Denúncia #${row.id}` }, { title: `Denúncia #${row.id} - Visualizador de imagens` })
}
function openOwner(row = selectedRow.value) {
  if (row?.targetUserId) desktop.openApp('admin-user', { userId: row.targetUserId }, { title: `Propriedades de ${row.targetUserName}` })
}
function openModeration(row = selectedRow.value) {
  if (row?.targetUserId) desktop.openApp('admin-content', { userId: row.targetUserId, userName: row.targetUserName, kind: 'rooms' })
}

async function closeRoom(row = selectedRow.value) {
  if (!row?.roomId || !row.roomIsOpen) return
  const values = await admin.prompt<{ reason: string }>({
    title: 'Fechar sala',
    icon: 'question',
    message: `Fechar a sala "${row.roomName}" [${row.roomCode}]? Quem estiver nela é desconectado; o mestre pode reabri-la.`,
    fields: [{ key: 'reason', type: 'textarea', label: 'Motivo (fica no log de auditoria):', required: true, maxlength: 500, value: `Denúncia #${row.id}` }],
    okLabel: 'Fechar sala',
    ownerId: win.id,
  })
  if (!values) return
  const ok = await admin.call(() => $fetch(`/api/v1/admin/content/rooms/${row.roomId}/close`, { method: 'POST', body: values }), 'Não foi possível fechar a sala.')
  if (ok !== null) admin.bump()
}

async function setStatus(next: ReportStatus, row = selectedRow.value) {
  if (!row) return
  let note = ''
  if (next !== 'open') {
    const values = await admin.prompt<{ note: string }>({
      title: next === 'resolved' ? 'Resolver denúncia' : 'Descartar denúncia',
      icon: 'question',
      message: next === 'resolved' ? 'O que foi feito? (opcional)' : 'Por que a denúncia foi descartada? (opcional)',
      fields: [{ key: 'note', type: 'textarea', label: 'Nota:', maxlength: 1000 }],
      okLabel: next === 'resolved' ? 'Resolver' : 'Descartar',
      ownerId: win.id,
    })
    if (!values) return
    note = values.note
  }
  const ok = await admin.call(() => $fetch(`/api/v1/admin/reports/${row.id}`, { method: 'PATCH', body: { status: next, note } }), 'Não foi possível atualizar a denúncia.')
  if (ok !== null) admin.bump()
}

function itemActions(row: ReportRow | null): MenuItemDef[] {
  return [
    { id: 'imagem', label: 'Ver &imagem', icon: 'image', default: Boolean(row?.imageUrl), disabled: !row?.imageUrl, action: () => openImage(row) },
    { id: 'dono', label: 'Propriedades do &denunciado', icon: 'user', disabled: !row?.targetUserId, action: () => openOwner(row) },
    { id: 'moderacao', label: '&Moderação do denunciado', icon: 'image', disabled: !row?.targetUserId, action: () => openModeration(row) },
    { id: 'fechar-sala', label: '&Fechar sala…', icon: 'lock', disabled: !row?.roomIsOpen, action: () => closeRoom(row) },
    { type: 'separator' },
    { id: 'resolver', label: '&Resolver…', disabled: !row || row.status === 'resolved', action: () => setStatus('resolved', row) },
    { id: 'descartar', label: 'De&scartar…', disabled: !row || row.status === 'dismissed', action: () => setStatus('dismissed', row) },
    { id: 'reabrir', label: 'Reabri&r', disabled: !row || row.status === 'open', action: () => setStatus('open', row) },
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
      { id: 's-open', type: 'radio', label: '&Abertas', checked: status.value === 'open', action: () => { status.value = 'open' } },
      { id: 's-resolved', type: 'radio', label: '&Resolvidas', checked: status.value === 'resolved', action: () => { status.value = 'resolved' } },
      { id: 's-dismissed', type: 'radio', label: '&Descartadas', checked: status.value === 'dismissed', action: () => { status.value = 'dismissed' } },
      { id: 's-all', type: 'radio', label: '&Todas', checked: status.value === 'all', action: () => { status.value = 'all' } },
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
  selected.value = payload.item.id
  Object.assign(ctx, { open: true, x: payload.x, y: payload.y, viaKeyboard: payload.viaKeyboard })
}

const statusId = useId()
const statusText = computed(() => (pending.value && !data.value ? 'Carregando…' : `${data.value?.total ?? 0} denúncia(s) · ${data.value?.open ?? 0} aberta(s)`))
</script>

<template>
  <div class="admin-window">
    <UiToolbar class="admin-toolbar" label="Ferramentas de Denúncias">
      <UiToolbarButton label="Imagem" icon="image" show-label :disabled="!selectedRow?.imageUrl" @click="openImage()" />
      <UiToolbarButton label="Denunciado" icon="user" show-label :disabled="!selectedRow?.targetUserId" @click="openOwner()" />
      <UiToolbarButton label="Fechar sala" icon="lock" show-label :disabled="!selectedRow?.roomIsOpen" @click="closeRoom()" />
      <UiToolbarSeparator />
      <UiToolbarButton label="Resolver" icon="save" show-label :disabled="!selectedRow || selectedRow.status === 'resolved'" @click="setStatus('resolved')" />
      <UiToolbarButton label="Descartar" icon="delete" show-label :disabled="!selectedRow || selectedRow.status === 'dismissed'" @click="setStatus('dismissed')" />
      <UiToolbarSeparator />
      <label :for="statusId" class="admin-label">Mostrar:</label>
      <select :id="statusId" v-model="status" class="admin-select" data-test="admin-reports-status">
        <option value="open">Abertas</option>
        <option value="resolved">Resolvidas</option>
        <option value="dismissed">Descartadas</option>
        <option value="all">Todas</option>
      </select>
      <UiToolbarButton label="Atualizar" icon="refresh" @click="refresh()" />
    </UiToolbar>

    <div class="admin-body">
      <AppsAdminSidebar title="Denúncias" icon="warning">
        <template v-if="selectedRow">
          <div v-if="selectedRow.imageUrl" class="preview-image">
            <img :src="selectedRow.imageUrl" alt="Imagem denunciada">
          </div>
          <p><strong>Denúncia #{{ selectedRow.id }}</strong> ({{ REPORT_STATUS_LABEL[selectedRow.status] }})</p>
          <dl>
            <dt>Motivo:</dt>
            <dd>{{ REPORT_REASON_LABEL[selectedRow.reason] }}</dd>
            <template v-if="selectedRow.message">
              <dt>Mensagem:</dt>
              <dd class="message">{{ selectedRow.message }}</dd>
            </template>
            <dt>Sala:</dt>
            <dd>{{ selectedRow.roomName ?? '(excluída)' }} [{{ selectedRow.roomCode }}]{{ selectedRow.roomId ? (selectedRow.roomIsOpen ? ' - aberta' : ' - fechada') : '' }}</dd>
            <dt>Denunciado:</dt>
            <dd>{{ selectedRow.targetUserName ?? '(conta excluída)' }}<br>{{ selectedRow.targetUserEmail ?? '' }}</dd>
            <dt>Quem denunciou:</dt>
            <dd>{{ selectedRow.reporterName ?? 'Anônimo' }}{{ selectedRow.reporterUserId ? ' (com conta)' : ' (visitante)' }}</dd>
            <dt>Data:</dt>
            <dd>{{ formatWhen(selectedRow.createdAt) }}</dd>
            <template v-if="selectedRow.status !== 'open'">
              <dt>Tratada por:</dt>
              <dd>{{ selectedRow.resolverName ?? '-' }} em {{ formatWhen(selectedRow.resolvedAt) }}</dd>
              <template v-if="selectedRow.resolutionNote">
                <dt>Nota:</dt>
                <dd class="message">{{ selectedRow.resolutionNote }}</dd>
              </template>
            </template>
          </dl>
        </template>
        <template v-else>
          <p>Denúncias enviadas por quem está numa sala (com ou sem conta).</p>
          <p>Selecione uma denúncia para ver os detalhes.</p>
        </template>
      </AppsAdminSidebar>

      <UiListView
        v-model:selected="selected"
        v-model:sort="sort"
        class="admin-list"
        data-test="admin-reports-list"
        :items="items"
        :columns="columns"
        view="details"
        label="Denúncias"
        :empty-text="pending ? 'Carregando…' : 'Nenhuma denúncia.'"
        @open="($event as ReportItem).row.imageUrl ? openImage(($event as ReportItem).row) : openOwner(($event as ReportItem).row)"
        @context="onContext"
      />
    </div>

    <UiStatusBar>
      <UiStatusField grow>{{ statusText }}</UiStatusField>
      <UiStatusField grow>{{ selectedRow ? REPORT_REASON_LABEL[selectedRow.reason] : '' }}</UiStatusField>
    </UiStatusBar>

    <UiContextMenu
      :open="ctx.open"
      :x="ctx.x"
      :y="ctx.y"
      :via-keyboard="ctx.viaKeyboard"
      :items="itemActions(selectedRow)"
      :label="selectedRow ? `Denúncia #${selectedRow.id}` : ''"
      @close="ctx.open = false"
    />
  </div>
</template>

<style scoped src="../../../assets/css/admin.css"></style>
<style scoped>
.message {
  white-space: pre-line;
}
</style>
