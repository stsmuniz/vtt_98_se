<script setup lang="ts">
/** Conta do usuário: nome, senha, contas conectadas (login social), plano (beta) e exclusão da conta. */
import { authClient } from '~~/lib/auth-client'
import { authErrorMessage } from '~~/lib/authErrors'
import { SOCIAL_PROVIDERS, socialErrorMessage, socialProviderLabel, type SocialProviderId } from '~~/lib/socialProviders'
import { formatDateTime } from '~/utils/listView'
import { useDesktop } from '~~/composables/useDesktop'
import { useDialog } from '~~/composables/useDialog'
import { useLoadingWindow } from '~~/composables/useLoadingWindow'
import { usePreferences } from '~~/composables/usePreferences'
import { useResourceList } from '~~/composables/useResourceActions'
import { useWindow } from '~~/composables/useWindow'
import { useWindowManager } from '~~/composables/useWindowManager'

const win = useWindow()
const desktop = useDesktop()
const dialog = useDialog()
const { withLoading } = useLoadingWindow()

const tab = ref('geral')
const tabs = [
  { id: 'geral', label: 'Geral' },
  { id: 'senha', label: 'Senha' },
  { id: 'contas', label: 'Contas conectadas' },
  { id: 'plano', label: 'Plano' },
  { id: 'excluir', label: 'Excluir conta' },
]

const user = computed(() => desktop.user.value)
const MIN_PASSWORD = 8

// ---------- Geral ----------
const name = ref(user.value?.name ?? '')
watch(() => user.value?.name, (n) => { if (n && !name.value) name.value = n })
const nameChanged = computed(() => name.value.trim() !== '' && name.value.trim() !== user.value?.name)

async function saveName() {
  const value = name.value.trim()
  if (!value) {
    await dialog.alert('Digite um nome.', { title: 'Nome', icon: 'warning' })
    return
  }
  const { error } = await withLoading(() => authClient.updateUser({ name: value }), 'Salvando nome...')
  if (error) {
    await dialog.alert(error.message ?? 'Não foi possível alterar o nome.', { title: 'Erro', icon: 'error' })
    return
  }
  await dialog.alert('Seu nome foi alterado.', { title: 'Conta' })
}

// ---------- Contas conectadas ----------
type LinkedAccount = { id: string, providerId: string, accountId: string }
const accounts = ref<LinkedAccount[]>([])
const enabledProviders = ref<SocialProviderId[]>([])
const accountsLoaded = ref(false)

async function loadAccounts() {
  const [list, providers] = await Promise.all([
    authClient.listAccounts(),
    $fetch<{ providers: SocialProviderId[] }>('/api/social-providers').catch(() => ({ providers: [] as SocialProviderId[] })),
  ])
  accounts.value = (list.data ?? []) as LinkedAccount[]
  enabledProviders.value = providers.providers
  accountsLoaded.value = true
}
loadAccounts()

/** Conta com senha (e-mail/senha). Sem ela não há senha para pedir ao excluir a conta. */
const hasPassword = computed(() => accounts.value.some(a => a.providerId === 'credential'))
/** Provedores mostrados: os ativos no servidor e os já conectados (mesmo se desativados depois). */
const providerRows = computed(() => SOCIAL_PROVIDERS
  .filter(p => enabledProviders.value.includes(p.id) || accounts.value.some(a => a.providerId === p.id))
  .map(p => ({
    ...p,
    account: accounts.value.find(a => a.providerId === p.id) ?? null,
    enabled: enabledProviders.value.includes(p.id),
  })))

async function connect(provider: SocialProviderId) {
  // Sai da página para o provedor e volta para a área de trabalho com esta janela aberta.
  const back = '/dashboard?abrir=user-account'
  const { error } = await withLoading(() => authClient.linkSocial({
    provider,
    callbackURL: `${back}&conta=conectada`,
    errorCallbackURL: back,
  }), 'Conectando...')
  if (error) await dialog.alert(authErrorMessage(error, 'Não foi possível conectar a conta.'), { title: 'Contas conectadas', icon: 'error' })
}

