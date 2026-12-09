// Kampeerplanner B7: tijdelijke afsluitingen op de datum van een dag, uit de POI-laag 'afsluitingen' (A3:
// wegen en paden met access:conditional, foot:conditional of seasonal). Framework-vrij, geen DOM.
//
// OSM-voorwaarden: "no @ (Mar 15-Jul 15)", "no @ (sunset-sunrise)", "yes @ (Jul-Aug); no @ (Dec 25)". Het deel
// na de @ is opening_hours-taal; seizoen.js leest de maanden en dagen. Uren (zonsondergang, 20:00-06:00) en
// weekdagen weten we niet zeker: dan "misschien afgesloten", nooit stil weglaten.

import { leesPeriode, openOp } from './seizoen.js'
import * as Geo from './geo.js'

const DICHT = new Set(['no', 'private', 'permit', 'agricultural', 'forestry', 'delivery', 'military'])

/** "no @ (Mar 15-Jul 15); yes @ Sa" → [{ waarde, wanneer }]. Puntkomma's binnen haakjes tellen niet. */
export function leesVoorwaarden(tekst) {
  if (!tekst) return []
  const delen = []
  let diepte = 0
  let nu = ''
  for (const c of String(tekst)) {
    if (c === '(') diepte++
    if (c === ')') diepte = Math.max(0, diepte - 1)
    if (c === ';' && diepte === 0) { delen.push(nu); nu = '' } else nu += c
  }
  delen.push(nu)
  return delen.map((d) => {
    const i = d.indexOf('@')
    if (i < 0) return null
    let wanneer = d.slice(i + 1).trim()
    if (wanneer.startsWith('(') && wanneer.endsWith(')')) wanneer = wanneer.slice(1, -1).trim()
    return { waarde: d.slice(0, i).trim().toLowerCase(), wanneer }
  }).filter((x) => x && x.waarde && x.wanneer)
}

const TIJDVAK = /\(?(\d{1,2}:\d{2}|sunset|sunrise|dusk|dawn)\)?\s*-\s*\(?(\d{1,2}:\d{2}|sunset|sunrise|dusk|dawn)\)?/gi

/**
 * De uren uit 'wanneer' als [van, tot] in minuten na middernacht (over middernacht in twee stukken), of null als
 * ze niet te lezen zijn. Zonsondergang en -opkomst komen uit 'venster' (schemering telt als zon: ruimer dicht).
 */
export function tijdvakken(wanneer, venster = {}) {
  const tijd = (x) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(x)
    if (m) return +m[1] * 60 + +m[2]
    if (/sunset|dusk/i.test(x)) return Number.isFinite(venster.zonOnder) ? venster.zonOnder : null
    if (/sunrise|dawn/i.test(x)) return Number.isFinite(venster.zonOp) ? venster.zonOp : null
    return null
  }
  // staat er na de tijdvakken nog een tijd (bv. "sunset+01:00"), dan lezen we het niet half: liever 'misschien'
  if (/\d{1,2}:\d{2}|sunset|sunrise|dusk|dawn/i.test(wanneer.replace(TIJDVAK, ''))) return null
  const uit = []
  for (const m of wanneer.matchAll(TIJDVAK)) {
    const a = tijd(m[1])
    const b = tijd(m[2])
    if (a == null || b == null) return null
    if (b > a) uit.push([a, b])
    else uit.push([a, 24 * 60], [0, b])
  }
  return uit.length ? uit : null
}

/**
 * Geldt 'wanneer' op deze datum? 'ja' | 'nee' | 'uren' (alleen op sommige uren of dagen) | 'onbekend'.
 * Met 'venster' ({ van, tot, zonOp, zonOnder } in minuten: wanneer je daar loopt, ruim genomen) telt een
 * voorwaarde met uren die buiten je looptijd valt als 'nee': "no @ 00:00-06:00" raakt je niet om 10 uur.
 */
export function geldtOp(wanneer, datum, venster = null) {
  if (/\d{1,2}:\d{2}|sunset|sunrise|dusk|dawn/i.test(wanneer)) {
    const uren = venster && Number.isFinite(venster.van) && Number.isFinite(venster.tot) ? tijdvakken(wanneer, venster) : null
    if (!uren) return 'uren'
    const marge = 30 // de aankomsttijd is een schatting
    // loop je over middernacht (tot > 24:00), dan gelden de uren van de volgende dag ook
    const alle = venster.tot + marge > 24 * 60 ? [...uren, ...uren.map(([a, b]) => [a + 24 * 60, b + 24 * 60])] : uren
    if (!alle.some(([a, b]) => a < venster.tot + marge && b > venster.van - marge)) return 'nee'
    const rest = wanneer.replace(TIJDVAK, '').replace(/[\s,:]+$/, '').trim()
    return rest && geldtOp(rest, datum) === 'nee' ? 'nee' : 'uren'
  }
  const zonderDagen = wanneer.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)\b(\s*[-,]\s*\b(Mo|Tu|We|Th|Fr|Sa|Su)\b)*/g, '').trim()
  if (zonderDagen !== wanneer.trim() && !zonderDagen) return 'uren'
  const p = leesPeriode(zonderDagen || wanneer)
  if (p.soort === 'onbekend') return 'onbekend'
  const s = openOp(p, datum)
  if (zonderDagen !== wanneer.trim()) return s === 'dicht' ? 'nee' : 'uren' // in de periode, maar alleen op sommige dagen
  return s === 'open' ? 'ja' : s === 'dicht' ? 'nee' : 'onbekend'
}

