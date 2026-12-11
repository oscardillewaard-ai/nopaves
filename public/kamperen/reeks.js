// Kampeerplanner, Ronde 2 (R1c): slaapplekken kiezen op de kaart in plaats van langs één basisroute.
// Framework-vrij, geen DOM, geen netwerk.
//
// Waarom: de eerste planner (etappes.js) legde alle plekken op de basisroute van A naar B en schatte een dag
// als "km langs de route + 1,3 × de afstand van de route naar de plek". Dat ging mis op drie manieren
// (docs/KAMPEERPLANNER.md, Ronde 2, R1a): plekken naast de route trokken dagen scheef, de basisroute (vaak de
// kortste weg door bebouwing) bepaalde welke plekken meetelden, en de echte dag werd veel langer of korter dan
// de schatting zonder dat de keuze opnieuw werd gemaakt.
//
// Nu: elke slaapplek is een knoop; een dag is een stap van knoop naar knoop met een lengte die we kennen of
// schatten (km(i, j)). Echte lengtes (na routeren) vervangen de schatting, en de planner kiest opnieuw tot de
// keuze niet meer verandert (planner.js planVoorstellen). Dynamisch programmeren over de plekken, gesorteerd op
// hoe ver ze richting het eind liggen: O(dagen × plekken²).

import * as Geo from './geo.js'

export const REEKS = {
  factor: 1.3, // schatting van een dag zonder route: 1,3 × hemelsbreed (aanname; wordt per dag gekalibreerd)
  strafOnbekend: 6, // gelijk aan ~25% afwijking van de doelafstand (zoals etappes.js)
  minStapKm: 2, // twee nachten liggen minstens zo ver uit elkaar (hemelsbreed)
  terugKm: 1.5, // een plek mag zo veel achter de vorige liggen (gemeten langs de lijn van start naar eind)
  teLang: 0.3, // meer dan 30% boven of onder het doel: eerlijk melden
  breedte: 1.15, // ellips: start → plek → eind mag zo veel langer zijn dan de hele tocht hemelsbreed nodig heeft
}

/** Doelafstand per dag: elke dag 'factor' korter (vermoeidheid), samen 'totaal'. */
export function doelen(n, totaal, factor = 0) {
  const w = Array.from({ length: n }, (_, k) => (1 - factor) ** k)
  const som = w.reduce((a, b) => a + b, 0)
  return w.map((x) => (totaal * x) / som)
}

/**
 * Welke plekken komen in aanmerking: binnen de ellips met start en eind als brandpunten, zo groot dat de hele
 * tocht erin past. Geeft [{ plek, t (km richting eind), dwarsKm, somKm }].
 * @param {object} o { start, eind ([lat, lon]), totaalKm (hoe ver je ongeveer loopt), corridorKm, factor }
 */
export function kandidatenIn(plekken, o) {
  const f = o.factor || REEKS.factor
  const D = Geo.afstand(o.start, o.eind) / 1000
  const somMax = Math.max(D + 2 * (o.corridorKm || 3), ((o.totaalKm || D * f) / f) * REEKS.breedte)
  const lijn = [o.start, o.eind]
  const cum = Geo.opgeteld(lijn)
  const uit = []
  for (const plek of plekken) {
    const a = Geo.afstand(o.start, plek.coords) / 1000
    const b = Geo.afstand(plek.coords, o.eind) / 1000
    if (a + b > somMax) continue
    if (a < 1 || b < 1) continue // niet op de start of het eind zelf
    const p = Geo.opLijn(lijn, plek.coords, cum)
    // t: hoe ver richting het eind; voor een punt voorbij het eind of achter de start: projectie zonder klem
    const t = D > 0.5 ? (a * a - b * b + D * D) / (2 * D) : 0
    uit.push({ plek, t, dwarsKm: p.dwars / 1000, somKm: a + b })
  }
  return uit
}

/**
 * Kies de reeks slaapplekken.
 * @param {object} o
 * @param {[number, number]} o.start
 * @param {[number, number]} o.eind
 * @param {Array<{plek, t}>} o.kandidaten zie kandidatenIn
 * @param {number} [o.nachten] vast aantal nachten
 * @param {number} [o.kmPerDag] doel voor dag 1 (het aantal nachten volgt)
 * @param {number} [o.totaalKm] hoe ver de hele tocht ongeveer is (bij een vast aantal nachten)
 * @param {number} [o.vermoeidheid=0.05]
 * @param {(a, b) => number} [o.km] lengte van een dag tussen knoop a en b (0 = start, laatste = eind); standaard factor × hemelsbreed
 * @param {number} [o.rek=1] een te korte dag kan met een groene omweg tot rek × zijn lengte worden aangevuld
 * @param {(a, b) => number} [o.extra] extra kosten van een dag (bv. verhard of fouten in de echte route)
 * @param {(kandidaat, nacht) => 'open'|'dicht'|'onbekend'} [o.status]
 * @param {boolean} [o.onbekendToestaan=true]
 * @param {(kandidaat) => number} [o.voorkeur] extra strafpunten per plek
 * @returns {{ ok, stops: number[] (indexen in o.kandidaten), etappes: [{ dag, van, naar, km, doel, status }],
 *   kosten, doelen, meldingen, knopen }}
 */
