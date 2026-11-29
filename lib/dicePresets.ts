/**
 * Presets do rolador: testes de sistemas populares que precisam de configuração (atributo,
 * parada, dificuldade...). Cada preset tem campos numéricos e uma função que monta a notação
 * da biblioteca @dice-roller/rpg-dice-roller a partir deles. As notações foram conferidas na
 * biblioteca; as regras resumidas na descrição são as do livro básico de cada sistema.
 */
import { modText } from './rollDice'

export interface PresetOption {
    value: number
    label: string
}

export interface PresetField {
    id: string
    label: string
    /** 'number' (padrão), 'select' (usa `options`) ou 'checkbox' (0/1). */
    type?: 'number' | 'select' | 'checkbox'
    default: number
    min?: number
    max?: number
    options?: PresetOption[]
    /** Dica ao passar o mouse. */
    hint?: string
}

export interface DicePreset {
    id: string
    system: string
    name: string
    description: string
    fields: PresetField[]
    notation: (values: Record<string, number>) => string
}

const MOD: PresetField = { id: 'mod', label: 'Modificador', default: 0, min: -100, max: 100 }

export const DICE_PRESETS: DicePreset[] = [
    // --- D&D 5e e outros d20 ------------------------------------------------------------------
    {
        id: 'dnd-test',
        system: 'D&D 5e / d20',
        name: 'Teste, ataque ou resistência',
        description: '1d20 + modificador. Vantagem rola 2d20 e fica com o maior; desvantagem, com o menor. Destaca o crítico (a partir da margem) e o 1 natural.',
        fields: [
            MOD,
            {
                id: 'adv', label: 'Rolagem', type: 'select', default: 0,
                options: [{ value: 0, label: 'Normal' }, { value: 1, label: 'Vantagem' }, { value: -1, label: 'Desvantagem' }],
            },
            { id: 'crit', label: 'Crítico a partir de', default: 20, min: 2, max: 20, hint: 'Margem de crítico/ameaça (ex.: 19 ou 18 em Tormenta20 e Pathfinder)' },
        ],
        notation: v => `${v.adv === 0 ? '1d20' : v.adv! > 0 ? '2d20kh1' : '2d20kl1'}cs>=${v.crit}cf=1${modText(v.mod!)}`,
    },
    {
        id: 'dnd-abilities',
        system: 'D&D 5e / d20',
        name: 'Gerar atributos (4d6, descarta o menor)',
        description: 'Rolagens de 4d6 descartando o menor dado, cada uma com o seu total.',
        fields: [{ id: 'count', label: 'Atributos', default: 6, min: 1, max: 10 }],
        notation: v => Array.from({ length: v.count! }, () => '4d6dl1').join('; '),
    },
    // --- Ordem Paranormal ----------------------------------------------------------------------
    {
        id: 'op-skill',
        system: 'Ordem Paranormal',
        name: 'Teste de perícia',
        description: 'Rola um d20 por ponto do atributo e fica com o maior, mais o bônus de treinamento. Com atributo 0 (ou menos, somando os dados extras), rola 2d20 (mais um por ponto abaixo de 0) e fica com o menor.',
        fields: [
            { id: 'attr', label: 'Atributo', default: 1, min: -5, max: 10 },
            {
                id: 'training', label: 'Treinamento', type: 'select', default: 0,
                options: [
                    { value: 0, label: 'Destreinado (+0)' },
                    { value: 5, label: 'Treinado (+5)' },
                    { value: 10, label: 'Veterano (+10)' },
                    { value: 15, label: 'Expert (+15)' },
                ],
            },
            { id: 'extra', label: 'Dados extras (+/-)', default: 0, min: -10, max: 10, hint: 'Dados a mais ou a menos por condições e habilidades' },
            { id: 'mod', label: 'Outros bônus', default: 0, min: -100, max: 100 },
            { id: 'crit', label: 'Crítico a partir de', default: 20, min: 2, max: 20, hint: 'Margem de ameaça da arma, em ataques' },
        ],
        notation: (v) => {
            const dice = v.attr! + v.extra!
            const roll = dice >= 1 ? `${dice}d20kh1` : `${2 - dice}d20kl1`
            return `${roll}cs>=${v.crit}${modText(v.training! + v.mod!)}`
        },
    },
    // --- World of Darkness -----------------------------------------------------------------------
    {
        id: 'wod-classic',
        system: 'World of Darkness',
        name: 'Parada clássica (V20, M20, W20)',
        description: 'Cada d10 que atinge a dificuldade é um sucesso; cada 1 desconta um sucesso. Com especialização, o 10 rola de novo. Força de Vontade soma um sucesso automático.',
        fields: [
            { id: 'pool', label: 'Parada', default: 5, min: 1, max: 30 },
            { id: 'diff', label: 'Dificuldade', default: 6, min: 2, max: 10 },
            { id: 'spec', label: 'Especialização (10 rola de novo)', type: 'checkbox', default: 0 },
            { id: 'will', label: 'Força de Vontade (+1 sucesso)', type: 'checkbox', default: 0 },
        ],
        notation: v => `${v.pool}d10>=${v.diff}f=1${v.spec ? '!' : ''}${v.will ? '+1' : ''}`,
    },
    {
        id: 'wod-cofd',
        system: 'World of Darkness',
        name: 'Chronicles of Darkness (nWoD)',
        description: 'Sucesso em 8 ou mais; o 10 rola de novo (ou 9/8, conforme a regra "again"). Rote rerrola uma vez os dados que falharam. Parada 0 vira o dado de chance: só o 10 é sucesso e o 1 é falha dramática.',
        fields: [
            { id: 'pool', label: 'Parada', default: 5, min: 0, max: 30 },
            {
                id: 'again', label: 'Rola de novo em', type: 'select', default: 10,
                options: [
                    { value: 10, label: '10 (10-again)' },
                    { value: 9, label: '9 ou mais (9-again)' },
                    { value: 8, label: '8 ou mais (8-again)' },
                    { value: 0, label: 'Nunca' },
                ],
            },
            { id: 'rote', label: 'Rote (rerrola falhas uma vez)', type: 'checkbox', default: 0 },
        ],
        notation: (v) => {
            if (v.pool === 0) return '1d10>=10cf=1 [dado de chance]'
            const again = v.again === 0 ? '' : v.again === 10 ? '!' : `!>=${v.again}`
            return `${v.pool}d10>=8${again}${v.rote ? 'ro<=7' : ''}`
        },
    },
    {
        id: 'wod-v5',
        system: 'World of Darkness',
        name: 'Vampiro 5ª edição (com Fome)',
        description: 'Sucesso em 6 ou mais. Os dados de Fome substituem dados da parada; os 10 ficam destacados (cada par de 10 vale +2 sucessos: some à mão) e os 1 da Fome em vermelho.',
        fields: [
            { id: 'pool', label: 'Parada', default: 5, min: 1, max: 30 },
            { id: 'hunger', label: 'Fome', default: 1, min: 0, max: 5 },
        ],
        notation: (v) => {
            const hunger = Math.min(v.hunger!, v.pool!)
            const normal = v.pool! - hunger
            const terms: string[] = []
            if (normal > 0) terms.push(`${normal}d10>=6cs=10 [normais]`)
            if (hunger > 0) terms.push(`${hunger}d10>=6cs=10cf=1 [fome]`)
            return terms.join(' + ')
        },
    },
    // --- Outros sistemas de parada ----------------------------------------------------------------
    {
        id: 'shadowrun',
        system: 'Shadowrun',
        name: 'Teste (5ª e 6ª edição)',
        description: 'Cada d6 com 5 ou 6 é um acerto. Os 1 ficam em vermelho: é falha (glitch) se forem mais da metade da parada. Com Edge, o 6 rola de novo.',
        fields: [
            { id: 'pool', label: 'Parada', default: 8, min: 1, max: 50 },
            { id: 'edge', label: 'Edge (6 rola de novo)', type: 'checkbox', default: 0 },
        ],
        notation: v => `${v.pool}d6>=5cf=1${v.edge ? '!' : ''}`,
    },
    {
        id: 'year-zero',
        system: 'Year Zero Engine',
        name: 'Teste (Mutant, Alien, Vaesen, Forbidden Lands)',
        description: 'Cada 6 é um sucesso. Os 1 nos dados de base e de equipamento ficam em vermelho (dano ou trauma ao forçar a rolagem).',
        fields: [
            { id: 'base', label: 'Dados de base', default: 3, min: 0, max: 20 },
            { id: 'skill', label: 'Dados de perícia', default: 1, min: 0, max: 20 },
            { id: 'gear', label: 'Dados de equipamento', default: 0, min: 0, max: 20 },
        ],
        notation: (v) => {
            const terms: string[] = []
            if (v.base! > 0) terms.push(`${v.base}d6>=6cf=1 [base]`)
            if (v.skill! > 0) terms.push(`${v.skill}d6>=6 [perícia]`)
            if (v.gear! > 0) terms.push(`${v.gear}d6>=6cf=1 [equipamento]`)
            return terms.join(' + ') || '1d6>=6cf=1 [base]'
        },
    },
    {
        id: 'blades',
        system: 'Blades in the Dark',
        name: 'Ação (Forged in the Dark)',
        description: 'Rola uma parada de d6 e fica com o maior: 6 é sucesso total, 4-5 sucesso parcial. Dois 6 são crítico (o segundo aparece em cinza). Com 0 dados, rola 2d6 e fica com o menor.',
        fields: [{ id: 'pool', label: 'Dados', default: 2, min: 0, max: 10 }],
        notation: v => (v.pool === 0 ? '2d6kl1' : `${v.pool}d6kh1cs=6`),
    },
    // --- Outros ----------------------------------------------------------------------------------
    {
        id: 'fate',
        system: 'Fate',
        name: 'Rolagem de perícia',
        description: '4 dados Fate (-, 0, +) mais o nível da perícia.',
        fields: [{ ...MOD, label: 'Perícia' }],
        notation: v => `4dF${modText(v.mod!)}`,
    },
    {
        id: 'gurps',
        system: 'GURPS',
        name: 'Teste de habilidade',
        description: 'Rola 3d6 contra o nível de habilidade (NH). O resultado é a margem: 0 ou mais é sucesso, negativo é falha. Lembre que 3-4 é sempre crítico e 17-18 sempre falha.',
        fields: [{ id: 'skill', label: 'NH', default: 12, min: 1, max: 30 }],
        notation: v => `${v.skill}-3d6 [margem]`,
    },
    {
        id: 'coc',
        system: 'Call of Cthulhu 7e',
        name: 'Teste percentual',
        description: '1d100 contra o valor da perícia (sucesso se menor ou igual). Dado bônus rola dezenas extras e fica com a menor; dado de penalidade, com a maior (aproximação: as unidades vão de 1 a 10).',
        fields: [
            {
                id: 'bonus', label: 'Bônus/penalidade', type: 'select', default: 0,
                options: [
                    { value: 2, label: '2 dados bônus' },
                    { value: 1, label: '1 dado bônus' },
                    { value: 0, label: 'Nenhum' },
                    { value: -1, label: '1 dado de penalidade' },
                    { value: -2, label: '2 dados de penalidade' },
                ],
            },
        ],
        notation: (v) => {
            if (v.bonus === 0) return '1d100'
            const tens = 1 + Math.abs(v.bonus!)
            return `(${tens}d10${v.bonus! > 0 ? 'kl1' : 'kh1'}-1)*10+1d10`
        },
    },
    {
        id: 'savage',
        system: 'Savage Worlds',
        name: 'Teste de característica',
        description: 'O dado da característica explode no máximo. Um Carta Selvagem rola junto o dado selvagem (d6, também explode) e fica com o maior.',
        fields: [
            {
                id: 'die', label: 'Dado', type: 'select', default: 6,
                options: [4, 6, 8, 10, 12].map(d => ({ value: d, label: `d${d}` })),
            },
            MOD,
            { id: 'wild', label: 'Carta Selvagem (dado selvagem)', type: 'checkbox', default: 1 },
        ],
        notation: v => `${v.wild ? `{1d${v.die}!, 1d6!}kh1` : `1d${v.die}!`}${modText(v.mod!)}`,
    },
    {
        id: 'pbta',
        system: 'Powered by the Apocalypse',
        name: 'Movimento',
        description: '2d6 + atributo: 10 ou mais é sucesso total, 7-9 sucesso com custo, 6 ou menos falha.',
        fields: [{ ...MOD, label: 'Atributo', min: -5, max: 10 }],
        notation: v => `2d6${modText(v.mod!)}`,
    },
    {
        id: 'daggerheart',
        system: 'Daggerheart',
        name: 'Rolagem de dualidade',
        description: 'Dado da Esperança e dado do Medo (d12 cada) mais o modificador; o maior dos dois diz se a rolagem é com Esperança ou com Medo, e dados iguais são crítico.',
        fields: [MOD],
        notation: v => `1d12 [esperança] + 1d12 [medo]${v.mod === 0 ? '' : ` ${v.mod! > 0 ? '+' : '-'} ${Math.abs(v.mod!)}`}`,
    },
]

/** Valores padrão dos campos de um preset. */
export function presetDefaults(preset: DicePreset): Record<string, number> {
    return Object.fromEntries(preset.fields.map(f => [f.id, f.default]))
}

/** Notação do preset com os valores informados (inteiros, presos aos limites de cada campo). */
export function presetNotation(preset: DicePreset, raw: Record<string, unknown>): string {
    const values: Record<string, number> = {}
    for (const field of preset.fields) {
        let n = raw[field.id] === true ? 1 : raw[field.id] === false ? 0 : Math.trunc(Number(raw[field.id]))
        if (raw[field.id] === '' || raw[field.id] === null || !Number.isFinite(n)) n = field.default
        if (field.type === 'select' && !field.options?.some(o => o.value === n)) n = field.default
        if (field.type === 'checkbox') n = n ? 1 : 0
        if (field.min !== undefined) n = Math.max(field.min, n)
        if (field.max !== undefined) n = Math.min(field.max, n)
        values[field.id] = n
    }
    return preset.notation(values)
}
