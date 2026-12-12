// De keurpagina vullen (docs/ROUTEKWALITEIT-LUS.md, 3.7): kaartbeelden en items.json voor een stapel keuringen die
// Oscar snel doorloopt. Twee soorten:
//   - vergelijk: twee routes tussen dezelfde punten naast elkaar (links en rechts willekeurig, vast per id), "welke zou
//     jij lopen?". Zo ijken we de meetlat: is wat de gidsscore beter vindt ook wat een wandelaar beter vindt?
//   - oordeel:   één route, "goed, twijfel of slecht volgens de gids?".
// De kaart is die van de app (kaartstijl.js, OpenFreeMap); vraagt de lokale server (python3 tools/serve.py 8765).
//
//   node tools/routekwaliteit/keuring.mjs <stapel.json> <uitmap>
// stapel.json: { naam, items: [{ id, soort, titel, vraag?, routes: [{ coords, stukken, keerpunten, van, naar, cijfers }] }] }
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { toeval } from './maakset.mjs'

const BASIS = process.env.ONVERHARD_URL || 'http://localhost:8765/nopaves/'
const KIJKER = BASIS + '__keuring.html'
const HTML = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="vendor/maplibre-gl.css">
<style>html,body,#k{margin:0;height:100%}</style></head><body><div id="k"></div>
<script src="vendor/maplibre-gl.js"></script>
<script type="module">
import { kaartStijl, koppelKorrels } from './kaartstijl.js'
import { kaartTokens } from './kaarttokens.js'
const tk = kaartTokens(false)
window.toon = (d) => new Promise((klaar) => {
  const kaart = new maplibregl.Map({ container: 'k', style: kaartStijl(false), bounds: d.bounds, fitBoundsOptions: { padding: 50 }, attributionControl: false, preserveDrawingBuffer: true })
  koppelKorrels(kaart)
  kaart.on('load', () => {
    const o = tk.ondergrond || {}
    const kleur = ['match', ['get', 'k'], 'onverhard', o.onverhard || '#2F7D4A', 'half verhard', o.half || '#C98A12', 'open verharding', o.open || '#A64F86', 'gesloten verharding', o.gesloten || '#3D4250', '#ABA69A']
    kaart.addSource('r', { type: 'geojson', data: d.stukken })
    kaart.addLayer({ id: 'rand', type: 'line', source: 'r', paint: { 'line-color': '#F7F7F1', 'line-width': 9 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
    kaart.addLayer({ id: 'druk', type: 'line', source: 'r', filter: ['==', ['get', 'druk'], 1], paint: { 'line-color': '#D7263D', 'line-width': 13, 'line-opacity': 0.5 } })
    kaart.addLayer({ id: 'lijn', type: 'line', source: 'r', paint: { 'line-color': kleur, 'line-width': 5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
    kaart.addSource('p', { type: 'geojson', data: d.punten })
    kaart.addLayer({ id: 'keer', type: 'circle', source: 'p', filter: ['==', ['get', 's'], 'keer'], paint: { 'circle-radius': 14, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#D7263D', 'circle-stroke-width': 3 } })
    kaart.addLayer({ id: 'pin', type: 'circle', source: 'p', filter: ['!=', ['get', 's'], 'keer'], paint: { 'circle-radius': 8, 'circle-color': ['match', ['get', 's'], 'van', '#26291F', '#F7F7F1'], 'circle-stroke-color': '#26291F', 'circle-stroke-width': 3 } })
    kaart.once('idle', () => setTimeout(klaar, 300))
  })
})
</script></body></html>`

const DRUK = /highway=(primary|secondary|tertiary|trunk)/
const afstand = (a, b) => {
  const R = 6371008.8
  const r = (g) => (g * Math.PI) / 180
  return R * Math.hypot(r(b[1] - a[1]) * Math.cos(r((a[0] + b[0]) / 2)), r(b[0] - a[0]))
}

/** GeoJSON van een route met stukken [van, tot, klasse, tag] (draai.mjs compactStukken). */
export function routeGeojson(route) {
  const { coords } = route
  const cum = [0]
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + afstand(coords[i - 1], coords[i]))
  const stukken = route.stukken || []
  const schaal = stukken.length ? cum.at(-1) / (stukken.at(-1)[1] || 1) : 1
  const op = (d) => {
    const i = cum.findIndex((c) => c >= d)
    if (i <= 0) return coords[Math.max(0, i === -1 ? coords.length - 1 : i)]
    const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)
    return [coords[i - 1][0] + t * (coords[i][0] - coords[i - 1][0]), coords[i - 1][1] + t * (coords[i][1] - coords[i - 1][1])]
  }
  const features = stukken.map(([van, tot, klasse, tag]) => {
    const a = van * schaal
    const b = tot * schaal
    const lijn = [op(a), ...coords.filter((_, i) => cum[i] > a && cum[i] < b), op(b)].map(([la, lo]) => [lo, la])
    return { type: 'Feature', properties: { k: klasse, druk: DRUK.test(tag || '') ? 1 : 0 }, geometry: { type: 'LineString', coordinates: lijn } }
  })
  if (!features.length) features.push({ type: 'Feature', properties: { k: 'onbekend', druk: 0 }, geometry: { type: 'LineString', coordinates: coords.map(([la, lo]) => [lo, la]) } })
  const punt = (s, c) => ({ type: 'Feature', properties: { s }, geometry: { type: 'Point', coordinates: [c[1], c[0]] } })
  const punten = [punt('van', route.van || coords[0]), punt('naar', route.naar || coords.at(-1)), ...(route.keerpunten || []).map((k) => punt('keer', k))]
  return { stukken: { type: 'FeatureCollection', features }, punten: { type: 'FeatureCollection', features: punten } }
}

export function omvang(routes) {
  let [z, w, n, o] = [90, 180, -90, -180]
  for (const r of routes) for (const [la, lo] of r.coords) { z = Math.min(z, la); n = Math.max(n, la); w = Math.min(w, lo); o = Math.max(o, lo) }
  return [[w, z], [o, n]]
}

/** Links of rechts: willekeurig maar vast per id, zodat Oscar niet leert dat "de router" altijd links staat. */
export const omdraaien = (id) => toeval(`kant-${id}`)() < 0.5

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const [stapelPad, uit] = process.argv.slice(2)
  const stapel = JSON.parse(fs.readFileSync(stapelPad, 'utf8'))
  fs.mkdirSync(path.join(uit, 'img'), { recursive: true })
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined
  const browser = await chromium.launch({ proxy, executablePath: process.env.CHROMIUM_PAD || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const ctx = await browser.newContext({ viewport: { width: 720, height: 720 }, deviceScaleFactor: 1 })
  await ctx.route(KIJKER, (r) => r.fulfill({ contentType: 'text/html', body: HTML }))
  const page = await ctx.newPage()
  const items = []
  for (const it of stapel.items) {
    let routes = it.routes
    let kant = null
    if (it.soort === 'vergelijk' && omdraaien(it.id)) { routes = [routes[1], routes[0]]; kant = 'omgedraaid' }
    const bounds = omvang(routes)
    const beelden = []
    for (const [i, r] of routes.entries()) {
      await page.goto(KIJKER)
      await page.evaluate((d) => window.toon(d), { ...routeGeojson(r), bounds })
      const naam = `img/${it.id}-${'ab'[i]}.jpg`
      await page.screenshot({ path: path.join(uit, naam), type: 'jpeg', quality: 72 })
      beelden.push(naam)
    }
    items.push({ id: it.id, soort: it.soort, titel: it.titel, vraag: it.vraag || null, gebied: it.gebied || null, beelden, cijfers: routes.map((r) => r.cijfers || null), kant })
    console.log(`${it.id}: ${beelden.join(', ')}`)
  }
  await browser.close()
  fs.writeFileSync(path.join(uit, 'items.json'), JSON.stringify({ naam: stapel.naam, gemaakt: new Date().toISOString().slice(0, 10), items }))
  console.log(`${items.length} items → ${uit}`)
}
