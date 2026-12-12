// Meting (docs/KAARTLAGEN-ROUTENETWERKEN.md, stap B): hoeveel onverhard pad ligt in een bewegwijzerde
// wandelroute, en hoeveel van een wandelroute is onverhard? Bron: de OpenFreeMap-tegels die de app al laadt.
// Wegen en ondergrond uit de laag transportation (zoals de app ze leest, osmKlasse), routes uit
// transportation_name (velden route_N_network: lwn, rwn, nwn, iwn). Alleen meten; verandert niets aan de router.
//
//   node tools/onverhard/meet_wandelroutes.mjs [--straal 2] [--json uit.json]
//
// Per gebied (2·straal+1)² tegels op zoom 14. Elke 5 m van een routelijn zoekt de dichtstbijzijnde weg binnen 3 m
// (SNAP_M) en telt die meters bij de ondergrondklasse van die weg. Alleen punten binnen de eigen tegel tellen,
// zodat de bufferrand van een tegel niet dubbel meetelt.
import { leesOsmTegel } from '../../public/osmtegels.js'
import { Lezer, packed, leesWaarde, naarRd, osmKlasse, groep, SNAP_M } from '../../public/kern.js'
import { writeFileSync } from 'node:fs'

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const STRAAL = Number(arg('--straal', 2))
const Z = 14
const STAP = 5
const GEBIEDEN = {
  'Veluwe (Hoog Soeren)': [52.19, 5.86],
  'Utrechtse Heuvelrug': [52.05, 5.30],
  'Drenthe (Dwingelderveld)': [52.81, 6.40],
  'Kennemerduinen': [52.40, 4.58],
  'Brabant (Loonse en Drunense Duinen)': [51.65, 5.12],
  'Delft en Midden-Delfland': [52.00, 4.36],
}

const tj = await (await fetch('https://tiles.openfreemap.org/planet')).json()
const SJABLOON = tj.tiles[0]
const tegelXY = (lat, lon) => {
  const n = 2 ** Z
  const r = (lat * Math.PI) / 180
  return [Math.floor(((lon + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)]
}
const naarLatLon = (x, y, gx, gy, ext) => {
  const tot = 2 ** Z * ext
  const lon = ((x * ext + gx) / tot) * 360 - 180
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y * ext + gy)) / tot))) * 180) / Math.PI
  return [lon, lat]
}
const binnenTegel = (x, y, lon, lat) => { const [tx, ty] = tegelXY(lat, lon); return tx === x && ty === y }

/** Routelijnen uit transportation_name: [{ netwerken: Set, namen: Set, xy: [[x,y],...] }] in RD. */
function leesRoutes(bytes, x, y) {
  const uit = []
  const l = new Lezer(bytes)
  while (!l.klaar()) {
    const [nr, t] = l.veld()
    if (nr !== 3 || t !== 2) { l.sla(t); continue }
    const laag = new Lezer(l.stuk())
    let naam = ''; let ext = 4096; const fs = []; const ks = []; const vs = []
    while (!laag.klaar()) {
      const [n, tt] = laag.veld()
      if (n === 1 && tt === 2) naam = new TextDecoder().decode(laag.stuk())
      else if (n === 2 && tt === 2) fs.push(laag.stuk())
      else if (n === 3 && tt === 2) ks.push(new TextDecoder().decode(laag.stuk()))
      else if (n === 4 && tt === 2) vs.push(laag.stuk())
      else if (n === 5 && tt === 0) ext = laag.varint()
      else laag.sla(tt)
    }
    if (naam !== 'transportation_name') continue
    for (const f of fs) {
      const fl = new Lezer(f); let tags = []; let geom = []; let soort = 0
      while (!fl.klaar()) {
        const [n, tt] = fl.veld()
        if (n === 2 && tt === 2) tags = packed(fl.stuk())
        else if (n === 3 && tt === 0) soort = fl.varint()
        else if (n === 4 && tt === 2) geom = packed(fl.stuk())
        else fl.sla(tt)
      }
      if (soort !== 2) continue
      const p = {}
      for (let i = 0; i + 1 < tags.length; i += 2) p[ks[tags[i]]] = leesWaarde(vs[tags[i + 1]])
      const netwerken = new Set(); const namen = new Set()
      for (const k in p) {
        const m = /^route_(\d+)_network$/.exec(k)
        if (m && /^[ilrn]wn$/.test(p[k])) { netwerken.add(p[k]); namen.add(p[`route_${m[1]}_name`] || p[`route_${m[1]}_ref`] || '?') }
      }
      if (!netwerken.size) continue
      let cx = 0; let cy = 0; let cur = null
      for (let i = 0; i < geom.length;) {
        const cmd = geom[i] & 7; const aantal = geom[i] >> 3; i++
        if (cmd === 7) continue
        for (let k = 0; k < aantal; k++) {
          cx += (geom[i] >>> 1) ^ -(geom[i] & 1); cy += (geom[i + 1] >>> 1) ^ -(geom[i + 1] & 1); i += 2
          if (cmd === 1) { cur = { netwerken, namen, xy: [] }; uit.push(cur) }
          const [lon, lat] = naarLatLon(x, y, cx, cy, ext)
          cur.xy.push([...naarRd(lon, lat), lon, lat])
        }
      }
    }
  }
  return uit
}

