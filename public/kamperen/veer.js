// Kampeerplanner: veerponten en boten in een route. Framework-vrij, geen DOM.
//
// Een route kan een stuk over water bevatten (route=ferry in OSM; in de graaf highway=ferry). Dat stuk loop
// je niet: het telt niet mee in de km lopen, de looptijd, het aandeel onverhard, de dagverdeling van de
// planner of de stukken zonder drinkwater. De vaartijd komt uit OpenStreetMap (duration, bij ~23% van de
// veerponten in de POI-laag) of is een schatting (zie VAREN); wachten is altijd een schatting.

import * as Geo from './geo.js'

/** Varen: 15 km/u plus 10 min wachten en aan boord gaan. Aanname: een pontje over een rivier is ~10 min,
 *  Harlingen–Terschelling (~30 km) wordt dan ~2 u (de gewone boot doet er 1 u 45 over). */
export const VAREN = { kmPerUur: 15, wachtMin: 10 }

/** Minuten aan boord en wachten voor zoveel km over water. */
export function vaarMinuten(veerKm, varen = VAREN) {
  return veerKm > 0 ? Math.round(varen.wachtMin + (60 * veerKm) / varen.kmPerUur) : 0
}

/** Minuten varen en wachten voor een route: per overtocht apart (elk pontje heeft zijn eigen wachttijd). Staat
 *  bij een overtocht de vaartijd uit OSM (route.veren, zie koppelVeren), dan die plus de wachttijd. */
export function vaarMinutenRoute(route, varen = VAREN) {
  const stukken = veerStukken(route && route.stukken)
  if (!stukken.length) return vaarMinuten(veerKm(route), varen) // zonder stukken: één overtocht
  return stukken.reduce((m, [v, t], i) => {
    const osm = route.veren && route.veren[i] && route.veren[i].duurMin
    return m + (osm ? Math.round(varen.wachtMin + osm) : vaarMinuten(t - v, varen))
  }, 0)
}

/** OSM-duration in minuten: "PT2H", "PT1H35M", "00:10", "0:10:00", "2" (minuten), of null. */
export function leesDuur(x) {
  if (x == null) return null
  const t = String(x).trim()
  let m = /^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?$/i.exec(t)
  if (m && (m[1] || m[2])) return Math.round((+m[1] || 0) * 60 + (+m[2] || 0))
  m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(t)
  if (m) return +m[1] * 60 + +m[2] + Math.round((+m[3] || 0) / 60)
  if (/^\d{1,3}$/.test(t)) return +t
  return null
}

/**
 * Welke veerpont uit de POI-laag hoort bij elke overtocht in de route? Per stuk over water: de pont waarvan de
 * lijn op vijf punten van steiger tot steiger hooguit 'maxM' van de route ligt, de dichtstbijzijnde eerst.
 * Geeft per stuk { naam, operator, duurMin, osm, ook } of null, in de volgorde van veerStukken; 'ook' noemt
 * tot twee andere diensten op dezelfde overtocht.
 */
