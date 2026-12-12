// De brede testset (docs/ROUTEKWALITEIT-LUS.md, 3.2) maken uit de Natura 2000-gebieden van PDOK.
//
//   NODE_USE_ENV_PROXY=1 node tools/routekwaliteit/maakset.mjs tools/routekwaliteit/sets/natura2000-v1.json [n2k.json]
//
// Per landgebied van minstens 5 km², vast en herhaalbaar (de seed is de sitecode):
//   - rondje 10 km en rondje 20 km vanaf een parkeerplaats in of vlak bij het gebied;
//   - een dagetappe van rand tot rand: A en B 6,5 km aan weerszijden van een punt midden in het gebied (13 km
//     hemelsbreed, lopend ongeveer 16–20 km), elk op de dichtstbijzijnde parkeerplaats of het station;
// en per gebied 'oefen' of 'controle' (20%, vast op de sitecode). De controleset gebruik je alleen als cijfer,
// nooit om een oplossing te kiezen (anders stel je de router af op de testset).
//
// De set verandert nooit stilletjes: een andere werkwijze is een nieuwe versie (natura2000-v2) en een nieuwe
// nulmeting. De gebieden gaan vereenvoudigd mee (±50 m), zodat de runner kan meten hoeveel van een route door
// het gebied zelf loopt.
import fs from 'node:fs'
import path from 'node:path'
import * as Geo from '../../public/kamperen/geo.js'
import { puntInVeelhoek } from '../../public/gebieden.js'

const PDOK = 'https://api.pdok.nl/rvo/natura2000/ogc/v1/collections/natura2000/items?f=json&limit=1000'
const PUBLIC = new URL('../../public/', import.meta.url)
export const SET_VERSIE = 'natura2000-v1'

// Gebieden die (bijna) helemaal water zijn: daar valt niets te lopen. Met de hand, op naam; de rest filtert
// de eis dat er parkeerplaatsen in of vlak bij het gebied liggen.
const WATER = /^(Waddenzee|Noordzeekustzone|IJsselmeer|Markermeer & IJmeer|Oosterschelde|Westerschelde & Saeftinghe|Grevelingen|Haringvliet|Hollands Diep|Krammer-Volkerak|Zoommeer|Veerse Meer|Ketelmeer & Vossemeer|Zwarte Meer|Veluwerandmeren|Eemmeer & Gooimeer Zuidoever|Voordelta|Vlakte van de Raan|Doggersbank|Klaverbank|Friese Front|Bruine Bank|Centrale Oestergronden|Borkumse Stenen|Waddenzee .*)$/

// Gebieden die we al met de hand bekeken (kernset, ronde 2): die kunnen geen controle zijn, want we hebben ze
// gezien bij het kiezen van oplossingen.
const AL_BEKEKEN = /^(Kampina & Oisterwijkse Vennen|Loonse en Drunense Duinen & Leemkuilen|Veluwe|Utrechtse Heuvelrug|Duinen Terschelling)$/

/** Kleine, herhaalbare toevalsgenerator (mulberry32) met een tekst als seed. */
export function toeval(tekst) {
  let h = 2166136261
  for (const c of tekst) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Douglas-Peucker op een ring [[lon, lat]] in meters; geeft [[lat, lon]] met 5 decimalen. */
export function vereenvoudig(ring, tol = 50) {
  const pr = Geo.projectie([ring[0][1], ring[0][0]])
  const xy = ring.map(([lon, lat]) => pr.naarXy([lat, lon]))
  const houd = new Uint8Array(xy.length)
  houd[0] = houd[xy.length - 1] = 1
  // een gesloten ring (eerste = laatste punt): eerst splitsen op het punt dat het verst van het begin ligt
  let ver = 0
  for (let i = 1; i < xy.length; i++) if (Math.hypot(xy[i][0] - xy[0][0], xy[i][1] - xy[0][1]) > Math.hypot(xy[ver][0] - xy[0][0], xy[ver][1] - xy[0][1])) ver = i
  houd[ver] = 1
  const stapel = [[0, ver], [ver, xy.length - 1]]
  while (stapel.length) {
    const [a, b] = stapel.pop()
    const [x0, y0] = xy[a]
    const [x1, y1] = xy[b]
    const l = Math.hypot(x1 - x0, y1 - y0) || 1e-9
    let maxD = 0
    let k = -1
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((x1 - x0) * (y0 - xy[i][1]) - (x0 - xy[i][0]) * (y1 - y0)) / l
      if (d > maxD) { maxD = d; k = i }
    }
    if (k >= 0 && maxD > tol) { houd[k] = 1; stapel.push([a, k], [k, b]) }
  }
  return ring.filter((_, i) => houd[i]).map(([lon, lat]) => [+lat.toFixed(5), +lon.toFixed(5)])
}

