// Unit-tests van kamperen/winkels.js: openingstijden, feestdagen, winkels per dag (bevoorrading fase 1).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leesOpeningstijden, openOp, openTot, openTussen, feestdag, soortWinkel, winkelsDag, winkelRegel } from '../public/kamperen/winkels.js'
import { bevoorrading, droogsteStuk } from '../public/kamperen/waarschuwing.js'

const m = (hhmm) => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3)
// 7–13 juni 2027: een gewone week (ma 7 juni)
const MA = '2027-06-07'
const ZA = '2027-06-12'
const ZO = '2027-06-13'

test('leesOpeningstijden: gangbare vormen, de rest onbekend', () => {
  const oh = leesOpeningstijden('Mo-Fr 08:00-21:00; Sa 08:00-20:00; Su 10:00-18:00')
  assert.equal(openOp(oh, MA, m('20:30')), true)
  assert.equal(openOp(oh, ZA, m('20:30')), false)
  assert.equal(openOp(oh, ZO, m('09:30')), false)
  assert.equal(openTot(oh, ZO, m('12:00')), '18:00')
  // komma tussen regels, zoals vaak in Nederland
  const k = leesOpeningstijden('Mo-Sa 08:00-20:00, Su 09:00-18:00')
  assert.equal(openOp(k, ZO, m('10:00')), true)
  assert.equal(openOp(leesOpeningstijden('Mo-Sa 08:00-20:00; Su off'), ZO, m('12:00')), false)
  assert.equal(openOp(leesOpeningstijden('24/7'), ZO, m('03:00')), true)
  assert.equal(openOp(leesOpeningstijden('08:00-20:00'), ZO, m('12:00')), true)
  // over middernacht: de nacht erna telt mee
  assert.equal(openOp(leesOpeningstijden('Fr 18:00-02:00'), '2027-06-12', m('01:00')), true)
  assert.equal(openTot(leesOpeningstijden('Fr 18:00-02:00'), '2027-06-12', m('01:00')), '02:00')
  assert.equal(openTot(leesOpeningstijden('Fr 18:00-02:00'), '2027-06-11', m('23:00')), '02:00')
  // maanden, opmerkingen: liever onbekend dan gokken
  assert.equal(leesOpeningstijden('Jul-Aug Mo-Fr 08:00-20:00; Mo-Fr 08:00-19:00'), null)
  assert.equal(leesOpeningstijden('PH "unknown"; Mo-Sa 08:00-21:00'), null)
  assert.equal(leesOpeningstijden(null), null)
})

test('feestdagen: zonder PH-regel weten we het niet', () => {
  assert.equal(feestdag('2027-03-29'), 'Tweede Paasdag') // Pasen 2027 is 28 maart
  assert.equal(feestdag('2027-05-06'), 'Hemelvaartsdag')
  assert.equal(feestdag('2027-05-17'), 'Tweede Pinksterdag')
  assert.equal(feestdag('2025-04-26'), 'Koningsdag', '27 april 2025 is een zondag')
  assert.equal(feestdag(MA), null)
  assert.equal(openOp(leesOpeningstijden('Mo-Sa 08:00-20:00'), '2027-05-17', m('12:00')), null)
  assert.equal(openOp(leesOpeningstijden('Mo-Sa 08:00-20:00; PH off'), '2027-05-17', m('12:00')), false)
  assert.equal(openOp(leesOpeningstijden('Mo-Sa 08:00-20:00; PH 10:00-16:00'), '2027-05-17', m('12:00')), true)
})

test('openTussen: ergens open in een venster', () => {
  const oh = leesOpeningstijden('Mo-Sa 08:00-20:00')
  assert.deepEqual(openTussen(oh, MA, m('19:00'), m('21:00')).open, true)
  assert.deepEqual(openTussen(oh, MA, m('20:15'), m('21:00')), { open: false })
})

