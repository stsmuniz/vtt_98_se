import { and, eq } from 'drizzle-orm'
import { createError, type H3Event } from 'h3'
import { redis } from './redis'
import type { RoomSettings, SceneDrawing, SceneInitiativeEntry, SceneToken } from '../db/schema'
import { STARTER_KIT, type KitItem, type KitItemKind } from '../../lib/starterKit'

// Sala de Exemplo (FT4/T2.2): copia o modelo `server/assets/sample-room.json` (gerado por
// scripts/export-sample-room.mjs) para a conta de um usuário. As imagens são do Kit Inicial
// (`/kit/...`, estáticas no deploy): nenhuma operação no Blob e nada entra na cota. Cada cópia é
// independente: excluir ou editar um item de uma conta não afeta outra.

/** Token de cena no modelo: `kit` no lugar de `tokenId`/`documentId`/`image`/`fullImage`. */
export type SampleSceneToken = Omit<SceneToken, 'tokenId' | 'documentId' | 'image' | 'fullImage'> & { kit: string }

export interface SampleScene {
    name: string
    /** Id do cenário no kit. */
    scenario: string
    width: number
    height: number
    tags: string[]
    startingPosition: { x: number, y: number } | null
    tokens: SampleSceneToken[]
    drawings: SceneDrawing[]
}

export interface SampleRoomModel {
    /** Sobe a cada exportação (vai para `user_onboarding.sample_room_version` na T2.3). */
    version: number
    room: { name: string, tags: string[], settings: RoomSettings }
    /** Itens do kit que entram na biblioteca (ids do manifesto). */
    scenarios: string[]
    tokens: string[]
    documents: string[]
    scenes: SampleScene[]
    /** Índice em `scenes` da cena aberta na sala. */
    activeScene: number
    /** `tokenId` = `id` do token na cena ativa (não muda na cópia). */
    initiative: SceneInitiativeEntry[]
}

type Db = ReturnType<typeof useDrizzle>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

let cachedModel: SampleRoomModel | null = null

function unavailable(reason: string): never {
    console.error(`[sampleRoom] modelo inválido: ${reason}`)
    throw createError({ statusCode: 503, statusMessage: 'A Sala de Exemplo está indisponível no momento.' })
}

function kitItemOf(id: string, kind: KitItemKind): KitItem {
    const item = STARTER_KIT.find(i => i.id === id)
    if (!item) unavailable(`item "${id}" não existe no manifesto`)
    if (item.kind !== kind) unavailable(`item "${id}" é "${item.kind}", esperado "${kind}"`)
    return item
}

/**
 * Existe um modelo publicado? Falso enquanto `server/assets/sample-room.json` não foi exportado:
 * o cliente nem tenta criar a sala (e a conta não fica marcada como inicializada).
 */
export async function isSampleRoomAvailable(): Promise<boolean> {
    if (cachedModel) return true
    return useStorage('assets:server').hasItem('sample-room.json').catch(() => false)
}

/** Lê e confere o modelo (uma vez por instância). 503 se faltar ou não bater com o manifesto. */
export async function loadSampleRoomModel(): Promise<SampleRoomModel> {
    if (cachedModel) return cachedModel
    const raw = await useStorage('assets:server').getItem('sample-room.json')
    const model = (typeof raw === 'string' ? JSON.parse(raw) : raw) as SampleRoomModel | null
    if (!model || typeof model !== 'object') unavailable('server/assets/sample-room.json não encontrado')
    if (!Array.isArray(model.scenes) || !model.scenes[model.activeScene]) unavailable('cena ativa inexistente')

    model.scenarios.forEach(id => kitItemOf(id, 'scenario'))
    model.tokens.forEach(id => kitItemOf(id, 'token'))
    model.documents.forEach(id => kitItemOf(id, 'document'))
    const listed = new Set([...model.scenarios, ...model.tokens, ...model.documents])
    for (const scene of model.scenes) {
        if (!listed.has(scene.scenario)) unavailable(`cenário "${scene.scenario}" da cena "${scene.name}" fora das listas`)
        for (const token of scene.tokens) {
            kitItemOf(token.kit, token.kind === 'document' ? 'document' : 'token')
            if (!listed.has(token.kit)) unavailable(`item "${token.kit}" da cena "${scene.name}" fora das listas`)
        }
    }
    const activeIds = new Set<unknown>(model.scenes[model.activeScene]!.tokens.map(t => t.id))
    for (const entry of model.initiative) {
        if (!activeIds.has(entry.tokenId)) unavailable(`iniciativa "${entry.name}" sem token na cena ativa`)
    }
    cachedModel = model
    return model
}

