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

import { advies, adviesLijnen, tochtScore, laatsteVersie } from '../tools/routekwaliteit/tochten.mjs'

test('tochten: vernieuwen pas bij echte winst, nooit bij een nieuwe fout of een lagere score', () => {
  assert.equal(advies({ oud: 70, nieuw: 74 }), 'vernieuwen')
  assert.equal(advies({ oud: 70, nieuw: 72 }), 'houden')
  assert.equal(advies({ oud: 70, nieuw: 69 }), 'slechter')
  assert.equal(advies({ oud: 70, nieuw: 80, oudeFouten: 0, nieuweFouten: 1 }), 'slechter')
  assert.equal(advies({ oud: 70, nieuw: 80, plekWeg: true }), 'slaapplek weg')
  assert.equal(advies({ oud: null, nieuw: 80 }), 'houden')
})

test('tochten: met een andere meetlat beslissen de lijnen zelf, niet de oude score', () => {
  const d = (natuur, onverhard) => ({ natuur, onverhard })
  // bijna gelijke lijnen: houden, ook al zou de score met de nieuwe meetlat veel hoger uitvallen
  assert.equal(adviesLijnen([d(0.76, 0.75)], [d(0.765, 0.75)]), 'houden')
  assert.equal(adviesLijnen([d(0.65, 0.86)], [d(0.69, 0.86)]), 'vernieuwen')
  assert.equal(adviesLijnen([d(0.83, 0.81)], [d(0.76, 0.80)]), 'slechter')
  // meer natuur maar minder onverhard: geen vervanging
  assert.equal(adviesLijnen([d(0.71, 0.85)], [d(0.76, 0.835)]), 'houden')
  assert.equal(adviesLijnen([d(0.7, 0.8)], [null]), 'slechter')
  assert.equal(adviesLijnen([d(null, 0.8)], [d(0.7, 0.8)]), null)
  assert.equal(adviesLijnen([d(0.7, 0.8)], [d(0.8, 0.9)], { plekWeg: true }), 'slaapplek weg')
})

test('tochten: een slechte dag telt zwaar mee in de score van de tocht', () => {
  assert.equal(tochtScore([90, 90, 90]), 90)
  assert.equal(tochtScore([95, 95, 40]), 55)
  assert.equal(tochtScore([]), null)
  assert.equal(laatsteVersie('/bestaat/niet'), null)
})

// --- referentie en keurstapel ---
import { geldig } from '../tools/routekwaliteit/referentie.mjs'
import { kiesParen, kiesLos, cijfers as keurCijfers } from '../tools/routekwaliteit/stapel.mjs'

test('referentie: een rondje mag hoogstens 15% van de gevraagde lengte afwijken', () => {
  const o = { soort: 'rondje', rondjeKm: 10, drukKm: 0 }
  assert.equal(geldig(rapport({ loopKm: 11.4 }), o), true)
  assert.equal(geldig(rapport({ loopKm: 11.6 }), o), false)
})

test('referentie: een etappe mag niet veel langer dan de route of hemelsbreed, en niet heen en weer of drukker', () => {
  const o = { soort: 'etappe', routeKm: 15, hemelsKm: 12, doelKm: null, drukKm: 0.2 }
  assert.equal(geldig(rapport({ loopKm: 17 }), o), true)
  assert.equal(geldig(rapport({ loopKm: 17.5 }), o), false) // > 15 × 1,15
  assert.equal(geldig(rapport({ loopKm: 16, uitstulpingen: [{ lengteM: 200 }] }), o), false)
  assert.equal(geldig(rapport({ loopKm: 16, drukKm: 0.6 }), o), false)
  assert.equal(geldig(rapport({ loopKm: 16, drukKm: 0.4 }), o), true)
})

const lijn = (id, eigen, ref, extra = {}) => ({ geval: { id }, eigen: { natuur: eigen }, ref: { natuur: ref, eigen: false, coords: [[0, 0]], ...extra } })

