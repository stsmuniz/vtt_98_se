<script setup lang="ts">
/**
 * Administração > Configuração do Sistema (inspirada no msconfig do Win98). Substitui o applet
 * "Chaves do sistema" (FT3/T4.4) e reaproveita `/api/v1/admin/flags`.
 * - Geral: modo de inicialização Normal (tudo ligado), Diagnóstico (desliga envios, cadastros e
 *   medição de uma vez; salas ao vivo e criação de salas seguem) ou Seletiva (aparece sozinha
 *   quando as chaves não batem com nenhum dos dois).
 * - Inicializar: as chaves uma a uma, com a origem (Redis ou `FLAG_<CHAVE>` no ambiente, que vence)
 *   e a última mudança registrada no log de auditoria.
 * - Serviços: estado e latência de Postgres, Redis, Blob e e-mail (`/api/v1/admin/services`).
 * Geral e Inicializar editam um rascunho; OK/Aplicar gravam (com confirmação ao desligar algo).
 */
import { formatWhen, useAdmin } from '~~/composables/useAdmin'
import { useDialog } from '~~/composables/useDialog'
import { useWindow } from '~~/composables/useWindow'
import type { TabDef } from '~/components/ui/Tabs.vue'

type FlagKey = 'uploads' | 'signups' | 'roomCreation' | 'liveStreams' | 'analytics'
type Mode = 'normal' | 'diagnostico' | 'seletiva'
interface FlagsResponse {
  keys: { key: FlagKey; env: string; stored: boolean; envOff: boolean; since: { admin: string; at: string; on: boolean } | null }[]
  effective: Record<FlagKey, boolean>
  redisError: boolean
}
interface ServicesResponse {
  checkedAt: string
  services: { id: 'postgres' | 'redis' | 'blob' | 'mail'; status: 'ok' | 'erro' | 'desativado'; ms: number | null; provider: string; detail: string }[]
}

const TITLE = 'Configuração do Sistema'
const FLAG_ORDER: FlagKey[] = ['uploads', 'signups', 'roomCreation', 'liveStreams', 'analytics']
/** Chaves que o modo Diagnóstico desliga. Salas ao vivo fica de fora: derrubaria quem está jogando. */
const DIAGNOSTIC_OFF: FlagKey[] = ['uploads', 'signups', 'analytics']

const FLAG_INFO: Record<FlagKey, { label: string; off: string }> = {
  uploads: { label: 'Envio de imagens', off: 'Tokens, cenários e documentos novos são recusados.' },
  signups: { label: 'Novos cadastros', off: 'Cadastro por e-mail e primeiro login social são recusados.' },
  roomCreation: { label: 'Criação de salas', off: 'Ninguém cria sala nova; as existentes continuam.' },
  liveStreams: { label: 'Salas ao vivo', off: 'Conexões novas às salas são recusadas; as abertas seguem até reconectar. Use só em emergência de consumo.' },
  analytics: { label: 'Medição de uso', off: 'Nenhum evento de medição é gravado.' },
}
const SERVICE_LABEL: Record<ServicesResponse['services'][number]['id'], string> = {
  postgres: 'Banco de dados (Postgres)',
  redis: 'Redis',
  blob: 'Armazenamento de imagens (Blob)',
  mail: 'E-mail',
}
const STATUS_LABEL = { ok: 'Em execução', erro: 'Com problema', desativado: 'Desativado' } as const

const TABS: TabDef[] = [
  { id: 'geral', label: 'Geral' },
  { id: 'inicializar', label: 'Inicializar' },
  { id: 'servicos', label: 'Serviços' },
]

const win = useWindow()
const dialog = useDialog()
const admin = useAdmin()

const tab = ref('geral')
const baseId = useId()

// ---------- chaves (Geral + Inicializar) ----------

const { data, pending, error, refresh } = useAsyncData(`admin:flags:${win.id}`, () => $fetch<FlagsResponse>('/api/v1/admin/flags'), { server: false })
watch(admin.revision, () => refresh())

