// Ronde 2 (R1b, R1c): kwaliteitsmaat van een route, slaapplekken op de kaart kiezen, uitstulpingen weghalen.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as Q from '../public/kamperen/kwaliteit.js'
import * as Geo from '../public/kamperen/geo.js'
import { kiesReeks, kandidatenIn } from '../public/kamperen/reeks.js'
import { zonderUitstulping, groeneOmweg, verwachtKm, moetAanvullen } from '../public/kamperen/planner.js'

const lijnVan = (punten, stap = 20) => {
  const uit = [punten[0]]
  for (let i = 1; i < punten.length; i++) {
    const d = Geo.afstand(punten[i - 1], punten[i])
    const n = Math.max(1, Math.round(d / stap))
    for (let k = 1; k <= n; k++) uit.push([punten[i - 1][0] + ((punten[i][0] - punten[i - 1][0]) * k) / n, punten[i - 1][1] + ((punten[i][1] - punten[i - 1][1]) * k) / n])
  }
  return uit
}
const A = [52.0, 5.0]
const B = [52.0, 5.03] // ~2 km oost
const zijpad = [52.003, 5.015] // ~330 m ten noorden van het midden

test('kwaliteit: een rechte route heeft geen uitstulping', () => {
  const r = Q.uitstulpingen(lijnVan([A, B]))
  assert.equal(r.uitstulpingen.length, 0)
  assert.equal(r.dubbelM, 0)
})

test('kwaliteit: erheen en via hetzelfde pad terug is een uitstulping met de juiste lengte en het keerpunt', () => {
  const midden = [52.0, 5.015]
  const coords = lijnVan([A, midden, zijpad, midden, B])
  const r = Q.uitstulpingen(coords)
  assert.equal(r.uitstulpingen.length, 1)
  const u = r.uitstulpingen[0]
  assert.ok(Math.abs(u.lengteM - 334) < 40, `lengte ${u.lengteM}`)
  assert.ok(Geo.afstand(u.keerpunt, zijpad) < 60, 'keerpunt bij het eind van het zijpad')
  const rap = Q.rapport({ coords, km: Geo.opgeteld(coords).at(-1) / 1000, stukken: [] }, { van: A, naar: B })
  assert.equal(rap.oordeel, 'fout')
  assert.equal(rap.fouten[0].code, 'uitstulping')
})

test('kwaliteit: een rondje dat zichzelf kruist is geen uitstulping', () => {
  const c = [[52.0, 5.0], [52.0, 5.02], [52.01, 5.02], [52.01, 5.01], [51.995, 5.01], [51.995, 5.0], [52.0, 5.0]]
  const r = Q.uitstulpingen(lijnVan(c))
  assert.equal(r.uitstulpingen.length, 0)
})

test('kwaliteit: omweg, doel, drukke wegen, straten en geen toegang', () => {
  const coords = lijnVan([A, B])
  const stukken = [
    { van: 0, tot: 500, klasse: 'onverhard', tags: 'highway=track' },
    { van: 500, tot: 1000, klasse: 'gesloten verharding', tags: 'highway=unclassified' },
    { van: 1000, tot: 1400, klasse: 'gesloten verharding', tags: 'highway=tertiary' },
    { van: 1400, tot: 2050, klasse: 'onverhard', tags: 'highway=path access=no', kaartje: true },
  ]
  const r = Q.rapport({ coords, km: 4.5, stukken }, { van: A, naar: B, doelKm: 3 })
  assert.ok(r.omwegFactor > 2 && r.omwegFactor < 2.3, `omweg ${r.omwegFactor}`)
  assert.equal(r.drukKm, 0.4)
  assert.ok(Math.abs(r.straten - 500 / 2050) < 0.01)
  assert.equal(r.zonderToegangM, 650)
  const codes = r.fouten.map((x) => x.code)
  assert.ok(codes.includes('omweg') && codes.includes('toegang'), codes.join())
  // met een groene omweg schuift de grens van de omwegfactor mee
  const groen = Q.rapport({ coords, km: 4.1, stukken: [] }, { van: A, naar: B, groen: true, omweg: 0.5 })
  assert.ok(!groen.fouten.some((x) => x.code === 'omweg'))
})

test('reeks: kiest de plek die de dagen het best verdeelt, ook naast de rechte lijn', () => {
  const start = [52.0, 5.0]
  const eind = [52.0, 5.6] // ~41 km
  const plekken = [
    { id: 'op-lijn-te-vroeg', coords: [52.0, 5.1] },
    { id: 'naast-lijn-goed', coords: [52.05, 5.3] }, // ~6 km naast de lijn, halverwege
    { id: 'te-ver', coords: [52.3, 5.3] },
  ]
  const kand = kandidatenIn(plekken.map((p) => ({ ...p, naam: p.id })), { start, eind, totaalKm: 2 * 30, corridorKm: 3 })
  assert.ok(!kand.some((k) => k.plek.id === 'te-ver'), 'buiten de ellips')
  const r = kiesReeks({ start, eind, kandidaten: kand, nachten: 1, totaalKm: 60, vermoeidheid: 0 })
  assert.ok(r.ok)
  assert.equal(kand[r.stops[0]].plek.id, 'naast-lijn-goed')
  assert.equal(r.etappes.length, 2)
})

