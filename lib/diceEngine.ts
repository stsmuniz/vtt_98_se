/**
 * Rolagem de dados com a biblioteca @dice-roller/rpg-dice-roller (notação completa: manter/
 * descartar, explosões, rerrolagens, sucessos, Fudge, grupos `{...}`, funções matemáticas...).
 * Usada no navegador (rolador pessoal, importado sob demanda) e no servidor (salas).
 * Documentação da notação: https://dice-roller.github.io/documentation/guide/notation/
 */
import { DiceRoll, NumberGenerator, Parser } from '@dice-roller/rpg-dice-roller'
import {
    MAX_DICE_PER_ROLL,
    MAX_DIE_SIDES,
    MAX_RANDOM_DRAWS,
    splitNotation,
    type DieSides,
    type RolledDie,
    type RollPart,
    type RollResult,
} from './rollDice'

/**
 * Gerador da biblioteca: Web Crypto (existe no navegador e no Node). `Math.random` é previsível
 * — com algumas saídas dá para reconstruir o estado e prever as próximas rolagens — e o engine
 * `nodeCrypto` da biblioteca usa `require`, que não existe em ESM. Também conta os sorteios:
 * explosões e rerrolagens podem gerar até 1000 dados por dado pedido, então a rolagem é
 * interrompida ao passar de MAX_RANDOM_DRAWS (a rolagem é síncrona, então o contador global
 * não se mistura entre requisições).
 */
let draws = 0
const buffer = new Int32Array(1)
NumberGenerator.generator.engine = {
    next() {
        if (++draws > MAX_RANDOM_DRAWS) {
            throw new DrawLimitError()
        }
        globalThis.crypto.getRandomValues(buffer)
        return buffer[0]!
    },
}

class DrawLimitError extends Error {
    constructor() {
        super(`A rolagem passou do limite de ${MAX_RANDOM_DRAWS} dados sorteados (explosões ou rerrolagens demais).`)
    }
}

/** Dado da biblioteca (StandardDice, PercentileDice, FudgeDice) como sai do Parser. */
interface ParsedDie {
    qty: number
    sides: number | string
    /** Modificadores do dado (Map nome -> modificador). */
    modifiers?: Map<string, { name?: string }> | null
}

/** O dado conta sucessos (`>=8`, `>=6f=1`...) em vez de somar? */
function hasTarget(die: ParsedDie | undefined): boolean {
    if (!die?.modifiers || typeof die.modifiers.values !== 'function') return false
    return [...die.modifiers.values()].some(m => m?.name === 'target')
}

function isParsedDie(value: unknown): value is ParsedDie {
    return !!value && typeof value === 'object' && 'qty' in value && 'sides' in value
}

/** Dados de uma expressão, na ordem em que aparecem (entra nos grupos `{...}`). */
function collectDice(expression: unknown, out: ParsedDie[] = []): ParsedDie[] {
    if (Array.isArray(expression)) {
        expression.forEach(item => collectDice(item, out))
    } else if (isParsedDie(expression)) {
        out.push(expression)
    } else if (expression && typeof expression === 'object' && 'expressions' in expression) {
        collectDice((expression as { expressions: unknown }).expressions, out)
    }
    return out
}

function toSides(sides: number | string): DieSides {
    if (typeof sides === 'number') return sides
    if (sides === '%') return '%'
    if (sides.startsWith('F')) return 'F'
    return Number(sides) || 0
}

interface LibRollResult { value: number; useInTotal: boolean; modifierFlags: string }
interface LibRollResults { rolls: LibRollResult[] }
interface LibResultGroup { results: unknown[]; useInTotal: boolean }

/**
 * Percorre os resultados da biblioteca na mesma ordem de `collectDice`. Num grupo
 * `{4d6, 2d8}k1` quem é descartado é a sub-rolagem inteira: os dados dela herdam o descarte.
 */
