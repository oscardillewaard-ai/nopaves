// Kwaliteitsmaat van een route (Ronde 2, R1b): een rapport per etappe of rondje dat zegt of een route er voor
// een wandelaar logisch uitziet. Framework-vrij, geen DOM, geen netwerk; gebruikt in de planner (eerst
// repareren, anders eerlijk melden) en in de vaste testset (tools/routecheck).
//
// Route { coords: [lat, lon][], km, stukken: [{ van, tot (m), klasse, tags (OSM-tekst), kaartje, veer }] }
//
// Wat we meten, en waarom zo:
//  - uitstulping: de route loopt een pad op en via hetzelfde pad terug (heen en weer). Gevonden door de lijn om
//    de 10 m te bemonsteren en per punt te kijken of de route er eerder in tegengestelde richting langs kwam
//    (binnen 12 m). Een aaneengesloten stuk daarvan is één uitstulping; de lengte is de enkele reis.
//  - omwegfactor: gelopen km / hemelsbreed van → naar. Een gewone wandelroute in NL is ~1,2–1,4 (zie de
//    metingen in docs/KAMPEERPLANNER.md, Ronde 2); boven 1,6 zie je op de kaart een boog.
//  - lengte tegenover het doel van die dag.
//  - verhard: open of gesloten verharding (de eindklasse van Nopav.es, OSM + BGT).
//  - straten: verharde wegen voor auto's (OSM highway=residential, unclassified, living_street, service;
//    de graaf noemt woonstraten 'unclassified'). Dit is de maat voor "door bebouwing": de graaf kent geen
//    landgebruik, dus we tellen de straten zelf.
//  - drukke wegen: OSM highway=primary, secondary, tertiary (en _link). Staat de route op zo'n weg, dan loop
//    je op de rijbaan of de fietsstrook: een vrijliggend fietspad of voetpad is in OSM een eigen weg.
//  - zonder toegang: stukken met access=no/private zonder foot=yes (alleen met een toegangskaart).

import * as Geo from './geo.js'

export const GRENZEN = Object.freeze({
  uitstulpingFoutM: 150, // heen en weer over meer dan 150 m (enkele reis): fout, dat ziet iedereen op de kaart
  uitstulpingMinM: 40, // korter is meestal een kruispunt of een tussenpunt naast het pad: niet meegeteld
  omwegWaarschuwing: 1.6, // gewone etappe; boven 2,0 een fout
  omwegFout: 2.0,
  omwegGroen: 1.5, // met een groene omweg schuift de grens mee met de gevraagde omweg (1 + omweg) × 1,5
  boveDoelWaarschuwing: 0.2, // > 20% boven je km per dag
  boveDoelFout: 0.35, // > 35% boven je km per dag (20 km → 27 km)
  verhardWaarschuwing: 0.5, // meer dan de helft verhard
  stratenWaarschuwing: 0.25, // meer dan een kwart over straten
  drukWaarschuwingKm: 1, // langer dan 1 km over drukke wegen
  drukFoutKm: 3,
  toegangFoutM: 50, // stukken zonder toegang: meer dan 50 m (minder is meestal een slagboom of een ingang)
  natuurWaarschuwing: 0.2, // minder dan een vijfde door bos, heide, duin of natuurgebied (route.natuur, natuur.js)
  bebouwdWaarschuwing: 0.2, // meer dan een vijfde door een woonwijk of over een bedrijventerrein
})

const STRAAT = new Set(['residential', 'unclassified', 'living_street', 'service', 'road'])
const DRUK = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'trunk', 'trunk_link'])
const VERHARD = new Set(['open verharding', 'gesloten verharding'])

const highwayVan = (tags) => {
  const m = /(?:^|\s)highway=([^\s]+)/.exec(tags || '')
  return m ? m[1] : ''
}

