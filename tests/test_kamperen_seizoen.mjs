// Unit-tests voor public/kamperen/seizoen.js. Draaien: npm run test:kamperen
import test from 'node:test'
import assert from 'node:assert/strict'
import { helejaar, leesPeriode, nachtenStatus, openOp, openTijdens, periodeTekst } from '../public/kamperen/seizoen.js'

test('dataset "dd/mm - dd/mm": grenzen tellen mee, buiten het seizoen is dicht', () => {
  assert.equal(openOp('15/03 - 31/10', '2027-03-14'), 'dicht')
  assert.equal(openOp('15/03 - 31/10', '2027-03-15'), 'open')
  assert.equal(openOp('15/03 - 31/10', '2027-10-31'), 'open')
  assert.equal(openOp('15/03 - 31/10', '2027-11-01'), 'dicht')
  assert.equal(openOp('1/4 – 30/9', '2027-06-01'), 'open') // zonder voorloopnul en met een gedachtestreep
  assert.equal(openOp('15/03/2027 - 31/10/2027', '2027-04-01'), 'open') // jaartal genegeerd
  assert.equal(leesPeriode('15/03 - 31/10').bron, 'dataset')
})

test('leeg is onbekend, "01/01 - 31/12" is het hele jaar', () => {
  for (const leeg of ['', '   ', null, undefined]) assert.equal(openOp(leeg, '2027-07-01'), 'onbekend')
  assert.equal(leesPeriode('').soort, 'onbekend')
  assert.equal(openOp('01/01 - 31/12', '2028-02-29'), 'open')
  assert.equal(helejaar('01/01 - 31/12'), true)
  assert.equal(helejaar('01/01 - 30/06, 01/07 - 31/12'), true) // samen het hele jaar
  assert.equal(helejaar('15/03 - 31/10'), false)
  assert.equal(helejaar(''), false)
  assert.equal(helejaar('hele jaar'), true)
})

test('periodes over de jaargrens (01/11 - 31/03)', () => {
  assert.equal(openOp('01/11 - 31/03', '2027-12-31'), 'open')
  assert.equal(openOp('01/11 - 31/03', '2028-01-01'), 'open')
  assert.equal(openOp('01/11 - 31/03', '2028-03-31'), 'open')
  assert.equal(openOp('01/11 - 31/03', '2028-04-01'), 'dicht')
  assert.equal(openOp('01/11 - 31/03', '2027-10-31'), 'dicht')
  assert.equal(openTijdens('01/11 - 31/03', '2027-12-30', '2028-01-02'), 'open')
})

test('schrikkeljaar en 29/02', () => {
  assert.equal(openOp('01/11 - 31/03', '2028-02-29'), 'open')
  assert.equal(openOp('01/03 - 31/10', '2028-02-29'), 'dicht')
  assert.equal(openOp('Nov-Feb', '2028-02-29'), 'open') // maand zonder dag: tot het eind, ook in een schrikkeljaar
  assert.equal(openOp('01/11 - 28/02', '2028-02-29'), 'dicht') // expliciete einddatum telt letterlijk
  assert.equal(openOp('01/11 - 29/02', '2027-02-28'), 'open') // 29/02 als einde werkt ook in een gewoon jaar
  assert.equal(openOp('29/02 - 31/10', '2027-03-01'), 'open')
  assert.equal(openOp('Mar 1-Oct 31', '2028-02-29'), 'dicht')
  assert.throws(() => openOp('01/01 - 31/12', '2027-02-29'), RangeError) // bestaat niet
  assert.equal(leesPeriode('31/02 - 31/10').soort, 'onbekend') // onleesbaar = onbekend, niet verzonnen
})

test('OSM opening_hours: seizoensdeel', () => {
  assert.equal(openOp('Apr-Oct', '2027-04-01'), 'open')
  assert.equal(openOp('Apr-Oct', '2027-10-31'), 'open')
  assert.equal(openOp('Apr-Oct', '2027-03-31'), 'dicht')
  assert.equal(openOp('Mar 15-Oct 31', '2027-03-14'), 'dicht')
  assert.equal(openOp('Mar 15-Oct 31', '2027-03-15'), 'open')
  assert.equal(openOp('Apr 01-Sep 30: Mo-Su 08:00-22:00', '2027-09-30'), 'open')
  assert.equal(openOp('Apr 01-Sep 30: Mo-Su 08:00-22:00', '2027-10-01'), 'dicht')
  assert.equal(openOp('Apr-Oct 08:00-22:00', '2027-04-02'), 'open') // het uur is geen dag
  assert.equal(openOp('2027 Apr-Oct', '2027-05-01'), 'open')
  assert.equal(openOp('Jun 15', '2027-06-15'), 'open')
  assert.equal(openOp('Jun 15', '2027-06-16'), 'dicht')
  assert.equal(openOp('Jun-Sep 15', '2027-09-15'), 'open')
  assert.equal(openOp('Jun-Sep 15', '2027-09-16'), 'dicht')
  assert.equal(leesPeriode('Apr-Oct').bron, 'osm')
})