const draft = reactive<Record<FlagKey, boolean>>({ uploads: true, signups: true, roomCreation: true, liveStreams: true, analytics: true })
const keyInfo = computed(() => new Map((data.value?.keys ?? []).map(k => [k.key, k])))
// Cada leitura do servidor (abrir, F5, depois de gravar) recomeça o rascunho do que está gravado.
watch(data, (value) => {
  for (const item of value?.keys ?? []) draft[item.key] = item.stored
}, { immediate: true })

const locked = computed(() => !data.value || data.value.redisError || saving.value)
const envOff = (key: FlagKey) => keyInfo.value.get(key)?.envOff ?? false
/** Estado que a chave terá depois de aplicar (o ambiente vence o rascunho). */
const effectiveDraft = (key: FlagKey) => draft[key] && !envOff(key)

const mode = computed<Mode>(() => {
  if (FLAG_ORDER.every(effectiveDraft)) return 'normal'
  if (FLAG_ORDER.every(key => effectiveDraft(key) === !DIAGNOSTIC_OFF.includes(key))) return 'diagnostico'
  return 'seletiva'
})
function setMode(value: Mode) {
  if (value === 'seletiva') return
  for (const key of FLAG_ORDER) draft[key] = value === 'normal' || !DIAGNOSTIC_OFF.includes(key)
}
const offInDraft = computed(() => FLAG_ORDER.filter(key => !effectiveDraft(key)).map(key => FLAG_INFO[key].label))
const envBlocked = computed(() => FLAG_ORDER.filter(envOff))

const changes = computed(() => FLAG_ORDER.filter(key => !envOff(key) && keyInfo.value.has(key) && draft[key] !== keyInfo.value.get(key)!.stored))
const changed = computed(() => changes.value.length > 0)

function setAll(on: boolean) {
  for (const key of FLAG_ORDER) draft[key] = on
}

const selectedKey = ref<FlagKey>('uploads')

function originLabel(key: FlagKey): string {
  const info = keyInfo.value.get(key)
  if (!info) return ''
  if (info.envOff) return `Ambiente (${info.env}=off)`
  return data.value?.redisError ? 'Redis (sem resposta)' : 'Redis'
}
function sinceLabel(key: FlagKey): string {
  const since = keyInfo.value.get(key)?.since
  return since ? `${since.admin}, ${formatWhen(since.at)}` : '-'
}

const saving = ref(false)

/** Grava o rascunho. Devolve false se o administrador desistiu ou a gravação falhou. */
async function apply(): Promise<boolean> {
  if (!changed.value) return true
  const turningOff = changes.value.filter(key => !draft[key])
  const turningOn = changes.value.filter(key => draft[key])
  if (turningOff.length) {
    const lines = [
      ...turningOff.map(key => `Desligar "${FLAG_INFO[key].label}": ${FLAG_INFO[key].off}`),
      ...turningOn.map(key => `Ligar "${FLAG_INFO[key].label}".`),
    ]
    const ok = await dialog.confirm(`Aplicar estas mudanças?\n\n${lines.join('\n')}`, { title: TITLE, icon: 'warning' })
    if (!ok) return false
  }
  const body: Record<string, unknown> = Object.fromEntries(changes.value.map(key => [key, draft[key]]))
  if (mode.value !== 'seletiva') body.mode = mode.value
  saving.value = true
  const result = await admin.call(() => $fetch('/api/v1/admin/flags', { method: 'PUT', body }), 'Não foi possível gravar as chaves.')
  saving.value = false
  if (!result) {
    await refresh()
    return false
  }
  admin.bump()
  await dialog.alert('As alterações valem em até 30 s em todos os servidores.', { title: TITLE, icon: 'info' })
  return true
}

async function ok() {
  if (await apply()) await win.close()
}

// ---------- serviços ----------

const services = ref<ServicesResponse | null>(null)
const servicesPending = ref(false)
const servicesError = ref(false)

