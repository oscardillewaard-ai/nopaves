// Kampeerplanner B7: tijdelijke afsluitingen op datum (OSM access:conditional, foot:conditional, seasonal).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leesVoorwaarden, geldtOp, statusOp, afsluitingenLangs, tijdvakken } from '../public/kamperen/afsluitingen.js'
import { dagWaarschuwingen } from '../public/kamperen/waarschuwing.js'
import { tegelVan } from '../public/kamperen/koppeling.js'

test('voorwaarden lezen, ook met een puntkomma binnen de haakjes', () => {
  assert.deepEqual(leesVoorwaarden('no @ (Mar 15-Jul 15)'), [{ waarde: 'no', wanneer: 'Mar 15-Jul 15' }])
  assert.deepEqual(leesVoorwaarden('no @ (Apr 01-Aug 31; Oct 01-Nov 30); yes @ Su'), [
    { waarde: 'no', wanneer: 'Apr 01-Aug 31; Oct 01-Nov 30' },
    { waarde: 'yes', wanneer: 'Su' },
  ])
  assert.deepEqual(leesVoorwaarden(null), [])
  assert.deepEqual(leesVoorwaarden('onzin'), [])
})

test('geldt de voorwaarde op de datum?', () => {
  assert.equal(geldtOp('Mar 15-Jul 15', '2027-05-12'), 'ja')
  assert.equal(geldtOp('Mar 15-Jul 15', '2027-09-12'), 'nee')
  assert.equal(geldtOp('Nov-Mar', '2027-01-10'), 'ja', 'over de jaarwisseling')
  assert.equal(geldtOp('sunset-sunrise', '2027-05-12'), 'uren')
  assert.equal(geldtOp('Sa,Su', '2027-05-12'), 'uren')
  assert.equal(geldtOp('Mar-Jul Sa', '2027-09-12'), 'nee', 'buiten de maanden: nooit')
  assert.equal(geldtOp('Mar-Jul Sa', '2027-05-12'), 'uren', 'in de maanden, alleen op zaterdag')
})

test('uren: buiten je looptijd telt een afsluiting niet (testtochten 2 en 3)', () => {
  // 09:30 tot 13:21, zon op 05:20 en onder 21:56 (juni)
  const venster = { van: 570, tot: 801, zonOp: 320, zonOnder: 1316 }
  assert.deepEqual(tijdvakken('sunset-sunrise', venster), [[1316, 1440], [0, 320]])
  assert.deepEqual(tijdvakken('20:00-06:00', venster), [[1200, 1440], [0, 360]])
  assert.equal(tijdvakken('sunset-sunrise', {}), null, 'zonder zon: niet te lezen')
  assert.equal(geldtOp('sunset-sunrise', '2027-06-12', venster), 'nee')
  assert.equal(geldtOp('May 01-Oct 01: 00:00-06:00', '2027-08-24', venster), 'nee')
  assert.equal(geldtOp('08:00-12:00', '2027-06-12', venster), 'uren', 'overlapt: misschien')
  assert.equal(geldtOp('Mar-Jul 08:00-12:00', '2027-09-12', venster), 'nee', 'buiten de maanden')
  assert.equal(geldtOp('Sa,Su 08:00-12:00', '2027-06-12', venster), 'uren', 'weekdagen blijven misschien')
  assert.equal(geldtOp('13:00-14:00', '2027-06-12', venster), 'uren', 'binnen 30 min na de geschatte aankomst')
  assert.equal(geldtOp('sunset-sunrise', '2027-06-12'), 'uren', 'zonder venster: zoals voorheen')
  // code-review: een verschuiving bij zonsondergang lezen we niet half, en een nacht na middernacht telt mee
  assert.equal(tijdvakken('(sunset+01:00)-(sunrise-01:00)', venster), null)
  assert.equal(geldtOp('(sunset+01:00)-(sunrise-01:00)', '2027-06-12', venster), 'uren')
  assert.equal(geldtOp('00:00-06:00', '2027-06-12', { ...venster, van: 900, tot: 1480 }), 'uren', 'aankomst 00:40')
  assert.equal(geldtOp('00:00-06:00', '2027-06-12', { ...venster, van: 900, tot: 1380 }), 'nee', 'aankomst 23:00 (met marge tot 23:30)')
  assert.equal(statusOp({ 'access:conditional': 'no @ (sunset-sunrise)' }, '2027-06-12', venster).status, 'open')
  assert.equal(statusOp({ 'access:conditional': 'no @ (sunset-sunrise)' }, '2027-06-12', { ...venster, tot: 1350 }).status, 'misschien', 'aankomst na zonsondergang')
})

