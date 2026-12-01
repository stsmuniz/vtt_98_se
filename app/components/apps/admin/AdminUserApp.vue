<script setup lang="ts">
/** Administração > Usuários > Propriedades: abas Geral, Conteúdo e Sessões de uma conta. */
import { formatWhen, useAdmin } from '~~/composables/useAdmin'
import { accountStatus, useAdminUserActions } from '~~/composables/useAdminUserActions'
import { useDesktop } from '~~/composables/useDesktop'
import { useWindow } from '~~/composables/useWindow'

const props = defineProps<{ userId: string }>()

interface UserDetails {
  id: string
  name: string
  email: string
  emailVerified: boolean
  role: string | null
  banned: boolean | null
  banReason: string | null
  banExpires: string | null
  createdAt: string
  updatedAt: string
  counts: { tokens: number; documents: number; scenarios: number; scenes: number; rooms: number; openRooms: number }
  sessions: { id: string; createdAt: string; updatedAt: string; expiresAt: string; ipAddress: string | null; userAgent: string | null }[]
}

const win = useWindow()
const desktop = useDesktop()
const admin = useAdmin()
const actions = useAdminUserActions(win.id)

const { data, error, refresh } = useAsyncData(
  `admin:user:${props.userId}`,
  () => $fetch<UserDetails>(`/api/v1/admin/users/${encodeURIComponent(props.userId)}`),
  { server: false },
)
watch(admin.revision, () => refresh())
// Conta excluída (por aqui ou em outra janela): fecha.
watch(error, (e) => { if ((e as { statusCode?: number } | null)?.statusCode === 404) win.close() })

const tab = ref('geral')
const tabs = [
  { id: 'geral', label: 'Geral' },
  { id: 'conteudo', label: 'Conteúdo' },
  { id: 'sessoes', label: 'Sessões' },
]

const u = computed(() => data.value ?? null)
const isSelf = computed(() => u.value?.id === desktop.user.value?.id)
const isAdmin = computed(() => u.value?.role === 'admin')

const contentRows = computed(() => {
  const c = u.value?.counts
  if (!c) return []
  return [
    { label: 'Tokens', value: c.tokens, kind: 'tokens' },
    { label: 'Documentos', value: c.documents, kind: 'documents' },
    { label: 'Cenários', value: c.scenarios, kind: 'scenarios' },
    { label: 'Cenas', value: c.scenes, kind: 'scenes' },
    { label: 'Salas', value: c.rooms, kind: 'rooms', extra: `${c.openRooms} aberta(s)` },
  ]
})

function openContent(kind?: string) {
  if (!u.value) return
  desktop.openApp('admin-content', { userId: u.value.id, userName: u.value.name, kind })
}

/** Navegador e sistema, resumidos do user agent. */
function describeAgent(ua: string | null): string {
  if (!ua) return 'Desconhecido'
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navegador'
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : ''
  return os ? `${browser} em ${os}` : browser
}
</script>

