import { FIRST_TOUCH_COOKIE } from '~~/lib/firstTouch'

// Escolha do visitante sobre a medição de uso (FT2/T7.1). A medição se apoia no legítimo interesse
// (Política, seção 13): ela começa ligada, o aviso informa na primeira visita e "Não permitir
// medição" desliga tudo o que este navegador grava ou envia para medir: o identificador
// `vtt98_anon`, o cookie de primeiro toque `vtt98_ft` e os eventos de `track()`.
// O sinal Global Privacy Control do navegador vale como recusa.

export const MEASUREMENT_KEY = 'vtt98_medicao'
const ANON_KEY = 'vtt98_anon'

/** `on`: o visitante viu o aviso e deixou a medição ligada; `off`: recusou. */
export type MeasurementChoice = 'on' | 'off'

/** Escolha gravada neste navegador, ou `null` se o aviso ainda não foi respondido. */
export function getMeasurementChoice(): MeasurementChoice | null {
    if (!import.meta.client) return null
    try {
        const value = localStorage.getItem(MEASUREMENT_KEY)
        return value === 'on' || value === 'off' ? value : null
    } catch {
        return null
    }
}

/** O navegador pede para não ser rastreado (Global Privacy Control). */
export function globalPrivacyControl(): boolean {
    if (!import.meta.client) return false
    return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true
}

/** A medição pode gravar e enviar dados neste navegador? */
export function measurementAllowed(): boolean {
    if (!import.meta.client) return false
    return getMeasurementChoice() !== 'off' && !globalPrivacyControl()
}

/** Apaga o identificador do navegador e o cookie de primeiro toque. */
export function clearMeasurementData() {
    try {
        localStorage.removeItem(ANON_KEY)
    } catch {
        // localStorage bloqueado: não há o que apagar
    }
    document.cookie = `${FIRST_TOUCH_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`
}

/** Grava a escolha; recusar apaga na hora o que a medição já tinha guardado. */
export function setMeasurementChoice(choice: MeasurementChoice) {
    try {
        localStorage.setItem(MEASUREMENT_KEY, choice)
    } catch {
        // sem localStorage a escolha vale só nesta página
    }
    if (choice === 'off') clearMeasurementData()
    measurementChoice().value = choice
}

/** Estado reativo da escolha, para o aviso e o controle da Política se atualizarem juntos. */
export function measurementChoice() {
    return useState<MeasurementChoice | null>('measurement-choice', () => getMeasurementChoice())
}
