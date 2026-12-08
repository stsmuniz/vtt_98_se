import * as schema from '../db/schema'
import { MAX_EVENT_VALUE_LENGTH } from '../../lib/analyticsEvents'
import { FIRST_TOUCH_COOKIE } from '../../lib/firstTouch'
import { keepAliveUntil, trackServer } from './analytics'
import { useDrizzle } from './drizzle'

// Atribuição de primeiro toque (FT2/T1.4): de onde veio cada conta. O cookie `vtt98_ft` é gravado
// pelo navegador na primeira visita com campanha ou vinda de outro site
// (app/plugins/first-touch.client.ts); aqui ele é lido na criação do usuário, gravado em
// `user_acquisition` e repassado ao evento `signup_completed`.

export interface FirstTouch {
    utmSource: string | null
    utmMedium: string | null
    utmCampaign: string | null
    ref: string | null
    referrerHost: string | null
    landingPath: string | null
    firstSeenAt: Date | null
}

/** Contexto que o better-auth passa aos `databaseHooks` (só o que é usado aqui). */
export interface AuthHookContext {
    path?: string
    params?: Record<string, unknown>
    headers?: Headers
    request?: Request
}

function cleanText(value: unknown, lower = true): string | null {
    if (typeof value !== 'string') return null
    const trimmed = value.trim().slice(0, MAX_EVENT_VALUE_LENGTH)
    if (!trimmed) return null
    return lower ? trimmed.toLowerCase() : trimmed
}

/** Lê e valida o cookie de primeiro toque a partir do cabeçalho `Cookie`. Nunca lança. */
export function parseFirstTouchCookie(cookieHeader: string | null | undefined): FirstTouch | null {
    if (!cookieHeader) return null
    try {
        const raw = cookieHeader
            .split(';')
            .map(part => part.trim())
            .find(part => part.startsWith(`${FIRST_TOUCH_COOKIE}=`))
            ?.slice(FIRST_TOUCH_COOKIE.length + 1)
        if (!raw || raw.length > 2048) return null
        const data = JSON.parse(decodeURIComponent(raw)) as Record<string, unknown>
        if (!data || typeof data !== 'object') return null
        const seen = typeof data.t === 'number' ? new Date(data.t) : null
        const landingPath = cleanText(data.p, false)
        return {
            utmSource: cleanText(data.s),
            utmMedium: cleanText(data.m),
            utmCampaign: cleanText(data.c),
            ref: cleanText(data.r),
            referrerHost: cleanText(data.h),
            landingPath: landingPath?.startsWith('/') ? landingPath : null,
            firstSeenAt: seen && !Number.isNaN(seen.getTime()) && seen.getTime() <= Date.now() ? seen : null,
        }
    } catch {
        return null
    }
}

/** Como a conta foi criada, pela rota do better-auth: e-mail/senha ou o provedor social. */
export function signupMethod(ctx: AuthHookContext | null): string | null {
    const path = ctx?.path ?? ''
    if (path.startsWith('/sign-up')) return 'credential'
    if (path.startsWith('/callback') || path.startsWith('/oauth2/callback')) {
        const id = ctx?.params?.id ?? ctx?.params?.providerId ?? path.split('/').pop()
        return cleanText(id)
    }
    return null
}

/**
 * Grava a origem da conta nova e dispara `signup_completed`. Chamado pelo
 * `databaseHooks.user.create.after` (depois do commit). Não espera a gravação e nunca lança:
 * um erro aqui não pode impedir o cadastro.
 */
export function recordSignup(userId: string, ctx: AuthHookContext | null): void {
    try {
        const cookieHeader = ctx?.headers?.get('cookie') ?? ctx?.request?.headers.get('cookie') ?? null
        const touch = parseFirstTouchCookie(cookieHeader)
        const method = signupMethod(ctx)

        const insert = useDrizzle()
            .insert(schema.userAcquisitionTable)
            .values({
                userId,
                utmSource: touch?.utmSource ?? null,
                utmMedium: touch?.utmMedium ?? null,
                utmCampaign: touch?.utmCampaign ?? null,
                ref: touch?.ref ?? null,
                referrerHost: touch?.referrerHost ?? null,
                landingPath: touch?.landingPath ?? null,
                firstSeenAt: touch?.firstSeenAt ?? null,
                method,
            })
            .onConflictDoNothing()
            .then(() => undefined)
            .catch((error: unknown) => console.error('Erro ao gravar a origem da conta nova:', error))
        keepAliveUntil(null, insert)

        const props: Record<string, string> = {}
        if (method) props.method = method
        if (touch?.utmSource) props.utm_source = touch.utmSource
        if (touch?.utmMedium) props.utm_medium = touch.utmMedium
        if (touch?.utmCampaign) props.utm_campaign = touch.utmCampaign
        if (touch?.ref) props.ref = touch.ref
        trackServer(null, 'signup_completed', { userId, props })
    } catch (error) {
        console.error('Erro ao registrar a origem da conta nova:', error)
    }
}
