/**
 * Tipos, montagem de notação e textos de exibição das rolagens de dados.
 *
 * A rolagem em si usa a biblioteca @dice-roller/rpg-dice-roller e fica em `lib/diceEngine.ts`
 * (ela carrega o mathjs, que é grande: o cliente só importa aquele módulo sob demanda). Este
 * arquivo não depende da biblioteca e pode ser importado em qualquer lugar.
 */

/** Tipos de dado do seletor do rolador. 'F' = dado Fudge/Fate (-1, 0, +1). */
export type DiceType = 2 | 4 | 6 | 8 | 10 | 12 | 20 | 100 | 'F'
export const DICE_TYPES: DiceType[] = [2, 4, 6, 8, 10, 12, 20, 100, 'F']

/** Faces de um dado já rolado: número, 'F' (Fudge) ou '%' (d%, equivale a d100). */
export type DieSides = number | 'F' | '%'

export interface DiceGroup {
    quantity: number
    faces: DiceType
}

/** Um dado rolado. */
export interface RolledDie {
    value: number
    sides: DieSides
    /** Não conta no total (descartado por manter/descartar, ou substituído numa rerrolagem). */
    dropped: boolean
    /** Marcas dos modificadores, como a biblioteca as escreve ("!", "r", "*", "**", "d"...). */
    flags: string
    /** O dado é de uma parada de sucessos (`7d10>=8`): conta sucesso/falha em vez de somar. */
    target?: boolean
}

/** Uma expressão rolada (uma rolagem tem várias quando separada por ";" ou em "Separado"). */
export interface RollPart {
    notation: string
    /** Texto completo da biblioteca, ex.: "4d6kh3: [5, 3, 2d, 1d] = 8". */
    output: string
    total: number
}

export interface RollResult {
    /** Notação rolada, como foi pedida (partes separadas por "; "). */
    input: string
    /** Total da única parte; com várias partes, a soma delas (a exibição lista cada uma). */
    result: number
    /** Todos os dados rolados, na ordem, de todas as partes. */
    dice: RolledDie[]
    parts: RollPart[]
    /** d2 exibido como cara (1) ou coroa (2). */
    coin?: boolean
}

/** Intervalo mínimo entre duas rolagens do mesmo jogador numa sala (o mestre não tem limite). */
export const DICE_COOLDOWN_MS = 5000

/** Rolagem registrada no histórico (local ou da sala). */
export interface RoomRoll extends RollResult {
    id: string
    at: number
    by: string
    /** Id de participante de quem rolou (só em salas; ver server/utils/roomParticipants.ts). */
    byId?: string
    hidden: boolean
}

/** Tamanho máximo do texto de uma notação. */
export const MAX_NOTATION_LENGTH = 200
/** Máximo de expressões separadas por ";" numa rolagem. */
export const MAX_NOTATION_PARTS = 10
/** Máximo de dados (quantidade pedida, antes de explosões) somando todas as expressões. */
export const MAX_DICE_PER_ROLL = 200
/** Maior número de faces aceito num dado (d1000 vale; d99999999 não). */
export const MAX_DIE_SIDES = 10000
/** Máximo de números sorteados numa rolagem, contando explosões e rerrolagens. */
export const MAX_RANDOM_DRAWS = 5000
/** Máximo de grupos de dados no rolador (a lista de "Adicionar dado"). */
export const MAX_DICE_GROUPS = 10

/**
 * Confere o texto da notação (só o formato geral, sem a biblioteca) e devolve as expressões
 * separadas por ";". Lança Error com uma mensagem para o usuário.
 */
export function splitNotation(raw: unknown): string[] {
    if (typeof raw !== 'string' || !raw.trim()) {
        throw new Error('Informe a notação dos dados.')
    }
    if (raw.length > MAX_NOTATION_LENGTH) {
        throw new Error(`A notação pode ter no máximo ${MAX_NOTATION_LENGTH} caracteres.`)
    }
    const parts = raw.split(';').map(p => p.trim()).filter(Boolean)
    if (parts.length === 0) {
        throw new Error('Informe a notação dos dados.')
    }
    if (parts.length > MAX_NOTATION_PARTS) {
        throw new Error(`Máximo de ${MAX_NOTATION_PARTS} expressões (separadas por ";") por rolagem.`)
    }
    return parts
}

// ---------------------------------------------------------------------------------------------
// Montagem da notação a partir das opções do rolador
// ---------------------------------------------------------------------------------------------

export type KeepMode = 'none' | 'kh' | 'kl' | 'dh' | 'dl'
export type ExplodeMode = 'none' | '!' | '!!' | '!p'
export type RerollMode = 'none' | 'r' | 'ro'
export type UniqueMode = 'none' | 'u' | 'uo'
export type SortMode = 'none' | 'sa' | 'sd'

