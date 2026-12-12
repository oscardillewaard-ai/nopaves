// De brede set (sets/natura2000-v1.json) draaien met dezelfde router als de app, op de graaf van heel NL, en per
// geval het rapport (kamperen/kwaliteit.js), de natuurmaat, het deel door het gebied zelf en de gidsscore
// (score.mjs) wegschrijven. Zie docs/ROUTEKWALITEIT-LUS.md.
//
//   NODE_USE_ENV_PROXY=1 node --max-old-space-size=6000 tools/routekwaliteit/draai.mjs <set.json> <uitmap> [deel/aantal] [filter]
//
// 'deel/aantal' (bv. 2/4) draait elk vierde geval, zodat vier processen (of vier CI-runners) de set samen doen.
// Per geval: <uitmap>/gevallen/<id>.json (met de lijn, voor kaartbeelden) en één regel in <uitmap>/uitslag-<deel>.jsonl.
// Alleen lezen: deze tool verandert niets aan de router.
import fs from 'node:fs'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import * as Geo from '../../public/kamperen/geo.js'
import { maakRouteer } from '../../public/kamperen/koppeling.js'
import { zetGraafSoort } from '../../public/bronnen.js'
// de meetlat apart: in de ratel meet de basis met die van de PR (meetlat.mjs, MEETLAT)
import { N, Q, natuurTegel } from './meetlat.mjs'
const { natuurLangs, natuurRaster, monsters } = N
import { omgevingUitEnv } from './omgeving.mjs'
import { mtbKm } from './mtb.mjs'
import { gidsscore, VERSIE as SCORE_VERSIE, MEET } from './score.mjs'
import { inGebied } from './maakset.mjs'
import { planTocht, beoordeelTocht } from '../routecheck/draai.mjs'
import { laadPlekken } from '../routecheck/plekken.mjs'

globalThis.__geenWerker = true
zetGraafSoort('nl')
omgevingUitEnv()

/** Deel van de lijn (0..1) binnen het gebied, om de 50 m bemonsterd. */
export function deelInGebied(coords, ringen) {
  const pts = monsters(coords)
  if (!pts.length || !ringen) return null
  return pts.filter((p) => inGebied(p, ringen)).length / pts.length
}

let plekken = null

/** Een kampeertocht (verkenner): plannen zoals de app, elke dag beoordelen; de score is het gemiddelde. */
async function draaiTocht(g, { routeer, t0 }) {
  plekken ||= laadPlekken()
  const kop = { id: g.id, gebied: g.gebied, gebiedNaam: g.gebiedNaam, deel: g.deel, soort: g.soort }
  let u
  try {
    u = await planTocht({ id: g.id, naam: g.id, doelKm: g.doelKm, trip: { ...g.trip, kmPerDag: null } }, { plekken, routeer, log: process.env.MELD ? (...a) => console.log("  meld:", ...a) : () => {} })
  } catch (fout) {
    return { ...kop, fout: String(fout.message || fout).slice(0, 200), ms: Math.round(performance.now() - t0) }
  }
  if (!u.dagen.length) return { ...kop, fout: `geen voorstel: ${(u.meldingen || []).join('; ').slice(0, 160)}`, ms: Math.round(performance.now() - t0) }
  for (const d of u.dagen) if (d.route) d.route.natuur = await natuurLangs(d.route.coords, natuurTegel, MEET)
  const b = beoordeelTocht(u)
  const dagen = u.dagen.map((d, i) => {
    const r = b.rapporten[i]
    if (!r) return { dag: i + 1, fout: 'geen route' }
    return { dag: i + 1, km: r.loopKm, score: gidsscore(r, { doelKm: d.doel || g.doelKm }).score, natuur: r.natuur, van: d.van.coords, naar: d.naar.coords, verhard: r.verhard, oordeel: r.oordeel, router: d.route.router || null, fouten: r.fouten.map((f) => f.tekst), waarschuwingen: r.waarschuwingen.map((f) => f.tekst), coords: d.route.coords.map(([a, c]) => [+a.toFixed(5), +c.toFixed(5)]) }
  })
  for (const d of dagen) if (d.van) { d.aanbod = await natuurAanbod(d.van, d.naar, null); d.natuurGat = d.aanbod == null || d.natuur == null ? null : +(d.aanbod - d.natuur).toFixed(3) }
  const ok = dagen.filter((d) => d.score != null)
  const gem = (k) => (ok.length ? ok.reduce((s, d) => s + (d[k] || 0), 0) / ok.length : null)
  return {
    ...kop, ms: Math.round(performance.now() - t0),
    router: dagen.some((d) => d.router === 'brouter') ? 'brouter' : dagen[0].router,
    meldingen: (u.voorstel && u.voorstel.voorstellen[0] && u.voorstel.voorstellen[0].meldingen) || [],
    km: +ok.reduce((s, d) => s + d.km, 0).toFixed(2),
    score: ok.length ? +Math.min(gem('score'), ...ok.map((d) => d.score + 15)).toFixed(1) : null, // één slechte dag telt zwaar
    natuur: gem('natuur'), verhard: gem('verhard'), aanbod: gem('aanbod'), natuurGat: (() => { const g = ok.map((d) => d.natuurGat).filter((x) => x != null); return g.length ? Math.max(...g) : null })(),
    inGebied: null, natuurCompleet: true,
    // een dag zonder route is een fout, ook al heeft hij geen rapport (oordeelTocht slaat hem over)
    oordeel: dagen.some((d) => d.fout) ? 'fout' : b.oordeel.oordeel, fouten: dagen.flatMap((d) => (d.fouten || (d.fout ? [d.fout] : [])).map((f) => `dag ${d.dag}: ${f}`)), waarschuwingen: dagen.flatMap((d) => (d.waarschuwingen || []).map((f) => `dag ${d.dag}: ${f}`)),
    dagen: dagen.map(({ coords: _c, ...rest }) => rest),
    coords: dagen.flatMap((d) => d.coords || []),
  }
}

