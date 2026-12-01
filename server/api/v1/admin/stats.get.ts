import { sql } from 'drizzle-orm'

type Totals = {
    users: number
    verified: number
    banned: number
    admins: number
    newUsers7d: number
    newUsers30d: number
    activeUsers7d: number
    tokens: number
    documents: number
    scenarios: number
    scenes: number
    rooms: number
    openRooms: number
    openReports: number
}

/**
 * Números do app Administração > Estatísticas: totais e cadastros por dia (últimos 30 dias).
 * "Ativos" = com alguma sessão usada nos últimos 7 dias. Uso do Blob fica de fora (listar o
 * store inteiro é caro).
 */
export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    const db = useDrizzle()
    const [totalsRows, signupRows] = await Promise.all([
        db.execute<Totals>(sql`select
            (select count(*)::int from "user") as "users",
            (select count(*)::int from "user" where email_verified) as "verified",
            (select count(*)::int from "user" where banned) as "banned",
            (select count(*)::int from "user" where role = 'admin') as "admins",
            (select count(*)::int from "user" where created_at >= now() - interval '7 days') as "newUsers7d",
            (select count(*)::int from "user" where created_at >= now() - interval '30 days') as "newUsers30d",
            (select count(distinct user_id)::int from session where updated_at >= now() - interval '7 days') as "activeUsers7d",
            (select count(*)::int from tokens) as "tokens",
            (select count(*)::int from documents) as "documents",
            (select count(*)::int from scenarios) as "scenarios",
            (select count(*)::int from scenes) as "scenes",
            (select count(*)::int from rooms) as "rooms",
            (select count(*)::int from rooms where is_open) as "openRooms",
            (select count(*)::int from reports where status = 'open') as "openReports"`),
        db.execute<{ day: string, count: number }>(sql`
            select to_char(d.day, 'YYYY-MM-DD') as day, count(u.id)::int as count
            from generate_series(current_date - interval '29 days', current_date, interval '1 day') as d(day)
            left join "user" u on u.created_at >= d.day and u.created_at < d.day + interval '1 day'
            group by d.day order by d.day`),
    ])
    return { totals: totalsRows[0] as Totals, signups: [...signupRows] }
})
