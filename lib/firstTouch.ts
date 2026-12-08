// Cookie de primeiro toque (FT2/T1.4): campanha e origem da primeira visita "atribuível", lido na
// criação da conta (server/utils/acquisition.ts). Só dados de campanha e de origem: nada pessoal.

export const FIRST_TOUCH_COOKIE = 'vtt98_ft'
/** 30 dias, em segundos. */
export const FIRST_TOUCH_MAX_AGE = 60 * 60 * 24 * 30

/** Conteúdo do cookie, com chaves curtas para caber folgado. */
export interface FirstTouchCookie {
    /** utm_source */
    s?: string
    /** utm_medium */
    m?: string
    /** utm_campaign */
    c?: string
    /** ?ref= (parceiros/criadores) */
    r?: string
    /** host do referrer externo */
    h?: string
    /** caminho de entrada */
    p?: string
    /** quando (ms desde 1970) */
    t: number
}

const MAX = 80
const clean = (value: string | null | undefined) => {
    const trimmed = value?.trim().toLowerCase().slice(0, MAX)
    return trimmed || undefined
}

/**
 * Monta o conteúdo do cookie a partir da URL de entrada e do `document.referrer`, ou `null` se a
 * visita não tem nada a atribuir (sem UTM/ref e sem vir de outro site).
 */
export function buildFirstTouch(url: URL, referrer: string, now = Date.now()): FirstTouchCookie | null {
    const params = url.searchParams
    let referrerHost: string | undefined
    try {
        const host = referrer ? new URL(referrer).host : ''
        if (host && host !== url.host) referrerHost = clean(host)
    } catch {
        referrerHost = undefined
    }
    const touch: FirstTouchCookie = {
        s: clean(params.get('utm_source')),
        m: clean(params.get('utm_medium')),
        c: clean(params.get('utm_campaign')),
        r: clean(params.get('ref')),
        h: referrerHost,
        p: url.pathname.slice(0, MAX) || '/',
        t: now,
    }
    if (!touch.s && !touch.m && !touch.c && !touch.r && !touch.h) return null
    return Object.fromEntries(Object.entries(touch).filter(([, v]) => v !== undefined)) as unknown as FirstTouchCookie
}
