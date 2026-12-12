// Grensstrook: de vooraf bewerkte graaf ook een stukje over de grens, in België en Duitsland, zodat de
// Paadjes-router bij de grens niet hoeft terug te vallen op BRouter (docs/GRENSSTROOK.md).
//
//   node tools/graaf/grensstrook.mjs --provincies <map met de 12 .poly> --km 10 --uit <map> [buitenland.poly ...]
//
// Welke blokken (zoom 12, zo'n 6 × 6 km): elk blok met een meetpunt dat buiten de provincies ligt, binnen
// --km van een provincie, en (met buitenland-polygonen, bv. Geofabrik belgium.poly) in een van die landen. Dat
// zijn de blokken net over de grens én de randblokken die NL en buitenland delen: die worden zo helemaal gevuld.
// Zee buiten de provincies valt erbuiten zodra er buitenland-polygonen zijn (anders telt ze mee, als leeg blok).
//
// Schrijft in <map>: regio.json (voor bouw.mjs --regio; met de losse lijst blokken), bbox.txt (voor
// bron_pbf.py) en strook.poly (de blokken als rechthoeken, voor osmium extract).
import fs from 'node:fs'
import path from 'node:path'
import { naarRd } from '../../public/kern.js'
import { tegelXY } from '../../public/osmtegels.js'
import { leesPoly, inGebied } from './samenvoeg.mjs'

export const STROOK_KM = 10
const CEL = 2000 // m: rastercel voor het zoeken naar de dichtstbijzijnde grenslijn

/** Linkerbovenhoek [lat, lon] van tegel (x, y). */
export function tegelHoek(x, y, zoom = 12) {
  const n = 2 ** zoom
  return [(Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI, (x / n) * 360 - 180]
}

/**
 * Afstand (m, in RD) van een punt tot de rand van de gebieden, met een raster van de randlijnen. Alleen tot
 * 'max' nauwkeurig: verder weg geeft Infinity.
 */
export function maakAfstand(gebieden, max) {
  const cellen = new Map()
  const r = Math.ceil(max / CEL)
  for (const ringen of gebieden) for (const { ring } of ringen) {
    let vorige = null
    for (const [lon, lat] of ring) {
      const p = naarRd(lon, lat)
      if (vorige) {
        const seg = [vorige[0], vorige[1], p[0], p[1]]
        const [cx0, cx1] = [Math.floor(Math.min(seg[0], seg[2]) / CEL), Math.floor(Math.max(seg[0], seg[2]) / CEL)]
        const [cy0, cy1] = [Math.floor(Math.min(seg[1], seg[3]) / CEL), Math.floor(Math.max(seg[1], seg[3]) / CEL)]
        for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
          const k = cx + ',' + cy
          const l = cellen.get(k)
          if (l) l.push(seg)
          else cellen.set(k, [seg])
        }
      }
      vorige = p
    }
  }
  return (x, y) => {
    const cx = Math.floor(x / CEL)
    const cy = Math.floor(y / CEL)
    let beste = Infinity
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      const l = cellen.get(cx + dx + ',' + (cy + dy))
      if (l) for (const [ax, ay, bx, by] of l) {
        const vx = bx - ax
        const vy = by - ay
        const t = vx || vy ? Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy))) : 0
        const d = Math.hypot(x - ax - t * vx, y - ay - t * vy)
        if (d < beste) beste = d
      }
    }
    return beste <= max ? beste : Infinity
  }
}

/** Meetpunten (lon, lat) van blok (x, y) op zoom 12: een raster van n × n, hoeken en randen inbegrepen. */
export function blokPunten(x, y, n = 9) {
  const [lat0, lon0] = tegelHoek(x, y, 12)
  const [lat1, lon1] = tegelHoek(x + 1, y + 1, 12)
  const uit = []
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) uit.push([lon0 + ((lon1 - lon0) * i) / (n - 1), lat0 + ((lat1 - lat0) * j) / (n - 1)])
  return uit
}

/** Omhullende (lon/lat) van gebieden: [w, z, o, n]. */
function omhullende(gebieden) {
  let [w, z, o, n] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const ringen of gebieden) for (const { ring } of ringen) for (const [lon, lat] of ring) {
    if (lon < w) w = lon
    if (lon > o) o = lon
    if (lat < z) z = lat
    if (lat > n) n = lat
  }
  return [w, z, o, n]
}

/**
 * De blokken ([x, y], zoom 12) van de grensstrook: een meetpunt buiten de provincies, binnen km van een provincie
 * en (als 'buitenland' gegeven is) in een van die gebieden.
 */
