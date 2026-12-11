// Ronde 2 (R5): de natuurmaat (kamperen/natuur.js) met verzonnen tegels, zonder netwerk.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { natuurLangs, inVlak, monsters, tegel } from '../public/kamperen/natuur.js'
import * as Q from '../public/kamperen/kwaliteit.js'

const vierkant = (z, w, n, o) => [[{ lat: z, lon: w }, { lat: z, lon: o }, { lat: n, lon: o }, { lat: n, lon: w }, { lat: z, lon: w }]]

test('inVlak: even-oneven met een gat', () => {
  const buiten = vierkant(52, 5, 52.1, 5.1)[0]
  const gat = vierkant(52.04, 5.04, 52.06, 5.06)[0]
  assert.equal(inVlak([52.02, 5.02], [buiten, gat]), true)
  assert.equal(inVlak([52.05, 5.05], [buiten, gat]), false, 'in het gat')
  assert.equal(inVlak([52.2, 5.05], [buiten, gat]), false)
})

test('monsters: om de 50 m langs de lijn', () => {
  const m = monsters([[52, 5], [52, 5.0146]]) // ~1 km
  assert.ok(m.length >= 19 && m.length <= 22, `${m.length} punten`)
})

test('natuurLangs: de helft door een natuurgebied, met naam; een mislukte tegel maakt hem onvolledig', async () => {
  const lijn = [[52.05, 5.0], [52.05, 5.02]] // ~1,4 km, de oostelijke helft in het park
  const park = { type: 'park', naam: 'Testpark', ringen: vierkant(52.04, 5.01, 52.06, 5.03) }
  const r = await natuurLangs(lijn, async () => [park])
  assert.ok(Math.abs(r.natuur - 0.5) < 0.06, `natuur ${r.natuur}`)
  assert.equal(r.park, r.natuur)
  assert.deepEqual(r.gebieden, ['Testpark'])
  assert.equal(r.compleet, true)
  const bos = { type: 'natuurvlak', klasse: 'wood', ringen: vierkant(52.04, 4.99, 52.06, 5.01) }
  const r2 = await natuurLangs(lijn, async () => [park, bos])
  assert.ok(r2.natuur > 0.95 && Math.abs(r2.park - 0.5) < 0.06, 'bos telt als natuur, niet als park')
  const r3 = await natuurLangs(lijn, async () => null)
  assert.equal(r3.compleet, false)
  assert.equal(r3.natuur, 0)
  assert.deepEqual(tegel([52.05, 5.0], 12), [2104, 1352])
})

test('rapport: weinig natuur geeft een waarschuwing, alleen als de maat er is en compleet is', () => {
  const coords = Array.from({ length: 80 }, (_, i) => [52, 5 + i * 0.001])
  const stukken = [{ van: 0, tot: 5400, klasse: 'onverhard', zacht: true }]
  const r = Q.rapport({ coords, km: 5.4, stukken, natuur: { natuur: 0.1, park: 0, compleet: true, gebieden: [] } })
  assert.ok(r.waarschuwingen.some((w) => w.code === 'natuur'))
  assert.equal(r.natuur, 0.1)
  assert.ok(!Q.rapport({ coords, km: 5.4, stukken }).waarschuwingen.some((w) => w.code === 'natuur'))
  assert.ok(!Q.rapport({ coords, km: 5.4, stukken, natuur: { natuur: 0.1, park: 0, compleet: false, gebieden: [] } }).waarschuwingen.some((w) => w.code === 'natuur'))
})
