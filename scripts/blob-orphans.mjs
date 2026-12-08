// Varredura de arquivos órfãos no Vercel Blob (FT3/T4.6a, limpeza única).
// Uso (na raiz do repo): node --env-file=.env scripts/blob-orphans.mjs            -> só lista (dry-run)
//                        node --env-file=.env scripts/blob-orphans.mjs --delete   -> apaga os órfãos listados
// Precisa de SUPABASE_*, BLOB_READ_WRITE_TOKEN e UPSTASH_*; DATABASE_URL (banco local) é opcional.
// Rodado em 08/12/2026: 16 órfãos (1,1 MB) apagados. Base para a varredura mensal (T4.6b, backlog).
//
// "Em uso" = a URL aparece em QUALQUER coluna de QUALQUER tabela do schema public, no banco de
// produção (Supabase) OU no banco local (o store do Blob é o mesmo para os dois), ou num rascunho
// de sala no Redis (room:*:live-snapshot). Arquivos enviados nas últimas 2 h ficam de fora.
import { createRequire } from 'node:module'
import postgres from 'postgres'
import { list, del } from '@vercel/blob'
import { Redis } from '@upstash/redis'

const require = createRequire(import.meta.url)
const { supabaseSsl } = require('../server/db/ssl.cjs')
const DELETE = process.argv.includes('--delete')
const MIN_AGE_MS = 2 * 60 * 60 * 1000
const URL_RE = /https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/[^"'\s\\)]+/gi

async function referencedIn(sql, label) {
    const tables = await sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`
    const found = new Set()
    for (const { table_name } of tables) {
        const rows = await sql`select row_to_json(t)::text as j from ${sql('public.' + table_name)} t`.catch(async () =>
            sql.unsafe(`select row_to_json(t)::text as j from public."${table_name}" t`))
        for (const { j } of rows) for (const m of j.matchAll(URL_RE)) found.add(m[0])
    }
    console.log(`${label}: ${tables.length} tabelas, ${found.size} URLs do Blob citadas`)
    return found
}

const prod = postgres({
    host: process.env.SUPABASE_POOLER_HOST,
    port: 5432,
    user: `postgres.${new URL(process.env.SUPABASE_URL).hostname.split('.')[0]}`,
    password: process.env.SUPABASE_PASSWORD,
    database: 'postgres',
    ssl: supabaseSsl(),
    max: 1,
})
const local = process.env.DATABASE_URL ? postgres(process.env.DATABASE_URL, { max: 1 }) : null

try {
    const used = new Set([...await referencedIn(prod, 'produção'), ...(local ? await referencedIn(local, 'local') : [])])

    const redis = Redis.fromEnv()
    let cursor = '0', drafts = 0
    do {
        const [next, keys] = await redis.scan(cursor, { match: 'room:*:live-snapshot', count: 500 })
        cursor = String(next)
        for (const key of keys) {
            const value = await redis.get(key)
            const text = typeof value === 'string' ? value : JSON.stringify(value)
            for (const m of (text ?? '').matchAll(URL_RE)) used.add(m[0])
            drafts++
        }
    } while (cursor !== '0')
    console.log(`redis: ${drafts} rascunhos de sala lidos`)

    const blobs = []
    let listCursor
    do {
        const page = await list({ cursor: listCursor, limit: 1000 })
        blobs.push(...page.blobs)
        listCursor = page.hasMore ? page.cursor : undefined
    } while (listCursor)

    const now = Date.now()
    const recent = blobs.filter(b => now - new Date(b.uploadedAt).getTime() < MIN_AGE_MS)
    const orphans = blobs.filter(b => !used.has(b.url) && now - new Date(b.uploadedAt).getTime() >= MIN_AGE_MS)
    const mb = list => (list.reduce((s, b) => s + b.size, 0) / 1024 / 1024).toFixed(1)
    const byPrefix = {}
    for (const b of orphans) { const p = b.pathname.split('/')[0]; byPrefix[p] = (byPrefix[p] ?? 0) + 1 }
    const missing = [...used].filter(u => !blobs.some(b => b.url === u))

    console.log(`blob: ${blobs.length} arquivos, ${mb(blobs)} MB`)
    console.log(`em uso: ${blobs.length - orphans.length - recent.filter(b => !used.has(b.url)).length} | recentes (< 2 h, ignorados): ${recent.length}`)
    console.log(`ÓRFÃOS: ${orphans.length} arquivos, ${mb(orphans)} MB`, byPrefix)
    console.log(`URLs citadas no banco que não existem no Blob: ${missing.length}`)
    for (const b of orphans) console.log(`  ${String(b.uploadedAt instanceof Date ? b.uploadedAt.toISOString() : b.uploadedAt).slice(0, 16)}  ${String(b.size).padStart(8)}  ${b.pathname}`)
    for (const u of missing) console.log(`  sem arquivo: ${u}`)

    if (DELETE && orphans.length) {
        for (let i = 0; i < orphans.length; i += 100) await del(orphans.slice(i, i + 100).map(b => b.url))
        console.log(`APAGADOS: ${orphans.length}`)
    } else if (!DELETE) {
        console.log('(dry-run: nada foi apagado)')
    }
} finally {
    await prod.end()
    await local?.end()
}
