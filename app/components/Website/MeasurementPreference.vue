<script setup lang="ts">
/**
 * Controle da medição de uso na Política de Privacidade (seção 13): liga/desliga a medição neste
 * navegador (app/utils/measurement.ts). Só existe no cliente: a escolha mora no localStorage.
 */
import { getMeasurementChoice, globalPrivacyControl, measurementChoice, setMeasurementChoice } from '~/utils/measurement'

const choice = measurementChoice()
const gpc = ref(false)
const mounted = ref(false)
onMounted(() => {
  choice.value = getMeasurementChoice()
  gpc.value = globalPrivacyControl()
  mounted.value = true
})
const allowed = computed({
  get: () => choice.value !== 'off' && !gpc.value,
  set: (value: boolean) => setMeasurementChoice(value ? 'on' : 'off'),
})
</script>

<template>
  <div v-if="mounted" class="measurement-preference">
    <p v-if="gpc">
      Seu navegador envia o sinal <em>Global Privacy Control</em>, que tratamos como recusa: a medição de uso está
      <strong>desligada</strong> neste navegador.
    </p>
    <template v-else>
      <UiCheckbox v-model="allowed" input-id="medicao-permitir" name="medicao" label="Permitir a medição de uso neste navegador" />
      <p class="measurement-status" aria-live="polite">
        {{ allowed ? 'A medição está ligada.' : 'A medição está desligada: o identificador e o cookie de origem foram apagados e nada é enviado.' }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.measurement-preference {
  border: 1px solid #808080;
  padding: 0.5rem 0.75rem;
  margin: 0.75rem 0;
}
.measurement-status {
  margin: 0.25rem 0 0;
}
</style>
