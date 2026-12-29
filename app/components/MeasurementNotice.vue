<script setup lang="ts">
/**
 * Aviso de medição (FT2/T7.1), na primeira visita, em qualquer página. Não bloqueia nada: informa
 * o que é medido e oferece "Não permitir medição". Fechar no × ou em OK mantém a medição ligada
 * (legítimo interesse, Política seção 13); a escolha pode mudar depois na própria Política.
 * Some sozinho se o navegador manda o Global Privacy Control (já vale como recusa).
 *
 * Em tela pequena ou de toque (mobile/AC-036) vira uma faixa compacta colada acima da barra de
 * tarefas: a janela de diálogo cobria ~30% de 360×640 e o botão "Entrar" do diálogo de nome da sala.
 */
import { getMeasurementChoice, globalPrivacyControl, measurementChoice, setMeasurementChoice } from '~/utils/measurement'

const choice = measurementChoice()
const ready = ref(false)
onMounted(() => {
  choice.value = getMeasurementChoice()
  ready.value = true
})
const visible = computed(() => ready.value && choice.value === null && !globalPrivacyControl())

/** Faixa compacta em tela estreita ou de toque; janela de diálogo no desktop com mouse. */
const compact = ref(false)
onMounted(() => {
  const queries = [window.matchMedia('(max-width: 767px)'), window.matchMedia('(pointer: coarse)')]
  const update = () => { compact.value = queries.some(q => q.matches) }
  update()
  queries.forEach(q => q.addEventListener('change', update))
  onBeforeUnmount(() => queries.forEach(q => q.removeEventListener('change', update)))
})
</script>

<template>
  <div v-if="visible && compact" class="measurement-notice measurement-notice--compact" role="region" aria-label="Aviso de privacidade">
    <p>
      Cookies essenciais e medição de uso própria, sem publicidade.
      <NuxtLink to="/privacidade#cookies">Saiba mais</NuxtLink>
    </p>
    <div class="measurement-notice__actions">
      <button type="button" @click="setMeasurementChoice('off')">Não permitir medição</button>
      <button type="button" class="default" @click="setMeasurementChoice('on')">OK</button>
    </div>
  </div>
  <div v-else-if="visible" class="measurement-notice" role="region" aria-label="Aviso de privacidade">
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
  bottom: calc(var(--taskbar-total) + 8px);
  z-index: 9000;
  width: min(400px, calc(100vw - 16px));
  font-family: var(--font-ui);
  font-size: var(--fs-1);
  line-height: var(--lh);
}
.measurement-notice p {
  margin: 0;
}
.measurement-notice--compact {
  right: 0;
  bottom: var(--taskbar-total);
  left: 0;
  box-sizing: border-box;
  width: auto;
  padding: 4px 8px 8px;
  background: var(--surface, #c0c0c0);
  box-shadow: inset 1px 1px #fff, inset -1px -1px #808080, 0 -1px #000;
}
.measurement-notice--compact p {
  line-height: var(--lh);
}
@media (min-width: 520px) {
  .measurement-notice--compact {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 8px;
  }
  .measurement-notice--compact p {
    flex: 1;
  }
  .measurement-notice--compact .measurement-notice__actions {
    margin-top: 0;
  }
  .measurement-notice__actions button {
    flex: none;
  }
}
.measurement-notice__actions {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}
.measurement-notice__actions button {
  flex: 1;
  min-width: 0;
  min-height: 40px;
}
</style>
