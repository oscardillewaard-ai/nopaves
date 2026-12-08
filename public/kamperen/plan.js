// Herkomst: huttenkaart/public/js/app.js (bewerkOpties, wijzigPlan)@f8ab18c3192cf64dfa6933a6260797fadf3f110c
// (MIT, zelfde eigenaar). Aangepast: los van de app-toestand (Huttenkaart had dit in app.js, aan de kaart en de
// opslag vast); werkt op een Trip en geeft een nieuwe Trip terug, zodat "Ongedaan maken" de vorige Trip is;
// grenzen voor lopen in Nederland (omweg ≤ 10 km, vervangen ≤ 10 km hemelsbreed, in plaats van 40 en 15 km in de
// Alpen); afstand met de haversine in plaats van een platte benadering; datums schuiven mee.
//
// Plan aanpassen met een slaapplek van de kaart: "Vervang nacht N" (dichtstbijzijnde nachten) of "Extra nacht"
// (op de plek met de kleinste omweg). Puur: geen DOM. De etappes die veranderen krijgen `herberekenen: true` en
// verliezen hun cijfers (km, onverhardPct, stijgen, dalen, tijdMin, waarschuwingen, lijn, hoogte): die rekent
// de router opnieuw.

import { plusDagen } from './opmaak.js'

/** Hemelsbrede afstand in km tussen twee punten [lat, lon]. */
export function km(a, b) {
  const r = Math.PI / 180
  const dLat = (b[0] - a[0]) * r
  const dLon = (b[1] - a[1]) * r
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(x)))
}

/** De punten van de tocht op volgorde: start, de slaapplek van elke nacht, eind. [{ naam, coords, id?, nacht? }] */
export function reeks(trip) {
  const et = trip?.etappes || []
  if (!et.length) return []
  const uit = [{ naam: et[0].van?.naam || 'start', coords: et[0].van?.coords }]
  let n = 0
  for (const e of et) if (e.slaapplek) uit.push({ naam: e.slaapplek.naam, coords: e.slaapplek.coords, id: e.slaapplek.id, nacht: ++n })
  uit.push({ naam: et.at(-1).naar?.naam || 'eind', coords: et.at(-1).naar?.coords })
  return uit
}

/**
 * Wat kan er met deze slaapplek? { alInTocht: [nachten], invoeg: { na, nacht, omwegKm, tussen } | null,
 * vervang: [{ nacht, naam, km }] } of null als er niets zinnigs kan.
 *  - invoeg.na: positie in reeks() waarna de nieuwe nacht komt (0 = na de start); invoeg.nacht: het nieuwe nummer
 *  - vervang: de nachten binnen maxVervangKm, dichtstbij eerst
 */
export function bewerkOpties(trip, slaapplek, { maxOmwegKm = 10, maxVervangKm = 10, aantalVervang = 2 } = {}) {
  const r = reeks(trip)
  const s = slaapplek?.coords
  if (r.length < 2 || !Array.isArray(s)) return null
  const alInTocht = r.filter((p) => p.nacht && p.id === slaapplek.id).map((p) => p.nacht)
  if (alInTocht.length) return { alInTocht, invoeg: null, vervang: [] }
  let invoeg = null
  for (let k = 0; k + 1 < r.length; k++) {
    const a = r[k].coords
    const b = r[k + 1].coords
    if (!Array.isArray(a) || !Array.isArray(b)) continue
    const omweg = km(a, s) + km(s, b) - km(a, b)
    if (!invoeg || omweg < invoeg.omwegKm) invoeg = { na: k, nacht: k + 1, omwegKm: omweg, tussen: `${r[k].naam} en ${r[k + 1].naam}` }
  }
  if (invoeg && invoeg.omwegKm > maxOmwegKm) invoeg = null
  const vervang = r.filter((p) => p.nacht && Array.isArray(p.coords))
    .map((p) => ({ nacht: p.nacht, naam: p.naam, km: km(p.coords, s) }))
    .filter((x) => x.km <= maxVervangKm)
    .sort((x, y) => x.km - y.km)
    .slice(0, aantalVervang)
  return invoeg || vervang.length ? { alInTocht, invoeg, vervang } : null
}

const LEEG = { km: null, onverhardPct: null, stijgen: null, dalen: null, tijdMin: null, waarschuwingen: [] }
const opnieuw = (e, extra = {}) => {
  const { lijn: _l, hoogte: _h, ...rest } = e
  return { ...rest, ...LEEG, ...extra, herberekenen: true }
}

/** Dagnummers en datums opnieuw vanaf de startdatum (of laat datum staan als er geen startdatum is). */
export function herdateer(trip) {
  return { ...trip, etappes: trip.etappes.map((e, i) => ({ ...e, dag: i + 1, ...(trip.startdatum ? { datum: plusDagen(trip.startdatum, i) } : {}) })) }
}

const punt = (s) => ({ naam: s.naam, coords: s.coords })
const etappeVanNacht = (trip, nacht) => {
  let n = 0
  return trip.etappes.findIndex((e) => e.slaapplek && ++n === nacht)
}

/** Nieuwe Trip waarin nacht `nacht` (1, 2, …) op `slaapplek` valt; de etappe ernaartoe en erna worden opnieuw berekend. */
export function vervangNacht(trip, nacht, slaapplek) {
  const j = etappeVanNacht(trip, nacht)
  if (j < 0) throw new RangeError(`nacht ${nacht} bestaat niet`)
  const etappes = trip.etappes.map((e, i) => {
    if (i === j) return opnieuw(e, { naar: punt(slaapplek), slaapplek: { ...slaapplek, boekstatus: slaapplek.boekstatus || 'nog boeken' } })
    if (i === j + 1) return opnieuw(e, { van: punt(slaapplek) })
    return e
  })
  return { ...trip, etappes }
}

/**
 * Nieuwe Trip met een extra nacht op `slaapplek`, na positie `na` uit reeks() (zie bewerkOpties().invoeg.na).
 * De etappe op die plek wordt in tweeën gesplitst; alle latere dagen schuiven een dag op.
 */
export function extraNacht(trip, na, slaapplek) {
  const et = trip.etappes
  if (!(na >= 0 && na < et.length)) throw new RangeError(`positie ${na} bestaat niet`)
  const oud = et[na]
  const heen = opnieuw(oud, { naar: punt(slaapplek), slaapplek: { ...slaapplek, boekstatus: slaapplek.boekstatus || 'nog boeken' } })
  const verder = opnieuw(oud, { van: punt(slaapplek) })
  return herdateer({ ...trip, etappes: [...et.slice(0, na), heen, verder, ...et.slice(na + 1)] })
}
