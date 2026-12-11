// De verkenner (docs/ROUTEKWALITEIT-LUS.md, 3.2): elke run nieuwe plekken in heel Nederland met wisselende
// instellingen, om fouten te vinden die de vaste set niet kent. Herhaalbaar per seed: dezelfde seed geeft
// dezelfde gevallen (handig om een vondst na te rekenen), een nieuwe seed (bv. de datum) geeft nieuwe.
//
//   node tools/routekwaliteit/verken.mjs <seed> <aantal> <uit.json>
//
// Wat wisselt: de plek (een parkeerplaats of station, de helft in of vlak bij een natuurgebied, de rest overal),
// de soort (rondje 5–30 km, A naar B 4–18 km hemelsbreed, kampeertocht van 2–3 nachten met of zonder groene
// omweg) en de afstand. Een slechte vondst gaat met promoveer.mjs naar de vaste set (sets/gevonden.json).
import fs from 'node:fs'
import * as Geo from '../../public/kamperen/geo.js'
import { toeval, inGebied, opLand } from './maakset.mjs'

const PUBLIC = new URL('../../public/', import.meta.url)
const SET = new URL('sets/natura2000-v1.json', import.meta.url)

function laad() {
  const m = JSON.parse(fs.readFileSync(new URL('graaf-nl/actueel.json', PUBLIC), 'utf8'))
  const p = JSON.parse(fs.readFileSync(new URL(`graaf-nl/${m.poi.parkeren.bestand}`, PUBLIC), 'utf8'))
  const parkeren = p.items.map(([lat, lon, id, naam]) => ({ naam: naam || 'parkeerplaats', coords: [lat, lon], soort: 'parkeren', id }))
  const stations = m.stations.filter((s) => s.trein !== false).map((s) => ({ naam: s.naam, coords: [s.lat, s.lon], soort: 'station', id: `station:${s.naam}` }))
  const set = JSON.parse(fs.readFileSync(SET, 'utf8'))
  const land = new Set(m.blokken.filter((b) => !b.zee && b.knopen > 0).map((b) => `${b.x}/${b.y}`))
  return { parkeren, stations, gebieden: set.gebieden, land }
}

/** Het natuurgebied (uit de vaste set) waar een punt in ligt, of null. */
function gebiedVan(p, gebieden) {
  for (const g of gebieden) if (inGebied(p, g.ringen)) return g
  return null
}

export function verken(seed, aantal, data = laad()) {
  const rnd = toeval(String(seed))
  const kies = (lijst) => lijst[Math.floor(rnd() * lijst.length)]
  const tussen = (a, b) => a + rnd() * (b - a)
  // parkeerplaatsen in een natuurgebied, één keer opgezocht (alleen voor de helft 'natuur')
  const inNatuur = []
  for (const p of data.parkeren) {
    const g = gebiedVan(p.coords, data.gebieden)
    if (g) inNatuur.push({ ...p, gebied: g })
  }
  const dichtstbij = (doel, max = 3000) => {
    let beste = null
    let d = max
    for (const p of data.parkeren) {
      if (Math.abs(p.coords[0] - doel[0]) > 0.05 || Math.abs(p.coords[1] - doel[1]) > 0.08) continue
      const x = Geo.afstand(p.coords, doel)
      if (x < d) { d = x; beste = p }
    }
    return beste ? { naam: beste.naam, coords: beste.coords, soort: 'parkeren', id: beste.id } : { naam: doel.join(','), coords: doel, soort: 'punt' }
  }
  const gevallen = []
  for (let i = 0; i < aantal; i++) {
    const natuur = rnd() < 0.5
    const vanStation = rnd() < 0.2
    const basis = vanStation ? kies(data.stations) : natuur && inNatuur.length ? kies(inNatuur) : kies(data.parkeren)
    const start = { naam: basis.naam, coords: basis.coords, soort: basis.soort, id: basis.id }
    const g = basis.gebied || gebiedVan(start.coords, data.gebieden)
    const meta = { gebied: g ? g.code : null, gebiedNaam: g ? g.naam : null, deel: 'verkennen', seed: String(seed) }
    const soort = rnd()
    const id = `v${seed}-${String(i + 1).padStart(3, '0')}`
    if (soort < 0.45) {
      gevallen.push({ id, soort: 'rondje', km: Math.round(tussen(5, 30)), start, ...meta })
    } else if (soort < 0.85) {
      const hemelsbreed = tussen(4000, 18000)
      const hoek = rnd() * 2 * Math.PI
      const doel = [start.coords[0] + (hemelsbreed * Math.cos(hoek)) / 111320, start.coords[1] + (hemelsbreed * Math.sin(hoek)) / (111320 * Math.cos((start.coords[0] * Math.PI) / 180))]
      const eind = dichtstbij(doel)
      const km = Geo.afstand(start.coords, eind.coords) / 1000
      if (km < 2 || eind.soort === 'punt' || !opLand(eind.coords, data.land)) { i--; continue } // eind in zee, over de grens of vlak bij de start: opnieuw
      gevallen.push({ id, soort: 'etappe', start, eind, doelKm: null, vrijeLengte: true, ...meta })
    } else {
      const nachten = rnd() < 0.6 ? 2 : 3
      const dagKm = Math.round(tussen(15, 22))
      const hoek = rnd() * 2 * Math.PI
      const afstand = dagKm * (nachten + 1) * 0.7 * 1000 // hemelsbreed, de route is langer
      const doel = [start.coords[0] + (afstand * Math.cos(hoek)) / 111320, start.coords[1] + (afstand * Math.sin(hoek)) / (111320 * Math.cos((start.coords[0] * Math.PI) / 180))]
      const eind = dichtstbij(doel, 5000)
      if (eind.soort === 'punt' || !opLand(eind.coords, data.land)) { i--; continue }
      const omweg = rnd() < 0.4 ? 0.5 : 0
      gevallen.push({
        id, soort: 'tocht', start, eind, doelKm: dagKm, ...meta,
        trip: { modus: 'ab', start: start.coords, eind: eind.coords, nachten, omweg, filters: { soorten: ['Groene Boekje', 'Trekkersveld', 'Camping (OSM)'], openOpDatum: false, onbekendToestaan: true } },
      })
    }
  }
  return { versie: `verkennen-${seed}`, gebieden: [], gevallen }
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const [seed = new Date().toISOString().slice(0, 10), aantal = '60', uit = `/tmp/verken-${seed}.json`] = process.argv.slice(2)
  const set = verken(seed, +aantal)
  fs.writeFileSync(uit, JSON.stringify(set))
  const n = {}
  for (const g of set.gevallen) n[g.soort] = (n[g.soort] || 0) + 1
  console.log(`${set.gevallen.length} gevallen (${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(', ')}) → ${uit}`)
}
