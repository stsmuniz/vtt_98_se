<template>
  <AuthLogonScreen title="Entrar no VTT 98 SE" :busy="isSubmitting" @submit="submitForm">
    <template #intro>
      <p>Digite seu e-mail e sua senha para entrar.</p>
      <p>Ainda não tem uma conta? Clique em Registrar.</p>
    </template>

    <UiTextField v-model="form.email" input-id="email" name="email" type="email" label="E-mail:" autocomplete="username" autofocus />
    <UiTextField v-model="form.password" input-id="password" name="password" type="password" label="Senha:" autocomplete="current-password" />

    <template #buttons>
      <button id="submit-login-form" type="submit" class="default" :disabled="isSubmitting">OK</button>
      <button type="button" :disabled="isSubmitting" @click="navigateTo('/')">Cancelar</button>
      <button id="register" type="button" :disabled="isSubmitting" @click="navigateTo(registerLink)">Registrar…</button>
    </template>

    <template #social>
      <AuthSocialButtons :callback-url="socialCallback" :error-callback-url="socialErrorCallback" :disabled="isSubmitting" />
    </template>

    <template #footer>
      <NuxtLink :to="forgotLink">Esqueci minha senha</NuxtLink>
    </template>
  </AuthLogonScreen>
</template>
<script setup lang="ts">
import { useDialog } from "~~/composables/useDialog";
import {authClient} from "~~/lib/auth-client.ts";
import {useLoadingWindow} from "~~/composables/useLoadingWindow";
import { authErrorMessage } from "~~/lib/authErrors";
import { socialErrorMessage } from "~~/lib/socialProviders";

useSeoMeta({
  title: 'Entrar - VTT 98 SE',
  ogTitle: 'Entrar - VTT 98 SE',
  description: 'Conecte-se ao VTT 98 SE para acessar suas salas e mesas de RPG de mesa virtuais.',
  ogDescription: 'Conecte-se ao VTT 98 SE para acessar suas salas e mesas de RPG de mesa virtuais.',
  ogImage: '/assets/screenshots/compartilhamento.jpg',
  twitterCard: 'summary_large_image',
  twitterTitle: 'Entrar - VTT 98 SE',
  twitterDescription: 'Conecte-se ao VTT 98 SE para acessar suas salas e mesas de RPG de mesa virtuais.',
  twitterImage: '/assets/screenshots/compartilhamento.jpg',
})

const route = useRoute()

/** O ?redirect= recebido (só caminhos internos), repassado ao cadastro. */
const redirectQuery = computed(() => {
  const r = route.query.redirect
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : ''
})

/** Para onde ir depois de entrar: só caminhos internos (evita redirecionar para outro site). */
const redirectTarget = computed(() => {
  const r = route.query.redirect
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/dashboard'
})

const err = ref<string|null>(null)

// Login social: na volta, sucesso vai para o destino; erro volta para cá com ?error=<código>.
const socialCallback = computed(() => redirectTarget.value)
const socialErrorCallback = computed(() => redirectQuery.value ? `/login?redirect=${encodeURIComponent(redirectQuery.value)}` : '/login')

// Depois de excluir a conta, o usuário cai aqui com ?conta=excluida.
onMounted(() => {
  if (route.query.conta === 'excluida') useDialog().alert('Sua conta foi excluída. Obrigado por ter usado o VTT 98 SE.', { title: 'Conta excluída' })
})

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
  await useDialog().alert(message, { title: 'Não foi possível entrar', icon: 'warning' })
  err.value = null
})
const isSubmitting = ref(false)
const { withLoading } = useLoadingWindow()

const submitForm = async () => {
  err.value = null

  if (form.email === '' || form.password === '') {
    err.value = 'Preencha todos os campos'
    return
  }

  isSubmitting.value = true
  let navigated = false
  try {
    // A navegação é aguardada DENTRO do withLoading: o "Aguarde" só some quando a rota de destino já
    // carregou (chunk do dashboard + middleware de sessão), em vez de sumir logo após o signIn e deixar
    // o formulário à vista por alguns segundos.
    await withLoading(async () => {
      const { error } = await authClient.signIn.email({
        email: form.email,
        password: form.password,
      })
      if (error) {
        // E-mail ainda não confirmado: leva à página onde se pede um novo e-mail de confirmação.
        if (error.code === 'EMAIL_NOT_VERIFIED') {
          await navigateTo(confirmLink.value)
          navigated = true
          return
        }
        err.value = authErrorMessage(error)
        return
      }
      await navigateTo(redirectTarget.value)
      navigated = true
    }, 'Entrando...')
  } finally {
    // Depois de navegar a página é desmontada; reabilitar o form antes disso só o faria piscar.
    if (!navigated) isSubmitting.value = false
  }
}


const registerLink = computed(() => redirectQuery.value ? `/register?redirect=${encodeURIComponent(redirectQuery.value)}` : '/register')

const forgotLink = computed(() => form.email ? `/esqueci-senha?email=${encodeURIComponent(form.email)}` : '/esqueci-senha')

const confirmLink = computed(() => {
  const q = new URLSearchParams({ email: form.email })
  if (redirectQuery.value) q.set('redirect', redirectQuery.value)
  return `/confirmar-email?${q}`
})

const form = reactive({
  email: '',
  password: '',
})
</script>
