// Kaartbeeld per kant-en-klare tocht (alle dagen, de parkgrens, begin en nachten), om zelf te keuren (T6).
// Vraagt de lokale server (python3 tools/serve.py) en netwerk naar tiles.openfreemap.org.
//   node tools/tochten/beelden.mjs <werkmap van maak.mjs> [filter]
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { dagGeojson } from '../routecheck/schermen.mjs'

const [werk = '/tmp/tochten', filter = ''] = process.argv.slice(2)
const BASIS = process.env.ONVERHARD_URL || 'http://localhost:8765/nopaves/'
const KIJKER = BASIS + '__tochtbeeld.html'
const GEBIEDEN = JSON.parse(fs.readFileSync(new URL('../../public/tochten/gebieden.json', import.meta.url), 'utf8')).gebieden
const HTML = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="vendor/maplibre-gl.css">
<style>html,body,#k{margin:0;height:100%}#t{position:absolute;left:8px;top:8px;background:#F7F7F1;font:13px/1.35 sans-serif;padding:6px 9px;border:1.5px solid #26291F;border-radius:6px;max-width:80%;z-index:2;white-space:pre-line}</style>
</head><body><div id="k"></div><div id="t"></div>
<script src="vendor/maplibre-gl.js"></script>
<script type="module">
import { kaartStijl, koppelKorrels } from './kaartstijl.js'
import { kaartTokens } from './kaarttokens.js'
const tk = kaartTokens(false)
window.toon = (d) => new Promise((klaar) => {
  document.getElementById('t').textContent = d.titel
  const kaart = new maplibregl.Map({ container: 'k', style: kaartStijl(false), bounds: d.bounds, fitBoundsOptions: { padding: 50 }, attributionControl: false, preserveDrawingBuffer: true })
  koppelKorrels(kaart)
  kaart.on('load', () => {
    kaart.addSource('g', { type: 'geojson', data: d.gebied })
    kaart.addLayer({ id: 'g', type: 'line', source: 'g', paint: { 'line-color': '#26291F', 'line-width': 1.5, 'line-dasharray': [3, 2] } })
    const kleur = ['match', ['get', 'k'], 'onverhard', tk.ondergrond?.onverhard || '#2F7D4A', 'half verhard', tk.ondergrond?.half || '#C98A12', 'open verharding', tk.ondergrond?.open || '#A64F86', 'gesloten verharding', tk.ondergrond?.gesloten || '#3D4250', '#ABA69A']
    kaart.addSource('r', { type: 'geojson', data: d.stukken })
    kaart.addLayer({ id: 'rand', type: 'line', source: 'r', paint: { 'line-color': '#F7F7F1', 'line-width': 7 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
    kaart.addLayer({ id: 'druk', type: 'line', source: 'r', filter: ['==', ['get', 'druk'], 1], paint: { 'line-color': '#D7263D', 'line-width': 11, 'line-opacity': 0.55 } })
    kaart.addLayer({ id: 'lijn', type: 'line', source: 'r', paint: { 'line-color': kleur, 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
    kaart.addSource('p', { type: 'geojson', data: d.punten })
    kaart.addLayer({ id: 'keer', type: 'circle', source: 'p', filter: ['==', ['get', 's'], 'keer'], paint: { 'circle-radius': 13, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#D7263D', 'circle-stroke-width': 3 } })
    kaart.addLayer({ id: 'pin', type: 'circle', source: 'p', filter: ['!=', ['get', 's'], 'keer'], paint: { 'circle-radius': 9, 'circle-color': ['match', ['get', 's'], 'van', '#26291F', '#F7F7F1'], 'circle-stroke-color': '#26291F', 'circle-stroke-width': 2.5 } })
    kaart.addLayer({ id: 'nr', type: 'symbol', source: 'p', filter: ['!=', ['get', 's'], 'keer'], layout: { 'text-field': ['get', 'nr'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-allow-overlap': true }, paint: { 'text-color': ['match', ['get', 's'], 'van', '#F7F7F1', '#26291F'] } })
    kaart.once('idle', () => setTimeout(klaar, 300))
  })
})
</script></body></html>`

const pct = (x) => `${Math.round(x * 100)}%`
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined
const browser = await chromium.launch({ proxy, executablePath: process.env.CHROMIUM_PAD || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 1000, height: 1000 }, deviceScaleFactor: 1 })
await ctx.route(KIJKER, (r) => r.fulfill({ contentType: 'text/html', body: HTML }))
const page = await ctx.newPage()
const map = path.join(werk, 'rijen')
fs.mkdirSync(path.join(werk, 'beelden'), { recursive: true })
for (const f of fs.readdirSync(map).filter((x) => x.endsWith('.json') && x.includes(filter))) {
  const t = JSON.parse(fs.readFileSync(path.join(map, f), 'utf8'))
  const g = GEBIEDEN.find((x) => x.id === t.gebied)
  const delen = t.dagen.map((d) => dagGeojson(d))
  const stukken = { type: 'FeatureCollection', features: delen.flatMap((d) => d.stukken.features) }
  const punten = { type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { s: 'van', nr: 'B' }, geometry: { type: 'Point', coordinates: [t.dagen[0].van.coords[1], t.dagen[0].van.coords[0]] } },
    ...t.dagen.filter((d) => d.slaapplek).map((d, i) => ({ type: 'Feature', properties: { s: 'naar', nr: String(i + 1) }, geometry: { type: 'Point', coordinates: [d.naar.coords[1], d.naar.coords[0]] } })),
    ...delen.flatMap((d) => d.punten.features.filter((p) => p.properties.s === 'keer')),
  ] }
  const gebied = { type: 'FeatureCollection', features: g.vlakken.map((v) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: v.map((r) => r.map(([la, lo]) => [lo, la])) } })) }
  let [w, z, o, n] = [180, 90, -180, -90]
  for (const d of delen) { w = Math.min(w, d.bounds[0][0]); z = Math.min(z, d.bounds[0][1]); o = Math.max(o, d.bounds[1][0]); n = Math.max(n, d.bounds[1][1]) }
  const titel = `${t.id}: ${t.dagen.map((d) => d.van.naam).concat(t.dagen.at(-1).naar.naam).join(' → ')}\n${t.dagenKm.join(' / ')} km · park ${pct(t.park)} · natuur ${pct(t.natuur)} · onverhard ${pct(t.zacht)} · dubbel ${pct(t.dubbel)}${t.keuring.waarschuwing ? '\n' + t.keuring.waarschuwing : ''}`
  await page.goto(KIJKER)
  await page.evaluate((d) => window.toon(d), { stukken, punten, gebied, bounds: [[w, z], [o, n]], titel })
  const uit = path.join(werk, 'beelden', f.replace('.json', '.png'))
  await page.screenshot({ path: uit })
  console.log(uit)
}
await browser.close()
