import {
    MAX_EVENTS_PER_BATCH,
    type ClientEventType,
    type EventProps,
} from '~~/lib/analyticsEvents'
import { measurementAllowed } from './measurement'

// Medição de uso do lado do navegador (catálogo em lib/analyticsEvents.ts). Os eventos ficam
// numa fila em memória e vão em lote para `/api/e` a cada 2 s ou quando a aba é escondida.
// O servidor descobre o usuário pela sessão: daqui nunca sai `userId`, nome ou e-mail.
// Bloqueadores de anúncio podem barrar estes envios; os eventos importantes do funil são
// gravados pelo servidor (`trackServer`).
// Se o visitante recusou a medição (app/utils/measurement.ts), nada é gravado nem enviado.

const ANON_KEY = 'vtt98_anon'
const FLUSH_DELAY_MS = 2000
/** Teto da fila: se o envio falhar sempre, os mais antigos são descartados. */
const MAX_QUEUE = 100

interface QueuedEvent {
    type: ClientEventType
    room?: string
    props?: EventProps
}

const queue: QueuedEvent[] = []
let timer: ReturnType<typeof setTimeout> | null = null
let listening = false
let memoryAnonId: string | null = null

/** Identificador aleatório deste navegador (localStorage `vtt98_anon`). */
export function getAnonId(): string {
    if (memoryAnonId) return memoryAnonId
    try {
        const stored = localStorage.getItem(ANON_KEY)
        if (stored) return (memoryAnonId = stored)
        const created = crypto.randomUUID()
        localStorage.setItem(ANON_KEY, created)
        return (memoryAnonId = created)
    } catch {
        // localStorage bloqueado (modo privado restrito, cookies desligados): vale só nesta aba.
        return (memoryAnonId ??= crypto.randomUUID())
    }
}

function send(events: QueuedEvent[]) {
    if (!measurementAllowed()) return
    const body = JSON.stringify({ anon: getAnonId(), events })
    try {
        const blob = new Blob([body], { type: 'application/json' })
        if (navigator.sendBeacon?.('/api/e', blob)) return
    } catch {
        // cai para o fetch abaixo
    }
    fetch('/api/e', {
        method: 'POST',
        body,
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        credentials: 'same-origin',
    }).catch(() => {})
}

/** Envia o que estiver na fila, em lotes de até MAX_EVENTS_PER_BATCH. */
export function flushTrack() {
    if (timer) {
        clearTimeout(timer)
        timer = null
    }
    while (queue.length) send(queue.splice(0, MAX_EVENTS_PER_BATCH))
}

function listenOnce() {
    if (listening) return
    listening = true
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushTrack()
    })
    window.addEventListener('pagehide', flushTrack)
}

/**
 * Registra um evento de uso. `room` é o código da sala (o servidor resolve o id). Nunca passe
 * em `props` nome de jogador, nome de sala ou texto digitado: só categorias e números.
 */
export function track(type: ClientEventType, props?: EventProps, options: { room?: string } = {}) {
    if (!import.meta.client) return
    try {
        if (!measurementAllowed()) return
        listenOnce()
        queue.push({ type, ...(options.room ? { room: options.room } : {}), ...(props ? { props } : {}) })
        if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE)
        if (queue.length >= MAX_EVENTS_PER_BATCH) flushTrack()
        else timer ??= setTimeout(flushTrack, FLUSH_DELAY_MS)
    } catch {
        // a medição nunca atrapalha a interface
    }
}
