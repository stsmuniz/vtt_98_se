import type { H3Event } from 'h3'
import * as schema from '../db/schema'

/**
 * Moderação (Administração > Moderação): os recursos de TODOS os usuários, só para leitura e
 * exclusão. Nada aqui filtra pelo dono — por isso só é usado em rotas com `requireAdmin`.
 */
export const CONTENT_KINDS = ['tokens', 'documents', 'scenarios', 'scenes', 'rooms'] as const
export type ContentKind = typeof CONTENT_KINDS[number]

export const CONTENT_TABLES = {
    tokens: schema.tokensTable,
    documents: schema.documentsTable,
    scenarios: schema.scenariosTable,
    scenes: schema.scenesTable,
    rooms: schema.roomsTable,
} as const

/** Nome no singular, para mensagens e o log de auditoria. */
export const CONTENT_SINGULAR: Record<ContentKind, string> = {
    tokens: 'token',
    documents: 'documento',
    scenarios: 'cenário',
    scenes: 'cena',
    rooms: 'sala',
}

export function readContentKind(event: H3Event): ContentKind {
    const kind = getRouterParam(event, 'kind')
    if (!CONTENT_KINDS.includes(kind as ContentKind)) {
        throw createError({ statusCode: 404, statusMessage: 'Tipo de conteúdo desconhecido.' })
    }
    return kind as ContentKind
}

/** URLs de imagem que uma linha usa (a própria e as dos itens colocados na cena/sala). */
export function rowImageUrls(kind: ContentKind, row: Record<string, any>): unknown[] {
    const fromTokens = (tokens: unknown) => (Array.isArray(tokens) ? tokens.flatMap((t: any) => [t?.image, t?.fullImage]) : [])
    switch (kind) {
        case 'tokens':
        case 'scenarios':
            return [row.image]
        case 'documents':
            return [row.image, row.fullImage]
        case 'scenes':
            return fromTokens(row.tokens)
        case 'rooms':
            return fromTokens(row.snapshot?.tokens)
    }
}
