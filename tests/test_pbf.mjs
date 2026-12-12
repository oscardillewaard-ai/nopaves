// A3: POI-lagen en veerponten uit het OSM-extract, en de zeeblokken (tools/graaf). Draaien: npm run test:pbf
// Deel 1 (alleen node): veer-tags, de vlag VEER in een blok en de kosten in de vooraf bewerkte graaf, zeeblokken
// in samenvoeg.mjs, POI-bestanden in het manifest en de hash-controle (controleer.mjs).
// Deel 2 (python3 met pyosmium): een klein test-PBF (tests/maak_test_pbf.py) door poi_pbf.py, wegtegels.py en
// bron_pbf.py -> bouw.mjs (laadElementen) -> graaf.js bouwGraaf. Zonder pyosmium overgeslagen, behalve in CI.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as K from '../public/kern.js'
import * as G from '../public/graaf.js'
import * as T from '../public/osmtegels.js'
import { leesBlok, bouwVoorafGraaf, VLAG, ONBEKEND_H } from '../public/blokgraaf.js'
import { schrijfBlok } from '../tools/graaf/schrijf.mjs'
import { tagsVanOsm } from '../tools/graaf/osmtags.mjs'
import { laadElementen, veerStuk, VEER_OORDEEL } from '../tools/graaf/bouw.mjs'
import { segMeetpunten } from '../tools/graaf/nodig.mjs'
import { leesPoly, voegSamen, zeeBlokken, voegPoiToe, poiMetVoorvoegsel, leesWegtegels } from '../tools/graaf/samenvoeg.mjs'
import { controleer } from '../tools/graaf/controleer.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const GRAAF = path.join(HIER, '../tools/graaf')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nopaves-pbf-'))
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }))

// ---------- deel 1 ----------
test('veer-tags: highway=ferry met foot, duur en seizoen door osmtags', () => {
  assert.deepEqual(tagsVanOsm({ highway: 'ferry', route: 'ferry', foot: 'yes', bicycle: 'yes', duration: '00:05', seasonal: 'no', opening_hours: 'Mo-Su 07:00-19:00' }),
    { highway: 'ferry', foot: 'yes', duration: '00:05' })
  assert.deepEqual(tagsVanOsm({ highway: 'ferry', seasonal: 'summer' }), { highway: 'ferry', seasonal: 'summer' })
  assert.deepEqual(tagsVanOsm({ highway: 'path', surface: 'sand' }), { highway: 'path', surface: 'unpaved' }) // gewone weg ongewijzigd
})

/** Een blok met een pad (0 -> 1) en een pont (1 -> 2). */
function veerBlok() {
  const p = [[52.0, 4.3], [52.01, 4.3], [52.01, 4.303]]
  return {
    blok: [2096, 1352], lat: Int32Array.from(p, (q) => Math.round(q[0] * 1e7)), lon: Int32Array.from(p, (q) => Math.round(q[1] * 1e7)),
    hoogte: Int16Array.from([10, 12, ONBEKEND_H]), van: [0, 1], naar: [1, 2], tag: [0, 1], klasse: [0, 4], vlag: [VLAG.PAADJE, VLAG.VEER],
    op: [2, 0], af: [0, 0], osm: [100, 103], rleN: [[3], [41]], rleOordeel: [[0], [1]], extra: [[11], []], rand: [], buren: [],
    tags: ['highway=path surface=unpaved', 'highway=ferry foot=yes'],
    oordelen: [[0, 'zand', 'wegdeel', 0], [4, VEER_OORDEEL.uitleg, VEER_OORDEEL.bron, 0]], pois: [],
  }
}

test('blok: vlag VEER (32) past zonder breuk in NPG1, en een veerstuk kost 2x zijn lengte in de vooraf bewerkte graaf', () => {
  const b = leesBlok(schrijfBlok(veerBlok(), { gz: false }).ruw)
  assert.deepEqual(Array.from(b.vlag), [VLAG.PAADJE, VLAG.VEER])
  for (const opties of [{ trail: true }, { trail: false }, { alles: true }]) {
    const g = bouwVoorafGraaf([b], opties)
    assert.equal(g.factor[1], 2, JSON.stringify(opties))
    assert.equal(g.vooraf.vlag[1] & VLAG.VEER, VLAG.VEER)
    assert.equal(g.factor[0], opties.alles ? 1 : 1) // pad/zand: ongewijzigd
  }
})

