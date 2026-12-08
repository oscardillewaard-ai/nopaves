// Unit-tests voor public/kamperen/plan.js. Draaien: npm run test:kamperen
import test from 'node:test'
import assert from 'node:assert/strict'
import { bewerkOpties, extraNacht, herdateer, km, reeks, vervangNacht } from '../public/kamperen/plan.js'

// Verzonnen plekken op een rechte lijn oost-west (52° N): 0,1° lengte ≈ 6,9 km
const p = (id, lon, lat = 52) => ({ id, naam: `Plek ${id}`, categorie: 'Camping (OSM)', coords: [lat, lon], open: null, boekstatus: 'bevestigd' })
const A = p('a', 5.3)
const B = p('b', 5.6)
const C = p('c', 5.9)
const punt = (s) => ({ naam: s.naam, coords: s.coords })
const trip = {
  startdatum: '2027-06-11', personen: 2, hond: false,
  etappes: [
    { dag: 1, datum: '2027-06-11', van: { naam: 'Station West', coords: [52, 5.0] }, naar: punt(A), km: 21, onverhardPct: 70, stijgen: 10, dalen: 10, tijdMin: 260, slaapplek: A, waarschuwingen: ['x'], lijn: [[5, 52], [5.3, 52]] },
    { dag: 2, datum: '2027-06-12', van: punt(A), naar: punt(B), km: 22, onverhardPct: 60, stijgen: 10, dalen: 10, tijdMin: 270, slaapplek: B, waarschuwingen: [] },
    { dag: 3, datum: '2027-06-13', van: punt(B), naar: { naam: 'Station Oost', coords: [52, 5.9] }, km: 21, onverhardPct: 50, stijgen: 10, dalen: 10, tijdMin: 260, slaapplek: null, waarschuwingen: [] },
  ],
}

test('hemelsbrede afstand (haversine)', () => {
  assert.ok(Math.abs(km([52, 5], [52, 5.1]) - 6.86) < 0.02)
  assert.ok(Math.abs(km([52, 5], [53, 5]) - 111.2) < 0.2)
  assert.equal(km([52, 5], [52, 5]), 0)
})

test('reeks: start, nachten, eind', () => {
  assert.deepEqual(reeks(trip).map((x) => [x.naam, x.nacht ?? null]), [['Station West', null], ['Plek a', 1], ['Plek b', 2], ['Station Oost', null]])
})

test('bewerkopties: extra nacht op de plek met de kleinste omweg, vervangen bij de dichtstbijzijnde nachten', () => {
  const nieuw = p('n', 5.5, 52.01) // tussen A (13,7 km) en B (7 km), iets naar het noorden
  const o = bewerkOpties(trip, nieuw)
  assert.equal(o.invoeg.na, 1)
  assert.equal(o.invoeg.nacht, 2)
  assert.equal(o.invoeg.tussen, 'Plek a en Plek b')
  assert.ok(o.invoeg.omwegKm < 0.5)
  assert.deepEqual(o.vervang.map((v) => v.nacht), [2]) // A ligt verder dan 10 km
  assert.deepEqual(bewerkOpties(trip, nieuw, { maxVervangKm: 15 }).vervang.map((v) => v.nacht), [2, 1]) // dichtstbij eerst
  assert.deepEqual(o.alInTocht, [])
  // al in de tocht: niets voorstellen
  assert.deepEqual(bewerkOpties(trip, A), { alInTocht: [1], invoeg: null, vervang: [] })
  // te ver weg (50 km naar het noorden): niets
  assert.equal(bewerkOpties(trip, p('ver', 5.45, 52.45)), null)
  // ruimere grenzen mogen
  assert.ok(bewerkOpties(trip, p('ver', 5.45, 52.45), { maxOmwegKm: 200, maxVervangKm: 200 }).invoeg)
})

test('vervang nacht: nieuwe Trip, oude blijft gelijk (Ongedaan maken), etappes ervoor en erna opnieuw', () => {
  const nieuw = p('n', 5.62, 52.01)
  const t = vervangNacht(trip, 2, { ...nieuw, boekstatus: undefined })
  assert.equal(trip.etappes[1].slaapplek.id, 'b') // origineel onaangeroerd
  assert.equal(t.etappes[1].slaapplek.id, 'n')
  assert.equal(t.etappes[1].slaapplek.boekstatus, 'nog boeken')
  assert.deepEqual(t.etappes[1].naar, { naam: 'Plek n', coords: [52.01, 5.62] })
  assert.deepEqual(t.etappes[2].van, { naam: 'Plek n', coords: [52.01, 5.62] })
  for (const i of [1, 2]) {
    assert.equal(t.etappes[i].herberekenen, true)
    assert.equal(t.etappes[i].km, null)
    assert.deepEqual(t.etappes[i].waarschuwingen, [])
  }
  assert.equal(t.etappes[0], trip.etappes[0]) // ongewijzigde etappe is hetzelfde object
  assert.throws(() => vervangNacht(trip, 3, nieuw), RangeError)
})

test('extra nacht: etappe in tweeën, latere dagen en datums schuiven op', () => {
  const nieuw = p('n', 5.15)
  const t = extraNacht(trip, 0, nieuw)
  assert.equal(t.etappes.length, 4)
  assert.deepEqual(t.etappes.map((e) => [e.dag, e.datum, e.slaapplek?.id ?? null]), [[1, '2027-06-11', 'n'], [2, '2027-06-12', 'a'], [3, '2027-06-13', 'b'], [4, '2027-06-14', null]])
  assert.equal(t.etappes[0].van.naam, 'Station West')
  assert.equal(t.etappes[0].naar.naam, 'Plek n')
  assert.equal(t.etappes[1].van.naam, 'Plek n')
  assert.equal(t.etappes[1].naar.naam, 'Plek a')
  assert.equal(t.etappes[0].lijn, undefined) // oude lijn klopt niet meer
  assert.equal(t.etappes[0].herberekenen && t.etappes[1].herberekenen, true)
  assert.equal(t.etappes[2].herberekenen, undefined)
  assert.equal(trip.etappes.length, 3)
  assert.throws(() => extraNacht(trip, 3, nieuw), RangeError)
})

test('herdateer zonder startdatum laat datums staan', () => {
  const t = herdateer({ etappes: [{ dag: 5, datum: '2027-01-01' }, { dag: 9 }] })
  assert.deepEqual(t.etappes, [{ dag: 1, datum: '2027-01-01' }, { dag: 2 }])
})