/** Monsters om de 'stap' meter langs een lijn: [{ x, y, s (m langs de lijn), hx, hy (richting) }]. */
function monsters(coords, stap = 10) {
  const pr = Geo.projectie(coords[0])
  const xy = coords.map((c) => pr.naarXy(c))
  const uit = []
  let s = 0
  let rest = 0
  for (let i = 1; i < xy.length; i++) {
    const [x0, y0] = xy[i - 1]
    const [x1, y1] = xy[i]
    const d = Math.hypot(x1 - x0, y1 - y0)
    if (d < 1e-6) continue
    const hx = (x1 - x0) / d
    const hy = (y1 - y0) / d
    let t = rest
    while (t < d) {
      uit.push({ x: x0 + hx * t, y: y0 + hy * t, s: s + t, hx, hy, i })
      t += stap
    }
    rest = t - d
    s += d
  }
  return { punten: uit, pr, lengte: s }
}

/**
 * Raakpunten: plekken waar de route later terugkomt op een plek waar hij al was, zonder daar heen en weer te gaan
 * (dat is een uitstulping): een lusje in het rondje, een acht, een lob die vastzit aan de rest. In de eerste
 * keurstapel (11 dec 2026) had elk rondje dat "rare omweg" kreeg er minstens één, en de rondjes zonder die opmerking
 * meestal geen (3 van 4 tegen 1 van 4).
 * @param coords [[lat, lon]]
 * @returns {number} het aantal plekken (binnen 200 m samengevoegd; niet in de eerste en laatste randM meter)
 */
export function raakpunten(coords, { stap = 10, marge = 25, minM = 600, randM = 300 } = {}) {
  if (!coords || coords.length < 3) return 0
  const { punten, lengte } = monsters(coords, stap)
  const n = punten.length
  const cel = new Map()
  const sleutel = (cx, cy) => cx * 100003 + cy
  const bij = (a, b) => a >= 0 && b >= 0 && a < n && b < n && Math.hypot(punten[a].x - punten[b].x, punten[a].y - punten[b].y) < 2 * marge
  const plekken = []
  for (let k = 0; k < n; k++) {
    const p = punten[k]
    const cx = Math.floor(p.x / marge)
    const cy = Math.floor(p.y / marge)
    if (p.s >= randM && lengte - p.s >= randM && !plekken.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 200)) {
      let raak = false
      for (let dx = -1; dx <= 1 && !raak; dx++) {
        for (let dy = -1; dy <= 1 && !raak; dy++) {
          for (const j of cel.get(sleutel(cx + dx, cy + dy)) || []) {
            const q = punten[j]
            if (p.s - q.s < minM || q.s < randM || Math.hypot(p.x - q.x, p.y - q.y) >= marge) continue
            // heen en weer: het stuk vóór het ene punt ligt bij het stuk ná het andere
            if (bij(j - 6, k + 6) || bij(j + 6, k - 6)) continue
            raak = true
            break
          }
        }
      }
      if (raak) plekken.push(p)
    }
    const kk = sleutel(cx, cy)
    if (!cel.has(kk)) cel.set(kk, [])
    cel.get(kk).push(k)
  }
  return plekken.length
}

/**
 * Uitstulpingen: stukken waar de route over hetzelfde pad terugloopt, en hoeveel van de route dubbel is.
 * @returns {{ uitstulpingen: [{ vanM, totM, lengteM, keerpunt: [lat, lon] }], dubbelM }}
 */
