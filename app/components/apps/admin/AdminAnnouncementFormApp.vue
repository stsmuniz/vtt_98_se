<script setup lang="ts">
/** Novo aviso do sistema / editar aviso (título, texto, tipo, início e fim). */
import { useAdmin } from '~~/composables/useAdmin'
import { useDialog } from '~~/composables/useDialog'
import { useWindow } from '~~/composables/useWindow'

interface Announcement { id: number; title: string; body: string; severity: 'info' | 'warning'; startsAt: string; endsAt: string | null }

const props = defineProps<{ announcementId?: number; announcement?: Announcement }>()

const win = useWindow()
const dialog = useDialog()
const admin = useAdmin()

/** Date -> valor de <input type="datetime-local"> (hora local). */
function toLocalInput(value: string | Date | null | undefined): string {
  if (!value) return ''
  const d = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const a = props.announcement
const title = ref(a?.title ?? '')
const body = ref(a?.body ?? '')
const severity = ref<'info' | 'warning'>(a?.severity ?? 'info')
const startsAt = ref(toLocalInput(a?.startsAt ?? new Date()))
const endsAt = ref(toLocalInput(a?.endsAt))
const busy = ref(false)

async function save() {
  if (busy.value) return
  if (!title.value.trim() || !body.value.trim()) {
    await dialog.alert('Preencha o título e o texto do aviso.', { title: 'Aviso', icon: 'warning' })
    return
  }
  busy.value = true
  try {
    const payload = {
      title: title.value,
      body: body.value,
      severity: severity.value,
      startsAt: startsAt.value ? new Date(startsAt.value).toISOString() : null,
      endsAt: endsAt.value ? new Date(endsAt.value).toISOString() : null,
    }
    const ok = await admin.call(
      () => (props.announcementId
        ? $fetch(`/api/v1/admin/announcements/${props.announcementId}`, { method: 'PUT', body: payload })
        : $fetch('/api/v1/admin/announcements', { method: 'POST', body: payload })),
      'Não foi possível salvar o aviso.',
    )
    if (ok === null) return
    admin.bump()
    await win.close()
  } finally {
    busy.value = false
  }
}

win.shortcuts({ 'ctrl+enter': { run: save, allowInInput: true } })
const ids = { title: useId(), body: useId(), starts: useId(), ends: useId() }
</script>

<template>
  <div class="ann-form">
    <div class="field-row-stacked">
      <label :for="ids.title">Título:</label>
      <input :id="ids.title" v-model="title" type="text" maxlength="100" data-test="ann-title">
    </div>
    <div class="field-row-stacked grow">
      <label :for="ids.body">Texto:</label>
      <textarea :id="ids.body" v-model="body" maxlength="2000" data-test="ann-body" />
    </div>
    <UiRadioGroup
      v-model="severity"
      label="Tipo"
      direction="horizontal"
      :options="[{ value: 'info', label: 'Informação' }, { value: 'warning', label: 'Atenção (aparece também nas salas)' }]"
    />
    <div class="dates">
      <div class="field-row-stacked">
        <label :for="ids.starts">Início:</label>
        <input :id="ids.starts" v-model="startsAt" type="datetime-local">
      </div>
      <div class="field-row-stacked">
        <label :for="ids.ends">Fim (vazio = sem fim):</label>
        <input :id="ids.ends" v-model="endsAt" type="datetime-local">
      </div>
    </div>
    <div class="buttons">
      <button type="button" class="default" :disabled="busy" data-test="ann-save" @click="save">OK</button>
      <button type="button" @click="win.close()">Cancelar</button>
    </div>
  </div>
</template>

<style scoped>
.ann-form {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  padding: var(--sp-3);
  flex: 1 1 auto;
  min-height: 0;
}
.ann-form input {
  font: inherit;
  height: auto;
}
.grow {
  flex: 1 1 auto;
  min-height: 0;
}
.grow textarea {
  flex: 1 1 auto;
  min-height: 100px;
  font: inherit;
  resize: none;
}
.dates {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--sp-3);
}
.buttons {
  display: flex;
  justify-content: flex-end;
  gap: var(--sp-2);
}
</style>
