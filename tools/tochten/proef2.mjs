// Proef 2: dezelfde 1-nachttocht, maar gestuurd: slaapplek in het park en tussenpunten door het park.
import fs from 'node:fs'
import * as M from '../../public/kamperen/model.js'
import * as P from '../../public/kamperen/planner.js'
import * as Q from '../../public/kamperen/kwaliteit.js'
import { laadPlekken, station } from '../routecheck/plekken.mjs'
import { maakRouteer } from '../../public/kamperen/koppeling.js'
globalThis.__geenWerker = true
const plekken = laadPlekken(); const per = new Map(plekken.map((p) => [p.id, p]))
const routeer = maakRouteer({ graaf: 'nl', router: 'auto' })
const varianten = {
  'dw-1n-gestuurd-a': [{ slaapplek: per.get('w1191578517'), via: [[52.835, 6.43]] }, { slaapplek: null, via: [[52.80, 6.40], [52.815, 6.46]] }],
  'dw-1n-gestuurd-b': [{ slaapplek: per.get('w353519732'), via: [[52.83, 6.42]] }, { slaapplek: null, via: [[52.80, 6.40]] }],
}
for (const [id, et] of Object.entries(varianten)) {
  const trip = M.normaliseer(M.nieuweTocht({ modus: 'lus', start: station('Beilen'), nachten: 1, dagKm: 18, filters: { soorten: ['Groene Boekje', 'Trekkersveld', 'Camping (OSM)'], openOpDatum: false } }))
  const ctx = { plekken, routeer, openOp: () => true, meld: () => {} }
  const dagen = await P.rekenEtappes(trip, et.map((e) => ({ ...e, variant: 'standaard', doel: 18 })), ctx)
  const rap = dagen.map((e) => Q.rapport(e.route, { van: e.van.coords, naar: e.naar.coords, via: e.via, doelKm: 18 }))
  const tussen = Q.dubbelTussenDagen(dagen)
  fs.writeFileSync(`${process.argv[2] || '/tmp/proef'}/${id}.json`, JSON.stringify({ id, dagen: dagen.map((e, i) => ({ dag: i + 1, km: e.route.km, coords: e.route.coords, rapport: rap[i] })) }))
  console.log(id, dagen.map((e, i) => `${e.route.km.toFixed(1)} km ${rap[i].oordeel} [${[...rap[i].fouten, ...rap[i].waarschuwingen].map((f) => f.tekst).join('; ')}]`).join(' | '), 'dubbel tussen dagen:', JSON.stringify(tussen))
}
