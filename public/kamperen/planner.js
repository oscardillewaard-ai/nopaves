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
import { kandidatenIn, kiesReeks, REEKS } from './reeks.js'
import * as Q from './kwaliteit.js'
import { lijnMaat } from './natuur.js'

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
  const basis = await routeerGecached(ctx, [trip.start.coords, trip.eind.coords], { soort: 'basis', signal: ctx.signal, meld })
  // Met een boot of pont (Waddeneilanden) blijft de verdeling langs de basisroute: daar ligt de volgorde vast
  // en telt de overtocht niet als lopen (veer.js). Anders (ook met een pontje van een paar honderd meter) kiezen we de nachten op de kaart (reeks.js).
  if (veerKm(basis) > 1) return planLangsBasis(trip, ctx, basis) // een pontje over een beek of kanaal telt niet
  return planOpKaart(trip, ctx, basis)
}

/** Hoeveel je per dag ongeveer wilt lopen bij een vast aantal nachten (km). */
export function dagDoelAB(trip) {
  return trip.aanvullen === false ? 0 : trip.dagKm || 0
}

// Bebouwing per dag (aandeel 0..1): een beetje (een dorp door) telt licht, een dag die voor een groot deel door een
// woonwijk of over een bedrijventerrein gaat telt zwaar (de routegids: "zo weinig mogelijk bewoonde wereld"). Zonder
// die knik won in de testset een dag van 21% bebouwing door Tilburg-West net van een dag door de bossen.
export const bebouwdKosten = (b) => 12 * b + 40 * Math.max(0, b - 0.1)
const MAX_ROUTES_VOORSTEL = 24 // zoveel dagen rekent de planner hooguit echt uit bij het kiezen (snelheid)
const REK = 1.6 // een dag mag met een groene omweg tot 1,6 × de directe route worden aangevuld (zie aanvullen)

/**
 * Voorstellen door de nachten op de kaart te kiezen (Ronde 2, R1c): eerst met een schatting, dan de dagen van de
 * beste voorstellen echt routeren, en opnieuw kiezen met de echte lengtes en de kwaliteit van die routes, tot de
 * keuze niet meer verandert (hooguit drie rondes, hooguit MAX_ROUTES_VOORSTEL routes).
 */