async function disconnect(account: LinkedAccount) {
  if (accounts.value.length <= 1) {
    await dialog.alert('Esta é a única forma de entrar na sua conta. Crie uma senha (aba Senha) ou conecte outra conta antes de desconectar esta.', { title: 'Contas conectadas', icon: 'warning' })
    return
  }
  const label = socialProviderLabel(account.providerId)
  const ok = await dialog.confirm(`Desconectar a conta ${label}? Você não poderá mais entrar com ela.`, { title: 'Contas conectadas', okLabel: 'Desconectar', cancelLabel: 'Cancelar' })
  if (!ok) return
  const { error } = await withLoading(() => authClient.unlinkAccount({ providerId: account.providerId, accountId: account.accountId }), 'Desconectando...')
  if (error) {
    await dialog.alert(authErrorMessage(error, 'Não foi possível desconectar a conta.'), { title: 'Contas conectadas', icon: 'error' })
    return
  }
  await loadAccounts()
}

// Volta do provedor depois de "Conectar…" (?conta=conectada ou ?error=<código>).
const route = useRoute()
onMounted(async () => {
  const { conta, error, error_description: description, abrir: _abrir, ...rest } = route.query
  if (conta !== 'conectada' && typeof error !== 'string') return
  tab.value = 'contas'
  await navigateTo({ query: rest }, { replace: true })
  if (conta === 'conectada') {
    await dialog.alert('Conta conectada. A partir de agora você também pode entrar com ela.', { title: 'Contas conectadas' })
    return
  }
  const message = socialErrorMessage(String(error), typeof description === 'string' ? description : undefined)
  if (message) await dialog.alert(message, { title: 'Contas conectadas', icon: 'error' })
})

// ---------- Senha ----------
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')

/** Conta só social: a senha é criada pelo mesmo e-mail de "Esqueci minha senha". */
async function sendCreatePasswordMail() {
  const email = user.value?.email
  if (!email) return
  const { error } = await withLoading(() => authClient.requestPasswordReset({ email, redirectTo: '/redefinir-senha' }), 'Enviando...')
  if (error) {
    await dialog.alert(authErrorMessage(error, 'Não foi possível enviar o e-mail.'), { title: 'Criar senha', icon: 'error' })
    return
  }
  await dialog.alert(`Enviamos para ${email} um link para criar a sua senha (vale por 1 hora).`, { title: 'Criar senha' })
}

async function changePassword() {
  const problems: string[] = []
  if (!currentPassword.value) problems.push('Digite a senha atual.')
  if (newPassword.value.length < MIN_PASSWORD) problems.push(`A nova senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`)
  if (newPassword.value !== confirmPassword.value) problems.push('A confirmação não confere com a nova senha.')
  if (problems.length) {
    await dialog.alert(problems.join('\n'), { title: 'Alterar senha', icon: 'warning' })
    return
  }
  const { error } = await withLoading(() => authClient.changePassword({
    currentPassword: currentPassword.value,
    newPassword: newPassword.value,
    revokeOtherSessions: true,
  }), 'Alterando senha...')
  if (error) {
    const wrong = error.code === 'INVALID_PASSWORD'
    await dialog.alert(wrong ? 'A senha atual está incorreta.' : (error.message ?? 'Não foi possível alterar a senha.'), { title: 'Alterar senha', icon: 'error' })
    return
  }
  currentPassword.value = newPassword.value = confirmPassword.value = ''
  await dialog.alert('Senha alterada. As outras sessões abertas foram desconectadas.', { title: 'Alterar senha' })
}

