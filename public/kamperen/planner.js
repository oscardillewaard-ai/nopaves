// Kampeerplanner: van een tocht (model.js) naar voorstellen en etappes (B2 modus 1, B3). Framework-vrij,
// geen DOM: het routeren komt van buiten ('routeer'), zodat dit in Node te testen is met een nep-router en
// later zo naar src/core/ kan.
//
// routeer(punten: [lat, lon][], opties) → Promise<Route>
//   Route { coords: [lat, lon][], km, zacht (0–1), score, stijgen, dalen, stukken: [{ van, tot (m), zacht: bool }],
//           veerM?, water?: [{ soort, coords }], ... }
// opties: { soort: 'basis' | 'etappe', variant: 'kort' | 'standaard' | 'groen', signal, meld }

import * as Geo from './geo.js'
import { kiesSlaapplekken, inCorridor, meldingTekst, STANDAARD } from './etappes.js'
import { datumVanDag } from './model.js'
import { nl } from './opmaak.js'
import { etappeTijd, tempoOpDag } from './tijd.js'
import { loopAs, loopKm, veerKm, vaarMinutenRoute } from './veer.js'

const LANGER_ZOEKEN_KM = 10 // corridor voor een eerlijk alternatief als een etappe niet past
const VOORKEUR = { 'Groene Boekje': 0, Trekkersveld: 0, 'Camping (OSM)': 3 } // gewone campings: minder zeker voor wandelaars met een tentje

/** Aandeel onverhard op een stuk van de basisroute (km), uit de stukken van de analyse. */
export function zachtTussenMaker(stukken) {
  if (!stukken || !stukken.length) return null
  // opgeteld aandeel zacht per meter, voor snelle vragen
  const grenzen = stukken.map((s) => [s.van, s.tot, s.zacht ? 1 : 0])
  return (vanKm, totKm) => {
    const a = vanKm * 1000
    const b = totKm * 1000
    if (b <= a) return 1
    let z = 0
    for (const [v, t, w] of grenzen) {
      if (t <= a || v >= b) continue
      z += w * (Math.min(t, b) - Math.max(v, a))
    }
    return z / (b - a)
  }
}

/** Datums van de nachten (1..n). */
export function nachtDatums(trip, n) {
  return Array.from({ length: n }, (_, k) => datumVanDag(trip.startdatum, k + 1)).filter(Boolean)
}

/**
 * Voorstellen voor een tocht van A naar B in meerdere dagen.
 * @param {object} trip genormaliseerde tocht (model.js)
 * @param {object} ctx { plekken (al gefilterd), routeer, openOp(plek, datum), meld, signal, aantal = 3 }
 * @returns {Promise<{ basis, kandidaten, voorstellen: Array, meldingen: string[] }>}
 */
