// Gravel-onderzoek (docs/GRAVEL.md §9): meet langs GPX-routes welke wegsoort, ondergrond en fietstoegang
// (OpenFreeMap-tegels, zoom 14) de route volgt. Elke 25 m een punt, gekoppeld aan de dichtstbijzijnde weg binnen 15 m.
//
//   node tools/gravel/meet_routes.mjs <map-met-gpx> uit.ndjson
//
// De GPX-bestanden zelf staan niet in de repo (auteursrecht van de makers); docs/gravel/routes.md zegt waar ze staan.
// Let op: op 15 m kan een punt aan een parallel voetpad hangen in plaats van aan het fietspad ernaast.
import { Lezer, packed, leesWaarde } from '../../public/kern.js'
import { tegelXY } from '../../public/osmtegels.js'
import fs from 'node:fs'
import zlib from 'node:zlib'
const [map, uit] = process.argv.slice(2)
const tj = await (await fetch('https://tiles.openfreemap.org/planet')).json()
const URL = tj.tiles[0]
const cache = new Map()
const R = 6371000, rad = Math.PI / 180
async function tegel(x, y) {
  const k = x + '/' + y
  if (cache.has(k)) return cache.get(k)
  let buf = Buffer.from(await (await fetch(URL.replace('{z}', 14).replace('{x}', x).replace('{y}', y))).arrayBuffer())
  if (buf[0] === 0x1f) buf = zlib.gunzipSync(buf)
  const lijnen = []
  const l = new Lezer(new Uint8Array(buf))
  while (!l.klaar()) { const [nr, t] = l.veld(); if (nr !== 3 || t !== 2) { l.sla(t); continue }
    const laag = new Lezer(l.stuk()); let naam = '', ext = 4096; const fs_ = [], ks = [], vs = []
    while (!laag.klaar()) { const [a, b] = laag.veld(); if (a === 1 && b === 2) naam = new TextDecoder().decode(laag.stuk()); else if (a === 2 && b === 2) fs_.push(laag.stuk()); else if (a === 3 && b === 2) ks.push(new TextDecoder().decode(laag.stuk())); else if (a === 4 && b === 2) vs.push(laag.stuk()); else if (a === 5 && b === 0) ext = laag.varint(); else laag.sla(b) }
    if (naam !== 'transportation') continue
    const T = 2 ** 14 * ext
    for (const f of fs_) { const fl = new Lezer(f); let tags = [], soort = 0, geom = []
      while (!fl.klaar()) { const [a, b] = fl.veld(); if (a === 2 && b === 2) tags = packed(fl.stuk()); else if (a === 3 && b === 0) soort = fl.varint(); else if (a === 4 && b === 2) geom = packed(fl.stuk()); else fl.sla(b) }
      if (soort !== 2) continue
      const p = {}; for (let i = 0; i + 1 < tags.length; i += 2) p[ks[tags[i]]] = leesWaarde(vs[tags[i + 1]])
      let cx = 0, cy = 0, st = null
      for (let i = 0; i < geom.length;) { const cmd = geom[i] & 7, cnt = geom[i] >> 3; i++; if (cmd === 7) continue
        for (let k = 0; k < cnt; k++) { const dx = (geom[i] >>> 1) ^ -(geom[i] & 1), dy = (geom[i + 1] >>> 1) ^ -(geom[i + 1] & 1); i += 2; cx += dx; cy += dy
          const px = x * ext + cx, py = y * ext + cy
          const pt = [Math.atan(Math.sinh(Math.PI * (1 - 2 * py / T))) / rad, px / T * 360 - 180]
          if (cmd === 1) { st = [pt]; lijnen.push({ p, pts: st }) } else st.push(pt) } }
    } }
  cache.set(k, lijnen)
  return lijnen
}
function afstandTotLijn(pt, pts) { // meters, lokaal plat
  const kx = R * rad * Math.cos(pt[0] * rad), ky = R * rad
  let best = Infinity
  for (let i = 1; i < pts.length; i++) {
    const ax = (pts[i - 1][1] - pt[1]) * kx, ay = (pts[i - 1][0] - pt[0]) * ky, bx = (pts[i][1] - pt[1]) * kx, by = (pts[i][0] - pt[0]) * ky
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy
    let t = L ? -(ax * dx + ay * dy) / L : 0; t = Math.max(0, Math.min(1, t))
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy))
  }
  return best
}
const hav = (a, b) => { const dl = (b[0] - a[0]) * rad, dn = (b[1] - a[1]) * rad; const h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) }
const out = fs.createWriteStream(uit)
for (const f of fs.readdirSync(map).filter((f) => f.endsWith('.gpx')).sort()) {
  const tekst = fs.readFileSync(map + '/' + f, 'utf8')
  let pts = [...tekst.matchAll(/<trkpt[^>]*?lat="([-\d.]+)"[^>]*?lon="([-\d.]+)"|<trkpt[^>]*?lon="([-\d.]+)"[^>]*?lat="([-\d.]+)"/g)].map((m) => m[1] ? [+m[1], +m[2]] : [+m[4], +m[3]])
  if (pts.length < 2) pts = [...tekst.matchAll(/<rtept[^>]*?lat="([-\d.]+)"[^>]*?lon="([-\d.]+)"/g)].map((m) => [+m[1], +m[2]])
  // herbemonsteren op 25 m
  // echt herbemonsteren: elke 25 m langs de lijn een punt (ook op lange rechte stukken zonder tussenpunten)
  const monster = [pts[0]]; let volgende = 25, lengte = 0
  for (let i = 1; i < pts.length; i++) { const d = hav(pts[i - 1], pts[i])
    while (d > 0 && volgende <= lengte + d) { const t = (volgende - lengte) / d; monster.push([pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])]); volgende += 25 }
    lengte += d }
  const telling = {}
  const tel = (k, v) => { telling[k] ||= {}; telling[k][v] = (telling[k][v] || 0) + 1 }
  for (const pt of monster) {
    const [x, y] = tegelXY(pt[0], pt[1])
    let best = null, bd = 15
    for (const ln of await tegel(x, y)) { const d = afstandTotLijn(pt, ln.pts); if (d < bd) { bd = d; best = ln.p } }
    if (!best) { tel('soort', 'geen weg binnen 15 m'); continue }
    const soort = best.class === 'path' || best.class === 'track' ? best.subclass || best.class : best.class
    tel('soort', soort); tel('surface', best.surface || '—'); tel('bicycle', best.bicycle || '—'); tel('mtb', best.mtb_scale ?? '—')
    tel('combi', `${soort}|${best.surface || '—'}|${best.bicycle || '—'}`)
  }
  out.write(JSON.stringify({ route: f.replace('.gpx', ''), km: +(lengte / 1000).toFixed(1), punten: monster.length, telling }) + '\n')
  console.error(f, (lengte / 1000).toFixed(1), 'km')
}
out.end()
