<script setup lang="ts">
/**
 * Quem está na sala agora (Ferramentas > Participantes), só para o mestre. Aqui o mestre também
 * atribui um token a cada jogador (que passa a poder movê-lo e editar os valores dos atributos
 * dele), tira essa atribuição e remove o jogador da sala (o mesmo que Configurações de Sala).
 */
type Participant = { id: string; name: string; role: 'gm' | 'player' }

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  participants: Participant[]
  selfId?: string
  /** participantId -> id do token da sala atribuído a ele. */
  assignments: Record<string, number>
  /** Tokens da sala (só para mostrar o nome do atribuído). */
  tokens: { id: number; name: string }[]
}>()
const emit = defineEmits<{
  'assign-token': [participant: Participant]
  'remove-token': [participant: Participant]
  kick: [participant: Participant]
}>()

function canManage(participant: Participant) {
  return participant.role !== 'gm' && participant.id !== props.selfId
}

/** Nome do token atribuído ('' = nenhum; "(removido da sala)" se o token já não existe). */
function tokenLabel(participant: Participant): string {
  const tokenId = props.assignments[participant.id]
  if (tokenId === undefined) return ''
  return props.tokens.find(t => t.id === tokenId)?.name ?? '(removido da sala)'
}
</script>

<template>
  <DesktopInlineWindow id="participantes" v-model:open="open" title="Participantes" icon="users" :width="520" :height="320">
    <div class="sunken-panel participants-panel">
      <table class="interactive participants-table" data-test="participants-table">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Papel</th>
            <th>Token</th>
            <th class="actions-col">Ações</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="participant in participants" :key="participant.id">
            <td>{{ participant.name }}<span v-if="participant.id === selfId" class="self"> (você)</span></td>
            <td>{{ participant.role === 'gm' ? 'Mestre' : 'Jogador' }}</td>
            <td data-test="participant-token">{{ tokenLabel(participant) }}</td>
            <td class="actions-cell">
              <template v-if="canManage(participant)">
                <button
                  type="button"
                  class="action-button"
                  :title="`Atribuir token: escolhe o token que ${participant.name} poderá mover e cujos valores poderá editar`"
                  :aria-label="`Atribuir token a ${participant.name}`"
                  data-test="assign-token"
                  @click="emit('assign-token', participant)"
                >
                  <UiIcon name="token" :size="32" :display-size="24" overlay="new" />
                </button>
                <button
                  type="button"
                  class="action-button"
                  :title="`Remover token: ${participant.name} deixa de controlar o token (só o mestre volta a editá-lo)`"
                  :aria-label="`Remover o token de ${participant.name}`"
                  :disabled="assignments[participant.id] === undefined"
                  data-test="remove-token"
                  @click="emit('remove-token', participant)"
                >
                  <UiIcon name="token" :size="32" :display-size="24" overlay="delete" />
                </button>
                <button
                  type="button"
                  class="action-button"
                  :title="`Remover participante: ${participant.name} é desconectado e não volta à sala`"
                  :aria-label="`Remover ${participant.name} da sala`"
                  data-test="kick-participant"
                  @click="emit('kick', participant)"
                >
                  <UiIcon name="user" :size="32" :display-size="24" overlay="delete" />
                </button>
              </template>
            </td>
          </tr>
          <tr v-if="!participants.length">
            <td colspan="4" class="empty">Ninguém conectado.</td>
          </tr>
        </tbody>
      </table>
    </div>
  </DesktopInlineWindow>
</template>

<style scoped>
.participants-panel {
  flex: 1 1 auto;
  min-height: 0;
}
.participants-table {
  width: 100%;
}
.participants-table .actions-col {
  width: 1%;
  white-space: nowrap;
}
.actions-cell {
  text-align: right;
  padding: 1px;
  white-space: nowrap;
}
.action-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 0;
  padding: var(--sp-1);
}
.action-button:disabled {
  opacity: 0.5;
}
.self,
.empty {
  color: var(--c-text-disabled);
}
</style>
