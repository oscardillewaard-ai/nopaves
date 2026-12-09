// Unit-tests voor public/kamperen/opmaak.js. Draaien: npm run test:kamperen
import test from 'node:test'
import assert from 'node:assert/strict'
import * as O from '../public/kamperen/opmaak.js'

test('getallen in Nederlandse notatie', () => {
  assert.equal(O.nl(1234.56, 1), '1.234,6')
  assert.equal(O.nl(12), '12')
  assert.equal(O.nl(-4.2, 0), '−4')
  assert.equal(O.nl(-0.04, 1), '0,0')
  assert.equal(O.kmTekst(21.43), '21,4 km')
  assert.equal(O.kmTekst(3), '3,0 km')
})

test('tijd in uren en minuten, afgerond op 5 minuten', () => {
  assert.equal(O.tijdTekst(245), '4 u 05 min')
  assert.equal(O.tijdTekst(40), '40 min')
  assert.equal(O.tijdTekst(118), '2 u')
  assert.equal(O.tijdTekst(2), '0 min')
})

test('escapen voor HTML en XML', () => {
  assert.equal(O.esc(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;')
  assert.equal(O.esc(null), '')
})

test('datums: schrikkeljaar, 29 februari, maand- en jaargrens', () => {
  assert.equal(O.isSchrikkeljaar(2028), true)
  assert.equal(O.isSchrikkeljaar(2100), false)
  assert.equal(O.isSchrikkeljaar(2000), true)
  assert.equal(O.plusDagen('2028-02-28', 1), '2028-02-29')
  assert.equal(O.plusDagen('2027-02-28', 1), '2027-03-01')
  assert.equal(O.plusDagen('2027-12-31', 1), '2028-01-01')
  assert.equal(O.plusDagen('2027-03-01', -1), '2027-02-28')
  assert.equal(O.dagenTussen('2028-02-27', '2028-03-01'), 3)
  assert.equal(O.dagenTussen('2027-10-30', '2027-10-31'), 1) // over de wintertijd: geen halve dagen
  assert.throws(() => O.leesDatum('2027-02-29'), RangeError)
  assert.throws(() => O.leesDatum('12-06-2027'), TypeError)
  assert.deepEqual(O.leesDatum(new Date(2027, 5, 12, 23, 30)), { j: 2027, m: 6, d: 12 })
  assert.equal(O.isoDatum(new Date(2027, 0, 5)), '2027-01-05')
})

test('datums als tekst in het Nederlands', () => {
  assert.equal(O.datumTekst('2027-06-12'), 'zaterdag 12 juni 2027')
  assert.equal(O.datumTekst('2027-06-12', { kort: true }), 'za 12 jun')
  assert.equal(O.datumTekst('2028-02-29', { jaar: false }), 'dinsdag 29 februari')
  assert.equal(O.bereikTekst('2027-06-12', '2027-06-14'), '12 – 14 juni 2027')
  assert.equal(O.bereikTekst('2027-06-30', '2027-07-02'), '30 juni – 2 juli 2027')
  assert.equal(O.bereikTekst('2027-12-30', '2028-01-02'), '30 december 2027 – 2 januari 2028')
  assert.equal(O.bereikTekst('2027-06-12', '2027-06-12'), '12 juni 2027')
})
