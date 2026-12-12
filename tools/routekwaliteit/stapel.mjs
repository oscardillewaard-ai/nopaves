// Een keurstapel samenstellen voor de keurpagina (docs/ROUTEKWALITEIT-LUS.md, 3.7).
//   - vergelijk: onze route naast de referentie (referentie.mjs, map lijnen/) waar de meetlat een verschil ziet van
//     minstens 5 procentpunt natuur. Vindt Oscar de referentie ook beter, dan is het natuurgat terecht.
//   - oordeel:   losse routes uit een meting (draai.mjs, map gevallen/), vooral uit het grijze midden (score 35–70) waar
//     de gidsscore het minst zeker is, en een paar uit de staarten als ijkpunt.
//   - voor/na:   dezelfde gevallen uit twee metingen (vóór en na een verbeterronde) naast elkaar, waar de route echt
//     veranderde; met --maat de veranderingen die de ronde zocht eerst (bv. raakpunten). Vindt Oscar 'na' vaker beter,
//     dan blijft de ronde staan; anders gaat hij terug.
//
//   node tools/routekwaliteit/stapel.mjs <uit.json> --naam <naam> [--lijnen <map>] [--run <map>] [--paren 15] [--los 15]
//     [--voor <map> --na <map> [--voorna 10] [--maat raakpunten] [--ronde 4]]
import * as Bron from '../../public/bronnen.js'
const lusVorm = (c) => Bron.lusVorm?.(c) ?? null
import fs from 'node:fs'
import path from 'node:path'
import { toeval } from './maakset.mjs'
import { MEET } from './score.mjs'
import { natuurLangs } from '../../public/kamperen/natuur.js'

const pct = (x) => (x == null ? null : Math.round(x * 100))
const SOORT = { rondje: 'rondje', etappe: 'van A naar B' }

export function cijfers(r) {
  return { km: r.km != null ? +(+r.km).toFixed(1) : null, natuur: pct(r.natuur), onverhard: r.verhard != null ? 100 - pct(r.verhard) : null, drukKm: r.drukKm != null ? +(+r.drukKm).toFixed(1) : null, score: r.score != null ? Math.round(r.score) : null }
}

export function titel(g) {
  const km = g.soort === 'rondje' ? `${g.km} km` : g.doelKm ? `±${g.doelKm} km` : ''
  return [g.gebiedNaam || 'Nieuwe plek', SOORT[g.soort] || g.soort, km].filter(Boolean).join(', ')
}

/** Paren onze route tegen referentie, grootste natuurverschil eerst, hoogstens `max`. */
export function kiesParen(lijnen, max, minGat = 0.05) {
  return lijnen
    .filter((l) => l.ref && !l.ref.eigen && l.ref.coords && l.ref.natuur - (l.eigen.natuur || 0) >= minGat)
    .sort((a, b) => b.ref.natuur - b.eigen.natuur - (a.ref.natuur - a.eigen.natuur))
    .slice(0, max)
}

/** Voor/na-paren: gevallen die in beide metingen een route hebben en duidelijk veranderden (lengte of maat), hoogstens max. */
export function kiesVoorNa(voor, na, max, maat = null) {
  const v = new Map(voor.map((x) => [x.geval.id, x]))
  const paren = []
  for (const n of na) {
    const o = v.get(n.geval.id)
    if (!o || !o.uitslag?.coords?.length || !n.uitslag?.coords?.length || n.geval.soort === 'tocht') continue
    const anders = Math.abs((n.uitslag.km || 0) - (o.uitslag.km || 0)) > 0.2 || Math.abs((n.uitslag.natuur || 0) - (o.uitslag.natuur || 0)) > 0.02
    if (!anders) continue
    // maat 'vorm' (ronde 10): hoe rond het rondje is, hoger is beter; andere maten: lager is beter
    const waarde = (u) => (maat === 'vorm' ? -lusVorm(u.coords.map(([a, b]) => [b, a])) : u[maat] ?? 0)
    const winst = maat ? waarde(o.uitslag) - waarde(n.uitslag) : 0
    paren.push({ voor: o, na: n, winst, verschil: Math.abs(n.uitslag.score - o.uitslag.score) })
  }
  return paren.sort((a, b) => b.winst - a.winst || b.verschil - a.verschil).slice(0, max)
}