test('keurstapel: paren alleen bij minstens 5 punt natuurverschil, grootste eerst', () => {
  const l = [lijn('a', 0.2, 0.22), lijn('b', 0.2, 0.3), lijn('c', 0.1, 0.4), lijn('d', 0.1, 0.5, { eigen: true })]
  assert.deepEqual(kiesParen(l, 5).map((x) => x.geval.id), ['c', 'b'])
  assert.deepEqual(kiesParen(l, 1).map((x) => x.geval.id), ['c'])
})

test('keurstapel: losse routes vooral uit het grijze midden, zonder tochten, vast per zaad', () => {
  const g = (i, score, soort = 'rondje') => ({ geval: { id: `g${i}`, soort }, uitslag: { score, coords: [[0, 0]] } })
  const alle = [...Array.from({ length: 40 }, (_, i) => g(i, i * 2.5)), g(99, 50, 'tocht')]
  const los = kiesLos(alle, 9, 'z')
  assert.equal(los.length, 9)
  assert.ok(!los.some((x) => x.geval.soort === 'tocht'))
  assert.equal(los.filter((x) => x.uitslag.score >= 35 && x.uitslag.score <= 70).length, 6)
  assert.deepEqual(kiesLos(alle, 9, 'z').map((x) => x.geval.id), los.map((x) => x.geval.id))
})

test('keurstapel: cijfers in procenten en hele kilometers met één decimaal', () => {
  assert.deepEqual(keurCijfers({ km: 12.345, natuur: 0.456, verhard: 0.2, drukKm: 0.04, score: 61.6 }), { km: 12.3, natuur: 46, onverhard: 80, drukKm: 0, score: 62 })
})

// --- de ruime natuurmaat (meetlat) ---
import { natuurLangs } from '../public/kamperen/natuur.js'

test('ruime natuurmaat: open duin in een Natura 2000-gebied telt, een natuurgebied over weilanden niet', async () => {
  const vierkant = (z, w, n, o) => [[[z, w], [z, o], [n, o], [n, w], [z, w]].map(([lat, lon]) => ({ lat, lon }))]
  const gebied = { type: 'park', klasse: 'Natura 2000-gebied', naam: 'Duin', ringen: vierkant(52.0, 4.0, 52.1, 4.1) }
  const wei = { type: 'landbouw', klasse: 'meadow', ringen: vierkant(52.0, 4.05, 52.1, 4.1) }
  const lijn = Array.from({ length: 21 }, (_, i) => [52.05, 4.0 + i * 0.005]) // west de helft duin, oost de helft wei
  const haal = async () => [gebied, wei]
  const smal = await natuurLangs(lijn, haal, { zoom: 14 })
  const ruim = await natuurLangs(lijn, haal, { zoom: 14, ruim: true })
  assert.equal(smal.natuur, 0) // 'Natura 2000-gebied' telde niet
  assert.ok(ruim.natuur > 0.4 && ruim.natuur < 0.6, `ruim ${ruim.natuur}`)
})

// --- het raster van de router telt natuur zoals de meetlat (ronde 3) ---
import { natuurRaster } from '../public/kamperen/natuur.js'

test('router-raster ruim: open duin in een Natura 2000-gebied is natuur, het weiland erin niet', async () => {
  const vierkant = (z, w, n, o) => [[[z, w], [z, o], [n, o], [n, w], [z, w]].map(([lat, lon]) => ({ lat, lon }))]
  const gebied = { type: 'park', klasse: 'Natura 2000-gebied', naam: 'Duin', ringen: vierkant(52.0, 4.0, 52.1, 4.1) }
  const wei = { type: 'landbouw', klasse: 'meadow', ringen: vierkant(52.0, 4.05, 52.1, 4.1) }
  const dorp = { type: 'bebouwd', ringen: vierkant(52.0, 4.2, 52.1, 4.3) }
  const haal = async () => [gebied, wei, dorp]
  const vak = [52.04, 4.01, 52.06, 4.25]
  const smal = await natuurRaster(vak, haal)
  const ruim = await natuurRaster(vak, haal, { ruim: true })
  assert.equal(smal.soort([52.05, 4.02]), null) // de oude maat: 'Natura 2000-gebied' telde niet
  assert.equal(ruim.soort([52.05, 4.02]), 'natuur')
  assert.equal(ruim.soort([52.05, 4.07]), null) // weiland in het gebied
  assert.equal(ruim.soort([52.05, 4.25]), 'bebouwd')
  assert.equal(ruim.gebieden().length, 0) // de groene omweg ziet alleen echte natuurgebieden, zoals eerst
})