export function strookBlokken(provincies, { km = STROOK_KM, buitenland = null, n = 9 } = {}) {
  const max = km * 1000
  const afstand = maakAfstand(provincies, max)
  const [w, z, o, nn] = omhullende(provincies)
  const marge = (km + 7) / 70 // graden, ruim (1° lon ≈ 70 km hier)
  const [x0, y0] = tegelXY(nn + marge, w - marge, 12)
  const [x1, y1] = tegelXY(z - marge, o + marge, 12)
  const uit = []
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    for (const [lon, lat] of blokPunten(x, y, n)) {
      const [px, py] = naarRd(lon, lat)
      if (afstand(px, py) > max) continue
      if (inGebied(lon, lat, provincies)) continue
      if (buitenland && !inGebied(lon, lat, buitenland)) continue
      uit.push([x, y])
      break
    }
  }
  return uit
}

/** De blokken als .poly (osmium): per kolom de aaneengesloten blokken als één rechthoek. */
export function strookPoly(blokken, naam = 'grensstrook') {
  const perX = new Map()
  for (const [x, y] of blokken) {
    if (!perX.has(x)) perX.set(x, [])
    perX.get(x).push(y)
  }
  const regels = [naam]
  let i = 0
  for (const x of [...perX.keys()].sort((a, b) => a - b)) {
    const ys = perX.get(x).sort((a, b) => a - b)
    for (let k = 0; k < ys.length;) {
      let e = k
      while (e + 1 < ys.length && ys[e + 1] === ys[e] + 1) e++
      const [lat0, lon0] = tegelHoek(x, ys[k], 12)
      const [lat1, lon1] = tegelHoek(x + 1, ys[e] + 1, 12)
      regels.push(String(++i))
      for (const [lon, lat] of [[lon0, lat0], [lon1, lat0], [lon1, lat1], [lon0, lat1], [lon0, lat0]]) regels.push(`   ${lon.toFixed(7)}   ${lat.toFixed(7)}`)
      regels.push('END')
      k = e + 1
    }
  }
  regels.push('END')
  return regels.join('\n') + '\n'
}

/** regio.json voor bouw.mjs: de omhullende rechthoek plus de losse lijst blokken (laadRegio gebruikt die). */
export function strookRegio(blokken, km, naam = 'grensstrook') {
  const xs = blokken.map((b) => b[0])
  const ys = blokken.map((b) => b[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [n, w] = tegelHoek(x0, y0, 12)
  const [z, o] = tegelHoek(x1 + 1, y1 + 1, 12)
  return {
    naam,
    omschrijving: `Grensstrook: de blokken tot ${km} km over de grens met België en Duitsland (tools/graaf/grensstrook.mjs)`,
    zoom: 12,
    strookKm: km,
    blokken_x: [x0, x1],
    blokken_y: [y0, y1],
    blokken_lijst: [...blokken].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    bbox_lonlat: [w, z, o, n].map((v) => +v.toFixed(4)),
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2)
  const arg = (naam) => { const i = args.indexOf(naam); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v }
  const provMap = arg('--provincies')
  const km = Number(arg('--km') ?? STROOK_KM)
  const uit = arg('--uit')
  if (!provMap || !uit) throw new Error('gebruik: grensstrook.mjs --provincies <map> --km 10 --uit <map> [buitenland.poly ...]')
  const lees = (p) => leesPoly(fs.readFileSync(p, 'utf8'))
  const provincies = fs.readdirSync(provMap).filter((f) => f.endsWith('.poly')).sort().map((f) => lees(path.join(provMap, f)))
  const buitenland = args.length ? args.map(lees) : null
  const t0 = Date.now()
  const blokken = strookBlokken(provincies, { km, buitenland })
  const regio = strookRegio(blokken, km)
  fs.mkdirSync(uit, { recursive: true })
  fs.writeFileSync(path.join(uit, 'regio.json'), JSON.stringify(regio, null, 1))
  fs.writeFileSync(path.join(uit, 'bbox.txt'), regio.bbox_lonlat.join(' '))
  fs.writeFileSync(path.join(uit, 'strook.poly'), strookPoly(blokken))
  console.log(JSON.stringify({ km, blokken: blokken.length, buitenland: buitenland ? args.map((p) => path.basename(p)) : null, bbox: regio.bbox_lonlat, seconden: (Date.now() - t0) / 1000 }))
}
