import { createError } from 'h3'
import { redis } from './redis'

// Chaves gerais (kill switch, FT3/T4.4): desligam partes caras ou arriscadas do sistema sem deploy.
// - Ficam no hash `flags` do Redis (valor "off" = desligada; ausente ou "on" = ligada), mudadas pelo
//   janela Administração > Configuração do Sistema (`/api/v1/admin/flags`).
// - Cada instância guarda o hash na memória por 30 s: ≈ 1 comando Redis a cada 30 s por instância.
// - `FLAG_<CHAVE>=off` no ambiente (ex.: FLAG_UPLOADS, FLAG_ROOM_CREATION) desliga a chave mesmo com
//   o Redis dizendo "ligada": é o caminho de emergência quando o problema é o próprio Upstash
//   (exige redeploy).
// - Redis fora do ar = tudo ligado ("Redis é reforço, não dependência").

export const FLAG_KEYS = ['uploads', 'signups', 'roomCreation', 'liveStreams', 'analytics'] as const
export type FlagKey = typeof FLAG_KEYS[number]
export type FlagState = Record<FlagKey, boolean>

const REDIS_KEY = 'flags'
const CACHE_MS = 30_000

/** Mensagens mostradas a quem esbarra numa chave desligada. */
export const FLAG_MESSAGES: Record<FlagKey, string> = {
    uploads: 'O envio de imagens está pausado temporariamente. Tente mais tarde.',
    signups: 'Novos cadastros estão pausados temporariamente. Tente mais tarde.',
    roomCreation: 'A criação de salas está pausada temporariamente. Tente mais tarde.',
    liveStreams: 'As salas ao vivo estão pausadas temporariamente. Tente mais tarde.',
    analytics: '',
}

let cache: { at: number, flags: FlagState } | null = null

export function isFlagKey(value: unknown): value is FlagKey {
    return typeof value === 'string' && (FLAG_KEYS as readonly string[]).includes(value)
}

/** `roomCreation` -> `FLAG_ROOM_CREATION`. */
export function flagEnvName(key: FlagKey): string {
    return `FLAG_${key.replace(/[A-Z]/g, c => `_${c}`).toUpperCase()}`
}

/** Chaves desligadas pelo ambiente (valem mais que o Redis). */
export function envDisabledFlags(): FlagKey[] {
    return FLAG_KEYS.filter(key => process.env[flagEnvName(key)]?.trim().toLowerCase() === 'off')
}

/** Estado gravado no Redis (sem o ambiente). Lança se o Redis falhar. */
export async function readStoredFlags(): Promise<FlagState> {
    const stored = (await redis.hgetall<Record<string, string>>(REDIS_KEY)) ?? {}
    return Object.fromEntries(FLAG_KEYS.map(key => [key, stored[key] !== 'off'])) as FlagState
}

/** Estado efetivo de todas as chaves (Redis em cache por 30 s + ambiente). Nunca lança. */
export async function getFlags(): Promise<FlagState> {
    let stored: FlagState
    if (cache && Date.now() - cache.at < CACHE_MS) {
        stored = cache.flags
    } else {
        try {
            stored = await readStoredFlags()
            cache = { at: Date.now(), flags: stored }
        } catch (error) {
            console.error('[flags] falha ao ler as chaves no Redis; tudo fica ligado', error)
            stored = Object.fromEntries(FLAG_KEYS.map(key => [key, true])) as FlagState
        }
    }
    const effective = { ...stored }
    for (const key of envDisabledFlags()) effective[key] = false
    return effective
}

export async function isFlagOn(key: FlagKey): Promise<boolean> {
    return (await getFlags())[key]
}

/** 503 com a mensagem da chave, se ela estiver desligada. */
export async function requireFlag(key: FlagKey): Promise<void> {
    if (!(await isFlagOn(key))) {
        throw createError({ statusCode: 503, statusMessage: FLAG_MESSAGES[key], data: { reason: 'chave', flag: key } })
    }
}

/** Grava as chaves no Redis e zera o cache desta instância (as outras veem em até 30 s). */
export async function writeFlags(changes: Partial<FlagState>): Promise<FlagState> {
    const entries = Object.entries(changes).filter(([key]) => isFlagKey(key))
    if (entries.length) {
        await redis.hset(REDIS_KEY, Object.fromEntries(entries.map(([key, on]) => [key, on ? 'on' : 'off'])))
    }
    cache = null
    return readStoredFlags()
}