export function uitstulpingen(coords, { stap = 10, marge = 12, minM = GRENZEN.uitstulpingMinM } = {}) {
  if (!coords || coords.length < 3) return { uitstulpingen: [], dubbelM: 0 }
  const { punten, pr } = monsters(coords, stap)
  const cel = new Map()
  const sleutel = (cx, cy) => cx * 100003 + cy
  const terug = new Int32Array(punten.length).fill(-1) // index van het eerdere punt in tegengestelde richting
  let dubbel = 0
  for (let k = 0; k < punten.length; k++) {
    const p = punten[k]
    const cx = Math.floor(p.x / marge)
    const cy = Math.floor(p.y / marge)
    let beste = -1
    let besteD = marge
    let zelfde = false
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const lijst = cel.get(sleutel(cx + dx, cy + dy))
        if (!lijst) continue
        for (const j of lijst) {
          const q = punten[j]
          if (p.s - q.s < 3 * marge) continue // het eigen stuk vlak ervoor
          const d = Math.hypot(p.x - q.x, p.y - q.y)
          if (d > marge) continue
          const dot = p.hx * q.hx + p.hy * q.hy
          if (dot < -0.5 && d < besteD) { beste = j; besteD = d }
          else if (dot > 0.5) zelfde = true
        }
      }
    }
    if (beste >= 0) terug[k] = beste
    if (beste >= 0 || zelfde) dubbel++
    const c = sleutel(cx, cy)
    if (!cel.has(c)) cel.set(c, [])
    cel.get(c).push(k)
  }
  // aaneengesloten stukken terug (één gat van een monster mag)
  const uit = []
  let k = 0
  while (k < punten.length) {
    if (terug[k] < 0) { k++; continue }
    let eind = k
    let j = k + 1
    while (j < punten.length && (terug[j] >= 0 || (j + 1 < punten.length && terug[j + 1] >= 0))) {
      if (terug[j] >= 0) eind = j
      j++
    }
    const lengteM = punten[eind].s - punten[k].s + stap
    if (lengteM >= minM) {
      // het keerpunt: halverwege het laatste punt vóór het terugstuk en het eerste punt erin
      const heen = terug[k]
      const kp = punten[Math.round((heen + k) / 2)] || punten[k]
      uit.push({ vanM: Math.round(punten[terug[eind]] ? punten[terug[eind]].s : punten[k].s), totM: Math.round(punten[eind].s), lengteM: Math.round(lengteM), keerpunt: pr.naarLatLon([kp.x, kp.y]) })
    }
    k = j
  }
  return { uitstulpingen: uit, dubbelM: dubbel * stap }
}

/** Meters per soort uit de stukken van de route. */
export function ondergrond(stukken) {
  const m = { totaal: 0, verhard: 0, straten: 0, druk: 0, zonderToegang: 0, veer: 0 }
  const drukStukken = []
  const toegangStukken = []
  for (const s of stukken || []) {
    const l = s.tot - s.van
    if (!(l > 0)) continue
    if (s.veer) { m.veer += l; continue }
    m.totaal += l
    const hw = highwayVan(s.tags)
    if (VERHARD.has(s.klasse)) m.verhard += l
    if (STRAAT.has(hw) && VERHARD.has(s.klasse)) m.straten += l
    if (DRUK.has(hw)) { m.druk += l; voegToe(drukStukken, s.van, s.tot) }
    if (s.kaartje) { m.zonderToegang += l; voegToe(toegangStukken, s.van, s.tot) }
  }
  return { ...m, drukStukken, toegangStukken }
}
function voegToe(lijst, van, tot) {
  const v = lijst[lijst.length - 1]
  if (v && van - v[1] < 30) v[1] = tot
  else lijst.push([van, tot])
}

const pct = (x) => `${Math.round(x * 100)}%`
const kmT = (m) => `${(m / 1000).toFixed(1).replace('.', ',')} km`

// een gewone kortste looproute is ~1,3× hemelsbreed (zie omwegfactor bovenin)
const KORT_NORMAAL = 1.3

/**
 * Het rapport van één route.
 * @param {object} route zie boven
 * @param {object} o { van, naar ([lat, lon]), via (tussenpunten), doelKm (km per dag of null), groen (groene omweg, bool),
 *   omweg (gevraagde extra lengte, 0,5 = +50%), rondje (bool), kortKm (lengte van de kortste looproute, als bekend) }
 * @returns {{ km, hemelsbreedKm, omwegFactor, uitstulpingen, uitstulpingM, dubbelM, verhard, straten, drukKm,
 *   zonderToegangM, boveDoel, fouten: [{code, tekst}], waarschuwingen: [{code, tekst}], oordeel }}
 */
