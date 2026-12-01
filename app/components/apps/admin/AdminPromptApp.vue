<script setup lang="ts">
/**
 * Diálogo genérico das ferramentas de administração: mensagem + campos (motivo, prazo, aviso
 * por e-mail…). Aberto por `useAdmin().prompt(...)`, entrega os valores com `resolvePick` (ou
 * null ao fechar/cancelar).
 */
import type { AdminPromptField } from '~~/composables/useAdmin'
import { useDialog } from '~~/composables/useDialog'
import { useWindow } from '~~/composables/useWindow'
import { useWindowManager } from '~~/composables/useWindowManager'

const props = withDefaults(defineProps<{
  message?: string
  icon?: 'warning' | 'info' | 'question' | 'error'
  fields: AdminPromptField[]
  okLabel?: string
}>(), { message: '', icon: 'question', okLabel: 'OK' })

const win = useWindow()
const wm = useWindowManager()
const dialog = useDialog()
const baseId = useId()

const values = reactive<Record<string, unknown>>(
  Object.fromEntries(props.fields.map(f => [f.key, f.value ?? (f.type === 'checkbox' ? false : f.type === 'select' ? f.options[0]?.value : '')])),
)

async function ok() {
  for (const f of props.fields) {
    if ((f.type === 'text' || f.type === 'textarea' || f.type === 'number') && f.required && String(values[f.key] ?? '').trim() === '') {
      await dialog.alert(`Preencha o campo "${f.label.replace(/:$/, '')}".`, { title: 'Administração', icon: 'warning' })
      return
    }
  }
  const out: Record<string, unknown> = {}
  for (const f of props.fields) {
    const v = values[f.key]
    out[f.key] = f.type === 'number' ? (v === '' || v == null ? null : Number(v)) : typeof v === 'string' ? v.trim() : v
  }
  wm.resolvePick(win.id, out)
}

win.shortcuts({ 'ctrl+enter': { run: ok, allowInInput: true } })
</script>

<template>
  <div class="admin-prompt">
    <div v-if="message" class="prompt-message">
      <UiIcon :name="icon" :size="32" />
      <p>{{ message }}</p>
    </div>
    <template v-for="f in fields" :key="f.key">
      <div v-if="f.type === 'text' || f.type === 'number'" class="field-row-stacked">
        <label :for="`${baseId}-${f.key}`">{{ f.label }}</label>
        <input
          :id="`${baseId}-${f.key}`"
          v-model="values[f.key]"
          :type="f.type"
          :maxlength="f.type === 'text' ? f.maxlength : undefined"
          :min="f.type === 'number' ? f.min : undefined"
          :max="f.type === 'number' ? f.max : undefined"
          :placeholder="f.type === 'text' ? f.placeholder : undefined"
          :data-test="`prompt-${f.key}`"
          @keydown.enter.prevent="ok"
        >
        <small v-if="f.type === 'number' && f.hint" class="hint">{{ f.hint }}</small>
      </div>
      <div v-else-if="f.type === 'textarea'" class="field-row-stacked grow">
        <label :for="`${baseId}-${f.key}`">{{ f.label }}</label>
        <textarea
          :id="`${baseId}-${f.key}`"
          v-model="values[f.key] as string"
          :maxlength="f.maxlength"
          :placeholder="f.placeholder"
          rows="4"
          :data-test="`prompt-${f.key}`"
        />
      </div>
      <UiCheckbox v-else-if="f.type === 'checkbox'" v-model="values[f.key] as boolean" :label="f.label" :input-id="`${baseId}-${f.key}`" />
      <UiSelect v-else-if="f.type === 'select'" v-model="values[f.key] as string" :options="f.options" :label="f.label" stacked />
    </template>
    <div class="prompt-buttons">
      <button type="button" class="default" data-test="prompt-ok" @click="ok">{{ okLabel }}</button>
      <button type="button" @click="win.close()">Cancelar</button>
    </div>
  </div>
</template>

<style scoped>
.admin-prompt {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  padding: var(--sp-3);
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}
.prompt-message {
  display: flex;
  gap: var(--sp-3);
  align-items: flex-start;
}
.prompt-message p {
  margin: 0;
  white-space: pre-line;
}
.admin-prompt input[type=text],
.admin-prompt input[type=number],
.admin-prompt textarea {
  font: inherit;
  height: auto;
}
.admin-prompt textarea {
  resize: vertical;
  min-height: 72px;
}
.grow {
  flex: 1 1 auto;
}
.hint {
  font-size: var(--fs-1);
  color: var(--c-text-disabled, #808080);
}
.prompt-buttons {
  display: flex;
  justify-content: flex-end;
  gap: var(--sp-2);
  margin-top: auto;
}
</style>
