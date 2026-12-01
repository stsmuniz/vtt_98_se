<script setup lang="ts">
/**
 * "Denunciar sala…" / "Denunciar imagem…" na sala (também para visitantes sem conta). Envia para
 * /api/reports; quem trata é um administrador (Administração > Denúncias).
 */
import { REPORT_MAX_MESSAGE, REPORT_MAX_NAME, REPORT_REASONS, type ReportReason } from '~~/lib/reports'
import { errorMessage } from '~~/composables/useResourceActions'
import { useDesktop } from '~~/composables/useDesktop'
import { useDialog } from '~~/composables/useDialog'
import { useWindow } from '~~/composables/useWindow'

const props = defineProps<{ targetType: 'room' | 'image'; roomCode: string; imageUrl?: string; imageName?: string; reporterName?: string }>()

const win = useWindow()
const dialog = useDialog()
const desktop = useDesktop()

const reason = ref<ReportReason | ''>('')
const message = ref('')
const name = ref(props.reporterName ?? '')
const busy = ref(false)

async function send() {
  if (busy.value) return
  if (!reason.value) {
    await dialog.alert('Escolha o motivo da denúncia.', { title: 'Denunciar', icon: 'warning' })
    return
  }
  busy.value = true
  try {
    await $fetch('/api/reports', {
      method: 'POST',
      body: {
        targetType: props.targetType,
        roomCode: props.roomCode,
        imageUrl: props.imageUrl,
        reason: reason.value,
        message: message.value,
        reporterName: name.value,
      },
    })
    await win.close()
    await dialog.alert('Obrigado. A denúncia foi enviada à equipe do VTT 98 SE, que vai analisá-la.', { title: 'Denunciar', icon: 'info' })
  } catch (error) {
    await dialog.alert(errorMessage(error, 'Não foi possível enviar a denúncia.'), { title: 'Erro', icon: 'error' })
  } finally {
    busy.value = false
  }
}

const ids = { reason: useId(), message: useId(), name: useId() }
</script>

<template>
  <div class="report">
    <div class="intro">
      <UiIcon name="warning" :size="32" />
      <p v-if="targetType === 'image'">Denunciar a imagem{{ imageName ? ` "${imageName}"` : '' }} desta sala. Use para conteúdo impróprio, ofensivo ou que viole direitos autorais.</p>
      <p v-else>Denunciar esta sala. Use para conteúdo impróprio, assédio, spam ou outros abusos.</p>
    </div>
    <div v-if="targetType === 'image' && imageUrl" class="thumb">
      <img :src="imageUrl" alt="Imagem denunciada">
    </div>
    <div class="field-row-stacked">
      <label :for="ids.reason">Motivo:</label>
      <select :id="ids.reason" v-model="reason" data-test="report-reason">
        <option value="" disabled>(escolha)</option>
        <option v-for="r in REPORT_REASONS" :key="r.value" :value="r.value">{{ r.label }}</option>
      </select>
    </div>
    <div class="field-row-stacked grow">
      <label :for="ids.message">Detalhes (opcional):</label>
      <textarea :id="ids.message" v-model="message" :maxlength="REPORT_MAX_MESSAGE" data-test="report-message" />
    </div>
    <div v-if="desktop.isGuest.value" class="field-row-stacked">
      <label :for="ids.name">Seu nome (opcional):</label>
      <input :id="ids.name" v-model="name" type="text" :maxlength="REPORT_MAX_NAME">
    </div>
    <div class="buttons">
      <button type="button" class="default" :disabled="busy" data-test="report-send" @click="send">Enviar denúncia</button>
      <button type="button" @click="win.close()">Cancelar</button>
    </div>
  </div>
</template>

<style scoped>
.report {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  padding: var(--sp-3);
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}
.intro {
  display: flex;
  gap: var(--sp-3);
  align-items: flex-start;
}
.intro p {
  margin: 0;
}
.thumb {
  display: flex;
  justify-content: center;
  max-height: 120px;
}
.thumb img {
  max-height: 120px;
  max-width: 100%;
  object-fit: contain;
  box-shadow: var(--bevel-thin-sunken);
}
.report select,
.report input {
  font: inherit;
  height: auto;
}
.grow textarea {
  min-height: 80px;
  font: inherit;
  resize: vertical;
}
.buttons {
  display: flex;
  justify-content: flex-end;
  gap: var(--sp-2);
  margin-top: auto;
}
</style>