// --- ronde 4: raakpunten (lusjes en achtjes) en water buiten het natuuraanbod ---
import { raakpunten } from '../public/kamperen/kwaliteit.js'

test('raakpunten: een acht telt één keer, een gewoon rondje en heen en weer niet', () => {
  const m = 1 / 111320
  const lo = 1 / 68500
  const lijn = (pts) => pts.map(([x, y]) => [52 + y * m, 5 + x * lo])
  const vul = (pts, stap = 20) => {
    const uit = [pts[0]]
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]]
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / stap)
      for (let k = 1; k <= n; k++) uit.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])
    }
    return uit
  }
  const rondje = vul([[0, 0], [1000, 0], [1000, 1000], [0, 1000], [0, 0]])
  // een acht: door het midden (500, 1000) twee keer, haaks
  const acht = vul([[0, 0], [500, 0], [500, 2000], [1000, 2000], [1000, 1000], [0, 1000], [0, 0]])
  const heenWeer = vul([[0, 0], [1000, 0], [1000, 600], [1500, 600], [1000, 600], [1000, 1000], [0, 1000], [0, 0]])
  assert.equal(raakpunten(lijn(rondje)), 0)
  assert.equal(raakpunten(lijn(acht)), 1)
  assert.equal(raakpunten(lijn(heenWeer)), 0)
})

test('natuurRaster met water: zee telt als water, niet als natuur', async () => {
  const vierkant = (z, w, n, o) => [[[z, w], [z, o], [n, o], [n, w], [z, w]].map(([lat, lon]) => ({ lat, lon }))]
  const wad = { type: 'park', klasse: 'protected_area', naam: 'Waddenzee', ringen: vierkant(53.0, 5.0, 53.2, 5.4) }
  const zee = { type: 'water', klasse: 'ocean', ringen: vierkant(53.1, 5.0, 53.2, 5.4) }
  const r = await natuurRaster([53.05, 5.1, 53.15, 5.3], async () => [wad, zee], { water: true })
  assert.equal(r.soort([53.15, 5.2]), 'water')
  assert.equal(r.soort([53.05, 5.2]), 'natuur')
  const zonder = await natuurRaster([53.05, 5.1, 53.15, 5.3], async () => [wad, zee])
  assert.equal(zonder.soort([53.15, 5.2]), 'natuur') // zoals de app het kent: ongewijzigd
})

// --- ronde 7: aandeel asfaltstraat in een traject ---
import { stratenAandeel } from '../public/bronnen.js'

test('stratenAandeel: woonstraat telt, onverharde landweg en bospad niet', () => {
  const coords = [[5, 52], [5.001, 52], [5.002, 52], [5.003, 52], [5.004, 52]]
  const segs = [[0, 1, 'highway=residential'], [1, 2, 'highway=unclassified surface=gravel'], [2, 4, 'highway=path']]
  const a = stratenAandeel({ coords, segs })
  assert.ok(Math.abs(a - 0.25) < 0.01, `aandeel ${a}`)
  assert.equal(stratenAandeel({ coords: [], segs: [] }), 0)
})