/** Ring (lon/lat) van de tegelranden x0..x1, y0..y1 op zoom 12 (iets naar binnen). */
function tegelRechthoek(x0, x1, y0, y1) {
  const n = 4096
  const lon = (x) => (x / n) * 360 - 180
  const lat = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI
  const e = 1e-4
  const [w, o, z, no] = [lon(x0) + e, lon(x1 + 1) - e, lat(y1 + 1) + e, lat(y0) - e]
  return `naam\n1\n   ${w}   ${z}\n   ${o}   ${z}\n   ${o}   ${no}\n   ${w}   ${no}\n   ${w}   ${z}\nEND\nEND\n`
}

test('zeeblokken: binnen de landpolygoon, buiten de provincies, zonder weg in het extract', () => {
  const blok = leesBlok(schrijfBlok(veerBlok(), { gz: false }).ruw)
  const prov = {
    manifest: { versie: 'p1', regio: { naam: 'proef', bbox: [4.2, 51.9, 4.5, 52.1] }, bronnen: [], totaal: { wegstukken: 2 }, stations: [] },
    blokken: [{ x: 2096, y: 1352, blok }], leeg: [],
  }
  const land = leesPoly(tegelRechthoek(2094, 2100, 1351, 1353))
  const gebieden = [leesPoly(tegelRechthoek(2096, 2096, 1351, 1353))] // de provincie: alleen kolom 2096
  const wegtegels = leesWegtegels(JSON.stringify({ zoom: 12, tegels: [[2096, 1352], [2098, 1352]] }))
  const { manifest, bestanden } = voegSamen([prov], 'test', gebieden, { land, wegtegels })
  const zee = manifest.blokken.filter((b) => b.zee).map((b) => b.x + '/' + b.y).sort()
  const verwacht = []
  for (let x = 2094; x <= 2100; x++) for (let y = 1351; y <= 1353; y++) if (x !== 2096 && !(x === 2098 && y === 1352)) verwacht.push(x + '/' + y)
  assert.deepEqual(zee, verwacht.sort())
  assert.equal(manifest.totaal.zee, 17)
  assert.ok(manifest.blokken.every((b) => !b.zee || (b.wegstukken === 0 && b.pois === 0)))
  assert.ok(!manifest.blokken.some((b) => b.x === 2098 && b.y === 1352)) // weg buiten de provincies: land over de grens
  assert.ok(!manifest.blokken.some((b) => b.x === 2101)) // buiten de landpolygoon
  assert.equal(manifest.blokken.find((b) => b.x === 2096 && b.y === 1352).zee, undefined)
  assert.equal(bestanden.length, manifest.blokken.length) // ook een zeeblok is een (leeg) bestand, zoals de lege blokken nu
  // zonder polygoon of wegtegels: geen zeeblokken (zoals voorheen)
  assert.equal(voegSamen([prov], 'test', gebieden).manifest.totaal.zee, 0)
  assert.equal(zeeBlokken(land, null, gebieden).size, 0)
})

function schrijfJson(pad, data) {
  fs.mkdirSync(path.dirname(pad), { recursive: true })
  fs.writeFileSync(pad, JSON.stringify(data))
}

test('POI in het manifest: kopie naar <versie>/poi, bytes en sha256, en de controle vindt een kapot bestand', () => {
  const bron = path.join(tmp, 'poi-hand')
  schrijfJson(path.join(bron, 'a.json'), { laag: 'a', velden: ['lat', 'lon', 'osm'], aantal: 1, items: [[52, 4, 'node/1']] })
  schrijfJson(path.join(bron, 'b.json'), { laag: 'b', velden: ['lat', 'lon', 'osm'], aantal: 2, indeling: { soort: 'tegels', zoom: 10, tegels: [{ x: 524, y: 338, bestand: 'b/z10_524_338.json', aantal: 2 }] } })
  schrijfJson(path.join(bron, 'b/z10_524_338.json'), { laag: 'b', aantal: 2, tegel: [10, 524, 338], items: [[52, 4, 'node/2'], [52, 4, 'way/3']] })
  schrijfJson(path.join(bron, 'stats.json'), { lagen: {} })
  const uit = path.join(tmp, 'uit-hand')
  const { poi, stats } = voegPoiToe(bron, path.join(uit, 'v1'))
  assert.equal(poi.a.bestand, 'poi/a.json')
  assert.equal(poi.b.indeling.tegels[0].bestand, 'poi/b/z10_524_338.json')
  assert.equal(poi.b.aantal, 2)
  assert.equal(stats.bestand, 'poi/stats.json')
  const actueel = { formaat: 'NPG1', versie: 'v1', blokken: [], stations: [], poi: poiMetVoorvoegsel(poi, 'v1/'), poiStats: { ...stats, bestand: 'v1/' + stats.bestand } }
  fs.writeFileSync(path.join(uit, 'actueel.json'), JSON.stringify(actueel))
  assert.deepEqual(controleer(uit, 'v1'), { blokken: 0, stations: 0, zee: 0, poi: { a: 1, b: 2 }, fouten: [] })
  fs.appendFileSync(path.join(uit, 'v1/poi/b/z10_524_338.json'), ' ')
  assert.deepEqual(controleer(uit, 'v1').fouten, ['v1/poi/b/z10_524_338.json'])
  assert.throws(() => controleer(uit, 'v2'), /verkeerd manifest/)
})

