// Nitro/crossws não suporta upgrade de WebSocket no preset da Vercel — só em Node.js, Bun,
// Deno e Cloudflare Workers (https://nitro.build/docs/websocket). Como a sala só precisa de
// entrega em uma direção (servidor -> navegador; a única mensagem que o dono manda ao vivo vai
// por HTTP normal, ver `server/api/rooms/[code]/live.post.ts`), o transporte usado aqui é
// Server-Sent Events (`createEventStream`, em `server/routes/api/rooms/[code]/events.get.ts`),
// que é só uma resposta HTTP normal em streaming e funciona sem configuração especial na Vercel.

import { DICE_COOLDOWN_MS } from '../../lib/rollDice'

type RoomListener = (message: unknown) => void

// Callbacks (um por stream SSE aberta) inscritos em cada sala, mantidos em memória por
// instância — a Vercel roda várias instâncias serverless da função, e cada uma só enxerga os
// listeners que conectaram nela. Por isso, qualquer mensagem que precise alcançar visitantes
// conectados em *outra* instância (uma edição salva via PATCH, por exemplo, quase certamente
// cai numa instância diferente da que segura a stream SSE) é publicada no Redis (ver
// `publishToRoom`) além de ser entregue localmente — cada instância com listeners de uma sala
// fica inscrita no canal dela e replica o que chega para os seus listeners locais.
const listenersByRoomCode = new Map<string, Set<RoomListener>>()
const subscriptionsByRoomCode = new Map<string, { unsubscribe: () => void }>()

// Último snapshot transmitido ao vivo (arrastar/redimensionar/adicionar/remover token) que
// ainda não foi salvo no banco — guardado no Redis (não em memória) para que um visitante que
// acabou de conectar numa instância qualquer veja o estado atual da sala, mesmo que o dono
// esteja conectado a uma instância diferente.
const liveSnapshotKey = (code: string) => `room:${code}:live-snapshot`
const channelName = (code: string) => `room:${code}:events`

// Expira o rascunho ao vivo caso `clearRoomLiveSnapshot` nunca seja chamado (ex.: processo
// derrubado no meio de uma sessão) — evita lixo permanente no Redis.
const LIVE_SNAPSHOT_TTL_SECONDS = 60 * 60 * 6

// Chamado quando uma stream SSE abre para uma sala. Retorna uma função de limpeza que deve ser
// chamada quando a stream fecha (ver `eventStream.onClosed` no handler da rota).
export function subscribeToRoomEvents(code: string, listener: RoomListener): () => void {
    let listeners = listenersByRoomCode.get(code)
    if (!listeners) {
        listeners = new Set()
        listenersByRoomCode.set(code, listeners)
    }
    listeners.add(listener)
    ensureSubscribed(code)

    return () => {
        const current = listenersByRoomCode.get(code)
        if (!current) return
        current.delete(listener)
        if (current.size === 0) {
            listenersByRoomCode.delete(code)
            unsubscribeFromRoom(code)
        }
    }
}

// O rascunho ao vivo é um complemento: se o Redis estiver fora do ar, a sala continua
// funcionando (salvar grava no Postgres; visitantes na mesma instância seguem recebendo os
// eventos locais). Por isso as falhas aqui são só registradas, nunca propagadas.
export async function getRoomLiveSnapshot(code: string): Promise<unknown> {
    try {
        return await redis.get(liveSnapshotKey(code))
    } catch (error) {
        console.error(`Erro ao ler o rascunho ao vivo da sala ${code} no Redis:`, error)
        return null
    }
}

export async function setRoomLiveSnapshot(code: string, snapshot: unknown) {
    try {
        await redis.set(liveSnapshotKey(code), snapshot, { ex: LIVE_SNAPSHOT_TTL_SECONDS })
    } catch (error) {
        console.error(`Erro ao gravar o rascunho ao vivo da sala ${code} no Redis:`, error)
    }
}

export async function clearRoomLiveSnapshot(code: string) {
    try {
        await redis.del(liveSnapshotKey(code))
    } catch (error) {
        console.error(`Erro ao apagar o rascunho ao vivo da sala ${code} no Redis:`, error)
    }
}

// Chamado pelo endpoint POST /api/rooms/:code/live quando o dono da sala transmite uma edição
// ao vivo. Entrega local é imediata (sem esperar o Redis) para não adicionar latência ao
// arrastar de tokens; a publicação no Redis roda em paralelo para alcançar visitantes em
// outras instâncias.
export async function broadcastSnapshotLive(code: string, snapshot: unknown) {
    const message = { type: 'snapshot:live', snapshot }
    broadcastToLocalListeners(code, message)
    await publishToRoom(code, message)
}