function collectRolled(results: unknown, parsed: ParsedDie[], out: RolledDie[], cursor: { i: number }, droppedParent = false) {
    if (Array.isArray(results)) {
        results.forEach(item => collectRolled(item, parsed, out, cursor, droppedParent))
    } else if (results && typeof results === 'object' && 'rolls' in results) {
        const parsedDie = parsed[cursor.i++]
        const sides = toSides(parsedDie?.sides ?? 0)
        const target = hasTarget(parsedDie)
        for (const roll of (results as LibRollResults).rolls) {
            const dropped = droppedParent || !roll.useInTotal
            const die: RolledDie = { value: roll.value, sides, dropped, flags: roll.modifierFlags + (droppedParent && !roll.modifierFlags.includes('d') ? 'd' : '') }
            if (target) die.target = true
            out.push(die)
        }
    } else if (results && typeof results === 'object' && 'results' in results) {
        const group = results as LibResultGroup
        collectRolled(group.results, parsed, out, cursor, droppedParent || group.useInTotal === false)
    }
}

/** Erro de sintaxe do Parser (peggy): diz onde a notação parou de fazer sentido. */
function notationError(notation: string, error: unknown): Error {
    const location = (error as { location?: { start?: { offset?: number } } })?.location?.start?.offset
    if (typeof location === 'number') {
        const near = notation.slice(location, location + 10) || 'fim do texto'
        return new Error(`Notação inválida em "${notation}": erro perto de "${near}" (posição ${location + 1}).`)
    }
    const message = error instanceof Error ? error.message : String(error)
    return new Error(`Notação inválida em "${notation}": ${message}`)
}

/** Notação já validada (ver parseNotation), pronta para rolar. */
export interface ParsedNotation {
    parts: { notation: string; dice: ParsedDie[] }[]
}

/**
 * Valida uma notação (uma ou mais expressões separadas por ";") sem sortear nada: sintaxe de
 * todas as expressões, quantidade total de dados e número de faces. Lança Error com uma
 * mensagem para o usuário.
 */
export function parseNotation(rawNotation: unknown): ParsedNotation {
    const notations = splitNotation(rawNotation)

    const parts = notations.map((notation) => {
        let expressions: unknown
        try {
            expressions = Parser.parse(notation)
        } catch (error) {
            throw notationError(notation, error)
        }
        const dice = collectDice(expressions)
        if (dice.length === 0) {
            throw new Error(`A expressão "${notation}" não tem nenhum dado.`)
        }
        return { notation, dice }
    })

    let totalDice = 0
    for (const { dice } of parts) {
        for (const die of dice) {
            totalDice += die.qty
            if (typeof die.sides === 'number' && die.sides > MAX_DIE_SIDES) {
                throw new Error(`Um dado pode ter no máximo ${MAX_DIE_SIDES} faces.`)
            }
        }
    }
    if (totalDice > MAX_DICE_PER_ROLL) {
        throw new Error(`Máximo de ${MAX_DICE_PER_ROLL} dados por rolagem.`)
    }
    return { parts }
}

/** Rola uma notação validada por parseNotation. */
export function rollParsed(parsed: ParsedNotation, options: { coin?: boolean } = {}): RollResult {
    draws = 0
    const parts: RollPart[] = []
    const dice: RolledDie[] = []
    for (const { notation, dice: parsedDice } of parsed.parts) {
        let roll: DiceRoll
        try {
            roll = new DiceRoll(notation)
        } catch (error) {
            if (error instanceof DrawLimitError) throw error
            throw notationError(notation, error)
        }
        parts.push({ notation, output: roll.output, total: roll.total })
        collectRolled(roll.rolls, parsedDice, dice, { i: 0 })
    }

    return {
        input: parsed.parts.map(p => p.notation).join('; '),
        result: parts.reduce((sum, p) => sum + p.total, 0),
        dice,
        parts,
        coin: options.coin === true,
    }
}

/** Valida e rola uma notação. Lança Error com uma mensagem para o usuário. */
export function rollNotation(rawNotation: unknown, options: { coin?: boolean } = {}): RollResult {
    return rollParsed(parseNotation(rawNotation), options)
}
