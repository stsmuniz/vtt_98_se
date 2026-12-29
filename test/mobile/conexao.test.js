// Resiliência da conexão em tempo real da sala no celular (Onda 0: T-021).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { ensureServer, launchBrowser, login, newPage } from '../helpers/browser.mjs'
import { seedRoom } from '../helpers/seed.mjs'

let stopServer, browser, room
before(async () => {
  stopServer = await ensureServer()
  browser = await launchBrowser()
  room = await seedRoom()
})
after(async () => {
  await browser?.close()
  await stopServer?.()
})

const countSse = `(() => {
  const Orig = window.EventSource
  window.__sseCount = 0
  window.__sseDrop = false
  window.EventSource = class extends Orig {
    constructor(...a) { super(...a); window.__sseCount++ }
    addEventListener(type, fn, o) {
      if (type === 'message') return super.addEventListener(type, e => { if (!window.__sseDrop) fn(e) }, o)
      return super.addEventListener(type, fn, o)
    }
  }
})()`

async function openRoom(extraInit) {
  const { page, context } = await newPage(browser, 'phone')
  await context.addInitScript(countSse)
  await login(page, room)
  await page.goto(`/rooms/${room.code}`, { waitUntil: 'networkidle' })
  await page.locator('.konvajs-content canvas').first().waitFor({ state: 'visible', timeout: 30_000 })
  return { page, context }
}

test('AC-025: voltar do segundo plano ou da rede atualiza a sala e mostra "Reconectando…" @spec:AC-025', async () => {
  const { page, context } = await openRoom()
  try {
    const flag = page.locator('[data-test=room-reconnecting]')
    assert.equal(await flag.count(), 0, 'sem aviso com a conexão boa')
    await context.setOffline(true)
    await flag.waitFor({ state: 'visible', timeout: 5000 })
    assert.match(await flag.innerText(), /Reconectando/)
    await context.setOffline(false)
    // Rede de volta: o aviso some em até 5 s porque a conexão voltou a entregar mensagens
    // (a reconexão nativa do EventSource ou a nossa, o que vier primeiro).
    await flag.waitFor({ state: 'hidden', timeout: 5000 })
    // Aba escondida por mais de 1 minuto: ao voltar, refaz a conexão na hora.
    const before2 = await page.evaluate(() => window.__sseCount)
    await page.evaluate(() => {
      const realNow = Date.now
      Date.now = () => realNow() + 70_000
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForFunction(n => window.__sseCount > n, before2, { timeout: 5000 })
  } finally {
    await context.close()
  }
})

test('AC-026: uma conexão parada por 45 s é refeita sozinha @spec:AC-026', async () => {
  const { page, context } = await openRoom()
  try {
    const before = await page.evaluate(() => window.__sseCount)
    await page.evaluate(() => { window.__sseDrop = true })
    // Simula 50 s de silêncio avançando o relógio da página (o vigia confere a cada 5 s).
    await page.evaluate(() => { const realNow = Date.now; Date.now = () => realNow() + 50_000 })
    await page.waitForFunction(n => window.__sseCount > n, before, { timeout: 15_000 })
    await page.evaluate(() => { window.__sseDrop = false })
    assert.ok(await page.evaluate(() => window.__sseCount) > before)
  } finally {
    await context.close()
  }
})