/**
 * Is een pad uit de laag op deze datum dicht voor wandelaars?
 * @param {object} it item als object: { access, foot, 'access:conditional', 'foot:conditional', seasonal }
 * @returns {{ status: 'dicht'|'misschien'|'open', reden: string }}
 */
export function statusOp(it, datum, venster = null) {
  const basis = it.foot || it.access || 'yes'
  const voorwaarden = leesVoorwaarden(it['foot:conditional']).length ? leesVoorwaarden(it['foot:conditional']) : leesVoorwaarden(it['access:conditional'])
  let status = DICHT.has(basis) ? 'dicht' : 'open'
  let reden = DICHT.has(basis) ? `${it.foot ? 'foot' : 'access'}=${basis}` : ''
  for (const v of voorwaarden) {
    const g = geldtOp(v.wanneer, datum, venster)
    const dicht = DICHT.has(v.waarde)
    if (g === 'ja') { status = dicht ? 'dicht' : 'open'; reden = `${v.waarde} @ ${v.wanneer}`; break }
    if ((g === 'uren' || g === 'onbekend') && dicht !== (status === 'dicht')) {
      status = 'misschien'
      reden = `${v.waarde} @ ${v.wanneer}`
    }
  }
  if (status === 'open' && it.seasonal && it.seasonal !== 'no') return { status: 'misschien', reden: `seasonal=${it.seasonal}` }
  return { status, reden }
}

/** Een item uit de compacte laag ([lat, lon, osm, ...velden]) als object. */
export function alsObject(laag, item) {
  const o = {}
  laag.velden.forEach((v, i) => { o[v] = item[i] })
  return o
}

/**
 * Afsluitingen langs een route op een datum: paden uit de laag waar de route minstens 'minM' meter over
 * loopt (een kruising raakt hooguit ~60 m binnen de marge en telt dus niet; een kort pad telt als de route
 * over de helft ervan gaat). Alleen 'dicht' en 'misschien' komen terug.
 * @returns {Array<{ naam, osm, status, reden, punt }>}
 */
export function afsluitingenLangs(coords, laag, datum, { marge = 15, minM = 80, venster = null } = {}) {
  if (!laag || !coords || coords.length < 2 || !datum) return []
  const [z, w, n, o] = Geo.omhullende(coords, 2000)
  const pr = Geo.projectie(coords[0])
  const cel = new Set()
  const bemonster = (lijn, f) => {
    for (let i = 1; i < lijn.length; i++) {
      const [x0, y0] = pr.naarXy(lijn[i - 1])
      const [x1, y1] = pr.naarXy(lijn[i])
      const d = Math.hypot(x1 - x0, y1 - y0) || 1
      for (let t = 0; t < d; t += 10) f(x0 + ((x1 - x0) * t) / d, y0 + ((y1 - y0) * t) / d)
    }
    const [x, y] = pr.naarXy(lijn[lijn.length - 1])
    f(x, y)
  }
  bemonster(coords, (x, y) => cel.add(Math.floor(x / marge) + ',' + Math.floor(y / marge)))
  const raak = (x, y) => {
    const cx = Math.floor(x / marge)
    const cy = Math.floor(y / marge)
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (cel.has(cx + dx + ',' + (cy + dy))) return true
    return false
  }
  const iLijn = laag.velden.indexOf('lijn')
  const uit = []
  for (const item of laag.items) {
    const [la, lo] = item
    if (la < z || la > n || lo < w || lo > o) continue
    const lijn = iLijn >= 0 && Array.isArray(item[iLijn]) && item[iLijn].length > 1 ? item[iLijn] : null
    if (!lijn) continue
    let samen = 0
    let totaal = 0
    bemonster(lijn, (x, y) => { totaal++; if (raak(x, y)) samen++ })
    if (samen * 10 < Math.min(minM, totaal * 10 * 0.5)) continue
    const it = alsObject(laag, item)
    const s = statusOp(it, datum, venster)
    if (s.status === 'open') continue
    uit.push({ naam: it.naam || null, osm: it.osm, status: s.status, reden: s.reden, punt: [la, lo] })
  }
  return uit
}
