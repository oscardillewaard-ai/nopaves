// Kampeerplanner B9: een uitgerekende tocht in- en uitpakken voor offline gebruik.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as Off from '../public/kamperen/offline.js'

const route = { coords: [[52.0123456, 4.3567891], [52.02, 4.37], [52.03, 4.38]], km: 3.1, zacht: 0.6, stijgen: 4, dalen: 3, hoogte: { afstand: [0, 1], hoogte: [1, 2] },
  stukken: [{ van: 0.4, tot: 1500.6, zacht: true, klasse: 'onverhard' }], veerM: 0, router: 'nopave', optie: { groot: 'x'.repeat(10000) }, meldingen: [] }

test('offline: inpakken zonder de zware optie, uitpakken alleen voor dezelfde tocht', () => {
  const data = Off.pakIn('tocht=abc', [{ route }, { rust: true, route: null }], '2026-12-09T03:00:00Z')
  assert.equal(data.etappes[0].route.optie, undefined, 'de zware optie gaat niet mee')
  assert.deepEqual(data.etappes[0].route.coords[0], [52.01235, 4.35679], '5 decimalen')
  assert.equal(data.etappes[0].route.stukken[0].van, 0)
  const terug = JSON.parse(JSON.stringify(data))
  const uit = Off.pakUit(terug, 'tocht=abc', 2)
  assert.equal(uit.length, 2)
  assert.equal(uit[0].route.km, 3.1)
  assert.equal(uit[1].route, null, 'rustdag zonder route')
  assert.equal(Off.pakUit(terug, 'tocht=anders', 2), null, 'andere tocht')
  assert.equal(Off.pakUit(terug, 'tocht=abc', 3), null, 'ander aantal dagen')
  assert.equal(Off.pakUit({ ...terug, v: 99 }, 'tocht=abc', 2), null, 'andere versie')
  assert.ok(Off.grootteKb(data) < 5)
})

test('offline: sleutel is kort en stabiel', () => {
  assert.equal(Off.sleutel('tocht=abc'), Off.sleutel('tocht=abc'))
  assert.notEqual(Off.sleutel('tocht=abc'), Off.sleutel('tocht=abd'))
  assert.match(Off.sleutel('tocht=abc'), /^offline\/tocht-[0-9a-z]+\.json$/)
})
