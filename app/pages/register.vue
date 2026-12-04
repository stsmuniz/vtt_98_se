<template>
  <AuthLogonScreen title="Criar conta no VTT 98 SE" :busy="isSubmitting" @submit="submitForm">
    <template #intro>
      <p>Preencha os dados para criar sua conta gratuita.</p>
      <p>Já tem conta? Clique em Entrar.</p>
    </template>

    <UiTextField v-model="form.name" input-id="name" name="name" label="Seu nome:" autocomplete="name" :maxlength="80" autofocus />
    <UiTextField v-model="form.email" input-id="email" name="email" type="email" label="E-mail:" autocomplete="username" />
    <UiTextField v-model="form.password" input-id="password" name="password" type="password" label="Senha:" autocomplete="new-password" />
    <UiTextField v-model="form.passwordConfirm" input-id="password-confirm" name="password-confirm" type="password" label="Confirme a senha:" autocomplete="new-password" />
    <UiCheckbox v-model="form.acceptedTerms" input-id="accepted-terms" name="accepted-terms" class="accept-terms">
      Li e aceito os <NuxtLink to="/termos" target="_blank">Termos de Uso</NuxtLink>
      e a <NuxtLink to="/privacidade" target="_blank">Política de Privacidade</NuxtLink>.
    </UiCheckbox>

    <template #buttons>
      <button id="submit-login-form" type="submit" class="default" :disabled="isSubmitting">OK</button>
      <button type="button" :disabled="isSubmitting" @click="navigateTo('/')">Cancelar</button>
      <button id="register" type="button" :disabled="isSubmitting" @click="navigateTo(loginLink)">Entrar…</button>
    </template>

    <template #social>
      <AuthSocialButtons :callback-url="socialCallback" :error-callback-url="socialErrorCallback" :disabled="isSubmitting" />
    </template>
  </AuthLogonScreen>
</template>
<script setup lang="ts">
import { useDialog } from "~~/composables/useDialog";
import { authClient } from "@@/lib/auth-client.ts";
import { useLoadingWindow } from "~~/composables/useLoadingWindow";
import { authErrorMessage } from "~~/lib/authErrors";
import { socialErrorMessage } from "~~/lib/socialProviders";

useSeoMeta({
  title: 'Criar Conta - VTT 98 SE',
  ogTitle: 'Criar Conta - VTT 98 SE',
  description: 'Cadastre-se gratuitamente no VTT 98 SE e comece a mestrar suas sessões de RPG com facilidade.',
  ogDescription: 'Cadastre-se gratuitamente no VTT 98 SE e comece a mestrar suas sessões de RPG com facilidade.',
  ogImage: '/assets/screenshots/compartilhamento.jpg',
  twitterCard: 'summary_large_image',
  twitterTitle: 'Criar Conta - VTT 98 SE',
  twitterDescription: 'Cadastre-se gratuitamente no VTT 98 SE e comece a mestrar suas sessões de RPG com facilidade.',
  twitterImage: '/assets/screenshots/compartilhamento.jpg',
})

const route = useRoute()

/** Mantém o ?redirect= (só caminhos internos) para depois do primeiro login. */
const redirectQuery = computed(() => {
  const r = route.query.redirect
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : ''
})
const loginLink = computed(() => redirectQuery.value ? `/login?redirect=${encodeURIComponent(redirectQuery.value)}` : '/login')

const err = ref<string|null>(null)

// Login social: entrar pela primeira vez já cria a conta. Erros voltam para cá com ?error=<código>.
const socialCallback = computed(() => redirectQuery.value || '/dashboard')
const socialErrorCallback = computed(() => redirectQuery.value ? `/register?redirect=${encodeURIComponent(redirectQuery.value)}` : '/register')

// Volta do login social com erro (?error=): explica e tira o código da URL.
onMounted(() => {
  const code = route.query.error
  if (typeof code !== 'string') return
  const description = typeof route.query.error_description === 'string' ? route.query.error_description : undefined
  const message = socialErrorMessage(code, description)
  const { error: _e, error_description: _d, ...query } = route.query
  navigateTo({ query }, { replace: true })
  if (message) err.value = message
})

// Erros aparecem numa caixa de mensagem (DesktopDialogHost, em app.vue).
watch(err, async (message) => {
  if (!message) return
  await useDialog().alert(message, { title: 'Não foi possível criar a conta', icon: 'warning' })
  err.value = null
})
const isSubmitting = ref(false)
const { withLoading } = useLoadingWindow()

const submitForm = async () => {

  err.value = null

  if (!form.password || !form.passwordConfirm || !form.name || !form.email) {
    err.value = 'Preencha todos os campos'
    return
  }

  if (form.password !== form.passwordConfirm) {
    err.value = "A senha não confere com a confirmação"
    return
  }

  if (!form.acceptedTerms) {
    err.value = 'Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.'
    return
  }

  isSubmitting.value = true
  let navigated = false
  try {
    // A navegação é aguardada DENTRO do withLoading: o "Aguarde" só some quando a página de destino
    // já carregou, em vez de sumir logo após o signUp e deixar o formulário à vista por alguns segundos.
    await withLoading(async () => {
      const { error } = await authClient.signUp.email({
        name: form.name,
        email: form.email,
        password: form.password,
      })
      if (error) {
        err.value = authErrorMessage(error)
        return
      }
      // A conta só funciona depois de confirmar o e-mail (enviado no cadastro).
      const q = new URLSearchParams({ email: form.email, enviado: '1' })
      if (redirectQuery.value) q.set('redirect', redirectQuery.value)
      await navigateTo(`/confirmar-email?${q}`)
      navigated = true
    }, 'Registrando...')
  } finally {
    // Depois de navegar a página é desmontada; reabilitar o form antes disso só o faria piscar.
    if (!navigated) isSubmitting.value = false
  }
}


const form = reactive({
  password: '',
  passwordConfirm: '',
  name: '',
  email: '',
  acceptedTerms: false,
})
</script>
