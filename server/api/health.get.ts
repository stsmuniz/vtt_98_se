import { sql } from 'drizzle-orm'

// Health check para o monitor de disponibilidade (T5.1/T5.2 de docs/preparacao/FT1).
// Fica fora de /api/v1 para não exigir sessão. Só consulta o Postgres: o Redis é
// opcional para o app, e cada consulta gastaria comandos do Upstash a cada 5 minutos.
// Sem rate limit pelo mesmo motivo (o rate limit usa o Redis); `select 1` é barato.
const DB_TIMEOUT_MS = 5000

export default defineEventHandler(async (event) => {
    setResponseHeaders(event, {
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
    })

    let timer: ReturnType<typeof setTimeout> | undefined
    try {
        await Promise.race([
            useDrizzle().execute(sql`select 1`),
            new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error(`sem resposta em ${DB_TIMEOUT_MS} ms`)), DB_TIMEOUT_MS)
            }),
        ])
        return { ok: true, db: 'ok' }
    } catch (error) {
        // O detalhe só vai para o log; a resposta pública não expõe nada do banco.
        console.error('[health] banco indisponível:', error instanceof Error ? error.message : error)
        setResponseStatus(event, 503)
        return { ok: false, db: 'erro' }
    } finally {
        clearTimeout(timer)
    }
})