export function rapport(route, o = {}) {
  const g = { ...GRENZEN, ...(o.grenzen || {}) }
  const coords = route.coords || []
  const km = route.km ?? Geo.opgeteld(coords).at(-1) / 1000
  const van = o.van || coords[0]
  const naar = o.naar || coords[coords.length - 1]
  // met tussenpunten (lus, gesleept punt) is de afstand hemelsbreed die via de tussenpunten
  const keten = [van, ...(o.via || []), naar]
  const hemelsbreedKm = van && naar ? keten.slice(1).reduce((s, p, i) => s + Geo.afstand(keten[i], p), 0) / 1000 : null
  const ond = ondergrond(route.stukken)
  const loopM = ond.totaal || km * 1000
  const loopKm = loopM / 1000
  const { uitstulpingen: lijst, dubbelM } = uitstulpingen(coords)
  const fouten = []
  const waarsch = []
  const grootste = lijst.reduce((a, u) => Math.max(a, u.lengteM), 0)
  const uitM = lijst.reduce((a, u) => a + u.lengteM, 0)
  if (!o.rondje && grootste > g.uitstulpingFoutM) fouten.push({ code: 'uitstulping', tekst: `Heen en weer over hetzelfde pad (${grootste} m)` })
  else if (!o.rondje && lijst.length) waarsch.push({ code: 'uitstulping', tekst: `Kort stukje heen en weer (${grootste} m)` })
  if (o.rondje && grootste > g.uitstulpingFoutM * 2) waarsch.push({ code: 'uitstulping', tekst: `Rondje loopt ${grootste} m heen en weer over hetzelfde pad` })
  let omwegFactor = null
  let omwegVermijdbaar = null
  if (!o.rondje && hemelsbreedKm > 1) {
    omwegFactor = (ond.veer ? loopKm + ond.veer / 1000 : km) / hemelsbreedKm
    // is de kortste looproute zelf al een grote boog (water, een haven, een snelweg zonder oversteek), dan is dat
    // geen fout van deze route: de boog telt dan vanaf de kortste route, met de gewone marge (ronde 12)
    if (o.kortKm > 0) omwegVermijdbaar = (ond.veer ? loopKm + ond.veer / 1000 : km) / Math.max(hemelsbreedKm, o.kortKm / KORT_NORMAAL)
    const f = omwegVermijdbaar ?? omwegFactor
    const extra = o.groen ? (1 + (o.omweg ?? 0.5)) * g.omwegGroen / g.omwegWaarschuwing : 1
    if (f > g.omwegFout * extra) fouten.push({ code: 'omweg', tekst: `Route is ${omwegFactor.toFixed(1).replace('.', ',')}× de afstand hemelsbreed` })
    else if (f > g.omwegWaarschuwing * extra) waarsch.push({ code: 'omweg', tekst: `Route maakt een boog: ${omwegFactor.toFixed(1).replace('.', ',')}× de afstand hemelsbreed` })
  }
  let boveDoel = null
  if (o.doelKm > 0) {
    boveDoel = loopKm / o.doelKm - 1
    if (boveDoel > g.boveDoelFout) fouten.push({ code: 'te lang', tekst: `${kmT(loopM)}, ${pct(boveDoel)} langer dan je doel van ${Math.round(o.doelKm)} km` })
    else if (boveDoel > g.boveDoelWaarschuwing) waarsch.push({ code: 'te lang', tekst: `${kmT(loopM)}, ${pct(boveDoel)} langer dan je doel van ${Math.round(o.doelKm)} km` })
  }
  const verhard = loopM ? ond.verhard / loopM : 0
  const straten = loopM ? ond.straten / loopM : 0
  if (verhard > g.verhardWaarschuwing) waarsch.push({ code: 'verhard', tekst: `${pct(verhard)} verhard` })
  if (straten > g.stratenWaarschuwing) waarsch.push({ code: 'straten', tekst: `${pct(straten)} over straten` })
  if (ond.druk / 1000 > g.drukFoutKm) fouten.push({ code: 'druk', tekst: `${kmT(ond.druk)} over drukke wegen` })
  else if (ond.druk / 1000 > g.drukWaarschuwingKm) waarsch.push({ code: 'druk', tekst: `${kmT(ond.druk)} over drukke wegen` })
  if (ond.zonderToegang > g.toegangFoutM) fouten.push({ code: 'toegang', tekst: `${Math.round(ond.zonderToegang)} m zonder toegang (alleen met een kaartje)` })
  // natuur: alleen als de maat er is (de app en de routecheck halen hem uit de kaarttegels)
  const nat = route.natuur || null
  if (nat && nat.compleet && loopKm > 5 && nat.natuur < g.natuurWaarschuwing) waarsch.push({ code: 'natuur', tekst: `Weinig natuur: ${pct(nat.natuur)} door bos, heide, duin of natuurgebied` })
  if (nat && nat.compleet && nat.bebouwd > g.bebouwdWaarschuwing) waarsch.push({ code: 'bebouwd', tekst: `${pct(nat.bebouwd)} door bebouwd gebied (woonwijk of bedrijventerrein)` })
  return {
    km: +km.toFixed(2),
    loopKm: +loopKm.toFixed(2),
    hemelsbreedKm: hemelsbreedKm == null ? null : +hemelsbreedKm.toFixed(2),
    omwegFactor: omwegFactor == null ? null : +omwegFactor.toFixed(2),
    omwegVermijdbaar: omwegVermijdbaar == null ? null : +omwegVermijdbaar.toFixed(2),
    uitstulpingen: lijst,
    uitstulpingM: uitM,
    dubbelM,
    verhard: +verhard.toFixed(3),
    straten: +straten.toFixed(3),
    drukKm: +(ond.druk / 1000).toFixed(2),
    drukStukken: ond.drukStukken,
    zonderToegangM: Math.round(ond.zonderToegang),
    boveDoel: boveDoel == null ? null : +boveDoel.toFixed(3),
    natuur: nat ? +nat.natuur.toFixed(3) : null,
    park: nat ? +nat.park.toFixed(3) : null,
    bebouwd: nat && Number.isFinite(nat.bebouwd) ? +nat.bebouwd.toFixed(3) : null,
    gebieden: nat ? nat.gebieden : [],
    fouten,
    waarschuwingen: waarsch,
    oordeel: fouten.length ? 'fout' : waarsch.length ? 'waarschuwing' : 'goed',
  }
}

