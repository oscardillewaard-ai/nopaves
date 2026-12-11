// Unit-tests voor de rekenkern van de kampeerplanner (public/kamperen/): geo, zon, tijd, etappes, model,
// slaapplekken. node --test tests/test_kamperen_kern.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as Geo from '../public/kamperen/geo.js'
import { zonOpOnder, klok, momentOp } from '../public/kamperen/zon.js'
import { etappeTijd, doelPerDag, uitlegTijd, tempoOpDag, duur } from '../public/kamperen/tijd.js'
import { kiesSlaapplekken, inCorridor, meldingTekst } from '../public/kamperen/etappes.js'
import * as Model from '../public/kamperen/model.js'
import * as SP from '../public/kamperen/slaapplekken.js'

test('geo: afstand en punt op een lijn', () => {
  // Delft Centraal → Den Haag Centraal ≈ 8,3 km hemelsbreed
  const d = Geo.afstand([52.0116, 4.3571], [52.0802, 4.3249])
  assert.ok(d > 7900 && d < 8100, `afstand ${d}`)
  const lijn = [[52.0, 5.0], [52.0, 5.1], [52.1, 5.1]]
  const cum = Geo.opgeteld(lijn)
  const r = Geo.opLijn(lijn, [52.01, 5.05], cum)
  assert.ok(Math.abs(r.dwars - 1112) < 15, `dwars ${r.dwars}`)
  assert.ok(Math.abs(r.langs - cum[1] / 2) < 20, `langs ${r.langs}`)
  const p = Geo.puntLangs(lijn, cum[1] + 1000, cum)
  assert.ok(Math.abs(p[0] - (52 + 1000 / 111195)) < 1e-4 && Math.abs(p[1] - 5.1) < 1e-6)
  const v = Geo.verplaats([52, 5], 90, 1000)
  assert.ok(Math.abs(Geo.afstand([52, 5], v) - 1000) < 1)
  assert.ok(Math.abs(Geo.peiling([52, 5], v) - 90) < 0.1)
})

test('zon: ondergang in Delft op de langste en kortste dag (± 5 min van de almanak)', () => {
  const zomer = zonOpOnder('2027-06-21', [52.0116, 4.3571])
  const winter = zonOpOnder('2027-12-21', [52.0116, 4.3571])
  const min = (d) => { const [h, m] = klok(d).split(':').map(Number); return h * 60 + m }
  assert.ok(Math.abs(min(zomer.onder) - (22 * 60 + 5)) <= 5, `zomer ${klok(zomer.onder)}`)
  assert.ok(Math.abs(min(winter.onder) - (16 * 60 + 29)) <= 5, `winter ${klok(winter.onder)}`)
  assert.ok(Math.abs(min(zomer.op) - (5 * 60 + 20)) <= 5, `op ${klok(zomer.op)}`)
  // 9:30 lokale tijd, zomer en winter
  assert.equal(klok(momentOp('2027-06-21', 9, 30)), '09:30')
  assert.equal(klok(momentOp('2027-12-21', 9, 30)), '09:30')
})

test('tijd: eigen tempo, klimmen, pauzes, vermoeidheid en uitleg', () => {
  const t = etappeTijd({ km: 15, stijgen: 100 }, { minPerKm: 12, klimPer100m: 8, pauzePer2u: 10 })
  assert.equal(t.lopen, 188) // 180 + 8
  assert.equal(t.pauzes, 10)
  assert.equal(t.minuten, 198)
  assert.equal(duur(198), '3 u 18 min')
  assert.match(uitlegTijd({ km: 15, stijgen: 100 }, { minPerKm: 12, klimPer100m: 8, pauzePer2u: 10 }), /15 km × 12 min\/km \+ 100 m klimmen × 8 min\/100 m \+ 10 min pauze = 3 u 18 min/)
  const d = doelPerDag({ dagen: 4, totaalKm: 80, factor: 0.05 })
  assert.ok(Math.abs(d.reduce((a, b) => a + b) - 80) < 1e-9)
  assert.ok(d[3] < d[0] && Math.abs(d[1] / d[0] - 0.95) < 1e-9)
  assert.ok(Math.abs(tempoOpDag(12, 3, 0.05) - 12 * 1.1025) < 1e-9)
})

