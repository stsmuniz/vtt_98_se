import { sql } from 'drizzle-orm'

/** Linha de uma semana do funil (Administração > Funil). */
export type FunnelWeek = {
    /** Segunda-feira da semana (horário de Brasília), `YYYY-MM-DD`. */
    week: string
    signups: number
    gmsWithRoom: number
    gmsInvited: number
    roomsWithGuest: number
    guests: number
    guestsMobile: number
    qualifiedSessions: number
    /** Mestres com 2+ sessões qualificadas nos 14 dias até o fim da semana (ou até agora). */
    activeGms: number
    /** Mediana (minutos) entre o cadastro e a primeira ação, dos cadastrados na semana que agiram. */
    medianMinutesToFirstAction: number | null
    /** Cadastrados na semana que já fizeram alguma ação. */
    signupsWithAction: number
}

export type FunnelSource = {
    source: string
    signups: number
}

const TZ = 'America/Sao_Paulo'
const WEEKS = 8
/** "Primeira ação" de quem se cadastrou: mexer na mesa, rolar dados, enviar imagem ou criar sala. */
const FIRST_ACTIONS = ['table_activity', 'dice_rolled', 'upload_completed', 'room_created']

/** IDs de contas internas além dos administradores (`ANALYTICS_EXCLUDE_USER_IDS`, separados por vírgula). */
function excludedIdsFromEnv(): string[] {
    return (process.env.ANALYTICS_EXCLUDE_USER_IDS ?? '')
        .split(',')
        .map((id: string) => id.trim())
        .filter(Boolean)
}

/**
 * Funil das últimas 8 semanas (FT2/T1.6), a partir de `analytics_events`, `room_sessions` e
 * `user_acquisition`. Contas internas (administradores e ANALYTICS_EXCLUDE_USER_IDS) ficam de fora,
 * inclusive pelo dono da sala (um `guest_joined` não traz o id do mestre), a não ser com
 * `?internal=1`. Só leitura: não grava no log de auditoria.
 */
export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    const includeInternal = getQuery(event).internal === '1'
    const excludeIds = includeInternal ? [] : excludedIdsFromEnv()
    const db = useDrizzle()

    const base = sql`
        excluded as (
            select id from "user" where not ${includeInternal} and role = 'admin'
            union
            select unnest(string_to_array(${excludeIds.join(',')}::text, ','))
        ),
        weeks as (
            select generate_series(
                date_trunc('week', now() at time zone ${TZ}) - make_interval(weeks => ${WEEKS - 1}),
                date_trunc('week', now() at time zone ${TZ}),
                interval '1 week'
            ) as start
        ),
        ev as (
            select e.type, e.user_id, e.room_id, e.props, e.ts,
                date_trunc('week', e.ts at time zone ${TZ}) as week
            from analytics_events e
            left join rooms r on r.id = e.room_id
            where e.ts >= ((select min(start) from weeks) at time zone ${TZ})
                and (e.user_id is null or e.user_id not in (select id from excluded))
                and (r.user_id is null or r.user_id not in (select id from excluded))
        ),
        qs as (
            select s.owner_id, s.qualified_at at time zone ${TZ} as qualified_local
            from room_sessions s
            where s.qualified_at is not null and not s.is_demo
                and (s.owner_id is null or s.owner_id not in (select id from excluded))
        ),
        first_action as (
            select su.week, extract(epoch from (min(a.ts) - su.ts)) / 60 as minutes
            from ev su
            join analytics_events a on a.user_id = su.user_id
                and a.type in (${sql.join(FIRST_ACTIONS.map(t => sql`${t}`), sql`, `)})
                and a.ts >= su.ts
            where su.type = 'signup_completed' and su.user_id is not null
            group by su.user_id, su.week, su.ts
        )`

    const [weekRows, sourceRows] = await Promise.all([
        db.execute<FunnelWeek>(sql`with ${base}
            select to_char(w.start, 'YYYY-MM-DD') as "week",
                (select count(*) from ev where ev.week = w.start and ev.type = 'signup_completed')::int as "signups",
                (select count(distinct ev.user_id) from ev where ev.week = w.start and ev.type = 'room_created')::int as "gmsWithRoom",
                (select count(distinct ev.user_id) from ev where ev.week = w.start and ev.type = 'invite_link_copied')::int as "gmsInvited",
                (select count(distinct ev.room_id) from ev where ev.week = w.start and ev.type = 'guest_joined')::int as "roomsWithGuest",
                (select count(*) from ev where ev.week = w.start and ev.type = 'guest_joined')::int as "guests",
                (select count(*) from ev where ev.week = w.start and ev.type = 'guest_joined' and ev.props->>'device' = 'mobile')::int as "guestsMobile",
                (select count(*) from qs where qs.qualified_local >= w.start and qs.qualified_local < w.start + interval '1 week')::int as "qualifiedSessions",
                (select count(*) from (
                    select qs.owner_id from qs
                    where qs.owner_id is not null
                        and qs.qualified_local > least(w.start + interval '1 week', now() at time zone ${TZ}) - interval '14 days'
                        and qs.qualified_local <= least(w.start + interval '1 week', now() at time zone ${TZ})
                    group by qs.owner_id having count(*) >= 2
                ) t)::int as "activeGms",
                (select round(percentile_cont(0.5) within group (order by fa.minutes))::int from first_action fa where fa.week = w.start) as "medianMinutesToFirstAction",
                (select count(*) from first_action fa where fa.week = w.start)::int as "signupsWithAction"
            from weeks w
            order by w.start desc`),
        db.execute<FunnelSource>(sql`with ${base}
            select coalesce(a.utm_source, case when a.ref is not null then 'ref: ' || a.ref end, a.referrer_host, 'direto') as "source",
                count(*)::int as "signups"
            from user_acquisition a
            where a.created_at >= ((select min(start) from weeks) at time zone ${TZ})
                and a.user_id not in (select id from excluded)
            group by 1
            order by 2 desc, 1`),
    ])

    return { weeks: [...weekRows], sources: [...sourceRows], includeInternal }
})
