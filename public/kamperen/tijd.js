// Kampeerplanner: tijd per etappe uit het eigen tempo, en vermoeidheid per dag. Framework-vrij, geen DOM.
//
// Tijd = km × tempo (min/km) + stijgen / 100 × klim (min per 100 m omhoog) + pauze (min per volle 2 uur).
// Standaard: 12 min/km (5 km/u, wandelen met bepakking), 8 min per 100 m klimmen (een veelgebruikte
// vuistregel voor wandelen; in Nederland zelden meer dan een paar minuten per dag), 10 min pauze per 2 uur.
// Alles instelbaar; de uitleg (uitlegTijd) laat zien hoe het getal tot stand komt.

import { vaarMinuten } from './veer.js'

export const STANDAARD_TEMPO = { minPerKm: 12, klimPer100m: 8, pauzePer2u: 10 }

/** Tempo op dag k (1, 2, ...) als de vermoeidheid in het tempo zit: elke dag 'factor' langzamer. */
export function tempoOpDag(minPerKm, dag, factor = 0) {
  return minPerKm * (1 + factor) ** Math.max(0, dag - 1)
}

/**
 * Doelafstanden per dag als de vermoeidheid in de afstand zit: dag k = dag 1 × (1 - factor)^(k-1), zo
 * geschaald dat de som 'totaalKm' is. Zonder totaal (modus km per dag): dag 1 = kmDag1.
 */
export function doelPerDag({ dagen, totaalKm = null, kmDag1 = null, factor = 0.05 }) {
  const w = Array.from({ length: dagen }, (_, k) => (1 - factor) ** k)
  const som = w.reduce((a, b) => a + b, 0)
  const eerste = totaalKm != null ? totaalKm / som : kmDag1
  return w.map((x) => eerste * x)
}

/** Minuten voor een etappe. 'veerKm' (over water, in km) loop je niet: die tijd is varen (veer.js). */
export function etappeTijd({ km, stijgen = 0, veerKm = 0, vaarMin = null }, { minPerKm = STANDAARD_TEMPO.minPerKm, klimPer100m = STANDAARD_TEMPO.klimPer100m, pauzePer2u = STANDAARD_TEMPO.pauzePer2u } = {}) {
  const lopen = Math.max(0, km - veerKm) * minPerKm + (Math.max(0, stijgen) / 100) * klimPer100m
  const pauzes = Math.floor(lopen / 120) * pauzePer2u
  const varen = vaarMin ?? vaarMinuten(veerKm) // vaarMin: per overtocht opgeteld (veer.js vaarMinutenRoute)
  return { minuten: Math.round(lopen + pauzes + varen), lopen: Math.round(lopen), pauzes, varen }
}

/** "5 u 25 min" */
export function duur(min) {
  if (min == null || !isFinite(min)) return '–'
  min = Math.round(min) // eerst afronden, anders '1 u 60 min'
  const u = Math.floor(min / 60)
  const m = Math.round(min - u * 60)
  return u ? `${u} u ${String(m).padStart(2, '0')} min` : `${m} min`
}

/** Uitleg in gewone taal: "14,2 km × 12 min/km + 85 m klimmen × 8 min/100 m + 10 min pauze = 3 u 07 min". */
export function uitlegTijd({ km, stijgen = 0, veerKm = 0, vaarMin = null }, tempo = STANDAARD_TEMPO) {
  const t = etappeTijd({ km, stijgen, veerKm, vaarMin }, tempo)
  const nl = (x, d = 1) => x.toLocaleString('nl-NL', { maximumFractionDigits: d })
  const delen = [`${nl(Math.max(0, km - veerKm))} km × ${nl(tempo.minPerKm)} min/km`]
  if (stijgen > 0) delen.push(`${Math.round(stijgen)} m klimmen × ${nl(tempo.klimPer100m)} min/100 m`)
  if (t.pauzes) delen.push(`${t.pauzes} min pauze`)
  if (t.varen) delen.push(`${duur(t.varen)} varen en wachten (schatting)`)
  return `${delen.join(' + ')} = ${duur(t.minuten)}`
}
