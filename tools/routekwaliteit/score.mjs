// Gidsscore (docs/ROUTEKWALITEIT-LUS.md, 3.1): één getal van 0 tot 100 per dag of rondje, afgeleid van de
// criteria van de routegids die Oscar als leidraad gaf (alleen de criteria: ongeveer 15–22 km per dag, zoveel
// mogelijk natuur en onverhard, weinig bebouwing en drukke wegen). Rekent op het rapport van
// public/kamperen/kwaliteit.js; geen netwerk, geen DOM.
//
// De gewichten en knikpunten zijn versie 'gidsscore-v1'. Wie ze wijzigt, verhoogt de versie en rekent de
// trend opnieuw uit: anders vergelijk je appels met peren.

export const VERSIE = 'gidsscore-v1'
// Zoomniveau van de kaarttegels voor de natuurmaat in de meetlat. Op zoom 12 (de app) vallen kleine bos-, duin- en
// heidevlakken weg: Bargerveen 10% tegen 23% op zoom 14, Solleveld 10% tegen 19% (gemeten 11 dec 2026). De meetlat
// meet daarom op 14, het fijnste dat OpenFreeMap heeft. Alleen in de tools; de app zelf rekent nog op 12.
export const MEET_ZOOM = 14
// De opties voor natuurLangs in de meetlat: zoom 14 en de ruime maat (natuur.js RUIM_GEBIED; open duin in een
// natuurgebied telt mee, een natuurgebied over weilanden niet). Gemeten 11 dec 2026 na de eerste keurstapel.
// sinds ronde 9 telt een wijk (place=suburb, neighbourhood, quarter) niet als bebouwd (natuur.js, WIJK);
// MEETWIJK=aan meet nog zoals daarvoor, om een oude meting na te rekenen
export const MEET = { zoom: MEET_ZOOM, ruim: true, ...(process.env.MEETWIJK === 'aan' ? { wijken: true } : {}) }
export const MEET_NAAM = `z${MEET_ZOOM}-ruim${MEET.wijken ? '' : '-zonderwijk'}` // in referenties: met welke maat de natuur gemeten is

// Elk deel: [gewicht, waarde waarbij het hele gewicht telt, waarde waarbij het nul is] (lineair ertussen).
export const DELEN = Object.freeze({
  natuur: [35, 0.8, 0.1], // aandeel door bos, heide, duin, natuurgebied
  onverhard: [20, 0.1, 0.6], // aandeel verhard
  bebouwing: [15, 0.05, 0.35], // aandeel bebouwd gebied plus straten
  druk: [10, 0, 3], // km over drukke wegen
  lengte: [10, 0.1, 0.4], // relatieve afwijking van het doel (of buiten 15–22 km)
  vorm: [10, 0, 1], // strafpunten voor heen-en-weer en omweg (zie vormStraf)
})

/** Lineair van 1 (bij 'goed') naar 0 (bij 'slecht'); werkt in beide richtingen. */
export function schaal(x, goed, slecht) {
  if (x == null || Number.isNaN(x)) return null
  const t = (x - goed) / (slecht - goed)
  return Math.max(0, Math.min(1, 1 - t))
}

/** Hoe ver ligt km buiten het doel: relatief, 0 binnen de band. Zonder doel de band van de gids (15–22 km). */
export function lengteAfwijking(km, { doelKm = null, rondjeKm = null } = {}) {
  if (rondjeKm) return Math.abs(km / rondjeKm - 1)
  if (doelKm) return km > doelKm ? km / doelKm - 1 : Math.max(0, (doelKm * 0.75 - km) / doelKm) // korter mag, tot 75%
  if (km < 15) return (15 - km) / 15
  if (km > 22) return (km - 22) / 22
  return 0
}

/** Strafpunten 0..1 voor de vorm: heen-en-weer (per 100 m, enkele reis) en een boog boven 1,4× hemelsbreed. */
export function vormStraf(r, { rondje = false } = {}) {
  const grootste = (r.uitstulpingen || []).reduce((a, u) => Math.max(a, u.lengteM), 0)
  let straf = (rondje ? Math.max(0, grootste - 150) : grootste) / 400
  // ronde 12: is de kortste looproute zelf al een grote boog (water), dan telt de boog vanaf die route
  const omweg = r.omwegVermijdbaar ?? r.omwegFactor
  if (!rondje && omweg) straf += Math.max(0, omweg - 1.4) / 0.8
  return Math.min(1, straf)
}

/**
 * De gidsscore van één rapport (kwaliteit.js rapport()).
 * @param {object} r rapport
 * @param {object} o { doelKm, rondjeKm, rondje }
 * @returns {{ versie, score, delen: {naam: {punten, max}}, ontbreekt: string[] }}
 */
export function gidsscore(r, o = {}) {
  const ruw = {
    natuur: r.natuur,
    onverhard: r.verhard,
    bebouwing: r.bebouwd == null ? r.straten : Math.min(1, r.bebouwd + r.straten),
    druk: r.drukKm,
    lengte: o.vrijeLengte ? 0 : lengteAfwijking(r.loopKm ?? r.km, o), // vrijeLengte: A naar B zonder dagdoel (de omweg telt in 'vorm')
    vorm: vormStraf(r, o),
  }
  const delen = {}
  const ontbreekt = []
  let punten = 0
  let max = 0
  for (const [naam, [gewicht, goed, slecht]] of Object.entries(DELEN)) {
    const f = schaal(ruw[naam], goed, slecht)
    if (f == null) { ontbreekt.push(naam); continue }
    delen[naam] = { punten: +(f * gewicht).toFixed(1), max: gewicht }
    punten += f * gewicht
    max += gewicht
  }
  // ontbreekt een deel (geen natuurmaat), dan schalen we naar 100 en zeggen we het erbij
  return { versie: VERSIE, score: max ? +((punten / max) * 100).toFixed(1) : null, delen, ontbreekt }
}
