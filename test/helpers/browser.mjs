// Infra de teste em tela móvel (mobile/T-001). Usa a biblioteca Playwright dentro do `node --test`,
// então o mesmo comando (`node --test`) prova critérios de lógica e de tela.
//
// - Servidor: usa BASE_URL (padrão http://localhost:3000) se já estiver no ar; senão sobe `npm run dev`
//   e derruba ao final (só o processo que ele mesmo subiu).
// - Navegador: o Chrome instalado (channel 'chrome'); sem ele, o Chromium do Playwright
//   (`npx playwright install chromium`).
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

export const BASE_URL = process.env.BASE_URL || 'http://localhost:3000'

/** Perfis de tela de referência (Q-007): celular em pé, em paisagem e tablet. */
export const PROFILES = {
  phone: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  phoneLandscape: { viewport: { width: 640, height: 360 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 768, height: 1024 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
}

async function reachable(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) })
    return res.status < 500
  } catch {
    return false
  }
}

let devServer = null
let started = false

/** Garante o servidor no ar. Devolve a função de limpeza. */
export async function ensureServer() {
  if (await reachable(BASE_URL)) return async () => {}
  if (started) throw new Error('servidor já foi iniciado por este processo e não responde')
  started = true
  devServer = spawn('npm run dev', { shell: true, stdio: 'ignore', env: { ...process.env, PORT: new URL(BASE_URL).port || '3000' } })
  const deadline = Date.now() + 180_000
  while (Date.now() < deadline) {
    if (await reachable(BASE_URL)) break
    await new Promise(r => setTimeout(r, 1500))
  }
  if (!(await reachable(BASE_URL))) {
    devServer.kill()
    throw new Error(`o servidor de desenvolvimento não respondeu em ${BASE_URL}`)
  }
  return async () => {
    if (!devServer) return
    // No Windows o shell esconde o processo filho; derruba a árvore.
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(devServer.pid), '/T', '/F'], { stdio: 'ignore' })
    else devServer.kill()
    devServer = null
  }
}

export async function launchBrowser() {
  try {
    return await chromium.launch({ channel: 'chrome' })
  } catch {
    return await chromium.launch()
  }
}

/** Abre uma página com o perfil de tela; `init` roda antes de qualquer script da página. */
export async function newPage(browser, profile = 'phone', { storage, init } = {}) {
  const context = await browser.newContext({ ...PROFILES[profile], baseURL: BASE_URL, storageState: storage })
  if (init) await context.addInitScript(init)
  const page = await context.newPage()
  return { page, context }
}

/** Entra com a conta de teste e dispensa o aviso de medição. Devolve quando a área de trabalho abriu. */
export async function login(page, { email, password }) {
  await page.addInitScript(() => { try { localStorage.setItem('vtt98_medicao', 'off') } catch { /* sem storage */ } })
  await page.goto('/login', { waitUntil: 'networkidle' })
  await page.locator('#email').fill(email)
  await page.locator('#password').fill(password)
  await page.locator('#submit-login-form').click()
  await page.waitForURL('**/dashboard**', { timeout: 30_000 })
  await page.locator('body.desktop-mode').waitFor({ state: 'attached', timeout: 30_000 })
}
