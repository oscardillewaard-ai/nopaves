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
// Schrijft niets in public/: vervangen gaat altijd via een PR met kaartbeelden (skill nopaves-routelus, stap 9).
// Bestaan er nog geen tochten (de generator wacht op ronde 2), dan meldt het dat en stopt het netjes.
import fs from 'node:fs'
import path from 'node:path'
import { planTocht, beoordeelTocht } from '../routecheck/draai.mjs'
import { laadPlekken } from '../routecheck/plekken.mjs'
import { maakRouteer } from '../../public/kamperen/koppeling.js'
import { zetGraafSoort, natuurTegel } from '../../public/bronnen.js'
import { natuurLangs } from '../../public/kamperen/natuur.js'
import { gidsscore, VERSIE as SCORE_VERSIE, MEET_ZOOM } from './score.mjs'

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
    if (!plekWeg) {
      const doelKm = f.trip.dagKm || f.trip.kmPerDag || 18
      const def = { id: t.id, naam: t.id, doelKm, trip: { ...f.trip, etappes: [] }, nachtenVast: ids, viaVast: f.trip.etappes.map((e) => e.via || null) }
      try {
        const u = await planTocht(def, { plekken, routeer })
        for (const d of u.dagen) if (d.route) d.route.natuur = await natuurLangs(d.route.coords, natuurTegel, { zoom: MEET_ZOOM })
        const b = beoordeelTocht(u)
        dagScores = b.rapporten.map((r, i) => (r ? gidsscore(r, { doelKm: u.dagen[i].doel || doelKm }).score : null))
        // een dag zonder route telt als fout: tochtScore en oordeelTocht slaan hem anders stil over
        nieuweFouten = b.oordeel.fouten + b.rapporten.filter((r) => !r).length
        nieuw = tochtScore(dagScores)
      } catch (fout) {
        console.log(`${t.id}: FOUT ${fout.message}`)
      }
    }
    const a = advies({ oud, nieuw, oudeFouten, nieuweFouten, plekWeg })
    lijst.push({ id: t.id, gebied: t.gebied, graafKeuring: f.graaf, oud, nieuw, dagScores, oudeFouten, nieuweFouten, advies: a })
    console.log(`${t.id}: ${oud ?? '–'} → ${nieuw ?? '–'} ${a}`)
  }
  fs.writeFileSync(uit, JSON.stringify({ versie: path.basename(versie), scoreVersie: SCORE_VERSIE, tochten: lijst }, null, 1))
  const n = (x) => lijst.filter((t) => t.advies === x).length
  console.log(`${lijst.length} tochten: ${n('vernieuwen')} vernieuwen, ${n('slechter')} slechter, ${n('slaapplek weg')} slaapplek weg, ${n('houden')} houden`)
}
