// Kampeerplanner: van een tocht (model.js) naar voorstellen en etappes (B2 modus 1, B3). Framework-vrij,
// geen DOM: het routeren komt van buiten ('routeer'), zodat dit in Node te testen is met een nep-router en
// later zo naar src/core/ kan.
//
// routeer(punten: [lat, lon][], opties) → Promise<Route>
//   Route { coords: [lat, lon][], km, zacht (0–1), score, stijgen, dalen, stukken: [{ van, tot (m), zacht: bool }],
//           veerM?, water?: [{ soort, coords }], ... }
// opties: { soort: 'basis' | 'etappe', variant: 'kort' | 'standaard' | 'groen', signal, meld }

import * as Geo from './geo.js'
import { kiesSlaapplekken, inCorridor, meldingTekst, STANDAARD } from './etappes.js'
import { datumVanDag } from './model.js'
import { etappeTijd, tempoOpDag } from './tijd.js'

const LANGER_ZOEKEN_KM = 10 // corridor voor een eerlijk alternatief als een etappe niet past
const VOORKEUR = { 'Groene Boekje': 0, Trekkersveld: 0, 'Camping (OSM)': 3 } // gewone campings: minder zeker voor wandelaars met een tentje

/** Aandeel onverhard op een stuk van de basisroute (km), uit de stukken van de analyse. */
export function zachtTussenMaker(stukken) {
  if (!stukken || !stukken.length) return null
  // opgeteld aandeel zacht per meter, voor snelle vragen
  const grenzen = stukken.map((s) => [s.van, s.tot, s.zacht ? 1 : 0])
  return (vanKm, totKm) => {
    const a = vanKm * 1000
    const b = totKm * 1000
    if (b <= a) return 1
    let z = 0
    for (const [v, t, w] of grenzen) {
      if (t <= a || v >= b) continue
      z += w * (Math.min(t, b) - Math.max(v, a))
    }
    return z / (b - a)
  }
}

/** Datums van de nachten (1..n). */
export function nachtDatums(trip, n) {
  return Array.from({ length: n }, (_, k) => datumVanDag(trip.startdatum, k + 1)).filter(Boolean)
}

/**
 * Voorstellen voor een tocht van A naar B in meerdere dagen.
 * @param {object} trip genormaliseerde tocht (model.js)
 * @param {object} ctx { plekken (al gefilterd), routeer, openOp(plek, datum), meld, signal, aantal = 3 }
 * @returns {Promise<{ basis, kandidaten, voorstellen: Array, meldingen: string[] }>}
 */
export async function planVoorstellen(trip, ctx) {
  const meld = ctx.meld || (() => {})
  if (!trip.start || !trip.eind) throw new Error('Kies een start en een eind.')
  meld('Basisroute rekenen')
  const basis = await ctx.routeer([trip.start.coords, trip.eind.coords], { soort: 'basis', signal: ctx.signal, meld })
  const lijn = basis.coords
  const cum = Geo.opgeteld(lijn)
  const lengteKm = cum[cum.length - 1] / 1000
  meld('Slaapplekken langs de route zoeken')
  const kandidaten = inCorridor(ctx.plekken, lijn, Geo.opLijn, cum, trip.corridorKm)
  const zachtTussen = zachtTussenMaker(basis.stukken)
  const metDatum = !!trip.startdatum
  const status = (k, nacht) => (metDatum && ctx.openOp ? ctx.openOp(k.plek, datumVanDag(trip.startdatum, nacht)) : 'onbekend')
  const basisOpties = {
    lengteKm,
    kandidaten,
    nachten: trip.kmPerDag ? null : trip.nachten,
    kmPerDag: trip.kmPerDag,
    vermoeidheid: trip.vermoeidheid,
    eindIsSlaapplek: false,
    status,
    onbekendToestaan: trip.filters.onbekendToestaan,
    strafOnbekend: metDatum ? STANDAARD.strafOnbekend : 0,
    zachtTussen,
  }
  const voorstellen = []
  const gebruikt = new Map() // plek-id -> keer gebruikt in eerdere voorstellen
  const aantal = ctx.aantal ?? 3
  for (let p = 0; p < aantal + 2 && voorstellen.length < aantal; p++) {
    const r = kiesSlaapplekken({
      ...basisOpties,
      voorkeur: (k) => (VOORKEUR[k.plek.categorie] ?? 0) + 12 * (gebruikt.get(k.plek.id) || 0),
    })
    if (!r.ok) {
      if (!voorstellen.length) return { basis, lengteKm, kandidaten, voorstellen: [], meldingen: [meldingGeen(trip, kandidaten)] }
      break
    }
    const ids = r.stops.map((i) => kandidaten[i].plek.id)
    for (const id of ids) gebruikt.set(id, (gebruikt.get(id) || 0) + 1)
    if (voorstellen.some((v) => v.ids.join() === ids.join())) continue
    voorstellen.push(maakVoorstel(trip, r, kandidaten, ids, { lijn, cum, zachtTussen, ctx }))
  }
  return { basis, lengteKm, kandidaten, voorstellen, meldingen: [] }
}