// Chamado pelos endpoints PATCH/PUT de /api/v1/rooms/:id — quase sempre numa instância
// diferente da que segura as streams SSE da sala, então a entrega depende do Redis.
export async function broadcastRoomUpdate(code: string, room: unknown) {
    // A partir daqui o banco é a fonte da verdade novamente — descarta qualquer
    // rascunho ao vivo (não salvo) que existia antes deste save.
    await clearRoomLiveSnapshot(code)
    await broadcastToRoom(code, { type: 'room:update', room })
}

/**
 * A senha da sala foi definida, trocada ou removida. Mensagem interna (nunca vai ao navegador):
 * cada stream de jogador aberta renova o próprio token com a marca nova (ver events.get.ts), então
 * quem está na sala continua nela e só quem estava fora precisa da senha nova.
 */
export async function broadcastAccessChanged(code: string, accessTag: string) {
    await broadcastToRoom(code, { type: 'access:changed', accessTag })
}

/**
 * Sala excluída: apaga o que ela tinha no Redis (nomes, presença, removidos, pedidos, aprovados,
 * rascunho ao vivo, histórico de dados, streams...), em vez de deixar tudo lá até vencer. Os
 * tokens de participante (`room-participant:<token>`) não são indexados por sala e vencem
 * sozinhos — e já não servem para nada, porque a sala não existe mais. Falhas só são registradas.
 */
export async function purgeRoomState(code: string) {
    try {
        let cursor = '0'
        do {
            const [next, keys] = await redis.scan(cursor, { match: `room:${code}:*`, count: 200 }) as [string, string[]]
            if (keys.length) await redis.del(...keys)
            cursor = String(next)
        } while (cursor !== '0')
    } catch (error) {
        console.error(`Erro ao limpar o estado da sala ${code} no Redis:`, error)
    }
}

export async function broadcastRoomClosed(code: string) {
    await clearRoomLiveSnapshot(code)
    await clearDiceLog(code)
    await broadcastToRoom(code, { type: 'room:closed' })
}

// ---- Histórico de rolagens da sala ----
// Lista no Redis (mais recente primeiro), apagada quando o mestre fecha ou exclui a sala.
// Rolagens escondidas ficam no log com `hidden: true` e só o dono as recebe (ver events.get.ts).
const diceLogKey = (code: string) => `room:${code}:dice-log`
const DICE_LOG_MAX = 100

export async function appendDiceRoll(code: string, roll: unknown) {
    try {
        await redis.lpush(diceLogKey(code), JSON.stringify(roll))
        await redis.ltrim(diceLogKey(code), 0, DICE_LOG_MAX - 1)
        await redis.expire(diceLogKey(code), LIVE_SNAPSHOT_TTL_SECONDS)
    } catch (error) {
        console.error(`Erro ao gravar rolagem da sala ${code} no Redis:`, error)
    }
}

export async function getDiceLog(code: string): Promise<any[]> {
    try {
        const items = await redis.lrange(diceLogKey(code), 0, DICE_LOG_MAX - 1)
        // O cliente do Upstash já devolve objetos desserializados quando o JSON é válido.
        return items.map((item: unknown) => typeof item === 'string' ? JSON.parse(item) : item)
    } catch (error) {
        console.error(`Erro ao ler o histórico de rolagens da sala ${code} no Redis:`, error)
        return []
    }
}

export async function clearDiceLog(code: string) {
    try {
        await redis.del(diceLogKey(code))
    } catch (error) {
        console.error(`Erro ao apagar o histórico de rolagens da sala ${code} no Redis:`, error)
    }
}

// Limite de uma rolagem a cada DICE_COOLDOWN_MS por participante. `SET NX` com validade: a
// primeira requisição reserva o intervalo e as seguintes, em qualquer instância, o encontram
// ocupado. Devolve 0 se pode rolar, ou os milissegundos que faltam. Redis fora do ar não deve
// travar a sala, então nesse caso libera (a falha só é registrada).
export async function claimRollSlot(code: string, participantId: string): Promise<number> {
    try {
        const key = `room:${code}:dice-cooldown:${participantId}`
        const claimed = await redis.set(key, 1, { nx: true, px: DICE_COOLDOWN_MS })
        if (claimed) return 0
        const remaining = await redis.pttl(key)
        return remaining > 0 ? remaining : 0
    } catch (error) {
        console.error(`Erro ao limitar a rolagem na sala ${code} no Redis:`, error)
        return 0
    }
}

export async function broadcastDiceRoll(code: string, roll: { hidden?: boolean }) {
    await broadcastToRoom(code, { type: 'dice:roll', roll, gmOnly: !!roll.hidden })
}

