// Kampeerplanner: een boot of pont in de route telt niet als lopen (testtocht 5, Harlingen naar Terschelling).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as V from '../public/kamperen/veer.js'
import { etappeTijd, uitlegTijd } from '../public/kamperen/tijd.js'
import { droogsteStuk, dagWaarschuwingen } from '../public/kamperen/waarschuwing.js'
import { isVeerStuk } from '../public/kamperen/koppeling.js'
import * as Model from '../public/kamperen/model.js'
import * as Geo from '../public/kamperen/geo.js'
const { planVoorstellen, totalen } = await import('../public/kamperen/planner.js')

// 3 km lopen, 30 km boot, 5 km lopen
const stukken = [{ van: 0, tot: 3000, zacht: false }, { van: 3000, tot: 18000, veer: true }, { van: 18000, tot: 33000, veer: true }, { van: 33000, tot: 38000, zacht: true }]
const route = { km: 38, zacht: 5 / 38, veerM: 30000, stukken, water: { punten: [] } }

test('veer: km lopen, aandeel onverhard van wat je loopt, stukken over water samengevoegd', () => {
  assert.equal(V.veerKm(route), 30)
  assert.equal(V.loopKm(route), 8)
  assert.ok(Math.abs(V.zachtLopen(route) - 5 / 8) < 1e-9)
  assert.deepEqual(V.veerStukken(stukken), [[3, 33]])
  assert.equal(V.loopKm({ km: 4, veerM: 0 }), 4)
  assert.equal(isVeerStuk('foot=yes bicycle=no route=ferry'), true, 'BRouter')
  assert.equal(isVeerStuk('highway=ferry'), true, 'graaf')
  assert.equal(isVeerStuk('highway=ferryx'), false)
})

test('veer: van km langs de route naar km lopen en terug', () => {
  const as = V.loopAs(stukken, 38)
  assert.equal(as.loopKm, 8)
  assert.equal(as.veerKm, 30)
  assert.equal(as.naarLoop(2), 2)
  assert.equal(as.naarLoop(20), 3, 'op de boot: nog steeds 3 km gelopen')
  assert.equal(as.naarLoop(35), 5)
  assert.equal(as.naarRoute(2), 2)
  assert.equal(as.naarRoute(3), 3, 'bij de steiger: vóór de boot')
  assert.equal(as.naarRoute(5), 35, 'aan de overkant')
  assert.equal(V.loopAs([{ van: 0, tot: 1000 }], 1), null, 'zonder water geen as')
})

test('veer: looptijd zonder de boot, varen apart en uitgelegd', () => {
  const t = etappeTijd({ km: 38, stijgen: 0, veerKm: 30 }, { minPerKm: 12, klimPer100m: 8, pauzePer2u: 10 })
  assert.equal(t.lopen, 96, '8 km × 12 min')
  assert.equal(t.varen, V.vaarMinuten(30))
  assert.equal(V.vaarMinuten(30), 130, '10 min wachten + 30 km bij 15 km/u')
  assert.equal(V.vaarMinuten(0), 0)
  assert.equal(t.minuten, 96 + 130)
  assert.match(uitlegTijd({ km: 38, veerKm: 30 }, { minPerKm: 12, klimPer100m: 8, pauzePer2u: 10 }), /^8 km × 12 min\/km \+ 2 u 10 min varen en wachten \(schatting\) = 3 u 46 min$/)
})

