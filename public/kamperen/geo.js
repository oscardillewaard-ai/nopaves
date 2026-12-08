// Kampeerplanner: rekenen op de bol zonder kaartbibliotheek. Framework-vrij, geen DOM (later naar src/core/).
// Coördinaten zijn [lat, lon] in graden, afstanden in meters tenzij de naam km zegt.

const R = 6371008.8 // gemiddelde aardstraal (m)
const rad = (g) => (g * Math.PI) / 180

/** Afstand hemelsbreed in meters (haversine). */
export function afstand([la1, lo1], [la2, lo2]) {
  const dla = rad(la2 - la1)
  const dlo = rad(lo2 - lo1)
  const a = Math.sin(dla / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(dlo / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)))
}

/** Lokale vlakke projectie rond een referentiepunt (meters); goed genoeg binnen ~300 km. */
export function projectie([la0, lo0]) {
  const kx = Math.cos(rad(la0)) * (Math.PI / 180) * R
  const ky = (Math.PI / 180) * R
  return {
    naarXy: ([la, lo]) => [(lo - lo0) * kx, (la - la0) * ky],
    naarLatLon: ([x, y]) => [la0 + y / ky, lo0 + x / kx],
  }
}

/** Opgetelde afstand (m) langs een lijn van [lat, lon]-punten: [0, d1, d1+d2, ...]. */
export function opgeteld(lijn) {
  const uit = new Float64Array(lijn.length)
  for (let i = 1; i < lijn.length; i++) uit[i] = uit[i - 1] + afstand(lijn[i - 1], lijn[i])
  return uit
}

/**
 * Waar ligt punt p ten opzichte van een lijn? Geeft { langs (m vanaf het begin), dwars (m tot de lijn),
 * index (segment), punt ([lat, lon] op de lijn) }. 'cum' = opgeteld(lijn), mag worden meegegeven.
 */
export function opLijn(lijn, p, cum = opgeteld(lijn)) {
  if (lijn.length === 1) return { langs: 0, dwars: afstand(lijn[0], p), index: 0, punt: lijn[0] }
  const pr = projectie(p)
  let beste = { dwars: Infinity }
  for (let i = 1; i < lijn.length; i++) {
    const [ax, ay] = pr.naarXy(lijn[i - 1])
    const [bx, by] = pr.naarXy(lijn[i])
    const dx = bx - ax
    const dy = by - ay
    const l2 = dx * dx + dy * dy
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0
    const qx = ax + t * dx
    const qy = ay + t * dy
    const d = Math.hypot(qx, qy)
    if (d < beste.dwars) {
      const seg = cum[i] - cum[i - 1]
      beste = { dwars: d, langs: cum[i - 1] + t * seg, index: i - 1, punt: pr.naarLatLon([qx, qy]) }
    }
  }
  return beste
}

/** Het punt op afstand d (m) langs de lijn. */
export function puntLangs(lijn, d, cum = opgeteld(lijn)) {
  if (d <= 0) return lijn[0]
  const n = lijn.length
  if (d >= cum[n - 1]) return lijn[n - 1]
  let lo = 0
  let hi = n - 1
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (cum[m] <= d) lo = m
    else hi = m
  }
  const t = (d - cum[lo]) / (cum[hi] - cum[lo] || 1)
  return [lijn[lo][0] + t * (lijn[hi][0] - lijn[lo][0]), lijn[lo][1] + t * (lijn[hi][1] - lijn[lo][1])]
}

/** Een stuk van de lijn tussen afstand van en tot (m). */
export function stukLangs(lijn, van, tot, cum = opgeteld(lijn)) {
  const uit = [puntLangs(lijn, van, cum)]
  for (let i = 0; i < lijn.length; i++) if (cum[i] > van && cum[i] < tot) uit.push(lijn[i])
  uit.push(puntLangs(lijn, tot, cum))
  return uit
}

/** Omhullende [zuid, west, noord, oost] van punten, met marge in meters. */
export function omhullende(punten, marge = 0) {
  let z = 90
  let w = 180
  let n = -90
  let o = -180
  for (const [la, lo] of punten) {
    if (la < z) z = la
    if (la > n) n = la
    if (lo < w) w = lo
    if (lo > o) o = lo
  }
  const dla = marge / 111320
  const dlo = marge / (111320 * Math.cos(rad((z + n) / 2)))
  return [z - dla, w - dlo, n + dla, o + dlo]
}

/** Peiling (graden, 0 = noord, met de klok mee) van a naar b. */
export function peiling([la1, lo1], [la2, lo2]) {
  const y = Math.sin(rad(lo2 - lo1)) * Math.cos(rad(la2))
  const x = Math.cos(rad(la1)) * Math.sin(rad(la2)) - Math.sin(rad(la1)) * Math.cos(rad(la2)) * Math.cos(rad(lo2 - lo1))
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

/** Punt op afstand m en peiling (graden) vanaf p. */
export function verplaats([la, lo], peil, m) {
  const d = m / R
  const b = rad(peil)
  const la1 = rad(la)
  const la2 = Math.asin(Math.sin(la1) * Math.cos(d) + Math.cos(la1) * Math.sin(d) * Math.cos(b))
  const lo2 = rad(lo) + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la1), Math.cos(d) - Math.sin(la1) * Math.sin(la2))
  return [(la2 * 180) / Math.PI, (((lo2 * 180) / Math.PI + 540) % 360) - 180]
}
