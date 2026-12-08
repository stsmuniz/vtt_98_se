<script setup lang="ts">
/**
 * Administração > Funil: as últimas 8 semanas da medição de uso (FT2/T1.6), de
 * /api/v1/admin/funnel, com a origem dos cadastros e exportação para CSV (gerado no navegador).
 */
import type { ListViewColumn, ListViewItem, ListViewSort } from '~/utils/listView'
import type { MenuDef } from '~/utils/menu'
import { useAdmin } from '~~/composables/useAdmin'
import { useDesktop } from '~~/composables/useDesktop'
import { useWindow } from '~~/composables/useWindow'

interface FunnelWeek {
  week: string
  signups: number
  gmsWithRoom: number
  gmsInvited: number
  roomsWithGuest: number
  guests: number
  guestsMobile: number
  qualifiedSessions: number
  activeGms: number
  medianMinutesToFirstAction: number | null
  signupsWithAction: number
}
interface FunnelSource { source: string; signups: number }
interface FunnelData { weeks: FunnelWeek[]; sources: FunnelSource[]; includeInternal: boolean }

const win = useWindow()
const desktop = useDesktop()
const admin = useAdmin()

const includeInternal = ref(false)
const { data, pending, error, refresh } = useAsyncData(
  `admin:funnel:${win.id}`,
  () => $fetch<FunnelData>('/api/v1/admin/funnel', { query: { internal: includeInternal.value ? '1' : undefined } }),
  { watch: [includeInternal], server: false },
)
watch(admin.revision, () => refresh())