async function planOpKaart(trip, ctx, basis) {
  const meld = ctx.meld || (() => {})
  const metDatum = !!trip.startdatum
  const status = (k, nacht) => (metDatum && ctx.openOp ? ctx.openOp(k.plek, datumVanDag(trip.startdatum, nacht)) : 'onbekend')
  const f = omwegFactor(trip)
  const n = trip.kmPerDag ? null : trip.nachten
  const basisKm = basis.km
  const totaalKm = n != null ? Math.max(basisKm * f, (n + 1) * dagDoelAB(trip) * 0.95) : basisKm * f
  const rek = trip.aanvullen === false ? 1 : REK
  const echt = new Map() // 'idA>idB' → { km, route, rapport }
  const id = (k) => (k.start ? 'start' : k.eind ? 'eind' : k.plek.id)
  const sleutel = (knopen, a, b) => `${id(knopen[a])}>${id(knopen[b])}`
  const aantal = ctx.aantal ?? 3
  let routes = 0
  let zoekKm = trip.corridorKm
  let kandidaten = []
  const kies = (gebruiktStraf = 12) => {
    const voorstellen = []
    const gebruikt = new Map()
    for (let p = 0; p < aantal + 2 && voorstellen.length < aantal; p++) {
      const r = kiesReeks({
        start: trip.start.coords,
        eind: trip.eind.coords,
        kandidaten,
        nachten: n,
        kmPerDag: trip.kmPerDag ? trip.kmPerDag : null,
        totaalKm,
        vermoeidheid: trip.vermoeidheid,
        status,
        onbekendToestaan: trip.filters.onbekendToestaan,
        strafOnbekend: metDatum ? REEKS.strafOnbekend : 0,
        km: (a, b, knopen) => {
          const e = echt.get(sleutel(knopen, a, b))
          return e ? loopKm(e.route) : REEKS.factor * f * Geo.afstand(knopen[a].coords, knopen[b].coords) / 1000
        },
        rek,
        extra: (a, b, knopen) => {
          const e = echt.get(sleutel(knopen, a, b))
          // onbekend: tijdens het zoeken zo duur als een gemiddelde echte route (dan rekent de planner hem uit); bij
          // de laatste keuze duur, zodat een voorstel met alleen bekende dagen wint boven een gok
          if (!e) {
            if (pessimistisch) return 14
            // nog niet gerouteerd: een schatting uit de rechte lijn (natuur en bebouwing uit de kaarttegels), zodat
            // de planner eerst de dagen uitrekent die door het bos gaan en niet door een stad
            if (!raster) return 4
            const lm = lijnSchat(knopen[a].coords, knopen[b].coords)
            return 2 + 6 * (1 - lm.natuur) + bebouwdKosten(lm.bebouwd)
          }
          // de echte route telt mee: onverhard (de routegids: "onverhard waar het kan"), weinig straten en drukke
          // wegen ("zo weinig mogelijk bewoonde wereld"), en geen fouten uit het kwaliteitsrapport
          const r = e.rapport
          // en natuur (de routegids: "zoveel mogelijk natuur"; kamperen/natuur.js); onbekend telt als half
          const natuur = r.natuur ?? 0.5
          return 8 * (1 - (e.route.zacht || 0)) + 10 * (r.straten || 0) + 4 * (r.drukKm || 0) + 6 * (1 - natuur) + bebouwdKosten(r.bebouwd || 0) + 25 * r.fouten.filter((x) => x.code !== 'te lang' && x.code !== 'omweg').length
        },
        voorkeur: (k) => (VOORKEUR[k.plek.categorie] ?? 0) + 12 * (gebruikt.get(k.plek.id) || 0) * (gebruiktStraf / 12),
      })
      if (!r.ok) break
      const ids = r.stops.map((i) => kandidaten[i].plek.id)
      for (const x of ids) gebruikt.set(x, (gebruikt.get(x) || 0) + 1)
      if (voorstellen.some((v) => v.ids.join() === ids.join())) continue
      voorstellen.push({ r, ids })
    }
    return voorstellen
  }
  let pessimistisch = false
  // Ronde 2 (R5): natuur en bebouwing langs de rechte lijn tussen twee plekken, vóór het routeren
  let raster = null
  if (typeof ctx.natuurRaster === 'function') {
    try {
      raster = await ctx.natuurRaster(Geo.omhullende([trip.start.coords, trip.eind.coords], Math.max(5000, (totaalKm * 1000) / 4)))
    } catch (fout) {
      if (ctx.signal && ctx.signal.aborted) throw fout
    }
  }
  const lijnCache = new Map()
  const lijnSchat = (a, b) => {
    const k = `${a.join()}>${b.join()}`
    if (!lijnCache.has(k)) lijnCache.set(k, lijnMaat(a, b, raster))
    return lijnCache.get(k)
  }
  const rekenDagen = async (lijst) => {
    let nieuw = 0
    for (const { r } of lijst) {
      for (const e of r.etappes) {
        const k = sleutel(r.knopen, e.knoopVan, e.knoopNaar)
        if (echt.has(k) || routes >= MAX_ROUTES_VOORSTEL) continue
        if (ctx.signal && ctx.signal.aborted) throw new DOMException('Afgebroken', 'AbortError')
        meld(`Echte route rekenen: ${r.knopen[e.knoopVan].start ? trip.start.naam || 'start' : r.knopen[e.knoopVan].plek.naam} → ${r.knopen[e.knoopNaar].eind ? trip.eind.naam || 'eind' : r.knopen[e.knoopNaar].plek.naam}`)
        routes++
        try {
          const route = await metNatuur(ctx, await routeerGecached(ctx, [r.knopen[e.knoopVan].coords, r.knopen[e.knoopNaar].coords], { soort: 'etappe', variant: 'standaard', signal: ctx.signal, meld }))
          echt.set(k, { route, rapport: Q.rapport(route, { van: r.knopen[e.knoopVan].coords, naar: r.knopen[e.knoopNaar].coords }) })
          nieuw++
        } catch (fout) {
          if (ctx.signal && ctx.signal.aborted) throw fout
          // geen route tussen deze twee: onmogelijk maken
          echt.set(k, { route: { km: Infinity, zacht: 0, coords: [], stukken: [] }, rapport: { fouten: [{ code: 'geen' }], waarschuwingen: [] } })
        }
      }
    }
    return nieuw
  }
  let gekozen = []
  for (const km of zoekStroken(trip.corridorKm)) {
    zoekKm = km
    kandidaten = kandidatenIn(ctx.plekken, { start: trip.start.coords, eind: trip.eind.coords, totaalKm, corridorKm: km, factor: REEKS.factor * f })
    meld('Slaapplekken kiezen')
    gekozen = kies()
    if (gekozen.length) break
  }
  if (!gekozen.length) {
    const opLijn = inCorridor(ctx.plekken, basis.coords, Geo.opLijn, Geo.opgeteld(basis.coords), zoekKm)
    return { opKaart: true, basis, lengteKm: basisKm, veerKm: 0, kandidaten: opLijn, zoekKm, voorstellen: [], meldingen: [meldingGeen(trip, kandidaten, zoekKm)] }
  }
  for (let ronde = 0; ronde < 3; ronde++) {
    const nieuw = await rekenDagen(gekozen)
    if (!nieuw) break
    gekozen = kies()
  }
  // laatste keuze: wat nog onbekend is telt als duur. Zo komt er geen dag in een voorstel die pas na het kiezen
  // gerekend werd en dan door een stad blijkt te lopen (Brabant, dag 2 door Tilburg-West).
  pessimistisch = true
  gekozen = kies()
  await rekenDagen(gekozen) // de laatste keuze helemaal echt, zodat de voorstellen echte cijfers tonen
  const voorstellen = gekozen.map(({ r, ids }) => voorstelOpKaart(trip, r, kandidaten, ids, { echt, sleutel, f, ctx }))
  return { opKaart: true, basis, lengteKm: basisKm, veerKm: 0, kandidaten, zoekKm, voorstellen, meldingen: [], routesGerekend: routes }
}

