// De kant-en-klare tochten per park (docs/TOCHTEN.md) opnieuw keuren met de router van nu
// (docs/ROUTEKWALITEIT-LUS.md, 3.6). Oscar (11 dec): wordt de router beter, dan moeten de tochten mee: keuren, en
// opnieuw maken als de nieuwe router een betere tocht geeft dan de opgeslagen.
//
//   NODE_USE_ENV_PROXY=1 node --max-old-space-size=6000 tools/routekwaliteit/tochten.mjs <uit.json> [tochtenmap]
//
// Per tocht in public/tochten/<versie>/index.json: dezelfde slaapplekken en tussenpunten opnieuw rekenen, elke dag
// beoordelen (kwaliteit.js + natuur) en de gidsscore vergelijken met die van de keuring (keuring.gidsscore in het
// tochtbestand). Advies per tocht:
//   - 'vernieuwen': de nieuwe lijnen scoren minstens 3 punten hoger en hebben geen nieuwe fout;
//   - 'slechter':   de nieuwe lijnen scoren lager of hebben een nieuwe fout (een terugval van de router, of de graaf
//                   veranderde): eerst uitzoeken, niets vervangen;
//   - 'slaapplek weg': een slaapplek staat niet meer in de data; de tocht moet opnieuw gemaakt worden (maak.mjs);
//   - 'houden'.
// Is de opgeslagen score met een andere meetlat gemaakt (keuring.meetlat of scoreVersie wijkt af van nu), dan zijn de
// scores niet te vergelijken: een hogere score kan dan alleen van de meetlat komen (gemeten 12 dec: 12 van de 20
// tochten leken 'vernieuwen', maar natuur en onverhard van oude en nieuwe lijnen waren bijna gelijk). Dan beslist
// adviesLijnen: de opgeslagen lijnen en de nieuwe, allebei met de meetlat van nu, op natuur en onverhard per dag.
// Schrijft niets in public/: vervangen gaat altijd via een PR met kaartbeelden (skill nopaves-routelus, stap 9).
// Bestaan er nog geen tochten (de generator wacht op ronde 2), dan meldt het dat en stopt het netjes.
import fs from 'node:fs'
import path from 'node:path'
import { planTocht, beoordeelTocht } from '../routecheck/draai.mjs'
import { laadPlekken } from '../routecheck/plekken.mjs'
import { maakRouteer } from '../../public/kamperen/koppeling.js'
import { zetGraafSoort, natuurTegel } from '../../public/bronnen.js'
import { natuurLangs } from '../../public/kamperen/natuur.js'
import { leesLijn } from '../../public/tochten/lijn.js'
import { gidsscore, VERSIE as SCORE_VERSIE, MEET, MEET_NAAM } from './score.mjs'

export const MARGE = 3 // zoveel punten hoger voordat we een gekeurde tocht vervangen (geen ruis, wel echte winst)

/** Advies voor één tocht uit de oude en nieuwe score per dag en de fouten. */
export function advies({ oud, nieuw, oudeFouten = 0, nieuweFouten = 0, plekWeg = false }) {
  if (plekWeg) return 'slaapplek weg'
  if (nieuw == null) return 'slechter'
  if (oud == null) return 'houden' // nog geen score bij de keuring: alleen vastleggen
  if (nieuweFouten > oudeFouten || nieuw < oud - 0.5) return 'slechter'
  if (nieuw >= oud + MARGE) return 'vernieuwen'
  return 'houden'
}

export const LIJN_WINST = 0.03 // zoveel meer natuur of onverhard (gemiddeld per dag) voordat we vervangen
export const LIJN_VERLIES = 0.02 // zoveel minder van één van de twee is een terugval

/**
 * Advies uit de lijnen zelf, met dezelfde meetlat gemeten: oude en nieuwe dagen [{ natuur, onverhard }].
 * Geeft null als een dag een maat mist (dan valt de keuring terug op de score).
 */
export function adviesLijnen(oudeDagen, nieuwDagen, { oudeFouten = 0, nieuweFouten = 0, plekWeg = false } = {}) {
  if (plekWeg) return 'slaapplek weg'
  if (!nieuwDagen.length || nieuwDagen.some((d) => !d)) return 'slechter'
  const alle = [...oudeDagen, ...nieuwDagen]
  if (oudeDagen.length !== nieuwDagen.length || alle.some((d) => d.natuur == null || d.onverhard == null)) return null
  const gem = (l, k) => l.reduce((a, d) => a + d[k], 0) / l.length
  const dn = gem(nieuwDagen, 'natuur') - gem(oudeDagen, 'natuur')
  const dv = gem(nieuwDagen, 'onverhard') - gem(oudeDagen, 'onverhard')
  if (nieuweFouten > oudeFouten || dn < -LIJN_VERLIES || dv < -LIJN_VERLIES) return 'slechter'
  if (dn > -0.005 && dv > -0.005 && (dn >= LIJN_WINST || dv >= LIJN_WINST)) return 'vernieuwen'
  return 'houden'
}

/** Score van een tocht: het gemiddelde van de dagen, maar één slechte dag telt zwaar (zoals draai.mjs). */
export function tochtScore(dagScores) {
  const s = dagScores.filter((x) => x != null)
  if (!s.length) return null
  const gem = s.reduce((a, b) => a + b, 0) / s.length
  return +Math.min(gem, ...s.map((x) => x + 15)).toFixed(1)
}

