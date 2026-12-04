<script setup lang="ts">
/**
 * Botões "Entrar com Google/Discord/Facebook/X" das telas de entrada e cadastro. Só aparecem os
 * provedores configurados no servidor (GET /api/social-providers). O clique leva o navegador ao
 * provedor; na volta o better-auth redireciona para `callbackUrl` (sucesso) ou para
 * `errorCallbackUrl` com `?error=<código>` (a página traduz com socialErrorMessage).
 */
import { authClient } from '~~/lib/auth-client'
import { SOCIAL_PROVIDERS, type SocialProviderId } from '~~/lib/socialProviders'
import { authErrorMessage } from '~~/lib/authErrors'
import { useDialog } from '~~/composables/useDialog'
import { useLoadingWindow } from '~~/composables/useLoadingWindow'

const props = defineProps<{
  /** Para onde ir depois de entrar (caminho interno). */
  callbackUrl: string
  /** Para onde voltar se der errado (recebe `?error=`). */
  errorCallbackUrl: string
  disabled?: boolean
}>()

const { data } = useFetch<{ providers: SocialProviderId[] }>('/api/social-providers', { lazy: true, server: false })
const providers = computed(() => SOCIAL_PROVIDERS.filter(p => data.value?.providers.includes(p.id)))

const busy = ref(false)
const { withLoading } = useLoadingWindow()

async function signIn(provider: SocialProviderId) {
  busy.value = true
  let redirecting = false
  try {
    await withLoading(async () => {
      const { data: result, error } = await authClient.signIn.social({
        provider,
        callbackURL: props.callbackUrl,
        errorCallbackURL: props.errorCallbackUrl,
      })
      if (error) {
        await useDialog().alert(authErrorMessage(error), { title: 'Não foi possível entrar', icon: 'warning' })
        return
      }
      // O cliente do better-auth já mandou o navegador para o provedor: os botões ficam
      // desativados até a página sair (evita clicar de novo enquanto carrega).
      redirecting = Boolean(result?.url)
    }, 'Conectando...')
  } finally {
    if (!redirecting) busy.value = false
  }
}

// Voltar do provedor pelo botão Voltar do navegador restaura a página do cache (bfcache) com os
// botões ainda desativados.
function onPageShow(e: PageTransitionEvent) {
  if (e.persisted) busy.value = false
}
onMounted(() => window.addEventListener('pageshow', onPageShow))
onUnmounted(() => window.removeEventListener('pageshow', onPageShow))
</script>

<template>
  <UiGroupBox v-if="providers.length" label="Ou entre com" class="social">
    <div class="social-buttons">
      <button
        v-for="p in providers"
        :key="p.id"
        type="button"
        :data-provider="p.id"
        :disabled="disabled || busy"
        @click="signIn(p.id)"
      >
        <UiIcon :name="`social-${p.id}`" :size="16" />
        <span>{{ p.label }}</span>
      </button>
    </div>
    <p class="social-note">
      Ao entrar com uma dessas contas pela primeira vez, você cria uma conta no VTT 98 SE e aceita os
      <NuxtLink to="/termos" target="_blank">Termos de Uso</NuxtLink> e a
      <NuxtLink to="/privacidade" target="_blank">Política de Privacidade</NuxtLink>.
    </p>
  </UiGroupBox>
</template>

<style scoped>
/* Um botão por linha, centralizados e todos da mesma largura (os ícones ficam alinhados). */
.social-buttons {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-3);
  margin-bottom: var(--sp-3);
}
.social-buttons button {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  width: 200px;
  min-height: 32px;
  padding: var(--sp-2) var(--sp-4);
}
.social-note {
  margin: 0;
}
</style>