export function koppelVeren(route, laag, { maxM = 500 } = {}) {
  const stukken = veerStukken(route && route.stukken)
  if (!stukken.length || !laag || !route.coords || route.coords.length < 2) return []
  const v = (naam) => laag.velden.indexOf(naam)
  const [iLijn, iNaam, iOp, iDuur, iOsm] = ['lijn', 'naam', 'operator', 'duration', 'osm'].map(v)
  const cum = Geo.opgeteld(route.coords)
  return stukken.map(([van, tot]) => {
    // van steiger tot steiger (5% tot 95% van de overtocht) moet de pont langs de route liggen: de boten naar
    // Terschelling en naar Vlieland delen ~80% van de vaargeul en gaan pas vlak voor de eilanden uit elkaar
    const punten = [0.05, 0.25, 0.5, 0.75, 0.95].map((f) => Geo.puntLangs(route.coords, (van + (tot - van) * f) * 1000, cum))
    const p = punten[2]
    const binnen = []
    for (const it of laag.items) {
      const lijn = iLijn >= 0 ? it[iLijn] : null
      if (!Array.isArray(lijn) || lijn.length < 2) continue
      if (Math.abs(it[0] - p[0]) > 0.5 || Math.abs(it[1] - p[1]) > 0.8) continue // grof eerst
      const d = Math.max(...punten.map((q) => Geo.opLijn(lijn, q).dwars))
      if (d <= maxM) binnen.push({ d, it })
    }
    if (!binnen.length) return null
    binnen.sort((a, b) => a.d - b.d)
    const als = ({ it }) => ({ naam: iNaam >= 0 ? it[iNaam] || null : null, operator: iOp >= 0 ? it[iOp] || null : null, duurMin: iDuur >= 0 ? leesDuur(it[iDuur]) : null, osm: iOsm >= 0 ? it[iOsm] : null })
    // de dichtstbijzijnde bepaalt de vaartijd; andere diensten op dezelfde plek (snelboot naast de gewone boot)
    // noemen we erbij, want welke je neemt weten we niet
    const ook = binnen.slice(1).map(als).filter((x, k, l) => x.naam && x.naam !== als(binnen[0]).naam && l.findIndex((y) => y.naam === x.naam) === k).slice(0, 2)
    return { ...als(binnen[0]), ook }
  })
}

/** Km over water in een route. */
export const veerKm = (route) => (route && route.veerM > 0 ? route.veerM / 1000 : 0)

/** Km lopen: de route zonder de stukken over water. */
export const loopKm = (route) => (route ? Math.max(0, route.km - veerKm(route)) : 0)

/** Aandeel onverhard van wat je loopt (route.zacht is een aandeel van de hele route, boot meegeteld). */
export function zachtLopen(route) {
  const l = loopKm(route)
  return l > 0 ? Math.min(1, ((route.zacht || 0) * route.km) / l) : 0
}

/** Aandeel echt onverhard (klasse onverhard, zonder half verhard) van wat je loopt, 0–1: hetzelfde woord als in de
 *  gewone app ("x% onverhard · y% half") en in de strook. zachtLopen telt half verhard mee; daarop plant de planner,
 *  want voor een loper is grind ook goed. Zonder klassen per stuk: zachtLopen (beter dan niets). */
export function onverhardLopen(route) {
  const lopen = ((route && route.stukken) || []).filter((s) => !s.veer)
  const totaal = lopen.reduce((m, s) => m + (s.tot - s.van), 0)
  if (!totaal || !lopen.some((s) => s.klasse)) return zachtLopen(route)
  return lopen.reduce((m, s) => m + (String(s.klasse || '').split(' ')[0] === 'onverhard' ? s.tot - s.van : 0), 0) / totaal
}

/** De stukken over water als [vanKm, totKm], samengevoegd waar ze aansluiten. */
export function veerStukken(stukken) {
  const uit = []
  for (const s of stukken || []) {
    if (!s.veer) continue
    const v = s.van / 1000
    const t = s.tot / 1000
    const laatste = uit[uit.length - 1]
    if (laatste && v - laatste[1] < 0.01) laatste[1] = Math.max(laatste[1], t)
    else uit.push([v, t])
  }
  return uit
}

/**
 * Van km langs de route naar km lopen en terug: over water telt een km als 0 km lopen.
 * Geeft { naarLoop(routeKm), naarRoute(loopKm), loopKm (totaal), veerKm (totaal) }, of null zonder water.
 */
export function loopAs(stukken, routeKm) {
  const water = veerStukken(stukken)
  if (!water.length) return null
  const nat = water.reduce((s, [v, t]) => s + (t - v), 0)
  const naarLoop = (km) => {
    let x = km
    for (const [v, t] of water) {
      if (km <= v) break
      x -= Math.min(km, t) - v
    }
    return Math.max(0, x)
  }
  const naarRoute = (lkm) => {
    // de eerste routekm met deze looplengte: precies bij de steiger telt als vóór de boot
    let x = lkm
    for (const [v, t] of water) {
      if (x <= v) break
      x += t - v
    }
    return Math.min(routeKm, x)
  }
  return { naarLoop, naarRoute, loopKm: Math.max(0, routeKm - nat), veerKm: nat }
}
