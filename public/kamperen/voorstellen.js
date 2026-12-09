// Herkomst: huttenkaart/public/js/generator.js (beoordeel, jaccard, redenen in opmaken) en public/js/schermen.js
// (vergelijkVoorstellenHtml, dagBalken)@f8ab18c3192cf64dfa6933a6260797fadf3f110c (MIT, zelfde eigenaar).
// Aangepast: alleen het rangschikken en gevarieerd kiezen (het zoeken op de graaf doet Nopav.es zelf); de score
// meet nu wat bij een kampeertocht over onverhard telt: balans in km per dag, % onverhard, nachten op plekken die
// volgens de bron open zijn, Groene Boekje of trekkersveld, en afstand van start en eind tot een station. Een nacht
// die volgens de bron dicht is, is geen voorstel. De vergelijking geeft rijen met data in plaats van HTML.
//
// Puur: geen DOM, geen netwerk. Vormen: Trip { startdatum, personen, hond, etappes }, zie docs/HUTTENKAART-LESSEN.md.
// Optioneel: Trip.naam, en `stationKm` op de eerste Etappe.van en de laatste Etappe.naar (0 = start op het station).

import { kmTekst, nl } from './opmaak.js'
import { openOp } from './seizoen.js'

export const STANDAARD = Object.freeze({
  kmPerDag: 20, // doel; balans = hoe dicht de dagen erbij liggen
  minKmPerDag: 6, // korter telt niet (behalve de laatste dag naar het station)
  maxKmPerDag: 35, // langer is geen voorstel
  aantal: 3,
  maxGelijkenis: 0.5, // deel gedeelde slaapplekken (Jaccard) waarboven twee voorstellen "bijna gelijk" zijn
  stationGoedKm: 1, // zo dichtbij telt als "op het station"
  stationVerKm: 5, // vanaf hier telt het station niet meer mee
})

/** Gewichten van de delen (samen 1). Aftrek: 2 punten per waarschuwing, hooguit 10. */
export const GEWICHTEN = Object.freeze({ balans: 0.25, onverhard: 0.3, open: 0.15, natuur: 0.15, station: 0.15 })

const isNatuur = (s) => s.categorie === 'Groene Boekje' || s.categorie === 'Trekkersveld' || s.trekkersveld === 'ja'
const som = (l) => l.reduce((a, b) => a + b, 0)
const pct = (x) => `${Math.round(x * 100)}%`

/** Slaapnachten van een tocht: [{ etappe, slaapplek, status }] met status volgens de bron op die datum. */
function slaapnachten(trip) {
  return (trip.etappes || []).filter((e) => e.slaapplek).map((e) => ({ etappe: e, slaapplek: e.slaapplek, status: e.datum ? openOp(e.slaapplek.open, e.datum) : 'onbekend' }))
}

function stationDeel(km, o) {
  if (km == null || !Number.isFinite(km)) return null
  if (km <= o.stationGoedKm) return 1
  if (km >= o.stationVerKm) return 0
  return 1 - (km - o.stationGoedKm) / (o.stationVerKm - o.stationGoedKm)
}

/**
 * Score van één tocht (0–100) met de delen en de redenen als tekst.
 * @returns {{score:number, delen:object, redenen:{goed:boolean, tekst:string}[], afgewezen:string|null}}
 */
