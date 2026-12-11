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
  const park = { type: 'park', klasse: 'nature_reserve', naam: 'Testpark', ringen: vierkant(52.04, 5.01, 52.06, 5.03) }
  const r = await natuurLangs(lijn, async () => [park])
  assert.ok(Math.abs(r.natuur - 0.5) < 0.06, `natuur ${r.natuur}`)
  assert.equal(r.park, r.natuur)
  assert.deepEqual(r.gebieden, ['Testpark'])
  assert.equal(r.compleet, true)
  const bos = { type: 'natuurvlak', klasse: 'wood', ringen: vierkant(52.04, 4.99, 52.06, 5.01) }
  const r2 = await natuurLangs(lijn, async () => [park, bos])
  assert.ok(r2.natuur > 0.95 && Math.abs(r2.park - 0.5) < 0.06, 'bos telt als natuur, niet als park')
  const np = { type: 'park', klasse: 'national_park', naam: 'Nieuw nationaal park', ringen: vierkant(52, 4.9, 52.1, 5.1) }
  assert.equal((await natuurLangs(lijn, async () => [np])).natuur, 0, 'een nationaal park nieuwe stijl telt niet zelf als natuur')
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

test('natuurRaster en lijnMaat: een rechte lijn half door het bos en half door een woonwijk', async () => {
  const { natuurRaster, lijnMaat } = await import('../public/kamperen/natuur.js')
  const bos = { type: 'natuurvlak', klasse: 'wood', ringen: vierkant(52.04, 4.99, 52.06, 5.01) }
  const wijk = { type: 'bebouwd', klasse: 'residential', ringen: vierkant(52.04, 5.01, 52.06, 5.03) }
  const raster = await natuurRaster([52.03, 4.98, 52.07, 5.04], async () => [bos, wijk])
  assert.equal(raster.soort([52.05, 5.0]), 'natuur')
  assert.equal(raster.soort([52.05, 5.02]), 'bebouwd')
  assert.equal(raster.soort([52.08, 5.02]), null)
  const m = lijnMaat([52.05, 4.995], [52.05, 5.025], raster, 100)
  assert.ok(Math.abs(m.natuur - 0.5) < 0.1 && Math.abs(m.bebouwd - 0.5) < 0.1, JSON.stringify(m))
  assert.equal(await natuurRaster([50, 3, 54, 8], async () => []), null, 'te groot gebied: geen raster')
})

test('bebouwdKosten: een dorp door telt licht, een dag door een woonwijk zwaar (knik bij 10%)', async () => {
  const { bebouwdKosten } = await import('../public/kamperen/planner.js')
  assert.equal(bebouwdKosten(0), 0)
  assert.ok(Math.abs(bebouwdKosten(0.1) - 1.2) < 1e-9)
  // boven de knik stijgt het veel sneller: 21% kost meer dan vier keer zoveel als 10%
  assert.ok(bebouwdKosten(0.21) > 4 * bebouwdKosten(0.1))
})

test('natuurRaster.gebieden: natuurgebieden met naam over de tegels samengevoegd, grootste eerst, punt erbinnen', async () => {
  const { natuurRaster, inVlak } = await import('../public/kamperen/natuur.js')
  // één gebied in twee stukken (zoals op twee tegels), een kleiner gebied, en een nationaal park (telt niet)
  const a1 = { type: 'park', klasse: 'nature_reserve', naam: 'Groot Ven', ringen: vierkant(52.00, 5.00, 52.03, 5.03) }
  const a2 = { type: 'park', klasse: 'nature_reserve', naam: 'Groot Ven', ringen: vierkant(52.03, 5.00, 52.06, 5.03) }
  const b = { type: 'park', klasse: 'nature_reserve', naam: 'Klein Bos', ringen: vierkant(52.00, 5.05, 52.02, 5.07) }
  const np = { type: 'park', klasse: 'national_park', naam: 'Nationaal Park', ringen: vierkant(51.9, 4.9, 52.1, 5.2) }
  let eerste = true // alleen de eerste tegel heeft de vlakken (anders telt elk stuk per tegel mee)
  const raster = await natuurRaster([51.99, 4.99, 52.07, 5.08], async () => (eerste ? ((eerste = false), [a1, a2, b, np]) : []))
  const g = raster.gebieden()
  assert.deepEqual(g.map((x) => x.naam), ['Groot Ven', 'Klein Bos'])
  assert.equal(g[0].punten.length, 2)
  for (const p of g[0].punten) assert.ok(inVlak(p, a1.ringen) || inVlak(p, a2.ringen), 'het punt ligt in het gebied')
})
