// Kampeerplanner, modus 2 en 3 (B2): een meerdaagse lus vanaf de auto en een vaste camping met dagrondjes,
// plus een parkeersuggestie bij de start. Framework-vrij, geen DOM, zonder router: het routeren gebeurt in
// planner.js (rekenEtappes), zodat dit in Node te testen is.
//
// Lus: de nachten liggen op een ring rond de auto. Ring = cirkel door de start met omtrek ≈ de hele tocht
// (gedeeld door de omwegfactor: paden zijn langer dan hemelsbreed). Per richting van de ring (12) en per
// draairichting (met of tegen de klok) zoeken we bij elk ideaal nachtpunt de beste slaapplek; elke dag krijgt
// een tussenpunt op de ring, zodat de terugweg niet over de heenweg loopt. De beste drie verschillende
// ringen worden voorstellen. Of er toch dubbel gelopen wordt, meten we pas na het routeren (overlapAandeel).

import * as Geo from './geo.js'
import { STANDAARD } from './etappes.js'
import { datumVanDag } from './model.js'

export const LUS = {
  factor: 1.3, // pad / hemelsbreed langs de ring (aanname, gelijk aan STANDAARD.omwegFactor)
  richtingen: 12,
  zoekStraal: 0.3, // zoek een slaapplek binnen 30% van de dagafstand van het ideale punt (minstens 2,5 km)
  minZoekKm: 2.5,
}
const VOORKEUR = { 'Groene Boekje': 0, Trekkersveld: 0, 'Camping (OSM)': 3 }

/** Doelafstanden per dag: dag 1 = dagKm, daarna elke dag 'vermoeidheid' korter. */
export function dagDoelen(dagen, dagKm, vermoeidheid = 0) {
  return Array.from({ length: dagen }, (_, k) => dagKm * (1 - vermoeidheid) ** k)
}

/** De ring voor één richting: middelpunt, straal (m) en een functie s (km langs de tocht) → [lat, lon]. */
export function ring(start, totaalKm, richting, draai = 1, factor = LUS.factor) {
  const r = (totaalKm * 1000) / (2 * Math.PI * factor)
  const midden = Geo.verplaats(start, richting, r)
  const terug = Geo.peiling(midden, start) // van het middelpunt naar de start
  const op = (sKm) => Geo.verplaats(midden, terug + (draai * 360 * sKm) / totaalKm, r)
  return { midden, r, op }
}

/**
 * Voorstellen voor een lus vanaf de auto.
 * @param {object} trip genormaliseerde tocht (modus 'lus'; start = de auto)
 * @param {object} ctx { plekken (al gefilterd), openOp(plek, datum), aantal = 3 }
 * @returns {{ basis: null, lengteKm, kandidaten, voorstellen, meldingen }}
 */