test('etappes: DP kiest de plekken die het dichtst bij de doelafstand liggen', () => {
  // 60 km, 2 nachten, geen vermoeidheid: ideaal op 20 en 40 km
  const kandidaten = [5, 12, 19, 23, 31, 38, 41, 52].map((k, i) => ({ id: i, langsKm: k, dwarsKm: 0 }))
  const r = kiesSlaapplekken({ lengteKm: 60, kandidaten, nachten: 2, vermoeidheid: 0 })
  assert.ok(r.ok)
  // 19/19/22 of 19/22/19: even goed
  assert.equal(r.stops[0], 2)
  assert.ok(r.etappes.every((e) => Math.abs(e.km - 20) <= 2), r.etappes.map((e) => e.km).join(', '))
  assert.equal(r.etappes.length, 3)
  assert.deepEqual(r.meldingen, [])
  // vermoeidheid: dag 1 langer dan dag 3
  const r2 = kiesSlaapplekken({ lengteKm: 60, kandidaten, nachten: 2, vermoeidheid: 0.15 })
  assert.ok(r2.etappes[0].km >= r2.etappes[2].km)
})

test('etappes: omweg telt mee, dicht valt af, onbekend krijgt straf of valt af', () => {
  const kandidaten = [
    { naam: 'ver weg', langsKm: 20, dwarsKm: 2.8 }, // precies op de goede plek, maar 2 × 1,3 × 2,8 = 7,3 km omweg
    { naam: 'dichtbij', langsKm: 18, dwarsKm: 0.1 },
  ]
  const r = kiesSlaapplekken({ lengteKm: 40, kandidaten, nachten: 1, vermoeidheid: 0 })
  assert.equal(kandidaten[r.stops[0]].naam, 'dichtbij')
  // dicht op die datum: valt af
  const r2 = kiesSlaapplekken({ lengteKm: 40, kandidaten, nachten: 1, vermoeidheid: 0, status: (k) => (k.naam === 'dichtbij' ? 'dicht' : 'open') })
  assert.equal(kandidaten[r2.stops[0]].naam, 'ver weg')
  // onbekend niet toegestaan en de andere dicht: geen oplossing, eerlijk gemeld
  const r3 = kiesSlaapplekken({ lengteKm: 40, kandidaten, nachten: 1, onbekendToestaan: false, status: (k) => (k.naam === 'dichtbij' ? 'dicht' : 'onbekend') })
  assert.equal(r3.ok, false)
  assert.match(r3.meldingen[0].tekst, /Geen combinatie/)
})

test('etappes: een gat geeft een eerlijke melding', () => {
  const kandidaten = [{ langsKm: 8, dwarsKm: 0 }, { langsKm: 52, dwarsKm: 0 }]
  const r = kiesSlaapplekken({ lengteKm: 60, kandidaten, nachten: 1, vermoeidheid: 0 })
  assert.ok(r.ok)
  assert.equal(r.meldingen.length, 2) // 8 km (te kort) en 52 km (te lang), of andersom
  const lang = r.meldingen.find((m) => m.soort === 'te lang')
  assert.match(meldingTekst(lang, { naam: 'De Hondsrug', km: 18 }), /^Geen legale slaapplek binnen bereik op dag \d: dag \d wordt 52 km \(doel 30 km\), of 18 km met een omweg naar De Hondsrug\.$/)
})

test('etappes: km per dag bepaalt het aantal nachten', () => {
  const kandidaten = Array.from({ length: 30 }, (_, i) => ({ langsKm: 3 + i * 3, dwarsKm: 0.2 }))
  const r = kiesSlaapplekken({ lengteKm: 90, kandidaten, kmPerDag: 20, vermoeidheid: 0 })
  assert.ok(r.ok)
  assert.ok(r.etappes.length >= 4 && r.etappes.length <= 5, `${r.etappes.length} etappes`)
})