/**
 * Het natuuraanbod: hoeveel natuur er ligt in het gebied dat een route redelijkerwijs kan bereiken. Voor A naar B
 * een ellips met A en B als brandpunten (de route mag 1,4× hemelsbreed zijn), voor een rondje een cirkel rond de
 * start (straal km / 2π × 1,3). Een raster van 250 m, natuur volgens dezelfde tegels als de natuurmaat.
 * natuurgat = aanbod − natuur langs de route: groter dan 0 betekent dat de route minder natuur pakt dan er in de
 * buurt ligt. Zo is een polder zonder bos geen fout van de router, en "langs de Kampina" wel.
 */
export async function natuurAanbod(van, naar, km) {
  const rondje = !naar
  const hemels = rondje ? 0 : Geo.afstand(van, naar)
  const straal = rondje ? ((km * 1000) / (2 * Math.PI)) * 1.3 : (hemels * 1.4) / 2
  const midden = rondje ? van : [(van[0] + naar[0]) / 2, (van[1] + naar[1]) / 2]
  const dLa = straal / 111320
  const dLo = straal / (111320 * Math.cos((midden[0] * Math.PI) / 180))
  // natuurRaster slaat een tegel die niet laadt stil over; dan zou het aanbod te laag uitvallen. Tellen en dan
  // liever geen aanbod dan een verkeerd aanbod.
  let mislukt = 0
  const haal = async (z, x, y) => { const v = await natuurTegel(z, x, y); if (!v) mislukt++; return v }
  // water telt niet mee (zee, wad, meer: daar loop je niet; bij Harlingen was 42% aanbod de Waddenzee)
  const raster = await natuurRaster([midden[0] - dLa, midden[1] - dLo, midden[0] + dLa, midden[1] + dLo], haal, { water: true, wijken: false })
  if (!raster || mislukt) return null
  const stap = 250
  let binnen = 0
  let natuur = 0
  for (let y = -straal; y <= straal; y += stap) {
    for (let x = -straal; x <= straal; x += stap) {
      const p = [midden[0] + y / 111320, midden[1] + x / (111320 * Math.cos((midden[0] * Math.PI) / 180))]
      const ok = rondje ? Math.hypot(x, y) <= straal : Geo.afstand(p, van) + Geo.afstand(p, naar) <= hemels * 1.4
      if (!ok) continue
      const soort = raster.soort(p)
      if (soort === 'water') continue
      binnen++
      if (soort === 'natuur') natuur++
    }
  }
  return binnen ? +(natuur / binnen).toFixed(3) : null
}