/**
 * Wat je op een dag ongeveer loopt, uit de directe route: met een groene omweg (f > 1) of aanvullen tot je
 * dagafstand wordt de dag langer, maar nooit langer dan het doel (groeneOmweg, aanvullen).
 */
export function verwachtKm(trip, direct, doel, f = omwegFactor(trip)) {
  if (!doel || !Number.isFinite(direct)) return direct
  if (f > 1) return direct >= doel * 0.9 ? direct : Math.min(direct * f, doel)
  if (trip.modus === 'ab' && trip.aanvullen !== false && direct < doel * 0.8) return Math.min(doel, direct * REK)
  return direct
}

function voorstelOpKaart(trip, r, kandidaten, ids, { echt, sleutel, f }) {
  const etappes = r.etappes.map((e, i) => {
    const naar = e.naar >= 0 ? kandidaten[e.naar] : null
    const x = echt.get(sleutel(r.knopen, e.knoopVan, e.knoopNaar))
    const route = x && Number.isFinite(x.route.km) ? x.route : null
    return {
      dag: e.dag,
      datum: datumVanDag(trip.startdatum, i + 1),
      kmGeschat: verwachtKm(trip, route ? loopKm(route) : e.km, e.doel, f),
      kmDirect: route ? loopKm(route) : null,
      echt: !!route,
      doel: e.doel,
      zachtGeschat: route ? route.zacht : null,
      slaapplek: naar ? naar.plek : null,
      dwarsKm: naar ? naar.dwarsKm : 0,
      status: e.status,
      route,
      kwaliteit: x ? x.rapport : null,
    }
  })
  const meldingen = []
  for (const [i, e] of etappes.entries()) {
    const kort = e.kmGeschat < e.doel * (1 - STANDAARD.teLang) && i < etappes.length - 1
    if (e.kmGeschat > e.doel * (1 + STANDAARD.teLang)) meldingen.push(meldingTekst({ soort: 'te lang', dag: i + 1, km: e.kmGeschat, doel: e.doel }))
    else if (kort) meldingen.push(meldingTekst({ soort: 'te kort', dag: i + 1, km: e.kmGeschat, doel: e.doel }))
  }
  return { ids, etappes, kosten: r.kosten, meldingen, f }
}

