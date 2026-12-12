// Kant-en-klare tochten (docs/TOCHTEN.md, T5): per tochtgebied (een of meer nationale parken) tochten maken met de
// planner van de app, ze naar het park sturen (slaapplekken in en vlak bij het park, tussenpunten in het park) en
// alleen houden wat door de keuring komt. Node, op de graaf van heel NL (public/graaf-nl/, uit de release).
//
//   NODE_USE_ENV_PROXY=1 node --max-old-space-size=8000 tools/tochten/maak.mjs <werkmap> [gebied-id,...]
//
// Schrijft per gebied <werkmap>/<gebied>.json met alle gerekende kandidaten (rapport en keuring) en per gekozen
// tocht <werkmap>/rijen/<id>.json in het formaat van tools/routecheck/draai.mjs (voor de kaartbeelden).
// tools/tochten/schrijf.mjs zet de gekozen tochten daarna in public/tochten/.
import fs from 'node:fs'
import path from 'node:path'
import * as M from '../../public/kamperen/model.js'
import * as P from '../../public/kamperen/planner.js'
import * as Q from '../../public/kamperen/kwaliteit.js'
import { maakRouteer } from '../../public/kamperen/koppeling.js'
import { zetGraafSoort, natuurTegel } from '../../public/bronnen.js'
import { natuurLangs, natuurRaster, lijnMaat } from '../../public/kamperen/natuur.js'
import { laadPlekken } from '../routecheck/plekken.mjs'
import { keur, KEURING } from './keuring.mjs'
import { km, inGebied, randAfstandKm, aandeelInGebied, kernpunten, lijnAandeel } from './gebied.mjs'

globalThis.__geenWerker = true
zetGraafSoort('nl')

const PUBLIC = new URL('../../public/', import.meta.url)
const GEBIEDEN = JSON.parse(fs.readFileSync(new URL('tochten/gebieden.json', PUBLIC), 'utf8')).gebieden
const MANIFEST = JSON.parse(fs.readFileSync(new URL('graaf-nl/actueel.json', PUBLIC), 'utf8'))

export const DOEL = 17 // km per dag (de routegids: 15–20)
const OMWEG = 1.4 // geschatte route-km per km hemelsbreed (proefset: 1,2–1,8, rondtochten vaak boven 1,5)
const est = (...pts) => pts.slice(1).reduce((s, p, i) => s + km(pts[i], p), 0) * OMWEG
const SOORTEN = [
  { soort: 'terug', nachten: 1, modus: 'lus' },
  { soort: 'rond', nachten: 2, modus: 'lus' },
  { soort: 'lijn', nachten: 2, modus: 'ab' },
  { soort: 'rond', nachten: 3, modus: 'lus' },
  { soort: 'lijn', nachten: 3, modus: 'ab' },
]
const PER_SOORT = Number(process.env.KANDIDATEN || 8) // zoveel kandidaten per soort echt routeren

/** Begin-kandidaten: treinstations tot 6 km van het gebied, parkeerplaatsen in of aan de rand (≤ 300 m). */
function stationsBij(g, maxKm) {
  return MANIFEST.stations.filter((s) => s.trein !== false)
    .map((s) => ({ naam: `Station ${s.naam}`, coords: [s.lat, s.lon], station: true, komen: 'ov' }))
    .filter((s) => randAfstandKm(g, s.coords) <= maxKm)
}
function beginpunten(g) {
  const stations = stationsBij(g, 6)
  const laag = JSON.parse(fs.readFileSync(new URL(`graaf-nl/${MANIFEST.poi.parkeren.bestand}`, PUBLIC), 'utf8'))
  const [z, w, n, o] = g.bbox
  const ruw = laag.items.filter(([la, lo, , , , access]) => la > z - 0.01 && la < n + 0.01 && lo > w - 0.01 && lo < o + 0.01 && !['private', 'no', 'customers', 'permit'].includes(access))
    .map(([la, lo, osm, naam, , , fee, cap]) => ({ naam: naam ? `Parkeerplaats ${naam}` : 'Parkeerplaats', coords: [la, lo], osm, komen: 'auto', fee, cap: +cap || 0 }))
    .filter((p) => p.fee !== 'yes' && (inGebied(g, p.coords) || randAfstandKm(g, p.coords) <= 0.3))
  // verspreid kiezen (verste punt eerst), hooguit acht
  const gekozen = []
  for (const p of ruw.sort((a, b) => b.cap - a.cap)) {
    if (gekozen.length >= 8) break
    if (gekozen.every((q) => km(p.coords, q.coords) > 3)) gekozen.push(p)
  }
  return { stations, parkeren: gekozen }
}