export async function planVoorstellen(trip, ctx) {
  const meld = ctx.meld || (() => {})
  if (!trip.start || !trip.eind) throw new Error('Kies een start en een eind.')
  meld('Basisroute rekenen')
  const basis = await ctx.routeer([trip.start.coords, trip.eind.coords], { soort: 'basis', signal: ctx.signal, meld })
  const lijn = basis.coords
  const cum = Geo.opgeteld(lijn)
  const lengteKm = cum[cum.length - 1] / 1000
  meld('Slaapplekken langs de route zoeken')
  // Een boot op de basisroute (bv. naar een Waddeneiland) loop je niet: de dagen worden verdeeld over de km
  // lopen. 'as' rekent tussen km langs de route en km lopen; zonder water is alles gelijk.
  const as = loopAs(basis.stukken, lengteKm)
  const naarLoop = as ? as.naarLoop : (x) => x
  const naarRoute = as ? as.naarRoute : (x) => x
  const zachtRoute = zachtTussenMaker(basis.stukken)
  const zachtTussen = zachtRoute && ((a, b) => {
    const ra = naarRoute(a)
    const rb = naarRoute(b)
    return b > a ? Math.min(1, (zachtRoute(ra, rb) * (rb - ra)) / (b - a)) : 1
  })
  const opLoop = (lijst) => lijst.map((k) => ({ ...k, routeKm: k.langsKm, langsKm: naarLoop(k.langsKm) }))
  const metDatum = !!trip.startdatum
  const status = (k, nacht) => (metDatum && ctx.openOp ? ctx.openOp(k.plek, datumVanDag(trip.startdatum, nacht)) : 'onbekend')
  // Met een groene omweg loop je ~ (1 + omweg) × de basisroute: de verdeling over de dagen gebeurt langs de
  // basisroute, de geschatte km per dag tellen de omweg mee (testtocht 3 schatte eerst 88 km en werd 119 km).
  const f = omwegFactor(trip)
  const basisOpties = {
    lengteKm: as ? as.loopKm : lengteKm,
    nachten: trip.kmPerDag ? null : trip.nachten,
    kmPerDag: trip.kmPerDag ? trip.kmPerDag / f : trip.kmPerDag,
    vermoeidheid: trip.vermoeidheid,
    eindIsSlaapplek: false,
    status,
    onbekendToestaan: trip.filters.onbekendToestaan,
    strafOnbekend: metDatum ? STANDAARD.strafOnbekend : 0,
    zachtTussen,
  }
  const aantal = ctx.aantal ?? 3
  const kies = (kandidaten) => {
    const voorstellen = []
    const gebruikt = new Map() // plek-id -> keer gebruikt in eerdere voorstellen
    for (let p = 0; p < aantal + 2 && voorstellen.length < aantal; p++) {
      const r = kiesSlaapplekken({
        ...basisOpties,
        kandidaten,
        voorkeur: (k) => (VOORKEUR[k.plek.categorie] ?? 0) + 12 * (gebruikt.get(k.plek.id) || 0),
      })
      if (!r.ok) break
      const ids = r.stops.map((i) => kandidaten[i].plek.id)
      for (const id of ids) gebruikt.set(id, (gebruikt.get(id) || 0) + 1)
      if (voorstellen.some((v) => v.ids.join() === ids.join())) continue
      voorstellen.push(maakVoorstel(trip, r, kandidaten, ids, { lijn, cum, zachtTussen, ctx, f, opLoop }))
    }
    return voorstellen
  }
  // Te weinig plekken in je zoekstrook (bv. alleen Groene Boekje in Friesland)? Dan zoekt de planner zelf
  // breder, tot 12 km, en zegt dat erbij; de omweg naar zo'n plek telt mee in de dagafstand.
  let kandidaten = []
  let voorstellen = []
  let zoekKm = trip.corridorKm
  for (const km of zoekStroken(trip.corridorKm)) {
    zoekKm = km
    kandidaten = opLoop(inCorridor(ctx.plekken, lijn, Geo.opLijn, cum, km))
    voorstellen = kies(kandidaten)
    if (voorstellen.length) break
  }
  const veer = as ? as.veerKm : 0
  if (!voorstellen.length) return { basis, lengteKm, veerKm: veer, kandidaten, zoekKm, voorstellen: [], meldingen: [meldingGeen(trip, kandidaten, zoekKm)] }
  return { basis, lengteKm, veerKm: veer, kandidaten, zoekKm, voorstellen, meldingen: [] }
}

/** De zoekstroken die de planner probeert: eerst die van de tocht, dan breder tot 12 km. */
export function zoekStroken(corridorKm) {
  return [corridorKm, ...ZOEK_BREDER.filter((km) => km > corridorKm)]
}
const ZOEK_BREDER = [5, 8, 12]

function meldingGeen(trip, kandidaten, zoekKm) {
  if (!kandidaten.length) return `Geen slaapplek binnen ${km(zoekKm)} km van de route met deze filters. Zet meer soorten slaapplekken aan of kies een andere route.`
  if (trip.nachten && kandidaten.length < trip.nachten) {
    return `Voor ${trip.nachten} nachten heb je ${trip.nachten} verschillende slaapplekken nodig; tot ${km(zoekKm)} km van de route liggen er ${kandidaten.length} die door je filters komen. Zet meer soorten slaapplekken aan, kies minder nachten of een andere route.`
  }
  return trip.filters.onbekendToestaan
    ? 'Geen combinatie van slaapplekken die op je data open is. Kies andere data of een ander aantal nachten.'
    : 'Geen combinatie van slaapplekken die zeker open is op je data. Zet "onbekend toestaan" aan of kies andere data.'
}

const km = (x) => nl(x, x % 1 ? 1 : 0)

/** Hoeveel langer je loopt dan de basisroute door de groene omweg (alleen van A naar B). */
export function omwegFactor(trip) {
  return trip.modus === 'ab' && trip.omweg > 0 ? 1 + trip.omweg : 1
}

