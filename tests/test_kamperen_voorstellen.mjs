// Unit-tests voor public/kamperen/voorstellen.js. Draaien: npm run test:kamperen
import test from 'node:test'
import assert from 'node:assert/strict'
import { beoordeel, dagStaafjes, gelijkenis, GEWICHTEN, kiesVoorstellen, naastElkaar } from '../public/kamperen/voorstellen.js'
import { plusDagen } from '../public/kamperen/opmaak.js'

// Verzonnen testplekken
const plek = (id, categorie, open, extra = {}) => ({ id, naam: `Plek ${id}`, categorie, coords: [52, 5], open, openBron: 'testbron', openUrl: null, website: null, telefoon: null, station: null, stationKm: null, trekkersveld: categorie === 'Trekkersveld' ? 'ja' : 'onbekend', natuurkampeerkaart: categorie === 'Groene Boekje', boekstatus: 'nog boeken', ...extra })
const GB1 = plek('gb1', 'Groene Boekje', '15/03 - 31/10')
const GB2 = plek('gb2', 'Groene Boekje', '01/04 - 30/09')
const TV1 = plek('tv1', 'Trekkersveld', '')
const C1 = plek('c1', 'Camping (OSM)', 'Apr-Oct')
const C2 = plek('c2', 'Camping (OSM)', null)
const DICHT = plek('x', 'Camping (OSM)', 'Jul-Aug off')

/** Tocht met km per dag en slaapplekken; start/eind op stationKm. */
function tocht(km, plekken, { onv = 70, start = 0, eind = 0, datum = '2027-06-11', waarschuwingen = [] } = {}) {
  const d = (i) => plusDagen(datum, i)
  return {
    startdatum: datum, personen: 2, hond: false,
    etappes: km.map((k, i) => ({
      dag: i + 1, datum: d(i),
      van: i === 0 ? { naam: 'Station A', coords: [52, 5], stationKm: start } : { naam: plekken[i - 1].naam, coords: [52, 5] },
      naar: i === km.length - 1 ? { naam: 'Station B', coords: [52.2, 5.2], stationKm: eind } : { naam: plekken[i].naam, coords: [52, 5] },
      km: k, onverhardPct: Array.isArray(onv) ? onv[i] : onv, stijgen: 40, dalen: 40, tijdMin: k * 12,
      slaapplek: i < km.length - 1 ? plekken[i] : null,
      waarschuwingen: i === 0 ? waarschuwingen : [],
    })),
  }
}

test('gewichten tellen op tot 1', () => {
  assert.ok(Math.abs(Object.values(GEWICHTEN).reduce((a, b) => a + b, 0) - 1) < 1e-9)
})

test('score: een ideale tocht scoort hoog, met uitleg per deel', () => {
  const b = beoordeel(tocht([20, 20, 20], [GB1, TV1], { onv: 100 }), { kmPerDag: 20 })
  assert.equal(b.afgewezen, null)
  assert.equal(b.delen.balans, 1)
  assert.equal(b.delen.onverhard, 1)
  assert.equal(b.delen.natuur, 1)
  assert.equal(b.delen.station, 1)
  assert.equal(b.delen.open, 0.5) // trekkersveld: openingsperiode onbekend
  assert.equal(b.score, Math.round(100 * (1 - GEWICHTEN.open * 0.5)))
  const teksten = b.redenen.map((r) => r.tekst)
  assert.ok(teksten.includes('Dagen van 20,0 km tot 20,0 km, gemiddeld 20,0 km (je doel: 20 km).'))
  assert.ok(teksten.includes('100% onverhard (60,0 km van 60,0 km).'))
  assert.ok(teksten.includes('1 van 2 nachten open volgens de bron; bij 1 is de openingsperiode onbekend: vraag het na.'))
  assert.ok(teksten.includes('1 nacht op een Groene Boekje-terrein (Natuurkampeerkaart verplicht), 1 op een trekkersveld.'))
  assert.ok(teksten.includes('Start bij het station; eind bij het station.'))
})

test('score: onverhard gewogen naar km, balans, station en waarschuwingen tellen mee', () => {
  const b = beoordeel(tocht([10, 30], [C1], { onv: [100, 0] }))
  assert.equal(b.delen.onverhard, 0.25)
  assert.equal(b.delen.balans, 0.5) // |10-20|/20 en |30-20|/20 → gemiddeld 0,5 af
  const ver = beoordeel(tocht([20, 20], [C1], { start: 3, eind: 10 }))
  assert.equal(ver.delen.station, 0.25) // 3 km → 0,5; 10 km → 0
  const onbekend = beoordeel({ ...tocht([20, 20], [C1]), etappes: tocht([20, 20], [C1]).etappes.map((e) => ({ ...e, van: { naam: e.van.naam }, naar: { naam: e.naar.naam } })) })
  assert.equal(onbekend.delen.station, 0.5)
  assert.ok(onbekend.redenen.some((r) => /afstand tot een station onbekend/.test(r.tekst)))
  const metWaarschuwing = beoordeel(tocht([20, 20], [C1], { waarschuwingen: ['a', 'b'] }))
  assert.equal(beoordeel(tocht([20, 20], [C1])).score - metWaarschuwing.score, 4)
  assert.ok(metWaarschuwing.redenen.some((r) => r.tekst === '2 waarschuwingen onderweg: zie de dagen.'))
})

