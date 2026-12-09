// Kampeerplanner: veerponten en boten in een route. Framework-vrij, geen DOM.
//
// Een route kan een stuk over water bevatten (route=ferry in OSM; in de graaf highway=ferry). Dat stuk loop
// je niet: het telt niet mee in de km lopen, de looptijd, het aandeel onverhard, de dagverdeling van de
// planner of de stukken zonder drinkwater. De vaartijd is een schatting (zie VAREN).

/** Varen: 15 km/u plus 10 min wachten en aan boord gaan. Aanname: een pontje over een rivier is ~10 min,
 *  Harlingen–Terschelling (~30 km) wordt dan ~2 u (de gewone boot doet er 1 u 45 over). */
export const VAREN = { kmPerUur: 15, wachtMin: 10 }

/** Minuten aan boord en wachten voor zoveel km over water. */
export function vaarMinuten(veerKm, varen = VAREN) {
  return veerKm > 0 ? Math.round(varen.wachtMin + (60 * veerKm) / varen.kmPerUur) : 0
}

/** Minuten varen en wachten voor een route: per overtocht apart (elk pontje heeft zijn eigen wachttijd). */
export function vaarMinutenRoute(route, varen = VAREN) {
  const stukken = veerStukken(route && route.stukken)
  if (stukken.length) return stukken.reduce((m, [v, t]) => m + vaarMinuten(t - v, varen), 0)
  return vaarMinuten(veerKm(route), varen) // zonder stukken: één overtocht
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
