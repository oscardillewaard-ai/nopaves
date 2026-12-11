// Draait op de code van ronde 2 (tools/routecheck, kamperen/kwaliteit.js); vóór die merge in een worktree van die branch.
//   NODE_USE_ENV_PROXY=1 node --max-old-space-size=8000 tools/tochten/proef.mjs /tmp/proef
// Proef (ontwerpfase, niet voor de app): vijf tochtsoorten rond Dwingelderveld met de planner van ronde 2.
import fs from 'node:fs'
import { planTocht, beoordeelTocht } from '../routecheck/draai.mjs'
import { laadPlekken } from '../routecheck/plekken.mjs'
import { maakRouteer } from '../../public/kamperen/koppeling.js'
const F = { soorten: ['Groene Boekje', 'Trekkersveld', 'Camping (OSM)'], openOpDatum: false, onbekendToestaan: true }
const T = [
  { id: 'dw-1n-heen-terug', doelKm: 18, trip: { modus: 'lus', start: 'Beilen', nachten: 1, dagKm: 18, filters: F } },
  { id: 'dw-2n-lijn', doelKm: 18, trip: { modus: 'ab', start: 'Beilen', eind: 'Meppel', nachten: 2, dagKm: 18, filters: F } },
  { id: 'dw-2n-rond', doelKm: 18, trip: { modus: 'lus', start: 'Beilen', nachten: 2, dagKm: 18, filters: F } },
  { id: 'dw-3n-lijn', doelKm: 18, trip: { modus: 'ab', start: 'Assen', eind: 'Meppel', nachten: 3, dagKm: 18, filters: F } },
  { id: 'dw-3n-rond', doelKm: 18, trip: { modus: 'lus', start: 'Beilen', nachten: 3, dagKm: 18, filters: F } },
]
const uit = process.argv[2]; fs.mkdirSync(uit, { recursive: true })
const plekken = laadPlekken()
const routeer = maakRouteer({ graaf: 'nl', router: 'auto' })
for (const def of T) {
  const u = await planTocht(def, { plekken, routeer })
  const b = beoordeelTocht(u)
  const dagen = u.dagen.map((e, i) => ({ dag: i + 1, naar: e.naar && e.naar.naam, slaapplek: e.slaapplek && e.slaapplek.id, km: e.route && +e.route.km.toFixed(1), zacht: e.route && e.route.zacht, coords: e.route && e.route.coords, rapport: b.rapporten[i] && { oordeel: b.rapporten[i].oordeel, fouten: b.rapporten[i].fouten.map((f) => f.tekst), waarsch: b.rapporten[i].waarschuwingen.map((f) => f.tekst) } }))
  fs.writeFileSync(`${uit}/${def.id}.json`, JSON.stringify({ id: def.id, ms: u.ms, oordeel: b.oordeel, tussen: b.tussen, meldingen: u.meldingen || u.voorstel?.voorstellen?.[0]?.meldingen || u.voorstel?.meldingen || [], dagen }))
  console.log(def.id, (u.ms / 1000).toFixed(1) + ' s', b.oordeel.oordeel, dagen.map((d) => `${d.km} km ${d.rapport?.oordeel || ''} → ${d.naar}`).join(' | '))
  for (const d of dagen) if (d.rapport) for (const t of [...d.rapport.fouten, ...d.rapport.waarsch]) console.log('   dag', d.dag, t)
}