function maakVoorstel(trip, r, kandidaten, ids, { lijn, cum, zachtTussen, ctx, f = 1, opLoop = (x) => x }) {
  const etappes = r.etappes.map((e, i) => {
    const naar = e.naar >= 0 ? kandidaten[e.naar] : null
    const datum = datumVanDag(trip.startdatum, i + 1)
    return {
      dag: e.dag,
      datum,
      vanKm: e.vanKm,
      totKm: e.totKm,
      kmGeschat: e.km * f,
      doel: e.doel * f,
      zachtGeschat: zachtTussen ? zachtTussen(e.vanKm, e.totKm) : null,
      slaapplek: naar ? naar.plek : null,
      dwarsKm: naar ? naar.dwarsKm : 0,
      status: e.status,
    }
  })
  const meldingen = r.meldingen.map((m) => {
    const alt = alternatiefVoor(m, r, ctx.plekken, lijn, cum, opLoop)
    return meldingTekst({ ...m, km: m.km * f, doel: m.doel * f }, alt && { ...alt, km: alt.km * f })
  })
  return { ids, etappes, kosten: r.kosten, meldingen }
}

/** Het beste alternatief buiten de corridor voor een etappe die niet past (zie meldingTekst). */
export function alternatiefVoor(m, r, plekken, lijn, cum, opLoop = (x) => x) {
  const e = r.etappes[m.dag - 1]
  if (!e || m.soort !== 'te lang') return null
  const wijd = opLoop(inCorridor(plekken, lijn, Geo.opLijn, cum, LANGER_ZOEKEN_KM))
  let beste = null
  for (const k of wijd) {
    if (k.langsKm <= e.vanKm + STANDAARD.minStapKm || k.langsKm >= e.totKm) continue
    const km = k.langsKm - e.vanKm + STANDAARD.omwegFactor * k.dwarsKm
    const afw = Math.abs(km - m.doel)
    if (!beste || afw < beste.afw) beste = { naam: k.plek.naam, km, afw, plek: k.plek }
  }
  return beste && beste.km < m.km ? beste : null
}

/**
 * Een voorstel uitrekenen: elke etappe opnieuw routeren VIA de gekozen slaapplekken (B3), met tijd uit het
 * eigen tempo. 'vanaf' en 'tot' (dagnummers) beperken het rekenen, bv. na het wisselen van een slaapplek
 * alleen de etappe ervoor en erna. Geeft een nieuwe lijst etappes (de oude blijven onveranderd).
 * Een etappe met 'via' (lus) gaat langs die tussenpunten; lukt dat niet, dan zonder. Een etappe met
 * 'rondje' (vaste camping) wordt een rondje vanaf de slaapplek. Variant 'groen' = een groene omweg (B5).
 */
export async function rekenEtappes(trip, etappes, ctx, { vanaf = 1, tot = Infinity } = {}) {
  const meld = ctx.meld || (() => {})
  const uit = []
  for (const [i, e] of etappes.entries()) {
    const dag = i + 1
    const vorige = etappes[i - 1]
    const van = e.rondje && e.slaapplek ? { naam: e.slaapplek.naam, coords: e.slaapplek.coords }
      : i === 0 ? trip.start : { naam: vorige.slaapplek.naam, coords: vorige.slaapplek.coords }
    const naar = e.slaapplek ? { naam: e.slaapplek.naam, coords: e.slaapplek.coords } : trip.eind
    const nieuw = { ...e, dag, datum: datumVanDag(trip.startdatum, dag), van, naar }
    if (e.rust) {
      Object.assign(nieuw, { route: null, km: 0, tijd: { minuten: 0 } })
    } else if (dag >= vanaf && dag <= tot) {
      meld(`Dag ${dag}: route rekenen`)
      const v = e.variant || 'standaard'
      let route
      if (e.rondje) {
        const lijst = await rondjes(trip, e, ctx)
        const k = e.keuze ?? i
        route = lijst[k % lijst.length]
        if (k >= lijst.length) route = { ...route, meldingen: [...(route.meldingen || []), `Er ${lijst.length === 1 ? 'is maar één rondje' : `zijn maar ${lijst.length} rondjes`} van deze lengte gevonden: dit rondje loop je vaker.`] }
      } else {
        const punten = [van.coords, ...(e.via || []), naar.coords]
        const anders = v === 'anders'
        route = await routeerVia(ctx, punten, { soort: 'etappe', variant: v === 'kort' ? 'kort' : 'standaard', alternatieven: anders ? 3 : 1, signal: ctx.signal, meld })
        if (anders) route = (route.andere && route.andere[e.keuze || 0]) || route
        if (v === 'groen') route = await groeneOmweg(van.coords, naar.coords, route, trip.omweg || 0.5, ctx)
      }
      Object.assign(nieuw, { route, km: route.km, varianten: { ...(e.varianten || {}), [v]: route } })
    }
    if (nieuw.route) nieuw.tijd = dagTijd(trip, dag, nieuw.route)
    uit.push(nieuw)
  }
  return uit
}

