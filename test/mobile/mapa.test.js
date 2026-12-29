// Gestos do mapa no celular (Onda 0: T-013, T-014). Toques reais pelo CDP (Input.dispatchTouchEvent),
// que o Chrome converte em eventos de toque e de ponteiro como num aparelho.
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

/** Abre a sala como mestre e espera o mapa; devolve utilitários de toque. */
async function openRoom(profile = 'phone') {
  const { page, context } = await newPage(browser, profile)
  await login(page, room)
  await page.goto(`/rooms/${room.code}`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.Konva?.stages?.[0]?.findOne?.('#scene') || window.Konva?.stages?.[0]?.find?.('Image').length)
  await page.waitForTimeout(800)
  const cdp = await context.newCDPSession(page)
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i + 1 })) })
  const sleep = ms => page.waitForTimeout(ms)
  const state = () => page.evaluate(() => {
    const st = window.Konva.stages[0]
    return { x: st.x(), y: st.y(), scale: st.scaleX(), lines: st.find('Line').length, vv: window.visualViewport.scale, zoomInput: document.querySelector('input[inputmode=numeric]')?.value }
  })
  /** Centro (em px de tela) de um token pelo nome. */
  const tokenCenter = name => page.evaluate((n) => {
    const st = window.Konva.stages[0]
    const g = st.find('Group').find(x => x.name && x.draggable && x.draggable() && x.find('Text').some(t => t.text() === n))
    const b = g.getClientRect(); const c = st.container().getBoundingClientRect()
    return { x: c.left + b.x + b.width / 2, y: c.top + b.y + b.height / 2 }
  }, name)
  const stageBox = () => page.evaluate(() => { const c = window.Konva.stages[0].container().getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height } })
  return { page, context, touch, sleep, state, tokenCenter, stageBox }
}

test('AC-013: pinça aproxima e afasta o mapa em torno do ponto entre os dedos @spec:AC-013', async () => {
  const g = await openRoom()
  try {
    const box = await g.stageBox()
    const before = await g.state()
    // Meio dos dedos sobre o centro do mapa (1280×720), para o enquadramento não interferir na conta.
    const cx = box.x + before.x + 640 * before.scale, cy = box.y + before.y + 360 * before.scale
    // O ponto do mapa sob o meio dos dedos no começo.
    const world = { x: (cx - box.x - before.x) / before.scale, y: (cy - box.y - before.y) / before.scale }
    await g.touch('touchStart', [{ x: cx - 30, y: cy }, { x: cx + 30, y: cy }])
    for (let i = 1; i <= 10; i++) { await g.touch('touchMove', [{ x: cx - 30 - i * 6, y: cy }, { x: cx + 30 + i * 6, y: cy }]); await g.sleep(16) }
    await g.touch('touchEnd', [])
    await g.sleep(200)
    const after = await g.state()
    assert.ok(after.scale > before.scale * 1.5, `a pinça de abertura não aproximou: ${before.scale} → ${after.scale}`)
    assert.equal(after.vv, 1, 'a página não pode dar zoom')
    assert.equal(after.zoomInput, String(Math.round(after.scale * 100)), 'o campo de zoom acompanha')
    const under = { x: (cx - box.x - after.x) / after.scale, y: (cy - box.y - after.y) / after.scale }
    assert.ok(Math.abs(under.x - world.x) < 6 && Math.abs(under.y - world.y) < 6, `o ponto sob os dedos saiu do lugar: ${JSON.stringify(world)} → ${JSON.stringify(under)}`)
    // Fechar os dedos afasta.
    const mid = await g.state()
    await g.touch('touchStart', [{ x: cx - 90, y: cy }, { x: cx + 90, y: cy }])
    for (let i = 1; i <= 10; i++) { await g.touch('touchMove', [{ x: cx - 90 + i * 6, y: cy }, { x: cx + 90 - i * 6, y: cy }]); await g.sleep(16) }
    await g.touch('touchEnd', [])
    await g.sleep(200)
    assert.ok((await g.state()).scale < mid.scale, 'a pinça de fechamento não afastou')
  } finally {
    await g.context.close()
  }
})

test('AC-014: dois dedos movem o mapa mesmo com ferramenta de desenho e nada é desenhado @spec:AC-014', async () => {
  const g = await openRoom()
  try {
    await g.page.getByRole('button', { name: 'Lápis' }).click()
    const box = await g.stageBox()
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2
    const before = await g.state()
    await g.touch('touchStart', [{ x: cx - 30, y: cy }, { x: cx + 30, y: cy }])
    for (let i = 1; i <= 10; i++) { await g.touch('touchMove', [{ x: cx - 30 + i * 4, y: cy + i * 3 }, { x: cx + 30 + i * 4, y: cy + i * 3 }]); await g.sleep(16) }
    await g.touch('touchEnd', [])
    await g.sleep(200)
    const after = await g.state()
    assert.ok(Math.abs(after.x - before.x) > 15 || Math.abs(after.y - before.y) > 15, `o mapa não se moveu: ${before.x},${before.y} → ${after.x},${after.y}`)
    assert.equal(after.lines, before.lines, 'um traço foi desenhado durante o gesto de dois dedos')
  } finally {
    await g.context.close()
  }
})

