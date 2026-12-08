// Exporta uma sala montada à mão como modelo da Sala de Exemplo (FT4/T2.2, passo 3).
//
//   node --env-file=.env scripts/export-sample-room.mjs <roomId> [sceneId ...]
//
// Lê a sala e as cenas, troca cada URL /kit/... pelo id do item do kit (lib/starterKit.ts) e grava
// server/assets/sample-room.json, que `cloneSampleRoom` (server/utils/sampleRoom.ts) copia para
// cada conta. Sem `sceneId`s, exporta a cena ativa da sala mais as outras cenas do dono que usam
// um cenário do kit. Falha se encontrar qualquer imagem que não seja do kit, ou uma entrada de
// iniciativa sem token na cena ativa.
//
// - A sala de exemplo nasce da CENA ativa, não do estado salvo da sala: salve na cena (no editor)
//   o que deve aparecer na sala. Da sala vêm só o nome, as tags, as configurações e a iniciativa.
// - Todos os itens do manifesto entram na biblioteca de quem recebe a sala, usados ou não.
// - `version` sobe a cada exportação (vira `sampleRoomVersion` na T2.3).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { STARTER_KIT, validateStarterKit } from '../lib/starterKit.ts'
import { connect } from './_db.mjs'

const OUTPUT = fileURLToPath(new URL('../server/assets/sample-room.json', import.meta.url))

const [roomArg, ...sceneArgs] = process.argv.slice(2)
const roomId = Number(roomArg)
const sceneIds = sceneArgs.map(Number)
if (!Number.isInteger(roomId) || sceneIds.some(id => !Number.isInteger(id))) {
    console.error('Uso: node --env-file=.env scripts/export-sample-room.mjs <roomId> [sceneId ...]')
    process.exit(1)
}
const problems = validateStarterKit()
if (problems.length) {
    console.error('O manifesto tem erros (rode scripts/check-kit.mjs):\n' + problems.join('\n'))
    process.exit(1)
}

/** URL -> item do kit (miniatura e imagem completa dos documentos apontam para o mesmo item). */
const byUrl = new Map()
for (const item of STARTER_KIT) {
    byUrl.set(item.file, item)
    if (item.fullFile) byUrl.set(item.fullFile, item)
}

const errors = []
function kitFor(url, kind, where) {
    const item = byUrl.get(url)
    if (!item) errors.push(`${where}: imagem fora do kit (${url})`)
    else if (item.kind !== kind) errors.push(`${where}: ${url} é um item "${item.kind}" do kit, esperado "${kind}"`)
    return item
}

const { sql, target } = connect()
try {
    const [room] = await sql`select * from rooms where id = ${roomId}`
    if (!room) throw new Error(`Sala ${roomId} não encontrada (${target}).`)
    if (!room.scene_id) throw new Error(`A sala ${roomId} não tem cena ativa.`)

    const scenes = sceneIds.length
        ? await sql`select s.*, c.image as scenario_image from scenes s join scenarios c on c.id = s.scenario_id
                    where s.user_id = ${room.user_id} and s.id in ${sql(sceneIds)}`
        : await sql`select s.*, c.image as scenario_image from scenes s join scenarios c on c.id = s.scenario_id
                    where s.user_id = ${room.user_id} and (s.id = ${room.scene_id} or c.image like '/kit/%') order by s.id`
    if (sceneIds.length) {
        const found = new Set(scenes.map(s => s.id))
        const missing = sceneIds.filter(id => !found.has(id))
        if (missing.length) throw new Error(`Cenas não encontradas (ou de outro dono): ${missing.join(', ')}`)
        scenes.sort((a, b) => sceneIds.indexOf(a.id) - sceneIds.indexOf(b.id))
    }
    const activeScene = scenes.findIndex(s => s.id === room.scene_id)
    if (activeScene < 0) throw new Error(`A cena ativa da sala (${room.scene_id}) precisa estar entre as exportadas.`)

    const modelScenes = scenes.map((scene) => {
        const where = `cena ${scene.id} "${scene.name}"`
        const scenario = kitFor(scene.scenario_image, 'scenario', `${where}, cenário`)
        const tokens = (scene.tokens ?? []).map((token) => {
            const isDocument = token.kind === 'document'
            const at = `${where}, token "${token.name}"`
            const item = kitFor(token.image, isDocument ? 'document' : 'token', at)
            if (isDocument && item && token.fullImage !== item.fullFile) errors.push(`${at}: imagem completa fora do kit (${token.fullImage})`)
            const { tokenId: _t, documentId: _d, image: _i, fullImage: _f, ...rest } = token
            return { ...rest, kit: item?.id }
        })
        return {
            name: scene.name,
            scenario: scenario?.id,
            width: scene.width,
            height: scene.height,
            tags: scene.tags ?? [],
            startingPosition: scene.starting_position ?? null,
            tokens,
            drawings: scene.drawings ?? [],
        }
    })

    const activeTokenIds = new Set((scenes[activeScene].tokens ?? []).map(t => t.id))
    const initiative = (room.initiative ?? []).map((entry) => {
        if (!activeTokenIds.has(entry.tokenId)) errors.push(`iniciativa "${entry.name}": o token não está salvo na cena ativa`)
        return { name: entry.name, tokenId: entry.tokenId, value: entry.value }
    })

    if (errors.length) throw new Error('Nada foi gravado:\n' + errors.join('\n'))

    const previous = existsSync(OUTPUT) ? JSON.parse(readFileSync(OUTPUT, 'utf8')) : null
    const model = {
        version: (previous?.version ?? 0) + 1,
        room: { name: room.name, tags: room.tags ?? [], settings: room.settings ?? {} },
        scenarios: STARTER_KIT.filter(i => i.kind === 'scenario').map(i => i.id),
        tokens: STARTER_KIT.filter(i => i.kind === 'token').map(i => i.id),
        documents: STARTER_KIT.filter(i => i.kind === 'document').map(i => i.id),
        scenes: modelScenes,
        activeScene,
        initiative,
    }
    mkdirSync(dirname(OUTPUT), { recursive: true })
    writeFileSync(OUTPUT, JSON.stringify(model, null, 2) + '\n')
    console.log(`Sala ${roomId} "${room.name}" (${target}) exportada como versão ${model.version}: ${modelScenes.length} cenas (ativa: "${modelScenes[activeScene].name}"), ${initiative.length} entradas de iniciativa.`)
    for (const scene of modelScenes) console.log(`  - ${scene.name}: ${scene.tokens.length} tokens, ${scene.drawings.length} desenhos`)
} catch (error) {
    console.error(error.message ?? error)
    process.exitCode = 1
} finally {
    await sql.end()
}
