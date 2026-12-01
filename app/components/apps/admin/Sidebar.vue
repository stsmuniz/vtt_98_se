<script setup lang="ts">
/**
 * Barra lateral "página da Web" das janelas de Administração (mesmo visual das pastas e do Painel
 * de Controle). O conteúdo (pré-visualização / texto de ajuda) vem pelo slot.
 */
import type { IconName } from '~/utils/icons'

defineProps<{ title: string; icon: IconName }>()
</script>

<template>
  <aside class="admin-sidebar" :aria-label="`Sobre: ${title}`">
    <div class="sidebar-head">
      <UiIcon :name="icon" :size="48" />
      <h2 class="sidebar-title no-aa">{{ title }}</h2>
    </div>
    <div class="sidebar-rainbow" aria-hidden="true" />
    <div class="sidebar-content">
      <slot />
    </div>
  </aside>
</template>

<style scoped>
.admin-sidebar {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  min-height: 0;
  overflow: auto;
  padding: var(--sp-4) var(--sp-3);
  background: var(--c-window) url('/assets/backgrounds/directory_sidebar_bg.jpg') left top / auto no-repeat;
  background-size: 250px;
  box-shadow: inset 1px 1px var(--c-shadow), inset 0 -1px var(--c-highlight);
  color: var(--c-text);
}
.sidebar-head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--sp-2);
}
.sidebar-head img {
  image-rendering: pixelated;
}
.sidebar-title {
  margin: 0;
  font-family: var(--font-sidebar);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.1;
  overflow-wrap: anywhere;
}
.sidebar-rainbow {
  height: 3px;
  flex-shrink: 0;
  background: linear-gradient(90deg, #f00, #f80, #ff0, #0c0, #00f, #808);
}
.sidebar-content :deep(p) {
  margin: 0 0 var(--sp-2);
  overflow-wrap: anywhere;
}
.sidebar-content :deep(dl) {
  margin: 0;
}
.sidebar-content :deep(dt) {
  font-weight: bold;
}
.sidebar-content :deep(dd) {
  margin: 0 0 var(--sp-2);
  overflow-wrap: anywhere;
}
.sidebar-content :deep(.preview-image) {
  display: flex;
  align-items: center;
  justify-content: center;
  max-height: 200px;
  margin-bottom: var(--sp-2);
  padding: 2px;
  background: repeating-conic-gradient(#e0e0e0 0 25%, var(--c-window) 0 50%) 0 0 / 16px 16px;
  box-shadow: var(--bevel-thin-sunken);
}
.sidebar-content :deep(.preview-image img) {
  max-width: 100%;
  max-height: 196px;
  object-fit: contain;
}
</style>