test('AC-015: um dedo move o token, o fundo move o mapa e o toque curto seleciona @spec:AC-015', async () => {
  const g = await openRoom()
  try {
    const tk = await g.tokenCenter('Alice')
    const nodeX = () => g.page.evaluate(() => { const st = window.Konva.stages[0]; return st.find('Group').find(x => x.draggable && x.draggable() && x.find('Text').some(t => t.text() === 'Alice')).x() })
    const s0 = await g.state(), t0 = await nodeX()
    // Arrasta o token: só ele se move.
    await g.touch('touchStart', [{ x: tk.x, y: tk.y }])
    for (let i = 1; i <= 10; i++) { await g.touch('touchMove', [{ x: tk.x + i * 5, y: tk.y + i * 2 }]); await g.sleep(16) }
    await g.touch('touchEnd', [])
    await g.sleep(250)
    const s1 = await g.state(), t1 = await nodeX()
    assert.ok(Math.abs(t1 - t0) > 5, 'o token não se moveu')
    assert.equal(s1.x, s0.x, 'o mapa não pode se mover ao arrastar o token')
    // Arrasta o fundo (acima do mapa, no cinza): o mapa se move.
    const box = await g.stageBox()
    const bg = { x: box.x + box.w / 2, y: box.y + 20 }
    await g.touch('touchStart', [bg])
    for (let i = 1; i <= 10; i++) { await g.touch('touchMove', [{ x: bg.x + i * 5, y: bg.y }]); await g.sleep(16) }
    await g.touch('touchEnd', [])
    await g.sleep(250)
    const s2 = await g.state()
    assert.ok(Math.abs(s2.x - s1.x) > 20, `o mapa não se moveu ao arrastar o fundo: ${s1.x} → ${s2.x}`)
    // Toque curto no token seleciona.
    const tk2 = await g.tokenCenter('Athos')
    await g.touch('touchStart', [tk2]); await g.sleep(60); await g.touch('touchEnd', []); await g.sleep(300)
    const selected = await g.page.evaluate(() => Math.max(0, ...window.Konva.stages[0].find('Transformer').map(t => t.nodes().length)))
    assert.ok(selected >= 1, 'o toque curto não selecionou o token')
  } finally {
    await g.context.close()
  }
})

test('AC-016: um gesto interrompido não deixa nada preso @spec:AC-016', async () => {
  const g = await openRoom()
  try {
    await g.page.getByRole('button', { name: 'Lápis' }).click()
    const box = await g.stageBox()
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2
    const before = await g.state()
    // Traço interrompido pelo sistema.
    await g.touch('touchStart', [{ x: cx - 40, y: cy }])
    for (let i = 1; i <= 8; i++) { await g.touch('touchMove', [{ x: cx - 40 + i * 8, y: cy + i * 3 }]); await g.sleep(16) }
    await g.touch('touchCancel', [])
    await g.sleep(250)
    assert.equal((await g.state()).lines, before.lines, 'o traço interrompido não pode ser gravado')
    // O próximo toque começa limpo: um traço normal funciona.
    await g.touch('touchStart', [{ x: cx - 40, y: cy + 40 }])
    for (let i = 1; i <= 8; i++) { await g.touch('touchMove', [{ x: cx - 40 + i * 8, y: cy + 40 }]); await g.sleep(16) }
    await g.touch('touchEnd', [])
    await g.sleep(300)
    assert.ok((await g.state()).lines > before.lines, 'o toque seguinte não desenhou (gesto anterior ficou preso)')
  } finally {
    await g.context.close()
  }
})