/** Slaapplekken in het gebied of tot 2 km ervan; trekkersvelden en Groene Boekje tellen zwaarder dan campings. */
// Niet aanbevelen: naturistenterreinen, groepsterreinen (alleen voor groepen), scouting- of jeugdterreinen en
// plekken zonder naam (niet te vinden of te boeken).
const NIET = /naturist|groep|scouting|jeugd|bungalow|naam onbekend/i
// Losse plekken waarvan niet duidelijk is of je er als trekker terecht kunt (clubterrein); bij twijfel niet aanbevelen.
const NIET_IDS = new Set(['w49183982'])
function plekkenVan(g, alle) {
  return alle.filter((p) => !NIET.test(p.naam) && !NIET_IDS.has(p.id) && (inGebied(g, p.coords) || randAfstandKm(g, p.coords) <= 2))
}
const plekBonus = (p) => (p.categorie === 'Groene Boekje' ? 0.15 : p.categorie === 'Trekkersveld' ? 0.12 : 0)

/** Schatting vóór het routeren: aandeel in het park langs de rechte lijnen, plus bonus, min afwijking van het doel. */
const geheugen = new Map()
function aandeel(g, a, b) {
  const sl = `${g.id}|${a}|${b}`
  if (!geheugen.has(sl)) geheugen.set(sl, lijnAandeel(g, a, b))
  return geheugen.get(sl)
}
let raster = null // natuurRaster van het gebied (kaarttegels), of null
const natGeheugen = new Map()
function natuurLijn(a, b) {
  if (!raster) return { natuur: 0, bebouwd: 0 }
  const sl = `${a}|${b}`
  if (!natGeheugen.has(sl)) natGeheugen.set(sl, lijnMaat(a, b, raster))
  return natGeheugen.get(sl)
}
function schat(g, punten, nachten) {
  let park = 0
  let nat = 0
  let beb = 0
  let tot = 0
  for (let i = 1; i < punten.length; i++) {
    const d = km(punten[i - 1], punten[i])
    const m = natuurLijn(punten[i - 1], punten[i])
    park += aandeel(g, punten[i - 1], punten[i]) * d
    nat += m.natuur * d
    beb += m.bebouwd * d
    tot += d
  }
  tot = Math.max(0.1, tot)
  const bonus = nachten.reduce((s, p) => s + plekBonus(p), 0) / Math.max(1, nachten.length)
  return (0.35 * park + 0.5 * nat - 0.6 * beb) / tot + bonus
}

/** Afstand (km) tussen de stukken a1–a2 en b1–b2, plat benaderd (monsters langs a). */
function stukAfstand(a1, a2, b1, b2) {
  let best = Infinity
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    best = Math.min(best, lijnAfstand([a1[0] + t * (a2[0] - a1[0]), a1[1] + t * (a2[1] - a1[1])], b1, b2))
  }
  return best
}
/** Hoek (graden) tussen aankomen bij p (vanaf a) en weer vertrekken (naar b): 180 = rechtdoor, 0 = terug. */
function hoek(a, p, b) {
  const kx = Math.cos((p[0] * Math.PI) / 180)
  const u = [(a[1] - p[1]) * kx, a[0] - p[0]]
  const v = [(b[1] - p[1]) * kx, b[0] - p[0]]
  const c = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1)
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI
}
/** Een tocht zonder heen en terug langs dezelfde lijn: stukken die niet op elkaar volgen, liggen ≥ 1,5 km uit elkaar,
 *  en bij elke nacht (en bij een rondtocht ook bij het begin) draai je niet scherper dan 45°. */
function goedeVorm(pts, rond) {
  const n = pts.length - 1
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (rond && i === 0 && j === n - 1) continue
      if (stukAfstand(pts[i], pts[i + 1], pts[j], pts[j + 1]) < 1.5) return false
    }
  }
  for (let i = 1; i < n; i++) if (hoek(pts[i - 1], pts[i], pts[i + 1]) < 45) return false
  if (rond && hoek(pts[n - 1], pts[0], pts[1]) < 45) return false
  return true
}

