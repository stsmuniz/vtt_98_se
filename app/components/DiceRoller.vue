<script setup lang="ts">
import {
  buildNotation,
  DEFAULT_DICE_OPTIONS,
  DICE_TYPES,
  dieMuted,
  dieTitle,
  MAX_DICE_GROUPS,
  MAX_NOTATION_LENGTH,
  rollSummaryParts,
  type DiceGroup,
  type DiceOptions,
  type DiceType,
} from "~~/lib/rollDice";
import { DICE_PRESETS, presetDefaults, presetNotation, type DicePreset } from "~~/lib/dicePresets";
import { useDiceSession } from "~~/composables/useDiceSession";
import { useDialog } from "~~/composables/useDialog";
import { useWindow } from "~~/composables/useWindow";
import { saveLocalPopupMode } from "~~/composables/useDiceSession";
import type { MenuDef } from "~/utils/menu";

// Rolador de dados. As abas "Dados" e "Opções" montam uma notação da biblioteca
// @dice-roller/rpg-dice-roller (lib/rollDice.ts: buildNotation); a aba "Notação" deixa o
// usuário escrever a sua e a aba "Presets" monta testes prontos de sistemas populares
// (lib/dicePresets.ts). Rola o que a aba ativa descreve (a linha "Rolar:" mostra o quê).
const props = withDefaults(defineProps<{ scope?: 'local' | 'room' }>(), { scope: 'local' })
const session = useDiceSession(props.scope)
const quantity = ref(1)
const dice = ref<DiceType>(20)
const options = reactive<DiceOptions>({ ...DEFAULT_DICE_OPTIONS })
const hidden = ref(false)
// d2 como cara-ou-coroa: a escolha vai junto com a rolagem, então todos na sala veem igual.
const coin = ref(false)
const diceGroups = ref<DiceGroup[]>([])
const customNotation = ref('')
const rolling = ref(false)

const tab = ref('dados')
const tabs = [
  { id: 'dados', label: 'Dados' },
  { id: 'opcoes', label: 'Opções' },
  { id: 'presets', label: 'Presets' },
  { id: 'notacao', label: 'Notação' },
]

// Presets: cada um guarda os próprios valores, então trocar de preset e voltar não os perde.
const presetId = ref(DICE_PRESETS[0]!.id)
const preset = computed<DicePreset>(() => DICE_PRESETS.find(p => p.id === presetId.value) ?? DICE_PRESETS[0]!)
const presetValues = reactive<Record<string, Record<string, number | boolean | string>>>({})
watch(presetId, () => { presetValues[preset.value.id] ??= presetDefaults(preset.value) }, { immediate: true })
const currentPresetValues = computed(() => presetValues[preset.value.id] ?? presetDefaults(preset.value))
/** Presets agrupados por sistema, na ordem do catálogo (para os <optgroup>). */
const presetGroups = computed(() => {
  const groups: { system: string; presets: DicePreset[] }[] = []
  for (const p of DICE_PRESETS) {
    const group = groups.find(g => g.system === p.system)
    if (group) group.presets.push(p)
    else groups.push({ system: p.system, presets: [p] })
  }
  return groups
})
const presetBuiltNotation = computed(() => presetNotation(preset.value, currentPresetValues.value))

function resetPreset() {
  presetValues[preset.value.id] = presetDefaults(preset.value)
}

const isRoom = props.scope === 'room'
const uid = (name: string) => `dice-${name}-${props.scope}`

/** Grupos que entram na rolagem: a lista, ou (com ela vazia) a Qtde e o dado da tela. */
const activeGroups = computed<DiceGroup[]>(() => diceGroups.value.length > 0
  ? diceGroups.value
  : [{ quantity: Math.max(1, Math.trunc(Number(quantity.value)) || 1), faces: dice.value }])
const builtNotation = computed(() => buildNotation(activeGroups.value, options))
/** Campos numéricos vazios chegam como '' (v-model.number): contam como "sem valor". */
const hasSuccess = computed(() => options.success !== null && String(options.success) !== '')
const notationToRoll = computed(() => (
  tab.value === 'notacao' ? customNotation.value.trim()
  : tab.value === 'presets' ? presetBuiltNotation.value
  : builtNotation.value
))
const rollSourceLabel = computed(() => (
  tab.value === 'notacao' ? ' (notação personalizada)'
  : tab.value === 'presets' ? ` (${preset.value.system}: ${preset.value.name})`
  : ''
))

