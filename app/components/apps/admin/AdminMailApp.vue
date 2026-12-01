<script setup lang="ts">
/**
 * Administração > E-mail: escreve um e-mail para usuários escolhidos (até 50 por envio). O modelo
 * é fixo (saudação com o nome, assinatura e rodapé do VTT 98 SE); o admin escreve o assunto e o
 * texto do meio, sempre texto puro. Aba "Enviados" mostra o histórico (do Log de auditoria).
 */
import { formatWhen, useAdmin } from '~~/composables/useAdmin'
import { useDesktop } from '~~/composables/useDesktop'
import { useDialog } from '~~/composables/useDialog'
import { useWindow } from '~~/composables/useWindow'

interface Recipient { id: string; name: string; email: string }

const props = defineProps<{ recipients?: Recipient[] }>()

const MAX_RECIPIENTS = 50
const MAX_SUBJECT = 150
const MAX_BODY = 5000

const win = useWindow()
const desktop = useDesktop()
const dialog = useDialog()
const admin = useAdmin()

const recipients = ref<Recipient[]>([])
function addRecipients(list: Recipient[] | undefined) {
  for (const r of list ?? []) {
    if (!recipients.value.some(x => x.id === r.id)) recipients.value.push({ id: r.id, name: r.name, email: r.email })
  }
}
addRecipients(props.recipients)
// "Enviar e-mail" de outro usuário com esta janela aberta: entra como mais um destinatário.
watch(() => props.recipients, list => addRecipients(list))

const subject = ref('')
const body = ref('')
const sending = ref(false)
const selectedRecipient = ref<string | null>(null)
const dirty = computed(() => Boolean(subject.value.trim() || body.value.trim()))

async function pickRecipient() {
  const user = await desktop.openForResult<Recipient>('admin-users', { mode: 'pick', confirmLabel: 'Adicionar' }, { ownerId: win.id, title: 'Escolher destinatário' })
  if (user) addRecipients([user])
}

function removeRecipient() {
  recipients.value = recipients.value.filter(r => r.id !== selectedRecipient.value)
  selectedRecipient.value = null
}

const tab = ref('escrever')
const tabs = [
  { id: 'escrever', label: 'Escrever' },
  { id: 'visualizar', label: 'Visualizar' },
  { id: 'enviados', label: 'Enviados' },
]

const previewHtml = ref('')
async function loadPreview() {
  const result = await admin.call(
    () => $fetch<{ html: string }>('/api/v1/admin/mail/preview', { method: 'POST', body: { body: body.value, name: recipients.value[0]?.name } }),
    'Não foi possível gerar a visualização.',
  )
  previewHtml.value = result?.html ?? ''
}
watch(tab, (t) => { if (t === 'visualizar') loadPreview() })

async function send() {
  if (sending.value) return
  if (!recipients.value.length) return dialog.alert('Escolha ao menos um destinatário.', { title: 'E-mail', icon: 'warning' })
  if (!subject.value.trim()) return dialog.alert('Escreva o assunto.', { title: 'E-mail', icon: 'warning' })
  if (!body.value.trim()) return dialog.alert('Escreva a mensagem.', { title: 'E-mail', icon: 'warning' })
  const who = recipients.value.length === 1 ? recipients.value[0]!.email : `${recipients.value.length} destinatários`
  if (!await dialog.confirm(`Enviar "${subject.value.trim()}" para ${who}?\nO e-mail sai de verdade e não pode ser desfeito.`, { title: 'Enviar e-mail', icon: 'question' })) return

  sending.value = true
  try {
    const result = await admin.call(
      () => $fetch<{ sent: number; failed: { email: string; error: string }[] }>('/api/v1/admin/mail/send', {
        method: 'POST',
        body: { userIds: recipients.value.map(r => r.id), subject: subject.value, body: body.value },
      }),
      'Não foi possível enviar o e-mail.',
    )
    if (!result) return
    admin.bump()
    if (result.failed.length) {
      await dialog.alert(`${result.sent} enviado(s). Falharam:\n${result.failed.map(f => f.email).join('\n')}`, { title: 'E-mail', icon: 'warning' })
    } else {
      await dialog.alert(`E-mail enviado para ${result.sent} destinatário(s).`, { title: 'E-mail', icon: 'info' })
      subject.value = ''
      body.value = ''
      recipients.value = []
    }
  } finally {
    sending.value = false
  }
}

// ---- Enviados (log de auditoria, ação mail.send) ----
interface SentEntry { id: number; adminName: string; createdAt: string; details: { subject: string; body: string; recipients: Recipient[]; sent: string[]; failed: { email: string }[] } }
const { data: sentData, refresh: refreshSent } = useAsyncData(
  `admin:mail-sent:${win.id}`,
  () => $fetch<{ items: SentEntry[] }>('/api/v1/admin/audit', { query: { action: 'mail.send', pageSize: 100 } }),
  { server: false, immediate: false },
)
watch(tab, (t) => { if (t === 'enviados') refreshSent() })
watch(admin.revision, () => { if (tab.value === 'enviados') refreshSent() })
const selectedSent = ref<number | null>(null)
const sentEntry = computed(() => sentData.value?.items.find(e => e.id === selectedSent.value) ?? null)

function reuse(entry: SentEntry) {
  subject.value = entry.details.subject
  body.value = entry.details.body
  tab.value = 'escrever'
}

