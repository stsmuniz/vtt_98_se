<script setup lang="ts">
/** Espera de quem já informou o nome numa sala que exige a aprovação do mestre. */
const emit = defineEmits<{ cancel: [] }>()
</script>

<template>
  <div class="room-waiting">
    <UiWindow title="Aguardando aprovação" icon="lock" variant="dialog" @close="emit('cancel')">
      <div class="room-waiting-body" role="status" data-test="room-waiting">
        <div class="room-waiting-head">
          <UiIcon name="lock" :size="32" />
          <p>Aguardando o mestre aprovar. Você pode fechar e voltar com o mesmo link.</p>
        </div>
        <div class="room-waiting-buttons">
          <button type="button" @click="emit('cancel')">Cancelar</button>
        </div>
      </div>
    </UiWindow>
  </div>
</template>

<style scoped>
.room-waiting {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 auto;
  min-height: 100%;
  padding: var(--sp-5);
  background: var(--c-desktop);
}
.room-waiting-body {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  max-width: 360px;
}
.room-waiting-head {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-4);
}
.room-waiting-head p {
  margin: 0;
}
.room-waiting-buttons {
  display: flex;
  justify-content: flex-end;
}
.room-waiting-buttons button {
  min-width: 80px;
}

/* Em celular a janela da sala já é a moldura: o diálogo perde a sua (mobile/AC-022). */
body.is-mobile .room-waiting :deep(.ui-window--dialog) {
  box-shadow: none;
  background: transparent;
}
body.is-mobile .room-waiting :deep(.ui-window--dialog > .title-bar) {
  display: none;
}
</style>