/** Oppervlak van een ring [[lat, lon]] in km² (vlakke benadering). */
function oppervlak(ring) {
  const pr = Geo.projectie(ring[0])
  const xy = ring.map((p) => pr.naarXy(p))
  let s = 0
  for (let i = 0, j = xy.length - 1; i < xy.length; j = i++) s += xy[j][0] * xy[i][1] - xy[i][0] * xy[j][1]
  return Math.abs(s) / 2 / 1e6
}

/** In het gebied? delen: [[ring [[lat, lon]]]] (alleen buitenringen). */
export function inGebied([lat, lon], delen) {
  return delen.some((ring) => puntInVeelhoek([lon, lat], [ring.map(([la, lo]) => [lo, la])]))
}

/** Een punt midden in het grootste deel: het rasterpunt binnen het deel dat het verst van de rand ligt. */
function middenpunt(ring) {
  let [z, w, n, o] = [90, 180, -90, -180]
  for (const [la, lo] of ring) { z = Math.min(z, la); n = Math.max(n, la); w = Math.min(w, lo); o = Math.max(o, lo) }
  let beste = null
  let besteD = -1
  const ringLonLat = [ring.map(([la, lo]) => [lo, la])]
  for (let i = 1; i < 20; i++) {
    for (let j = 1; j < 20; j++) {
      const p = [z + ((n - z) * i) / 20, w + ((o - w) * j) / 20]
      if (!puntInVeelhoek([p[1], p[0]], ringLonLat)) continue
      let d = Infinity
      for (let k = 0; k < ring.length; k += Math.max(1, Math.floor(ring.length / 200))) d = Math.min(d, Geo.afstand(p, ring[k]))
      if (d > besteD) { besteD = d; beste = p }
    }
  }
  return beste
}

/** Punt op afstand m en richting (radialen, 0 = noord) van p. */
function verplaats([lat, lon], m, hoek) {
  const dLat = (m * Math.cos(hoek)) / 111320
  const dLon = (m * Math.sin(hoek)) / (111320 * Math.cos((lat * Math.PI) / 180))
  return [+(lat + dLat).toFixed(5), +(lon + dLon).toFixed(5)]
}

/** Een eenvoudig raster (0,02°) voor snel zoeken naar de dichtstbijzijnde POI. */
function maakIndex(items) {
  const cel = new Map()
  const k = (la, lo) => `${Math.floor(la / 0.02)},${Math.floor(lo / 0.02)}`
  for (const it of items) {
    const s = k(it.lat, it.lon)
    if (!cel.has(s)) cel.set(s, [])
    cel.get(s).push(it)
  }
  return {
    binnen(p, m) {
      const r = Math.ceil(m / 1400) + 1
      const [ci, cj] = [Math.floor(p[0] / 0.02), Math.floor(p[1] / 0.02)]
      const uit = []
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const it of cel.get(`${ci + i},${cj + j}`) || []) {
        const d = Geo.afstand(p, [it.lat, it.lon])
        if (d <= m) uit.push({ ...it, d })
      }
      return uit.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1))
    },
  }
}

