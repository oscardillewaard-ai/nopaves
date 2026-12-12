// Fase 3 van docs/PLAN-heel-nederland.md: de grafen van de 12 provincies samenvoegen tot één graaf voor heel
// NL, in hetzelfde formaat (NPG1) en met hetzelfde soort manifest als nu, zodat de app hem zonder wijziging
// leest (buiten de dekking valt de app vanzelf terug op de kaarttegels).
//
//   node --max-old-space-size=12000 tools/graaf/samenvoeg.mjs --versie nlJJJJMMDD-rN --uit <map> [--grenzen <map met .poly>]
//        [--land netherlands.poly --wegtegels wegtegels.json] [--poi <map uit poi_pbf.py>] <provinciemap> ...
//
// Een provinciemap bevat <versie>/manifest.json en de blokken (bouw.mjs --uit). Wat er gebeurt:
//   1. blokken met dezelfde (x, y) uit twee provincies (op de grens) worden één blok: knopen samen op lat/lon,
//      wegstukken samen op OSM-id + begin- en eindknoop, tabellen (tags, oordelen) opnieuw genummerd;
//   2. de rand (knopen die ook in een ander blok voorkomen, met de richting van die buren) wordt voor heel NL
//      opnieuw bepaald: een provincie kent de blokken van haar buren niet;
//   3. één manifest (NPG1) met alle blokken en de stations (zonder dubbele);
//   4. zeeblokken (met --land en --wegtegels): een leeg blok met "zee": true voor elk blok waarvan het midden
//      binnen de polygoon van het extract ligt (Geofabrik netherlands.poly: territoriale wateren en een kleine
//      marge over de landsgrens), buiten alle provinciegrenzen, en waarin het NL-extract geen enkele weg heeft
//      (wegtegels.py). Zo ziet de app de Noordzee en de Waddenzee als gedekt en leeg; een blok met een weg buiten
//      de provincies is land in België of Duitsland, en daar valt de app terecht terug op de kaarttegels;
//   5. de POI-lagen (met --poi, tools/graaf/poi_pbf.py) gaan mee in <versie>/poi/ en in het manifest (veld poi);
//   6. een grensstrook (grensstrook.mjs, een map zoals een provincie, met regio.strookKm in het manifest) gaat mee
//      als dertiende "provincie": haar blokken vullen de randblokken aan en komen erbij (manifestveld grensstrook).
//      Een leeg strookblok buiten de provincies valt weg (zoals elk leeg blok buiten NL); de zeeblokken blijven.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import { leesBlok } from '../../public/blokgraaf.js'
import { schrijfBlok } from './schrijf.mjs'

const RICHTING = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]
// knoop-sleutel als getal: (lat×1e7 − 5e8) × 1e8 + lon×1e7; past voor NL (lat 50,7–53,7, lon 3,3–7,3) ruim in 2^53
const knoopSleutel = (lat, lon) => (lat - 5e8) * 1e8 + lon

/** Lees een provinciemap: { manifest, blokken: [{ x, y, blok }] }. */
export function leesProvincie(map) {
  const versie = fs.readdirSync(map).find((d) => fs.existsSync(path.join(map, d, 'manifest.json')))
  if (!versie) throw new Error('geen manifest in ' + map)
  const manifest = JSON.parse(fs.readFileSync(path.join(map, versie, 'manifest.json'), 'utf8'))
  const vol = (b) => b.wegstukken > 0 || b.pois > 0
  const blokken = manifest.blokken.filter(vol).map((b) => ({ x: b.x, y: b.y, blok: leesBlok(zlib.gunzipSync(fs.readFileSync(path.join(map, versie, b.bestand)))) }))
  const leeg = manifest.blokken.filter((b) => !vol(b)).map((b) => [b.x, b.y])
  return { manifest, blokken, leeg }
}

/** Ringen uit een .poly-bestand (lon/lat; gaten met '!'): [{ gat, ring: [[lon, lat], ...] }]. */
export function leesPoly(tekst) {
  const uit = []
  let huidig = null
  for (const regel of tekst.split('\n').slice(1)) {
    const t = regel.trim()
    if (!t) continue
    if (t === 'END') { if (huidig) { uit.push(huidig); huidig = null } continue }
    const d = t.split(/\s+/)
    if (d.length === 2 && !Number.isNaN(+d[0]) && !Number.isNaN(+d[1]) && huidig) huidig.ring.push([+d[0], +d[1]])
    else huidig = { gat: t.startsWith('!'), ring: [] }
  }
  return uit
}

