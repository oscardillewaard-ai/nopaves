// Overstap naar Paadjes: niets kwijt (opslag.js) en de themakeuze (thema.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import { zetSleutelsOver, lees, zetCachesOver, SLEUTELS } from '../public/opslag.js'
import { bepaalThema, kaartVariant, leesThemaKeuze, zetThemaKeuze, leesKaartDonker, zetKaartDonker, THEMAS } from '../public/thema.js'

function nepOpslag(begin = {}) {
  const m = new Map(Object.entries(begin))
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }
}

test('opslag: oude sleutels gaan mee, oude blijven staan', () => {
  const o = nepOpslag({ 'onverhard.routes': '[{"naam":"Rondje"}]', 'nopaves.tocht.v1': '{"d":1}', 'onverhard.v1': '{"km":10}' })
  const gedaan = zetSleutelsOver(o)
  assert.deepEqual(gedaan.sort(), ['nopaves.tocht.v1', 'onverhard.routes', 'onverhard.v1'])
  assert.equal(o.getItem('paadjes.routes'), '[{"naam":"Rondje"}]')
  assert.equal(o.getItem('paadjes.tocht.v1'), '{"d":1}')
  assert.equal(o.getItem('onverhard.routes'), '[{"naam":"Rondje"}]', 'oud blijft staan')
})

test('opslag: een nieuwe waarde wordt nooit overschreven, en twee keer draaien verandert niets', () => {
  const o = nepOpslag({ 'onverhard.routes': '[1]', 'paadjes.routes': '[1,2]' })
  assert.deepEqual(zetSleutelsOver(o), [])
  assert.equal(o.getItem('paadjes.routes'), '[1,2]')
  assert.deepEqual(zetSleutelsOver(o), [])
})

test('opslag: wat je na de overstap weggooit, komt niet terug uit de oude sleutel', () => {
  const o = nepOpslag({ 'nopaves.tocht.v1': '{"d":1}' })
  assert.deepEqual(zetSleutelsOver(o), ['nopaves.tocht.v1'])
  o.removeItem('paadjes.tocht.v1') // tocht gewist in Paadjes
  assert.deepEqual(zetSleutelsOver(o), [], 'tweede keer: niets')
  assert.equal(o.getItem('paadjes.tocht.v1'), null)
  assert.equal(lees(o, 'paadjes.tocht.v1'), null, 'ook lezen valt niet terug op de oude')
})

test('opslag: zonder werkende opslag geen fout, en lezen valt terug op de oude sleutel', () => {
  const kapot = { getItem: () => { throw new Error('geblokkeerd') }, setItem: () => { throw new Error('geblokkeerd') } }
  assert.deepEqual(zetSleutelsOver(kapot), [])
  assert.equal(lees(kapot, 'paadjes.routes'), null)
  const alleenOud = nepOpslag({ 'nopaves.log': '[]' })
  assert.equal(lees(alleenOud, 'paadjes.log'), '[]')
  for (const nieuw of Object.values(SLEUTELS)) assert.match(nieuw, /^paadjes\./)
})

test('opslag: offline tochten gaan mee naar de nieuwe cache', async () => {
  const winkels = new Map()
  const cache = () => { const m = new Map(); return { keys: async () => [...m.keys()], match: async (k) => m.get(k), put: async (k, v) => { m.set(k, v) } } }
  const nep = { has: async (n) => winkels.has(n), open: async (n) => { if (!winkels.has(n)) winkels.set(n, cache()); return winkels.get(n) } }
  const oud = await nep.open('nopaves-tochten')
  await oud.put('tocht-1', 'inhoud')
  const o = nepOpslag()
  assert.equal(await zetCachesOver(nep, o), 1)
  assert.equal(await (await nep.open('paadjes-tochten')).match('tocht-1'), 'inhoud')
  assert.equal(await zetCachesOver(nep, o), 0, 'tweede keer niets meer')
  // ook zonder vinkje (geen opslag) komt er niets dubbel
  assert.equal(await zetCachesOver(nep, null), 0)
  assert.equal(await zetCachesOver(undefined), 0)
})

test('thema: automatisch volgt het systeem, een eigen keuze gaat voor', () => {
  assert.equal(bepaalThema('auto'), 'veldboek')
  assert.equal(bepaalThema('auto', { donker: true }), 'bos')
  assert.equal(bepaalThema('auto', { donker: true, meerContrast: true }), 'zon')
  assert.equal(bepaalThema('heide', { donker: true, meerContrast: true }), 'heide')
  assert.equal(bepaalThema('onzin'), 'veldboek')
})

test('thema: kaart donker apart, Tent en Zon hun eigen kaart', () => {
  assert.equal(kaartVariant('veldboek'), 'licht')
  assert.equal(kaartVariant('bos'), 'donker')
  assert.equal(kaartVariant('veldboek', 'altijd'), 'donker')
  assert.equal(kaartVariant('bos', 'nooit'), 'licht')
  assert.equal(kaartVariant('tent', 'nooit'), 'nacht')
  assert.equal(kaartVariant('zon', 'altijd'), 'helder')
})

test('thema: keuze bewaren, en de keuze van Nopav.es telt mee', () => {
  assert.equal(leesThemaKeuze(nepOpslag()), 'auto')
  assert.equal(leesThemaKeuze(nepOpslag({ 'onverhard.thema': 'donker' })), 'bos')
  assert.equal(leesThemaKeuze(nepOpslag({ 'onverhard.thema': 'licht' })), 'veldboek')
  const o = nepOpslag({ 'onverhard.thema': 'donker' })
  zetThemaKeuze(o, 'duin')
  assert.equal(leesThemaKeuze(o), 'duin')
  assert.throws(() => zetThemaKeuze(o, 'roze'))
  assert.equal(leesKaartDonker(o), 'auto')
  zetKaartDonker(o, 'altijd')
  assert.equal(leesKaartDonker(o), 'altijd')
  assert.equal(THEMAS.length, 6)
})