test('etappes: corridor rond de route', () => {
  const lijn = [[52.0, 5.0], [52.0, 5.3]]
  const cum = Geo.opgeteld(lijn)
  const plekken = [{ naam: 'a', coords: [52.02, 5.1] }, { naam: 'b', coords: [52.05, 5.2] }]
  const c = inCorridor(plekken, lijn, Geo.opLijn, cum, 3)
  assert.deepEqual(c.map((x) => x.plek.naam), ['a'])
  assert.ok(Math.abs(c[0].dwarsKm - 2.22) < 0.05)
})

test('model: link heen en terug, normaliseren en migreren', () => {
  const t = Model.nieuweTocht({ start: { naam: 'Leeuwarden', coords: [53.196, 5.793], station: true }, eind: { naam: 'Appelscha', coords: [52.953, 6.348] }, startdatum: '2027-05-12', nachten: 3, personen: 3, etappes: [{ slaapplek: 'w96574676', boekstatus: 'bevestigd' }] })
  const link = Model.naarLink(t)
  assert.match(link, /^tocht=[A-Za-z0-9_-]+$/)
  const terug = Model.uitLink('#' + link)
  assert.deepEqual(terug, Model.normaliseer(t))
  assert.equal(terug.etappes[0].boekstatus, 'bevestigd')
  assert.equal(Model.uitLink('#x=1'), null)
  assert.equal(Model.uitLink('#tocht=!!!'), null)
  assert.equal(Model.migreer({ v: 99 }), null)
  const raar = Model.normaliseer({ personen: 999, nachten: -3, modus: 'vliegen', filters: { soorten: ['Hotel', 'Trekkersveld'] } })
  assert.equal(raar.personen, 20)
  assert.equal(raar.nachten, 1)
  assert.equal(raar.modus, 'ab')
  assert.deepEqual(raar.filters.soorten, ['Trekkersveld'])
  assert.equal(Model.datumVanDag('2027-12-31', 2), '2028-01-01')
  const opslag = new Map()
  const nep = { setItem: (k, v) => opslag.set(k, v), getItem: (k) => opslag.get(k) ?? null }
  assert.ok(Model.bewaar(t, nep))
  assert.deepEqual(Model.laad(nep), Model.normaliseer(t))
})

test('slaapplekken: dataset lezen, OSM koppelen, stations en filters met tellingen', () => {
  const geo = JSON.parse(fs.readFileSync(new URL('../public/data/kampeerplekken.geojson', import.meta.url)))
  const plekken = geo.features.map(SP.uitDataset)
  assert.equal(plekken.length, 468)
  assert.equal(plekken.filter((p) => p.categorie === 'Groene Boekje').length, 125)
  assert.equal(new Set(plekken.map((p) => p.id)).size, 468, 'ids uniek')
  assert.ok(plekken.filter((p) => p.categorie === 'Groene Boekje').every((p) => p.natuurkampeerkaart))
  const hondsrug = plekken.find((p) => p.naam === 'De Hondsrug')
  assert.equal(hondsrug.id, 'w96574676')
  // OSM-laag vult aan en komt niet dubbel
  const osm = SP.uitOsmLaag({ velden: ['naam', 'osm', 'website', 'telefoon', 'opening_hours', 'dog'], items: [[53.11, 6.65, 'Hondsrug (OSM)', 'w96574676', 'https://x.nl', '+31 50 123 4567', 'Apr-Oct', 'yes'], [52.5, 6.0, 'Camping Elders', 'n1', null, null, null, 'no']] })
  const samen = SP.voegSamen(plekken, osm)
  assert.equal(samen.length, 469)
  const h2 = samen.find((p) => p.id === 'w96574676')
  assert.equal(h2.telefoon, '+31 50 123 4567')
  assert.equal(h2.website, hondsrug.website, 'website uit de dataset blijft')
  assert.equal(h2.hond, 'ja')
  // stations opnieuw
  const st = SP.metStations([hondsrug], [{ naam: 'Haren', lat: 53.1726, lon: 6.6058, trein: true }, { naam: 'Museumhalte', lat: 53.12, lon: 6.65, trein: false }])
  assert.equal(st[0].station, 'Haren')
  assert.ok(st[0].stationKm > 6 && st[0].stationKm < 7.5)
  // filters
  const ctx = { nachten: ['2027-05-12'], openOp: (p) => (p.naam === 'Camping Elders' ? 'dicht' : p.open ? 'open' : 'onbekend') }
  const f = Model.nieuweTocht().filters
  const r = SP.filterPlekken(samen, { ...f, soorten: ['Groene Boekje', 'Trekkersveld', 'Camping (OSM)'] }, ctx)
  assert.equal(r.telling.totaal, 469)
  assert.equal(r.telling.over, 468) // Camping Elders is dicht
  const r2 = SP.filterPlekken(samen, { ...f, soorten: ['Groene Boekje'], maxStationKm: 2 }, ctx)
  assert.ok(r2.telling.over < 125)
  assert.ok(r2.meestBeperkend && ['soort', 'station'].includes(r2.meestBeperkend.filter))
  const r3 = SP.filterPlekken(samen, { ...f, soorten: ['Groene Boekje', 'Trekkersveld', 'Camping (OSM)'], hond: true }, ctx)
  assert.ok(!r3.over.some((p) => p.naam === 'Camping Elders'))
  assert.ok(r3.over.some((p) => p.hond === 'onbekend'), 'onbekend blijft staan')
})