export async function draaiGeval(g, { routeer, ringen, ref = null }) {
  const t0 = performance.now()
  if (g.soort === 'tocht') return draaiTocht(g, { routeer, t0 })
  const punten = g.soort === 'rondje' ? [g.start.coords] : [g.start.coords, g.eind.coords]
  let route
  try {
    route = await routeer(punten, g.soort === 'rondje' ? { rondjeKm: g.km } : {})
  } catch (fout) {
    return { id: g.id, gebied: g.gebied, deel: g.deel, soort: g.soort, fout: String(fout.message || fout).slice(0, 200), ms: Math.round(performance.now() - t0) }
  }
  route.natuur = await natuurLangs(route.coords, natuurTegel, MEET)
  const rondje = g.soort === 'rondje'
  const opt = { van: g.start.coords, naar: rondje ? g.start.coords : g.eind.coords, doelKm: rondje ? null : g.doelKm, rondje }
  let r = Q.rapport(route, opt)
  // ronde 12: een grote boog (vanaf de waarschuwing) kan nodig zijn (water, een haven): dan ook de kortste looproute
  // rekenen; de boog telt vanaf die route (kwaliteit.js kortKm). KORT=uit meet zoals daarvoor.
  let kortKm = null
  if (!rondje && r.omwegFactor > 1.6 && process.env.KORT !== 'uit') {
    try {
      const kort = await routeer(punten, { variant: 'kort' })
      kortKm = kort && kort.km > 0 ? kort.km : null
      if (kortKm) r = Q.rapport(route, { ...opt, kortKm })
    } catch (fout) { /* zonder kortste route: meten zoals daarvoor */ }
  }
  const s = gidsscore(r, { doelKm: rondje ? null : g.doelKm, rondjeKm: rondje ? g.km : null, rondje, vrijeLengte: !!g.vrijeLengte })
  // REF=1: een geval zonder bewaarde referentie (de verkenner) krijgt er ter plekke een (5–25 s extra)
  if (!ref && process.env.REF === '1') {
    const { referentie } = await import('./referentie.mjs')
    const { nopaveDekt } = await import('../../public/bronnen.js')
    ref = await referentie(g, { natuur: r.natuur, km: r.loopKm, drukKm: r.drukKm }, { routeer, haalTegel: natuurTegel, dekt: nopaveDekt })
  }
  const aanbod = await natuurAanbod(g.start.coords, rondje ? null : g.eind.coords, rondje ? g.km : null)
  return {
    id: g.id, gebied: g.gebied, gebiedNaam: g.gebiedNaam, deel: g.deel, soort: g.soort,
    ms: Math.round(performance.now() - t0),
    router: route.router || null,
    meldingen: route.meldingen || [],
    km: r.loopKm,
    score: s.score, delen: s.delen, ontbreekt: s.ontbreekt,
    // natuurgat: tegen de referentie (de natuurlijkste route met een vergelijkbare lengte, sets/referentie-*.json)
    // als die er is; anders tegen het gemiddelde aanbod in de buurt (milder)
    natuur: r.natuur, aanbod, refNatuur: ref ? ref.natuur : null,
    natuurGat: r.natuur == null ? null : ref ? (ref.natuur == null ? 0 : +(ref.natuur - r.natuur).toFixed(3)) : aanbod == null ? null : +(aanbod - r.natuur).toFixed(3),
    gatBron: ref ? 'referentie' : 'aanbod',
    park: r.park, bebouwd: r.bebouwd, verhard: r.verhard, straten: r.straten, drukKm: r.drukKm,
    mtbKm: process.env.MTB === 'uit' ? null : await mtbKm(route.coords),
    omweg: r.omwegFactor, omwegVermijdbaar: r.omwegVermijdbaar, kortKm: kortKm == null ? null : +kortKm.toFixed(2), uitstulpingM: r.uitstulpingen.reduce((a, u) => Math.max(a, u.lengteM), 0), raakpunten: Q.raakpunten ? Q.raakpunten(route.coords) : null,
    inGebied: deelInGebied(route.coords, ringen),
    natuurCompleet: route.natuur ? route.natuur.compleet : false,
    oordeel: r.oordeel, fouten: r.fouten.map((f) => f.tekst), waarschuwingen: r.waarschuwingen.map((f) => f.tekst),
    coords: route.coords.map(([a, b]) => [+a.toFixed(5), +b.toFixed(5)]),
    stukken: compactStukken(route.stukken),
    keerpunten: r.uitstulpingen.map((u) => u.keerpunt),
  }
}

