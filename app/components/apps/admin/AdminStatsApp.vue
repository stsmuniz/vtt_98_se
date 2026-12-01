<script setup lang="ts">
/** Administração > Estatísticas: totais e cadastros por dia (30 dias), no estilo do Monitor do Sistema. */
import { useAdmin } from '~~/composables/useAdmin'
import { useDesktop } from '~~/composables/useDesktop'
import { useWindow } from '~~/composables/useWindow'

interface Stats {
  totals: Record<'users' | 'verified' | 'banned' | 'admins' | 'newUsers7d' | 'newUsers30d' | 'activeUsers7d'
    | 'tokens' | 'documents' | 'scenarios' | 'scenes' | 'rooms' | 'openRooms' | 'openReports', number>
  signups: { day: string; count: number }[]
}

const win = useWindow()
const desktop = useDesktop()
const admin = useAdmin()

const { data, pending, refresh } = useAsyncData(`admin:stats:${win.id}`, () => $fetch<Stats>('/api/v1/admin/stats'), { server: false })
watch(admin.revision, () => refresh())

const t = computed(() => data.value?.totals)
const groups = computed(() => {
  const x = t.value
  if (!x) return []
  return [
    {
      label: 'Usuários',
      rows: [
        ['Contas', x.users],
        ['E-mail confirmado', x.verified],
        ['Ativas nos últimos 7 dias', x.activeUsers7d],
        ['Novas nos últimos 7 dias', x.newUsers7d],
        ['Novas nos últimos 30 dias', x.newUsers30d],
        ['Suspensas', x.banned],
        ['Administradores', x.admins],
      ],
    },
    {
      label: 'Conteúdo',
      rows: [
        ['Tokens', x.tokens],
        ['Documentos', x.documents],
        ['Cenários', x.scenarios],
        ['Cenas', x.scenes],
        ['Salas', x.rooms],
        ['Salas abertas', x.openRooms],
        ['Denúncias abertas', x.openReports],
      ],
    },
  ] as { label: string; rows: [string, number][] }[]
})

const signups = computed(() => data.value?.signups ?? [])
const maxSignups = computed(() => Math.max(1, ...signups.value.map(s => s.count)))
const dayLabel = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`

win.setMenus([
  {
    id: 'arquivo',
    label: '&Arquivo',
    items: [
      { id: 'atualizar', label: 'A&tualizar', icon: 'refresh', shortcut: 'F5', action: () => refresh() },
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
win.shortcuts({ f5: () => refresh() })
</script>

<template>
  <div class="admin-stats">
    <p v-if="!t">{{ pending ? 'Carregando…' : 'Não foi possível carregar as estatísticas.' }}</p>
    <template v-else>
      <div class="groups">
        <UiGroupBox v-for="g in groups" :key="g.label" :label="g.label">
          <table class="totals">
            <tbody>
              <tr v-for="[label, value] in g.rows" :key="label">
                <th scope="row">{{ label }}</th>
                <td>{{ value.toLocaleString('pt-BR') }}</td>
              </tr>
            </tbody>
          </table>
        </UiGroupBox>
      </div>
      <UiGroupBox label="Cadastros por dia (últimos 30 dias)">
        <div class="chart" role="img" :aria-label="`Cadastros por dia; máximo ${maxSignups}`">
          <div
            v-for="s in signups"
            :key="s.day"
            class="bar-slot"
            :title="`${dayLabel(s.day)}: ${s.count} cadastro(s)`"
          >
            <div class="bar" :style="{ height: `${(s.count / maxSignups) * 100}%` }" />
          </div>
        </div>
        <div class="chart-axis">
          <span>{{ signups[0] ? dayLabel(signups[0].day) : '' }}</span>
          <span>máx. {{ maxSignups }}/dia</span>
          <span>{{ signups.length ? dayLabel(signups[signups.length - 1]!.day) : '' }}</span>
        </div>
      </UiGroupBox>
    </template>
    <div class="buttons">
      <button type="button" @click="refresh()">Atualizar</button>
    </div>
  </div>
</template>

<style scoped>
.admin-stats {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  padding: var(--sp-3);
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}
.groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--sp-3);
}
.totals {
  width: 100%;
  border-collapse: collapse;
}
.totals th {
  text-align: left;
  font-weight: normal;
}
.totals td {
  text-align: right;
  font-weight: bold;
}
/* Gráfico no estilo do Monitor do Sistema: fundo preto, barras verdes */
.chart {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 120px;
  padding: 4px;
  background: #000 linear-gradient(#008000 1px, transparent 1px) 0 0 / 100% 25%;
  box-shadow: var(--bevel-thin-sunken);
}
.bar-slot {
  flex: 1 1 0;
  height: 100%;
  display: flex;
  align-items: flex-end;
}
.bar {
  width: 100%;
  min-height: 1px;
  background: #00ff00;
}
.chart-axis {
  display: flex;
  justify-content: space-between;
  margin-top: var(--sp-1);
}
.buttons {
  display: flex;
  justify-content: flex-end;
  margin-top: auto;
}
</style>