<template>
  <div class="admin-user">
    <p v-if="!u" class="loading">{{ error ? 'Não foi possível carregar a conta.' : 'Carregando…' }}</p>
    <template v-else>
      <UiTabs v-model="tab" :tabs="tabs">
        <template #geral>
          <div class="head">
            <UiIcon :name="isAdmin ? 'computer' : u.banned ? 'lock' : 'user'" :size="32" />
            <div>
              <p class="name">{{ u.name }}</p>
              <p>{{ u.email }}</p>
            </div>
          </div>
          <hr>
          <dl class="props">
            <dt>Papel:</dt>
            <dd>{{ isAdmin ? 'Administrador' : 'Usuário' }}</dd>
            <dt>Situação:</dt>
            <dd>{{ accountStatus(u) }}</dd>
            <template v-if="u.banned">
              <dt>Motivo:</dt>
              <dd>{{ u.banReason || '-' }}</dd>
            </template>
            <dt>E-mail:</dt>
            <dd>{{ u.emailVerified ? 'Confirmado' : 'Não confirmado' }}</dd>
            <dt>Cadastro:</dt>
            <dd>{{ formatWhen(u.createdAt) }}</dd>
            <dt>Alterado:</dt>
            <dd>{{ formatWhen(u.updatedAt) }}</dd>
            <dt>Id:</dt>
            <dd class="mono">{{ u.id }}</dd>
          </dl>
          <hr>
          <div class="buttons">
            <button v-if="u.banned" type="button" @click="actions.unban(u)">Reativar conta…</button>
            <button v-else type="button" :disabled="isSelf || isAdmin" @click="actions.ban(u)">Suspender…</button>
            <button type="button" @click="actions.sendMail(u)">Enviar e-mail…</button>
            <button type="button" @click="actions.resetPassword(u)">Redefinir senha…</button>
            <button v-if="!u.emailVerified" type="button" @click="actions.verifyEmail(u)">Confirmar e-mail…</button>
            <button v-if="!u.emailVerified" type="button" @click="actions.resendVerification(u)">Reenviar confirmação</button>
            <button v-if="isAdmin" type="button" :disabled="isSelf" @click="actions.setRole(u, 'user')">Remover admin…</button>
            <button v-else type="button" :disabled="Boolean(u.banned)" @click="actions.setRole(u, 'admin')">Tornar admin…</button>
            <button type="button" :disabled="isSelf || isAdmin" @click="actions.remove(u)">Excluir conta…</button>
          </div>
        </template>

        <template #conteudo>
          <table class="counts">
            <tbody>
              <tr v-for="row in contentRows" :key="row.kind">
                <th scope="row">{{ row.label }}</th>
                <td class="num">{{ row.value }}</td>
                <td>{{ row.extra ?? '' }}</td>
                <td><button type="button" :disabled="!row.value" @click="openContent(row.kind)">Ver…</button></td>
              </tr>
            </tbody>
          </table>
          <p class="hint">Abre a Moderação filtrada por esta conta.</p>
        </template>

        <template #sessoes>
          <p v-if="!u.sessions.length">Nenhuma sessão aberta.</p>
          <ul v-else class="sessions">
            <li v-for="s in u.sessions" :key="s.id">
              <strong>{{ describeAgent(s.userAgent) }}</strong>
              <span>IP {{ s.ipAddress || 'desconhecido' }}</span>
              <span>Último uso: {{ formatWhen(s.updatedAt) }} · Vence: {{ formatWhen(s.expiresAt) }}</span>
            </li>
          </ul>
          <div class="buttons">
            <button type="button" :disabled="isSelf || !u.sessions.length" @click="actions.revokeSessions(u)">Encerrar todas as sessões…</button>
          </div>
        </template>
      </UiTabs>
      <div class="dialog-buttons">
        <button type="button" class="default" @click="win.close()">Fechar</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.admin-user {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  padding: var(--sp-2);
  flex: 1 1 auto;
  min-height: 0;
}
.admin-user :deep(.ui-tabs) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.admin-user :deep(.ui-tabpanel) {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}
.loading {
  margin: var(--sp-3);
}
.head {
  display: flex;
  gap: var(--sp-3);
  align-items: center;
}
.head p {
  margin: 0;
  overflow-wrap: anywhere;
}
.name {
  font-weight: bold;
}
.props {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: var(--sp-1) var(--sp-3);
  margin: 0;
}
.props dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.mono {
  font-family: var(--font-mono);
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
  margin-top: var(--sp-2);
}
.counts {
  border-collapse: collapse;
}
.counts th {
  text-align: left;
  font-weight: normal;
  padding-right: var(--sp-4);
}
.counts td {
  padding: var(--sp-1) var(--sp-2);
}
.num {
  text-align: right;
}
.hint {
  color: var(--c-text-disabled);
}
.sessions {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}
.sessions li {
  display: flex;
  flex-direction: column;
  padding: var(--sp-1) var(--sp-2);
  box-shadow: var(--bevel-thin-sunken);
  background: var(--c-window);
}
.dialog-buttons {
  display: flex;
  justify-content: flex-end;
}
</style>