function laadPoi() {
  const m = JSON.parse(fs.readFileSync(new URL('graaf-nl/actueel.json', PUBLIC), 'utf8'))
  const p = JSON.parse(fs.readFileSync(new URL(`graaf-nl/${m.poi.parkeren.bestand}`, PUBLIC), 'utf8'))
  const parkeren = p.items.map(([lat, lon, id, naam]) => ({ lat, lon, id, naam: naam || 'parkeerplaats', soort: 'parkeren' }))
  const stations = m.stations.filter((s) => s.trein !== false).map((s) => ({ lat: s.lat, lon: s.lon, id: `station:${s.naam}`, naam: s.naam, soort: 'station' }))
  // blokken van de graaf (zoom 12) met wegen en zonder zee: daar kan een begin- of eindpunt liggen
  const land = new Set(m.blokken.filter((b) => !b.zee && b.knopen > 0).map((b) => `${b.x}/${b.y}`))
  return { parkeren: maakIndex(parkeren), stations: maakIndex(stations), graaf: m.versie, land }
}

/** Ligt p in een blok van de graaf met wegen (niet in zee, niet over de grens)? */
export function opLand([lat, lon], land) {
  const n = 2 ** 12
  const r = (lat * Math.PI) / 180
  const x = Math.floor(((lon + 180) / 360) * n)
  const y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)
  return land.has(`${x}/${y}`)
}

/** Het beginpunt bij een gezocht punt: parkeerplaats binnen 2,5 km, anders station binnen 3 km, anders het punt. */
function beginpunt(p, poi) {
  const pk = poi.parkeren.binnen(p, 2500)[0]
  if (pk) return { naam: pk.naam, coords: [pk.lat, pk.lon], soort: 'parkeren', id: pk.id }
  const st = poi.stations.binnen(p, 3000)[0]
  if (st) return { naam: st.naam, coords: [st.lat, st.lon], soort: 'station', id: st.id }
  return { naam: p.join(','), coords: p, soort: 'punt' }
}

