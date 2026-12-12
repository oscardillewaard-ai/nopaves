// Routecheck: de vaste testset van de kampeerplanner (docs/KAMPEERPLANNER.md, Ronde 2, R6) in Node draaien op de
// graaf van heel NL (public/graaf-nl/, uit de release), met dezelfde planner als de app (planner.js) en per
// dag het kwaliteitsrapport (kamperen/kwaliteit.js). Schrijft per tocht een JSON met de lijnen en rapporten;
// schermen.mjs maakt er kaartbeelden van.
//
//   NODE_USE_ENV_PROXY=1 node --max-old-space-size=8000 tools/routecheck/draai.mjs <uitmap> [filter]
//
// Een tocht in tochten.json heeft een 'trip' (model.js) met start en eind als stationnaam of [lat, lon], of
// 'nachtenVast' (slaapplek-id's per nacht: zo plannen we "zelf kiezen" en Oscars tocht na), en optioneel
// 'soort': 'rondje' of 'ab' voor een gewone route van de app.
//
// Eerlijk vergelijken (zelfde begin en eind per dag): NACHTEN_UIT=<uitmap van een eerdere run> zet de nachten van die
// run vast (nachtenVast), zodat een andere versie van de router precies dezelfde dagen rekent. Zo is te zien wat
// er aan de route zelf veranderde, los van de keuze van de nachten.
import fs from 'node:fs'
import path from 'node:path'
import * as M from '../../public/kamperen/model.js'
import * as P from '../../public/kamperen/planner.js'
import * as S from '../../public/kamperen/slaapplekken.js'
import * as Q from '../../public/kamperen/kwaliteit.js'
import * as Lus from '../../public/kamperen/lus.js'
import { openOp } from '../../public/kamperen/seizoen.js'
import { helejaar } from '../../public/kamperen/seizoen.js'
import { maakRouteer } from '../../public/kamperen/koppeling.js'
import { zetGraafSoort, natuurTegel } from '../../public/bronnen.js'
import { omgevingUitEnv } from '../routekwaliteit/omgeving.mjs'
import { natuurLangs, natuurRaster } from '../../public/kamperen/natuur.js'
import { laadPlekken, station } from './plekken.mjs'

globalThis.__geenWerker = true
zetGraafSoort('nl')
omgevingUitEnv()

const TOCHTEN = JSON.parse(fs.readFileSync(new URL('tochten.json', import.meta.url), 'utf8'))

const punt = (x) => (typeof x === 'string' ? station(x) : Array.isArray(x) ? { naam: x.join(','), coords: x } : x)

/** Eén tocht plannen zoals de app: voorstellen, het eerste uitwerken (of de vaste nachten), elke dag routeren. */
export async function planTocht(def, { plekken, routeer, log = () => {} }) {
  const t0 = performance.now()
  if (def.soort === 'rondje' || def.soort === 'ab') {
    const punten = def.soort === 'rondje' ? [punt(def.start).coords] : [punt(def.start).coords, punt(def.eind).coords]
    const r = await routeer(punten, { soort: 'etappe', ...(def.soort === 'rondje' ? { rondjeKm: def.km } : {}) })
    const dag = { dag: 1, van: punt(def.start), naar: def.soort === 'rondje' ? punt(def.start) : punt(def.eind), route: r, doel: def.km || null }
    return { def, ms: Math.round(performance.now() - t0), dagen: [dag], voorstel: null }
  }
  const trip = M.normaliseer(M.nieuweTocht({ ...def.trip, start: punt(def.trip.start), eind: def.trip.eind ? punt(def.trip.eind) : undefined }))
  const nachten = trip.startdatum ? P.nachtDatums(trip, trip.nachten || 1) : []
  const filter = S.filterPlekken(plekken, trip.filters, { nachten, openOp: (p, d) => openOp(p.open, d), heleJaar: (p) => helejaar(p.open) })
  const ctx = { plekken: filter.over, routeer, natuur: (c) => natuurLangs(c, natuurTegel), natuurRaster: (bb) => natuurRaster(bb, natuurTegel), openOp: (p, d) => openOp(p.open, d), meld: log }
  let etappes
  let voorstel = null
  if (def.nachtenVast) {
    const perId = new Map(plekken.map((p) => [p.id, p]))
    const variant = trip.omweg > 0 ? 'groen' : 'standaard'
    const doel = def.doelKm ? { doel: def.doelKm } : {}
    etappes = [...def.nachtenVast.map((id) => ({ slaapplek: perId.get(id), variant, ...doel })), { slaapplek: null, variant, ...doel }]
    if (def.viaVast) etappes.forEach((e, i) => { if (def.viaVast[i]) e.via = def.viaVast[i] })
  } else {
    voorstel = trip.modus === 'lus' ? Lus.lusVoorstellen(trip, ctx) : await P.planVoorstellen(trip, ctx)
    if (!voorstel.voorstellen.length) return { def, trip, ms: Math.round(performance.now() - t0), dagen: [], meldingen: voorstel.meldingen, voorstel }
    const v = voorstel.voorstellen[0]
    const variant = trip.omweg > 0 ? 'groen' : 'standaard'
    etappes = v.etappes.map((e) => ({ slaapplek: e.slaapplek, variant, kmGeschat: e.kmGeschat, doel: e.doel, ...(e.via ? { via: e.via } : {}) }))
  }
  const plan = P.rekenEtappes(trip, etappes, ctx)
  const dagen = await plan
  return { def, trip, ms: Math.round(performance.now() - t0), dagen, voorstel }
}

