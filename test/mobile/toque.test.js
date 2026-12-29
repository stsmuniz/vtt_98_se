// Lógica pura da convenção de toque/celular (mobile/T-002).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { touchModeClasses } from '../../lib/touchMode.ts'

test('AC-001: classes de toque/celular saem do ponteiro e do tamanho da área (lógica) @spec:AC-001', () => {
  assert.deepEqual(touchModeClasses({ coarse: false, areaWidth: 1280, areaHeight: 700 }), [], 'desktop com mouse não ganha classe')
  assert.deepEqual(touchModeClasses({ coarse: true, areaWidth: 360, areaHeight: 612 }), ['is-touch', 'is-mobile'], 'celular em pé')
  assert.deepEqual(touchModeClasses({ coarse: true, areaWidth: 640, areaHeight: 332 }), ['is-touch', 'is-mobile'], 'celular em paisagem')
  assert.deepEqual(touchModeClasses({ coarse: true, areaWidth: 1024, areaHeight: 740 }), ['is-touch'], 'tablet grande: toque, mas não celular')
  assert.deepEqual(touchModeClasses({ coarse: false, areaWidth: 600, areaHeight: 700 }), ['is-mobile'], 'janela estreita com mouse')
  assert.deepEqual(touchModeClasses({ coarse: false, areaWidth: 900, areaHeight: 300 }), [], 'altura baixa só conta com toque')
})

import { LAST_NAME_KEY, readLastName, saveLastName } from '../../lib/lastName.ts'

test('AC-021: o último nome fica só no aparelho, limitado e tolerante a falhas (lógica) @spec:AC-021', () => {
  const mem = new Map()
  const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }
  assert.equal(readLastName(storage), '')
  saveLastName('  Ana  ', storage)
  assert.equal(mem.get(LAST_NAME_KEY), 'Ana')
  assert.equal(readLastName(storage), 'Ana')
  saveLastName('   ', storage)
  assert.equal(readLastName(storage), 'Ana', 'nome vazio não apaga o anterior')
  saveLastName('x'.repeat(80), storage)
  assert.equal(readLastName(storage).length, 30)
  const broken = { getItem() { throw new Error('bloqueado') }, setItem() { throw new Error('bloqueado') } }
  assert.equal(readLastName(broken), '')
  assert.doesNotThrow(() => saveLastName('Ana', broken))
  assert.equal(readLastName(null), '')
})

import { distance, midpoint, pinchView } from '../../lib/pinch.ts'

test('AC-013: a conta da pinça mantém o ponto sob os dedos e respeita os limites (lógica) @spec:AC-013', () => {
  const start = { dist: 100, mid: { x: 200, y: 150 }, scale: 1, ox: 10, oy: 20 }
  const world = { x: (200 - 10) / 1, y: (150 - 20) / 1 }
  const v = pinchView(start, { dist: 200, mid: { x: 200, y: 150 } }, 0.1, 5)
  assert.equal(v.scale, 2)
  assert.ok(Math.abs((200 - v.ox) / v.scale - world.x) < 1e-9 && Math.abs((150 - v.oy) / v.scale - world.y) < 1e-9, 'ponto sob os dedos fixo')
  assert.equal(pinchView(start, { dist: 5000, mid: start.mid }, 0.1, 5).scale, 5, 'limite máximo')
  assert.equal(pinchView(start, { dist: 1, mid: start.mid }, 0.1, 5).scale, 0.1, 'limite mínimo')
  // Dois dedos arrastando juntos (sem mudar a distância) só movem o mapa.
  const pan = pinchView(start, { dist: 100, mid: { x: 230, y: 180 } }, 0.1, 5)
  assert.equal(pan.scale, 1)
  assert.equal(pan.ox, 40)
  assert.equal(pan.oy, 50)
  assert.equal(distance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5)
  assert.deepEqual(midpoint({ x: 0, y: 0 }, { x: 4, y: 2 }), { x: 2, y: 1 })
})