// ---------- planner met een nep-router ----------
const { planVoorstellen, rekenEtappes, totalen, zachtTussenMaker, omwegFactor } = await import('../public/kamperen/planner.js')

/** Nep-router: rechte lijn met tussenpunten, 1,25 × hemelsbreed, eerste helft onverhard. */
async function nepRouteer(punten) {
  const [a, b] = punten
  const n = 50
  const coords = Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])
  const m = Geo.afstand(a, b)
  return { coords, km: (m * 1.25) / 1000, zacht: 0.5, stijgen: 20, dalen: 20, stukken: [{ van: 0, tot: m / 2, zacht: true }, { van: m / 2, tot: m, zacht: false }] }
}

test('planner: zacht-aandeel tussen twee punten van de basisroute', () => {
  const z = zachtTussenMaker([{ van: 0, tot: 1000, zacht: true }, { van: 1000, tot: 3000, zacht: false }])
  assert.equal(z(0, 1), 1)
  assert.equal(z(0, 2), 0.5)
  assert.equal(z(1, 3), 0)
})

test('planner: voorstellen van A naar B, dicht op de datum valt af, etappes via de slaapplekken', async () => {
  const trip = Model.nieuweTocht({ start: { naam: 'A', coords: [52.0, 5.0] }, eind: { naam: 'B', coords: [52.0, 5.88] }, startdatum: '2027-07-01', nachten: 2, vermoeidheid: 0 })
  // ~60 km; plekken op ~1/3 en ~2/3, een paar ernaast
  const plek = (naam, lon, open) => ({ id: naam, naam, categorie: 'Trekkersveld', coords: [52.005, lon], open })
  const plekken = [plek('p1', 5.29, 'ja'), plek('p2', 5.3, 'nee'), plek('p3', 5.58, 'ja'), plek('p4', 5.6, 'ja'), plek('p5', 5.45, 'ja')]
  const openOp = (p) => (p.open === 'ja' ? 'open' : 'dicht')
  const r = await planVoorstellen(trip, { plekken, routeer: nepRouteer, openOp })
  assert.ok(r.voorstellen.length >= 1)
  const v = r.voorstellen[0]
  assert.equal(v.etappes.length, 3)
  assert.ok(!v.ids.includes('p2'), 'p2 is dicht')
  assert.equal(v.etappes[0].datum, '2027-07-01')
  // tweede voorstel is anders dan het eerste
  if (r.voorstellen[1]) assert.notDeepEqual(r.voorstellen[1].ids, v.ids)
  const etappes = await rekenEtappes(trip, v.etappes, { routeer: nepRouteer })
  assert.equal(etappes[0].van.naam, 'A')
  assert.equal(etappes[1].van.naam, v.etappes[0].slaapplek.naam)
  assert.equal(etappes[2].naar.naam, 'B')
  assert.ok(etappes.every((e) => e.tijd.minuten > 0))
  const t = totalen(etappes)
  assert.equal(t.nachten, 2)
  assert.ok(t.km > 60 && t.km < 85, `${t.km} km`)
  // alleen dag 2 opnieuw: dag 1 en 3 houden hun route
  let n = 0
  const tel = async (p) => { n++; return nepRouteer(p) }
  const opnieuw = await rekenEtappes(trip, etappes, { routeer: tel }, { vanaf: 2, tot: 2 })
  assert.equal(n, 1)
  assert.equal(opnieuw[0].route, etappes[0].route)
})