/** "08/12" (e "(atual)" na semana corrente, que ainda não terminou). */
function weekLabel(week: string, index: number) {
  return `${week.slice(8, 10)}/${week.slice(5, 7)}/${week.slice(0, 4)}${index === 0 ? ' (atual)' : ''}`
}
const mobileShare = (w: FunnelWeek) => (w.guests ? Math.round((w.guestsMobile / w.guests) * 100) : null)
const formatMinutes = (minutes: number | null) => {
  if (minutes === null) return '-'
  if (minutes < 120) return `${minutes} min`
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`
  return `${Math.round(minutes / 1440)} d`
}

type WeekItem = ListViewItem & { row: FunnelWeek }
const items = computed<WeekItem[]>(() => (data.value?.weeks ?? []).map((row, index) => ({
  id: row.week,
  name: weekLabel(row.week, index),
  icon: 'search',
  row,
})))
const num = (key: keyof FunnelWeek) => (i: WeekItem) => i.row[key] as number
const columns: ListViewColumn<WeekItem>[] = [
  { key: 'name', label: 'Semana (seg.)', width: 185, value: i => i.row.week },
  { key: 'signups', label: 'Cadastros', width: 90, align: 'right', value: num('signups') },
  { key: 'gmsWithRoom', label: 'Mestres com sala', width: 130, align: 'right', value: num('gmsWithRoom') },
  { key: 'gmsInvited', label: 'Convidaram', width: 100, align: 'right', value: num('gmsInvited') },
  { key: 'roomsWithGuest', label: 'Salas com visitante', width: 150, align: 'right', value: num('roomsWithGuest') },
  { key: 'qualifiedSessions', label: 'Sessões qualificadas', width: 150, align: 'right', value: num('qualifiedSessions') },
  { key: 'activeGms', label: 'Mestres ativos', width: 120, align: 'right', value: num('activeGms') },
  {
    key: 'median', label: 'Até a 1ª ação', width: 120, align: 'right',
    value: i => i.row.medianMinutesToFirstAction,
    format: i => (i.row.medianMinutesToFirstAction === null ? '-' : `${formatMinutes(i.row.medianMinutesToFirstAction)} (${i.row.signupsWithAction})`),
  },
  {
    key: 'mobile', label: 'Visitantes no celular', width: 160, align: 'right',
    value: i => mobileShare(i.row),
    format: i => (i.row.guests ? `${mobileShare(i.row)}% de ${i.row.guests}` : '-'),
  },
]
const sort = ref<ListViewSort | null>({ key: 'name', dir: 'desc' })
const selected = ref<string | number | null>(null)
const sources = computed(() => data.value?.sources ?? [])

// ---- Exportar CSV (separador ";" e BOM, para abrir direto no Excel/LibreOffice em pt-BR) ----
function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
function exportCsv() {
  const rows = data.value
  if (!rows) return
  const lines: unknown[][] = [
    ['semana', 'cadastros', 'mestres_com_sala', 'mestres_que_convidaram', 'salas_com_visitante', 'visitantes', 'visitantes_celular',
      'sessoes_qualificadas', 'mestres_ativos', 'mediana_minutos_ate_1a_acao', 'cadastros_com_acao'],
    ...rows.weeks.map(w => [w.week, w.signups, w.gmsWithRoom, w.gmsInvited, w.roomsWithGuest, w.guests, w.guestsMobile,
      w.qualifiedSessions, w.activeGms, w.medianMinutesToFirstAction, w.signupsWithAction]),
    [],
    ['origem_dos_cadastros_8_semanas', 'cadastros'],
    ...rows.sources.map(s => [s.source, s.signups]),
  ]
  const csv = '﻿' + lines.map(line => line.map(csvCell).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `funil-${new Date().toISOString().slice(0, 10)}${rows.includeInternal ? '-com-internas' : ''}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const menus = computed<MenuDef[]>(() => [
  {
    id: 'arquivo',
    label: '&Arquivo',
    items: [
      { id: 'exportar', label: '&Exportar CSV...', icon: 'save', disabled: !data.value, action: exportCsv },
      { type: 'separator' },
      { id: 'fechar', label: 'Fe&char', action: () => win.close() },
    ],
  },
  {
    id: 'exibir',
    label: 'E&xibir',
    items: [
      { id: 'internas', type: 'check' as const, label: '&Incluir contas internas', checked: includeInternal.value, action: () => { includeInternal.value = !includeInternal.value } },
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

const internalId = useId()
</script>

<template>
  <div class="admin-window">
    <UiToolbar class="admin-toolbar" label="Ferramentas do Funil">
      <UiCheckbox v-model="includeInternal" :input-id="internalId" label="Incluir contas internas" />
      <UiToolbarButton label="Atualizar" icon="refresh" @click="refresh()" />
      <UiToolbarButton label="Exportar CSV" icon="save" :disabled="!data" @click="exportCsv" />
    </UiToolbar>

    <div class="admin-body">
      <AppsAdminSidebar title="Funil" icon="search">
        <p>Últimas 8 semanas, de segunda a domingo (horário de Brasília). A semana atual ainda está em andamento.</p>
        <dl>
          <dt>Mestres com sala / Convidaram:</dt>
          <dd>contas diferentes que criaram sala / copiaram o link de convite.</dd>
          <dt>Salas com visitante:</dt>
          <dd>salas diferentes em que alguém além do mestre entrou.</dd>
          <dt>Sessão qualificada:</dt>
          <dd>30 minutos com 2 ou mais pessoas conectadas, mestre incluído.</dd>
          <dt>Mestres ativos:</dt>
          <dd>2 ou mais sessões qualificadas nos 14 dias até o fim da semana.</dd>
          <dt>Até a 1ª ação:</dt>
          <dd>mediana entre o cadastro e a primeira ação (mesa, dados, upload ou sala); entre parênteses, quantos agiram.</dd>
        </dl>
        <p v-if="!includeInternal">Contas internas (administradores e as listadas no servidor) ficam de fora.</p>
      </AppsAdminSidebar>

      <div class="funnel-main">
        <UiListView
          v-model:selected="selected"
          v-model:sort="sort"
          class="admin-list funnel-weeks"
          :items="items"
          :columns="columns"
          view="details"
          label="Funil por semana"
          :empty-text="pending ? 'Carregando…' : error ? 'Não foi possível carregar o funil.' : 'Sem dados.'"
        />
        <UiGroupBox label="Origem dos cadastros (8 semanas)" class="funnel-sources">
          <p v-if="!sources.length">{{ pending ? 'Carregando…' : 'Nenhum cadastro no período.' }}</p>
          <table v-else class="sources">
            <tbody>
              <tr v-for="s in sources" :key="s.source">
                <th scope="row">{{ s.source }}</th>
                <td>{{ s.signups.toLocaleString('pt-BR') }}</td>
              </tr>
            </tbody>
          </table>
        </UiGroupBox>
      </div>
    </div>

    <UiStatusBar>
      <UiStatusField grow>{{ includeInternal ? 'Incluindo contas internas' : 'Sem contas internas' }}</UiStatusField>
      <UiStatusField>{{ items.reduce((total, i) => total + i.row.signups, 0) }} cadastro(s) em 8 semanas</UiStatusField>
    </UiStatusBar>
  </div>
</template>

<style scoped src="../../../assets/css/admin.css"></style>
<style scoped>
.funnel-main {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  min-width: 0;
  min-height: 0;
}
.funnel-weeks {
  flex: 1 1 auto;
}
.funnel-sources {
  flex: 0 0 auto;
  max-height: 40%;
  overflow: auto;
}
.sources {
  width: 100%;
  border-collapse: collapse;
}
.sources th {
  text-align: left;
  font-weight: normal;
}
.sources td {
  text-align: right;
  font-weight: bold;
}
</style>
