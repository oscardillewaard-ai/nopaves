// Ronde 2 (R5): de natuurmaat. Hoeveel van een route loopt door natuur? De routegids die Oscar als leidraad gaf
// vraagt zoveel mogelijk natuur en zo weinig mogelijk bewoonde wereld; de graaf weet dat niet (alleen wegsoort en
// ondergrond), de kaarttegels wel: natuurgebieden (laag park: nationaal park, natuurreservaat, beschermd gebied)
// en landbedekking (bos, heide, duin, moeras). Puur rekenwerk; de tegels haalt de aanroeper (bronnen.js
// natuurTegel), zodat dit ook in Node en in tests werkt.

import * as Geo from './geo.js'

export const NATUUR_ZOOM = 12 // ~6 km per tegel in Nederland; genoeg detail voor bos en heide, weinig tegels per dag
const STAP_M = 50

/** Tegel (x, y) op zoom z van een punt. */
export function tegel([lat, lon], z = NATUUR_ZOOM) {
  const n = 2 ** z
  const r = (lat * Math.PI) / 180
  return [Math.floor(((lon + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)]
}

/** Punten om de STAP_M meter langs een lijn [[lat, lon], ...]. */
export function monsters(coords, stap = STAP_M) {
  if (!coords || coords.length < 2) return coords ? coords.slice() : []
  const uit = [coords[0]]
  let rest = stap
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1]
    const b = coords[i]
    const d = Geo.afstand(a, b)
    let pos = rest
    while (pos <= d) {
      const f = pos / d
      uit.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f])
      pos += stap
    }
    rest = pos - d
  }
  return uit
}

/** Even-oneven over alle ringen van een vlak (buitenrand en gaten): ligt het punt erin? ringen: [[{lat, lon}]] */
export function inVlak([lat, lon], ringen) {
  let binnen = false
  for (const ring of ringen) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i]
      const b = ring[j]
      if ((a.lat > lat) !== (b.lat > lat) && lon < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon) binnen = !binnen
    }
  }
  return binnen
}

const omhulling = (ringen) => {
  let z = 90, w = 180, n = -90, o = -180
  for (const r of ringen) for (const p of r) { if (p.lat < z) z = p.lat; if (p.lat > n) n = p.lat; if (p.lon < w) w = p.lon; if (p.lon > o) o = p.lon }
  return [z, w, n, o]
}

/**
 * De natuurmaat van een route: { natuur, park, bos, compleet, gebieden }.
 *  - natuur: deel van de route (0..1) in een natuurgebied of in bos, heide, duin of moeras
 *  - park: deel in een natuurgebied (nationaal park, natuurreservaat, beschermd gebied)
 *  - compleet: false als een tegel niet te laden was
 *  - gebieden: namen van de natuurgebieden waar de route door gaat, langste eerst
 * @param {(z: number, x: number, y: number) => Promise<Array|null>} haalTegel
 */
export async function natuurLangs(coords, haalTegel, { zoom = NATUUR_ZOOM } = {}) {
  const pts = monsters(coords)
  if (!pts.length) return null
  const perTegel = new Map()
  for (const p of pts) {
    const [x, y] = tegel(p, zoom)
    const k = `${x}/${y}`
    if (!perTegel.has(k)) perTegel.set(k, { x, y, pts: [] })
    perTegel.get(k).pts.push(p)
  }
  let compleet = true
  let inNatuur = 0
  let inPark = 0
  const namen = new Map()
  for (const t of perTegel.values()) {
    const vlakken = await haalTegel(zoom, t.x, t.y)
    if (!vlakken) { compleet = false; continue }
    const lijst = vlakken.filter((v) => v.type === 'park' || v.type === 'natuurvlak').map((v) => ({ ...v, bb: omhulling(v.ringen) }))
    for (const p of t.pts) {
      let natuur = false
      let park = null
      for (const v of lijst) {
        const [z, w, n, o] = v.bb
        if (p[0] < z || p[0] > n || p[1] < w || p[1] > o) continue
        if (!inVlak(p, v.ringen)) continue
        natuur = true
        if (v.type === 'park') { park = v; break }
      }
      if (natuur) inNatuur++
      if (park) {
        inPark++
        if (park.naam) namen.set(park.naam, (namen.get(park.naam) || 0) + 1)
      }
    }
  }
  const n = pts.length
  return {
    natuur: inNatuur / n,
    park: inPark / n,
    compleet,
    gebieden: [...namen.entries()].sort((a, b) => b[1] - a[1]).filter(([, k]) => k * STAP_M >= 500).map(([naam]) => naam),
  }
}