// ---------- deel 2: met pyosmium ----------
const heeftOsmium = spawnSync('python3', ['-c', 'import osmium'], { stdio: 'ignore' }).status === 0
const metPython = { skip: !heeftOsmium && !process.env.CI && 'python3 met pyosmium ontbreekt (pip install osmium)' }
const py = (...args) => {
  const r = spawnSync('python3', ['-I', ...args], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout
}
const pbf = path.join(tmp, 'test.osm.pbf')
const leesLaag = (map, laag) => {
  const d = JSON.parse(fs.readFileSync(path.join(map, laag + '.json'), 'utf8'))
  return d.items.map((i) => Object.fromEntries(d.velden.map((v, j) => [v, i[j]])))
}
const per = (lijst) => Object.fromEntries(lijst.map((i) => [i.osm, i]))
test.before(() => { if (heeftOsmium) py(path.join(HIER, 'maak_test_pbf.py'), pbf) })

test('poi_pbf.py: de zeven lagen uit het test-PBF, met wat eruit moet', metPython, () => {
  const map = path.join(tmp, 'poi')
  py(path.join(GRAAF, 'poi_pbf.py'), pbf, map, '--versie', 'test-r1')
  const st = per(leesLaag(map, 'stations'))
  assert.deepEqual(Object.keys(st).sort(), ['node/201', 'node/202', 'node/205']) // geen museumlijn, toeristenhalte, metro, dubbel stationsvlak
  assert.equal(st['node/202'].soort, 'halt')
  assert.equal(st['node/205'].soort, 'station') // public_transport=station + train=yes
  const ca = per(leesLaag(map, 'campings'))
  assert.deepEqual(Object.keys(ca).sort(), ['node/210', 'relation/300', 'relation/301', 'way/96574676'])
  assert.deepEqual([ca['way/96574676'].lat, ca['way/96574676'].lon], [52.031, 4.341]) // middelpunt van het vlak
  assert.equal(ca['way/96574676'].website, 'https://hondsrug.example') // contact:website
  assert.equal(ca['way/96574676'].telefoon, '+31 50 0000000') // contact:phone
  assert.deepEqual([ca['relation/300'].lat, ca['relation/300'].lon], [52.012, 4.342]) // buitenring, gat telt niet
  assert.equal(ca['relation/300'].website, 'https://relatie.example') // url
  assert.equal(ca['relation/301'].lat, 52.016) // site-relatie met alleen nodes
  assert.deepEqual(Object.keys(per(leesLaag(map, 'drinkwater'))).sort(), ['node/230', 'node/231', 'node/232'])
  assert.equal(per(leesLaag(map, 'supermarkten'))['way/123'].naam, 'Jumbo') // brand als er geen naam is
  const ve = per(leesLaag(map, 'veerponten'))
  assert.equal(ve['way/103'].duration, '00:05')
  assert.equal(ve['way/104'].foot, 'no') // in de laag (met foot), niet in de graaf
  assert.deepEqual(ve['way/103'].lijn, [[52.01, 4.3], [52.01, 4.303]]) // rechte lijn: tussenpunt weg
  assert.deepEqual(Object.keys(per(leesLaag(map, 'parkeren'))).sort(), ['node/250', 'way/124'])
  const af = per(leesLaag(map, 'afsluitingen'))
  assert.deepEqual(Object.keys(af).sort(), ['way/105', 'way/106', 'way/107']) // niet de snelweg, niet seasonal=no
  assert.equal(af['way/105']['access:conditional'], 'no @ (Mar 15-Jul 15)')
  const stats = JSON.parse(fs.readFileSync(path.join(map, 'stats.json'), 'utf8'))
  assert.equal(stats.osmDatum, '2026-12-07T21:21:02Z')
  assert.equal(stats.lagen.campings.gevuld.website.aandeel, 0.75)
  assert.deepEqual(stats.lagen.parkeren.overgeslagen, { 'access=private': 1, 'access=customers': 1, 'langs de straat (parking=street_side, lane, on_kerb)': 1 })
  assert.equal(stats.lagen.stations.overgeslagen['museum- of toeristenlijn'], 2)
  // het voorfilter van de workflow (osmium tags-filter) geeft dezelfde lagen, als osmium-tool er is
  if (spawnSync('osmium', ['--version'], { stdio: 'ignore' }).status === 0) {
    const voor = path.join(tmp, 'voor.osm.pbf')
    const f = spawnSync('osmium', ['tags-filter', '--overwrite', '-o', voor, pbf, ...py(path.join(GRAAF, 'poi_pbf.py'), '--filter').trim().split(' ')])
    assert.equal(f.status, 0)
    const map2 = path.join(tmp, 'poi-voor')
    py(path.join(GRAAF, 'poi_pbf.py'), voor, map2, '--versie', 'test-r1', '--bron', 'test.osm.pbf')
    for (const laag of ['stations', 'campings', 'drinkwater', 'supermarkten', 'veerponten', 'parkeren', 'afsluitingen', 'stats']) {
      assert.equal(fs.readFileSync(path.join(map2, laag + '.json'), 'utf8'), fs.readFileSync(path.join(map, laag + '.json'), 'utf8'), laag)
    }
  }
})

test('poi_pbf.py in tegels (zoom 10) boven de drempel, door samenvoegen en controle heen', metPython, () => {
  const map = path.join(tmp, 'poi-deel')
  py(path.join(GRAAF, 'poi_pbf.py'), pbf, map, '--versie', 'test-r1', '--deel-drempel', '1')
  const index = JSON.parse(fs.readFileSync(path.join(map, 'parkeren.json'), 'utf8'))
  assert.equal(index.indeling.zoom, 10)
  assert.deepEqual(index.indeling.tegels.map((t) => [t.x, t.y]), [T.tegelXY(52.04, 4.295, 10)])
  const uit = path.join(tmp, 'uit-deel')
  const { poi } = voegPoiToe(map, path.join(uit, 'v1'))
  fs.writeFileSync(path.join(uit, 'actueel.json'), JSON.stringify({ formaat: 'NPG1', versie: 'v1', blokken: [], poi: poiMetVoorvoegsel(poi, 'v1/') }))
  const r = controleer(uit, 'v1')
  assert.deepEqual(r.fouten, [])
  assert.equal(r.poi.campings, 4)
})

test('wegtegels.py: de blokken met een weg, zelfde nummering als osmtegels.js', metPython, () => {
  const uit = path.join(tmp, 'wegtegels.json')
  py(path.join(GRAAF, 'wegtegels.py'), pbf, uit)
  const tegels = leesWegtegels(fs.readFileSync(uit, 'utf8'))
  // de oevers, ponten en paden liggen in één blok; de track bij lon 4,40 in een ander
  assert.deepEqual([...tegels].sort(), [T.tegelXY(52.0, 4.3, 12).join('/'), T.tegelXY(52.0, 4.4, 12).join('/')].sort())
})

test('veerpont door bron_pbf.py en bouw.mjs: in de graaf, 2x de lengte, en de router steekt over', metPython, async () => {
  const nd = path.join(tmp, 'regio.ndjson')
  py(path.join(GRAAF, 'bron_pbf.py'), pbf, nd, '4.1309', '51.8358', '4.6582', '52.2682')
  const regels = fs.readFileSync(nd, 'utf8').trim().split('\n').map((r) => JSON.parse(r))
  const veer = regels.filter((e) => e.soort === 'way' && e.tags.highway === 'ferry')
  assert.deepEqual(veer.map((e) => e.osm), [103]) // 104 (foot=no) niet
  assert.equal(veer[0].tags.route, 'ferry')
  assert.equal(JSON.parse(fs.readFileSync(nd.replace('.ndjson', '.json'), 'utf8')).aantal.veer, 1)
  const { elementen, snap } = await laadElementen(null, nd)
  const g = G.bouwGraaf(elementen, { kaartje: true, strandMijden: true, snap, metBron: true, trail: true }) // zoals bouw.mjs
  const veerSegs = []
  for (let s = 0; s < g.van.length; s++) if (K.isVeer(g.tagLijst[g.segTags[s]])) veerSegs.push(s)
  assert.equal(veerSegs.length, 2) // 103 heeft drie knopen
  for (const s of veerSegs) {
    assert.equal(g.factor[s], 2)
    assert.equal(elementen[g.segBron[s]].osm, 103)
  }
  const knoop = (lat, lon) => g.lat.findIndex((la, i) => la === lat && g.lon[i] === lon)
  const a = knoop(52.01, 4.3)
  const b = knoop(52.01, 4.303)
  const boom = G.dijkstra(g, a, { doel: b })
  const r = G.pad(boom, b)
  assert.ok(r.segs.every((s) => veerSegs.includes(s)), 'over de pont, niet om via de brug')
  assert.ok(Math.abs(boom.meter[b] - 205) < 3, String(boom.meter[b]))
  // het oordeel van een veerstuk in het blok
  const oordelen = []
  const v = veerStuk(g, veerSegs[0], (o) => oordelen.push(o) - 1)
  assert.equal(v.klasse, K.KLASSEN.indexOf(K.ONBEKEND))
  assert.equal(v.vlag, VLAG.VEER)
  assert.deepEqual(v.rle, [[segMeetpunten(g, veerSegs[0]).length, 0]])
  assert.deepEqual(oordelen, [VEER_OORDEEL])
})

test('kenmerken door bron_pbf.py en osmtags: fiets, MTB en wandel- en MTB-routes in de tags van de graaf', metPython, async () => {
  // standaard uit: dan geen kenmerken
  const zonder = path.join(tmp, 'zonder.ndjson')
  py(path.join(GRAAF, 'bron_pbf.py'), pbf, zonder, '4.1309', '51.8358', '4.6582', '52.2682')
  const w111 = fs.readFileSync(zonder, 'utf8').trim().split('\n').map((r) => JSON.parse(r)).find((e) => e.osm === 111)
  assert.deepEqual(w111.tags, { highway: 'path', foot: 'permissive' })
  assert.equal(JSON.parse(fs.readFileSync(zonder.replace('.ndjson', '.json'), 'utf8')).routeWays, undefined)
  const nd = path.join(tmp, 'kenmerken.ndjson')
  process.env.KENMERKEN = '1'
  try {
    py(path.join(GRAAF, 'bron_pbf.py'), pbf, nd, '4.1309', '51.8358', '4.6582', '52.2682')
  } finally {
    delete process.env.KENMERKEN
  }
  const regels = fs.readFileSync(nd, 'utf8').trim().split('\n').map((r) => JSON.parse(r))
  const way = (id) => regels.find((e) => e.soort === 'way' && e.osm === id)
  assert.deepEqual(way(111).tags, { highway: 'path', foot: 'permissive', bicycle: 'designated', mtb: 'yes', 'mtb:scale': '1', route_mtb: 'yes' })
  assert.equal(way(100).tags.route_hiking_nwn, 'yes')
  assert.equal(way(100).tags.route_hiking_rwn, 'yes')
  assert.equal(way(101).tags.route_hiking_rwn, 'yes')
  assert.equal(way(101).tags.route_hiking_nwn, undefined)
  assert.equal(way(101).tags.route_mtb, undefined) // een fietsroute is geen wandel- of MTB-route
  assert.equal(way(102).tags.route_hiking_rwn, undefined)
  const kop = JSON.parse(fs.readFileSync(nd.replace('.ndjson', '.json'), 'utf8'))
  assert.deepEqual(kop.routeWays, { wandel_lwn: 0, wandel_rwn: 2, wandel_nwn: 1, wandel_iwn: 0, mtb: 1 })
  // door osmtags (bouw.mjs) en de graaf: de kenmerken staan in de tags-tekst, het oordeel blijft gelijk
  const { elementen, snap } = await laadElementen(null, nd)
  const g = G.bouwGraaf(elementen, { kaartje: true, strandMijden: true, snap, metBron: true, trail: true })
  const tekst = (osm) => { for (let s = 0; s < g.van.length; s++) if (elementen[g.segBron[s]].osm === osm) return g.tagLijst[g.segTags[s]] }
  const t111 = K.tagsObject(tekst(111))
  assert.equal(t111['mtb:scale'], '1')
  assert.equal(t111.route_mtb, 'yes')
  assert.equal(t111.bicycle, 'designated')
  assert.equal(K.osmKlasse(tekst(111)).klasse, K.osmKlasse('highway=path').klasse)
  assert.equal(K.alleenMetKaartje(tekst(111)), false)
  assert.ok(K.isLaw(tekst(100)))
  assert.ok(!K.isLaw(tekst(101)))
})

test('osmtags: kenmerken gaan mee, andere tags niet', () => {
  assert.deepEqual(tagsVanOsm({ highway: 'path', bicycle: 'designated', 'mtb:scale': '2', mtb: 'yes', route_mtb: 'yes', route_hiking_lwn: 'yes', horse: 'no', name: 'Singletrack' }),
    { highway: 'path', bicycle: 'designated', mtb: 'yes', 'mtb:scale': '2', route_mtb: 'yes', route_hiking_lwn: 'yes' })
})
