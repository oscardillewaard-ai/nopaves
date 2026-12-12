// De referentie (docs/ROUTEKWALITEIT-LUS.md, 3.2): de natuurlijkste route die er tussen dezelfde punten ligt, met
// een vergelijkbare lengte. Daartegen meten we het natuurgat: "er ligt een route met zoveel meer natuur, en die
// nam de router niet". Het gemiddelde aanbod (natuurAanbod) was te mild: in een ellips vol boerenland lijkt elke
// route goed, ook als hij langs de Kampina loopt in plaats van erdoor.
//
// Hoe: punten midden in de natuur (natuurRaster van de kaarttegels, 250 m, de dichtste natuur in een buurt van
// ±1 km, onderling minstens 1,5 km uit elkaar) als tussenpunt. Voor A naar B: A → P → B en A → P → Q → B. Voor een
// rondje: S → P → Q → S. Gerekend met de router zelf (dus alleen over paden waar je mag lopen), en alleen geldig
// als de lengte past: A naar B hooguit 1,15× de route van de router (of tot 10% boven het dagdoel, de gids vraagt
// 15–22 km) en hooguit 1,6× hemelsbreed; een rondje binnen
// 15% van de gevraagde lengte; nooit meer dan 150 m heen en weer en niet meer drukke weg dan de router nam.
// De beste geldige kandidaat (meeste natuur) is de referentie; is er geen, dan de route van de router zelf.
//
// De referentie hoort bij de meetlat, niet bij de router: we rekenen hem één keer per set en graafversie en
// bewaren hem (sets/referentie-<set>.json), zodat elke ronde tegen dezelfde lat meet.
//
//   NODE_USE_ENV_PROXY=1 node --max-old-space-size=4500 tools/routekwaliteit/referentie.mjs <set.json> <uitmap> [deel/aantal]
//   node tools/routekwaliteit/referentie.mjs --samen <uitmap> <uit.json>
import fs from 'node:fs'
import path from 'node:path'
import * as Geo from '../../public/kamperen/geo.js'
import * as Q from '../../public/kamperen/kwaliteit.js'
import { natuurRaster, natuurLangs } from '../../public/kamperen/natuur.js'
import { MEET, MEET_NAAM } from './score.mjs'
import { compactStukken } from './draai.mjs'
import { zonderUitstulping } from '../../public/kamperen/planner.js'

const STAP = 250

/** Punten midden in de natuur binnen een gebied (ellips of cirkel), dichtste natuur eerst, onderling ≥ afstandM. */
export function natuurPunten(raster, { midden, straal, binnen }, { max = 6, afstandM = 1500 } = {}) {
  const kLat = 1 / 111320
  const kLon = 1 / (111320 * Math.cos((midden[0] * Math.PI) / 180))
  const n = Math.ceil(straal / STAP)
  const cel = new Map()
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const p = [midden[0] + i * STAP * kLat, midden[1] + j * STAP * kLon]
    if (raster.soort(p) === 'natuur') cel.set(`${i},${j}`, p)
  }
  const kandidaten = []
  for (const [k, p] of cel) {
    if (!binnen(p)) continue
    const [i, j] = k.split(',').map(Number)
    let dicht = 0
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (cel.has(`${i + a},${j + b}`)) dicht++
    kandidaten.push({ p, dicht })
  }
  kandidaten.sort((x, y) => y.dicht - x.dicht || x.p[0] - y.p[0] || x.p[1] - y.p[1])
  const gekozen = []
  for (const c of kandidaten) {
    if (gekozen.length >= max) break
    if (c.dicht < 20) break // minder dan ±1/4 van de buurt natuur: geen echt natuurgebied
    if (gekozen.every((g) => Geo.afstand(g.p, c.p) >= afstandM)) gekozen.push(c)
  }
  return gekozen.map((c) => c.p)
}

/** Geldig als referentie? (lengte en vorm, zie boven) */
export function geldig(r, { soort, routeKm, hemelsKm, rondjeKm, doelKm = null, drukKm }) {
  const km = r.loopKm
  if (soort === 'rondje') { if (Math.abs(km / rondjeKm - 1) > 0.15) return false }
  else if (km > Math.max(routeKm * 1.15, doelKm ? doelKm * 1.1 : 0) || km > hemelsKm * 1.6) return false
  if (r.uitstulpingen.some((u) => u.lengteM > 150)) return false
  if (r.drukKm > drukKm + 0.3) return false
  return true
}

function waarom(r, g, eigen, hemels) {
  if (g.soort === 'rondje' ? Math.abs(r.loopKm / g.km - 1) > 0.15 : r.loopKm > Math.max(eigen.km * 1.15, g.doelKm ? g.doelKm * 1.1 : 0) || r.loopKm > (hemels / 1000) * 1.6) return 'lengte'
  if (r.uitstulpingen.some((u) => u.lengteM > 150)) return 'heen en weer'
  return 'drukke weg'
}

