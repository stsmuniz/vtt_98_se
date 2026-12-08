import { FIRST_TOUCH_COOKIE, FIRST_TOUCH_MAX_AGE, buildFirstTouch } from '~~/lib/firstTouch'
import { measurementAllowed } from '~/utils/measurement'

// Primeiro toque (FT2/T1.4): na primeira visita com campanha (utm_*, ref) ou vinda de outro site,
// grava o cookie `vtt98_ft` (30 dias) com a origem. Nunca sobrescreve um cookie existente: vale o
// primeiro toque. O servidor lê o cookie quando a conta é criada (server/utils/acquisition.ts),
// inclusive no retorno do login social, que é uma navegação GET do próprio site.
// Não grava nada se o visitante recusou a medição (app/utils/measurement.ts).
export default defineNuxtPlugin(() => {
    try {
        if (!measurementAllowed()) return
        if (document.cookie.split(';').some(part => part.trim().startsWith(`${FIRST_TOUCH_COOKIE}=`))) return
        const touch = buildFirstTouch(new URL(window.location.href), document.referrer)
        if (!touch) return
        const secure = window.location.protocol === 'https:' ? '; Secure' : ''
        document.cookie = `${FIRST_TOUCH_COOKIE}=${encodeURIComponent(JSON.stringify(touch))}; Max-Age=${FIRST_TOUCH_MAX_AGE}; Path=/; SameSite=Lax${secure}`
    } catch {
        // a medição nunca atrapalha a página
    }
})