/** Kandidaten per soort, beste schatting eerst. Elke kandidaat: { begin, eind, etappes: [{ slaapplek, via? }] }. */
function kandidaten(g, def, plekken, { stations, parkeren }, kern) {
  const uit = []
  const binnen = (x, lo = 12, hi = 18.5) => x >= lo && x <= hi
  const begins = [...stations, ...parkeren]
  if (def.soort === 'terug') {
    for (const s of begins) {
      for (const n of plekken) {
        const d = km(s.coords, n.coords)
        if (d < 3 || d > 12) continue
        // twee tussenpunten aan weerszijden van de lijn begin–nacht, zodat heen en terug elk een eigen kant nemen
        const kant = (k) => Math.sign((n.coords[1] - s.coords[1]) * (k[0] - s.coords[0]) - (n.coords[0] - s.coords[0]) * (k[1] - s.coords[1]))
        const heen = kern.filter((k) => kant(k) > 0 && binnen(est(s.coords, k, n.coords), 12, 19) && lijnAfstand(k, s.coords, n.coords) > 1.2)
        const terug = kern.filter((k) => kant(k) < 0 && binnen(est(n.coords, k, s.coords), 12, 19) && lijnAfstand(k, s.coords, n.coords) > 1.2)
        // de score is een som per stuk, dus heen en terug los kiezen
        const best = (lijst, f) => lijst.reduce((b, k) => { const sc = f(k); return !b || sc > b.sc ? { sc, k } : b }, null)
        const b1 = best(heen, (k) => schat(g, [s.coords, k, n.coords], []))
        const b2 = best(terug, (k) => schat(g, [n.coords, k, s.coords], []))
        if (b1 && b2) uit.push({ sc: schat(g, [s.coords, b1.k, n.coords, b2.k, s.coords], [n]), begin: s, eind: s, etappes: [{ slaapplek: n, via: [b1.k] }, { slaapplek: null, via: [b2.k] }] })
      }
    }
  } else if (def.soort === 'rond') {
    for (const s of begins) {
      const rec = (pad, rest) => {
        const laatste = pad.length ? pad[pad.length - 1].coords : s.coords
        if (!rest) {
          if (!binnen(est(laatste, s.coords))) return
          const pts = [s.coords, ...pad.map((p) => p.coords), s.coords]
          if (!goedeVorm(pts, true)) return
          uit.push({ sc: schat(g, pts, pad), begin: s, eind: s, etappes: [...pad.map((p) => ({ slaapplek: p })), { slaapplek: null }] })
          return
        }
        for (const n of plekken) {
          if (pad.includes(n) || !binnen(est(laatste, n.coords))) continue
          if (rest === 1 && !binnen(est(n.coords, s.coords), 11, 19)) continue
          rec([...pad, n], rest - 1)
        }
      }
      rec([], def.nachten)
    }
  } else {
    // lijn: station → nachten → ander station, elke stap dichter bij het eind
    const verder = stationsBij(g, 12) // van A naar B: ook een station iets verder weg (de aanloop telt mee in de keuring)
    for (const s1 of verder) for (const s2 of verder) {
      if (s1 === s2 || km(s1.coords, s2.coords) < 15) continue
      const rec = (pad, rest) => {
        const laatste = pad.length ? pad[pad.length - 1].coords : s1.coords
        if (!rest) {
          if (!binnen(est(laatste, s2.coords), 10, 20)) return
          const pts = [s1.coords, ...pad.map((p) => p.coords), s2.coords]
          if (!goedeVorm(pts, false)) return
          uit.push({ sc: schat(g, pts, pad), begin: s1, eind: s2, etappes: [...pad.map((p) => ({ slaapplek: p })), { slaapplek: null }] })
          return
        }
        for (const n of plekken) {
          if (pad.includes(n) || !binnen(est(laatste, n.coords), ...(pad.length ? [12, 18.5] : [10, 20]))) continue
          if (km(n.coords, s2.coords) >= km(laatste, s2.coords) - 4) continue
          rec([...pad, n], rest - 1)
        }
      }
      rec([], def.nachten)
    }
  }
  // beste eerst, en verschillend: geen twee kandidaten met dezelfde nachten
  uit.sort((a, b) => b.sc - a.sc)
  const gezien = new Set()
  const verschillend = []
  for (const k of uit) {
    const sleutel = k.etappes.map((e) => e.slaapplek && e.slaapplek.id).filter(Boolean).sort().join('|')
    if (gezien.has(sleutel)) continue
    gezien.add(sleutel)
    verschillend.push(k)
  }
  return verschillend
}