/**
 * De referentie voor één geval, gegeven de route van de router (uitslag van draai.mjs: km, natuur, drukKm).
 * @returns {{ natuur, km, via, kandidaten, geldig, eigen }} eigen = true als de router zelf de beste was
 */
export async function referentie(g, eigen, { routeer, haalTegel, dekt = null }) {
  const rondje = g.soort === 'rondje'
  const A = g.start.coords
  const B = rondje ? A : g.eind.coords
  const hemels = rondje ? 0 : Geo.afstand(A, B)
  const straal = rondje ? ((g.km * 1000) / (2 * Math.PI)) * 1.6 : (hemels * 1.5) / 2
  const midden = rondje ? A : [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]
  const dLa = straal / 111320
  const dLo = straal / (111320 * Math.cos((midden[0] * Math.PI) / 180))
  const raster = await natuurRaster([midden[0] - dLa, midden[1] - dLo, midden[0] + dLa, midden[1] + dLo], haalTegel, { wijken: false })
  const beste = { natuur: eigen.natuur ?? 0, km: eigen.km, via: null, eigen: true }
  if (!raster) return { ...beste, maat: MEET_NAAM, kandidaten: 0, geldig: 0, onvolledig: true }
  // een rondje: tussenpunten op een ring rond de start (een driehoek S-P-Q-S van ±0,8 × de gevraagde lengte)
  const binnen = rondje
    ? (p) => { const d = Geo.afstand(p, A); return d > g.km * 1000 * 0.08 && d < g.km * 1000 * 0.4 }
    : (p) => Geo.afstand(p, A) + Geo.afstand(p, B) <= hemels * 1.35
  const punten = natuurPunten(raster, { midden, straal, binnen }, { max: rondje ? 6 : 5 })
  const reeksen = []
  if (rondje) {
    for (let i = 0; i < punten.length; i++) for (let j = i + 1; j < punten.length; j++) {
      const omtrek = Geo.afstand(A, punten[i]) + Geo.afstand(punten[i], punten[j]) + Geo.afstand(punten[j], A)
      if (omtrek > g.km * 1000 * 0.55 && omtrek < g.km * 1000 * 0.95) reeksen.push([A, punten[i], punten[j], A])
    }
  } else {
    for (const p of punten) reeksen.push([A, p, B])
    // twee punten op volgorde langs de lijn A-B
    const langs = (p) => ((p[0] - A[0]) * (B[0] - A[0]) + (p[1] - A[1]) * (B[1] - A[1]))
    for (let i = 0; i < punten.length; i++) for (let j = i + 1; j < punten.length; j++) {
      const [p, q] = langs(punten[i]) <= langs(punten[j]) ? [punten[i], punten[j]] : [punten[j], punten[i]]
      if (Geo.afstand(A, p) + Geo.afstand(p, q) + Geo.afstand(q, B) <= hemels * 1.45) reeksen.push([A, p, q, B])
    }
  }
  let aantalGeldig = 0
  let lijn = null
  const afgewezen = []
  for (const reeks of reeksen.slice(0, 10)) {
    // alleen onze eigen graaf: buiten de graaf niet proberen, en een terugval naar BRouter (traag, en de publieke
    // server begrenst het tempo) breken we na 20 s af
    if (dekt && !(await dekt(reeks))) continue
    let route
    const stop = new AbortController()
    const klok = setTimeout(() => stop.abort(), 20000)
    try {
      route = await routeer(reeks, { signal: stop.signal })
    } catch {
      continue
    } finally {
      clearTimeout(klok)
    }
    if (route.router === 'brouter') continue // de referentie rekent alleen met onze eigen graaf
    // een tussenpunt midden in het bos ligt zelden op een pad: de router loopt dan een zijpad op en terug. Net als
    // de planner schuiven we het tussenpunt naar waar die uitstulping begint (planner.js zonderUitstulping).
    try { route = await zonderUitstulping(route, reeks, { routeer }, { signal: stop.signal }) } catch { /* de eerste route blijft */ }
    const r = Q.rapport(route, { van: A, naar: B, via: reeks.slice(1, -1), rondje })
    if (!geldig(r, { soort: g.soort, routeKm: eigen.km, hemelsKm: hemels / 1000, rondjeKm: g.km, doelKm: g.doelKm, drukKm: eigen.drukKm ?? 0 })) { afgewezen.push(waarom(r, g, eigen, hemels)); continue }
    aantalGeldig++
    const nat = await natuurLangs(route.coords, haalTegel, MEET)
    if (nat && nat.compleet && nat.natuur > beste.natuur) {
      Object.assign(beste, { natuur: +nat.natuur.toFixed(3), km: +r.loopKm.toFixed(2), via: reeks.slice(1, -1), eigen: false, verhard: r.verhard, drukKm: r.drukKm })
      lijn = { coords: route.coords.map(([a, b]) => [+a.toFixed(5), +b.toFixed(5)]), stukken: compactStukken(route.stukken) }
    }
  }
  return { ...beste, maat: MEET_NAAM, kandidaten: Math.min(10, reeksen.length), geldig: aantalGeldig, afgewezen: [...new Set(afgewezen)], lijn }
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const args = process.argv.slice(2)
  if (args[0] === '--samen') {
    const [, map, uit] = args
    const alles = {}
    for (const f of fs.readdirSync(map).filter((x) => /^referentie-\d+\.jsonl$/.test(x))) {
      for (const r of fs.readFileSync(path.join(map, f), 'utf8').split('\n').filter(Boolean)) { const o = JSON.parse(r); alles[o.id] = o.ref }
    }
    // Referenties gemeten met een oudere natuurmaat (zoom 12, of zonder de ruime maat) gelijk trekken: een eigen lijn opnieuw meten; viel de referentie samen
    // met de route zelf, dan natuur null (draai.mjs: natuurgat 0, de ratel bewaakt dan de natuur van de route zelf).
    const { natuurTegel } = await import('../../public/bronnen.js')
    let hermeten = 0
    for (const [id, ref] of Object.entries(alles)) {
      if (ref.maat === MEET_NAAM) continue
      const lijnPad = path.join(map, 'lijnen', `${id}.json`)
      if (!ref.eigen && fs.existsSync(lijnPad)) {
        const nat = await natuurLangs(JSON.parse(fs.readFileSync(lijnPad, 'utf8')).ref.coords, natuurTegel, MEET)
        alles[id] = { ...ref, natuur: nat && nat.compleet ? +nat.natuur.toFixed(3) : null, natuurOud: ref.natuurOud ?? ref.natuur12 ?? ref.natuur, maat: MEET_NAAM }
        hermeten++
      } else alles[id] = { ...ref, natuur: null, natuurOud: ref.natuurOud ?? ref.natuur12 ?? ref.natuur, maat: MEET_NAAM }
    }
    if (hermeten) console.log(`${hermeten} referentielijnen opnieuw gemeten (${MEET_NAAM})`)
    const m = JSON.parse(fs.readFileSync(new URL('../../public/graaf-nl/actueel.json', import.meta.url), 'utf8'))
    fs.writeFileSync(uit, JSON.stringify({ graaf: m.versie, gemaakt: new Date().toISOString().slice(0, 10), referenties: Object.fromEntries(Object.entries(alles).sort()) }))
    console.log(`${Object.keys(alles).length} referenties → ${uit}`)
  } else {
    const { maakRouteer } = await import('../../public/kamperen/koppeling.js')
    const { zetGraafSoort, natuurTegel, nopaveDekt } = await import('../../public/bronnen.js')
    const { draaiGeval } = await import('./draai.mjs')
    globalThis.__geenWerker = true
    zetGraafSoort('nl')
    const [setPad, uit, deelArg = '1/1'] = args
    const [deel, aantal] = deelArg.split('/').map(Number)
    const set = JSON.parse(fs.readFileSync(setPad, 'utf8'))
    const routeer = maakRouteer({ graaf: 'nl', router: 'auto' })
    fs.mkdirSync(uit, { recursive: true })
    const regels = path.join(uit, `referentie-${deel}.jsonl`)
    fs.writeFileSync(regels, '')
    const lijst = set.gevallen.filter((g, i) => i % aantal === deel - 1 && g.soort !== 'tocht')
    for (const [i, g] of lijst.entries()) {
      const t0 = performance.now()
      const eigen = await draaiGeval(g, { routeer, ringen: null })
      if (eigen.fout) { console.log(`${g.id}: geen eigen route`); continue }
      const ref = await referentie(g, eigen, { routeer, haalTegel: natuurTegel, dekt: nopaveDekt })
      const { lijn, ...kort } = ref
      fs.appendFileSync(regels, JSON.stringify({ id: g.id, ref: kort }) + '\n')
      if (lijn) { fs.mkdirSync(path.join(uit, 'lijnen'), { recursive: true }); fs.writeFileSync(path.join(uit, 'lijnen', `${g.id}.json`), JSON.stringify({ geval: g, eigen: { coords: eigen.coords, stukken: eigen.stukken, keerpunten: eigen.keerpunten, km: eigen.km, natuur: eigen.natuur, verhard: eigen.verhard, drukKm: eigen.drukKm, score: eigen.score }, ref: { ...kort, ...lijn } })) }
      console.log(`[${deel}/${aantal}] ${i + 1}/${lijst.length} ${g.id}: router ${Math.round((eigen.natuur ?? 0) * 100)}% → referentie ${Math.round(ref.natuur * 100)}% (${ref.geldig}/${ref.kandidaten} geldig, ${((performance.now() - t0) / 1000).toFixed(1)} s)`)
    }
  }
}