export function beoordeel(trip, opties = {}) {
  const o = { ...STANDAARD, ...opties }
  const nee = (reden) => ({ score: 0, delen: null, redenen: [{ goed: false, tekst: reden }], afgewezen: reden })
  const et = trip?.etappes || []
  if (!et.length) return nee('geen etappes')
  const km = et.map((e) => e.km)
  if (km.some((x) => !Number.isFinite(x) || x <= 0)) return nee('etappe zonder afstand')
  if (km.some((x) => x > o.maxKmPerDag)) return nee(`dag langer dan ${o.maxKmPerDag} km`)
  if (km.slice(0, -1).some((x) => x < o.minKmPerDag)) return nee(`dag korter dan ${o.minKmPerDag} km`)
  const nachten = slaapnachten(trip)
  if (nachten.some((n) => n.status === 'dicht')) return nee('slaapplek dicht volgens de bron')

  const totaal = som(km)
  const balans = 1 - Math.min(1, som(km.map((x) => Math.abs(x - o.kmPerDag) / o.kmPerDag)) / km.length)
  const metPct = et.filter((e) => Number.isFinite(e.onverhardPct))
  const onverhardKm = som(metPct.map((e) => (e.km * e.onverhardPct) / 100))
  const onverhard = metPct.length ? onverhardKm / som(metPct.map((e) => e.km)) : 0
  const nOpen = nachten.filter((n) => n.status === 'open').length
  const nOnbekend = nachten.length - nOpen
  const open = nachten.length ? nOpen / nachten.length : 0
  const groen = nachten.filter((n) => n.slaapplek.categorie === 'Groene Boekje').length
  const trekkers = nachten.filter((n) => n.slaapplek.categorie !== 'Groene Boekje' && isNatuur(n.slaapplek)).length
  const natuur = nachten.length ? (groen + trekkers) / nachten.length : 0
  const startKm = et[0].van?.stationKm
  const eindKm = et.at(-1).naar?.stationKm
  const s1 = stationDeel(startKm, o)
  const s2 = stationDeel(eindKm, o)
  const station = s1 == null && s2 == null ? 0.5 : ((s1 ?? 0.5) + (s2 ?? 0.5)) / 2
  const waarschuwingen = som(et.map((e) => e.waarschuwingen?.length || 0))
  const delen = { balans, onverhard, open, natuur, station }
  const ruw = som(Object.entries(GEWICHTEN).map(([k, w]) => w * delen[k])) - Math.min(0.1, waarschuwingen * 0.02)
  const score = Math.max(0, Math.min(100, Math.round(100 * ruw)))

  const redenen = []
  const kortste = Math.min(...km)
  const langste = Math.max(...km)
  redenen.push({ goed: balans >= 0.75, tekst: et.length === 1 ? `Eén dag van ${kmTekst(langste)}.` : `Dagen van ${kmTekst(kortste)} tot ${kmTekst(langste)}, gemiddeld ${kmTekst(totaal / et.length)} (je doel: ${nl(o.kmPerDag)} km).` })
  redenen.push(metPct.length ? { goed: onverhard >= 0.5, tekst: `${pct(onverhard)} onverhard (${kmTekst(onverhardKm)} van ${kmTekst(som(metPct.map((e) => e.km)))}).` } : { goed: false, tekst: 'Aandeel onverhard onbekend.' })
  if (nachten.length) {
    const nachtWoord = (n) => (n === 1 ? 'nacht' : 'nachten')
    redenen.push({ goed: nOnbekend === 0, tekst: nOnbekend === 0 ? (nachten.length === 1 ? 'De nacht is open volgens de bron.' : `Alle ${nachten.length} nachten open volgens de bron.`) : `${nOpen} van ${nachten.length} nachten open volgens de bron; bij ${nOnbekend} is de openingsperiode onbekend: vraag het na.` })
    const natuurDelen = [groen ? `${groen} ${nachtWoord(groen)} op een Groene Boekje-terrein (Natuurkampeerkaart verplicht)` : '', trekkers ? `${trekkers} ${groen ? '' : `${nachtWoord(trekkers)} `}op een trekkersveld` : ''].filter(Boolean)
    redenen.push({ goed: natuur > 0, tekst: natuurDelen.length ? `${natuurDelen.join(', ')}.` : 'Geen nacht op een Groene Boekje-terrein of trekkersveld.' })
  } else redenen.push({ goed: false, tekst: 'Geen overnachtingen in deze tocht.' })
  const stTekst = (naam, km) => (km == null ? `${naam}: afstand tot een station onbekend` : km <= o.stationGoedKm ? `${naam} bij het station` : `${naam} ${kmTekst(km)} van een station`)
  redenen.push({ goed: station >= 0.75, tekst: `${stTekst('Start', startKm)}; ${stTekst('eind', eindKm)}.` })
  if (waarschuwingen) redenen.push({ goed: false, tekst: `${waarschuwingen} ${waarschuwingen === 1 ? 'waarschuwing' : 'waarschuwingen'} onderweg: zie de dagen.` })
  return { score, delen, redenen, afgewezen: null }
}

/** Gelijkenis van twee tochten (0–1): gedeelde slaapplekken (Jaccard); zonder nachten: zelfde start en eind. */
export function gelijkenis(a, b) {
  const ids = (t) => new Set((t.etappes || []).filter((e) => e.slaapplek).map((e) => e.slaapplek.id))
  const x = ids(a)
  const y = ids(b)
  if (!x.size && !y.size) {
    const sleutel = (t) => `${t.etappes?.[0]?.van?.naam}>${t.etappes?.at(-1)?.naar?.naam}`
    return sleutel(a) === sleutel(b) ? 1 : 0
  }
  let samen = 0
  for (const i of x) if (y.has(i)) samen++
  return samen / (x.size + y.size - samen)
}

/**
 * Rangschikt tochten en kiest er gevarieerd `aantal` uit: beste eerst, maar niet twee die bijna dezelfde
 * slaapplekken hebben. Geeft { voorstellen: [{ nr, trip, score, delen, redenen }], afgewezen: { reden: aantal },
 * onderzocht, opmerking }.
 */
