/**
 * Pressão longa com o dedo = botão direito (mobile/T-009/T-015, AC-018). O iOS não dispara
 * `contextmenu` ao segurar, então o menu do token não pode depender dele. Usa Pointer Events em
 * fase de captura, sem interferir nos eventos do Konva.
 *
 * `pick` decide, no toque inicial, se há algo "pressionável" sob o dedo (devolve o alvo ou `null`).
 * Mexer além de `tolerance` px, levantar o dedo, um segundo dedo ou o cancelamento do sistema
 * desarmam a pressão.
 */
export interface LongPressOptions<T> {
  delayMs?: number
  tolerance?: number
  pick: (e: PointerEvent) => T | null
  onFire: (target: T, e: PointerEvent) => void
}

export function useLongPress<T>(el: Ref<HTMLElement | null>, options: LongPressOptions<T>) {
  const delay = options.delayMs ?? 500
  const tolerance = options.tolerance ?? 10
  let timer: ReturnType<typeof setTimeout> | null = null
  let origin: { id: number; x: number; y: number } | null = null

  function disarm() {
    if (timer) clearTimeout(timer)
    timer = null
    origin = null
  }

  function down(e: PointerEvent) {
    if (e.pointerType !== 'touch') return
    if (origin) { disarm(); return } // segundo dedo: é pinça, não pressão
    const target = options.pick(e)
    if (target === null || target === undefined) return
    origin = { id: e.pointerId, x: e.clientX, y: e.clientY }
    timer = setTimeout(() => {
      timer = null
      origin = null
      navigator.vibrate?.(15)
      options.onFire(target, e)
    }, delay)
  }
  function move(e: PointerEvent) {
    if (origin && e.pointerId === origin.id && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > tolerance) disarm()
  }
  function end(e: PointerEvent) {
    if (origin && e.pointerId === origin.id) disarm()
  }

  onMounted(() => {
    const t = el.value
    if (!t) return
    t.addEventListener('pointerdown', down, true)
    t.addEventListener('pointermove', move, true)
    t.addEventListener('pointerup', end, true)
    t.addEventListener('pointercancel', end, true)
  })
  onBeforeUnmount(() => {
    const t = el.value
    t?.removeEventListener('pointerdown', down, true)
    t?.removeEventListener('pointermove', move, true)
    t?.removeEventListener('pointerup', end, true)
    t?.removeEventListener('pointercancel', end, true)
    disarm()
  })
}