async function checkServices() {
  if (servicesPending.value) return
  servicesPending.value = true
  servicesError.value = false
  try {
    services.value = await $fetch<ServicesResponse>('/api/v1/admin/services')
  } catch {
    servicesError.value = true
  } finally {
    servicesPending.value = false
  }
}
// Só testa quando a aba é aberta: o teste do Blob conta como operação na cota.
watch(tab, (value) => {
  if (value === 'servicos' && !services.value) checkServices()
})

function refreshAll() {
  refresh()
  if (tab.value === 'servicos') checkServices()
}

// ---------- atalhos ----------
// Sem barra de menus, como o msconfig. F5 relê as chaves (e os serviços, se a aba estiver aberta);
// F1 abre o capítulo da Administração pelo mapa do layout.
win.shortcuts({ f5: refreshAll })
</script>

<template>
  <div class="msconfig">
    <UiTabs v-model="tab" :tabs="TABS">
      <template #geral>
        <p v-if="pending && !data">Carregando…</p>
        <p v-else-if="error">Não foi possível ler as chaves.</p>
        <template v-else-if="data">
          <p v-if="data.redisError" class="warning">
            O Redis não respondeu: os servidores tratam todas as chaves como ligadas e nada pode ser gravado agora.
            Para desligar algo, use as variáveis FLAG_*=off na Vercel (exige publicar de novo).
          </p>
          <UiGroupBox label="Modo de inicialização">
            <div class="modes" role="radiogroup" aria-label="Modo de inicialização">
              <div class="mode">
                <div class="field-row">
                  <input :id="`${baseId}-normal`" type="radio" :name="`${baseId}-mode`" :checked="mode === 'normal'" :disabled="locked" data-test="mode-normal" @change="setMode('normal')">
                  <label :for="`${baseId}-normal`">Inicialização normal</label>
                </div>
                <p class="mode-hint">Tudo ligado.</p>
              </div>
              <div class="mode">
                <div class="field-row">
                  <input :id="`${baseId}-diag`" type="radio" :name="`${baseId}-mode`" :checked="mode === 'diagnostico'" :disabled="locked" data-test="mode-diagnostico" @change="setMode('diagnostico')">
                  <label :for="`${baseId}-diag`">Inicialização de diagnóstico</label>
                </div>
                <p class="mode-hint">
                  Desliga de uma vez o envio de imagens, os novos cadastros e a medição de uso. Salas ao vivo e
                  criação de salas continuam, para não derrubar quem está jogando.
                </p>
              </div>
              <div class="mode">
                <div class="field-row">
                  <input :id="`${baseId}-sel`" type="radio" :name="`${baseId}-mode`" :checked="mode === 'seletiva'" disabled data-test="mode-seletiva">
                  <label :for="`${baseId}-sel`">Inicialização seletiva</label>
                </div>
                <p class="mode-hint">Escolhida sozinha quando as chaves da aba Inicializar não batem com os modos acima.</p>
                <p v-if="mode === 'seletiva'" class="mode-hint">Desligadas: {{ offInDraft.join(', ') }}.</p>
              </div>
            </div>
          </UiGroupBox>
          <p v-if="envBlocked.length" class="note">
            Desligadas pelo ambiente (valem mais que esta janela): {{ envBlocked.map(key => keyInfo.get(key)!.env).join(', ') }}.
          </p>
          <p v-if="changed" class="note">Há mudanças não aplicadas.</p>
        </template>
      </template>

      <template #inicializar>
        <p v-if="pending && !data">Carregando…</p>
        <p v-else-if="error">Não foi possível ler as chaves.</p>
        <template v-else-if="data">
          <UiSunkenPanel class="list">
            <table class="grid">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Origem</th>
                  <th scope="col">Desde</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="key in FLAG_ORDER"
                  :key="key"
                  :class="{ selected: selectedKey === key }"
                  @click="selectedKey = key"
                >
                  <td>
                    <UiCheckbox
                      :model-value="effectiveDraft(key)"
                      :input-id="`${baseId}-flag-${key}`"
                      :disabled="locked || envOff(key)"
                      :label="FLAG_INFO[key].label"
                      @update:model-value="(on: boolean) => { draft[key] = on; selectedKey = key }"
                    />
                  </td>
                  <td>{{ originLabel(key) }}</td>
                  <td>{{ sinceLabel(key) }}</td>
                </tr>
              </tbody>
            </table>
          </UiSunkenPanel>
          <p class="note">
            <strong>{{ FLAG_INFO[selectedKey].label }}</strong> desligada: {{ FLAG_INFO[selectedKey].off }}
            <template v-if="envOff(selectedKey)">
              Está desligada pela variável {{ keyInfo.get(selectedKey)!.env }}=off no ambiente: só volta mudando a variável e publicando de novo.
            </template>
          </p>
          <div class="row-buttons">
            <button type="button" :disabled="locked" @click="setAll(true)">Ligar todas</button>
            <button type="button" :disabled="locked" @click="setAll(false)">Desligar todas</button>
          </div>
        </template>
      </template>

      <template #servicos>
        <p v-if="servicesPending && !services">Testando os serviços…</p>
        <p v-else-if="servicesError && !services">Não foi possível testar os serviços.</p>
        <template v-if="services">
          <UiSunkenPanel class="list">
            <table class="grid">
              <thead>
                <tr>
                  <th scope="col">Serviço</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Latência</th>
                  <th scope="col">Fornecedor</th>
                  <th scope="col">Detalhe</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="s in services.services" :key="s.id">
                  <td>{{ SERVICE_LABEL[s.id] }}</td>
                  <td :class="`status-${s.status}`">{{ STATUS_LABEL[s.status] }}</td>
                  <td>{{ s.ms === null ? '-' : `${s.ms} ms` }}</td>
                  <td>{{ s.provider }}</td>
                  <td>{{ s.detail }}</td>
                </tr>
              </tbody>
            </table>
          </UiSunkenPanel>
          <p class="note">
            Testado às {{ new Date(services.checkedAt).toLocaleTimeString('pt-BR') }}, a partir do servidor que atendeu este pedido.
            A latência inclui a ida até o fornecedor; o e-mail só confere as credenciais, sem enviar nada.
          </p>
        </template>
        <div class="row-buttons">
          <button type="button" :disabled="servicesPending" data-test="services-check" @click="checkServices">
            {{ servicesPending ? 'Testando…' : 'Testar de novo' }}
          </button>
        </div>
      </template>
    </UiTabs>

    <div class="buttons">
      <button type="button" class="default" :disabled="saving" data-test="msconfig-ok" @click="ok">OK</button>
      <button type="button" :disabled="saving" @click="win.close()">Cancelar</button>
      <button type="button" :disabled="!changed || saving" data-test="msconfig-apply" @click="apply">Aplicar</button>
    </div>
  </div>