export function maakSet(features, poi) {
  // Eén gebied per naam: PDOK levert een gebied soms twee keer (habitat- en vogelrichtlijn, eigen sitecode).
  // Dan telt de grootste van de twee, zodat het oppervlak niet dubbel telt.
  const perNaam = new Map()
  for (const f of features) {
    const pr = f.properties
    const code = pr.sitecode_h || pr.sitecode_v || `nr${pr.nr}`
    if (!perNaam.has(pr.naam_n2k)) perNaam.set(pr.naam_n2k, new Map())
    const codes = perNaam.get(pr.naam_n2k)
    if (!codes.has(code)) codes.set(code, [])
    for (const poly of f.geometry.coordinates) codes.get(code).push(poly[0])
  }
  const perSite = new Map()
  for (const [naam, codes] of perNaam) {
    const lijst = [...codes.entries()].map(([code, delen]) => ({ code, delen, n: delen.reduce((s, r) => s + r.length, 0) })).sort((a, b) => b.n - a.n || (a.code < b.code ? -1 : 1))
    perSite.set(lijst[0].code, { code: lijst[0].code, naam, delen: lijst[0].delen })
  }
  const gevallen = []
  const gebieden = []
  const overgeslagen = []
  for (const g of [...perSite.values()].sort((a, b) => (a.code < b.code ? -1 : 1))) {
    if (WATER.test(g.naam)) { overgeslagen.push(`${g.naam}: water`); continue }
    const delen = g.delen.map((r) => vereenvoudig(r)).filter((r) => r.length >= 4).map((r) => ({ r, km2: oppervlak(r) })).filter((d) => d.km2 >= 0.2).sort((a, b) => b.km2 - a.km2)
    const km2 = delen.reduce((s, d) => s + d.km2, 0)
    if (km2 < 5) { overgeslagen.push(`${g.naam}: ${km2.toFixed(1)} km²`); continue }
    const midden = middenpunt(delen[0].r)
    if (!midden) { overgeslagen.push(`${g.naam}: geen middenpunt`); continue }
    const ringen = delen.map((d) => d.r)
    // parkeerplaatsen in het gebied of binnen 300 m ervan (zoeken rond het middenpunt, ruim)
    const straal = Math.min(20000, Math.sqrt(km2) * 1000 * 1.2)
    const kandidaten = poi.parkeren.binnen(midden, straal).filter((p) => inGebied([p.lat, p.lon], ringen) || ringen.some((r) => r.some((q) => Geo.afstand(q, [p.lat, p.lon]) < 300)))
    if (kandidaten.length < 2) { overgeslagen.push(`${g.naam}: ${kandidaten.length} parkeerplaatsen`); continue }
    const rnd = toeval(g.code)
    const deel = rnd() < 0.2 && !AL_BEKEKEN.test(g.naam) ? 'controle' : 'oefen'
    gebieden.push({ code: g.code, naam: g.naam, km2: +km2.toFixed(1), deel, ringen })
    const basis = { gebied: g.code, gebiedNaam: g.naam, deel }
    const kies = () => kandidaten[Math.floor(rnd() * kandidaten.length)]
    // grote gebieden krijgen meer gevallen: de Veluwe (±950 km²) is meer dan één rondje
    const starts = Math.min(4, Math.ceil(km2 / 150))
    const etappes = Math.min(5, Math.max(1, Math.round(km2 / 100)))
    for (let i = 0; i < starts; i++) {
      const pk = kies()
      const start = { naam: pk.naam, coords: [pk.lat, pk.lon], soort: 'parkeren', id: pk.id }
      const nr = starts > 1 ? `-${i + 1}` : ''
      gevallen.push({ id: `${g.code}-rondje10${nr}`, soort: 'rondje', km: 10, start, ...basis })
      gevallen.push({ id: `${g.code}-rondje20${nr}`, soort: 'rondje', km: 20, start, ...basis })
    }
    for (let i = 0; i < etappes; i++) {
      // het middenpunt, of bij meer etappes een parkeerplaats in het gebied als midden (verspreid over het gebied)
      const m = i === 0 ? midden : (() => { const pk = kies(); return [pk.lat, pk.lon] })()
      // A en B op land, bij een parkeerplaats of station, in de graaf: anders een andere richting (hooguit 12
      // pogingen). Zonder deze eis lag bij de duinen aan zee de helft van de eindpunten in de Noordzee.
      let a = null
      let b = null
      const hoek0 = rnd() * Math.PI
      for (let k = 0; k < 12 && !b; k++) {
        const hoek = hoek0 + (k * Math.PI) / 12
        const a1 = beginpunt(verplaats(m, 6500, hoek), poi)
        const b1 = beginpunt(verplaats(m, 6500, hoek + Math.PI), poi)
        if (a1.soort !== 'punt' && b1.soort !== 'punt' && opLand(a1.coords, poi.land) && opLand(b1.coords, poi.land)) { a = a1; b = b1 }
      }
      if (!b) { overgeslagen.push(`${g.naam}: etappe ${i + 1} zonder begin- en eindpunt op land`); continue }
      if (Geo.afstand(a.coords, b.coords) > 8000) gevallen.push({ id: `${g.code}-etappe${etappes > 1 ? `-${i + 1}` : ''}`, soort: 'etappe', start: a, eind: b, doelKm: 20, ...basis })
    }
  }
  return { versie: SET_VERSIE, graaf: poi.graaf, gemaakt: new Date().toISOString().slice(0, 10), bron: PDOK, gebieden, gevallen, overgeslagen }
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const uit = process.argv[2] || 'tools/routekwaliteit/sets/natura2000-v1.json'
  const json = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : await (await fetch(PDOK)).json()
  const set = maakSet(json.features, laadPoi())
  fs.mkdirSync(path.dirname(path.resolve(uit)), { recursive: true })
  fs.writeFileSync(uit, JSON.stringify(set))
  const n = (d) => set.gevallen.filter((g) => g.deel === d).length
  console.log(`${set.gebieden.length} gebieden, ${set.gevallen.length} gevallen (oefen ${n('oefen')}, controle ${n('controle')}), ${set.overgeslagen.length} overgeslagen; ${(fs.statSync(uit).size / 1024).toFixed(0)} kB`)
}