/**
 * Cria uma cópia completa da Sala de Exemplo na conta de `userId`: os itens do kit na biblioteca
 * (tag 'kit', nome sem "(Cópia)"), as cenas com os ids remapeados e a sala, sem senha, aberta na
 * cena ativa do modelo. Roda numa transação; passe `tx` para fazer parte de uma transação maior
 * (T2.3: a marca de "conta inicializada" vai junto). Não registra eventos: isso é de quem chama.
 */
export async function cloneSampleRoom(userId: string, tx?: Tx): Promise<{ roomId: number, code: string, version: number, requireApproval: boolean }> {
    if (!tx) return useDrizzle().transaction(inner => cloneSampleRoom(userId, inner))
    const model = await loadSampleRoomModel()

    // 1. Biblioteca. Os ids novos são casados pela URL da imagem (única por item do kit).
    const scenarioItems = model.scenarios.map(id => kitItemOf(id, 'scenario'))
    const tokenItems = model.tokens.map(id => kitItemOf(id, 'token'))
    const documentItems = model.documents.map(id => kitItemOf(id, 'document'))
    const base = (item: KitItem) => ({ name: item.name, image: item.file, width: item.width, height: item.height, tags: item.tags, userId })

    const newIdByFile = new Map<string, number>()
    if (scenarioItems.length) {
        const rows = await tx.insert(tables.scenariosTable).values(scenarioItems.map(base))
            .returning({ id: tables.scenariosTable.id, image: tables.scenariosTable.image })
        rows.forEach(r => newIdByFile.set(r.image, r.id))
    }
    if (tokenItems.length) {
        const rows = await tx.insert(tables.tokensTable)
            .values(tokenItems.map(item => ({ ...base(item), attributes: item.attributes ?? [] })))
            .returning({ id: tables.tokensTable.id, image: tables.tokensTable.image })
        rows.forEach(r => newIdByFile.set(r.image, r.id))
    }
    if (documentItems.length) {
        const rows = await tx.insert(tables.documentsTable)
            .values(documentItems.map(item => ({
                ...base(item),
                fullImage: item.fullFile!,
                fullWidth: item.fullWidth!,
                fullHeight: item.fullHeight!,
            })))
            .returning({ id: tables.documentsTable.id, image: tables.documentsTable.image })
        rows.forEach(r => newIdByFile.set(r.image, r.id))
    }
    const newId = (item: KitItem) => newIdByFile.get(item.file)!

    // 2. Cenas.
    const scenes = []
    for (const scene of model.scenes) {
        const tokens: SceneToken[] = scene.tokens.map(({ kit, ...token }) => {
            if (token.kind === 'document') {
                const item = kitItemOf(kit, 'document')
                return { ...token, documentId: newId(item), image: item.file, fullImage: item.fullFile }
            }
            const item = kitItemOf(kit, 'token')
            return { ...token, tokenId: newId(item), image: item.file }
        })
        const [row] = await tx.insert(tables.scenesTable).values({
            name: scene.name,
            scenarioId: newId(kitItemOf(scene.scenario, 'scenario')),
            userId,
            width: scene.width,
            height: scene.height,
            tags: scene.tags,
            tokens,
            drawings: scene.drawings,
            startingPosition: scene.startingPosition,
        }).returning()
        scenes.push(row!)
    }

    // 3. Sala.
    const active = scenes[model.activeScene]!
    const code = await generateRoomCode()
    const [room] = await tx.insert(tables.roomsTable).values({
        code,
        name: model.room.name,
        password: null,
        tags: model.room.tags,
        userId,
        sceneId: active.id,
        snapshot: buildRoomSnapshotFromScene(active),
        initiative: model.initiative,
        settings: model.room.settings,
    }).returning({ id: tables.roomsTable.id, code: tables.roomsTable.code })

    return { roomId: room!.id, code: room!.code, version: model.version, requireApproval: model.room.settings?.requireApproval === true }
}

/** Janela em que reconexões da stream do dono (a Vercel encerra a função a cada poucos minutos) não contam de novo. */
const OPENED_DEDUP_SECONDS = 6 * 60 * 60

/**
 * `sample_room_opened` (T2.3): o dono conectou na stream de uma sala que é a Sala de Exemplo atual
 * dele. Em segundo plano, nunca lança; uma vez a cada 6 h por sala.
 */
export function trackSampleRoomOpened(event: H3Event, room: { id: number, userId: string }) {
    void (async () => {
        const ob = tables.userOnboardingTable
        const [row] = await useDrizzle().select({ id: ob.sampleRoomId }).from(ob)
            .where(and(eq(ob.userId, room.userId), eq(ob.sampleRoomId, room.id)))
        if (!row) return
        const first = await redis.set(`sample-opened:${room.id}`, 1, { nx: true, ex: OPENED_DEDUP_SECONDS })
        if (first !== 'OK') return
        trackServer(event, 'sample_room_opened', { userId: room.userId, roomId: room.id })
    })().catch(error => console.error('[sampleRoom] falha ao registrar sample_room_opened:', error))
}