/** Dubbel lopen tussen dagen (lus en vaste camping): { aandeel, dubbelKm, totaalKm } (geo.js overlapAandeel). */
export function dubbelTussenDagen(etappes) {
  return Geo.overlapAandeel((etappes || []).filter((e) => e.route).map((e) => e.route.coords))
}

/** Oordeel over een hele tocht: fout als één dag fout is. */
export function oordeelTocht(rapporten) {
  const r = (rapporten || []).filter(Boolean)
  const fouten = r.reduce((a, x) => a + x.fouten.length, 0)
  const waarsch = r.reduce((a, x) => a + x.waarschuwingen.length, 0)
  return { oordeel: fouten ? 'fout' : waarsch ? 'waarschuwing' : 'goed', fouten, waarschuwingen: waarsch, dagen: r.length }
}

/** Eén regel tekst voor een rapport (tabellen, console). */
export function kortRapport(r) {
  const delen = [`${r.loopKm.toFixed(1)} km`]
  if (r.omwegFactor) delen.push(`omweg ${r.omwegFactor.toFixed(2)}`)
  delen.push(`verhard ${pct(r.verhard)}`, `straten ${pct(r.straten)}`)
  if (r.natuur != null) delen.push(`natuur ${pct(r.natuur)}`)
  if (r.bebouwd) delen.push(`bebouwd ${pct(r.bebouwd)}`)
  if (r.drukKm) delen.push(`druk ${r.drukKm} km`)
  if (r.uitstulpingen.length) delen.push(`uitstulping ${r.uitstulpingen.map((u) => u.lengteM).join('+')} m`)
  if (r.zonderToegangM) delen.push(`geen toegang ${r.zonderToegangM} m`)
  return delen.join(', ')
}

/** De ernstigste melding van een rapport voor de gebruiker, of null als de route in orde is. */
export function hoofdMelding(r) {
  return (r.fouten[0] || r.waarschuwingen[0] || null)
}