function* langs(xy) {
  for (let i = 1; i < xy.length; i++) {
    const [ax, ay] = xy[i - 1]; const [bx, by] = xy[i]
    const d = Math.hypot(bx - ax, by - ay); const n = Math.max(1, Math.round(d / STAP))
    for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; yield [ax + (bx - ax) * f, ay + (by - ay) * f, d / n, xy[i - 1], xy[i], f] }
  }
}

const KLASSEN = ['onverhard', 'half verhard', 'open verharding', 'gesloten verharding', 'onbekend']
const resultaat = {}
for (const [gebied, [la, lo]] of Object.entries(GEBIEDEN)) {
  const [x0, y0] = tegelXY(la, lo)
  const weg = Object.fromEntries(KLASSEN.map((k) => [k, 0])) // meters weg per klasse
  const route = Object.fromEntries(KLASSEN.map((k) => [k, 0])) // meters wandelroute per klasse
  const perNet = {}; const namen = new Map(); let geenWeg = 0
  for (let dx = -STRAAL; dx <= STRAAL; dx++) for (let dy = -STRAAL; dy <= STRAAL; dy++) {
    const x = x0 + dx; const y = y0 + dy
    const bytes = new Uint8Array(await (await fetch(SJABLOON.replace('{z}', Z).replace('{x}', x).replace('{y}', y))).arrayBuffer())
    // wegen met klasse, in RD, plus een rasterindex van 20 m
    const wegen = leesOsmTegel(bytes, x, y, 0, { lagen: ['transportation'] }).filter((w) => w.tags.highway)
    const idx = new Map()
    const segs = []
    for (const w of wegen) {
      const k = osmKlasse(Object.entries(w.tags).map(([a, b]) => `${a}=${b}`).join(' ')).klasse
      const xy = w.geometry.map((g) => [...naarRd(g.lon, g.lat), g.lon, g.lat])
      for (const [px, py, d, a, b, f] of langs(xy)) {
        const lon = a[2] + (b[2] - a[2]) * f; const lat = a[3] + (b[3] - a[3]) * f
        if (binnenTegel(x, y, lon, lat)) weg[k] += d
      }
      for (let i = 1; i < xy.length; i++) {
        const s = segs.push([xy[i - 1], xy[i], k]) - 1
        const [ax, ay] = xy[i - 1]; const [bx, by] = xy[i]
        for (let gx = Math.floor(Math.min(ax, bx) / 20) - 1; gx <= Math.floor(Math.max(ax, bx) / 20) + 1; gx++)
          for (let gy = Math.floor(Math.min(ay, by) / 20) - 1; gy <= Math.floor(Math.max(ay, by) / 20) + 1; gy++) {
            const key = gx + ',' + gy; if (!idx.has(key)) idx.set(key, []); idx.get(key).push(s)
          }
      }
    }
    for (const r of leesRoutes(bytes, x, y)) {
      for (const [px, py, d, a, b, f] of langs(r.xy)) {
        const lon = a[2] + (b[2] - a[2]) * f; const lat = a[3] + (b[3] - a[3]) * f
        if (!binnenTegel(x, y, lon, lat)) continue
        let best = SNAP_M; let k = null
        for (const s of idx.get(Math.floor(px / 20) + ',' + Math.floor(py / 20)) || []) {
          const [[ax, ay], [bx, by], kl] = segs[s]
          const vx = bx - ax; const vy = by - ay; const L = vx * vx + vy * vy
          const t = L ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0
          const e = Math.hypot(px - ax - t * vx, py - ay - t * vy)
          if (e <= best) { best = e; k = kl }
        }
        if (!k) { geenWeg += d; continue }
        route[k] += d
        for (const n of r.netwerken) { perNet[n] ??= { zacht: 0, totaal: 0 }; perNet[n].totaal += d; if (groep(k) === 'zacht') perNet[n].zacht += d }
        for (const nm of r.namen) namen.set(nm, (namen.get(nm) || 0) + d)
      }
    }
  }
  const zacht = (o) => o.onverhard + o['half verhard']
  const tot = (o) => KLASSEN.reduce((s, k) => s + o[k], 0)
  resultaat[gebied] = {
    tegels: (2 * STRAAL + 1) ** 2,
    km_weg: Math.round(tot(weg) / 1000),
    km_zacht: Math.round(zacht(weg) / 1000),
    km_route: Math.round(tot(route) / 1000),
    route_zacht_pct: Math.round((100 * zacht(route)) / Math.max(1, tot(route))),
    zacht_in_route_pct: Math.round((100 * zacht(route)) / Math.max(1, zacht(weg))),
    weg_zacht_pct: Math.round((100 * zacht(weg)) / Math.max(1, tot(weg))),
    route_geen_weg_km: Math.round(geenWeg / 100) / 10,
    per_netwerk: Object.fromEntries(Object.entries(perNet).map(([n, v]) => [n, { km: Math.round(v.totaal / 1000), zacht_pct: Math.round((100 * v.zacht) / v.totaal) }])),
    langste_routes: [...namen].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, m]) => `${n} (${Math.round(m / 100) / 10} km)`),
  }
  console.log(gebied, JSON.stringify(resultaat[gebied]))
}
const j = arg('--json'); if (j) writeFileSync(j, JSON.stringify({ bron: SJABLOON, datum: new Date().toISOString().slice(0, 10), straal: STRAAL, resultaat }, null, 1))
