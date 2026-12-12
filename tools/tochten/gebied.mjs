// Meetkunde voor tochtgebieden (public/tochten/gebieden.json): ligt een punt in het park, hoe ver is de rand, welk
// deel van een route loopt erdoor, en kernpunten (een raster binnen de grens) om de planner het park in te sturen.
// Punten zijn [lat, lon]; de vlakken in gebieden.json ook ([buitenring, gat, ...] per vlak).
import { puntInVeelhoek } from '../../public/gebieden.js'

const R = 6371.0088
const rad = (g) => (g * Math.PI) / 180
/** Afstand in km (haversine). */
export function km(a, b) {
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

const cache = new WeakMap()
function voor(g) {
  let c = cache.get(g)
  if (!c) {
    const vlakken = g.vlakken.map((v) => v.map((ring) => ring.map(([la, lo]) => [lo, la])))
    const kx = 111.32 * Math.cos(rad((g.bbox[0] + g.bbox[2]) / 2))
    const segs = []
    for (const v of g.vlakken) for (const ring of v) for (let i = 1; i < ring.length; i++) segs.push([ring[i - 1][1] * kx, ring[i - 1][0] * 110.57, ring[i][1] * kx, ring[i][0] * 110.57])
    c = { vlakken, kx, segs }
    cache.set(g, c)
  }
  return c
}

/** Ligt p in een van de vlakken van het gebied? */
export function inGebied(g, [la, lo]) {
  const [z, w, n, o] = g.bbox
  if (la < z || la > n || lo < w || lo > o) return false
  return voor(g).vlakken.some((v) => puntInVeelhoek([lo, la], v))
}

/** Afstand in km tot de dichtstbijzijnde rand (ook van binnenuit). */
export function randKm(g, [la, lo]) {
  const { kx, segs } = voor(g)
  const px = lo * kx
  const py = la * 110.57
  let best = Infinity
  for (const [ax, ay, bx, by] of segs) {
    const dx = bx - ax
    const dy = by - ay
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
    const d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
    if (d < best) best = d
  }
  return Math.sqrt(best)
}

/** 0 binnen het gebied, anders de afstand tot de rand in km. */
export function randAfstandKm(g, p) {
  const [z, w, n, o] = g.bbox
  const marge = 0.15 // ~15 km: verder weg hoeft niet precies
  if (p[0] < z - marge || p[0] > n + marge || p[1] < w - marge * 1.6 || p[1] > o + marge * 1.6) return 99
  return inGebied(g, p) ? 0 : randKm(g, p)
}

/** Aandeel van een lijn (coords) binnen het gebied, gewogen naar lengte. */
export function aandeelInGebied(g, coords) {
  let tot = 0
  let bin = 0
  for (let i = 1; i < coords.length; i++) {
    const d = km(coords[i - 1], coords[i])
    tot += d
    if (inGebied(g, [(coords[i - 1][0] + coords[i][0]) / 2, (coords[i - 1][1] + coords[i][1]) / 2])) bin += d
  }
  return tot ? bin / tot : 0
}

/** Aandeel van de rechte lijn a–b binnen het gebied (schatting vóór het routeren). */
export function lijnAandeel(g, a, b, n = 16) {
  let bin = 0
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    if (inGebied(g, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])) bin++
  }
  return bin / n
}

/** Een raster van punten binnen het gebied, minstens 400 m van de rand; hooguit ~250 punten. */
export function kernpunten(g, { maxPunten = 250, randMin = 0.4 } = {}) {
  const [z, w, n, o] = g.bbox
  const opp = (g.ha || 1000) / 100 // km²
  const stap = Math.max(1, Math.sqrt(opp / maxPunten)) // km
  const dla = stap / 110.57
  const dlo = stap / (111.32 * Math.cos(rad((z + n) / 2)))
  const uit = []
  for (let la = z + dla / 2; la < n; la += dla) for (let lo = w + dlo / 2; lo < o; lo += dlo) {
    const p = [+la.toFixed(5), +lo.toFixed(5)]
    if (inGebied(g, p) && randKm(g, p) >= randMin) uit.push(p)
  }
  return uit
}