/** Stukken voor kaartbeelden (keuring.mjs, routecheck/schermen.mjs): [van, tot, klasse, highway-tag]. */
export function compactStukken(stukken) {
  return (stukken || []).map((s) => [Math.round(s.van), Math.round(s.tot), s.klasse, (/(?:^|\s)(highway=[^\s]+)/.exec(s.tags || '') || [])[1] || ''])
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const [setPad, uit = '/tmp/rk', deelArg = '1/1', filter = ''] = process.argv.slice(2)
  const set = JSON.parse(fs.readFileSync(setPad, 'utf8'))
  const [deel, aantal] = deelArg.split('/').map(Number)
  // de gebieden van de vaste set, ook voor de verkenner (die heeft er zelf geen)
  const vast = JSON.parse(fs.readFileSync(new URL('sets/natura2000-v1.json', import.meta.url), 'utf8'))
  const ringen = new Map([...vast.gebieden, ...set.gebieden].map((g) => [g.code, g.ringen]))
  const routeer = maakRouteer({ graaf: 'nl', router: process.env.ROUTER || 'auto' })
  // de referenties bij deze set (referentie.mjs), alleen als ze op dezelfde graaf zijn gerekend
  const refPad = setPad.replace(/([^/]+)\.json$/, 'referentie-$1.json')
  const graafNu = JSON.parse(fs.readFileSync(new URL('../../public/graaf-nl/actueel.json', import.meta.url), 'utf8')).versie
  const refs = fs.existsSync(refPad) ? JSON.parse(fs.readFileSync(refPad, 'utf8')) : null
  const referenties = refs && refs.graaf === graafNu ? refs.referenties : {}
  if (refs && refs.graaf !== graafNu) console.log(`referenties zijn van graaf ${refs.graaf}, nu ${graafNu}: natuurgat tegen het aanbod`)
  fs.mkdirSync(path.join(uit, 'gevallen'), { recursive: true })
  const regels = path.join(uit, `uitslag-${deel}.jsonl`)
  fs.writeFileSync(regels, '')
  const lijst = set.gevallen.filter((g, i) => (process.env.PRECIES ? g.id === filter : i % aantal === deel - 1 && (!filter || g.id.includes(filter) || (g.gebiedNaam || '').includes(filter))))
  const t0 = Date.now()
  for (const [i, g] of lijst.entries()) {
    // een geval dat langer duurt dan MAX_S (standaard 240 s) telt als fout "te traag": in de app wacht niemand zo
    // lang, en de meting moet doorlopen. Een tocht draait daarom in een eigen proces dat we na MAX_S stoppen (de
    // router rekent synchroon, dus een timer in hetzelfde proces komt niet aan de beurt).
    const maxMs = (+process.env.MAX_S || 240) * 1000
    const traag = { id: g.id, soort: g.soort, gebied: g.gebied || null, deel: g.deel, fout: `te traag (meer dan ${maxMs / 1000} s)`, ms: maxMs }
    let u
    if (g.soort === 'tocht' && !process.env.PRECIES) {
      const kind = fs.mkdtempSync(path.join(os.tmpdir(), 'rk-tocht-'))
      const r = spawnSync(process.execPath, ['--max-old-space-size=3000', fileURLToPath(import.meta.url), setPad, kind, '1/1', g.id], { env: { ...process.env, PRECIES: '1' }, timeout: maxMs, killSignal: 'SIGKILL', stdio: 'ignore' })
      const pad = path.join(kind, 'gevallen', `${g.id}.json`)
      u = r.error || r.status !== 0 || !fs.existsSync(pad) ? (r.error && r.error.code === 'ETIMEDOUT' ? traag : { ...traag, fout: `tocht-proces stopte (${r.signal || r.status})` }) : JSON.parse(fs.readFileSync(pad, 'utf8')).uitslag
      fs.rmSync(kind, { recursive: true, force: true })
    } else {
      let wekker = null
      u = await Promise.race([
        draaiGeval(g, { routeer, ringen: ringen.get(g.gebied), ref: referenties[g.id] || null }),
        new Promise((klaar) => { wekker = setTimeout(() => klaar(traag), maxMs) }),
      ])
      clearTimeout(wekker)
    }
    fs.writeFileSync(path.join(uit, 'gevallen', `${g.id}.json`), JSON.stringify({ geval: g, uitslag: u }))
    const { coords: _c, stukken: _s, keerpunten: _k, ...kort } = u
    fs.appendFileSync(regels, JSON.stringify({ ...kort, set: set.versie, scoreVersie: SCORE_VERSIE }) + '\n')
    console.log(`[${deel}/${aantal}] ${i + 1}/${lijst.length} ${g.id} ${u.fout ? 'FOUT ' + u.fout : `${u.km} km, score ${u.score}, natuur ${u.natuur}, ${u.router}`} (${(u.ms / 1000).toFixed(1)} s)`)
  }
  console.log(`klaar: ${lijst.length} gevallen in ${((Date.now() - t0) / 60000).toFixed(1)} min`)
  process.exit(0) // werk van een te traag geval loopt anders op de achtergrond door
}
