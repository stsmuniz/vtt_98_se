import { list } from '@vercel/blob'
import { sql } from 'drizzle-orm'
import { checkMailService } from '#server/utils/mailer'
import { redis } from '#server/utils/redis'

/**
 * Configuração do Sistema > Serviços: estado e latência de cada fornecedor, para responder
 * "é meu ou do fornecedor?" antes de mexer numa chave. Versão detalhada do `/api/health`, só
 * para administradores e só quando alguém abre a aba (o Blob conta uma operação avançada por
 * consulta). Os testes rodam em paralelo, cada um com teto de 5 s; nada aqui expõe segredos.
 */
const TIMEOUT_MS = 5000

type ServiceId = 'postgres' | 'redis' | 'blob' | 'mail'
type ServiceStatus = 'ok' | 'erro' | 'desativado'
type ProbeResult = { provider?: string, detail?: string, status?: ServiceStatus }
interface ServiceResult { id: ServiceId, status: ServiceStatus, ms: number | null, provider: string, detail: string }

async function probe(id: ServiceId, provider: string, run: () => Promise<ProbeResult | void>): Promise<ServiceResult> {
    const started = performance.now()
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
        const result: ProbeResult = (await Promise.race([
            run(),
            new Promise<never>((_, reject) => {
                timer = setTimeout(() => reject(new Error(`sem resposta em ${TIMEOUT_MS / 1000} s`)), TIMEOUT_MS)
            }),
        ])) || {}
        const status = result.status ?? 'ok'
        return {
            id,
            status,
            ms: status === 'ok' ? Math.round(performance.now() - started) : null,
            provider: result.provider ?? provider,
            detail: result.detail ?? (status === 'ok' ? 'Respondendo' : ''),
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        console.error(`[services] ${id} com problema:`, message)
        return { id, status: 'erro', ms: null, provider, detail: message.slice(0, 200) }
    } finally {
        clearTimeout(timer)
    }
}

export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')

    const services = await Promise.all([
        probe('postgres', process.env.DATABASE_URL ? 'Postgres local (DATABASE_URL)' : 'Supabase (pooler)', async () => {
            await useDrizzle().execute(sql`select 1`)
        }),
        probe('redis', 'Upstash Redis', async () => {
            if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
                return { status: 'desativado', detail: 'UPSTASH_REDIS_REST_URL/TOKEN ausentes' }
            }
            await redis.ping()
        }),
        probe('blob', 'Vercel Blob', async () => {
            if (!process.env.BLOB_READ_WRITE_TOKEN) return { status: 'desativado', detail: 'BLOB_READ_WRITE_TOKEN ausente' }
            await list({ limit: 1 })
        }),
        probe('mail', 'E-mail', async () => {
            const mail = await checkMailService()
            return mail.configured
                ? { provider: mail.provider, detail: 'Credenciais aceitas (nenhum e-mail enviado)' }
                : { provider: mail.provider, status: 'desativado', detail: 'E-mails só vão para o log do servidor' }
        }),
    ])

    return { checkedAt: new Date().toISOString(), services }
})
