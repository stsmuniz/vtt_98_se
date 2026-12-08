import { FLAG_KEYS, envDisabledFlags, flagEnvName, getFlags, readStoredFlags } from '#server/utils/featureFlags'

/**
 * Chaves gerais (FT3/T4.4): estado gravado no Redis, chaves desligadas pelo ambiente
 * (`FLAG_<CHAVE>=off`, que valem mais que o Redis) e o estado efetivo. Se o Redis não responder,
 * `redisError` vem verdadeiro e o efetivo é "tudo ligado" (menos o ambiente).
 */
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
    const envOff = envDisabledFlags()
    return {
        keys: FLAG_KEYS.map(key => ({ key, env: flagEnvName(key), stored: stored?.[key] ?? true, envOff: envOff.includes(key) })),
        effective: await getFlags(),
        redisError,
    }
})