test('AC-024: abrir um documento maximizado e dar zoom nele com a pinça @spec:AC-024', async () => {
  const g = await openRoom()
  try {
    const c = await g.page.evaluate(() => {
      const st = window.Konva.stages[0]
      const groups = st.find('Group').filter(x => x.draggable && x.draggable())
      // O documento do seed é o menor objeto da mesa (114×150 contra 128×128 + barra dos tokens).
      const doc = groups.map(x => ({ x, a: x.getClientRect().width * x.getClientRect().height })).sort((p, q) => p.a - q.a)[0].x
      const b = doc.getClientRect(); const r = st.container().getBoundingClientRect()
      return { x: r.left + b.x + b.width / 2, y: r.top + b.y + b.height / 2 }
    })
    // Duplo toque no documento.
    await g.touch('touchStart', [c]); await g.sleep(40); await g.touch('touchEnd', []); await g.sleep(90)
    await g.touch('touchStart', [c]); await g.sleep(40); await g.touch('touchEnd', []); await g.sleep(500)
    const frame = g.page.locator('.wm-frame', { hasText: 'Documento' }).first()
    await frame.waitFor({ state: 'visible', timeout: 10_000 })
    assert.ok(await g.page.locator('.wm-frame.maximized', { hasText: 'Documento' }).count() >= 1, 'o visualizador não abriu maximizado')
    const scaleOf = () => g.page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.viewer-canvas img')).transform).a)
    await g.page.waitForFunction(() => document.querySelector('.viewer-canvas img')?.complete)
    const box = await g.page.locator('.viewer-canvas').boundingBox()
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2
    const s0 = await scaleOf()
    await g.touch('touchStart', [{ x: cx - 30, y: cy }, { x: cx + 30, y: cy }])
    for (let i = 1; i <= 10; i++) { await g.touch('touchMove', [{ x: cx - 30 - i * 5, y: cy }, { x: cx + 30 + i * 5, y: cy }]); await g.sleep(16) }
    await g.touch('touchEnd', [])
    await g.sleep(200)
    const s1 = await scaleOf()
    assert.ok(s1 > s0 * 1.4, `a pinça não aproximou a imagem: ${s0} → ${s1}`)
  } finally {
    await g.context.close()
  }
})

test('AC-023: rolar um dado em 360×640, resultado legível e mapa a um toque da barra de tarefas @spec:AC-023', async () => {
  const g = await openRoom()
  try {
    await g.page.getByRole('button', { name: 'Dados' }).click()
    const frame = g.page.locator('.wm-frame', { hasText: 'Dados da Sala' }).first()
    await frame.waitFor({ state: 'visible' })
    // Controles do rolador (fora da moldura da janela) com pelo menos 40 px de altura.
    const small = await frame.evaluate(f => [...f.querySelectorAll('.dice-roller-container button, .dice-roller-container input, .dice-roller-container select')]
      .filter(e => e.offsetParent && !e.closest('.ui-title-bar'))
      .map(e => ({ t: (e.textContent || e.getAttribute('aria-label') || e.type || '').trim().slice(0, 16), h: Math.round(e.getBoundingClientRect().height) }))
      .filter(e => e.h < 40))
    assert.deepEqual(small, [], 'controles do rolador abaixo de 40 px')
    await frame.getByRole('button', { name: 'Rolar', exact: true }).click()
    const result = g.page.locator('.wm-frame', { hasText: 'Resultado da Rolagem' }).first()
    await result.waitFor({ state: 'visible', timeout: 10_000 })
    assert.match(await result.innerText(), /=\s*\d+/, 'o resultado da rolagem não aparece')
    // O mapa continua alcançável: o botão da sala na barra de tarefas devolve o foco a ela.
    await g.page.locator('.taskbar-window', { hasText: 'Sala (suite mobile)' }).first().click()
    await g.page.waitForTimeout(300)
    const active = await g.page.evaluate(() => document.querySelector('.wm-frame.active .title-bar-text')?.textContent ?? '')
    assert.match(active, /Sala \(suite mobile\)/)
  } finally {
    await g.context.close()
  }
})

// Apoio à T-015 (sem @spec: AC-017 e AC-018 só estarão provados quando barras, selos e "Mais ações" existirem).
test('T-015 (parcial): pressão longa abre o menu do token e as âncoras ficam grandes ao toque', async () => {
  const g = await openRoom()
  try {
    const tk = await g.tokenCenter('Alice')
    await g.touch('touchStart', [tk])
    await g.sleep(800)
    await g.touch('touchEnd', [])
    await g.sleep(300)
    const items = await g.page.evaluate(() => [...document.querySelectorAll('.ui-popup [role=menuitem]')].map(e => e.textContent.trim()))
    assert.ok(items.some(t => /Duplicar|Remover|Configurações/.test(t)), `a pressão longa não abriu o menu do token: ${JSON.stringify(items)}`)
    await g.page.keyboard.press('Escape')
    const anchor = await g.page.evaluate(() => { const tr = window.Konva.stages[0].find('Transformer').find(t => t.nodes().length); return tr ? tr.anchorSize() : 0 })
    assert.ok(anchor >= 24, `âncora de ${anchor}px (mínimo 24 em toque)`)
  } finally {
    await g.context.close()
  }
})