export function lusVoorstellen(trip, ctx) {
  if (!trip.start) throw new Error('Kies waar je auto staat.')
  const n = trip.nachten || 1
  const doelen = dagDoelen(n + 1, trip.dagKm, trip.vermoeidheid)
  const totaal = doelen.reduce((a, b) => a + b, 0)
  const cum = doelen.reduce((a, d) => [...a, a[a.length - 1] + d], [0])
  const metDatum = !!trip.startdatum
  const status = (p, nacht) => (metDatum && ctx.openOp ? ctx.openOp(p, datumVanDag(trip.startdatum, nacht)) : 'onbekend')
  const toegestaan = (s) => s !== 'dicht' && (s !== 'onbekend' || trip.filters.onbekendToestaan || !metDatum)
  const straf = (s) => (s === 'onbekend' && metDatum ? STANDAARD.strafOnbekend : 0)
  // alleen plekken binnen bereik van een ring (sneller en een eerlijke telling)
  const rMax = (totaal * 1000) / (2 * Math.PI * LUS.factor)
  const kandidaten = ctx.plekken.filter((p) => p.coords && Geo.afstand(trip.start.coords, p.coords) <= 2 * rMax + Math.max(LUS.minZoekKm, LUS.zoekStraal * trip.dagKm) * 1000)
  const opties = []
  for (let k = 0; k < LUS.richtingen; k++) {
    const richting = (360 * k) / LUS.richtingen
    for (const draai of [1, -1]) {
      const rg = ring(trip.start.coords, totaal, richting, draai)
      const gekozen = []
      let kosten = 0
      let mislukt = null
      for (let nacht = 1; nacht <= n; nacht++) {
        const ideaal = rg.op(cum[nacht])
        const zoekM = Math.max(LUS.minZoekKm, LUS.zoekStraal * doelen[nacht - 1]) * 1000
        let beste = null
        for (const p of kandidaten) {
          if (gekozen.some((g) => g.plek.id === p.id)) continue
          const m = Geo.afstand(ideaal, p.coords)
          if (m > zoekM) continue
          const s = status(p, nacht)
          if (!toegestaan(s)) continue
          const c = (2 * m) / 1000 + (VOORKEUR[p.categorie] ?? 0) + straf(s)
          if (!beste || c < beste.c) beste = { plek: p, c, status: s, afKm: m / 1000 }
        }
        if (!beste) { mislukt = nacht; break }
        gekozen.push(beste)
        kosten += beste.c
      }
      if (mislukt) continue
      // tussenpunten op de ring, en een schatting per dag via dat tussenpunt
      const punten = [trip.start.coords, ...gekozen.map((g) => g.plek.coords), trip.start.coords]
      const etappes = doelen.map((doel, d) => {
        const via = rg.op(cum[d] + doel / 2)
        const km = (LUS.factor * (Geo.afstand(punten[d], via) + Geo.afstand(via, punten[d + 1]))) / 1000
        const g = gekozen[d]
        return {
          dag: d + 1,
          datum: datumVanDag(trip.startdatum, d + 1),
          kmGeschat: km,
          doel,
          zachtGeschat: null,
          slaapplek: g ? g.plek : null,
          dwarsKm: g ? g.afKm : 0,
          status: g ? g.status : null,
          via: [rond(via)],
        }
      })
      kosten += etappes.reduce((s, e) => s + Math.abs(e.kmGeschat - e.doel), 0)
      const schets = etappes.flatMap((e, d) => [punten[d], e.via[0]]).concat([trip.start.coords])
      opties.push({ ids: gekozen.map((g) => g.plek.id), etappes, kosten, meldingen: [], schets, richting, draai })
    }
  }
  opties.sort((a, b) => a.kosten - b.kosten)
  const voorstellen = []
  for (const o of opties) {
    if (voorstellen.length >= (ctx.aantal ?? 3)) break
    const sleutel = [...o.ids].sort().join()
    if (voorstellen.some((v) => [...v.ids].sort().join() === sleutel)) continue
    o.meldingen = lusMeldingen(o)
    voorstellen.push(o)
  }
  const meldingen = voorstellen.length ? [] : [kandidaten.length
    ? `Geen ring van ${Math.round(totaal)} km met ${n === 1 ? 'een slaapplek' : `${n} slaapplekken`} die door je filters komen. Kies minder nachten, een andere afstand per dag of zet een filter uit.`
    : `Geen slaapplek binnen ${Math.round((2 * rMax) / 1000)} km van je auto met deze filters.`]
  return { basis: null, lengteKm: totaal, kandidaten, voorstellen, meldingen }
}

const rond = ([la, lo]) => [Math.round(la * 1e5) / 1e5, Math.round(lo * 1e5) / 1e5]

function lusMeldingen(o) {
  const uit = []
  for (const e of o.etappes) {
    if (Math.abs(e.kmGeschat - e.doel) > STANDAARD.teLang * e.doel) {
      uit.push(`Dag ${e.dag} wordt ongeveer ${Math.round(e.kmGeschat)} km in plaats van ${Math.round(e.doel)}: er ligt geen slaapplek dichter bij het ideale punt.`)
    }
  }
  return uit
}

/**
 * Een vaste camping met elke dag een rondje: n nachten → n dagen met een rondje van dagKm vanaf de camping
 * (ook op de aankomstdag; op de vertrekdag niet). De rondjes rekent rekenEtappes (rondje: true).
 */
export function vastEtappes(trip, plek) {
  const n = trip.nachten || 1
  return Array.from({ length: n }, (_, k) => ({
    dag: k + 1,
    datum: datumVanDag(trip.startdatum, k + 1),
    kmGeschat: trip.dagKm,
    doel: trip.dagKm,
    slaapplek: plek,
    rondje: true,
  }))
}

/**
 * Parkeerplaatsen bij een punt uit de POI-laag 'parkeren' (A3): dichtstbij eerst, gratis iets voor.
 * @param {{velden: string[], items: Array}} laag
 * @returns {Array<{ naam, coords, m, fee, osm }>}
 */
export function parkeerSuggesties(laag, punt, { maxKm = 2, aantal = 3 } = {}) {
  if (!laag || !punt) return []
  const v = laag.velden
  const iNaam = v.indexOf('naam')
  const iFee = v.indexOf('fee')
  const iToegang = v.indexOf('access')
  const uit = []
  for (const it of laag.items) {
    const coords = [it[0], it[1]]
    const m = Geo.afstand(punt, coords)
    if (m > maxKm * 1000) continue
    const toegang = iToegang >= 0 ? it[iToegang] : null
    if (toegang && ['private', 'no', 'customers', 'permit'].includes(toegang)) continue
    const fee = iFee >= 0 ? it[iFee] || null : null
    uit.push({ naam: (iNaam >= 0 && it[iNaam]) || null, coords, m, fee, osm: it[2], score: m + (fee === 'yes' ? 500 : 0) })
  }
  return uit.sort((a, b) => a.score - b.score).slice(0, aantal)
}
