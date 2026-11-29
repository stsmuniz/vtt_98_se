<script setup lang="ts">
import { iconUrl, type IconName } from '~/utils/icons'
import type { DieSides } from '~~/lib/rollDice'

// Imagem de um dado. Só d2..d20 têm arte própria; d100/d% mostram "%", Fudge mostra "F" e
// qualquer outro número de faces (notação personalizada, ex.: d3) mostra o número.
// `muted`: em paradas de sucessos, os dados que falharam (inclusive falha crítica) ficam em
// preto-e-branco (ver dieMuted); a cor da situação vai no número (DieValue.vue).
const props = withDefaults(defineProps<{ faces: DieSides; size?: number; dropped?: boolean; muted?: boolean }>(), {
  size: 48,
  dropped: false,
  muted: false,
})

const ART = new Set<DieSides>([2, 4, 6, 8, 10, 12, 20])
const src = computed(() => (ART.has(props.faces) ? iconUrl(`d${props.faces}` as IconName) : null))
const badge = computed(() => (props.faces === 100 || props.faces === '%' ? '%' : String(props.faces)))
/** Selo de 3+ caracteres (d100 não; d1000 sim) usa a fonte menor. */
const bigBadge = computed(() => props.size >= 48 && badge.value.length <= 2)
</script>

<template>
  <span class="dice-face" :class="{ dropped, muted }" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <img v-if="src" :src="src" alt="" :width="size" :height="size">
    <span v-else class="dice-face-badge" :style="{ fontSize: bigBadge ? 'var(--fs-2)' : 'var(--fs-1)' }">{{ badge }}</span>
  </span>
</template>

<style scoped>
.dice-face {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.dice-face img {
  display: block;
  image-rendering: pixelated;
}
.dice-face-badge {
  font-family: var(--font-ui);
  line-height: 1;
}
.dice-face.muted { filter: grayscale(1); }
.dice-face.dropped {
  filter: grayscale(1);
  opacity: 0.45;
}
</style>
