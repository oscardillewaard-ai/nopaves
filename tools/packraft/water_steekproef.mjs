// Packraft-onderzoek (docs/PACKRAFTEN.md): telt waterlijnen (OMT-laag waterway) per klasse en lengte, en watervlakken
// (laag water) in een kader, uit de OpenFreeMap-tegels (zoom 14). Lengtes zijn iets te hoog door de tegelrand.
// Gebruik: node tools/packraft/water_steekproef.mjs <naam> <zuid> <west> <noord> <oost>
import { Lezer, leesWaarde } from '../../public/kern.js'
const [naam, z, w, n, o] = process.argv.slice(2); const Z = 14
const tx = (lon) => Math.floor((+lon + 180) / 360 * 2 ** Z)
const ty = (lat) => { const r = +lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** Z) }
const tj = await (await fetch('https://tiles.openfreemap.org/planet')).json(); const sj = tj.tiles[0]
const x0 = tx(w), x1 = tx(o), y0 = ty(n), y1 = ty(z)
const latMid = (+z + +n) / 2, mPerTegel = 40075016 * Math.cos(latMid * Math.PI / 180) / 2 ** Z
const lijn = {}, vlak = {}, namen = {}
const zz = (v) => (v >>> 1) ^ -(v & 1)
for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
  const r = await fetch(sj.replace('{z}', Z).replace('{x}', x).replace('{y}', y)); if (!r.ok) continue
  const l = new Lezer(new Uint8Array(await r.arrayBuffer()))
  while (!l.klaar()) {
    const [nr, t] = l.veld(); if (nr !== 3 || t !== 2) { l.sla(t); continue }
    const laag = new Lezer(l.stuk()); let ln = '', ext = 4096; const fs = [], ks = [], vs = []
    while (!laag.klaar()) { const [a, b] = laag.veld(); if (a === 1 && b === 2) ln = new TextDecoder().decode(laag.stuk()); else if (a === 2 && b === 2) fs.push(laag.stuk()); else if (a === 3 && b === 2) ks.push(new TextDecoder().decode(laag.stuk())); else if (a === 4 && b === 2) vs.push(laag.stuk()); else if (a === 5 && b === 0) ext = laag.varint(); else laag.sla(b) }
    if (ln !== 'waterway' && ln !== 'water') continue
    const waarden = vs.map((v) => leesWaarde(v))
    for (const f of fs) {
      const fl = new Lezer(f); let tags = [], geo = [], typ = 0
      while (!fl.klaar()) { const [a, b] = fl.veld(); if (a === 2 && b === 2) { const s = new Lezer(fl.stuk()); while (!s.klaar()) tags.push(s.varint()) } else if (a === 3 && b === 0) typ = fl.varint(); else if (a === 4 && b === 2) { const s = new Lezer(fl.stuk()); while (!s.klaar()) geo.push(s.varint()) } else fl.sla(b) }
      const p = {}; for (let i = 0; i < tags.length; i += 2) p[ks[tags[i]]] = waarden[tags[i + 1]]
      // geometrie: lengte (lijn) of oppervlak (vlak, schoenveter)
      let i = 0, cx = 0, cy = 0, len = 0, opp = 0, ring = []
      const sluit = () => { let s = 0; for (let k = 0; k < ring.length; k++) { const [a1, b1] = ring[k], [a2, b2] = ring[(k + 1) % ring.length]; s += a1 * b2 - a2 * b1 } opp += s / 2; ring = [] }
      while (i < geo.length) { const c = geo[i++], cmd = c & 7, cnt = c >> 3
        if (cmd === 7) { sluit(); continue }
        for (let k = 0; k < cnt; k++) { const dx = zz(geo[i++]), dy = zz(geo[i++]); if (cmd === 2) len += Math.hypot(dx, dy); if (cmd === 1 && ring.length && typ === 3) sluit(); cx += dx; cy += dy; ring.push([cx, cy]) } }
      const s = mPerTegel / ext
      const kl = (p.class || '?') + (p.intermittent ? ' (soms droog)' : '') + (p.brunnel ? ' [' + p.brunnel + ']' : '')
      if (ln === 'waterway') { lijn[kl] = (lijn[kl] || 0) + len * s; if (p.name) namen[p.class] = (namen[p.class] || new Set()).add(p.name) }
      else { vlak[kl] = (vlak[kl] || 0) + Math.abs(opp) * s * s }
    }
  }
}
console.log(`== ${naam}: ${(x1 - x0 + 1) * (y1 - y0 + 1)} tegels, OFM ${sj.split('/').slice(-4)[0]}`)
for (const [k, v] of Object.entries(lijn).sort((a, b) => b[1] - a[1])) console.log('lijn', k.padEnd(28), (v / 1000).toFixed(1), 'km', namen[k.split(' ')[0]] ? namen[k.split(' ')[0]].size + ' namen' : '')
for (const [k, v] of Object.entries(vlak).sort((a, b) => b[1] - a[1])) console.log('vlak', k.padEnd(28), (v / 1e6).toFixed(2), 'km²')