test('soortWinkel: supermarkt uit de laag, sub uit de graaf, anders de naam', () => {
  assert.equal(soortWinkel({ naam: 'x' }, { naam: 'AH' }), 'super')
  assert.equal(soortWinkel({ naam: 'x', sub: 'bakker' }), 'bakker')
  assert.equal(soortWinkel({ naam: 'Spar Oisterwijk' }), 'buurt')
  assert.equal(soortWinkel({ naam: 'Bakkerij Jansen' }), 'bakker')
  assert.equal(soortWinkel({ naam: '' }), 'klein')
})

const laag = {
  velden: ['lat', 'lon', 'osm', 'naam', 'opening_hours'],
  items: [
    [52.0, 5.0, 'node/1', 'Albert Heijn', 'Mo-Sa 08:00-20:00; Su off'],
    [52.1, 5.1, 'node/2', 'Jumbo', 'Mo-Su 08:00-21:00'],
  ],
}
const venster = { van: m('09:30'), tot: m('15:30') } // 20 km in 6 uur

test('winkelsDag: open als je er bent, en bij de slaapplek na aankomst', () => {
  const e = { datum: ZO, route: { km: 20, water: { punten: [{ soort: 'winkel', km: 10, naam: 'Albert Heijn', lat: 52.0002, lon: 5.0 }, { soort: 'winkel', km: 12, naam: 'Bakker Bart', lat: 52.05, lon: 5.05 }] } }, slaapplek: { coords: [52.105, 5.1] } }
  const w = winkelsDag(e, laag, { venster, vertrekMorgen: m('09:30') })
  assert.equal(w.langs[0].soort, 'super')
  assert.equal(w.langs[0].minuut, m('12:30'))
  assert.equal(w.langs[0].open, false, 'zondag dicht')
  assert.equal(w.langs[1].soort, 'bakker')
  assert.equal(w.bijNacht[0].naam, 'Jumbo')
  assert.equal(w.bijNacht[0].open, true)
  assert.equal(w.bijNacht[0].deel, 'avond')
  assert.equal(w.status, 'ja')
  assert.match(winkelRegel(w.langs[0]), /Albert Heijn: km 10, rond 12:30, dan dicht/)
  assert.match(winkelRegel(w.langs[1]), /Bakker Bart \(bakker\): km 12/)
  assert.match(winkelRegel(w.bijNacht[0], { bijNacht: true }), /Jumbo: 0,6 km van je slaapplek, open na aankomst, tot 21:00/)
})

test('winkelsDag: alleen een bakker telt niet, zonder datum is het misschien', () => {
  const e = { datum: MA, route: { km: 20, water: { punten: [{ soort: 'winkel', km: 12, naam: 'Bakker Bart', lat: 51.5, lon: 4.5 }] } } }
  assert.equal(winkelsDag(e, laag, { venster }).status, 'nee')
  const zonder = { route: { km: 20, water: { punten: [{ soort: 'winkel', km: 10, lat: 52.0002, lon: 5.0 }] } } }
  assert.equal(winkelsDag(zonder, laag, { venster }).status, 'misschien')
})

test('bevoorrading met winkels: dicht op zondag telt niet', () => {
  const dag = (status, dicht = false) => ({ route: { km: 18, water: { punten: [] } }, winkels: { status, langs: dicht ? [{ soort: 'super', open: false }] : [], bijNacht: [] } })
  const b = bevoorrading([dag('ja'), dag('nee', true), dag('nee'), dag('nee'), dag('ja')])
  assert.match(b.tekst, /dag 2, 3 en 4 \(de winkels langs de route zijn dicht als je er bent\)/)
  assert.equal(bevoorrading([dag('ja'), dag('misschien'), dag('nee'), dag('nee'), dag('ja')]), null, 'misschien telt als winkel')
})

test('droogsteStuk: toilet en tankstation zijn geen waterpunt', () => {
  const d = droogsteStuk({ km: 30, water: { punten: [{ km: 10, soort: 'toilet' }, { km: 15, soort: 'tank' }, { km: 20, soort: 'horeca' }] } })
  assert.equal(Math.round(d.km), 20)
})