function meldingGeen(trip, kandidaten) {
  if (!kandidaten.length) return `Geen slaapplek binnen ${trip.corridorKm} km van de route met deze filters. Vergroot de zoekstrook of zet een filter uit.`
  return trip.filters.onbekendToestaan
    ? 'Geen combinatie van slaapplekken die op je data open is. Kies andere data of een ander aantal nachten.'
    : 'Geen combinatie van slaapplekken die zeker open is op je data. Zet "onbekend toestaan" aan of kies andere data.'
}

function maakVoorstel(trip, r, kandidaten, ids, { lijn, cum, zachtTussen, ctx }) {
  const etappes = r.etappes.map((e, i) => {
    const naar = e.naar >= 0 ? kandidaten[e.naar] : null
    const datum = datumVanDag(trip.startdatum, i + 1)
    return {
      dag: e.dag,
      datum,
      vanKm: e.vanKm,
      totKm: e.totKm,
      kmGeschat: e.km,
      doel: e.doel,
      zachtGeschat: zachtTussen ? zachtTussen(e.vanKm, e.totKm) : null,
      slaapplek: naar ? naar.plek : null,
      dwarsKm: naar ? naar.dwarsKm : 0,
      status: e.status,
    }
  })
  const meldingen = r.meldingen.map((m) => meldingTekst(m, alternatiefVoor(m, r, ctx.plekken, lijn, cum)))
  return { ids, etappes, kosten: r.kosten, meldingen }
}

/** Het beste alternatief buiten de corridor voor een etappe die niet past (zie meldingTekst). */
export function alternatiefVoor(m, r, plekken, lijn, cum) {
  const e = r.etappes[m.dag - 1]
  if (!e || m.soort !== 'te lang') return null
  const wijd = inCorridor(plekken, lijn, Geo.opLijn, cum, LANGER_ZOEKEN_KM)
  let beste = null
  for (const k of wijd) {
    if (k.langsKm <= e.vanKm + STANDAARD.minStapKm || k.langsKm >= e.totKm) continue
    const km = k.langsKm - e.vanKm + STANDAARD.omwegFactor * k.dwarsKm
    const afw = Math.abs(km - m.doel)
    if (!beste || afw < beste.afw) beste = { naam: k.plek.naam, km, afw, plek: k.plek }
  }
  return beste && beste.km < m.km ? beste : null
}

/**
 * Een voorstel uitrekenen: elke etappe opnieuw routeren VIA de gekozen slaapplekken (B3), met tijd uit het
 * eigen tempo. 'vanaf' en 'tot' (dagnummers) beperken het rekenen, bv. na het wisselen van een slaapplek
 * alleen de etappe ervoor en erna. Geeft een nieuwe lijst etappes (de oude blijven onveranderd).
 */
export async function rekenEtappes(trip, etappes, ctx, { vanaf = 1, tot = Infinity } = {}) {
  const meld = ctx.meld || (() => {})
  const uit = []
  for (const [i, e] of etappes.entries()) {
    const dag = i + 1
    const van = i === 0 ? trip.start : { naam: etappes[i - 1].slaapplek.naam, coords: etappes[i - 1].slaapplek.coords }
    const naar = e.slaapplek ? { naam: e.slaapplek.naam, coords: e.slaapplek.coords } : trip.eind
    const nieuw = { ...e, dag, datum: datumVanDag(trip.startdatum, dag), van, naar }
    if (e.rust) {
      Object.assign(nieuw, { route: null, km: 0, tijd: { minuten: 0 } })
    } else if (dag >= vanaf && dag <= tot) {
      meld(`Dag ${dag}: route rekenen`)
      const route = await ctx.routeer([van.coords, naar.coords], { soort: 'etappe', variant: e.variant || 'standaard', signal: ctx.signal, meld })
      Object.assign(nieuw, { route, km: route.km, varianten: { ...(e.varianten || {}), [e.variant || 'standaard']: route } })
    }
    if (nieuw.route) {
      const minPerKm = tempoOpDag(trip.tempo.minPerKm, dag, 0)
      nieuw.tijd = etappeTijd({ km: nieuw.route.km, stijgen: nieuw.route.stijgen || 0 }, { ...trip.tempo, minPerKm })
    }
    uit.push(nieuw)
  }
  return uit
}

/** Totalen van een tocht. */
export function totalen(etappes) {
  let km = 0
  let stijgen = 0
  let dalen = 0
  let min = 0
  let zachtM = 0
  for (const e of etappes) {
    if (!e.route) continue
    km += e.route.km
    stijgen += e.route.stijgen || 0
    dalen += e.route.dalen || 0
    min += e.tijd ? e.tijd.minuten : 0
    zachtM += (e.route.zacht || 0) * e.route.km
  }
  return { km, stijgen, dalen, minuten: min, zacht: km ? zachtM / km : 0, dagen: etappes.length, nachten: etappes.filter((e) => e.slaapplek).length }
}
