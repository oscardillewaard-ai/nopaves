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
  assert.match(w.find((x) => x.soort === 'veer').tekst, /^Met 2 veerponten\. 0,4 km over water, ongeveer 22 min met wachten \(schatting\); telt niet als lopen/)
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
  assert.match(veer.tekst, /Met de boot\. 30 km over water, ongeveer 2 u 10 min met wachten \(schatting\); telt niet als lopen/)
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

test('veer: vaartijd, naam en rederij uit de POI-laag (OSM duration)', () => {
  assert.equal(V.leesDuur('PT2H'), 120)
  assert.equal(V.leesDuur('PT1H35M'), 95)
  assert.equal(V.leesDuur('00:10'), 10)
  assert.equal(V.leesDuur('0:10:30'), 11)
  assert.equal(V.leesDuur('2'), 2)
  assert.equal(V.leesDuur('ongeveer een uur'), null)
  assert.equal(V.leesDuur(null), null)
  // route Harlingen → West-Terschelling: 1 km lopen, dan de boot langs de lijn van de veerpont
  const coords = [[53.170, 5.420], [53.176, 5.413], [53.27, 5.31], [53.356, 5.216], [53.358, 5.214]]
  const cum = Geo.opgeteld(coords)
  const route = { coords, km: cum.at(-1) / 1000, veerM: cum[3] - cum[1], stukken: [{ van: 0, tot: cum[1] }, { van: cum[1], tot: cum[3], veer: true }, { van: cum[3], tot: cum[4] }] }
  const laag = {
    velden: ['lat', 'lon', 'osm', 'naam', 'opening_hours', 'seasonal', 'duration', 'foot', 'bicycle', 'operator', 'lijn'],
    items: [
      [53.27, 5.31, 'way/40118831', 'Harlingen - Terschelling', null, null, 'PT2H', 'yes', 'yes', 'Rederij Doeksen', [[53.1772, 5.4142], [53.27, 5.31], [53.3568, 5.2171]]],
      [53.233, 5.187, 'way/1051140121', 'Harlingen - Vlieland', null, null, 'PT1H35M', 'yes', 'yes', 'Rederij Doeksen', [[53.1765, 5.4122], [53.234, 5.187], [53.296, 5.076]]],
    ],
  }
  const veren = V.koppelVeren(route, laag)
  assert.equal(veren.length, 1)
  assert.equal(veren[0].naam, 'Harlingen - Terschelling', 'de goede boot, niet die naar Vlieland')
  assert.deepEqual(veren[0].ook, [], 'Vlieland deelt de vaargeul niet tot het eind')
  assert.equal(veren[0].duurMin, 120)
  route.veren = veren
  assert.equal(V.vaarMinutenRoute(route), 130, '2 u varen + 10 min wachten')
  const w = dagWaarschuwingen({ route: { ...route, water: { punten: [] } }, tijd: { minuten: 150 }, datum: '2027-07-02', naar: { coords: coords.at(-1) } }, Model.nieuweTocht())
  assert.match(w.find((x) => x.soort === 'veer').tekst, /^Met de boot: Harlingen - Terschelling, 2 u 00 min varen \(Rederij Doeksen\)\. [\d,]+ km over water, ongeveer 2 u 10 min met wachten \(vaartijd volgens OpenStreetMap\)/)
  assert.deepEqual(V.koppelVeren(route, { ...laag, items: [] }), [null], 'geen pont in de buurt')
  // de snelboot ligt dichter bij de route: die bepaalt de tijd (onbekend), de gewone boot staat erbij
  const snel = [53.27, 5.3101, 'way/1237096925', 'Harlingen - Terschelling snelboot', null, null, null, 'yes', 'no', 'Rederij Doeksen', coords.slice(1, 4)]
  const r2 = { ...route, veren: V.koppelVeren(route, { ...laag, items: [snel, ...laag.items] }) }
  assert.equal(r2.veren[0].naam, 'Harlingen - Terschelling snelboot')
  assert.deepEqual(r2.veren[0].ook.map((x) => x.naam), ['Harlingen - Terschelling'])
  const w2 = dagWaarschuwingen({ route: { ...r2, water: { punten: [] } }, tijd: { minuten: 150 }, datum: '2027-07-02', naar: { coords: coords.at(-1) } }, Model.nieuweTocht())
  assert.match(w2.find((x) => x.soort === 'veer').tekst, /^Met de boot: Harlingen - Terschelling snelboot of Harlingen - Terschelling, 2 u 00 min varen \(Rederij Doeksen\)\. .* \(schatting\)/)
})

test('onverhardLopen: alleen de klasse onverhard, zonder half verhard en zonder de boot', () => {
  const route = {
    km: 10, zacht: 0.9, veerM: 2000,
    stukken: [
      { van: 0, tot: 6000, zacht: true, klasse: 'onverhard' },
      { van: 6000, tot: 7000, zacht: true, klasse: 'half' },
      { van: 7000, tot: 8000, zacht: false, klasse: 'gesloten' },
      { van: 8000, tot: 10000, zacht: false, klasse: 'onbekend', veer: true },
    ],
  }
  assert.equal(V.onverhardLopen(route), 0.75, '6 van de 8 km lopen')
  assert.ok(V.zachtLopen(route) > V.onverhardLopen(route), 'zacht telt half verhard mee')
  // zonder klassen per stuk (bv. een nep-router): terug op zacht
  assert.equal(V.onverhardLopen({ km: 4, zacht: 0.5, stukken: [{ van: 0, tot: 4000, zacht: true }] }), V.zachtLopen({ km: 4, zacht: 0.5, stukken: [{ van: 0, tot: 4000, zacht: true }] }))
})

test('duur rondt eerst af: nooit "1 u 60 min"', async () => {
  const { duur } = await import('../public/kamperen/tijd.js')
  assert.equal(duur(119.6), '2 u 00 min')
  assert.equal(duur(59.7), '1 u 00 min')
  assert.equal(duur(125), '2 u 05 min')
})