/** De tijd voor dag 'dag' over deze route: lopen in je eigen tempo, plus varen en wachten (veer.js). */
export function dagTijd(trip, dag, route) {
  const minPerKm = tempoOpDag(trip.tempo.minPerKm, dag, 0)
  return etappeTijd({ km: route.km, stijgen: route.stijgen || 0, veerKm: veerKm(route), vaarMin: vaarMinutenRoute(route) }, { ...trip.tempo, minPerKm })
}

/** Routeren langs tussenpunten; lukt dat niet (bv. een tussenpunt in het water), dan zonder. */
async function routeerVia(ctx, punten, opties) {
  if (punten.length <= 2) return ctx.routeer(punten, opties)
  try {
    return await ctx.routeer(punten, opties)
  } catch (fout) {
    if (opties.signal && opties.signal.aborted) throw fout
    const r = await ctx.routeer([punten[0], punten[punten.length - 1]], opties)
    return { ...r, meldingen: [...(r.meldingen || []), 'Niet via het tussenpunt van de lus: daar was geen pad.'] }
  }
}

// rondjes per routeer-functie en per camping en afstand: één keer rekenen voor alle dagen
const RONDJES = new WeakMap()
async function rondjes(trip, e, ctx) {
  if (!RONDJES.has(ctx.routeer)) RONDJES.set(ctx.routeer, new Map())
  const cache = RONDJES.get(ctx.routeer)
  const km = e.doel || trip.dagKm
  const sleutel = `${e.slaapplek.coords.join()}|${km}`
  if (!cache.has(sleutel)) {
    const aantal = Math.min(4, Math.max(2, etappesMetRondje(trip)))
    const vraag = (x) => ctx.routeer([e.slaapplek.coords], { soort: 'rondje', rondjeKm: x, alternatieven: aantal, signal: ctx.signal, meld: ctx.meld })
    const p = vraag(km).then(async (r) => {
      const lijst = [r, ...(r.andere || [])]
      if (lijst.length >= aantal) return lijst
      // te weinig verschillende rondjes: nog één keer, 15% langer, en alleen wat echt anders is erbij
      try {
        const r2 = await vraag(km * 1.15)
        for (const x of [r2, ...(r2.andere || [])]) {
          if (lijst.length < aantal && lijst.every((y) => Geo.gedeeld(y.coords, x.coords) < 0.7)) lijst.push(x)
        }
      } catch (fout) {
        if (ctx.signal && ctx.signal.aborted) throw fout
      }
      return lijst
    })
    cache.set(sleutel, p)
    p.catch(() => cache.delete(sleutel))
  }
  return cache.get(sleutel)
}
const etappesMetRondje = (trip) => (trip.etappes || []).filter((x) => x.rondje).length || trip.nachten || 1

/**
 * Groene omweg (B5): een route van a naar b die 'factor' langer is dan de gewone (0,5 = +50%), via een
 * tussenpunt links of rechts van de rechte lijn; de kandidaat met het meeste onverhard en de lengte het dichtst
 * bij het doel wint. Lukt het niet, dan de gewone route met een melding.
 */