// Espera entre rolagens na sala (jogadores): o botão fica desabilitado com a contagem. O
// servidor é quem impõe o limite; isto só evita o clique que seria recusado.
const now = ref(Date.now())
const cooldownLeft = computed(() => (isRoom ? Math.max(0, Math.ceil((session.cooldownUntil.value - now.value) / 1000)) : 0))
let cooldownTimer: ReturnType<typeof setInterval> | null = null
function stopCooldownTimer() {
  if (cooldownTimer) clearInterval(cooldownTimer)
  cooldownTimer = null
}
watch(() => session.cooldownUntil.value, (until) => {
  stopCooldownTimer()
  if (until <= Date.now()) return
  now.value = Date.now()
  cooldownTimer = setInterval(() => {
    now.value = Date.now()
    if (now.value >= session.cooldownUntil.value) stopCooldownTimer()
  }, 250)
}, { immediate: true })
onBeforeUnmount(stopCooldownTimer)

// O rolador pessoal rola no navegador: já baixa a biblioteca (grande, por causa do mathjs)
// para a primeira rolagem não esperar por ela. Na sala quem rola é o servidor.
if (!isRoom) onMounted(() => { import('~~/lib/diceEngine').catch(() => {}) })

// Fora da sala o próprio usuário escolhe como o resultado aparece (na sala é config. do mestre).
if (!isRoom) {
  const win = useWindow()
  const POPUPS = [
    { value: 'window', label: '&Janela de resultado' },
    { value: 'joey', label: '&Joey (mascote)' },
    { value: 'off', label: '&Nenhum' },
  ] as const
  const menus = computed<MenuDef[]>(() => [
    {
      id: 'configuracoes',
      label: '&Configurações',
      items: POPUPS.map(option => ({
        id: `popup-${option.value}`,
        type: 'radio' as const,
        label: option.label,
        checked: session.popupMode.value === option.value,
        action: () => { session.popupMode.value = option.value; saveLocalPopupMode(option.value) },
      })),
    },
  ])
  win.setMenus(menus.value)
  watch(menus, m => win.setMenus(m))
}

function diceLabel(faces: DiceType) {
  return faces === 'F' ? 'Fudge' : `D${faces}`
}

async function addDice() {
  if (diceGroups.value.length >= MAX_DICE_GROUPS) {
    await useDialog().alert(`Máximo de ${MAX_DICE_GROUPS} grupos de dados por rolagem.`)
    return
  }
  diceGroups.value.push({ quantity: Math.max(1, Math.trunc(Number(quantity.value)) || 1), faces: dice.value })
}

function removeDice(index: number) {
  diceGroups.value.splice(index, 1)
}

function resetOptions() {
  Object.assign(options, DEFAULT_DICE_OPTIONS)
}

/** Copia a notação montada pelas abas Dados/Opções para o campo, como ponto de partida. */
/** Leva a notação do preset para a aba Notação, para ajustar à mão. */
function editPresetNotation() {
  customNotation.value = presetBuiltNotation.value
  tab.value = 'notacao'
}

function copyBuiltNotation() {
  customNotation.value = builtNotation.value
}

async function rollDice() {
  if (rolling.value || !session.canRoll.value || cooldownLeft.value > 0) return
  if (!notationToRoll.value) {
    await useDialog().alert('Escreva a notação dos dados na aba Notação.')
    return
  }
  rolling.value = true
  try {
    // Medição: de qual aba veio a rolagem, ou `moeda` (um d2 com "cara ou coroa" marcado).
    const source = coin.value && /d2(?!\d)/i.test(notationToRoll.value) ? 'moeda' : tab.value
    await session.roll(notationToRoll.value, session.isOwner.value && hidden.value, coin.value, source)
  } catch (error) {
    await useDialog().alert((error as Error).message)
  } finally {
    rolling.value = false
  }
}

async function clearHistory() {
  try {
    if (isRoom) {
      if (!await useDialog().confirm('Apagar o histórico de rolagens da sala para todos?')) return
      await session.clearRoomHistory()
    } else {
      session.clearLocal()
    }
  } catch (error) {
    await useDialog().alert((error as Error).message)
  }
}