/** De laatste versie onder public/tochten/ (map met een index.json), of null. */
export function laatsteVersie(map) {
  if (!fs.existsSync(map)) return null
  const versies = fs.readdirSync(map).filter((d) => fs.existsSync(path.join(map, d, 'index.json'))).sort()
  return versies.length ? path.join(map, versies.at(-1)) : null
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const [uit = '/tmp/tochten-keuring.json', map = new URL('../../public/tochten/', import.meta.url).pathname] = process.argv.slice(2)
  const versie = laatsteVersie(map)
  if (!versie) {
    console.log(`Geen kant-en-klare tochten in ${map}: niets te keuren.`)
    fs.writeFileSync(uit, JSON.stringify({ tochten: [], melding: 'geen tochten' }))
    process.exit(0)
  }
  globalThis.__geenWerker = true
  zetGraafSoort('nl')
  const index = JSON.parse(fs.readFileSync(path.join(versie, 'index.json'), 'utf8'))
  const plekken = laadPlekken()
  const perId = new Set(plekken.map((p) => p.id))
  const routeer = maakRouteer({ graaf: 'nl', router: process.env.ROUTER || 'auto' })
  const lijst = []
  for (const t of index.tochten.filter((x) => x.bestand && x.nachten > 0)) {
    const f = JSON.parse(fs.readFileSync(path.join(versie, t.bestand), 'utf8'))
    const ids = f.trip.etappes.map((e) => e.slaapplek).filter(Boolean)
    const plekWeg = ids.some((id) => !perId.has(id))
    const oud = f.keuring && f.keuring.gidsscore != null ? f.keuring.gidsscore : null
    const oudeFouten = (f.dagen || []).reduce((a, d) => a + ((d.rapport && d.rapport.fouten && d.rapport.fouten.length) || 0), 0)
    let nieuw = null
    let nieuweFouten = 0
    let dagScores = []
    let nieuwDagen = []
    if (!plekWeg) {
      const doelKm = f.trip.dagKm || f.trip.kmPerDag || 18
      const def = { id: t.id, naam: t.id, doelKm, trip: { ...f.trip, etappes: [] }, nachtenVast: ids, viaVast: f.trip.etappes.map((e) => e.via || null) }
      try {
        const u = await planTocht(def, { plekken, routeer })
        for (const d of u.dagen) if (d.route) d.route.natuur = await natuurLangs(d.route.coords, natuurTegel, MEET)
        const b = beoordeelTocht(u)
        dagScores = b.rapporten.map((r, i) => (r ? gidsscore(r, { doelKm: u.dagen[i].doel || doelKm }).score : null))
        // een dag zonder route telt als fout: tochtScore en oordeelTocht slaan hem anders stil over
        nieuweFouten = b.oordeel.fouten + b.rapporten.filter((r) => !r).length
        nieuw = tochtScore(dagScores)
        nieuwDagen = b.rapporten.map((r) => (r ? { natuur: r.natuur, onverhard: r.verhard == null ? null : +(1 - r.verhard).toFixed(3), km: r.loopKm, drukKm: r.drukKm, straten: r.straten } : null))
      } catch (fout) {
        console.log(`${t.id}: FOUT ${fout.message}`)
      }
    }
    // de opgeslagen lijnen met de meetlat van nu (de natuur; onverhard zoals bij het maken): zo is te zien welk deel
    // van het verschil van de router komt en welk deel van een bijgestelde meetlat
    const oudeDagen = []
    for (const d of f.dagen || []) {
      const nat = d.lijn ? await natuurLangs(leesLijn(d.lijn), natuurTegel, MEET) : null
      oudeDagen.push({ natuur: nat && nat.compleet ? +nat.natuur.toFixed(3) : null, onverhard: d.onverhard ?? null, km: d.km ?? null })
    }
    const vergelijkbaar = f.keuring && f.keuring.meetlat === MEET_NAAM && f.keuring.scoreVersie === SCORE_VERSIE
    const a = (!vergelijkbaar && adviesLijnen(oudeDagen, nieuwDagen, { oudeFouten, nieuweFouten, plekWeg })) || advies({ oud, nieuw, oudeFouten, nieuweFouten, plekWeg })
    lijst.push({ id: t.id, gebied: t.gebied, graafKeuring: f.graaf, oud, nieuw, dagScores, oudeFouten, nieuweFouten, advies: a, adviesOp: vergelijkbaar ? 'score' : 'lijnen', oudeDagen, nieuwDagen })
    console.log(`${t.id}: ${oud ?? '–'} → ${nieuw ?? '–'} ${a}`)
  }
  fs.writeFileSync(uit, JSON.stringify({ versie: path.basename(versie), scoreVersie: SCORE_VERSIE, tochten: lijst }, null, 1))
  const n = (x) => lijst.filter((t) => t.advies === x).length
  console.log(`${lijst.length} tochten: ${n('vernieuwen')} vernieuwen, ${n('slechter')} slechter, ${n('slaapplek weg')} slaapplek weg, ${n('houden')} houden`)
}
