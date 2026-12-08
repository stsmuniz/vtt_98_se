<script setup lang="ts">
/**
 * Administração > Chaves do sistema (FT3/T4.4): liga/desliga partes do sistema sem deploy
 * (`/api/v1/admin/flags`). Cada mudança pede confirmação e vai para o log de auditoria.
 */
import type { MenuDef } from '~/utils/menu'
import { useAdmin } from '~~/composables/useAdmin'
import { useDesktop } from '~~/composables/useDesktop'
import { useDialog } from '~~/composables/useDialog'
import { useWindow } from '~~/composables/useWindow'

type FlagKey = 'uploads' | 'signups' | 'roomCreation' | 'liveStreams' | 'analytics'
interface FlagsResponse {
  keys: { key: FlagKey; env: string; stored: boolean; envOff: boolean }[]
  effective: Record<FlagKey, boolean>
  redisError: boolean
}

const FLAG_INFO: Record<FlagKey, { label: string; off: string }> = {
  uploads: { label: 'Envio de imagens', off: 'Tokens, cenários e documentos novos são recusados.' },
  signups: { label: 'Novos cadastros', off: 'Cadastro por e-mail e primeiro login social são recusados.' },
  roomCreation: { label: 'Criação de salas', off: 'Ninguém cria sala nova; as existentes continuam.' },
  liveStreams: { label: 'Salas ao vivo', off: 'Conexões novas às salas são recusadas; as abertas seguem até reconectar. Use só em emergência de consumo.' },
  analytics: { label: 'Medição de uso', off: 'Nenhum evento de medição é gravado.' },
}

const win = useWindow()
const desktop = useDesktop()
const dialog = useDialog()
const admin = useAdmin()

const { data, pending, error, refresh } = useAsyncData(`admin:flags:${win.id}`, () => $fetch<FlagsResponse>('/api/v1/admin/flags'), { server: false })
watch(admin.revision, () => refresh())

const saving = ref<FlagKey | null>(null)

async function toggle(key: FlagKey, on: boolean) {
  const info = FLAG_INFO[key]
  const ok = await dialog.confirm(
    on ? `Ligar "${info.label}"?` : `Desligar "${info.label}"?\n\n${info.off}`,
    { title: 'Chaves do sistema', icon: on ? 'question' : 'warning' },
  )
  if (!ok) {
    await refresh() // volta a caixa ao estado real
    return
  }
  saving.value = key
  const result = await admin.call(() => $fetch('/api/v1/admin/flags', { method: 'PUT', body: { [key]: on } }), 'Não foi possível mudar a chave.')
  saving.value = null
  if (result) admin.bump()
  else await refresh()
}

const menus = computed<MenuDef[]>(() => [
  {
    id: 'arquivo',
    label: '&Arquivo',
    items: [{ id: 'fechar', label: 'Fe&char', action: () => win.close() }],
  },
  {
    id: 'exibir',
    label: 'E&xibir',
    items: [{ id: 'atualizar', label: 'A&tualizar', icon: 'refresh', shortcut: 'F5', action: () => refresh() }],
  },
  {
    id: 'ajuda',
    label: 'Aj&uda',
    items: [{ id: 'ajuda-admin', label: '&Ajuda sobre a Administração', icon: 'help', shortcut: 'F1', action: () => desktop.openHelp('administracao') }],
  },
])
win.setMenus(menus.value)
win.shortcuts({ f5: () => refresh() })
</script>

<template>
  <div class="admin-window">
    <UiToolbar class="admin-toolbar" label="Ferramentas das chaves">
      <UiToolbarButton label="Atualizar" icon="refresh" @click="refresh()" />
    </UiToolbar>

    <div class="admin-body">
      <AppsAdminSidebar title="Chaves do sistema" icon="settings">
        <p>Desligam partes do sistema na hora, sem publicar uma versão nova. Use quando algo sair do controle (abuso, cota estourando).</p>
        <p>A mudança vale em até 30 segundos em todos os servidores e fica no Log de auditoria.</p>
        <p>Se o próprio Redis estiver fora do ar, use as variáveis <code>FLAG_*=off</code> na Vercel (exige publicar de novo).</p>
      </AppsAdminSidebar>

      <div class="flags-main">
        <p v-if="pending && !data">Carregando…</p>
        <p v-else-if="error">Não foi possível ler as chaves.</p>
        <template v-else-if="data">
          <p v-if="data.redisError" class="flags-warning">
            O Redis não respondeu: as chaves abaixo podem não refletir o que está gravado, e os servidores tratam todas como ligadas.
          </p>
          <UiGroupBox v-for="item in data.keys" :key="item.key" :label="FLAG_INFO[item.key].label">
            <UiCheckbox
              :model-value="item.stored"
              :input-id="`flag-${item.key}`"
              :disabled="saving !== null || data.redisError"
              :label="item.stored ? 'Ligada' : 'Desligada'"
              @update:model-value="(on: boolean) => toggle(item.key, on)"
            />
            <p class="flags-note">Desligada: {{ FLAG_INFO[item.key].off }}</p>
            <p v-if="item.envOff" class="flags-warning">
              Desligada pela variável <code>{{ item.env }}=off</code> no ambiente, que vale mais que esta caixa.
            </p>
          </UiGroupBox>
        </template>
      </div>
    </div>

    <UiStatusBar>
      <UiStatusField grow>{{ saving ? 'Gravando…' : 'Efeito em até 30 s' }}</UiStatusField>
      <UiStatusField>{{ data ? `${Object.values(data.effective).filter(on => !on).length} desligada(s)` : '' }}</UiStatusField>
    </UiStatusBar>
  </div>
</template>

<style scoped src="../../../assets/css/admin.css"></style>
<style scoped>
.flags-main {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  overflow: auto;
  min-width: 0;
  min-height: 0;
  padding-right: var(--sp-1);
}
.flags-main p {
  margin: 0;
}
.flags-note {
  margin-top: var(--sp-1) !important;
}
.flags-warning {
  color: #800000;
  font-weight: bold;
}
</style>