/** Losse routes: tweederde gelijk verdeeld over het grijze midden, de rest over de staarten. Vast per zaad. */
export function kiesLos(gevallen, max, zaad = 'los') {
  const bruikbaar = gevallen.filter((x) => x.uitslag?.coords?.length && x.uitslag.score != null && x.geval.soort !== 'tocht')
  const r = toeval(zaad)
  const schud = (l) => l.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
  const verdeel = (l, n) => {
    const s = [...l].sort((a, b) => a.uitslag.score - b.uitslag.score)
    if (s.length <= n) return s
    return Array.from({ length: n }, (_, i) => s[Math.floor(((i + 0.5) * s.length) / n)])
  }
  const midden = bruikbaar.filter((x) => x.uitslag.score >= 35 && x.uitslag.score <= 70)
  const staart = bruikbaar.filter((x) => x.uitslag.score < 35 || x.uitslag.score > 70)
  const nMidden = Math.min(midden.length, Math.ceil((max * 2) / 3))
  return schud([...verdeel(midden, nMidden), ...verdeel(staart, max - nMidden)])
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const args = process.argv.slice(2)
  const uit = args[0]
  const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d)
  const naam = opt('naam', 'stapel')
  const items = []
  const lijnenMap = opt('lijnen')
  if (lijnenMap) {
    const lijnen = fs.readdirSync(lijnenMap).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(lijnenMap, f), 'utf8')))
    // beide lijnen opnieuw meten met de natuurmaat van nu (MEET_ZOOM), zodat de keuze en de cijfers kloppen
    const { natuurTegel } = await import('../../public/bronnen.js')
    for (const l of lijnen) {
      for (const r of [l.eigen, l.ref]) {
        if (!r.coords) continue
        const nat = await natuurLangs(r.coords, natuurTegel, MEET)
        if (nat && nat.compleet) r.natuur = nat.natuur
      }
    }
    for (const l of kiesParen(lijnen, +opt('paren', 15))) {
      const g = l.geval
      const naar = g.soort === 'rondje' ? g.start.coords : g.eind.coords
      items.push({
        id: `${g.id}-ref`, soort: 'vergelijk', titel: titel(g), gebied: g.gebiedNaam || null,
        vraag: 'Welke zou jij lopen, met de gids in je hand?',
        routes: [
          { coords: l.eigen.coords, stukken: l.eigen.stukken, keerpunten: l.eigen.keerpunten, van: g.start.coords, naar, cijfers: cijfers(l.eigen) },
          { coords: l.ref.coords, stukken: l.ref.stukken, keerpunten: [], van: g.start.coords, naar, cijfers: cijfers(l.ref) },
        ],
        wie: ['router', 'referentie'],
      })
    }
  }
  const runMap = opt('run')
  if (runMap) {
    const map = path.join(runMap, 'gevallen')
    const gevallen = fs.readdirSync(map).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(map, f), 'utf8')))
    for (const x of kiesLos(gevallen, +opt('los', 15), naam)) {
      const g = x.geval
      const u = x.uitslag
      items.push({
        id: g.id, soort: 'oordeel', titel: titel(g), gebied: g.gebiedNaam || null,
        vraag: 'Is dit een route zoals de gids hem zou maken?',
        routes: [{ coords: u.coords, stukken: u.stukken, keerpunten: u.keerpunten, van: g.start.coords, naar: g.soort === 'rondje' ? g.start.coords : g.eind.coords, cijfers: cijfers(u) }],
      })
    }
  }
  const voorMap = opt('voor')
  const naMap = opt('na')
  if (voorMap && naMap) {
    const lees = (m) => fs.readdirSync(path.join(m, 'gevallen')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(m, 'gevallen', f), 'utf8')))
    const ronde = opt('ronde', '')
    for (const { voor, na } of kiesVoorNa(lees(voorMap), lees(naMap), +opt('voorna', 10), opt('maat', null))) {
      const g = na.geval
      const naar = g.soort === 'rondje' ? g.start.coords : g.eind.coords
      const r = (u) => ({ coords: u.coords, stukken: u.stukken, keerpunten: u.keerpunten, van: g.start.coords, naar, cijfers: cijfers(u) })
      items.push({
        id: `${g.id}-r${ronde}`, soort: 'vergelijk', titel: titel(g), gebied: g.gebiedNaam || null,
        vraag: 'Welke zou jij lopen, met de gids in je hand?',
        routes: [r(na.uitslag), r(voor.uitslag)],
        wie: ['na', 'voor'],
      })
    }
  }
  fs.writeFileSync(uit, JSON.stringify({ naam, items }))
  console.log(`${items.length} items (${items.filter((i) => i.soort === 'vergelijk').length} paren, ${items.filter((i) => i.soort === 'oordeel').length} los) → ${uit}`)
}