// ---------- Excluir conta ----------
const lists = {
  tokens: (await useResourceList('tokens')).data,
  documents: (await useResourceList('documents')).data,
  scenarios: (await useResourceList('scenarios')).data,
  scenes: (await useResourceList('scenes')).data,
  rooms: (await useResourceList('rooms')).data,
}
const counts = computed(() => ({
  tokens: lists.tokens.value?.length ?? 0,
  documents: lists.documents.value?.length ?? 0,
  scenarios: lists.scenarios.value?.length ?? 0,
  scenes: lists.scenes.value?.length ?? 0,
  rooms: lists.rooms.value?.length ?? 0,
}))
const deletePassword = ref('')
const understood = ref(false)

const canDelete = computed(() => accountsLoaded.value && understood.value && (!hasPassword.value || Boolean(deletePassword.value)))

async function deleteAccount() {
  if (!canDelete.value) return
  const ok = await dialog.confirm(
    'Tem certeza absoluta? Sua conta e tudo o que você criou serão apagados para sempre.',
    { title: 'Excluir conta', icon: 'warning', okLabel: 'Excluir', cancelLabel: 'Cancelar' },
  )
  if (!ok) return
  // Conta sem senha (só login social): o servidor exige ter entrado há menos de 10 minutos.
  const body = hasPassword.value ? { password: deletePassword.value } : {}
  const { error } = await withLoading(() => authClient.deleteUser(body), 'Excluindo conta...', 'delete')
  if (error) {
    const wrong = error.code === 'INVALID_PASSWORD'
    await dialog.alert(wrong ? 'Senha incorreta. A conta não foi excluída.' : (error.message ?? 'Não foi possível excluir a conta.'), { title: 'Excluir conta', icon: 'error' })
    return
  }
  const wm = useWindowManager()
  for (const w of [...wm.windows.value]) wm.unregister(w.id)
  usePreferences().reset()
  await navigateTo('/login?conta=excluida')
}

const nameId = useId()
</script>

