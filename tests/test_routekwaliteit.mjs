// De routekwaliteitslus (docs/ROUTEKWALITEIT-LUS.md): gidsscore, set maken, verkenner en de ratel. Zonder
// netwerk en zonder graaf.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gidsscore, schaal, lengteAfwijking, vormStraf, DELEN } from '../tools/routekwaliteit/score.mjs'
import { toeval, vereenvoudig, inGebied } from '../tools/routekwaliteit/maakset.mjs'
import { ratel, cijfers, prioriteit } from '../tools/routekwaliteit/tabel.mjs'
import { kiesVondsten } from '../tools/routekwaliteit/promoveer.mjs'

const rapport = (o = {}) => ({ loopKm: 18, natuur: 0.85, bebouwd: 0, straten: 0, verhard: 0.05, drukKm: 0, omwegFactor: 1.3, uitstulpingen: [], ...o })

test('gidsscore: een route door de natuur van 18 km scoort 100', () => {
  assert.equal(gidsscore(rapport()).score, 100)
})

test('gidsscore: de gewichten tellen op tot 100', () => {
  assert.equal(Object.values(DELEN).reduce((s, [g]) => s + g, 0), 100)
})

test('gidsscore: minder natuur, meer verhard en bebouwing kosten punten, in die volgorde van gewicht', () => {
  const natuur = gidsscore(rapport({ natuur: 0.1 })).score
  const verhard = gidsscore(rapport({ verhard: 0.6 })).score
  const bebouwd = gidsscore(rapport({ bebouwd: 0.2, straten: 0.15 })).score
  assert.equal(natuur, 65)
  assert.equal(verhard, 80)
  assert.equal(bebouwd, 85)
})

test('gidsscore: zonder natuurmaat schaalt hij naar 100 en zegt hij wat ontbreekt', () => {
  const g = gidsscore(rapport({ natuur: null }))
  assert.equal(g.score, 100)
  assert.deepEqual(g.ontbreekt, ['natuur'])
})

test('gidsscore: lengte tegen het dagdoel, het rondje en de band van de gids', () => {
  assert.equal(lengteAfwijking(20, { doelKm: 20 }), 0)
  assert.ok(Math.abs(lengteAfwijking(26, { doelKm: 20 }) - 0.3) < 1e-9)
  assert.equal(lengteAfwijking(16, { doelKm: 20 }), 0) // korter mag tot 75%
  assert.ok(Math.abs(lengteAfwijking(12, { rondjeKm: 10 }) - 0.2) < 1e-9)
  assert.equal(lengteAfwijking(18), 0)
  assert.ok(lengteAfwijking(30) > 0.3)
  assert.equal(gidsscore(rapport({ loopKm: 40 }), { vrijeLengte: true }).score, 100)
})

test('gidsscore: heen en weer en een boog kosten vormpunten; bij een rondje telt pas meer dan 150 m', () => {
  assert.equal(vormStraf(rapport()), 0)
  assert.equal(vormStraf(rapport({ uitstulpingen: [{ lengteM: 200 }] })), 0.5)
  assert.equal(vormStraf(rapport({ uitstulpingen: [{ lengteM: 200 }] }), { rondje: true }), 0.125)
  assert.ok(vormStraf(rapport({ omwegFactor: 2.2 })) === 1)
  assert.equal(schaal(0.45, 0.8, 0.1), 0.5)
})

test('set: de toevalsgenerator is herhaalbaar per seed', () => {
  const a = toeval('NL3000401')
  const b = toeval('NL3000401')
  const c = toeval('NL3000402')
  const x = [a(), a(), a()]
  assert.deepEqual(x, [b(), b(), b()])
  assert.notDeepEqual(x, [c(), c(), c()])
})

test('set: vereenvoudigen houdt een gesloten ring heel, en inGebied werkt op [lat, lon]', () => {
  const ring = []
  for (let i = 0; i <= 360; i += 5) ring.push([5 + 0.02 * Math.cos((i * Math.PI) / 180), 52 + 0.02 * Math.sin((i * Math.PI) / 180)]) // [lon, lat]
  const v = vereenvoudig(ring, 50)
  assert.ok(v.length >= 8 && v.length < ring.length, `${v.length} punten`)
  assert.ok(inGebied([52, 5], [v]))
  assert.ok(!inGebied([52.05, 5], [v]))
})

const u = (o) => ({ id: 'x', deel: 'oefen', soort: 'rondje', score: 80, natuur: 0.6, oordeel: 'goed', router: 'nopave', natuurGat: 0, ...o })

test('ratel: groen bij gelijk of beter, rood bij een lagere score, meer fouten of meer BRouter', () => {
  const voor = [u({ id: 'a' }), u({ id: 'b', score: 60 }), u({ id: 'c', deel: 'controle' })]
  assert.deepEqual(ratel(voor, voor), [])
  assert.deepEqual(ratel(voor, [u({ id: 'a', score: 90 }), u({ id: 'b', score: 60 }), u({ id: 'c', deel: 'controle' })]), [])
  assert.equal(ratel(voor, [u({ id: 'a', score: 50 }), u({ id: 'b', score: 50 }), u({ id: 'c', deel: 'controle' })]).length, 1)
  assert.equal(ratel(voor, [u({ id: 'a' }), u({ id: 'b', score: 60 }), u({ id: 'c', deel: 'controle', router: 'brouter' })]).length, 1)
})

test('ratel: vergelijkt alleen gevallen die in beide runs zitten (de vaste set groeit)', () => {
  const voor = [u({ id: 'a' })]
  const na = [u({ id: 'a' }), u({ id: 'nieuw', score: 10, oordeel: 'fout' })]
  assert.deepEqual(ratel(voor, na), [])
})

test('prioriteit: een natuurgat weegt zwaarder dan een lage score in een polder', () => {
  const polder = u({ score: 30, natuur: 0, natuurGat: 0 })
  const langs = u({ score: 60, natuur: 0.3, natuurGat: 0.3 })
  assert.ok(prioriteit(langs) > prioriteit(polder))
  assert.equal(cijfers([polder, langs]).groteGaten, 1)
})

test('promoveren: alleen echte vondsten, de grootste winst eerst', () => {
  const lijst = [u({ id: 'goed' }), u({ id: 'gat', natuurGat: 0.3 }), u({ id: 'br', router: 'brouter' }), u({ id: 'weg', fout: 'Geen route gevonden' })]
  assert.deepEqual(kiesVondsten(lijst, 5).map((x) => x.id), ['weg', 'gat', 'br'])
})

import { advies, tochtScore, laatsteVersie } from '../tools/routekwaliteit/tochten.mjs'

test('tochten: vernieuwen pas bij echte winst, nooit bij een nieuwe fout of een lagere score', () => {
  assert.equal(advies({ oud: 70, nieuw: 74 }), 'vernieuwen')
  assert.equal(advies({ oud: 70, nieuw: 72 }), 'houden')
  assert.equal(advies({ oud: 70, nieuw: 69 }), 'slechter')
  assert.equal(advies({ oud: 70, nieuw: 80, oudeFouten: 0, nieuweFouten: 1 }), 'slechter')
  assert.equal(advies({ oud: 70, nieuw: 80, plekWeg: true }), 'slaapplek weg')
  assert.equal(advies({ oud: null, nieuw: 80 }), 'houden')
})

test('tochten: een slechte dag telt zwaar mee in de score van de tocht', () => {
  assert.equal(tochtScore([90, 90, 90]), 90)
  assert.equal(tochtScore([95, 95, 40]), 55)
  assert.equal(tochtScore([]), null)
  assert.equal(laatsteVersie('/bestaat/niet'), null)
})