test('status van een pad: broedseizoen, alleen in de zomer open, seizoenspad', () => {
  const broed = { 'access:conditional': 'no @ (Mar 15-Jul 15)' }
  assert.equal(statusOp(broed, '2027-05-12').status, 'dicht')
  assert.equal(statusOp(broed, '2027-09-12').status, 'open')
  const zomer = { access: 'no', 'foot:conditional': 'yes @ (Jul-Aug)' }
  assert.equal(statusOp(zomer, '2027-07-20').status, 'open')
  assert.equal(statusOp(zomer, '2027-05-12').status, 'dicht')
  assert.equal(statusOp({ 'access:conditional': 'no @ (sunset-sunrise)' }, '2027-05-12').status, 'misschien')
  assert.equal(statusOp({ seasonal: 'summer' }, '2027-05-12').status, 'misschien')
  // foot gaat voor access
  assert.equal(statusOp({ 'access:conditional': 'no @ (Mar-Jul)', 'foot:conditional': 'yes @ (Mar-Jul)' }, '2027-05-12').status, 'open')
})

const laag = {
  velden: ['lat', 'lon', 'osm', 'naam', 'highway', 'access', 'foot', 'access:conditional', 'foot:conditional', 'seasonal', 'lijn'],
  items: [
    // langs de route (zelfde lijn), broedseizoen
    [52.0, 5.005, 'way/1', 'Vogelpad', 'path', null, null, 'no @ (Mar 15-Jul 15)', null, null, [[52.0, 5.0], [52.0, 5.01]]],
    // kruist de route alleen
    [52.0, 5.02, 'way/2', 'Dwarspad', 'path', null, null, 'no @ (Mar 15-Jul 15)', null, null, [[51.995, 5.02], [52.005, 5.02]]],
    // ver weg
    [52.3, 5.3, 'way/3', 'Ver pad', 'path', null, null, 'no @ (Mar 15-Jul 15)', null, null, [[52.3, 5.3], [52.3, 5.31]]],
  ],
}
const route = [[52.0, 4.99], [52.0, 5.03]]

test('afsluitingen langs een route: meelopen telt, oversteken niet', () => {
  const r = afsluitingenLangs(route, laag, '2027-05-12')
  assert.deepEqual(r.map((x) => x.naam), ['Vogelpad'])
  assert.equal(r[0].status, 'dicht')
  assert.deepEqual(afsluitingenLangs(route, laag, '2027-09-12'), [], 'buiten het broedseizoen open')
  assert.deepEqual(afsluitingenLangs(route, null, '2027-05-12'), [])
  assert.deepEqual(afsluitingenLangs(route, laag, null), [], 'zonder datum niets te zeggen')
})

test('de waarschuwing van de dag noemt het pad en de reden', () => {
  const e = { datum: '2027-05-12', van: { naam: 'A' }, naar: { naam: 'B' }, route: { km: 3, coords: route, stijgen: 0, stukken: [] }, afsluit: afsluitingenLangs(route, laag, '2027-05-12') }
  const w = dagWaarschuwingen(e, { tempo: { minPerKm: 12, klimPer100m: 8, pauzePer2u: 10, vertrek: '09:30' }, waterKm: 15 })
  const a = w.find((x) => x.soort === 'afgesloten')
  assert.ok(a, 'een waarschuwing')
  assert.match(a.tekst, /Vogelpad/)
  assert.match(a.tekst, /Mar 15-Jul 15/)
})

test('tegels op zoom 10 zoals poi_pbf.py', () => {
  assert.deepEqual(tegelVan([52.0, 5.0], 10), [526, 338])
  assert.deepEqual(tegelVan([53.2, 6.56], 10), [530, 332])
})