</template>

<style scoped>
.msconfig {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  gap: var(--sp-3);
}
.msconfig p {
  margin: 0;
}
.modes {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}
.mode .field-row {
  margin: 0;
}
.mode-hint {
  margin: var(--sp-1) 0 0 var(--sp-5) !important;
}
.warning {
  color: #800000;
  font-weight: bold;
}
.list {
  flex: 0 1 auto;
}
.grid {
  width: 100%;
  border-collapse: collapse;
}
.grid th {
  position: sticky;
  top: 0;
  text-align: left;
  font-weight: normal;
  padding: 0 var(--sp-2);
  background: var(--c-surface);
  box-shadow: var(--bevel-raised);
  white-space: nowrap;
}
.grid td {
  padding: 0 var(--sp-2);
  white-space: nowrap;
  vertical-align: middle;
}
.grid tbody tr.selected td {
  background: var(--c-selection);
  color: var(--c-selection-text);
}
.grid tbody tr.selected :deep(label) {
  color: inherit;
}
.status-erro {
  color: #800000;
  font-weight: bold;
}
.status-desativado {
  color: var(--c-text-disabled);
}
.row-buttons,
.buttons {
  display: flex;
  justify-content: flex-end;
  gap: var(--sp-2);
  flex-shrink: 0;
}
.row-buttons button,
.buttons button {
  min-width: 75px;
}
</style>
