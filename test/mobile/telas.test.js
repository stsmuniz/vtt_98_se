// Provas em tela da feature mobile (Onda 0). Cada título leva @spec:AC-xxx.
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

test('AC-035: nenhuma página pública estoura a largura de 360 px @spec:AC-035', async () => {
  const { page, context } = await newPage(browser, 'phone')
  try {
    for (const path of ['/', '/about', '/privacidade', '/login', '/register', '/turnoff', '/esqueci-senha']) {
      await page.goto(path, { waitUntil: 'networkidle' })
      const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
      assert.ok(sw <= cw, `${path}: scrollWidth ${sw} > clientWidth ${cw}`)
    }
  } finally {
    await context.close()
  }
})

for (const profile of ['phone', 'phoneLandscape']) {
  test(`AC-036: o aviso de medição é uma faixa compacta que não cobre o conteúdo (${profile}) @spec:AC-036`, async () => {
    const { page, context } = await newPage(browser, profile)
    try {
      await page.goto(`/rooms/${room.code}`, { waitUntil: 'networkidle' })
      const notice = page.locator('.measurement-notice')
      await notice.waitFor({ state: 'visible' })
      const box = await notice.boundingBox()
      const vp = page.viewportSize()
      assert.ok(box.height <= vp.height * 0.3, `faixa alta demais: ${box.height}px de ${vp.height}px`)
      assert.ok(box.width >= vp.width - 1, 'a faixa deve ocupar a largura da tela')
      for (const label of ['OK', 'Não permitir medição']) {
        const b = await notice.getByRole('button', { name: label }).boundingBox()
        assert.ok(b.height >= 40, `botão "${label}" com ${b.height}px (mínimo 40)`)
      }
      // O botão Entrar do diálogo de nome continua tocável com o aviso aberto.
      const enter = page.getByRole('button', { name: 'Entrar' }).first()
      await enter.waitFor({ state: 'visible' })
      const eb = await enter.boundingBox()
      const onTop = await page.evaluate(({ x, y }) => {
        const el = document.elementFromPoint(x, y)
        return !!el && (el.tagName === 'BUTTON' && el.textContent.trim() === 'Entrar')
      }, { x: eb.x + eb.width / 2, y: eb.y + eb.height / 2 })
      assert.ok(onTop, 'o aviso cobre o botão Entrar do diálogo de nome')
    } finally {
      await context.close()
    }
  })
}

test('AC-001: o corpo da página recebe e perde as marcas de toque/celular @spec:AC-001', async () => {
  const classesOf = page => page.evaluate(() => [...document.body.classList].filter(c => c === 'is-touch' || c === 'is-mobile').sort())
  const phone = await newPage(browser, 'phone')
  try {
    await login(phone.page, room)
    assert.deepEqual(await classesOf(phone.page), ['is-mobile', 'is-touch'], 'celular em pé')
    await phone.page.setViewportSize({ width: 640, height: 360 })
    await phone.page.waitForTimeout(300)
    assert.deepEqual(await classesOf(phone.page), ['is-mobile', 'is-touch'], 'celular em paisagem')
    await phone.page.setViewportSize({ width: 1024, height: 768 })
    await phone.page.waitForTimeout(300)
    assert.deepEqual(await classesOf(phone.page), ['is-touch'], 'tela grande com toque: perde is-mobile')
  } finally {
    await phone.context.close()
  }
  const desk = await newPage(browser, 'desktop')
  try {
    await login(desk.page, room)
    assert.deepEqual(await classesOf(desk.page), [], 'desktop com mouse não tem marcas')
  } finally {
    await desk.context.close()
  }
})

