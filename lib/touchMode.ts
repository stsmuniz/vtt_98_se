/**
 * Convenção única de "toque" e "celular" (mobile/T-002, AC-001). Sem imports: o `node --test` lê
 * este arquivo direto.
 *
 * - `is-touch`: o aparelho aponta com o dedo (`(pointer: coarse)`), mesmo numa tela grande (tablet).
 * - `is-mobile`: a área de trabalho é estreita (< `MOBILE_BREAKPOINT`) ou baixa (paisagem de celular).
 *
 * As classes vão na `body.desktop-mode`; o CSS usa `body.is-touch`/`body.is-mobile` em vez de
 * `@media` soltas.
 */
export const MOBILE_BREAKPOINT = 768
/** Abaixo disso a área é baixa demais para janelas soltas (celular em paisagem). */
export const MOBILE_MIN_HEIGHT = 500

export interface TouchModeInput {
  coarse: boolean
  areaWidth: number
  areaHeight: number
}

export function touchModeClasses({ coarse, areaWidth, areaHeight }: TouchModeInput): string[] {
  const classes: string[] = []
  if (coarse) classes.push('is-touch')
  if (areaWidth < MOBILE_BREAKPOINT || (coarse && areaHeight < MOBILE_MIN_HEIGHT)) classes.push('is-mobile')
  return classes
}

export const TOUCH_MODE_CLASSES = ['is-touch', 'is-mobile']
