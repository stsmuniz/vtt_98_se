import { FLAG_KEYS, isFlagKey, readStoredFlags, writeFlags, type FlagState } from '#server/utils/featureFlags'

/**
 * Liga/desliga chaves gerais (FT3/T4.4). Corpo: `{ uploads?: boolean, signups?: boolean, ..., mode?: 'normal' | 'diagnostico' }`.
 * `mode` só identifica, no log, que a mudança veio de um modo de inicialização da aba Geral da
 * Configuração do Sistema. Grava no Redis e registra `flags.update` na auditoria com o que mudou. As outras instâncias
 * passam a ver a mudança em até 30 s (cache em memória).
 */
export default defineEventHandler(async (event) => {
    const admin = await requireAdmin(event)
    const body = await readBody<Record<string, unknown>>(event)
    if (!body || typeof body !== 'object') {
        throw createError({ statusCode: 400, statusMessage: 'Nenhum dado enviado.' })
    }
    const { mode, ...rest } = body
    if (mode !== undefined && mode !== 'normal' && mode !== 'diagnostico') {
        throw createError({ statusCode: 400, statusMessage: 'Modo de inicialização inválido.' })
    }
    const changes: Partial<FlagState> = {}
    for (const [key, value] of Object.entries(rest)) {
        if (!isFlagKey(key) || typeof value !== 'boolean') {
            throw createError({ statusCode: 400, statusMessage: `Chave inválida: "${key}".` })
        }
        changes[key] = value
    }
    if (!Object.keys(changes).length) {
        throw createError({ statusCode: 400, statusMessage: 'Nenhuma chave informada.' })
    }

    let before: FlagState
    let after: FlagState
    try {
        before = await readStoredFlags()
        after = await writeFlags(changes)
    } catch (error) {
        console.error('[flags] falha ao gravar as chaves', error)
        throw createError({ statusCode: 503, statusMessage: 'Não foi possível gravar as chaves (Redis indisponível). Use as variáveis FLAG_* na Vercel.' })
    }

    const changed = FLAG_KEYS.filter(key => before[key] !== after[key])
    if (changed.length) {
        const label = changed.map(key => `${key}: ${after[key] ? 'ligada' : 'desligada'}`).join(', ')
        await logAdminAction(admin, 'flags.update', { type: 'flags', label: mode ? `Modo ${mode === 'normal' ? 'Normal' : 'Diagnóstico'} (${label})` : label },
            { ...Object.fromEntries(changed.map(key => [key, after[key]])), ...(mode ? { mode } : {}) })
    }
    return { stored: after, changed }
})