test('AC-002: a área de trabalho ocupa a tela sem cortes e sem rolagem da página @spec:AC-002', async () => {
  const { page, context } = await newPage(browser, 'iphone')
  try {
    await login(page, room)
    const info = await page.evaluate(() => {
      const meta = document.querySelector('meta[name=viewport]')?.getAttribute('content') || ''
      const theme = document.querySelector('meta[name=theme-color]')?.getAttribute('content')
      const bar = document.querySelector('.taskbar').getBoundingClientRect()
      const area = document.querySelector('.desktop-area').getBoundingClientRect()
      return {
        meta, theme,
        overscroll: getComputedStyle(document.body).overscrollBehaviorY,
        touchAction: getComputedStyle(document.body).touchAction,
        scrollH: document.documentElement.scrollHeight, innerH: innerHeight,
        barBottom: Math.round(bar.bottom), areaBottom: Math.round(area.bottom), barTop: Math.round(bar.top),
        safeBottomVar: getComputedStyle(document.documentElement).getPropertyValue('--taskbar-total').trim(),
      }
    })
    assert.match(info.meta, /viewport-fit=cover/)
    assert.match(info.meta, /interactive-widget=resizes-content/)
    assert.doesNotMatch(info.meta, /user-scalable=no/, 'Q-003: o zoom de página não é bloqueado')
    assert.ok(info.theme, 'falta theme-color')
    assert.equal(info.overscroll, 'none')
    assert.equal(info.touchAction, 'manipulation')
    assert.ok(info.scrollH <= info.innerH, `a página rola: ${info.scrollH} > ${info.innerH}`)
    assert.equal(info.barBottom, info.innerH, 'a barra de tarefas encosta no fim da tela')
    assert.equal(info.areaBottom, info.barTop, 'a área de trabalho termina onde a barra começa')
    assert.match(info.safeBottomVar, /safe-area-inset-bottom|28px/, 'a altura da barra considera a área segura inferior')
  } finally {
    await context.close()
  }
})

async function throttle4G(context, page) {
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 170, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (9 * 1024 * 1024) / 8 })
}

test('AC-021: entrar pelo link, nome lembrado e mapa em até 15 s no 4G @spec:AC-021', async () => {
  const { page, context } = await newPage(browser, 'phone', { init: () => { localStorage.setItem('vtt98_medicao', 'off'); localStorage.setItem('vtt98_nome', 'Ana do Teste') } })
  try {
    // O servidor de desenvolvimento serve megabytes sem minificar: o orçamento de 15 s em 4G só vale
    // contra um build de produção (MOBILE_4G=1 com BASE_URL apontando para ele; ver tests/README em T-028).
    if (process.env.MOBILE_4G === '1') await throttle4G(context, page)
    const t0 = Date.now()
    await page.goto(`/rooms/${room.code}`)
    const field = page.locator('input[data-test=room-name], [data-test=room-name] input').first()
    await field.waitFor({ state: 'visible', timeout: 60_000 })
    assert.equal(await field.inputValue(), 'Ana do Teste', 'o último nome vem preenchido')
    const enters = page.getByRole('button', { name: 'Entrar' })
    assert.equal(await enters.count(), 1, 'um único botão Entrar')
    await enters.click()
    await page.locator('.konvajs-content canvas').first().waitFor({ state: 'visible', timeout: 60_000 })
    const elapsed = Date.now() - t0
    if (process.env.MOBILE_4G === '1') assert.ok(elapsed < 15_000, `mapa visível só após ${elapsed} ms`)
    assert.equal(await page.evaluate(() => localStorage.getItem('vtt98_nome')), 'Ana do Teste')
  } finally {
    await context.close()
  }
  const waiting = (await import('node:fs')).readFileSync('app/components/editor/RoomWaitingDialog.vue', 'utf8')
  assert.ok(waiting.includes('Aguardando o mestre aprovar. Você pode fechar e voltar com o mesmo link.'), 'texto de espera revisado')
})

test('AC-022: o diálogo de nome funciona com o teclado aberto @spec:AC-022', async () => {
  const { page, context } = await newPage(browser, 'phone', { init: () => { localStorage.setItem('vtt98_medicao', 'off'); localStorage.removeItem('vtt98_nome') } })
  try {
    await page.goto(`/rooms/${room.code}`, { waitUntil: 'networkidle' })
    const field = page.locator('input[data-test=room-name], [data-test=room-name] input').first()
    await field.waitFor({ state: 'visible' })
    assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'BODY', 'o campo não pode abrir o teclado sozinho em tela de toque')
    assert.equal(await page.locator('.room-name .ui-window--dialog > .title-bar').isVisible(), false, 'sem segunda moldura de janela')
    // Teclado virtual aberto: a área visível encolhe (interactive-widget=resizes-content).
    await page.setViewportSize({ width: 360, height: 300 })
    await page.waitForTimeout(300)
    await field.fill('Bia')
    const vp = page.viewportSize()
    for (const [what, loc] of [['campo', field], ['botão Entrar', page.getByRole('button', { name: 'Entrar' })]]) {
      const b = await loc.boundingBox()
      assert.ok(b && b.y >= 0 && b.y + b.height <= vp.height, `${what} fora da área visível com o teclado aberto (${JSON.stringify(b)})`)
    }
  } finally {
    await context.close()
  }
})