/** Rapport per dag (kwaliteit.js) en een samenvatting van de tocht. */
export function beoordeelTocht(uitkomst) {
  const { def, trip, dagen } = uitkomst
  const doelKm = def.doelKm || (trip && trip.kmPerDag) || null
  const rapporten = dagen.map((e) => (e.route ? Q.rapport(e.route, {
    van: e.van.coords, naar: e.naar.coords, via: e.via, doelKm: e.doel || doelKm, groen: e.variant === 'groen' || !!e.route.aangevuld, omweg: e.route.aangevuld ? 0.6 : (trip && trip.omweg) || 0.5, rondje: def.soort === 'rondje',
  }) : null))
  // R6: "geen dag ver boven het doel zonder melding". Meldt de planner een te lange dag zelf (bv. "Geen legale
  // slaapplek binnen bereik op dag 2"), dan is dat eerlijk gemeld: een waarschuwing, geen fout.
  const meldingen = (uitkomst.voorstel && uitkomst.voorstel.voorstellen && uitkomst.voorstel.voorstellen[0] && uitkomst.voorstel.voorstellen[0].meldingen) || uitkomst.meldingen || []
  for (const [i, r] of rapporten.entries()) {
    if (!r) continue
    const gemeld = meldingen.some((m) => new RegExp(`dag ${i + 1}\\b`).test(m))
    const lang = r.fouten.filter((f) => f.code === 'te lang')
    if (gemeld && lang.length) {
      r.fouten = r.fouten.filter((f) => f.code !== 'te lang')
      r.waarschuwingen.push(...lang.map((f) => ({ ...f, tekst: `${f.tekst} (gemeld door de planner)` })))
      r.oordeel = r.fouten.length ? 'fout' : 'waarschuwing'
    }
  }
  const tussen = trip && trip.modus !== 'ab' ? Q.dubbelTussenDagen(dagen) : null
  return { rapporten, tussen, oordeel: Q.oordeelTocht(rapporten) }
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const uit = process.argv[2] || 'routecheck-uit'
  const filter = process.argv[3] || ''
  fs.mkdirSync(uit, { recursive: true })
  const plekken = laadPlekken()
  const routeer = maakRouteer({ graaf: 'nl', router: process.env.ROUTER || 'auto' })
  const samen = []
  const vastUit = process.env.NACHTEN_UIT || ''
  for (const def0 of TOCHTEN) {
    if (filter && !def0.id.includes(filter)) continue
    let def = def0
    if (vastUit && !def0.soort && fs.existsSync(path.join(vastUit, `${def0.id}.json`))) {
      const eerder = JSON.parse(fs.readFileSync(path.join(vastUit, `${def0.id}.json`), 'utf8'))
      const ids = eerder.dagen.filter((d) => d.slaapplek).map((d) => d.slaapplek.id)
      if (ids.length) def = { ...def0, nachtenVast: ids, viaVast: eerder.dagen.map((d) => d.via || null), doelKm: def0.doelKm || (eerder.dagen[0] && eerder.dagen[0].doel) || undefined }
    }
    process.stdout.write(`${def.id}: `)
    let u
    try {
      u = await planTocht(def, { plekken, routeer })
    } catch (fout) {
      console.log('FOUT', fout.message)
      samen.push({ id: def.id, naam: def.naam, fout: fout.message })
      continue
    }
    // de natuurmaat voor elke dag (ook rondjes en losse routes, die de planner niet zelf meet)
    for (const d of u.dagen) if (d.route && P.metNatuur) await P.metNatuur({ natuur: (c) => natuurLangs(c, natuurTegel) }, d.route)
    const b = beoordeelTocht(u)
    const dagen = u.dagen.map((e, i) => ({
      dag: i + 1, van: e.van, naar: e.naar, slaapplek: e.slaapplek ? { id: e.slaapplek.id, naam: e.slaapplek.naam, categorie: e.slaapplek.categorie } : null,
      kmGeschat: e.kmGeschat ?? null, doel: e.doel ?? null,
      route: e.route ? { coords: e.route.coords, km: e.route.km, zacht: e.route.zacht, score: e.route.score, router: e.route.router, stukken: e.route.stukken.map((s) => [Math.round(s.van), Math.round(s.tot), s.klasse, s.tags, s.kaartje ? 1 : 0]), meldingen: e.route.meldingen, aangevuld: !!e.route.aangevuld, omweg: e.route.omweg || null, natuur: e.route.natuur || null } : null,
      via: e.via || null,
      rapport: b.rapporten[i],
    }))
    const rij = { id: def.id, naam: def.naam, ms: u.ms, meldingen: u.meldingen || (u.voorstel && u.voorstel.voorstellen[0] && u.voorstel.voorstellen[0].meldingen) || [], dagen, tussen: b.tussen, oordeel: b.oordeel }
    fs.writeFileSync(path.join(uit, `${def.id}.json`), JSON.stringify(rij))
    samen.push({ id: def.id, naam: def.naam, ms: u.ms, oordeel: b.oordeel, dagen: dagen.map((d) => ({ dag: d.dag, naar: d.naar && d.naar.naam, km: d.route && +d.route.km.toFixed(1), kort: d.rapport && Q.kortRapport(d.rapport) })) })
    console.log(`${(u.ms / 1000).toFixed(1)} s, ${b.oordeel.oordeel}`, dagen.map((d) => `${d.route ? d.route.km.toFixed(1) : '-'} km ${d.rapport ? d.rapport.oordeel : ''}`).join(' | '))
  }
  fs.writeFileSync(path.join(uit, 'samenvatting.json'), JSON.stringify(samen, null, 1))
}
