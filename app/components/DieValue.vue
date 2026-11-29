<script setup lang="ts">
import { dieFlags, dieStatus, dieText, type RolledDie, type RollResult } from '~~/lib/rollDice'

// Valor de um dado rolado (com as marcas dos modificadores). Em paradas de sucessos o número é
// pintado conforme a situação do dado: sucesso verde, falha preto, falha crítica vermelho; o
// crítico (`cs`) é azul e a falha crítica (`cf`) vermelha em qualquer rolagem.
// Dados descartados continuam em cinza (classe `dropped` do pai), sem cor de situação.
const props = defineProps<{ roll: Pick<RollResult, 'coin'>; die: RolledDie }>()

const status = computed(() => (props.die.dropped ? null : dieStatus(props.die)))
</script>

<template>
  <span class="die-value" :class="status ? `status-${status}` : null">{{ dieText(roll, die) }}{{ dieFlags(die) }}</span>
</template>

<style scoped>
.die-value.status-crit-success { color: var(--c-crit-success); font-weight: bold; }
.die-value.status-success { color: var(--c-success); font-weight: bold; }
.die-value.status-failure { color: var(--c-failure); }
.die-value.status-crit-failure { color: var(--c-danger); font-weight: bold; }
</style>