win.onBeforeClose(async () => {
  if (!dirty.value || sending.value) return !sending.value
  return dialog.confirm('Descartar o e-mail que você está escrevendo?', { title: 'E-mail', icon: 'question' })
})
win.shortcuts({ 'ctrl+enter': { run: send, allowInInput: true } })
win.setMenus([
  {
    id: 'arquivo',
    label: '&Arquivo',
    items: [
      { id: 'enviar', label: '&Enviar', icon: 'mail', shortcut: 'Ctrl+Enter', action: send },
      { id: 'para', label: '&Adicionar destinatário…', icon: 'users', action: pickRecipient },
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

const subjectId = useId()
const bodyId = useId()
const toId = useId()
</script>

<template>
  <div class="admin-mail">
    <UiTabs v-model="tab" :tabs="tabs">
      <template #escrever>
        <div class="compose">
          <div class="to-row">
            <label :for="toId">Para:</label>
            <select :id="toId" v-model="selectedRecipient" class="to-list" size="4" data-test="admin-mail-to">
              <option v-for="r in recipients" :key="r.id" :value="r.id">{{ r.name }} &lt;{{ r.email }}&gt;</option>
            </select>
            <div class="to-buttons">
              <button type="button" :disabled="recipients.length >= MAX_RECIPIENTS" data-test="admin-mail-add" @click="pickRecipient">Adicionar…</button>
              <button type="button" :disabled="!selectedRecipient" @click="removeRecipient">Remover</button>
            </div>
          </div>
          <div class="field-row-stacked">
            <label :for="subjectId">Assunto:</label>
            <input :id="subjectId" v-model="subject" type="text" :maxlength="MAX_SUBJECT" data-test="admin-mail-subject">
          </div>
          <div class="field-row-stacked body-field">
            <label :for="bodyId">Mensagem (texto; linha em branco separa parágrafos; {nome} vira o nome de cada destinatário):</label>
            <textarea :id="bodyId" v-model="body" :maxlength="MAX_BODY" data-test="admin-mail-body" />
          </div>
          <p class="hint">O e-mail já começa com "Olá, (nome)!" e termina com a assinatura e o rodapé do VTT 98 SE. {{ body.length }}/{{ MAX_BODY }}</p>
        </div>
      </template>

      <template #visualizar>
        <iframe v-if="previewHtml" class="preview" :srcdoc="previewHtml" sandbox="" title="Visualização do e-mail" />
        <p v-else>Carregando…</p>
        <p class="hint">Visualização com o nome do primeiro destinatário (ou "Fulano"). O assunto é: {{ subject || '(vazio)' }}</p>
      </template>

      <template #enviados>
        <div class="sent">
          <select v-model="selectedSent" class="sent-list" size="8" aria-label="E-mails enviados">
            <option v-for="e in sentData?.items ?? []" :key="e.id" :value="e.id">
              {{ formatWhen(e.createdAt) }} - {{ e.details.subject }} ({{ e.details.sent.length }}/{{ e.details.recipients.length }})
            </option>
          </select>
          <div v-if="sentEntry" class="sent-detail">
            <p><strong>{{ sentEntry.details.subject }}</strong></p>
            <p>Por {{ sentEntry.adminName }} em {{ formatWhen(sentEntry.createdAt) }}</p>
            <p>Para: {{ sentEntry.details.recipients.map(r => r.email).join(', ') }}</p>
            <p v-if="sentEntry.details.failed.length">Falharam: {{ sentEntry.details.failed.map(f => f.email).join(', ') }}</p>
            <pre class="sent-body">{{ sentEntry.details.body }}</pre>
            <button type="button" @click="reuse(sentEntry)">Usar como modelo</button>
          </div>
          <p v-else-if="!sentData?.items.length">Nenhum e-mail enviado ainda.</p>
        </div>
      </template>
    </UiTabs>

    <div class="mail-buttons">
      <span class="count">{{ recipients.length }} destinatário(s)</span>
      <button type="button" class="default" :disabled="sending" data-test="admin-mail-send" @click="send">{{ sending ? 'Enviando…' : 'Enviar' }}</button>
      <button type="button" @click="win.close()">Fechar</button>
    </div>
  </div>
</template>

<style scoped>
.admin-mail {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  padding: var(--sp-2);
  flex: 1 1 auto;
  min-height: 0;
}
.admin-mail :deep(.ui-tabs) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.admin-mail :deep(.ui-tabpanel) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.admin-mail :deep(.ui-tabpanel-body) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: auto;
}
.compose {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  flex: 1 1 auto;
  min-height: 0;
}
.to-row {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr) max-content;
  gap: var(--sp-2);
  align-items: start;
}
.to-list,
.sent-list {
  font: inherit;
  height: auto;
  width: 100%;
}
.to-buttons {
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
}
.compose input[type=text] {
  font: inherit;
  height: auto;
}
.body-field {
  flex: 1 1 auto;
  min-height: 160px;
}
.body-field textarea {
  flex: 1 1 auto;
  min-height: 140px;
  font: inherit;
  resize: none;
}
.hint {
  margin: 0;
  color: var(--c-text-disabled);
}
.preview {
  flex: 1 1 auto;
  min-height: 260px;
  width: 100%;
  border: 0;
  box-shadow: var(--bevel-thin-sunken);
  background: #fff;
}
.sent {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}
.sent-detail p {
  margin: 0 0 var(--sp-1);
  overflow-wrap: anywhere;
}
.sent-body {
  margin: 0 0 var(--sp-2);
  padding: var(--sp-2);
  white-space: pre-wrap;
  font-family: var(--font-ui);
  background: var(--c-window);
  box-shadow: var(--bevel-thin-sunken);
  max-height: 200px;
  overflow: auto;
}
.mail-buttons {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--sp-2);
}
.count {
  margin-right: auto;
}
</style>