export interface DiceOptions {
    /** 'sum': uma rolagem só; 'separate': cada grupo de dados é rolado e totalizado à parte. */
    combine: 'sum' | 'separate'
    /** Manter/descartar os maiores/menores dados (kh/kl/dh/dl). */
    keep: KeepMode
    keepCount: number
    /** Explodir (!), explodir composto (!!) ou penetrante (!p). */
    explode: ExplodeMode
    /** Explode quando o dado for >= este valor; null = só no valor máximo. */
    explodeAt: number | null
    /** Rerrolar (r) ou rerrolar uma vez (ro) dados <= rerollAt. */
    reroll: RerollMode
    rerollAt: number
    /** Rerrolar repetidos (u) ou rerrolar repetidos uma vez (uo). */
    unique: UniqueMode
    /** Valor mínimo/máximo de cada dado (min/max); null = sem limite. */
    min: number | null
    max: number | null
    /** Parada de sucessos: dados >= success contam 1; dados <= failure descontam 1. */
    success: number | null
    failure: number | null
    /** Marca visual de crítico (cs) e falha crítica (cf); não muda o resultado. */
    critSuccess: number | null
    critFailure: number | null
    sort: SortMode
    /** Modificador fixo somado ao total (negativo subtrai). */
    mod: number
}

export const DEFAULT_DICE_OPTIONS: DiceOptions = {
    combine: 'sum',
    keep: 'none',
    keepCount: 1,
    explode: 'none',
    explodeAt: null,
    reroll: 'none',
    rerollAt: 1,
    unique: 'none',
    min: null,
    max: null,
    success: null,
    failure: null,
    critSuccess: null,
    critFailure: null,
    sort: 'none',
    mod: 0,
}

function int(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null
    const n = Math.trunc(Number(value))
    return Number.isFinite(n) ? n : null
}

function cmp(op: string, value: number) {
    return `${op}${value}`
}

function diceTerm(group: DiceGroup) {
    return `${group.quantity}d${group.faces}`
}

/**
 * Modificadores de cada termo de dados (`4d6...`), na ordem que a gramática entende sem
 * ambiguidade: o alvo de sucesso vem logo após o dado — depois de `u` ou de `!` sem comparação,
 * um `>=7` seria lido como a comparação deles. Manter/descartar fica de fora (ver buildNotation).
 */
function termModifiers(o: DiceOptions): string {
    let s = ''
    const success = int(o.success)
    const failure = int(o.failure)
    if (success !== null) {
        s += cmp('>=', success)
        if (failure !== null) s += `f${cmp('<=', failure)}`
    }
    const min = int(o.min)
    const max = int(o.max)
    if (min !== null) s += `min${min}`
    if (max !== null) s += `max${max}`
    if (o.explode !== 'none') {
        const at = int(o.explodeAt)
        s += o.explode + (at !== null ? cmp('>=', at) : '')
    }
    if (o.reroll !== 'none') s += o.reroll + cmp('<=', int(o.rerollAt) ?? 1)
    if (o.unique !== 'none') s += o.unique
    return s
}

function keepModifier(o: DiceOptions): string {
    return o.keep === 'none' ? '' : `${o.keep}${Math.max(1, int(o.keepCount) ?? 1)}`
}

/** Marcas de crítico e ordenação (no fim do termo). */
function tailModifiers(o: DiceOptions): string {
    let s = ''
    const cs = int(o.critSuccess)
    const cf = int(o.critFailure)
    if (cs !== null) s += `cs${cmp('>=', cs)}`
    if (cf !== null) s += `cf${cmp('<=', cf)}`
    if (o.sort !== 'none') s += o.sort
    return s
}

/** Modificador fixo como texto de notação: "+3", "-2" ou "" (zero). */
export function modText(mod: number) {
    const m = Math.trunc(Number(mod) || 0)
    return m === 0 ? '' : m > 0 ? `+${m}` : `${m}`
}

/**
 * Monta a notação da biblioteca para os grupos de dados e as opções do rolador. Os
 * modificadores valem para cada grupo de dados; com vários grupos somados, manter/descartar
 * olha todos os dados juntos: `{2d6+1d8}kh1`. Em "Separado", cada grupo vira uma expressão
 * própria (separadas por "; "), com o modificador fixo em cada uma.
 */
export function buildNotation(groups: DiceGroup[], options: DiceOptions): string {
    if (groups.length === 0) return ''
    const head = termModifiers(options)
    const keep = keepModifier(options)
    const tail = tailModifiers(options)
    const mod = modText(options.mod)

    if (options.combine === 'separate' || groups.length === 1) {
        return groups.map(g => `${diceTerm(g)}${head}${keep}${tail}${mod}`).join('; ')
    }
    const terms = groups.map(g => `${diceTerm(g)}${head}${tail}`).join('+')
    return (keep ? `{${terms}}${keep}` : terms) + mod
}

// ---------------------------------------------------------------------------------------------
// Exibição
// ---------------------------------------------------------------------------------------------

export const COIN_HEADS = 'Cara'
export const COIN_TAILS = 'Coroa'