export function kiesVoorstellen(trips, opties = {}) {
  const o = { ...STANDAARD, ...opties }
  const afgewezen = {}
  const beoordeeld = []
  for (const trip of trips || []) {
    const b = beoordeel(trip, o)
    if (b.afgewezen) afgewezen[b.afgewezen] = (afgewezen[b.afgewezen] || 0) + 1
    else beoordeeld.push({ trip, ...b })
  }
  beoordeeld.sort((p, q) => q.score - p.score)
  const gekozen = []
  for (const b of beoordeeld) {
    if (gekozen.every((g) => gelijkenis(g.trip, b.trip) < o.maxGelijkenis)) gekozen.push(b)
    if (gekozen.length >= o.aantal) break
  }
  const lijst = Object.entries(afgewezen).sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k} (${v}×)`).join(', ')
  return {
    voorstellen: gekozen.map(({ trip, score, delen, redenen }, i) => ({ nr: i + 1, trip, score, delen, redenen })),
    afgewezen,
    onderzocht: (trips || []).length,
    opmerking: gekozen.length ? null : beoordeeld.length ? 'Geen voorstel gevonden.' : (trips || []).length ? `Geen tocht past: ${lijst}.` : 'Geen tochten om te beoordelen.',
  }
}

/** Staafjes per dag (km), zodat je de balans in één oogopslag ziet: [{ dag, km, hoogte (0–1), onverhardPct }]. */
export function dagStaafjes(trip, { schaalKm = STANDAARD.kmPerDag * 1.5 } = {}) {
  const et = trip?.etappes || []
  const schaal = Math.max(schaalKm, ...et.map((e) => e.km || 0))
  return et.map((e, i) => ({ dag: e.dag ?? i + 1, km: e.km, hoogte: Math.max(0.08, (e.km || 0) / schaal), onverhardPct: Number.isFinite(e.onverhardPct) ? e.onverhardPct : null }))
}

/**
 * Voorstellen (of 2–3 opgeslagen tochten) naast elkaar: rijen { naam, waarden, beste } met `beste` = indexen
 * van de beste waarde in de rij (alleen bij getallen en een duidelijke richting). De aanroeper maakt er HTML van.
 */
export function naastElkaar(voorstellen) {
  const lijst = voorstellen.map((v) => (v.trip ? v : { trip: v, score: null }))
  const rij = (naam, f, beter = null) => {
    const waarden = lijst.map(f)
    const getallen = waarden.every((w) => typeof w === 'number' && Number.isFinite(w))
    const doel = beter && getallen ? (beter === 'hoog' ? Math.max(...waarden) : Math.min(...waarden)) : null
    return { naam, waarden, beste: doel == null ? [] : waarden.flatMap((w, i) => (w === doel ? [i] : [])) }
  }
  const et = (v) => v.trip.etappes || []
  const km = (v) => et(v).map((e) => e.km)
  const nachtenVan = (v) => slaapnachten(v.trip)
  const onv = (v) => { const m = et(v).filter((e) => Number.isFinite(e.onverhardPct)); return m.length ? Math.round(som(m.map((e) => e.km * e.onverhardPct)) / som(m.map((e) => e.km))) : 'onbekend' }
  const rijen = []
  if (lijst.some((v) => v.score != null)) rijen.push(rij('Score', (v) => v.score ?? 'onbekend', 'hoog'))
  rijen.push(
    rij('Dagen', (v) => et(v).length),
    rij('Afstand (km)', (v) => Number(som(km(v)).toFixed(1))),
    rij('Langste dag (km)', (v) => Number(Math.max(...km(v)).toFixed(1)), 'laag'),
    rij('Kortste dag (km)', (v) => Number(Math.min(...km(v)).toFixed(1))),
    rij('Onverhard (%)', onv, 'hoog'),
    rij('Stijgen (m)', (v) => Math.round(som(et(v).map((e) => e.stijgen || 0)))),
    rij('Nachten open volgens de bron', (v) => nachtenVan(v).filter((n) => n.status === 'open').length, 'hoog'),
    rij('Groene Boekje of trekkersveld', (v) => nachtenVan(v).filter((n) => isNatuur(n.slaapplek)).length, 'hoog'),
    rij('Start: station (km)', (v) => et(v)[0]?.van?.stationKm ?? 'onbekend', 'laag'),
    rij('Eind: station (km)', (v) => et(v).at(-1)?.naar?.stationKm ?? 'onbekend', 'laag'),
    rij('Waarschuwingen', (v) => som(et(v).map((e) => e.waarschuwingen?.length || 0)), 'laag'),
    rij('Slaapplekken', (v) => nachtenVan(v).map((n) => n.slaapplek.naam)),
  )
  return rijen
}
