<script setup lang="ts">
/**
 * Jogador: o token que o mestre atribuiu a ele. Aqui só os VALORES (atual/máximo) dos atributos
 * mudam; a visibilidade, a cor e os números das barras são do mestre (e o servidor recusa o resto).
 * Mover o token é arrastá-lo na mesa.
 */
import type { RoomToken } from '#server/db/schema.ts'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ token: RoomToken | null }>()
const emit = defineEmits<{ apply: [changes: { index: number; currentValue: string; maxValue: string }[]] }>()

const draft = ref<{ currentValue: string; maxValue: string }[]>([])

function resetDraft() {
  draft.value = (props.token?.attributes ?? []).map(attribute => ({
    currentValue: attribute.currentValue ?? attribute.value ?? '',
    maxValue: attribute.maxValue ?? '',
  }))
}
// Recarrega ao abrir e quando troca o token; mudanças do mestre enquanto o jogador digita não
// apagam o que ele escreveu (só entram na próxima abertura ou depois de aplicar).
watch(open, (isOpen) => { if (isOpen) resetDraft() }, { immediate: true })
watch(() => props.token?.id, resetDraft)

function apply() {
  emit('apply', draft.value.map((item, index) => ({ index, currentValue: item.currentValue, maxValue: item.maxValue })))
}
</script>

<template>
  <DesktopInlineWindow
    id="meu-token"
    v-model:open="open"
    :title="token ? `Meu token: ${token.name}` : 'Meu token'"
    icon="token"
    :width="420"
    :height="300"
  >
    <p v-if="!token" class="empty">O mestre ainda não atribuiu um token a você.</p>
    <template v-else>
      <div class="token-head">
        <img :src="token.image" :alt="token.name" width="48" height="48">
        <span>Arraste o token na mesa para movê-lo.</span>
      </div>
      <p v-if="!token.attributes?.length" class="empty">Este token não tem atributos.</p>
      <table v-else class="attributes-table" data-test="my-token-attributes">
        <thead>
          <tr>
            <th>Atributo</th>
            <th>Atual</th>
            <th>Máximo</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(attribute, index) in token.attributes" :key="index">
            <td>{{ attribute.name }}</td>
            <td><input v-model="draft[index].currentValue" type="number" :aria-label="`${attribute.name}: valor atual`"></td>
            <td><input v-model="draft[index].maxValue" type="number" :aria-label="`${attribute.name}: máximo`"></td>
          </tr>
        </tbody>
      </table>
    </template>
    <template #footer>
      <button type="button" class="default" :disabled="!token?.attributes?.length" data-test="my-token-apply" @click="apply">Aplicar</button>
      <button type="button" @click="open = false">Fechar</button>
    </template>
  </DesktopInlineWindow>
</template>

<style scoped>
.token-head {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  margin-bottom: var(--sp-3);
}
.token-head img {
  object-fit: contain;
}
.attributes-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}
.attributes-table th {
  text-align: left;
  font-weight: normal;
}
.attributes-table input {
  width: 100%;
  box-sizing: border-box;
  height: auto;
  font: inherit;
}
.empty {
  color: var(--c-text-disabled);
  margin: 0;
}
</style>
