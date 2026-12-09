// Unit-tests van kamperen/waarschuwing.js (tijden, zonsondergang, water, veerpont) en de POI-laag 'campings'.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dagTijden, droogsteStuk, dagWaarschuwingen } from '../public/kamperen/waarschuwing.js'
import { uitOsmLaag } from '../public/kamperen/slaapplekken.js'

const trip = { tempo: { vertrek: '09:30' }, waterKm: 15 }
const delft = [52.0116, 4.3571]

test('dagTijden: aankomst = vertrek + looptijd; zon onder in juni na 21:30', () => {
  const t = dagTijden({ datum: '2027-06-05', naar: { coords: delft }, tijd: { minuten: 300 } }, trip.tempo)
  assert.equal(t.vertrek, '09:30')
  assert.equal(t.aankomst, '14:30')
  assert.match(t.zonOnder, /^2[12]:\d\d$/)
  assert.equal(t.naDonker, false)
})

test('dagWaarschuwingen: na zonsondergang in november', () => {
  const e = { datum: '2027-11-20', naar: { coords: delft }, tijd: { minuten: 8 * 60 }, route: { km: 30 } }
  const w = dagWaarschuwingen(e, trip)
  assert.ok(w.some((x) => x.soort === 'donker'), JSON.stringify(w))
})

test('droogsteStuk: start en eind tellen als waterpunt', () => {
  const d = droogsteStuk({ km: 30, water: { punten: [{ km: 4 }, { km: 22 }] } })
  assert.deepEqual([d.van, d.tot, Math.round(d.km)], [4, 22, 18])
  const w = dagWaarschuwingen({ route: { km: 30, water: { punten: [{ km: 4 }, { km: 22 }] } } }, trip)
  assert.ok(w.some((x) => x.soort === 'water' && /18 km/.test(x.tekst)))
  // geen waterdata: geen waarschuwing (onbekend is niet hetzelfde als droog)
  assert.equal(dagWaarschuwingen({ route: { km: 30 } }, trip).filter((x) => x.soort === 'water').length, 0)
})

test('dagWaarschuwingen: veerpont', () => {
  const w = dagWaarschuwingen({ route: { km: 12, veerM: 1800 } }, trip)
  assert.ok(w.some((x) => x.soort === 'veer' && /1,8 km/.test(x.tekst)))
})

test('uitOsmLaag: de POI-laag uit de graafbouw (velden met lat, lon, osm)', () => {
  const laag = {
    velden: ['lat', 'lon', 'osm', 'naam', 'website', 'telefoon', 'tents', 'opening_hours', 'dog', 'fee', 'backcountry', 'group_only', 'access'],
    items: [
      [52.1, 5.1, 'way/96574676', 'Camping A', 'a.nl', null, null, 'Apr-Oct', 'yes', null, null, null, null],
      [52.2, 5.2, 'node/1', 'Alleen caravans', null, null, 'no', null, null, null, null, null, null],
      [52.3, 5.3, 'node/2', 'Scouting', null, null, null, null, null, null, null, 'yes', null],
      [52.4, 5.4, 'relation/3', 'Privé', null, null, null, null, null, null, null, null, 'private'],
    ],
  }
  const p = uitOsmLaag(laag)
  assert.equal(p.length, 1, 'zonder tenten, alleen groepen of privé valt af')
  assert.equal(p[0].id, 'w96574676')
  assert.equal(p[0].osmLink, 'https://www.openstreetmap.org/way/96574676')
  assert.equal(p[0].hond, 'ja')
  assert.equal(p[0].open, 'Apr-Oct')
})