function inRing(lon, lat, r) {
  let binnen = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i][1] > lat) !== (r[j][1] > lat) && lon < ((r[j][0] - r[i][0]) * (lat - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) binnen = !binnen
  }
  return binnen
}

/** Ligt het punt in een van de gebieden (elk een lijst ringen uit leesPoly)? Even-oneven over alle ringen. */
export function inGebied(lon, lat, gebieden) {
  return gebieden.some((ringen) => ringen.reduce((b, r) => (inRing(lon, lat, r.ring) ? !b : b), false))
}

/** Midden van blok (x, y) op zoom 12, in lon/lat. */
export function blokMidden(x, y) {
  const n = 2 ** 12
  const lon = ((x + 0.5) / n) * 360 - 180
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / n))) * 180) / Math.PI
  return [lon, lat]
}

/** Voeg gelezen blokken (zelfde x, y) samen tot een object voor schrijfBlok (zonder rand). */
export function voegBlokkenSamen(bronnen) {
  const b = { blok: bronnen[0].blok, lat: [], lon: [], hoogte: [], van: [], naar: [], tag: [], klasse: [], vlag: [], op: [], af: [], osm: [], rleN: [], rleOordeel: [], extra: [], tags: [], oordelen: [], pois: [], rand: [], buren: [] }
  const knopen = new Map()
  const tagIndex = new Map()
  const oordeelIndex = new Map()
  const gezien = new Set()
  const poiGezien = new Set()
  const knoop = (src, i) => {
    const k = knoopSleutel(src.lat[i], src.lon[i])
    let j = knopen.get(k)
    if (j === undefined) {
      j = b.lat.push(src.lat[i]) - 1
      b.lon.push(src.lon[i])
      b.hoogte.push(src.hoogte[i])
      knopen.set(k, j)
    }
    return j
  }
  for (const src of bronnen) {
    for (let s = 0; s < src.m; s++) {
      const sleutel = src.osm[s] + '|' + knoopSleutel(src.lat[src.van[s]], src.lon[src.van[s]]) + '|' + knoopSleutel(src.lat[src.naar[s]], src.lon[src.naar[s]])
      if (gezien.has(sleutel)) continue
      gezien.add(sleutel)
      b.van.push(knoop(src, src.van[s]))
      b.naar.push(knoop(src, src.naar[s]))
      const tekst = src.tags[src.tag[s]]
      let t = tagIndex.get(tekst)
      if (t === undefined) { t = b.tags.push(tekst) - 1; tagIndex.set(tekst, t) }
      b.tag.push(t)
      b.klasse.push(src.klasse[s])
      b.vlag.push(src.vlag[s])
      b.op.push(src.op[s])
      b.af.push(src.af[s])
      b.osm.push(src.osm[s])
      const n = []
      const o = []
      for (let r = src.rleBegin[s]; r < src.rleBegin[s + 1]; r++) {
        n.push(src.rleN[r])
        const rij = src.oordelen[src.rleOordeel[r]]
        const k = JSON.stringify(rij)
        let oi = oordeelIndex.get(k)
        if (oi === undefined) { oi = b.oordelen.push(rij) - 1; oordeelIndex.set(k, oi) }
        o.push(oi)
      }
      b.rleN.push(n)
      b.rleOordeel.push(o)
      b.extra.push(Array.from(src.extra.subarray(src.extraBegin[s], src.extraBegin[s + 1])))
    }
    for (const p of src.pois) {
      const k = JSON.stringify(p)
      if (!poiGezien.has(k)) { poiGezien.add(k); b.pois.push(p) }
    }
  }
  return b
}