function showRoll(roll: typeof session.rolls.value[number]) {
  session.latest.value = roll
  session.openResult()
}

/** Reaproveita a notação de uma rolagem do histórico na aba Notação. */
function reuseRoll(roll: typeof session.rolls.value[number]) {
  customNotation.value = roll.input
  tab.value = 'notacao'
}

function formatTime(at: number) {
  return new Date(at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}
</script>

<template>
  <section class="dice-roller-container">
    <UiTabs v-model="tab" :tabs="tabs" class="dice-tabs">
      <template #dados>
        <fieldset class="dice-selector-fieldset">
          <legend>Escolha o dado</legend>
          <button
              v-for="d in DICE_TYPES"
              :key="d"
              type="button"
              class="dice-selector-button"
              :class="{ selected: dice === d }"
              :aria-pressed="dice === d"
              @click="dice = d"
          >
            <DiceFace :faces="d" :size="32" />
            <span>{{ diceLabel(d) }}</span>
          </button>
        </fieldset>
        <div class="dice-settings-container">
          <div class="attribute-container">
            <label :for="uid('quantity')">Qtde</label>
            <input class="attribute-item" v-model.number="quantity" type="number" :id="uid('quantity')" min="1" max="200" />
          </div>
          <div class="attribute-container">
            <label :for="uid('mod')" title="Somado ao total; negativo subtrai">Mod (+/-)</label>
            <input class="attribute-item" v-model.number="options.mod" type="number" :id="uid('mod')" min="-1000" max="1000" />
          </div>
          <div class="attribute-container">
            <label :for="uid('combine')">Rolagem</label>
            <select v-model="options.combine" :id="uid('combine')">
              <option value="sum">Soma</option>
              <option value="separate">Separado</option>
            </select>
          </div>
        </div>
        <div class="dice-pool" v-if="diceGroups.length">
          <div class="dice-pool-item" v-for="(group, index) in diceGroups" :key="index">
            <span>{{ group.quantity }}d{{ group.faces }}</span>
            <button type="button" class="dice-pool-remove" title="Remover dado" @click.prevent="removeDice(index)">&times;</button>
          </div>
        </div>
        <button type="button" class="add-button" @click.prevent="addDice">Adicionar dado</button>
      </template>

      <template #opcoes>
        <div class="options-grid">
          <label :for="uid('keep')">Manter</label>
          <div class="option-row">
            <select v-model="options.keep" :id="uid('keep')">
              <option value="none">Todos os dados</option>
              <option value="kh">Manter os maiores</option>
              <option value="kl">Manter os menores</option>
              <option value="dh">Descartar os maiores</option>
              <option value="dl">Descartar os menores</option>
            </select>
            <input v-model.number="options.keepCount" type="number" min="1" class="small-input" aria-label="Quantos dados" :disabled="options.keep === 'none'" />
          </div>

          <label :for="uid('explode')">Explodir</label>
          <div class="option-row">
            <select v-model="options.explode" :id="uid('explode')">
              <option value="none">Não</option>
              <option value="!">Explodir (rola outro)</option>
              <option value="!!">Composto (soma no dado)</option>
              <option value="!p">Penetrante (outro, -1)</option>
            </select>
            <span>em &gt;=</span>
            <input v-model.number="options.explodeAt" type="number" class="small-input" placeholder="máx" aria-label="Explodir quando o dado for maior ou igual a" :disabled="options.explode === 'none'" />
          </div>

          <label :for="uid('reroll')">Rerrolar</label>
          <div class="option-row">
            <select v-model="options.reroll" :id="uid('reroll')">
              <option value="none">Não</option>
              <option value="r">Até passar</option>
              <option value="ro">Uma vez</option>
            </select>
            <span>se &lt;=</span>
            <input v-model.number="options.rerollAt" type="number" class="small-input" aria-label="Rerrolar quando o dado for menor ou igual a" :disabled="options.reroll === 'none'" />
          </div>

          <label :for="uid('unique')">Repetidos</label>
          <div class="option-row">
            <select v-model="options.unique" :id="uid('unique')">
              <option value="none">Permitir</option>
              <option value="u">Rerrolar até não repetir</option>
              <option value="uo">Rerrolar uma vez</option>
            </select>
          </div>

          <span>Limites</span>
          <div class="option-row">
            <label :for="uid('min')">mín.</label>
            <input v-model.number="options.min" type="number" class="small-input" :id="uid('min')" title="Dados abaixo disto passam a valer isto" />
            <label :for="uid('max')">máx.</label>
            <input v-model.number="options.max" type="number" class="small-input" :id="uid('max')" title="Dados acima disto passam a valer isto" />
          </div>

          <span>Sucessos</span>
          <div class="option-row">
            <label :for="uid('success')">&gt;=</label>
            <input v-model.number="options.success" type="number" class="small-input" :id="uid('success')" title="Conta quantos dados atingem o alvo, em vez de somar" />
            <label :for="uid('failure')">falha &lt;=</label>
            <input v-model.number="options.failure" type="number" class="small-input" :id="uid('failure')" title="Cada dado aqui desconta um sucesso" :disabled="!hasSuccess" />
          </div>

          <span>Críticos</span>
          <div class="option-row">
            <label :for="uid('cs')">&gt;=</label>
            <input v-model.number="options.critSuccess" type="number" class="small-input" :id="uid('cs')" title="Marca o dado como crítico (não muda o total)" />
            <label :for="uid('cf')">falha &lt;=</label>
            <input v-model.number="options.critFailure" type="number" class="small-input" :id="uid('cf')" title="Marca o dado como falha crítica (não muda o total)" />
          </div>

          <label :for="uid('sort')">Ordenar</label>
          <div class="option-row">
            <select v-model="options.sort" :id="uid('sort')">
              <option value="none">Ordem rolada</option>
              <option value="sa">Crescente</option>
              <option value="sd">Decrescente</option>
            </select>
          </div>
        </div>
        <button type="button" class="reset-button" @click.prevent="resetOptions">Restaurar padrões</button>
      </template>

      <template #presets>
        <div class="options-grid">
          <label :for="uid('preset')">Sistema</label>
          <select v-model="presetId" :id="uid('preset')" class="preset-select">
            <optgroup v-for="group in presetGroups" :key="group.system" :label="group.system">
              <option v-for="p in group.presets" :key="p.id" :value="p.id">{{ p.name }}</option>
            </optgroup>
          </select>
          <template v-for="field in preset.fields" :key="`${preset.id}-${field.id}`">
            <template v-if="field.type === 'checkbox'">
              <span />
              <div class="hidden-roll" :title="field.hint">
                <input :id="uid(`preset-${field.id}`)" v-model="currentPresetValues[field.id]" type="checkbox" :true-value="1" :false-value="0">
                <label :for="uid(`preset-${field.id}`)">{{ field.label }}</label>
              </div>
            </template>
            <template v-else>
              <label :for="uid(`preset-${field.id}`)" :title="field.hint">{{ field.label }}</label>
              <div class="option-row">
                <select v-if="field.type === 'select'" v-model.number="currentPresetValues[field.id]" :id="uid(`preset-${field.id}`)">
                  <option v-for="o in field.options" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
                <input v-else v-model.number="currentPresetValues[field.id]" type="number" class="small-input" :id="uid(`preset-${field.id}`)" :min="field.min" :max="field.max" :title="field.hint" />
              </div>
            </template>
          </template>
        </div>
        <p class="preset-description">{{ preset.description }}</p>
        <div class="preset-buttons">
          <button type="button" @click.prevent="editPresetNotation">Editar na aba Notação</button>
          <button type="button" @click.prevent="resetPreset">Restaurar padrões</button>
        </div>
      </template>

      <template #notacao>
        <label :for="uid('notation')">Notação personalizada</label>
        <input
            v-model="customNotation"
            type="text"
            class="notation-input"
            :id="uid('notation')"
            :maxlength="MAX_NOTATION_LENGTH"
            placeholder="ex.: 4d6kh3; 1d20+5"
            autocomplete="off"
            spellcheck="false"
            @keydown.enter.prevent="rollDice"
        />
        <button type="button" class="copy-button" @click.prevent="copyBuiltNotation">Copiar das abas Dados/Opções</button>
        <dl class="notation-help">
          <dt>2d6+1d8+3</dt><dd>soma dados e números (também - * / e parênteses)</dd>
          <dt>d%  dF</dt><dd>percentil (d100) e Fudge/Fate (-1, 0, +1)</dd>
          <dt>4d6kh3  2d20kl1</dt><dd>manter os maiores/menores (dh/dl descartam)</dd>
          <dt>3d6!  3d6!!  3d6!p</dt><dd>explodir, composto, penetrante</dd>
          <dt>4d6r&lt;=2  4d6ro&lt;2</dt><dd>rerrolar (ro = uma vez)</dd>
          <dt>5d10&gt;=8f&lt;=1</dt><dd>conta sucessos (e falhas)</dd>
          <dt>1d20cs&gt;=19cf&lt;=2</dt><dd>marca crítico/falha crítica</dd>
          <dt>4d6u  4d6min2max5  4d6sd</dt><dd>sem repetidos, limites, ordenar</dd>
          <dt>{2d6, 1d8}kh1</dt><dd>grupo: fica a maior sub-rolagem</dd>
          <dt>floor(3d6/2)</dt><dd>funções: floor, ceil, round, abs, min, max...</dd>
          <dt>1d20 [ataque]</dt><dd>descrição logo depois do dado</dd>
          <dt>1d20+5; 2d6+3</dt><dd>";" separa rolagens com totais próprios</dd>
        </dl>
      </template>
    </UiTabs>

    <div class="roll-set">
      <p class="notation-preview">
        <span class="preview-label">Rolar{{ rollSourceLabel }}:</span>
        <code>{{ notationToRoll || '(vazia)' }}</code>
      </p>
      <div class="hidden-roll">
        <input :id="uid('coin')" type="checkbox" v-model="coin">
        <label :for="uid('coin')">d2 como cara ou coroa</label>
      </div>
      <div v-if="session.isOwner.value" class="hidden-roll">
        <input :id="uid('hidden')" type="checkbox" v-model="hidden">
        <label :for="uid('hidden')">Rolagem escondida (só o mestre vê)</label>
      </div>
      <button type="button" class="roll-button" :disabled="rolling || !session.canRoll.value || cooldownLeft > 0" @click.prevent="rollDice">{{ cooldownLeft > 0 ? `Aguarde ${cooldownLeft}s` : 'Rolar' }}</button>
      <p v-if="!session.canRoll.value" class="roll-blocked">{{ session.inRoom.value ? 'O mestre desativou as rolagens dos jogadores nesta sala.' : 'Você saiu da sala: este rolador não está mais conectado.' }}</p>
    </div>

    <fieldset class="history-fieldset">
      <legend>Histórico{{ isRoom ? ' da sala' : '' }}</legend>
      <div class="history-container">
        <div class="last-rolls">
          <p v-if="!session.rolls.value.length" class="empty">Nenhuma rolagem ainda.</p>
          <div class="roll-result" v-for="roll in session.rolls.value" :key="roll.id" title="Clique para ver; clique duplo para reusar a notação" @click="showRoll(roll)" @dblclick="reuseRoll(roll)">
            <div class="roll-head">
              <span v-if="rollSummaryParts(roll).length === 1" class="roll-total">{{ rollSummaryParts(roll)[0] }}</span>
              <span v-else class="roll-parts"><span v-for="(part, i) in rollSummaryParts(roll)" :key="i">{{ part }}</span></span>
              <span class="roll-meta">
                {{ roll.by }} · {{ roll.input }} · {{ formatTime(roll.at) }}<strong v-if="roll.hidden"> · escondida</strong>
              </span>
            </div>
            <div class="roll-dice">
              <span v-for="(die, i) in roll.dice" :key="i" class="roll-die" :class="{ dropped: die.dropped }" :title="dieTitle(die) || undefined">
                <DiceFace :faces="die.sides" :size="24" :dropped="die.dropped" :muted="dieMuted(die)" />
                <DieValue :roll="roll" :die="die" />
              </span>
            </div>
          </div>
        </div>
        <button v-if="!isRoom || session.isOwner.value" type="button" @click.prevent="clearHistory">Limpar Histórico</button>
      </div>
    </fieldset>
  </section>
</template>

<style lang="css" scoped>
.dice-roller-container {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  width: 100%;
  height: 100%;
  min-height: 0;
}
fieldset { margin: 0; }
/* As abas encolhem (o conteúdo rola dentro delas) para o histórico sempre ter espaço. */
.dice-tabs { flex: 0 1 auto; min-height: 10rem; }
.dice-selector-fieldset {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: var(--sp-2);
}
.dice-selector-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-1);
  padding: var(--sp-2);
  min-width: 0;
}
.dice-selector-button.selected { box-shadow: var(--bevel-sunken); }
.dice-settings-container {
  display: flex;
  justify-content: space-around;
  align-items: flex-end;
  gap: var(--sp-3);
}
.attribute-container { display: flex; flex-direction: column; gap: var(--sp-2); align-items: center; }
.attribute-item { width: 4rem; text-align: center; height: 2rem; padding: var(--sp-2); }
select { height: 2rem; }
.dice-pool { display: flex; flex-wrap: wrap; gap: var(--sp-3); }
.dice-pool-item {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-2) var(--sp-3);
  background-color: var(--c-surface-light);
  box-shadow: var(--bevel-thin-raised);
}
.dice-pool-remove { min-width: auto; min-height: auto; width: 1.25rem; height: 1.25rem; padding: 0; line-height: 1; }
.add-button, .reset-button, .copy-button { align-self: flex-start; }
.options-grid {
  display: grid;
  grid-template-columns: max-content 1fr;
  align-items: center;
  gap: var(--sp-3) var(--sp-4);
}
.option-row { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }
.option-row select { min-width: 0; }
.small-input { width: 3.5rem; height: 2rem; text-align: center; padding: var(--sp-2); }
.notation-input { width: 100%; height: 2rem; font-family: var(--font-mono); }
.preset-select { min-width: 0; max-width: 100%; }
.preset-description { margin: 0; }
.preset-buttons { display: flex; gap: var(--sp-3); flex-wrap: wrap; }
.notation-help {
  margin: 0;
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: var(--sp-1) var(--sp-4);
}
.notation-help dt { font-family: var(--font-mono); }
.notation-help dd { margin: 0; }
.roll-set { display: flex; flex-direction: column; gap: var(--sp-2); flex: none; }
.notation-preview { margin: 0; display: flex; flex-wrap: wrap; column-gap: var(--sp-3); align-items: baseline; min-width: 0; }
.notation-preview code {
  font-family: var(--font-mono);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.roll-button { height: 2rem; }
.roll-blocked { margin: 0; color: var(--c-text-disabled); }
.hidden-roll { display: flex; align-items: center; gap: var(--sp-3); }
.history-fieldset { flex: 1; min-height: 8rem; display: flex; flex-direction: column; }
.history-container { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: var(--sp-2); }
.last-rolls {
  flex: 1;
  min-height: 4rem;
  overflow-y: auto;
  background-color: var(--c-window);
  box-shadow: var(--bevel-sunken);
  padding: var(--sp-2);
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}
.empty { margin: 0; color: var(--c-text-disabled); text-align: center; }
.roll-result {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  padding: var(--sp-2);
  background-color: var(--c-tooltip);
  box-shadow: var(--bevel-thin-sunken);
  cursor: pointer;
}
.roll-head { display: flex; align-items: baseline; gap: var(--sp-3); }
.roll-total { font-size: var(--fs-2); line-height: var(--lh-heading); min-width: 2ch; }
.roll-meta { color: var(--c-text); overflow-wrap: anywhere; }
.roll-parts { display: flex; flex-direction: column; font-weight: bold; }
.roll-dice { display: flex; flex-wrap: wrap; gap: var(--sp-3); }
.roll-die { display: inline-flex; align-items: center; gap: var(--sp-2); }
.roll-die.dropped { color: var(--c-text-disabled); }

/* Em toque os controles do rolador têm pelo menos 40 px de altura (mobile/AC-023). */
body.is-touch .dice-roller-container button,
body.is-touch .dice-roller-container input,
body.is-touch .dice-roller-container select {
  min-height: 40px;
}
body.is-touch .dice-roller-container .dice-pool-remove {
  min-width: 40px;
}
</style>