/** De oude verdeling langs de basisroute; nog gebruikt voor tochten met een boot of pont. */
async function planLangsBasis(trip, ctx, basis) {
  const meld = ctx.meld || (() => {})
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
        if (v === 'groen') route = await groeneOmweg(van.coords, naar.coords, route, trip.omweg || 0.5, ctx, { doelKm: e.doel || null })
        else if (v === 'standaard' && !(e.via && e.via.length) && moetAanvullen(trip, route, e.doel)) route = await aanvullen(van.coords, naar.coords, route, e.doel, ctx)
        if (v === 'standaard' && !(e.via && e.via.length) && !route.aangevuld && trip.modus === 'ab') route = await natuurlijker(van.coords, naar.coords, route, e.doel, ctx)
      }
      route = await metNatuur(ctx, route)
      route = { ...route, kwaliteit: Q.rapport(route, { van: van.coords, naar: naar.coords, via: e.via, doelKm: e.doel || null, groen: v === 'groen' || !!route.aangevuld, omweg: route.aangevuld ? REK - 1 : trip.omweg || 0.5, rondje: !!e.rondje }) }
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

// Eén keer rekenen per vraag: de planner rekent dagen al uit bij het kiezen van de voorstellen, en uitwerken,
// varianten en verslepen vragen vaak dezelfde route nog eens. Per routeer-functie, zodat tests los staan.
const ROUTES = new WeakMap()
const rondPunt = ([la, lo]) => `${la.toFixed(5)},${lo.toFixed(5)}`
/**
 * Ronde 2 (R5): de natuurmaat aan een route hangen (route.natuur, zie natuur.js), als de context een
 * ctx.natuur(coords) heeft (de app en de routecheck wel, unit-tests niet). Eén keer per route; mislukt het,
 * dan null en rekent de planner zonder.
 */
export async function metNatuur(ctx, route) {
  if (!route || !ctx || typeof ctx.natuur !== 'function' || route.natuur !== undefined || !route.coords || route.coords.length < 2) return route
  let natuur = null
  try {
    natuur = await ctx.natuur(route.coords)
  } catch (fout) {
    if (ctx.signal && ctx.signal.aborted) throw fout
  }
  route.natuur = natuur
  return route
}

/** routeer() met een geheugen voor geslaagde routes (zelfde punten en opties = zelfde route). */
export function routeerGecached(ctx, punten, opties = {}) {
  if (!ROUTES.has(ctx.routeer)) ROUTES.set(ctx.routeer, new Map())
  const cache = ROUTES.get(ctx.routeer)
  const sleutel = `${punten.map(rondPunt).join(';')}|${opties.variant || 'standaard'}|${opties.alternatieven || 1}|${opties.rondjeKm || ''}`
  // een belofte die onder een inmiddels afgebroken signaal loopt, faalt straks met AbortError: niet hergebruiken
  const oud = cache.get(sleutel)
  if (!oud || (oud.signal && oud.signal.aborted)) {
    const p = ctx.routeer(punten, opties)
    const item = { p, signal: opties.signal || null }
    cache.set(sleutel, item)
    p.catch(() => { if (cache.get(sleutel) === item) cache.delete(sleutel) })
    return p
  }
  return oud.p
}

/** Routeren langs tussenpunten; lukt dat niet (bv. een tussenpunt in het water), dan zonder. Een uitstulping
 * bij een tussenpunt (heen en weer over hetzelfde pad) wordt weggehaald (zonderUitstulping). */
async function routeerVia(ctx, punten, opties) {
  if (punten.length <= 2) return routeerGecached(ctx, punten, opties)
  try {
    const r = await routeerGecached(ctx, punten, opties)
    return await zonderUitstulping(r, punten, ctx, opties)
  } catch (fout) {
    if (opties.signal && opties.signal.aborted) throw fout
    const r = await routeerGecached(ctx, [punten[0], punten[punten.length - 1]], opties)
    return { ...r, meldingen: [...(r.meldingen || []), 'Niet via het tussenpunt van de lus: daar was geen pad.'] }
  }
}

