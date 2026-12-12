// Kant-en-klare tochten (docs/TOCHTEN.md): de teksten en filters (kamperen/kant.js), de lijnopslag (tochten/lijn.js)
// en de set zelf in public/tochten/ (alles wat de index noemt bestaat en klopt met de keuring).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as K from '../public/kamperen/kant.js'
import { codeerLijn, leesLijn } from '../public/tochten/lijn.js'
import { normaliseer } from '../public/kamperen/model.js'

test('lijn: heen en terug zonder verlies (5 decimalen)', () => {
  const c = [[52.12345, 5.67891], [52.12401, 5.67, ], [51.9, 6.1], [-1.5, -0.00001]]
  const terug = leesLijn(codeerLijn(c))
  assert.equal(terug.length, c.length)
  for (const [i, p] of c.entries()) {
    assert.ok(Math.abs(terug[i][0] - p[0]) < 1e-5 && Math.abs(terug[i][1] - p[1]) < 1e-5, `punt ${i}`)
  }
  assert.deepEqual(leesLijn(''), [])
})

test('soortNaam, past en beginTekst', () => {
  assert.equal(K.soortNaam({ nachten: 1, soort: 'terug' }), '1 nacht, heen en terug')
  assert.equal(K.soortNaam({ nachten: 3, soort: 'lijn' }), '3 nachten, van A naar B')
  const rond = { nachten: 2, soort: 'rond' }
  const terug = { nachten: 1, soort: 'terug' }
  const lijn = { nachten: 2, soort: 'lijn' }
  assert.ok(K.past(rond, {}) && K.past(rond, { nachten: 2 }) && !K.past(rond, { nachten: 3 }))
  assert.ok(K.past(terug, { vorm: 'rond' }), 'heen en terug is ook rond')
  assert.ok(!K.past(lijn, { vorm: 'rond' }) && K.past(lijn, { vorm: 'lijn' }) && !K.past(rond, { vorm: 'lijn' }))
  assert.equal(K.beginTekst({ soort: 'rond', begin: { naam: 'Station Rheden' } }), 'Begin en eind bij station Rheden')
  assert.equal(K.beginTekst({ soort: 'terug', begin: { naam: 'Parkeerplaats' } }), 'Begin en eind bij een parkeerplaats')
  assert.equal(K.beginTekst({ soort: 'terug', begin: { naam: 'Parkeerplaats Galgenriet' } }), 'Begin en eind bij parkeerplaats Galgenriet')
  assert.equal(K.beginTekst({ soort: 'lijn', begin: { naam: 'Station Best' }, eind: { naam: 'Station Tilburg' } }), 'Van station Best naar station Tilburg')
})

test('seizoen in gewone taal', () => {
  assert.match(K.seizoenTekst('ddd' + 'ooooooo' + 'dd').tekst, /van april tot en met oktober/)
  assert.ok(K.seizoenTekst('dddooooooodd').zeker)
  assert.match(K.seizoenTekst('oooooooooooo').tekst, /hele jaar/)
  assert.match(K.seizoenTekst('????????????').tekst, /weten we niet/)
  assert.equal(K.seizoenTekst('????????????').zeker, false)
  assert.match(K.seizoenTekst('dddddddddddd').tekst, /geen maand/)
  assert.match(K.seizoenTekst('ooddddddddoo').tekst, /van november tot en met februari/, 'over de jaargrens')
  assert.match(K.seizoenTekst('???ooooooo??').tekst, /rest van het jaar niet/)
  assert.equal(K.seizoenKort('dddooooooodd'), 'apr–okt')
  assert.equal(K.seizoenKort('oooooooooooo'), 'hele jaar')
  assert.equal(K.seizoenKort('????????????'), null)
})

test('perProvincie: alleen gebieden met een passende tocht, gesorteerd', () => {
  const kant = {
    gebieden: [
      { id: 'a', naam: 'Zuidpark', provincies: ['Utrecht'] },
      { id: 'b', naam: 'Aapark', provincies: ['Utrecht', 'Gelderland'] },
      { id: 'c', naam: 'Leeg', provincies: ['Drenthe'] },
    ],
    tochten: [{ gebied: 'a', nachten: 1, soort: 'terug' }, { gebied: 'b', nachten: 3, soort: 'lijn' }, { gebied: 'b', nachten: 2, soort: 'rond' }],
  }
  const g = K.perProvincie(kant, {})
  assert.deepEqual(g.map((x) => x.provincie), ['Utrecht'])
  assert.deepEqual(g[0].gebieden.map((x) => [x.id, x.passend]), [['b', 2], ['a', 1]])
  assert.deepEqual(K.perProvincie(kant, { nachten: 3 })[0].gebieden.map((x) => x.id), ['b'])
  assert.deepEqual(K.perProvincie(kant, { nachten: 3, vorm: 'rond' }), [])
})

test('de set in public/tochten: alles wat de index noemt bestaat en is gekeurd', () => {
  const pub = new URL('../public/tochten/', import.meta.url)
  const actueel = JSON.parse(fs.readFileSync(new URL('actueel.json', pub), 'utf8'))
  const index = JSON.parse(fs.readFileSync(new URL(actueel.index, pub), 'utf8'))
  const grenzen = JSON.parse(fs.readFileSync(new URL('gebieden.json', pub), 'utf8')).gebieden
  assert.ok(index.tochten.length >= 10, `${index.tochten.length} tochten`)
  const ids = new Set()
  for (const t of index.tochten) {
    assert.ok(!ids.has(t.id), `uniek: ${t.id}`)
    ids.add(t.id)
    assert.ok(grenzen.some((g) => g.id === t.gebied), `gebied bestaat: ${t.gebied}`)
    const vol = JSON.parse(fs.readFileSync(new URL(actueel.index.replace(/[^/]+$/, '') + t.bestand, pub), 'utf8'))
    assert.equal(vol.dagen.length, t.nachten + 1, `${t.id}: een dag meer dan nachten`)
    assert.equal(vol.slaapplekken.length, t.nachten, `${t.id}: elke nacht een slaapplek`)
    assert.equal(new Set(vol.slaapplekken.map((p) => p.id)).size, t.nachten, `${t.id}: elke nacht een andere plek`)
    assert.equal(vol.keuring.oordeel, 'goed')
    for (const [i, d] of vol.dagen.entries()) {
      assert.ok(d.km >= 10 && d.km <= 22, `${t.id} dag ${i + 1}: ${d.km} km`)
      assert.ok(leesLijn(d.lijn).length > 10, `${t.id} dag ${i + 1}: een lijn`)
    }
    // de trip opent in de planner zoals hij is: dezelfde nachten en tussenpunten
    const trip = normaliseer(vol.trip)
    assert.equal(trip.modus, t.soort === 'lijn' ? 'ab' : 'lus')
    assert.equal(trip.etappes.length, t.nachten + 1)
    assert.deepEqual(trip.etappes.map((e) => e.slaapplek).filter(Boolean), vol.slaapplekken.map((p) => p.id))
    assert.ok(t.seizoen.length === 12 && /^[od?]+$/.test(t.seizoen), `${t.id}: seizoen`)
  }
  for (const g of index.gebieden) assert.equal(g.aantal, index.tochten.filter((t) => t.gebied === g.id).length)
})
