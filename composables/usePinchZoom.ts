/**
 * Pinça e pan de dois dedos sobre um elemento (mobile/T-014). Usa Pointer Events em fase de
 * captura, sem interferir nos eventos do Konva. O elemento precisa de `touch-action: none`.
 * Reutilizado pelo visualizador de imagem (T-018).
 */
import { distance, midpoint, pinchView, type PinchStart, type PinchView, type Point } from '~~/lib/pinch'

export interface PinchOptions {
  /** Câmera atual, em px do elemento (`scale` em fração). */
  view: () => { scale: number; ox: number; oy: number }
  min: () => number
  max: () => number
  /** Pode começar uma pinça agora? (ex.: não com um token sendo arrastado). */
  canStart?: () => boolean
  /** Chamado ao começar, para cancelar traço/pan em andamento. */
  onStart?: () => void
  onChange: (next: PinchView) => void
  onEnd?: () => void
}

export function usePinchZoom(el: Ref<HTMLElement | null>, options: PinchOptions) {
  const pointers = new Map<number, Point>()
  let start: PinchStart | null = null
  const active = ref(false)

  function rel(e: PointerEvent): Point {
    const r = el.value!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function pair(): [Point, Point] | null {
    const list = [...pointers.values()]
    return list.length >= 2 ? [list[0]!, list[1]!] : null
  }

  function begin() {
    const p = pair()
    if (!p || !el.value) return
    if (options.canStart && !options.canStart()) return
    const v = options.view()
    start = { dist: distance(p[0], p[1]), mid: midpoint(p[0], p[1]), scale: v.scale, ox: v.ox, oy: v.oy }
    active.value = true
    options.onStart?.()
  }

  function end() {
    if (!active.value) return
    active.value = false
    start = null
    options.onEnd?.()
  }

  function down(e: PointerEvent) {
    if (e.pointerType !== 'touch' || !el.value) return
    pointers.set(e.pointerId, rel(e))
    if (pointers.size === 2 && !active.value) begin()
  }

  function move(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, rel(e))
    if (!active.value || !start) return
    const p = pair()
    if (!p) return
    options.onChange(pinchView(start, { dist: distance(p[0], p[1]), mid: midpoint(p[0], p[1]) }, options.min(), options.max()))
  }

  function up(e: PointerEvent) {
    if (!pointers.delete(e.pointerId)) return
    // Com a pinça ativa, soltar um dedo a encerra; o dedo que ficou não vira pan por engano.
    if (active.value && pointers.size < 2) end()
  }

  onMounted(() => {
    const target = el.value
    if (!target) return
    target.addEventListener('pointerdown', down, true)
    target.addEventListener('pointermove', move, true)
    target.addEventListener('pointerup', up, true)
    target.addEventListener('pointercancel', up, true)
  })
  onBeforeUnmount(() => {
    const target = el.value
    target?.removeEventListener('pointerdown', down, true)
    target?.removeEventListener('pointermove', move, true)
    target?.removeEventListener('pointerup', up, true)
    target?.removeEventListener('pointercancel', up, true)
    pointers.clear()
  })

  return { active }
}