// Mestre apontou um ponto do mapa (ferramenta Apontar): só transmitido, nada fica gravado.
export async function broadcastPointer(code: string, ping: { id: string, x: number, y: number, by: string, at: number }) {
    await broadcastToRoom(code, { type: 'pointer', ping })
}

// Lista de quem está na sala (ver roomParticipants.ts): só o mestre a recebe (`gmOnly`, filtrado
// em events.get.ts), para jogadores não verem quem mais está conectado.
export async function broadcastPresence(code: string, participants: unknown[]) {
    await broadcastToRoom(code, { type: 'presence', participants, gmOnly: true })
}

// Alguém informou o nome e espera a aprovação do mestre (só ele recebe).
export async function broadcastJoinRequest(code: string, request: { id: string, name: string }) {
    await broadcastToRoom(code, { type: 'join:request', request, gmOnly: true })
}

// Mestre removeu alguém: a stream desse participante (em qualquer instância) se encerra ao
// receber isto (ver events.get.ts); as demais ignoram.
export async function broadcastKicked(code: string, participantId: string) {
    await broadcastToRoom(code, { type: 'kicked', participantId })
}

// Atribuições de token (participante -> token) mudaram: o mestre recebe o mapa inteiro; cada
// jogador, só a própria entrada (filtrado em events.get.ts, que também reenvia a ele a sala com
// os atributos do token que acabou de ganhar ou perder).
export async function broadcastAssignments(code: string, assignments: Record<string, number>) {
    await broadcastToRoom(code, { type: 'assignments', assignments })
}

// Um jogador mexeu no token dele (posição e/ou valores de atributos, já validados em
// token.post.ts). Só o mestre recebe (`gmOnly`): o navegador dele aplica a alteração ao estado da
// sala e a transmite a todos pelo `snapshot:live` de sempre, já com o filtro de cada visão.
export async function broadcastPlayerTokenPatch(code: string, patch: {
    participantId: string
    tokenId: number
    x?: number
    y?: number
    attributes?: { index: number, currentValue?: string, maxValue?: string }[]
}) {
    await broadcastToRoom(code, { type: 'token:patch', ...patch, gmOnly: true })
}

// Mestre fechou a sala (isOpen=false): a stream de cada jogador (em qualquer instância) avisa e
// se encerra ao receber isto (ver events.get.ts); a do mestre ignora. Quem saiu não volta até a
// sala ser reaberta (ver `resolveRoomParticipant` e o /join).
export async function broadcastRoomShut(code: string) {
    await broadcastToRoom(code, { type: 'room:shut' })
}

// Mestre fechou a sala (isOpen=false): zera o histórico para todos os conectados.
export async function resetDiceLog(code: string) {
    await clearDiceLog(code)
    await broadcastToRoom(code, { type: 'dice:clear' })
}

async function broadcastToRoom(code: string, message: unknown) {
    broadcastToLocalListeners(code, message)
    await publishToRoom(code, message)
}

function broadcastToLocalListeners(code: string, message: unknown) {
    const listeners = listenersByRoomCode.get(code)
    if (!listeners || listeners.size === 0) return
    for (const listener of listeners) listener(message)
}

async function publishToRoom(code: string, message: unknown) {
    try {
        await redis.publish(channelName(code), JSON.stringify(message))
    } catch (error) {
        console.error(`Erro ao publicar evento da sala ${code} no Redis:`, error)
    }
}

// Mantém, por instância, no máximo uma inscrição por sala ativa: assinada quando o primeiro
// listener local conecta, cancelada quando o último se desconecta. Mensagens recebidas do
// Redis são replicadas só para os listeners locais (nunca republicadas), o que evita um loop
// de publicação.
function ensureSubscribed(code: string) {
    if (subscriptionsByRoomCode.has(code)) return

    const subscription = redis.subscribe([channelName(code)])
    subscription.on('message', ({ message }: { message: unknown }) => {
        try {
            const parsed = typeof message === 'string' ? JSON.parse(message) : message
            broadcastToLocalListeners(code, parsed)
        } catch (error) {
            console.error(`Erro ao processar evento recebido do Redis para a sala ${code}:`, error)
        }
    })
    subscription.on('error', (error: unknown) => {
        console.error(`Erro na inscrição Redis da sala ${code}:`, error)
    })

    subscriptionsByRoomCode.set(code, subscription)
}

function unsubscribeFromRoom(code: string) {
    const subscription = subscriptionsByRoomCode.get(code)
    if (!subscription) return
    subscription.unsubscribe()
    subscriptionsByRoomCode.delete(code)
}
