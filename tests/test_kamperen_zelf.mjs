// Ronde 2 (R2): zelf plannen. Een plek om een te lange dag te knippen, de volgorde van de nachten, en wanneer een
// dag te lang is. Puur, zonder browser.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { plekVoorGat, besteVolgorde, teLang, km } from '../public/kamperen/plan.js'

// een rechte dag van 30 km naar het oosten langs 52° NB
const lijn = Array.from({ length: 301 }, (_, i) => [52, 5 + (i * 0.1) / 68.7]) // ~0,1 km per stap
const route = { coords: lijn }
const L = km(lijn[0], lijn.at(-1))

test('plekVoorGat: de plek bij het midden wint, ook als een andere dichter bij de lijn ligt', () => {
  const plekken = [
    { id: 'a', coords: [52.001, 5 + (0.2 * L) / 68.5] }, // vlak bij de lijn, maar op 20%: valt af
    { id: 'b', coords: [52.012, lijn[150][1]] }, // ~1,3 km van de lijn, op het midden
    { id: 'c', coords: [52.002, lijn[190][1]] }, // dicht bij, op ~63%
    { id: 'd', coords: [52.05, lijn[150][1]] }, // te ver van de lijn
  ]
  const r = plekVoorGat(route, plekken)
  assert.ok(L > 28 && L < 32, `lengte ${L}`)
  // b: 0 km uit het midden + 2 × 1,3 = 2,6; c: 0,13 × 30 = 3,9 + 0,4 = 4,3
  assert.equal(r.plek.id, 'b')
  assert.ok(Math.abs(r.frac - 0.5) < 0.02)
  assert.ok(Math.abs(r.dag1Km + r.dag2Km - L - 2 * r.vanRouteKm) < 0.01, 'dag 1 + dag 2 = lijn + heen en terug naar de plek')
})

test('plekVoorGat: niets in de buurt, of de plek zit al in de tocht → null', () => {
  assert.equal(plekVoorGat(route, [{ id: 'd', coords: [52.05, 5.2] }]), null)
  assert.equal(plekVoorGat(route, [{ id: 'b', coords: [52.001, lijn[150][1]] }], { uitsluiten: ['b'] }), null)
  assert.equal(plekVoorGat({ coords: [] }, [{ id: 'b', coords: [52, 5] }]), null)
})

test('besteVolgorde: zoals een routeplanner tussenstops ordent (klein: alle volgordes; groot: 2-opt)', () => {
  const start = [52, 5]
  const eind = [52, 6]
  const p = [[52, 5.75], [52, 5.25], [52.01, 5.5]]
  assert.deepEqual(besteVolgorde(start, eind, p), [1, 2, 0])
  // 9 punten door elkaar op een lijn: de volgorde langs de lijn
  const veel = [7, 2, 5, 0, 8, 3, 6, 1, 4].map((k) => [52 + (k % 2) * 0.001, 5 + (k + 1) / 10])
  const v = besteVolgorde(start, eind, veel)
  assert.deepEqual(v.map((i) => [7, 2, 5, 0, 8, 3, 6, 1, 4][i]), [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(besteVolgorde(start, eind, [[52, 5.5]]), [0])
})

test('teLang: veel langer dan je doel (35% en minstens 6 km erboven)', () => {
  assert.equal(teLang(25, 18), true)
  assert.equal(teLang(24, 18), false)
  assert.equal(teLang(14, 8), false, 'korte doelen: minstens 6 km erboven')
  assert.equal(teLang(15, 8), true)
  assert.equal(teLang(null, 18), false)
})

test('bevoorrading (R5): langer zonder winkel dan je eten wilt meedragen', async () => {
  const { bevoorrading } = await import('../public/kamperen/waarschuwing.js')
  const dag = (winkel) => ({ route: { km: 18, water: { punten: winkel ? [{ soort: 'winkel', km: 5 }] : [{ soort: 'water', km: 3 }] } } })
  // met "eten mee voor hoogstens 1 dag" de oude werking: twee dagen zonder winkel geeft een melding
  const een = { etenDagen: 1 }
  assert.equal(bevoorrading([dag(true), dag(false), dag(true)], een), null, 'één dag zonder: geen melding')
  assert.match(bevoorrading([dag(false), dag(false), dag(true)], een).tekst, /pas op dag 3.*2 dagen, meer dan de 1 dag/)
  const r = bevoorrading([dag(true), dag(false), dag(false), dag(false)], een)
  assert.deepEqual(r.reeks, [2, 3, 4])
  assert.match(r.tekst, /dag 2, 3 en 4\. Doe boodschappen op dag 1 voor 3 dagen/)
  assert.match(bevoorrading([dag(false), dag(false)], een).tekst, /hele tocht/)
  assert.equal(bevoorrading([dag(false), { route: { km: 10 } }], een), null, 'winkels onbekend: niet meetellen')
  assert.equal(bevoorrading([dag(false), { rust: true }, dag(false)], een).reeks.length, 2, 'een rustdag telt niet als dag zonder winkel')
  // standaard 2 dagen: twee dagen zonder winkel is goed, drie niet
  assert.equal(bevoorrading([dag(false), dag(false), dag(true)]), null)
  assert.match(bevoorrading([dag(false), dag(false), dag(false), dag(true)]).tekst, /pas op dag 4.*3 dagen, meer dan de 2 dagen/)
  // alles mee: nooit een melding
  assert.equal(bevoorrading([dag(false), dag(false), dag(false)], { etenDagen: 0 }), null)
})