/**
 * Uitstulpingen weghalen (Ronde 2, R1a oorzaak 1): ligt een tussenpunt op een doodlopend pad of naast de
 * doorgaande weg, dan loopt de route erheen en via hetzelfde pad terug. Het tussenpunt schuift dan naar de plek
 * waar de uitstulping begint (de splitsing), en we routeren één keer opnieuw. De nieuwe route wint alleen als
 * hij minder heen en weer loopt.
 */
export async function zonderUitstulping(route, punten, ctx, opties = {}) {
  if (!route || punten.length <= 2 || !route.coords || route.coords.length < 3) return route
  const voor = Q.uitstulpingen(route.coords)
  if (!voor.uitstulpingen.length) return route
  const nieuw = punten.slice()
  let veranderd = false
  for (let k = 1; k < punten.length - 1; k++) {
    const u = voor.uitstulpingen.find((x) => Geo.afstand(x.keerpunt, punten[k]) < Math.max(250, x.lengteM))
    if (!u) continue
    nieuw[k] = Geo.puntLangs(route.coords, Math.max(0, u.vanM - 15))
    veranderd = true
  }
  if (!veranderd) return route
  try {
    const r2 = await routeerGecached(ctx, nieuw, opties)
    const na = Q.uitstulpingen(r2.coords)
    const som = (x) => x.uitstulpingen.reduce((a, u) => a + u.lengteM, 0)
    if (som(na) < som(voor)) return { ...r2, viaVerschoven: nieuw.slice(1, -1) }
  } catch (fout) {
    if (opties.signal && opties.signal.aborted) throw fout
  }
  return route
}

// rondjes per routeer-functie en per camping en afstand: één keer rekenen voor alle dagen
const RONDJES = new WeakMap()
async function rondjes(trip, e, ctx) {
  if (!RONDJES.has(ctx.routeer)) RONDJES.set(ctx.routeer, new Map())
  const cache = RONDJES.get(ctx.routeer)
  const km = e.doel || trip.dagKm
  const sleutel = `${e.slaapplek.coords.join()}|${km}`
  const oud = cache.get(sleutel)
  if (oud && oud.signal && oud.signal.aborted) cache.delete(sleutel) // zie routeerGecached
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
    const item = { p, signal: ctx.signal || null }
    cache.set(sleutel, item)
    p.catch(() => { if (cache.get(sleutel) === item) cache.delete(sleutel) })
  }
  return cache.get(sleutel).p
}
const etappesMetRondje = (trip) => (trip.etappes || []).filter((x) => x.rondje).length || trip.nachten || 1

/** Is de directe route van deze dag veel korter dan je dagafstand? Dan vult de planner hem aan met een groene omweg. */
export function moetAanvullen(trip, route, doelKm) {
  return trip.modus === 'ab' && trip.aanvullen !== false && doelKm > 0 && route && route.km < doelKm * 0.8 && veerKm(route) === 0
}

/** Een te korte dag aanvullen tot ~je dagafstand met een groene omweg (hooguit 1,6 × de directe route). */
export async function aanvullen(a, b, route, doelKm, ctx) {
  const doel = Math.min(doelKm, route.km * REK)
  const r = await groeneOmweg(a, b, route, doel / route.km - 1, ctx, { doelKm: doel, stil: true })
  return r === route || r.km <= route.km * 1.05 ? route : { ...r, aangevuld: true, meldingen: [...(r.meldingen || []), `Aangevuld met een groene omweg tot ongeveer je dagafstand (direct is ${nl(route.km, 1)} km).`] }
}

/**
 * Tussenpunten midden in natuurgebieden langs een dag (natuur.js, gebieden()): per gebied het punt dat binnen de
 * ellips van het doel valt en die het best vult, de grootste gebieden eerst, hooguit vier.
 */