// --- ronde 9: een wijk (place=suburb) is geen bebouwing ---
test('wijk telt in de meetlat niet als bebouwd, een woonwijk wel; de router telt hem nog mee', async () => {
  const vierkant = (z, w, n, o) => [[[z, w], [z, o], [n, o], [n, w], [z, w]].map(([lat, lon]) => ({ lat, lon }))]
  const gebied = { type: 'park', klasse: 'Natura 2000-gebied', naam: 'Veluwe', ringen: vierkant(52.0, 5.8, 52.1, 6.0) }
  const wijk = { type: 'bebouwd', klasse: 'suburb', ringen: vierkant(52.0, 5.8, 52.1, 5.9) }
  const woonwijk = { type: 'bebouwd', klasse: 'residential', ringen: vierkant(52.0, 6.0, 52.1, 6.1) }
  const haal = async () => [gebied, wijk, woonwijk]
  const lijn = Array.from({ length: 21 }, (_, i) => [52.05, 5.8 + i * 0.005]) // in de wijk, dan in het gebied
  const nu = await natuurLangs(lijn, haal, { zoom: 14, ruim: true })
  const oud = await natuurLangs(lijn, haal, { zoom: 14, ruim: true, wijken: true })
  assert.equal(nu.bebouwd, 0)
  assert.ok(nu.natuur > 0.95, `natuur ${nu.natuur}`)
  assert.ok(oud.bebouwd > 0.4, `oud ${oud.bebouwd}`)
  const r = await natuurRaster([52.04, 5.81, 52.06, 6.05], haal, { ruim: true, wijken: false })
  assert.equal(r.soort([52.05, 5.85]), 'natuur')
  assert.equal(r.soort([52.05, 6.05]), 'bebouwd')
  const router = await natuurRaster([52.04, 5.81, 52.06, 6.05], haal, { ruim: true }) // de router: ongewijzigd
  assert.equal(router.soort([52.05, 5.85]), 'bebouwd')
})

// --- ronde 10: vorm van een rondje ---
import { lusVorm } from '../public/bronnen.js'

test('lusVorm: cirkel bijna 1, vierkant 0,79, smalle lus laag', () => {
  const k = Math.cos((52 * Math.PI) / 180)
  const lijn = (pts) => pts.map(([x, y]) => [5 + x / k, 52 + y]) // [lon, lat], x en y in graden noord
  const cirkel = lijn(Array.from({ length: 72 }, (_, i) => [0.01 * Math.cos((i * Math.PI) / 36), 0.01 * Math.sin((i * Math.PI) / 36)]))
  const vierkant = lijn([[0, 0], [0.01, 0], [0.01, 0.01], [0, 0.01]])
  const smal = lijn([[0, 0], [0.05, 0], [0.05, 0.002], [0, 0.002]])
  assert.ok(lusVorm(cirkel) > 0.99, `cirkel ${lusVorm(cirkel)}`)
  assert.ok(Math.abs(lusVorm(vierkant) - Math.PI / 4) < 0.01, `vierkant ${lusVorm(vierkant)}`)
  assert.ok(lusVorm(smal) < 0.15, `smal ${lusVorm(smal)}`)
})

// --- ronde 12: een boog die de kortste looproute ook maakt, is geen fout ---
import { rapport as kwaliteitRapport } from '../public/kamperen/kwaliteit.js'

test('omweg: 2,5× hemelsbreed is een fout, tenzij de kortste looproute ook zo lang is', () => {
  const van = [52, 5]
  const naar = [52, 5 + 4 / 68.5] // 4 km oost
  const lijn = [van, [52.05, 5.02], [52.05, 5.04], naar]
  const route = { coords: lijn, km: 10, stukken: [] }
  const zonder = kwaliteitRapport(route, { van, naar })
  assert.ok(zonder.fouten.some((f) => f.code === 'omweg'))
  const metKort = kwaliteitRapport(route, { van, naar, kortKm: 9.5 }) // over het water kan niet: kortste is 9,5 km
  assert.ok(!metKort.fouten.some((f) => f.code === 'omweg'))
  assert.ok(metKort.omwegVermijdbaar < 1.4, `vermijdbaar ${metKort.omwegVermijdbaar}`)
  const nodeloos = kwaliteitRapport(route, { van, naar, kortKm: 5 }) // de kortste is gewoon 5 km
  assert.ok(nodeloos.fouten.some((f) => f.code === 'omweg'))
})