test('planner: geen plek in de corridor geeft een eerlijke melding', async () => {
  const trip = Model.nieuweTocht({ start: { naam: 'A', coords: [52.0, 5.0] }, eind: { naam: 'B', coords: [52.0, 5.88] }, nachten: 2 })
  const r = await planVoorstellen(trip, { plekken: [{ id: 'x', naam: 'ver', categorie: 'Trekkersveld', coords: [52.3, 5.4] }], routeer: nepRouteer })
  assert.equal(r.voorstellen.length, 0)
  assert.match(r.meldingen[0], /Geen slaapplek binnen 12 km van de route/, 'ook breder gezocht')
})

test('planner: met een groene omweg tellen de geschatte km per dag de omweg mee', async () => {
  const basis = { start: { naam: 'A', coords: [52.0, 5.0] }, eind: { naam: 'B', coords: [52.0, 5.88] }, nachten: 2, vermoeidheid: 0 }
  const plek = (naam, lon) => ({ id: naam, naam, categorie: 'Trekkersveld', coords: [52.002, lon] })
  const plekken = [plek('p1', 5.29), plek('p3', 5.58)]
  const zonder = await planVoorstellen(Model.nieuweTocht(basis), { plekken, routeer: nepRouteer })
  const met = await planVoorstellen(Model.nieuweTocht({ ...basis, omweg: 0.5 }), { plekken, routeer: nepRouteer })
  const som = (r) => r.voorstellen[0].etappes.reduce((s, e) => s + e.kmGeschat, 0)
  assert.deepEqual(met.voorstellen[0].ids, zonder.voorstellen[0].ids, 'zelfde nachten')
  // Ronde 2: de voorstellen rekenen de dagen echt uit; met +50% omweg verwachten ze ~1,5 × zo veel lopen,
  // maar nooit meer dan het doel per dag (verwachtKm)
  assert.ok(som(met) > 1.35 * som(zonder) && som(met) <= 1.5 * som(zonder) + 0.01, `${som(met)} tegen ${som(zonder)}`)
  assert.equal(omwegFactor(Model.nieuweTocht({ ...basis, modus: 'lus', omweg: 0.5 })), 1, 'lus: geen omweg')
})

test('planner: te weinig plekken in de zoekstrook, dan breder zoeken en dat zeggen', async () => {
  const trip = Model.nieuweTocht({ start: { naam: 'A', coords: [52.0, 5.0] }, eind: { naam: 'B', coords: [52.0, 5.88] }, nachten: 2, vermoeidheid: 0 })
  // twee plekken op ~6 km van de route (0,055° breedte), niets dichterbij
  const plekken = [{ id: 'q1', naam: 'q1', categorie: 'Groene Boekje', coords: [52.055, 5.29] }, { id: 'q2', naam: 'q2', categorie: 'Groene Boekje', coords: [52.055, 5.59] }]
  const r = await planVoorstellen(trip, { plekken, routeer: nepRouteer })
  assert.ok(r.zoekKm <= 8, 'hooguit tot 8 km gezocht (Ronde 2: plekken in een ellips rond start en eind)')
  assert.deepEqual(r.voorstellen[0].ids, ['q1', 'q2'])
  assert.ok(r.voorstellen[0].etappes[0].kmGeschat > 24, 'de omweg naar de plek telt mee (echte route, niet langs de lijn)')
  // één plek voor twee nachten: de echte reden, niet "dicht op je data"
  const een = await planVoorstellen(trip, { plekken: plekken.slice(0, 1), routeer: nepRouteer })
  assert.equal(een.voorstellen.length, 0)
  assert.match(een.meldingen[0], /Voor 2 nachten heb je 2 verschillende slaapplekken nodig; tot 12 km van de route liggen er 1/)
})