export async function groeneOmweg(a, b, basis, factor, ctx) {
  const d = Geo.afstand(a, b)
  if (d < 500 || !(factor > 0)) return basis
  // met een boot of pont rekent de omweg met de overtocht mee en ligt een punt opzij al snel in het water
  if (veerKm(basis) > 0) return { ...basis, meldingen: [...(basis.meldingen || []), 'Geen groene omweg op een dag met een boot of pont; dit is de gewone route.'] }
  const f = Math.max(1.1, (basis.km * 1000) / d)
  const doelKm = basis.km * (1 + factor)
  const h = Math.sqrt(Math.max(0, ((doelKm * 1000) / (2 * f)) ** 2 - (d / 2) ** 2))
  const midden = Geo.puntLangs([a, b], d / 2)
  const peil = Geo.peiling(a, b)
  let beste = null
  for (const kant of [90, -90]) {
    const via = Geo.verplaats(midden, peil + kant, h)
    let r
    try {
      r = await ctx.routeer([a, via, b], { soort: 'etappe', variant: 'standaard', signal: ctx.signal, meld: ctx.meld })
    } catch (fout) {
      if (ctx.signal && ctx.signal.aborted) throw fout
      continue
    }
    const dubbel = Geo.overlapAandeel([r.coords]).aandeel
    const score = (r.zacht || 0) - Math.abs(r.km - doelKm) / doelKm - 2 * dubbel
    if (!beste || score > beste.score) beste = { r: { ...r, omweg: { doelKm, via, dubbel } }, score }
  }
  if (!beste || (beste.r.zacht || 0) < (basis.zacht || 0) - 0.05) {
    return { ...basis, meldingen: [...(basis.meldingen || []), `Geen groene omweg gevonden die meer onverhard heeft; dit is de gewone route.`] }
  }
  return beste.r
}

/**
 * Drie varianten van één dag naast elkaar (B4): zo onverhard mogelijk, zo kort mogelijk en een groene omweg,
 * met hoeveel ze verschillen van de eerste. Verschilt een variant minder dan 'afwijkingVariant' (30%), dan
 * zoeken we bij de router een ander alternatief; is er geen, dan zeggen we eerlijk hoeveel ze op elkaar lijken.
 * @returns {Promise<Array<{ variant, route, verschil (0–1), genoeg: bool }>>}
 */
export async function variantenVan(trip, e, ctx) {
  const punten = [e.van.coords, ...(e.via || []), e.naar.coords]
  const opties = (variant, extra = {}) => ({ soort: 'etappe', variant, signal: ctx.signal, meld: ctx.meld, ...extra })
  const standaard = (e.varianten && e.varianten.standaard) || await routeerVia(ctx, punten, opties('standaard'))
  const kort = (e.varianten && e.varianten.kort) || await routeerVia(ctx, punten, opties('kort'))
  const groen = (e.varianten && e.varianten.groen) || await groeneOmweg(e.van.coords, e.naar.coords, standaard, trip.omweg || 0.5, ctx)
  const grens = trip.afwijkingVariant ?? 0.3
  const verschil = (r) => 1 - Math.max(Geo.gedeeld(standaard.coords, r.coords), Geo.gedeeld(r.coords, standaard.coords))
  let andere = null // alternatieven van de router, alleen als een variant te veel op de eerste lijkt
  const uit = [{ variant: 'standaard', route: standaard, verschil: 0, genoeg: true }]
  for (const [variant, r] of [['kort', kort], ['groen', groen]]) {
    const v = verschil(r)
    if (v >= grens) { uit.push({ variant, route: r, verschil: v, genoeg: true }); continue }
    if (!andere) andere = (await routeerVia(ctx, punten, opties('standaard', { alternatieven: 3 }))).andere || []
    const k = andere.findIndex((a, j) => verschil(a) >= grens && !uit.some((u) => u.variant === 'anders' && u.keuze === j))
    if (k >= 0) uit.push({ variant: 'anders', keuze: k, inPlaatsVan: variant, route: andere[k], verschil: verschil(andere[k]), genoeg: true })
    else uit.push({ variant, route: r, verschil: v, genoeg: false })
  }
  return uit
}

/** Hoeveel van de hele tocht loop je dubbel (lus en vaste camping)? */
export function overlapTocht(etappes) {
  return Geo.overlapAandeel(etappes.filter((e) => e.route).map((e) => e.route.coords))
}

/** Totalen van een tocht. */
export function totalen(etappes) {
  let km = 0
  let veer = 0
  let stijgen = 0
  let dalen = 0
  let min = 0
  let zachtM = 0
  for (const e of etappes) {
    if (!e.route) continue
    km += loopKm(e.route) // km lopen: een boot telt niet mee
    veer += veerKm(e.route)
    stijgen += e.route.stijgen || 0
    dalen += e.route.dalen || 0
    min += e.tijd ? e.tijd.minuten : 0
    zachtM += (e.route.zacht || 0) * e.route.km
  }
  return { km, veerKm: veer, stijgen, dalen, minuten: min, zacht: km ? Math.min(1, zachtM / km) : 0, dagen: etappes.length, nachten: etappes.filter((e) => e.slaapplek).length }
}