function lijnAfstand(p, a, b) {
  // afstand (km) van p tot de lijn a–b, plat benaderd
  const kx = 111.32 * Math.cos((a[0] * Math.PI) / 180)
  const [px, py, ax, ay, bx, by] = [p[1] * kx, p[0] * 110.57, a[1] * kx, a[0] * 110.57, b[1] * kx, b[0] * 110.57]
  const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)))
  return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay))
}

/** Een kandidaat echt rekenen zoals de app (rekenEtappes), met rapport, park, natuur en dubbel lopen. */
async function reken(g, def, k, ctx) {
  const trip = M.normaliseer(M.nieuweTocht({
    modus: def.modus, start: { naam: k.begin.naam, coords: k.begin.coords, station: !!k.begin.station },
    eind: def.modus === 'ab' ? { naam: k.eind.naam, coords: k.eind.coords, station: !!k.eind.station } : undefined,
    nachten: def.nachten, dagKm: DOEL, vermoeidheid: 0, komen: k.begin.komen,
    filters: { soorten: ['Groene Boekje', 'Trekkersveld', 'Camping (OSM)'], openOpDatum: false, onbekendToestaan: true },
  }))
  const etappes = k.etappes.map((e) => ({ slaapplek: e.slaapplek, variant: 'standaard', ...(e.via ? { via: e.via } : {}) }))
  const dagen = await P.rekenEtappes(trip, etappes, ctx)
  const rapporten = dagen.map((d) => Q.rapport(d.route, { van: d.van.coords, naar: d.naar.coords, via: d.via, doelKm: DOEL }))
  const tussen = def.modus === 'lus' ? Q.dubbelTussenDagen(dagen) : null
  const park = aandeelInGebied(g, dagen.flatMap((d) => d.route.coords))
  const natuurKm = dagen.reduce((s, d) => s + (d.route.natuur ? d.route.natuur.natuur * d.route.km : 0), 0)
  const totaal = dagen.reduce((s, d) => s + d.route.km, 0)
  const zacht = dagen.reduce((s, d) => s + (d.route.zacht || 0) * d.route.km, 0) / totaal
  const maten = { km: totaal, dagenKm: dagen.map((d) => +d.route.km.toFixed(1)), park, natuur: natuurKm / totaal, dagNatuur: dagen.map((d) => (d.route.natuur ? d.route.natuur.natuur : 0)), zacht, dubbel: tussen ? tussen.aandeel : 0 }
  const keuring = keur(def, maten, rapporten, dagen)
  return { trip: { ...trip, etappes: etappes.map((e) => ({ slaapplek: e.slaapplek ? e.slaapplek.id : null, ...(e.via ? { via: e.via } : {}) })) }, dagen, rapporten, tussen, maten, keuring, begin: k.begin, eind: k.eind }
}

/** Tussenpunt in het park erbij op de dag die het minst door het park gaat, als de tocht daar te weinig haalt. */
async function stuurBij(g, def, k, uitkomst, kern, ctx) {
  if (uitkomst.maten.park >= KEURING.park[def.soort] || def.soort === 'terug') return uitkomst
  const dagen = uitkomst.dagen
  let slechtste = 0
  let laagste = 2
  dagen.forEach((d, i) => { const a = aandeelInGebied(g, d.route.coords); if (a < laagste) { laagste = a; slechtste = i } })
  const d = dagen[slechtste]
  const opties = kern.filter((p) => est(d.van.coords, p, d.naar.coords) <= 20 && est(d.van.coords, p, d.naar.coords) >= d.route.km * 0.9)
    .sort((a, b) => lijnAfstand(a, d.van.coords, d.naar.coords) - lijnAfstand(b, d.van.coords, d.naar.coords)).slice(0, 3)
  let beste = uitkomst
  for (const p of opties) {
    const k2 = { ...k, etappes: k.etappes.map((e, i) => (i === slechtste ? { ...e, via: [p] } : e)) }
    const u = await reken(g, def, k2, ctx)
    if (u.keuring.score > beste.keuring.score) beste = u
  }
  return beste
}