/** Quadros de janela que não cabem na área de trabalho (acima da barra de tarefas). */
function framesOutside(page) {
  return page.evaluate(() => {
    const area = document.querySelector('.desktop-area').getBoundingClientRect()
    return [...document.querySelectorAll('.wm-frame')].filter(f => f.offsetParent !== null).map((f) => {
      const r = f.getBoundingClientRect()
      return { t: f.querySelector('.title-bar-text')?.textContent?.trim(), l: Math.round(r.left), tp: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), aw: Math.round(area.width), ah: Math.round(area.height) }
    }).filter(f => f.l < 0 || f.tp < 0 || f.r > f.aw + 1 || f.b > f.ah + 1)
  })
}

async function openUser(page) {
  await page.getByRole('button', { name: /Iniciar/ }).click()
  await page.getByText('Usuário', { exact: true }).first().click()
  await page.locator('.wm-frame', { hasText: 'Conta' }).first().waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {})
}

async function openRoomWizard(page) {
  await page.locator('button', { hasText: /^Salas$/ }).first().dblclick()
  await page.getByRole('button', { name: 'Novo' }).first().click()
  await page.locator('.wm-frame').nth(1).waitFor({ state: 'visible', timeout: 15_000 })
}

for (const profile of ['phone', 'phoneLandscape']) {
  test(`AC-005: toda janela abre inteira na tela pequena (${profile}) @spec:AC-005`, async () => {
    const { page, context } = await newPage(browser, profile)
    try {
      await login(page, room)
      await openRoomWizard(page)
      assert.deepEqual(await framesOutside(page), [], 'assistente de sala fora da área')
      // O rodapé do assistente (botões) é tocável: o ponto central do último botão pertence a ele.
      const reachable = await page.evaluate(() => {
        const frame = [...document.querySelectorAll('.wm-frame')].find(f => f.querySelector('.title-bar-text')?.textContent?.includes('Assistente')) || [...document.querySelectorAll('.wm-frame')].pop()
        const buttons = [...frame.querySelectorAll('.ui-wizard-buttons button')].filter(b => b.offsetParent)
        return buttons.map((b) => {
          const r = b.getBoundingClientRect()
          const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          return { label: b.textContent.trim(), ok: el === b || b.contains(el) }
        })
      })
      assert.ok(reachable.length > 0, 'o assistente deveria ter botões no rodapé')
      for (const b of reachable) assert.ok(b.ok, `botão "${b.label}" coberto ou fora da tela`)
      await openUser(page)
      assert.deepEqual(await framesOutside(page), [], 'janela de conta fora da área')
    } finally {
      await context.close()
    }
  })
}

test('AC-006: girar o aparelho reajusta as janelas e mantém a maximizada @spec:AC-006', async () => {
  const { page, context } = await newPage(browser, 'phone')
  try {
    await login(page, room)
    await page.locator('button', { hasText: /^Salas$/ }).first().dblclick()
    await page.locator('.wm-frame.maximized').first().waitFor({ state: 'visible' })
    await openUser(page)
    for (const [w, h] of [[640, 360], [360, 640], [640, 360]]) {
      await page.setViewportSize({ width: w, height: h })
      await page.waitForTimeout(400)
      assert.deepEqual(await framesOutside(page), [], `janela fora da área em ${w}×${h}`)
    }
    assert.ok(await page.locator('.wm-frame.maximized').count() >= 1, 'a janela maximizada continua maximizada')
  } finally {
    await context.close()
  }
})
