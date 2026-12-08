<script setup lang="ts">
/**
 * Aviso de medição (FT2/T7.1), na primeira visita, em qualquer página. Não bloqueia nada: informa
 * o que é medido e oferece "Não permitir medição". Fechar no × ou em OK mantém a medição ligada
 * (legítimo interesse, Política seção 13); a escolha pode mudar depois na própria Política.
 * Some sozinho se o navegador manda o Global Privacy Control (já vale como recusa).
 */
import { getMeasurementChoice, globalPrivacyControl, measurementChoice, setMeasurementChoice } from '~/utils/measurement'

const choice = measurementChoice()
const ready = ref(false)
onMounted(() => {
  choice.value = getMeasurementChoice()
  ready.value = true
})
const visible = computed(() => ready.value && choice.value === null && !globalPrivacyControl())
</script>

<template>
  <div v-if="visible" class="measurement-notice" role="region" aria-label="Aviso de privacidade">
    <UiWindow title="Privacidade" icon="help" variant="dialog" @close="setMeasurementChoice('on')">
      <p>
        Usamos cookies essenciais (para o login) e uma medição de uso própria, sem publicidade e sem
        compartilhar com ninguém, para saber o que funciona no VTT 98 SE.
        <NuxtLink to="/privacidade#cookies">Saiba mais</NuxtLink>
      </p>
      <template #footer>
        <button type="button" @click="setMeasurementChoice('off')">Não permitir medição</button>
        <button type="button" class="default" @click="setMeasurementChoice('on')">OK</button>
      </template>
    </UiWindow>
  </div>
</template>

<style scoped>
.measurement-notice {
  position: fixed;
  right: 8px;
  bottom: calc(var(--taskbar-h) + 8px);
  z-index: 9000;
  width: min(400px, calc(100vw - 16px));
  font-family: var(--font-ui);
  font-size: var(--fs-1);
  line-height: var(--lh);
}
.measurement-notice p {
  margin: 0;
}
</style>