/** Texto de um dado: número; Cara/Coroa num d2 de cara-ou-coroa; +/-/0 num dado Fudge. */
export function dieText(roll: Pick<RollResult, 'coin'>, die: Pick<RolledDie, 'sides' | 'value'>): string {
    if (roll.coin && die.sides === 2) return die.value === 1 ? COIN_HEADS : COIN_TAILS
    if (die.sides === 'F') return die.value > 0 ? '+' : die.value < 0 ? '-' : '0'
    return String(die.value)
}

/** Marcas do dado exibidas ao lado do valor (o "d" de descartado já aparece em cinza). */
export function dieFlags(die: RolledDie): string {
    return die.flags.replace(/d/g, '')
}

const FLAG_LABELS: [string, string][] = [
    ['**', 'crítico'],
    ['__', 'falha crítica'],
    ['!!', 'explosão composta'],
    ['!p', 'explosão penetrante'],
    ['!', 'explodiu'],
    ['ro', 'rerrolado uma vez'],
    ['r', 'rerrolado'],
    ['uo', 'repetido, rerrolado uma vez'],
    ['u', 'repetido, rerrolado'],
    ['*', 'sucesso'],
    ['_', 'falha crítica (desconta um sucesso)'],
    ['^', 'subiu ao mínimo'],
    ['v', 'desceu ao máximo'],
    ['d', 'não contou'],
]

export type DieStatus = 'crit-success' | 'success' | 'failure' | 'crit-failure'

/**
 * Situação de um dado, para destacá-lo na exibição:
 * - crítico (marca "**", de `cs`) e falha crítica (marca "__", de `cf`): em qualquer rolagem;
 * - numa parada de sucessos (estilo World of Darkness), também falha crítica (marca "_" de
 *   `f<=1`, o dado que desconta um sucesso), sucesso (marca "*", de `>=`) ou falha (não atingiu
 *   o alvo).
 * Dados de rolagens somadas sem marca de crítico não têm situação: null.
 */
export function dieStatus(die: RolledDie): DieStatus | null {
    if (die.flags.includes('__')) return 'crit-failure'
    if (die.target && die.flags.includes('_')) return 'crit-failure'
    if (die.flags.includes('**')) return 'crit-success'
    if (!die.target) return null
    if (die.flags.includes('*')) return 'success'
    return 'failure'
}

/** Dado que falhou numa parada de sucessos: a imagem fica em preto-e-branco. */
export function dieMuted(die: RolledDie): boolean {
    const status = dieStatus(die)
    return !!die.target && (status === 'failure' || status === 'crit-failure')
}

/** Descrição das marcas de um dado (dica ao passar o mouse). */
export function dieTitle(die: RolledDie): string {
    let rest = die.flags
    const labels: string[] = []
    for (const [flag, label] of FLAG_LABELS) {
        if (rest.includes(flag)) {
            labels.push(label)
            rest = rest.split(flag).join('')
        }
    }
    return labels.join(', ')
}

function partTotalText(roll: RollResult, part: RollPart, dice: RolledDie[]): string {
    if (!(roll.coin && dice.length > 0 && dice.every(d => d.sides === 2) && /^\s*\d*d2\s*$/i.test(part.notation))) {
        return String(part.total)
    }
    if (dice.length === 1) return dieText(roll, dice[0]!)
    const heads = dice.filter(d => d.value === 1).length
    const tails = dice.length - heads
    return `${heads} ${heads === 1 ? 'cara' : 'caras'}, ${tails} ${tails === 1 ? 'coroa' : 'coroas'}`
}

/**
 * Linhas do resultado de uma rolagem: uma única (o total) ou, com várias expressões, uma por
 * expressão ("2d20: 26").
 */
export function rollSummaryParts(roll: RollResult): string[] {
    const parts = roll.parts ?? []
    if (parts.length > 1) {
        return parts.map(p => `${p.notation}: ${p.total}`)
    }
    const part = parts[0]
    if (part) return [partTotalText(roll, part, roll.dice)]
    return [String(roll.result)]
}

/**
 * Converte uma rolagem do formato antigo (rolls/faces/dropped, antes da biblioteca) para o atual.
 * O histórico da sala fica no Redis por algumas horas e pode ter rolagens de antes da mudança.
 */
export function normalizeRoll<T extends Partial<RoomRoll>>(raw: T): T & RollResult {
    if (Array.isArray(raw.dice) && Array.isArray(raw.parts)) return raw as T & RollResult
    const legacy = raw as unknown as { rolls?: number[]; faces?: number[]; dropped?: boolean[]; result?: number; input?: string }
    const rolls = Array.isArray(legacy.rolls) ? legacy.rolls : []
    const dice: RolledDie[] = rolls.map((value, i) => ({
        value,
        sides: legacy.faces?.[i] ?? 0,
        dropped: legacy.dropped?.[i] === true,
        flags: legacy.dropped?.[i] ? 'd' : '',
    }))
    const input = String(legacy.input ?? '')
    const result = Number(legacy.result) || 0
    return { ...raw, input, result, dice, parts: [{ notation: input, output: '', total: result }] }
}