/** Rij in het formaat van draai.mjs, voor tools/routecheck/schermen.mjs en tools/tochten/beelden.mjs. */
export function rij(id, u) {
  return {
    id, ...u.maten, keuring: u.keuring,
    dagen: u.dagen.map((e, i) => ({
      dag: i + 1, van: e.van, naar: e.naar, slaapplek: e.slaapplek ? { id: e.slaapplek.id, naam: e.slaapplek.naam, categorie: e.slaapplek.categorie } : null, via: e.via || null,
      route: { coords: e.route.coords, km: e.route.km, zacht: e.route.zacht, klim: e.route.klim ?? null, stukken: e.route.stukken.map((s) => [Math.round(s.van), Math.round(s.tot), s.klasse, s.tags, s.kaartje ? 1 : 0]), natuur: e.route.natuur || null, meldingen: e.route.meldingen || [] },
      rapport: u.rapporten[i],
    })),
  }
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const werk = process.argv[2] || '/tmp/tochten'
  const keuze = (process.argv[3] || '').split(',').filter(Boolean)
  const soortKeuze = (process.env.SOORT || '').split(',').filter(Boolean) // bv. SOORT=lijn-3n: alleen die opnieuw
  const telt = (def) => !soortKeuze.length || soortKeuze.includes(`${def.soort}-${def.nachten}n`)
  fs.mkdirSync(path.join(werk, 'rijen'), { recursive: true })
  const alle = laadPlekken()
  const routeer = maakRouteer({ graaf: 'nl', router: 'auto' })
  const ctx = { plekken: alle, routeer, natuur: (c) => natuurLangs(c, natuurTegel), natuurRaster: (bb) => natuurRaster(bb, natuurTegel), openOp: () => true, meld: () => {} }
  for (const g of GEBIEDEN) {
    if (keuze.length && !keuze.includes(g.id)) continue
    const t0 = performance.now()
    // opnieuw rekenen: wat er van dit gebied stond, eerst weg (een soort die nu afvalt, mag niet blijven staan)
    for (const f of fs.readdirSync(path.join(werk, 'rijen'))) if (f.startsWith(`${g.id}-`) && SOORTEN.some((d) => telt(d) && f === `${g.id}-${d.soort}-${d.nachten}n.json`)) fs.rmSync(path.join(werk, 'rijen', f))
    const plekken = plekkenVan(g, alle)
    const begin = beginpunten(g)
    const kern = kernpunten(g)
    const [z, w, n, o] = g.bbox
    raster = await natuurRaster([z - 0.12, w - 0.18, n + 0.12, o + 0.18], natuurTegel)
    console.log(`\n== ${g.id}: ${plekken.length} slaapplekken, ${begin.stations.length} stations, ${begin.parkeren.length} parkeerplaatsen, ${kern.length} kernpunten`)
    const verslag = { gebied: g.id, plekken: plekken.length, stations: begin.stations.map((s) => s.naam), parkeren: begin.parkeren.length, soorten: [] }
    for (const def of SOORTEN) {
      if (!telt(def)) continue
      const id0 = `${g.id}-${def.soort}-${def.nachten}n`
      const ks = kandidaten(g, def, plekken, begin, kern)
      const gerekend = []
      for (const k of ks.slice(0, PER_SOORT)) {
        try {
          let u = await reken(g, def, k, ctx)
          u = await stuurBij(g, def, k, u, kern, ctx)
          gerekend.push(u)
          const m = u.maten
          console.log(`  ${id0}: ${k.begin.naam} → ${u.dagen.map((d) => d.naar.naam).join(' → ')} | ${m.dagenKm.join('/')} km | park ${Math.round(m.park * 100)}% natuur ${Math.round(m.natuur * 100)}% zacht ${Math.round(m.zacht * 100)}% dubbel ${Math.round(m.dubbel * 100)}% | ${u.keuring.goed ? 'GOED' : 'af: ' + u.keuring.redenen.join('; ')}`)
        } catch (fout) {
          console.log(`  ${id0}: FOUT ${fout.message}`)
        }
      }
      const goed = gerekend.filter((u) => u.keuring.goed).sort((a, b) => b.keuring.score - a.keuring.score)
      verslag.soorten.push({ soort: def.soort, nachten: def.nachten, kandidaten: ks.length, gerekend: gerekend.length, goed: goed.length, beste: goed[0] ? goed[0].maten : null, afwijzingen: gerekend.filter((u) => !u.keuring.goed).map((u) => u.keuring.redenen) })
      if (goed[0]) {
        const r = rij(id0, goed[0])
        fs.writeFileSync(path.join(werk, 'rijen', `${id0}.json`), JSON.stringify({ ...r, gebied: g.id, soort: def.soort, nachten: def.nachten, trip: goed[0].trip, begin: goed[0].begin, eind: goed[0].eind }))
      }
    }
    verslag.seconden = Math.round((performance.now() - t0) / 1000)
    if (!soortKeuze.length) fs.writeFileSync(path.join(werk, `${g.id}.json`), JSON.stringify(verslag, null, 1))
    console.log(`  (${verslag.seconden} s)`)
  }
}
