import { del } from '@vercel/blob'
import { and, eq, inArray, ne, sql } from 'drizzle-orm'
import type { H3Event } from 'h3'
import * as schema from '../db/schema'
import { keepAliveUntil } from './analytics'

/**
 * Limpeza do que fica FORA do banco quando um usuário exclui a conta.
 *
 * As linhas do banco somem sozinhas: toda FK para `user` é `ON DELETE CASCADE`
 * (tokens, cenários, cenas, salas, sessões, preferências). Mas o banco não sabe
 * das imagens no Vercel Blob nem do estado das salas no Redis, então:
 *
 * 1. `collectUserAssets` (no `beforeDelete`, enquanto as linhas ainda existem)
 *    junta as URLs de imagem do usuário e os códigos das salas dele.
 * 2. `purgeUserAssets` (no `afterDelete`) apaga essas imagens do Blob e avisa
 *    os visitantes das salas que elas foram fechadas.
 *
 * Falhas aqui são só registradas em log: a conta já foi excluída e o usuário não
 * deve ver erro por causa de um arquivo órfão.
 */

export interface UserAssets {
    imageUrls: string[]
    roomCodes: string[]
}

const BLOB_DELETE_BATCH = 100

/** Só imagens que nós mesmos subimos para o Vercel Blob (as antigas em /public ficam de fora). */
function isOwnBlobUrl(url: unknown): url is string {
    if (typeof url !== 'string') return false
    try {
        return new URL(url).hostname.endsWith('.blob.vercel-storage.com')
    } catch {
        return false
    }
}

export async function collectUserAssets(userId: string): Promise<UserAssets> {
    const db = useDrizzle()
    const { tokensTable, documentsTable, scenariosTable, scenesTable, roomsTable } = schema

    const [tokens, documents, scenarios, scenes, rooms] = await Promise.all([
        db.select({ image: tokensTable.image }).from(tokensTable).where(eq(tokensTable.userId, userId)),
        db.select({ image: documentsTable.image, fullImage: documentsTable.fullImage }).from(documentsTable).where(eq(documentsTable.userId, userId)),
        db.select({ image: scenariosTable.image }).from(scenariosTable).where(eq(scenariosTable.userId, userId)),
        db.select({ tokens: scenesTable.tokens }).from(scenesTable).where(eq(scenesTable.userId, userId)),
        db.select({ code: roomsTable.code, snapshot: roomsTable.snapshot }).from(roomsTable).where(eq(roomsTable.userId, userId)),
    ])

    const candidates = new Set<string>()
    const add = (url: unknown) => { if (isOwnBlobUrl(url)) candidates.add(url) }
    tokens.forEach(t => add(t.image))
    documents.forEach((d) => { add(d.image); add(d.fullImage) })
    scenarios.forEach(s => add(s.image))
    // Documentos colocados na mesa guardam também a URL da versão grande (`fullImage`).
    scenes.forEach(s => s.tokens?.forEach((t) => { add(t.image); add(t.fullImage) }))
    rooms.forEach(r => r.snapshot?.tokens?.forEach((t) => { add(t.image); add(t.fullImage) }))

    // Uma imagem só pode ser apagada se ninguém mais a usa. Isso não deveria
    // acontecer (duplicar reaproveita a URL só dentro do mesmo usuário), mas o
    // snapshot de uma sala guarda tokens com `userId` próprio — melhor não arriscar
    // apagar a imagem de outra pessoa.
    const urls = [...candidates]
    const sharedUrls = await findReferencedUrls(urls, userId)

    return {
        imageUrls: urls.filter(u => !sharedUrls.has(u)),
        roomCodes: rooms.map(r => r.code),
    }
}

