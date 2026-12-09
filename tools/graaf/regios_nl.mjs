// Kwaliteitspoort voor de graaf van heel Nederland (fase 5 van docs/PLAN-heel-nederland.md, deel A2 van
// docs/KAMPEERPLANNER.md): testgevallen in regio's die anders zijn dan Delft.
//
// Per geval in Node (zonder worker): plannen op de graaf van heel NL (public/graaf-nl/, uit de release), en
//  - het ondergrondoordeel van elke route twee keer: vooraf berekend en zoals de app het doet (BGT-tegels
//    rond de route + K.analyseer); eis >= 98% gelijk per regio;
//  - bij A naar B ook BRouter op hetzelfde paar (score, lengte, onverhard).
//
//   NODE_USE_ENV_PROXY=1 node --max-old-space-size=8000 tools/graaf/regios_nl.mjs uit.json [filter]
import fs from 'node:fs'
import * as K from '../../public/kern.js'
import { maakPlan, zetGraafSoort } from '../../public/bronnen.js'
import { vlakkenVoor } from './bouw.mjs'

globalThis.__geenWerker = true
zetGraafSoort('nl')

export const REGIOS = [
  { regio: 'Veluwe', gevallen: [
    ['rondje-10 Kootwijkerzand', { punten: [[52.1858, 5.77]], rondjeKm: 10 }],
    ['ab Ermelo station → Garderen', { punten: [[52.2989, 5.6206], [52.2300, 5.7140]] }],
  ] },
  { regio: 'Zuid-Limburg', gevallen: [
    ['rondje-10 Valkenburg station', { punten: [[50.8659, 5.8283]], rondjeKm: 10 }],
    ['ab Valkenburg → Gulpen', { punten: [[50.8659, 5.8283], [50.8150, 5.8890]] }],
  ] },
  { regio: 'Zeeland', gevallen: [
    ['rondje-10 Domburg', { punten: [[51.5637, 3.4970]], rondjeKm: 10 }],
    ['ab Middelburg station → Veere', { punten: [[51.4952, 3.6166], [51.5487, 3.6668]] }],
  ] },
  { regio: 'Drenthe', gevallen: [
    ['rondje-10 Appelscha', { punten: [[52.9530, 6.3480]], rondjeKm: 10 }],
    ['ab Assen station → Rolde', { punten: [[52.9935, 6.5641], [52.9840, 6.6480]] }],
    ['station-15 Appelscha', { modus: 'station', punten: [[52.9530, 6.3480]], rondjeKm: 15 }],
  ] },
  { regio: 'Waddeneilanden', gevallen: [
    ['rondje-10 West-Terschelling', { punten: [[53.3600, 5.2190]], rondjeKm: 10 }],
    ['ab West-Terschelling → Formerum', { punten: [[53.3600, 5.2190], [53.3830, 5.2990]] }],
  ] },
]

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const uitPad = process.argv[2] || 'regios_nl.json'
  const filter = process.argv[3] || ''
  const uit = []
  for (const { regio, gevallen } of REGIOS) {
    if (filter && !regio.includes(filter)) continue
    let totaal = 0
    let gelijk = 0
    for (const [naam, opties] of gevallen) {
      const rij = { regio, geval: naam }
      const t0 = performance.now()
      let plan
      try {
        plan = await maakPlan({ ...opties, graaf: 'nl', router: 'auto', trail: true, strandMijden: true, kaartje: false, alternatieven: 2, hoogtes: false })
      } catch (fout) {
        rij.fout = fout.message
        uit.push(rij)
        console.log(regio, naam, 'FOUT', fout.message)
        continue
      }
      rij.ms = Math.round(performance.now() - t0)
      rij.graafBron = plan.graafBron
      rij.router = plan.router
      const o = plan.opties[0]
      rij.score = o.score
      rij.km = +o.km.toFixed(2)
      rij.zacht = +(100 * K.zachtAandeel(o.analyse)).toFixed(1)
      // oordeel: vooraf tegen de app (alle routes)
      let m = 0
      let g = 0
      for (const op of plan.opties) {
        const an = op.analyse
        if (!an || !an.traject || !an.traject.vooraf) continue
        const punten = K.meetpunten(an.stukken)
        const vlakken = await vlakkenVoor(new Set(K.tegelsVoor(punten, K.SNAP_M).map((t) => t.join('/'))))
        const app = K.analyseer(an.traject, vlakken)
        an.stukken.forEach((s, i) => {
          const l = s.tot - s.van
          m += l
          if (s.eind === app.stukken[i].eind) g += l
        })
      }
      rij.oordeelKm = +(m / 1000).toFixed(2)
      rij.oordeelPct = m ? +((100 * g) / m).toFixed(2) : null
      totaal += m
      gelijk += g
      // A naar B: ook BRouter
      if (!opties.rondjeKm) {
        try {
          const t1 = performance.now()
          const br = await maakPlan({ ...opties, graaf: 'nl', router: 'brouter', trail: true, strandMijden: true, kaartje: false, alternatieven: 2, hoogtes: false })
          const b = br.opties[0]
          rij.brouter = { ms: Math.round(performance.now() - t1), score: b.score, km: +b.km.toFixed(2), zacht: +(100 * K.zachtAandeel(b.analyse)).toFixed(1) }
        } catch (fout) {
          rij.brouter = { fout: fout.message }
        }
      }
      uit.push(rij)
      console.log(JSON.stringify(rij))
    }
    const r = { regio, geval: 'TOTAAL oordeel', oordeelKm: +(totaal / 1000).toFixed(2), oordeelPct: totaal ? +((100 * gelijk) / totaal).toFixed(2) : null }
    uit.push(r)
    console.log(JSON.stringify(r))
  }
  fs.writeFileSync(uitPad, JSON.stringify(uit, null, 1))
}