test('afgewezen: te lang, te kort, dicht volgens de bron, geen etappes', () => {
  assert.equal(beoordeel(tocht([20, 40], [C1])).afgewezen, 'dag langer dan 35 km')
  assert.equal(beoordeel(tocht([3, 20], [C1])).afgewezen, 'dag korter dan 6 km')
  assert.equal(beoordeel(tocht([20, 3], [C1])).afgewezen, null) // laatste dag naar het station mag kort
  assert.equal(beoordeel(tocht([20, 20], [DICHT], { datum: '2027-07-10' })).afgewezen, 'slaapplek dicht volgens de bron')
  assert.equal(beoordeel({ etappes: [] }).afgewezen, 'geen etappes')
  assert.equal(beoordeel(tocht([20, 20], [C1]), { maxKmPerDag: 18 }).afgewezen, 'dag langer dan 18 km')
})

test('gelijkenis: gedeelde slaapplekken (Jaccard)', () => {
  assert.equal(gelijkenis(tocht([20, 20, 20], [GB1, TV1]), tocht([18, 22, 20], [GB1, TV1])), 1)
  assert.equal(gelijkenis(tocht([20, 20, 20], [GB1, TV1]), tocht([20, 20, 20], [GB1, C1])), 1 / 3)
  assert.equal(gelijkenis(tocht([20, 20, 20], [GB1, TV1]), tocht([20, 20, 20], [GB2, C1])), 0)
  assert.equal(gelijkenis(tocht([20], []), tocht([25], [])), 1) // zonder nachten: zelfde start en eind
})

test('kiezen: beste eerst, niet twee bijna gelijke tochten, afwijzingen geteld', () => {
  const a = tocht([20, 20, 20], [GB1, TV1], { onv: 90 })
  const aBijna = tocht([19, 21, 20], [GB1, TV1], { onv: 88 }) // zelfde nachten: valt af
  const b = tocht([20, 20, 20], [GB2, C1], { onv: 70 })
  const c = tocht([25, 15, 20], [C1, C2], { onv: 60, start: 2 })
  const teLang = tocht([40, 20], [C1])
  const dicht = tocht([20, 20], [DICHT], { datum: '2027-07-10' })
  const r = kiesVoorstellen([c, teLang, aBijna, b, dicht, a], { aantal: 3 })
  assert.equal(r.onderzocht, 6)
  assert.deepEqual(r.voorstellen.map((v) => v.trip), [a, b, c])
  assert.deepEqual(r.voorstellen.map((v) => v.nr), [1, 2, 3])
  assert.ok(r.voorstellen[0].score >= r.voorstellen[1].score && r.voorstellen[1].score >= r.voorstellen[2].score)
  assert.deepEqual(r.afgewezen, { 'dag langer dan 35 km': 1, 'slaapplek dicht volgens de bron': 1 })
  assert.equal(r.opmerking, null)
  const niets = kiesVoorstellen([teLang, dicht])
  assert.equal(niets.voorstellen.length, 0)
  assert.equal(niets.opmerking, 'Geen tocht past: dag langer dan 35 km (1×), slaapplek dicht volgens de bron (1×).')
  assert.equal(kiesVoorstellen([]).opmerking, 'Geen tochten om te beoordelen.')
})

test('staafjes per dag: hoogte naar km, met een ondergrens zodat korte dagen zichtbaar blijven', () => {
  const s = dagStaafjes(tocht([30, 15, 1], [C1, C2]))
  assert.deepEqual(s.map((x) => x.dag), [1, 2, 3])
  assert.equal(s[0].hoogte, 1)
  assert.equal(s[1].hoogte, 0.5)
  assert.equal(s[2].hoogte, 0.08)
})

test('naast elkaar: rijen met de beste waarde gemarkeerd, tekst waar het geen getal is', () => {
  const r = kiesVoorstellen([tocht([20, 20, 20], [GB1, TV1], { onv: 90 }), tocht([25, 15, 20], [C1, C2], { onv: 60, start: 2 })])
  const rijen = naastElkaar(r.voorstellen)
  const rij = (naam) => rijen.find((x) => x.naam === naam)
  assert.deepEqual(rij('Score').beste, [0])
  assert.deepEqual(rij('Onverhard (%)').waarden, [90, 60])
  assert.deepEqual(rij('Langste dag (km)').waarden, [20, 25])
  assert.deepEqual(rij('Langste dag (km)').beste, [0])
  assert.deepEqual(rij('Start: station (km)').beste, [0])
  assert.deepEqual(rij('Groene Boekje of trekkersveld').waarden, [2, 0])
  assert.deepEqual(rij('Slaapplekken').waarden, [['Plek gb1', 'Plek tv1'], ['Plek c1', 'Plek c2']])
  assert.deepEqual(rij('Slaapplekken').beste, [])
  // ook voor opgeslagen tochten zonder score
  const los = naastElkaar([tocht([20, 20], [C1]), tocht([22, 18], [C2], { onv: null })])
  assert.equal(los.find((x) => x.naam === 'Score'), undefined)
  assert.deepEqual(los.find((x) => x.naam === 'Onverhard (%)').waarden, [70, 'onbekend'])
  assert.deepEqual(los.find((x) => x.naam === 'Onverhard (%)').beste, [])
})
