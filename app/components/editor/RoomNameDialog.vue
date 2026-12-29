<script setup lang="ts">
/** Pedido de nome de quem entra numa sala sem estar logado (mostrado no centro da janela da sala). */
const props = defineProps<{ error?: string }>()
const emit = defineEmits<{ submit: [name: string]; cancel: [] }>()
import { useCoarsePointer } from '~~/composables/useCoarsePointer'
import { readLastName, saveLastName } from '~~/lib/lastName'

// Lembra o último nome (só neste aparelho) e não abre o teclado sozinho em tela de toque (mobile/AC-021/AC-022).
const name = ref(readLastName())
const coarse = useCoarsePointer()
function submit() {
  saveLastName(name.value)
  emit('submit', name.value)
}
</script>

<template>
  <div class="room-name">
    <UiWindow title="Quem é você?" icon="user" variant="dialog" @close="emit('cancel')">
      <form class="room-name-form" @submit.prevent="submit">
        <div class="room-name-head">
          <UiIcon name="user" :size="32" />
          <p>Informe o seu nome para entrar na sala. Os outros participantes e o histórico de dados vão mostrá-lo.</p>
        </div>
        <UiTextField v-model="name" label="Seu nome:" :autofocus="!coarse" maxlength="30" autocomplete="nickname" data-test="room-name" />
        <p v-if="props.error" class="room-name-error" role="alert">{{ props.error }}</p>
        <div class="room-name-buttons">
          <button type="submit" class="default" :disabled="!name.trim()" data-test="room-name-ok">Entrar</button>
          <button type="button" @click="emit('cancel')">Cancelar</button>
        </div>
      </form>
    </UiWindow>
  </div>
</template>

<style scoped>
.room-name {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 auto;
  min-height: 100%;
  padding: var(--sp-5);
  background: var(--c-desktop);
}
.room-name-form {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  max-width: 360px;
}
/* Em celular o diálogo preenche a largura e o campo/botão Entrar sobem com o teclado. */
body.is-mobile .room-name {
  align-items: flex-start;
  padding: var(--sp-3);
}
body.is-mobile .room-name-form {
  max-width: none;
}
body.is-mobile .room-name-buttons button {
  min-height: 40px;
  flex: 1;
}
.room-name-head {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-4);
}
.room-name-head p {
  margin: 0;
}
.room-name-error {
  margin: 0;
  color: #a00000;
}
.room-name-buttons {
  display: flex;
  justify-content: flex-end;
  gap: var(--sp-3);
}
.room-name-buttons button {
  min-width: 80px;
}

/* Em celular a janela da sala já é a moldura: o diálogo perde a sua (mobile/AC-022). */
body.is-mobile .room-name :deep(.ui-window--dialog) {
  box-shadow: none;
  background: transparent;
}
body.is-mobile .room-name :deep(.ui-window--dialog > .title-bar) {
  display: none;
}
</style>
