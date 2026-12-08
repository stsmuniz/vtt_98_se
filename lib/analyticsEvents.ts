// Catálogo da medição de uso (FT2): quais eventos existem e quais chaves de `props` cada um
// aceita. Compartilhado entre o cliente (`app/utils/track.ts`), o endpoint `/api/e` e o
// `trackServer` (`server/utils/analytics.ts`). Tipo ou chave fora desta lista é descartado.
//
// Regra: `props` nunca leva dado pessoal nem conteúdo do usuário: nada de nome de jogador,
// nome de sala, texto de rolagem, e-mail ou IP. Só categorias, contagens e sim/não.

/** Eventos que o navegador pode mandar para `/api/e`. */
export const CLIENT_EVENT_PROPS = {
    invite_link_copied: ['source'],
    document_opened: [],
    drawing_used: ['tool'],
    initiative_used: ['action'],
    manual_opened: ['via'],
    quota_warning_shown: [],
    client_error: ['fingerprint', 'route'],
    sse_reconnected: ['gap_seconds', 'attempts'],
} as const satisfies Record<string, readonly string[]>

/** Eventos gravados só pelo servidor (`trackServer`); o cliente não consegue forjá-los. */
export const SERVER_EVENT_PROPS = {
    signup_completed: ['method', 'utm_source', 'utm_medium', 'utm_campaign', 'ref'],
    login: ['method'],
    room_created: ['has_password', 'require_approval', 'from_sample'],
    sample_room_created: ['origin'],
    sample_room_opened: [],
    guest_joined: ['approval', 'device'],
    join_request_denied: [],
    participant_kicked: [],
    dice_rolled: ['by', 'hidden', 'source'],
    table_activity: ['kind'],
    scene_switched: [],
    room_saved: [],
    room_closed: [],
    upload_completed: ['kind', 'bytes_in', 'bytes_out'],
    upload_rejected: ['kind', 'reason'],
    session_qualified: ['participants'],
    checklist_item_done: ['item'],
} as const satisfies Record<string, readonly string[]>

export type ClientEventType = keyof typeof CLIENT_EVENT_PROPS
export type ServerEventType = keyof typeof SERVER_EVENT_PROPS

export const CLIENT_EVENT_TYPES = Object.keys(CLIENT_EVENT_PROPS) as ClientEventType[]
export const SERVER_EVENT_TYPES = Object.keys(SERVER_EVENT_PROPS) as ServerEventType[]

export type EventPropValue = string | number | boolean
export type EventProps = Record<string, EventPropValue>

/** Tamanho máximo de cada valor de texto em `props` (e do código da sala, do anonId etc.). */
export const MAX_EVENT_VALUE_LENGTH = 80
/** Eventos por lote enviado a `/api/e`. */
export const MAX_EVENTS_PER_BATCH = 20
/** Tamanho máximo do corpo de `/api/e`, em bytes. */
export const MAX_EVENT_BATCH_BYTES = 16 * 1024

export function isClientEventType(type: unknown): type is ClientEventType {
    return typeof type === 'string' && Object.hasOwn(CLIENT_EVENT_PROPS, type)
}

export function isServerEventType(type: unknown): type is ServerEventType {
    return typeof type === 'string' && Object.hasOwn(SERVER_EVENT_PROPS, type)
}

/**
 * Mantém só as chaves permitidas para o tipo, com valores texto (cortados em
 * MAX_EVENT_VALUE_LENGTH), número finito ou booleano. Todo o resto some.
 */
export function sanitizeEventProps(allowed: readonly string[], props: unknown): EventProps {
    const result: EventProps = {}
    if (!props || typeof props !== 'object' || Array.isArray(props)) return result
    for (const key of allowed) {
        const value = (props as Record<string, unknown>)[key]
        if (typeof value === 'string') result[key] = value.slice(0, MAX_EVENT_VALUE_LENGTH)
        else if (typeof value === 'number' && Number.isFinite(value)) result[key] = value
        else if (typeof value === 'boolean') result[key] = value
    }
    return result
}