/** Rand en buren voor alle blokken (in place): een knoop die ook in een ander blok zit, met de richting. */
export function bepaalRand(blokken) {
  const eerste = new Map() // knoop -> index van het eerste blok
  const meer = new Map() // knoop -> Set(blokindex) als het in meer dan één blok zit
  blokken.forEach((b, bi) => {
    for (let i = 0; i < b.lat.length; i++) {
      const k = knoopSleutel(b.lat[i], b.lon[i])
      const e = eerste.get(k)
      if (e === undefined) eerste.set(k, bi)
      else if (e !== bi) {
        let st = meer.get(k)
        if (!st) meer.set(k, (st = new Set([e])))
        st.add(bi)
      }
    }
  })
  blokken.forEach((b, bi) => {
    b.rand = []
    b.buren = []
    const [bx, by] = b.blok
    for (let i = 0; i < b.lat.length; i++) {
      const st = meer.get(knoopSleutel(b.lat[i], b.lon[i]))
      if (!st || !st.has(bi)) continue
      let mask = 0
      for (const andere of st) {
        if (andere === bi) continue
        const [ox, oy] = blokken[andere].blok
        const r = RICHTING.findIndex(([dx, dy]) => dx === ox - bx && dy === oy - by)
        if (r >= 0) mask |= 1 << r
      }
      b.rand.push(i)
      b.buren.push(mask)
    }
  })
}

/**
 * De zeeblokken ('x/y'): midden binnen de landpolygoon (ringen uit leesPoly), buiten alle provincies, geen weg in
 * het NL-extract (wegtegels: Set van 'x/y') en nog geen blok. Zonder land, wegtegels of provinciegrenzen: geen.
 */
export function zeeBlokken(land, wegtegels, gebieden, bestaand = new Map()) {
  const uit = new Set()
  if (!land || !wegtegels || !gebieden) return uit
  const punten = land.flatMap((r) => r.ring)
  const lons = punten.map((p) => p[0])
  const lats = punten.map((p) => p[1])
  const n = 2 ** 12
  const [x0, x1] = [Math.min(...lons), Math.max(...lons)].map((lon) => Math.floor(((lon + 180) / 360) * n))
  const yVan = (lat) => { const r = (lat * Math.PI) / 180; return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n) }
  const [y0, y1] = [yVan(Math.max(...lats)), yVan(Math.min(...lats))]
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const k = x + '/' + y
    if (bestaand.has(k) || wegtegels.has(k)) continue
    const [lon, lat] = blokMidden(x, y)
    if (inGebied(lon, lat, [land]) && !inGebied(lon, lat, gebieden)) uit.add(k)
  }
  return uit
}

/** Lees wegtegels.json (wegtegels.py) als Set van 'x/y'. */
export const leesWegtegels = (tekst) => new Set(JSON.parse(tekst).tegels.map(([x, y]) => x + '/' + y))

/**
 * De POI-lagen (map van poi_pbf.py) naar <doel>/poi/ kopiëren. Geeft het manifestveld:
 * { <laag>: { bestand, aantal, bytes, sha256, [indeling: { soort, zoom, tegels: [{ x, y, bestand, aantal, bytes, sha256 }] }] } }
 * met paden ten opzichte van <doel>, en stats (poi/stats.json, als die er is).
 */
