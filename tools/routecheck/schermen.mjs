// Routecheck: per dag een kaartbeeld van de route uit draai.mjs, om zelf te bekijken (R6). De route in de
// kleuren van de ondergrond (kaarttokens.js), van- en naar-punt, uitstulpingen (rode ring op het keerpunt) en
// stukken over drukke wegen (dikke rand). De kaart is de kaart van de app (kaartstijl.js, OpenFreeMap).
// Vraagt de lokale server (python3 tools/serve.py) en netwerk naar tiles.openfreemap.org.
//
//   node tools/routecheck/schermen.mjs <uitmap van draai.mjs> [filter]
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const [map = 'routecheck-uit', filter = ''] = process.argv.slice(2)
const BASIS = (process.env.ONVERHARD_URL || 'http://localhost:8765/nopaves/')
const KIJKER = BASIS + '__routecheck.html'
const HTML = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="vendor/maplibre-gl.css">
<style>html,body,#k{margin:0;height:100%}#t{position:absolute;left:8px;top:8px;background:#F7F7F1;font:14px/1.35 sans-serif;padding:6px 9px;border:1.5px solid #26291F;border-radius:6px;max-width:70%;z-index:2}</style>
</head><body><div id="k"></div><div id="t"></div>
<script src="vendor/maplibre-gl.js"></script>
<script type="module">
import { kaartStijl, koppelKorrels } from './kaartstijl.js'
import { kaartTokens } from './kaarttokens.js'
const tk = kaartTokens(false)
window.toon = (d) => new Promise((klaar) => {
  document.getElementById('t').textContent = d.titel
  const kaart = new maplibregl.Map({ container: 'k', style: kaartStijl(false), bounds: d.bounds, fitBoundsOptions: { padding: 60 }, attributionControl: false, preserveDrawingBuffer: true })
  koppelKorrels(kaart)
  kaart.on('load', () => {
    const kleur = ['match', ['get', 'k'], 'onverhard', tk.ondergrond?.onverhard || '#2F7D4A', 'half verhard', tk.ondergrond?.half || '#C98A12', 'open verharding', tk.ondergrond?.open || '#A64F86', 'gesloten verharding', tk.ondergrond?.gesloten || '#3D4250', '#ABA69A']
    kaart.addSource('r', { type: 'geojson', data: d.stukken })
    kaart.addLayer({ id: 'rand', type: 'line', source: 'r', paint: { 'line-color': '#F7F7F1', 'line-width': 8 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
    kaart.addLayer({ id: 'druk', type: 'line', source: 'r', filter: ['==', ['get', 'druk'], 1], paint: { 'line-color': '#D7263D', 'line-width': 12, 'line-opacity': 0.55 } })
    kaart.addLayer({ id: 'lijn', type: 'line', source: 'r', paint: { 'line-color': kleur, 'line-width': 4.5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
    kaart.addSource('p', { type: 'geojson', data: d.punten })
    kaart.addLayer({ id: 'keer', type: 'circle', source: 'p', filter: ['==', ['get', 's'], 'keer'], paint: { 'circle-radius': 14, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#D7263D', 'circle-stroke-width': 3 } })
    kaart.addLayer({ id: 'pin', type: 'circle', source: 'p', filter: ['!=', ['get', 's'], 'keer'], paint: { 'circle-radius': 7, 'circle-color': ['match', ['get', 's'], 'van', '#26291F', '#F7F7F1'], 'circle-stroke-color': '#26291F', 'circle-stroke-width': 2.5 } })
    kaart.addLayer({ id: 'naam', type: 'symbol', source: 'p', filter: ['!=', ['get', 's'], 'keer'], layout: { 'text-field': ['get', 'naam'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-offset': [0, 1.3], 'text-anchor': 'top' }, paint: { 'text-halo-color': '#F7F7F1', 'text-halo-width': 2, 'text-color': '#26291F' } })
    kaart.once('idle', () => setTimeout(klaar, 300))
  })
})
</script></body></html>`

const DRUK = /highway=(primary|secondary|tertiary|trunk)/

/** GeoJSON van één dag: stukken met hun klasse, en de punten. */
export function dagGeojson(dag) {
  const coords = dag.route.coords
  // de stukken hebben afstanden langs de route; snij de lijn op die afstanden
  const cum = [0]
  const R = 6371008.8
  const rad = (g) => (g * Math.PI) / 180
  for (let i = 1; i < coords.length; i++) {
    const [a, b] = [coords[i - 1], coords[i]]
    const x = rad(b[1] - a[1]) * Math.cos(rad((a[0] + b[0]) / 2))
    const y = rad(b[0] - a[0])
    cum.push(cum[i - 1] + R * Math.hypot(x, y))
  }
  const totaal = cum[cum.length - 1]
  const schaal = dag.route.stukken.length ? totaal / dag.route.stukken[dag.route.stukken.length - 1][1] : 1
  const op = (d) => {
    let i = cum.findIndex((c) => c >= d)
    if (i <= 0) return coords[Math.max(0, i)]
    const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)
    return [coords[i - 1][0] + t * (coords[i][0] - coords[i - 1][0]), coords[i - 1][1] + t * (coords[i][1] - coords[i - 1][1])]
  }
  const features = []
  for (const [van, tot, klasse, tags] of dag.route.stukken) {
    const a = van * schaal
    const b = tot * schaal
    const lijn = [op(a), ...coords.filter((_, i) => cum[i] > a && cum[i] < b), op(b)].map(([la, lo]) => [lo, la])
    features.push({ type: 'Feature', properties: { k: klasse, druk: DRUK.test(tags || '') ? 1 : 0 }, geometry: { type: 'LineString', coordinates: lijn } })
  }
  if (!features.length) features.push({ type: 'Feature', properties: { k: 'onbekend', druk: 0 }, geometry: { type: 'LineString', coordinates: coords.map(([la, lo]) => [lo, la]) } })
  const punten = [
    { type: 'Feature', properties: { s: 'van', naam: dag.van.naam }, geometry: { type: 'Point', coordinates: [dag.van.coords[1], dag.van.coords[0]] } },
    { type: 'Feature', properties: { s: 'naar', naam: dag.naar.naam }, geometry: { type: 'Point', coordinates: [dag.naar.coords[1], dag.naar.coords[0]] } },
    ...((dag.rapport && dag.rapport.uitstulpingen) || []).map((u) => ({ type: 'Feature', properties: { s: 'keer' }, geometry: { type: 'Point', coordinates: [u.keerpunt[1], u.keerpunt[0]] } })),
  ]
  let [z, w, n, o] = [90, 180, -90, -180]
  for (const [la, lo] of coords) { z = Math.min(z, la); n = Math.max(n, la); w = Math.min(w, lo); o = Math.max(o, lo) }
  return { stukken: { type: 'FeatureCollection', features }, punten: { type: 'FeatureCollection', features: punten }, bounds: [[w, z], [o, n]] }
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined
  const browser = await chromium.launch({ proxy, executablePath: process.env.CHROMIUM_PAD || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const ctx = await browser.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 })
  await ctx.route(KIJKER, (r) => r.fulfill({ contentType: 'text/html', body: HTML }))
  const page = await ctx.newPage()
  const bestanden = fs.readdirSync(map).filter((f) => f.endsWith('.json') && f !== 'samenvatting.json' && f.includes(filter))
  for (const f of bestanden) {
    const t = JSON.parse(fs.readFileSync(path.join(map, f), 'utf8'))
    for (const dag of t.dagen) {
      if (!dag.route) continue
      const r = dag.rapport
      const titel = `${t.id} dag ${dag.dag}: ${dag.van.naam} → ${dag.naar.naam} · ${dag.route.km.toFixed(1)} km${r ? ` · ${r.oordeel}${r.fouten.length ? ': ' + r.fouten.map((x) => x.tekst).join('; ') : ''}` : ''}`
      await page.goto(KIJKER)
      const zoom = process.env.ZOOM ? JSON.parse(process.env.ZOOM) : null // [[w, z], [o, n]]: inzoomen op een plek
      await page.evaluate((d) => window.toon(d), { ...dagGeojson(dag), ...(zoom ? { bounds: zoom } : {}), titel })
      const uit = path.join(map, `${t.id}-dag${dag.dag}${zoom ? '-zoom' : ''}.png`)
      await page.screenshot({ path: uit })
      console.log(uit)
    }
  }
  await browser.close()
}
