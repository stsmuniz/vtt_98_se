// Conexão dos scripts .mjs com o banco: DATABASE_URL (Postgres local) se estiver definido, senão
// o pooler do Supabase em modo sessão, igual a scripts/make-admin.cjs. Para usar o Supabase com
// DATABASE_URL no .env, deixe a variável vazia: `DATABASE_URL= node --env-file=.env scripts/...`.
import { createRequire } from 'node:module'
import postgres from 'postgres'

const require = createRequire(import.meta.url)
const { supabaseSsl } = require('../server/db/ssl.cjs')

export function connect() {
    if (process.env.DATABASE_URL) return { sql: postgres(process.env.DATABASE_URL, { onnotice: () => {} }), target: 'banco local (DATABASE_URL)' }
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_POOLER_HOST) {
        throw new Error('Defina DATABASE_URL ou SUPABASE_URL/SUPABASE_POOLER_HOST/SUPABASE_PASSWORD (rode com --env-file=.env).')
    }
    return {
        sql: postgres({
            host: process.env.SUPABASE_POOLER_HOST,
            port: 5432,
            database: 'postgres',
            username: `postgres.${new URL(process.env.SUPABASE_URL).hostname.split('.')[0]}`,
            password: process.env.SUPABASE_PASSWORD,
            ssl: supabaseSsl(),
            onnotice: () => {},
        }),
        target: 'Supabase',
    }
}