/** Das `urls`, as que ainda aparecem em alguma linha — de outros usuários, se `excludeUserId` for dado. */
export async function findReferencedUrls(urls: string[], excludeUserId?: string): Promise<Set<string>> {
    if (!urls.length) return new Set()
    const db = useDrizzle()
    const { tokensTable, documentsTable, scenariosTable } = schema
    // Cada item de cena/sala pode apontar para duas imagens (`image` e, nos documentos, `fullImage`).
    const urlInUrls = inArray(sql`u.url`, urls)
    const notOwner = (column: any) => (excludeUserId ? ne(column, excludeUserId) : undefined)
    const sceneOwner = excludeUserId ? sql`s.user_id <> ${excludeUserId} and` : sql``
    const roomOwner = excludeUserId ? sql`r.user_id <> ${excludeUserId} and` : sql``

    const [tokens, documentThumbs, documentFulls, scenarios, sceneTokens, roomTokens] = await Promise.all([
        db.select({ url: tokensTable.image }).from(tokensTable)
            .where(and(notOwner(tokensTable.userId), inArray(tokensTable.image, urls))),
        db.select({ url: documentsTable.image }).from(documentsTable)
            .where(and(notOwner(documentsTable.userId), inArray(documentsTable.image, urls))),
        db.select({ url: documentsTable.fullImage }).from(documentsTable)
            .where(and(notOwner(documentsTable.userId), inArray(documentsTable.fullImage, urls))),
        db.select({ url: scenariosTable.image }).from(scenariosTable)
            .where(and(notOwner(scenariosTable.userId), inArray(scenariosTable.image, urls))),
        db.execute<{ url: string }>(sql`
            select distinct u.url as url
            from scenes s
            cross join lateral jsonb_array_elements(coalesce(s.tokens, '[]'::jsonb)) t
            cross join lateral (values (t->>'image'), (t->>'fullImage')) as u(url)
            where ${sceneOwner} ${urlInUrls}`),
        db.execute<{ url: string }>(sql`
            select distinct u.url as url
            from rooms r
            cross join lateral jsonb_array_elements(coalesce(r.snapshot->'tokens', '[]'::jsonb)) t
            cross join lateral (values (t->>'image'), (t->>'fullImage')) as u(url)
            where ${roomOwner} ${urlInUrls}`),
    ])

    return new Set([...tokens, ...documentThumbs, ...documentFulls, ...scenarios, ...sceneTokens, ...roomTokens].map(r => r.url))
}

/** Apaga do Blob as imagens nossas que nenhuma linha usa mais (moderação). Falhas só vão para o log. */
export async function deleteUnreferencedBlobs(urls: unknown[]): Promise<number> {
    const own = [...new Set(urls.filter(isOwnBlobUrl))]
    if (!own.length) return 0
    const stillUsed = await findReferencedUrls(own)
    const orphans = own.filter(u => !stillUsed.has(u))
    for (let i = 0; i < orphans.length; i += BLOB_DELETE_BATCH) {
        const batch = orphans.slice(i, i + BLOB_DELETE_BATCH)
        try {
            await del(batch)
        } catch (error) {
            console.error('[moderação] falha ao apagar imagens do Blob', { count: batch.length, error })
        }
    }
    return orphans.length
}

/**
 * URLs de imagem que linhas de recursos usam: `image`/`fullImage` (tokens, cenários, documentos) e
 * os itens de `tokens` (cenas) e `snapshot.tokens` (salas).
 */
export function imageUrlsOfRows(rows: Record<string, any>[]): string[] {
    const urls: unknown[] = []
    const addItem = (item: any) => { urls.push(item?.image, item?.fullImage) }
    for (const row of rows) {
        addItem(row)
        if (Array.isArray(row.tokens)) row.tokens.forEach(addItem)
        if (Array.isArray(row.snapshot?.tokens)) row.snapshot.tokens.forEach(addItem)
    }
    return [...new Set(urls.filter(isOwnBlobUrl))]
}

/**
 * Em segundo plano, apaga do Blob as `urls` que nenhuma linha usa mais (FT3/T4.6a): chamada depois
 * de excluir uma linha ou trocar a imagem dela. Não atrasa a resposta e nunca lança.
 */
export function releaseImages(event: H3Event | null, urls: string[]): void {
    if (!urls.length) return
    const task = deleteUnreferencedBlobs(urls).catch((error) => {
        console.error('[blob] falha ao liberar imagens', { count: urls.length, error })
    })
    keepAliveUntil(event, task)
}

export async function purgeUserAssets(assets: UserAssets | undefined) {
    if (!assets) return

    for (let i = 0; i < assets.imageUrls.length; i += BLOB_DELETE_BATCH) {
        const batch = assets.imageUrls.slice(i, i + BLOB_DELETE_BATCH)
        try {
            await del(batch)
        } catch (error) {
            console.error('[conta] falha ao apagar imagens do Blob', { count: batch.length, error })
        }
    }

    await Promise.all(assets.roomCodes.map(async (code) => {
        try {
            await broadcastRoomClosed(code)
            await purgeRoomState(code)
        } catch (error) {
            console.error('[conta] falha ao fechar sala no Redis', { code, error })
        }
    }))
}
