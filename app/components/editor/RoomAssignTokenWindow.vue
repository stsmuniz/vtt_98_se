<script setup lang="ts">
/**
 * Mestre: escolhe o token da sala que será atribuído a um jogador. Lista dos tokens de um lado,
 * pré-visualização do selecionado do outro; só vale ao confirmar.
 */
import type { RoomToken } from '#server/db/schema.ts'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  participantName: string
  tokens: RoomToken[]
  /** participantId -> id do token. */
  assignments: Record<string, number>
  /** Quem tem cada token hoje (id do token -> nome), para avisar que já está em uso. */
  holders: Record<number, string>
  /** O token que o jogador já tem (vem pré-selecionado). */
  currentTokenId?: number | null
}>()
const emit = defineEmits<{ confirm: [tokenId: number] }>()

const selectedId = ref<number | null>(null)
watch(open, (isOpen) => {
  if (isOpen) selectedId.value = props.currentTokenId ?? null
}, { immediate: true })

const selected = computed(() => props.tokens.find(t => t.id === selectedId.value) ?? null)
const holderOfSelected = computed(() => {
  if (selectedId.value === null || selectedId.value === props.currentTokenId) return ''
  return props.holders[selectedId.value] ?? ''
})
const canConfirm = computed(() => !!selected.value && !holderOfSelected.value)
</script>

<template>
  <DesktopInlineWindow
    id="atribuir-token"
    v-model:open="open"
    :title="`Atribuir token a ${participantName}`"
    icon="token"
    variant="dialog"
    :width="540"
    :height="380"
  >
    <div class="assign-layout">
      <div class="sunken-panel token-list" role="listbox" aria-label="Tokens da sala" data-test="assign-token-list">
        <p v-if="!tokens.length" class="empty">Não há tokens na sala.</p>
        <button
          v-for="token in tokens"
          :key="token.id"
          type="button"
          role="option"
          class="token-option"
          :class="{ selected: token.id === selectedId }"
          :aria-selected="token.id === selectedId"
          @click="selectedId = token.id"
          @dblclick="selectedId = token.id; if (canConfirm) emit('confirm', token.id)"
        >
          <img :src="token.image" alt="" width="24" height="24">
          <span class="token-option-name">{{ token.name }}</span>
          <span v-if="holders[token.id] && token.id !== currentTokenId" class="taken">({{ holders[token.id] }})</span>
        </button>
      </div>
      <div class="preview" data-test="assign-token-preview">
        <template v-if="selected">
          <div class="preview-image">
            <img :src="selected.image" :alt="selected.name">
          </div>
          <strong>{{ selected.name }}</strong>
          <ul v-if="selected.attributes?.length" class="preview-attributes">
            <li v-for="(attribute, index) in selected.attributes" :key="index">
              {{ attribute.name }}: {{ attribute.currentValue ?? attribute.value }}<template v-if="attribute.maxValue"> / {{ attribute.maxValue }}</template>
            </li>
          </ul>
          <p v-if="holderOfSelected" class="warning">Este token já é de "{{ holderOfSelected }}". Remova a atribuição dele antes.</p>
        </template>
        <p v-else class="empty">Selecione um token para ver a pré-visualização.</p>
      </div>
    </div>
    <template #footer>
      <button type="button" class="default" :disabled="!canConfirm" data-test="assign-token-confirm" @click="emit('confirm', selectedId as number)">Confirmar</button>
      <button type="button" data-test="assign-token-cancel" @click="open = false">Cancelar</button>
    </template>
  </DesktopInlineWindow>
</template>

<style scoped>
.assign-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--sp-3);
  height: 100%;
  min-height: 0;
}
.token-list {
  display: flex;
  flex-direction: column;
  overflow: auto;
  min-height: 0;
}
.token-option {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  width: 100%;
  min-height: 0;
  padding: 2px var(--sp-2);
  border: none;
  box-shadow: none;
  background: transparent;
  text-align: left;
  font: inherit;
}
.token-option img {
  object-fit: contain;
  flex-shrink: 0;
}
.token-option-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.token-option.selected {
  background: var(--c-highlight, #000080);
  color: var(--c-highlight-text, #fff);
}
.taken {
  color: var(--c-text-disabled);
}
.token-option.selected .taken {
  color: inherit;
}
.preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-2);
  min-height: 0;
  overflow: auto;
}
.preview-image {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 160px;
  height: 160px;
  flex-shrink: 0;
}
.preview-image img {
  max-width: 100%;
  max-height: 100%;
}
.preview-attributes {
  align-self: stretch;
  margin: 0;
  padding-left: var(--sp-4);
}
.warning {
  margin: 0;
}
.empty {
  color: var(--c-text-disabled);
  margin: 0;
  padding: var(--sp-2);
}
</style>