test('OSM: off, 24/7, regels zonder maanden en latere regels die voorgaan', () => {
  assert.equal(openOp('off', '2027-07-01'), 'dicht')
  assert.equal(openOp('closed', '2027-07-01'), 'dicht')
  assert.equal(openOp('24/7', '2027-07-01'), 'open')
  assert.equal(helejaar('24/7'), true)
  assert.equal(openOp('Mo-Su 08:00-18:00', '2027-07-01'), 'onbekend') // receptietijden zeggen niets over het seizoen
  assert.equal(openOp('Apr-Oct Mo-Su 08:00-20:00; Nov-Mar off', '2027-12-01'), 'dicht')
  assert.equal(openOp('Apr-Oct 08:00-20:00; Aug off', '2027-08-10'), 'dicht')
  assert.equal(openOp('Apr-Oct 08:00-20:00; Aug off', '2027-09-10'), 'open')
  assert.equal(openOp('Jan-Dec 08:00-20:00; Dec 24-26 off', '2027-12-25'), 'dicht')
  assert.equal(openOp('Jan-Dec 08:00-20:00; Dec 24-26 off', '2027-12-27'), 'open')
  assert.equal(openOp('Nov-Mar off', '2027-12-01'), 'dicht')
  assert.equal(openOp('Nov-Mar off', '2027-07-01'), 'onbekend') // alleen "dicht" bekend: de rest weten we niet
  assert.equal(openOp('Mo-Fr 09:00-17:00; Jul-Aug Mo-Su 08:00-22:00', '2027-07-15'), 'open')
  // naast een seizoen ook een regel zonder maanden: buiten het seizoen weten we het niet zeker
  assert.equal(openOp('Mo-Fr 09:00-17:00; Jul-Aug Mo-Su 08:00-22:00', '2027-06-15'), 'onbekend')
  assert.equal(openOp('Apr-Oct 08:00-20:00; PH off', '2027-12-01'), 'dicht') // PH off maakt het niet vaag
})

test('alle nachten van een reeks', () => {
  assert.equal(openTijdens('15/03 - 31/10', '2027-10-29', '2027-10-31'), 'open')
  assert.equal(openTijdens('15/03 - 31/10', '2027-10-30', '2027-11-01'), 'dicht')
  assert.equal(openTijdens('', '2027-07-01', '2027-07-03'), 'onbekend')
  assert.equal(openTijdens('Nov-Mar off', '2027-10-30', '2027-11-01'), 'dicht')
  assert.equal(openTijdens('15/03 - 31/10', '2027-07-01'), 'open') // één nacht
  assert.deepEqual(nachtenStatus('15/03 - 31/10', '2027-10-31', '2027-11-01'), [
    { datum: '2027-10-31', status: 'open' },
    { datum: '2027-11-01', status: 'dicht' },
  ])
  assert.equal(nachtenStatus('', '2028-02-28', '2028-03-01').length, 3)
  assert.throws(() => openTijdens('Apr-Oct', '2027-07-03', '2027-07-01'), RangeError)
})

test('een Date telt als kalenderdag; een gelezen Periode mag ook', () => {
  const p = leesPeriode('15/03 - 31/10')
  assert.equal(leesPeriode(p), p)
  assert.equal(openOp(p, new Date(2027, 2, 15, 0, 5)), 'open')
  assert.equal(openOp(p, new Date(2027, 2, 14, 23, 55)), 'dicht')
})

test('periode als leesbare tekst', () => {
  assert.equal(periodeTekst('15/03 - 31/10'), 'open 15 maart – 31 oktober')
  assert.equal(periodeTekst('01/04 - 30/06; 01/09 - 31/10'), 'open 1 april – 30 juni en 1 september – 31 oktober')
  assert.equal(periodeTekst('24/7'), 'het hele jaar open')
  assert.equal(periodeTekst('off'), 'dicht')
  assert.equal(periodeTekst(null), 'openingsperiode onbekend')
  assert.equal(periodeTekst('Apr-Oct; Aug off'), 'open 1 april – 31 oktober; dicht 1 augustus – 31 augustus')
  assert.equal(periodeTekst('Jun 15'), 'open 15 juni')
})
