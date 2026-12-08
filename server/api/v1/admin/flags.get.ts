import { desc, eq } from 'drizzle-orm'
import { FLAG_KEYS, envDisabledFlags, flagEnvName, getFlags, readStoredFlags, type FlagKey } from '#server/utils/featureFlags'

/**
 * Chaves gerais (FT3/T4.4), lidas pela Configuração do Sistema: estado gravado no Redis, chaves
 * desligadas pelo ambiente (`FLAG_<CHAVE>=off`, que valem mais que o Redis), o estado efetivo e,
 * por chave, a última mudança registrada no log de auditoria (`since`: quem, quando, para qual
 * estado). Se o Redis não responder, `redisError` vem verdadeiro e o efetivo é "tudo ligado"
 * (menos o ambiente).
 */
const AUDIT_LOOKBACK = 200

type Since = { admin: string, at: string, on: boolean }

async function lastChanges(): Promise<Partial<Record<FlagKey, Since>>> {
    const rows = await useDrizzle()
        .select({ adminName: tables.adminAuditLogTable.adminName, details: tables.adminAuditLogTable.details, createdAt: tables.adminAuditLogTable.createdAt })
        .from(tables.adminAuditLogTable)
        .where(eq(tables.adminAuditLogTable.action, 'flags.update'))
        .orderBy(desc(tables.adminAuditLogTable.createdAt))
        .limit(AUDIT_LOOKBACK)
    const since: Partial<Record<FlagKey, Since>> = {}
    for (const row of rows) {
        for (const key of FLAG_KEYS) {
            const value = row.details?.[key]
            if (since[key] || typeof value !== 'boolean') continue
            // `adminName` é "Nome <e-mail>": a coluna mostra só o nome.
            since[key] = { admin: row.adminName.replace(/\s*<[^>]*>\s*$/, ''), at: row.createdAt.toISOString(), on: value }
        }
        if (FLAG_KEYS.every(key => since[key])) break
    }
    return since
}

export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    let stored = null
    let redisError = false
    try {
        stored = await readStoredFlags()
    } catch {
        redisError = true
    }
    const since = await lastChanges().catch((error) => {
        console.error('[flags] falha ao ler o histórico das chaves', error)
        return {} as Partial<Record<FlagKey, Since>>
    })
    const envOff = envDisabledFlags()
    return {
        keys: FLAG_KEYS.map(key => ({
            key,
            env: flagEnvName(key),
            stored: stored?.[key] ?? true,
            envOff: envOff.includes(key),
            since: since[key] ?? null,
        })),
        effective: await getFlags(),
        redisError,
    }
})