async function gebiedPunten(a, b, doelKm, f, ctx) {
  if (typeof ctx.natuurRaster !== 'function') return []
  let raster = null
  try {
    raster = await ctx.natuurRaster(Geo.omhullende([a, b], Math.max(2000, (doelKm * 1000) / 3)))
  } catch (fout) {
    if (ctx.signal && ctx.signal.aborted) throw fout
  }
  const d = Geo.afstand(a, b)
  const max = (doelKm * 1000) / f
  const punten = []
  const somVan = (p) => Geo.afstand(a, p) + Geo.afstand(p, b)
  const midden = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  for (const g of (raster && raster.gebieden ? raster.gebieden() : [])) {
    const lijst = []
    for (const p0 of g.punten) {
      let p = p0
      // ligt het punt te ver weg, schuif het dan naar het midden van de dag tot de omweg past, zolang het in de
      // natuur blijft (dan loop je wel door het gebied, maar niet tot het verste puntje)
      if (somVan(p) > max) {
        let lo = 0
        let hi = 1
        for (let k = 0; k < 20; k++) {
          const t = (lo + hi) / 2
          if (somVan([p0[0] + (midden[0] - p0[0]) * t, p0[1] + (midden[1] - p0[1]) * t]) > 0.97 * max) lo = t
          else hi = t
        }
        p = [p0[0] + (midden[0] - p0[0]) * hi, p0[1] + (midden[1] - p0[1]) * hi]
        if (raster.soort(p) !== 'natuur') continue
      }
      const som = somVan(p)
      if (som > max || som < d * 1.02) continue
      lijst.push({ p, som })
    }
    // twee per gebied: een kortere en een die de omweg vult (de paden in een natuurgebied kronkelen, dus de
    // lengte langs de weg is vooraf niet precies te zeggen)
    const bij = (doel) => lijst.reduce((x, y) => (!x || Math.abs(y.som - doel) < Math.abs(x.som - doel) ? y : x), null)
    const kies = [bij(0.8 * max), bij(0.97 * max)].filter((x, i, arr) => x && arr.indexOf(x) === i)
    for (const x of kies) punten.push(x.p)
    if (punten.length >= 6) break
  }
  return punten
}

/** Paren tussenpunten in twee verschillende natuurgebieden langs een dag (zie gebiedPunten), hooguit zes. */
async function gebiedParen(a, b, doelKm, f, ctx) {
  if (typeof ctx.natuurRaster !== 'function') return []
  let raster = null
  try {
    raster = await ctx.natuurRaster(Geo.omhullende([a, b], Math.max(2000, (doelKm * 1000) / 3)))
  } catch (fout) {
    if (ctx.signal && ctx.signal.aborted) throw fout
  }
  if (!raster || !raster.gebieden) return []
  const max = ((doelKm * 1000) / f) * 1.1
  const langs = (p) => Geo.afstand(a, p) / (Geo.afstand(a, p) + Geo.afstand(p, b))
  const gebieden = raster.gebieden().slice(0, 8)
  const paren = []
  for (let i = 0; i < gebieden.length; i++) {
    for (let j = i + 1; j < gebieden.length; j++) {
      let beste = null
      for (const p of gebieden[i].punten) {
        for (const q of gebieden[j].punten) {
          const [x, y] = langs(p) <= langs(q) ? [p, q] : [q, p]
          if (Geo.afstand(x, y) < 1500) continue
          const som = Geo.afstand(a, x) + Geo.afstand(x, y) + Geo.afstand(y, b)
          if (som > max) continue
          if (!beste || som < beste.som) beste = { via: [x, y], som, km2: gebieden[i].km2 + gebieden[j].km2 }
        }
      }
      if (beste) paren.push(beste)
    }
  }
  return paren.sort((x, y) => y.km2 - x.km2).slice(0, 6).map((x) => x.via)
}

/**
 * Ronde 2 (de routegids als leidraad): gaat een dag van gewone lengte weinig door de natuur (onder 35%), dan zoekt de
 * planner een omweg door een of twee natuurgebieden langs de dag, hooguit 20% boven je dagafstand. Alleen als die echt meer
 * natuur heeft (minstens 10 procentpunt); anders blijft de gewone route.
 */