export function voegPoiToe(poiMap, doel) {
  const naar = path.join(doel, 'poi')
  fs.mkdirSync(naar, { recursive: true })
  const kopie = (rel) => {
    const data = fs.readFileSync(path.join(poiMap, rel))
    fs.mkdirSync(path.dirname(path.join(naar, rel)), { recursive: true })
    fs.writeFileSync(path.join(naar, rel), data)
    return { bestand: 'poi/' + rel, bytes: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex').slice(0, 16) }
  }
  const poi = {}
  for (const f of fs.readdirSync(poiMap).filter((f) => f.endsWith('.json') && f !== 'stats.json').sort()) {
    const laag = JSON.parse(fs.readFileSync(path.join(poiMap, f), 'utf8'))
    const p = { ...kopie(f), aantal: laag.aantal }
    if (laag.indeling) {
      const tegels = laag.indeling.tegels.map((t) => ({ x: t.x, y: t.y, aantal: t.aantal, ...kopie(t.bestand) }))
      p.bytes += tegels.reduce((s, t) => s + t.bytes, 0)
      p.indeling = { soort: laag.indeling.soort, zoom: laag.indeling.zoom, tegels }
    }
    poi[laag.laag] = p
  }
  const stats = fs.existsSync(path.join(poiMap, 'stats.json')) ? kopie('stats.json') : null
  return { poi, stats }
}

/** Het poi-veld met een voorvoegsel voor elk bestand (actueel.json: de versiemap ervoor). */
export function poiMetVoorvoegsel(poi, voor) {
  const uit = {}
  for (const [laag, p] of Object.entries(poi)) {
    uit[laag] = { ...p, bestand: voor + p.bestand }
    if (p.indeling) uit[laag].indeling = { ...p.indeling, tegels: p.indeling.tegels.map((t) => ({ ...t, bestand: voor + t.bestand })) }
  }
  return uit
}

const leegBlok = (x, y) => ({ blok: [x, y], n: 0, m: 0, lat: new Int32Array(0), lon: new Int32Array(0), hoogte: new Int16Array(0), van: [], naar: [], tag: [], klasse: [], vlag: [], op: [], af: [], osm: [], rleBegin: [0], rleN: [], rleOordeel: [], extraBegin: [0], extra: new Int16Array(0), rand: [], buren: [], tags: [], oordelen: [], pois: [] })

/**
 * Alles samen: geeft { manifest, bestanden: [[naam, gz]] }. gebieden (optioneel, ringen uit leesPoly per
 * provincie): een leeg blok blijft alleen als zijn midden in een provincie ligt (zee en water binnen de grens
 * wel: de app ziet dat als gedekt; buiten NL niet: daar neemt de app de kaarttegels). Zonder gebieden blijven
 * alle lege blokken uit de provinciemanifesten.
 */
export function voegSamen(provincies, versie, gebieden = null, { land = null, wegtegels = null } = {}) {
  const groepen = new Map()
  for (const p of provincies) for (const { x, y, blok } of p.blokken) {
    const k = x + '/' + y
    if (!groepen.has(k)) groepen.set(k, [])
    groepen.get(k).push(blok)
  }
  for (const p of provincies) for (const [x, y] of p.leeg || []) {
    const k = x + '/' + y
    if (groepen.has(k)) continue
    if (gebieden && !inGebied(...blokMidden(x, y), gebieden)) continue
    groepen.set(k, [leegBlok(x, y)])
  }
  const zee = zeeBlokken(land, wegtegels, gebieden, groepen)
  for (const k of zee) groepen.set(k, [leegBlok(...k.split('/').map(Number))])
  const sleutels = [...groepen.keys()].sort((a, b) => { const [ax, ay] = a.split('/').map(Number); const [bx, by] = b.split('/').map(Number); return ax - bx || ay - by })
  const blokken = sleutels.map((k) => voegBlokkenSamen(groepen.get(k)))
  bepaalRand(blokken)
  const lijst = []
  const bestanden = []
  for (const b of blokken) {
    const { ruw, gz } = schrijfBlok(b)
    const [bx, by] = b.blok
    const bestand = `z12_${bx}_${by}.npg.gz`
    bestanden.push([bestand, gz])
    const k = bx + '/' + by
    lijst.push({ x: bx, y: by, bestand, ruw: ruw.length, gz: gz.length, sha256: crypto.createHash('sha256').update(gz).digest('hex').slice(0, 16), knopen: b.lat.length, wegstukken: b.van.length, rand: b.rand.length, pois: b.pois.length, bronnen: zee.has(k) ? 0 : groepen.get(k).length, ...(zee.has(k) ? { zee: true } : {}) })
  }
  // stations zonder dubbele (zelfde naam en plek op 1e-5 graad)
  const gezienSt = new Set()
  const stations = []
  for (const p of provincies) for (const s of p.manifest.stations || []) {
    const k = `${s.naam}|${s.lat.toFixed(5)}|${s.lon.toFixed(5)}`
    if (!gezienSt.has(k)) { gezienSt.add(k); stations.push(s) }
  }
  const xs = lijst.map((b) => b.x)
  const ys = lijst.map((b) => b.y)
  const bbox = provincies.reduce((a, p) => { const q = p.manifest.regio.bbox; return [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[2]), Math.max(a[3], q[3])] }, [Infinity, Infinity, -Infinity, -Infinity])
  const som = (k) => lijst.reduce((t, b) => t + b[k], 0)
  const eerste = (provincies.find((p) => !p.manifest.regio.strookKm) || provincies[0]).manifest
  const strook = provincies.find((p) => p.manifest.regio.strookKm)
  const manifest = {
    formaat: 'NPG1', versie, datum: new Date().toISOString().slice(0, 10), gebouwd: new Date().toISOString(),
    regio: { naam: 'nederland', zoom: 12, bbox, blokken_x: [Math.min(...xs), Math.max(...xs)], blokken_y: [Math.min(...ys), Math.max(...ys)] },
    bronnen: eerste.bronnen,
    // de grensstrook (grensstrook.mjs): blokken net over de grens, alleen uit OSM (geen BGT of AHN in België en Duitsland)
    ...(strook ? { grensstrook: { km: strook.manifest.regio.strookKm, blokken: strook.blokken.length, wegstukken: strook.manifest.totaal.wegstukken, osm: strook.manifest.bronnen.find((b) => b.soort === 'osm') || null } } : {}),
    provincies: provincies.map((p) => ({ naam: p.manifest.regio.naam, versie: p.manifest.versie, blokken: p.blokken.length, wegstukken: p.manifest.totaal.wegstukken, bouwtijdSeconden: p.manifest.bouwtijdSeconden })),
    totaal: { blokken: lijst.length, ruw: som('ruw'), gz: som('gz'), knopen: som('knopen'), wegstukken: som('wegstukken'), randblokken: lijst.filter((b) => b.bronnen > 1).length, leeg: lijst.filter((b) => b.wegstukken === 0 && b.pois === 0).length, zee: zee.size },
    blokken: lijst,
    stations,
  }
  return { manifest, bestanden }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2)
  const arg = (n) => { const i = args.indexOf(n); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v }
  const versie = arg('--versie')
  const uit = arg('--uit')
  const grenzen = arg('--grenzen') // map met <provincie>.poly (tools/fase0/grenzen.mjs)
  const landPad = arg('--land') // netherlands.poly (Geofabrik): voor de zeeblokken
  const wegPad = arg('--wegtegels') // wegtegels.py
  const poiMap = arg('--poi') // poi_pbf.py
  if (!versie || !uit || !args.length) throw new Error('gebruik: samenvoeg.mjs --versie <v> --uit <map> <provinciemap> ...')
  const t0 = Date.now()
  const provincies = args.map(leesProvincie)
  const gebieden = grenzen ? fs.readdirSync(grenzen).filter((f) => f.endsWith('.poly')).map((f) => leesPoly(fs.readFileSync(path.join(grenzen, f), 'utf8'))) : null
  const land = landPad ? leesPoly(fs.readFileSync(landPad, 'utf8')) : null
  const wegtegels = wegPad ? leesWegtegels(fs.readFileSync(wegPad, 'utf8')) : null
  const { manifest, bestanden } = voegSamen(provincies, versie, gebieden, { land, wegtegels })
  const map = path.join(uit, versie)
  fs.mkdirSync(map, { recursive: true })
  for (const [naam, gz] of bestanden) fs.writeFileSync(path.join(map, naam), gz)
  if (poiMap) {
    const { poi, stats } = voegPoiToe(poiMap, map)
    manifest.poi = poi
    if (stats) manifest.poiStats = stats
  }
  fs.writeFileSync(path.join(map, 'manifest.json'), JSON.stringify(manifest, null, 1))
  const actueel = { ...manifest, blokken: manifest.blokken.map((b) => ({ ...b, bestand: `${versie}/${b.bestand}` })) }
  if (manifest.poi) actueel.poi = poiMetVoorvoegsel(manifest.poi, versie + '/')
  if (manifest.poiStats) actueel.poiStats = { ...manifest.poiStats, bestand: `${versie}/${manifest.poiStats.bestand}` }
  fs.writeFileSync(path.join(uit, 'actueel.json'), JSON.stringify(actueel))
  console.log(JSON.stringify({ ...manifest.totaal, stations: manifest.stations.length, poi: Object.fromEntries(Object.entries(manifest.poi || {}).map(([l, p]) => [l, p.aantal])), seconden: Math.round((Date.now() - t0) / 1000), actueelBytes: fs.statSync(path.join(uit, 'actueel.json')).size }))
}