<template>
  <div class="account">
    <UiTabs v-model="tab" :tabs="tabs">
      <template #geral>
        <div class="account-head">
          <UiIcon name="users" :size="48" />
          <div>
            <strong>{{ user?.name }}</strong>
            <p>{{ user?.email }}</p>
          </div>
        </div>
        <UiGroupBox label="Dados da conta">
          <div class="field-row-stacked">
            <label :for="nameId">Nome:</label>
            <input :id="nameId" v-model="name" type="text" maxlength="80" data-test="account-name">
          </div>
          <UiTextField :model-value="user?.email ?? ''" label="E-mail:" disabled hint="O e-mail não pode ser alterado por enquanto." />
          <p v-if="user?.createdAt" class="muted">Conta criada em {{ formatDateTime(user.createdAt) }}</p>
          <div class="row-end">
            <button type="button" :disabled="!nameChanged" data-test="account-save-name" @click="saveName">Salvar nome</button>
          </div>
        </UiGroupBox>
      </template>

      <template #senha>
        <div v-if="accountsLoaded && !hasPassword" class="stack">
          <div class="account-head">
            <UiIcon name="password" :size="32" />
            <p>
              Você entra com uma conta conectada ({{ accounts.map(a => socialProviderLabel(a.providerId)).join(', ') }})
              e ainda não tem senha no VTT 98 SE. Para poder entrar também com e-mail e senha, enviaremos um link
              para {{ user?.email }}.
            </p>
          </div>
          <div class="row-end">
            <button type="button" data-test="account-create-password" @click="sendCreatePasswordMail">Enviar e-mail para criar senha</button>
          </div>
        </div>
        <form v-else class="stack" @submit.prevent="changePassword">
          <UiTextField v-model="currentPassword" type="password" label="Senha atual:" autocomplete="current-password" stacked />
          <UiTextField v-model="newPassword" type="password" label="Nova senha:" autocomplete="new-password" stacked :hint="`Pelo menos ${MIN_PASSWORD} caracteres.`" />
          <UiTextField v-model="confirmPassword" type="password" label="Confirme a nova senha:" autocomplete="new-password" stacked />
          <p class="muted">Ao alterar a senha, as outras sessões abertas (outros navegadores e aparelhos) são desconectadas.</p>
          <div class="row-end">
            <button type="submit">Alterar senha</button>
          </div>
        </form>
      </template>

      <template #contas>
        <div class="stack">
          <p class="plain">Conecte contas de outros serviços para entrar no VTT 98 SE com elas.</p>
          <p v-if="accountsLoaded && !providerRows.length" class="plain">Nenhum serviço de login está disponível no momento.</p>
          <ul v-else class="provider-list" data-test="account-providers">
            <li v-for="p in providerRows" :key="p.id">
              <span class="provider-name"><UiIcon :name="`social-${p.id}`" :size="16" />{{ p.label }}</span>
              <span class="provider-status">{{ p.account ? 'Conectada' : 'Não conectada' }}</span>
              <button v-if="p.account" type="button" :data-provider="p.id" @click="disconnect(p.account)">Desconectar</button>
              <button v-else type="button" :data-provider="p.id" :disabled="!p.enabled" @click="connect(p.id)">Conectar…</button>
            </li>
          </ul>
        </div>
      </template>

      <template #plano>
        <div class="account-head">
          <UiIcon name="info" :size="32" />
          <div>
            <strong>Plano atual: Beta gratuito</strong>
            <p>Durante o beta, todos os recursos estão liberados sem custo.</p>
          </div>
        </div>
        <div class="row-end">
          <button type="button" disabled title="Indisponível durante o beta">Mudar plano…</button>
        </div>
      </template>

      <template #excluir>
        <div class="account-head">
          <UiIcon name="warning" :size="32" />
          <p>
            Excluir a conta apaga <strong>permanentemente</strong> seus dados e tudo o que você criou,
            inclusive as imagens enviadas. Esta ação não pode ser desfeita.
          </p>
        </div>
        <UiGroupBox label="Será apagado">
          <ul class="delete-list" data-test="account-delete-counts">
            <li>{{ counts.tokens }} token(s)</li>
            <li>{{ counts.documents }} documento(s)</li>
            <li>{{ counts.scenarios }} cenário(s)</li>
            <li>{{ counts.scenes }} cena(s)</li>
            <li>{{ counts.rooms }} sala(s) — os jogadores conectados serão desconectados</li>
          </ul>
        </UiGroupBox>
        <UiTextField v-if="hasPassword" v-model="deletePassword" type="password" label="Digite sua senha para confirmar:" autocomplete="current-password" stacked data-test="account-delete-password" />
        <p v-else-if="accountsLoaded" class="plain">
          Sua conta não tem senha: por segurança, ela só pode ser excluída até 10 minutos depois de entrar.
          Se for preciso, saia e entre de novo.
        </p>
        <UiCheckbox v-model="understood" label="Entendo que esta ação não pode ser desfeita." data-test="account-delete-understood" />
        <div class="row-end">
          <button type="button" :disabled="!canDelete" data-test="account-delete" @click="deleteAccount">Excluir minha conta</button>
        </div>
      </template>
    </UiTabs>

    <div class="account-buttons">
      <button type="button" class="default" @click="win.close()">Fechar</button>
    </div>
  </div>
</template>

<style scoped>
.account {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  gap: var(--sp-3);
}
.account-head {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-4);
}
.account-head p {
  margin: var(--sp-1) 0 0;
}
.field-row-stacked input {
  height: auto;
  font: inherit;
}
.stack {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}
.muted {
  margin: 0;
  color: var(--c-shadow);
}
.row-end {
  display: flex;
  justify-content: flex-end;
}
.plain {
  margin: 0;
}
.provider-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}
.provider-list li {
  display: grid;
  grid-template-columns: 1fr auto auto;
  align-items: center;
  gap: var(--sp-3);
}
.provider-list button {
  min-width: 110px;
}
.provider-name {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
}
.provider-status {
  color: var(--c-shadow);
}
.delete-list {
  margin: 0;
  padding-left: var(--sp-5);
}
.account-buttons {
  display: flex;
  justify-content: flex-end;
  flex-shrink: 0;
}
.account-buttons button {
  min-width: 75px;
}
</style>