export async function natuurlijker(a, b, route, doelKm, ctx) {
  if (typeof ctx.natuurRaster !== 'function' || typeof ctx.natuur !== 'function' || !(doelKm > 0) || !route || veerKm(route) > 0) return route
  await metNatuur(ctx, route)
  const nat = (r) => (r.natuur && r.natuur.compleet !== false ? r.natuur.natuur : null)
  const n0 = nat(route)
  if (n0 === null || n0 >= 0.35) return route
  // hooguit 20% boven je dagafstand, of boven de dag zelf als die al langer is (de vermoeidheid maakt het doel van
  // latere dagen korter, maar een dag door de natuur van 19 km is beter dan een van 17 km door de polder)
  const max = Math.min(Math.max(doelKm, route.km) * 1.2, route.km * 1.5)
  const d = Geo.afstand(a, b)
  if (d < 500) return route
  const f = Math.max(1.1, (route.km * 1000) / d)
  const opties = { soort: 'etappe', variant: 'standaard', signal: ctx.signal, meld: ctx.meld }
  let beste = null
  const enkel = await gebiedPunten(a, b, max, f, ctx)
  // ook twee gebieden achter elkaar (bv. eerst de Kampina, dan de Loonse en Drunense Duinen), in de volgorde langs
  // de dag: zo loopt een dag van natuurgebied naar natuurgebied in plaats van door het dorp ertussen
  const paren = await gebiedParen(a, b, max, f, ctx)
  for (const via of [...enkel.map((p) => [p]), ...paren]) {
    const punten = [a, ...via, b]
    let r
    try {
      r = await routeerGecached(ctx, punten, opties)
      r = await metNatuur(ctx, await zonderUitstulping(r, punten, ctx, opties))
    } catch (fout) {
      if (ctx.signal && ctx.signal.aborted) throw fout
      continue
    }
    if (r.km > max || (r.zacht || 0) < (route.zacht || 0) - 0.02 || nat(r) === null) continue
    const rap = Q.rapport(r, { van: a, naar: b, groen: true, omweg: max / route.km - 1 })
    if (rap.fouten.some((x) => x.code !== 'te lang' && x.code !== 'omweg')) continue
    // natuur telt, verharding telt anderhalf keer zo zwaar tegen (de routegids: onverhard waar het kan)
    const score = nat(r) - 1.5 * (rap.verhard || 0)
    if (!beste || score > beste.score) beste = { score, ...r, omweg: { doelKm: max, via: r.viaVerschoven ? r.viaVerschoven[0] : via[0] } }
  }
  if (!beste || nat(beste) < n0 + 0.1) return route
  delete beste.score
  return { ...beste, aangevuld: true, meldingen: [...(beste.meldingen || []), `Door de natuur: ${Math.round(nat(beste) * 100)}% natuur in plaats van ${Math.round(n0 * 100)}% (direct is ${nl(route.km, 1)} km).`] }
}

/**
 * Groene omweg (B5, herschreven in Ronde 2): een route van a naar b die 'factor' langer is dan de gewone (0,5 =
 * +50%), maar nooit langer dan je dagafstand (doelKm). Kandidaten: een tussenpunt links of rechts van de rechte
 * lijn, op de helft en op een derde en twee derde, dichtbij en verder weg. Elke kandidaat zonder uitstulping
 * (zonderUitstulping) en met het kwaliteitsrapport (kwaliteit.js): een kandidaat met een fout (drukke weg, geen
 * toegang, heen en weer) valt af; van de rest wint het meeste onverhard, het minst over straten en de lengte
 * het dichtst bij het doel. Geen goede kandidaat: de gewone route met een melding.
 */
