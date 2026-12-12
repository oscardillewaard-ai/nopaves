// Hoeveel van een route over een mountainbikepad gaat (ronde 13): een pad met een MTB-moeilijkheid (mtb:scale) dat
// voor de fiets is aangewezen (bicycle=designated) en niet ook voor wandelaars (foot=designated). Lopen mag er vaak
// wel, maar het is geen wandelpad (Oscar bij de keurstapel: het kronkelpad bij Wolfheze). Uit de kaarttegels van
// OpenFreeMap op zoom 14 (laag transportation, velden bicycle en mtb_scale); de graaf van de router kent die
// kenmerken (nog) niet, dus dit is alleen een meting, geen onderdeel van de gidsscore.
import { haalTegelsRuw } from '../../public/bronnen.js'
import { tegel } from '../../public/kamperen/natuur.js'

const ZOOM = 14
const STAP_M = 20
const MARGE_M = 8
const tegelCache = new Map()

export const isMtbPad = (t) => !!t && t['mtb:scale'] != null && t.bicycle === 'designated' && t.foot !== 'designated'

async function mtbLijnen(x, y) {
  const k = `${x}/${y}`
  if (!tegelCache.has(k)) {
    tegelCache.set(k, haalTegelsRuw([[x, y]], undefined, () => {}, { zoom: ZOOM, lagen: ['transportation'] })
      .then((w) => w.filter((e) => e.type === 'way' && isMtbPad(e.tags)).map((e) => e.geometry.map((p) => [p.lat, p.lon])))
      .catch(() => null))
  }
  return tegelCache.get(k)
}

const R = 6371000
const RAD = Math.PI / 180
function afstandTotLijn(p, lijn) {
  const k = Math.cos(p[0] * RAD)
  let best = Infinity
  for (let i = 1; i < lijn.length; i++) {
    const [ax, ay, bx, by] = [lijn[i - 1][1] * k, lijn[i - 1][0], lijn[i][1] * k, lijn[i][0]]
    const [px, py] = [p[1] * k, p[0]]
    const vx = bx - ax
    const vy = by - ay
    const L = vx * vx + vy * vy
    const u = L ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0
    best = Math.min(best, Math.hypot(px - ax - u * vx, py - ay - u * vy) * RAD * R)
  }
  return best
}

/** km van de route ([lat, lon][]) over een MTB-pad, of null als een tegel niet laadde. */
export async function mtbKm(coords) {
  if (!coords || coords.length < 2) return 0
  let m = 0
  let rest = 0
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1]
    const b = coords[i]
    const l = Math.hypot((b[1] - a[1]) * Math.cos(a[0] * RAD), b[0] - a[0]) * RAD * R
    rest += l
    if (rest < STAP_M) continue
    rest = 0
    const p = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const [x, y] = tegel(p, ZOOM)
    const lijnen = await mtbLijnen(x, y)
    if (lijnen == null) return null
    if (lijnen.some((ln) => afstandTotLijn(p, ln) < MARGE_M)) m += STAP_M
  }
  return +(m / 1000).toFixed(2)
}