test('veer: elke overtocht zijn eigen wachttijd (code-review)', () => {
  const twee = { km: 10, veerM: 400, stukken: [{ van: 0, tot: 3000 }, { van: 3000, tot: 3200, veer: true }, { van: 3200, tot: 6000 }, { van: 6000, tot: 6200, veer: true }, { van: 6200, tot: 10000 }] }
  assert.equal(V.vaarMinutenRoute(twee), 2 * V.vaarMinuten(0.2))
  assert.equal(V.vaarMinutenRoute({ km: 5, veerM: 1000 }), V.vaarMinuten(1), 'zonder stukken: één overtocht')
  const w = dagWaarschuwingen({ route: { ...twee, water: { punten: [] } }, tijd: { minuten: 150 }, datum: '2027-07-02', naar: { coords: [52, 5] } }, Model.nieuweTocht())
  assert.match(w.find((x) => x.soort === 'veer').tekst, /^Met 2 veerponten: 0,4 km over water, ongeveer 22 min met wachten/)
})

test('veer: geen groene omweg op een dag met een boot (code-review)', async () => {
  const { groeneOmweg } = await import('../public/kamperen/planner.js')
  let gevraagd = 0
  const basis = { km: 38, veerM: 30000, zacht: 0.1, stukken, coords: [] }
  const r = await groeneOmweg([53.17, 5.41], [53.36, 5.22], basis, 0.5, { routeer: async () => { gevraagd++; return basis } })
  assert.equal(gevraagd, 0)
  assert.match(r.meldingen.at(-1), /Geen groene omweg op een dag met een boot of pont/)
})

test('veer: geen droog stuk over het water, wel een melding met de vaartijd', () => {
  const droog = droogsteStuk(route)
  assert.equal(droog.km, 5, 'het langste stuk lopen zonder water is na de boot')
  const w = dagWaarschuwingen({ route, tijd: { minuten: 226 }, datum: '2027-07-02', naar: { coords: [53.36, 5.22] } }, Model.nieuweTocht({ waterKm: 4 }))
  const veer = w.find((x) => x.soort === 'veer')
  assert.match(veer.tekst, /Met de boot: 30 km over water, ongeveer 2 u 10 min met wachten \(telt niet als lopen\)/)
  assert.ok(!w.some((x) => x.soort === 'water' && /30|35/.test(x.tekst)))
  const t = totalen([{ route, tijd: { minuten: 226 } }])
  assert.equal(t.km, 8)
  assert.equal(t.veerKm, 30)
})

test('veer: de planner verdeelt de dagen over de km lopen, niet over de boot', async () => {
  // A → B over 0,88° lengte (~60 km); het middelste stuk (km 20–40) is een boot
  async function routeer(punten) {
    const [a, b] = punten
    const n = 60
    const coords = Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])
    const m = Geo.afstand(a, b)
    return { coords, km: m / 1000, zacht: 0.5, stijgen: 0, dalen: 0, veerM: m / 3, stukken: [{ van: 0, tot: m / 3, zacht: true }, { van: m / 3, tot: (2 * m) / 3, veer: true }, { van: (2 * m) / 3, tot: m, zacht: true }] }
  }
  const trip = Model.nieuweTocht({ start: { naam: 'A', coords: [52.0, 5.0] }, eind: { naam: 'B', coords: [52.0, 5.88] }, nachten: 1, vermoeidheid: 0 })
  // plek vlak voor de steiger (~km 19) en een plek halverwege langs de route (op het water, ~km 30)
  const plekken = [{ id: 'voor', naam: 'voor de boot', categorie: 'Trekkersveld', coords: [52.001, 5.28] }, { id: 'midden', naam: 'midden', categorie: 'Trekkersveld', coords: [52.001, 5.44] }]
  const r = await planVoorstellen(trip, { plekken, routeer })
  assert.ok(Math.abs(r.veerKm - r.lengteKm / 3) < 0.5, `${r.veerKm} km boot`)
  // in km lopen ligt 'voor de boot' (km ~19 van 40 lopen) bijna precies halverwege; 'midden' telt als km 20
  assert.ok(r.voorstellen.length >= 1)
  const e = r.voorstellen[0].etappes
  const som = e.reduce((s, x) => s + x.kmGeschat, 0)
  assert.ok(som < r.lengteKm * 0.75, `geschat ${som} km lopen, niet de ${r.lengteKm} km met de boot`)
})