export function kiesReeks(o) {
  const s = { ...REEKS, ...o }
  const fac = s.vermoeidheid ?? 0.05
  const status = s.status || (() => 'onbekend')
  const onbekendToestaan = s.onbekendToestaan ?? true
  const voorkeur = s.voorkeur || (() => 0)
  const extra = s.extra || (() => 0)
  const kand = s.kandidaten.map((k, i) => ({ k, i })).sort((a, b) => a.k.t - b.k.t)
  const knopen = [{ coords: s.start, t: -Infinity, start: true }, ...kand.map((x) => ({ ...x.k, coords: x.k.plek.coords })), { coords: s.eind, t: Infinity, eind: true }]
  const orig = [-1, ...kand.map((x) => x.i), -1]
  const E = knopen.length - 1
  const hemels = (a, b) => Geo.afstand(knopen[a].coords, knopen[b].coords) / 1000
  const kmVan = s.km ? (a, b) => s.km(a, b, knopen) : (a, b) => s.factor * hemels(a, b)

  const dagKosten = (a, b, doel, nacht) => {
    const km = kmVan(a, b)
    if (!(km > 0) || !Number.isFinite(km)) return Infinity
    // aanvullen: een korte dag wordt met een groene omweg langer, maar een echte dag op de goede lengte is beter
    const rek = s.rek || 1
    const gelopen = km < doel && rek > 1 ? Math.min(doel, km * rek) : km
    let c = 100 * ((gelopen - doel) / doel) ** 2 + (10 * (gelopen - km)) / doel + extra(a, b, knopen)
    if (b !== E) {
      const st = status(knopen[b], nacht)
      if (st === 'dicht') return Infinity
      if (st === 'onbekend') {
        if (!onbekendToestaan) return Infinity
        c += s.strafOnbekend
      }
      c += voorkeur(knopen[b])
    }
    return c
  }
  const magNa = (i, j) => {
    if (i === 0) return true
    if (knopen[j].t < knopen[i].t - s.terugKm) return false
    return hemels(i, j) >= s.minStapKm
  }

  const oplossen = (n, doel) => {
    const tussen = n - 1
    if (tussen === 0) return { kosten: dagKosten(0, E, doel[0], 1), pad: [0, E], doel }
    let vorig = new Float64Array(E + 1).fill(Infinity)
    vorig[0] = 0
    const terug = []
    for (let k = 1; k <= tussen; k++) {
      const nu = new Float64Array(E + 1).fill(Infinity)
      const via = new Int32Array(E + 1).fill(-1)
      for (let j = 1; j < E; j++) {
        for (let i = 0; i < j; i++) {
          if (vorig[i] === Infinity || !magNa(i, j)) continue
          const c = vorig[i] + dagKosten(i, j, doel[k - 1], k)
          if (c < nu[j]) { nu[j] = c; via[j] = i }
        }
      }
      terug.push(via)
      vorig = nu
    }
    let beste = Infinity
    let laatste = -1
    for (let j = 1; j < E; j++) {
      if (vorig[j] === Infinity) continue
      const c = vorig[j] + dagKosten(j, E, doel[n - 1], n)
      if (c < beste) { beste = c; laatste = j }
    }
    if (laatste < 0) return { kosten: Infinity, pad: null, doel }
    const pad = [E, laatste]
    for (let k = tussen - 1; k >= 1; k--) pad.push(terug[k][pad[pad.length - 1]])
    pad.push(0)
    return { kosten: beste, pad: pad.reverse(), doel }
  }

  const D = hemels(0, E)
  let uitkomst
  if (s.nachten != null) {
    const n = Math.max(1, s.nachten + 1)
    const totaal = Math.max(s.totaalKm || 0, s.factor * D)
    uitkomst = oplossen(n, doelen(n, totaal, fac))
  } else {
    const kmDag = s.kmPerDag || 20
    const gok = Math.max(1, Math.round((s.factor * D) / kmDag))
    uitkomst = null
    for (let n = Math.max(1, gok - 2); n <= gok + 3; n++) {
      // dag 1 = kmPerDag, daarna elke dag wat korter
      const d = Array.from({ length: n }, (_, k) => kmDag * (1 - fac) ** k)
      const r = oplossen(n, d)
      if (!r.pad) continue
      if (!uitkomst || r.kosten < uitkomst.kosten) uitkomst = r
    }
    uitkomst ||= { kosten: Infinity, pad: null, doel: [] }
  }
  if (!uitkomst.pad || uitkomst.kosten === Infinity) {
    return { ok: false, stops: [], etappes: [], kosten: Infinity, doelen: uitkomst.doel, meldingen: [{ soort: 'geen' }], knopen }
  }
  const pad = uitkomst.pad
  const etappes = []
  const meldingen = []
  for (let k = 1; k < pad.length; k++) {
    const a = pad[k - 1]
    const b = pad[k]
    const km = kmVan(a, b)
    const doel = uitkomst.doel[k - 1]
    etappes.push({ dag: k, van: orig[a], naar: orig[b], knoopVan: a, knoopNaar: b, km, doel, status: b === E ? null : status(knopen[b], k) })
    if (Math.abs(km - doel) / doel > s.teLang) meldingen.push({ soort: km > doel ? 'te lang' : 'te kort', dag: k, km, doel })
  }
  return { ok: true, stops: pad.slice(1, -1).map((j) => orig[j]), etappes, kosten: uitkomst.kosten, doelen: uitkomst.doel, meldingen, knopen, pad }
}