test('reeks: echte afstanden veranderen de keuze', () => {
  const start = [52.0, 5.0]
  const eind = [52.0, 5.6]
  const plekken = [{ id: 'p1', naam: 'p1', coords: [52.0, 5.28] }, { id: 'p2', naam: 'p2', coords: [52.0, 5.33] }]
  const kand = kandidatenIn(plekken, { start, eind, corridorKm: 3 })
  const eerst = kiesReeks({ start, eind, kandidaten: kand, nachten: 1, vermoeidheid: 0 })
  const idVan = (r) => kand[r.stops[0]].plek.id
  // stel: de echte route naar p1 is veel langer (een rivier zonder brug)
  const echt = kiesReeks({ start, eind, kandidaten: kand, nachten: 1, vermoeidheid: 0, km: (a, b, kn) => (kn[b].plek && kn[b].plek.id === 'p1' && kn[a].start ? 40 : 1.3 * Geo.afstand(kn[a].coords, kn[b].coords) / 1000) })
  assert.equal(idVan(eerst), 'p1')
  assert.equal(idVan(echt), 'p2')
})

test('reeks: een plek die dicht is valt af, aanvullen maakt een korte dag minder erg', () => {
  const start = [52.0, 5.0]
  const eind = [52.0, 5.3]
  const plekken = [{ id: 'dicht', naam: 'dicht', coords: [52.0, 5.15] }]
  const kand = kandidatenIn(plekken, { start, eind, corridorKm: 3 })
  const r = kiesReeks({ start, eind, kandidaten: kand, nachten: 1, status: () => 'dicht' })
  assert.equal(r.ok, false)
  const kort = kiesReeks({ start, eind, kandidaten: kand, nachten: 1, totaalKm: 40, vermoeidheid: 0 })
  const metRek = kiesReeks({ start, eind, kandidaten: kand, nachten: 1, totaalKm: 40, vermoeidheid: 0, rek: 1.6 })
  assert.ok(metRek.kosten < kort.kosten)
})

test('planner: een uitstulping bij een tussenpunt wordt weggehaald door het punt naar de splitsing te schuiven', async () => {
  const midden = [52.0, 5.015]
  const gevraagd = []
  const routeer = async (punten) => {
    gevraagd.push(punten)
    const via = punten[1]
    // ligt het tussenpunt op het zijpad (verder dan 50 m van de hoofdweg), dan loopt de route erheen en terug
    const coords = Geo.afstand(via, midden) > 50 ? lijnVan([A, midden, via, midden, B]) : lijnVan([A, B])
    return { coords, km: Geo.opgeteld(coords).at(-1) / 1000, zacht: 1, stukken: [] }
  }
  const ctx = { routeer }
  const r0 = await routeer([A, zijpad, B])
  const r = await zonderUitstulping(r0, [A, zijpad, B], ctx)
  assert.equal(Q.uitstulpingen(r.coords).uitstulpingen.length, 0)
  assert.ok(r.viaVerschoven && Geo.afstand(r.viaVerschoven[0], midden) < 60, 'tussenpunt naar de splitsing')
})

test('planner: groene omweg nooit langer dan je dagafstand; al lang genoeg = gewone route met melding', async () => {
  const a = [52.0, 5.0]
  const b = [52.0, 5.2] // ~13,7 km
  const routeer = async (punten) => {
    const coords = lijnVan(punten, 100)
    return { coords, km: (1.2 * Geo.opgeteld(coords).at(-1)) / 1000, zacht: punten.length > 2 ? 0.9 : 0.5, stukken: [] }
  }
  const basis = await routeer([a, b])
  const lang = await groeneOmweg(a, b, basis, 0.5, { routeer }, { doelKm: basis.km })
  assert.equal(lang.km, basis.km)
  assert.match(lang.meldingen.at(-1), /Geen groene omweg: deze dag is al/)
  const r = await groeneOmweg(a, b, basis, 0.5, { routeer }, { doelKm: 20 })
  assert.ok(r.km > basis.km * 1.1 && r.km <= 20 * 1.2, `km ${r.km}`)
})

test('planner: verwachtKm en aanvullen', () => {
  const ab = { modus: 'ab', omweg: 0 }
  assert.equal(verwachtKm(ab, 10, 20, 1), 16) // 10 × 1,6, maar niet meer dan 20
  assert.equal(verwachtKm(ab, 18, 20, 1), 18)
  assert.equal(verwachtKm({ ...ab, aanvullen: false }, 10, 20, 1), 10)
  assert.equal(verwachtKm({ ...ab, omweg: 0.5 }, 12, 20, 1.5), 18)
  assert.equal(verwachtKm({ ...ab, omweg: 0.5 }, 19, 20, 1.5), 19)
  assert.equal(moetAanvullen(ab, { km: 10, stukken: [] }, 20), true)
  assert.equal(moetAanvullen({ modus: 'lus' }, { km: 10, stukken: [] }, 20), false)
})