export async function groeneOmweg(a, b, basis, factor, ctx, { doelKm = null, stil = false } = {}) {
  const d = Geo.afstand(a, b)
  if (d < 500 || !(factor > 0)) return basis
  const melding = (tekst) => (stil ? basis : { ...basis, meldingen: [...(basis.meldingen || []), tekst] })
  // met een boot of pont rekent de omweg met de overtocht mee en ligt een punt opzij al snel in het water
  if (veerKm(basis) > 0) return melding('Geen groene omweg op een dag met een boot of pont; dit is de gewone route.')
  let doel = basis.km * (1 + factor)
  if (doelKm) {
    if (basis.km >= doelKm * 0.9) return melding(`Geen groene omweg: deze dag is al ${nl(basis.km, 1)} km, en je wilt ongeveer ${nl(doelKm, 0)} km per dag.`)
    doel = Math.min(doel, doelKm)
  }
  const f = Math.max(1.1, (basis.km * 1000) / d)
  const peil = Geo.peiling(a, b)
  const hoogte = (frac) => {
    // halve ellips: van a via het punt naar b is ~ doel / f hemelsbreed
    const l = (doel * 1000) / f
    const x = frac * d
    // zoek h zodat sqrt(x² + h²) + sqrt((d-x)² + h²) = l
    let lo = 0
    let hi = l
    for (let k = 0; k < 30; k++) {
      const h = (lo + hi) / 2
      if (Math.hypot(x, h) + Math.hypot(d - x, h) > l) hi = h
      else lo = h
    }
    return lo
  }
  const opties = { soort: 'etappe', variant: 'standaard', signal: ctx.signal, meld: ctx.meld }
  const proef = async (frac, schaal, kant) => {
    const h = hoogte(frac) * schaal
    if (h < 200) return null
    return proefVia(Geo.verplaats(Geo.puntLangs([a, b], d * frac), peil + kant, h))
  }
  const proefVia = async (via) => {
    let r
    try {
      r = await routeerGecached(ctx, [a, via, b], opties)
      r = await metNatuur(ctx, await zonderUitstulping(r, [a, via, b], ctx, opties))
    } catch (fout) {
      if (ctx.signal && ctx.signal.aborted) throw fout
      return null
    }
    const rap = Q.rapport(r, { van: a, naar: b, groen: true, omweg: doel / basis.km - 1 })
    const fout = rap.fouten.some((x) => x.code !== 'te lang' && x.code !== 'omweg')
    const score = (r.zacht || 0) + 1.0 * (rap.natuur ?? 0) - 0.8 * (rap.bebouwd || 0) - Math.abs(r.km - doel) / doel - 0.6 * rap.straten - (0.15 * rap.drukKm) / Math.max(1, r.km / 10) - (fout ? 1 : 0)
    return { r: { ...r, omweg: { doelKm: doel, via: r.viaVerschoven ? r.viaVerschoven[0] : via, dubbel: rap.dubbelM / 1000 / Math.max(0.1, r.km) } }, score, fout }
  }
  let kandidaten = (await Promise.all([[0.5, 1, 90], [0.5, 1, -90]].map(([x, y, z]) => proef(x, y, z)))).filter(Boolean)
  // Ronde 2: ook een tussenpunt midden in een natuurgebied langs de dag (de routegids loopt dóór de Kampina en de
  // Loonse en Drunense Duinen, niet erlangs)
  {
    const punten = await gebiedPunten(a, b, doel, f, ctx)
    for (const p of punten) {
      const k = await proefVia(p)
      if (k) kandidaten.push(k)
    }
  }
  const goed = (k) => k && !k.fout && Math.abs(k.r.km - doel) / doel < 0.2
  if (!kandidaten.some(goed)) {
    for (const [x, y, z] of [[0.5, 0.6, 90], [0.5, 0.6, -90], [0.33, 0.85, 90], [0.33, 0.85, -90], [0.67, 0.85, 90], [0.67, 0.85, -90]]) {
      const k = await proef(x, y, z)
      if (k) kandidaten.push(k)
      if (goed(k)) break
    }
  }
  // hooguit 10% boven het doel (paden door een natuurgebied kronkelen; precies op het doel lukt zelden)
  kandidaten = kandidaten.filter((k) => !k.fout && k.r.km <= doel * 1.1).sort((x, y) => y.score - x.score)
  const beste = kandidaten[0]
  if (!beste || (beste.r.zacht || 0) < (basis.zacht || 0) - 0.05 || beste.r.km <= basis.km * 1.05) {
    return melding('Geen groene omweg gevonden die meer onverhard heeft zonder drukke wegen of heen en weer; dit is de gewone route.')
  }
  // de omweg moet ook niet minder door de natuur gaan dan de gewone route (de routegids: "zoveel mogelijk natuur"):
  // anders loop je om een natuurgebied heen in plaats van erdoor, alleen om aan je kilometers te komen
  await metNatuur(ctx, basis)
  const nat = (r) => (r.natuur && r.natuur.compleet !== false ? r.natuur.natuur : null)
  if (nat(basis) !== null && nat(beste.r) !== null && nat(beste.r) < nat(basis) - 0.05) {
    return melding('Geen groene omweg: de gewone route gaat meer door de natuur; dit is de gewone route.')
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
  const groen = (e.varianten && e.varianten.groen) || await groeneOmweg(e.van.coords, e.naar.coords, standaard, trip.omweg || 0.5, ctx, { doelKm: e.doel || null })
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
