/**
 * Conta da pinça (mobile/T-014, AC-013/014). Sem imports: o `node --test` lê direto.
 *
 * `start` guarda a câmera e os dois dedos no instante em que a pinça começou; `now` traz os dedos
 * agora. O ponto do mapa que estava sob o meio dos dedos continua sob o meio dos dedos: pinçar
 * aproxima em torno dele e arrastar com dois dedos move o mapa.
 */
export interface Point { x: number; y: number }
export interface PinchStart { dist: number; mid: Point; scale: number; ox: number; oy: number }
export interface PinchView { scale: number; ox: number; oy: number }

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/** `scale` em fração (1 = 100%), limitada a `min`..`max`, arredondada a 1% como o zoom da barra de status. */
export function pinchView(start: PinchStart, now: { dist: number; mid: Point }, min: number, max: number): PinchView {
  const ratio = start.dist > 0 ? now.dist / start.dist : 1
  const raw = start.scale * ratio
  const scale = Math.round(Math.max(min, Math.min(max, raw)) * 100) / 100
  // Ponto do mapa sob o meio dos dedos no início.
  const wx = (start.mid.x - start.ox) / start.scale
  const wy = (start.mid.y - start.oy) / start.scale
  return { scale, ox: now.mid.x - wx * scale, oy: now.mid.y - wy * scale }
}
