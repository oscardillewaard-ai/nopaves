// Kampeerplanner: de koppeling met de router en de data van Nopav.es (bronnen.js). Hier zit wat de
// rekenkern (planner.js, etappes.js) van buiten nodig heeft: routeren, stations, campings uit de POI-laag.
// Geen DOM. In de browser draait het zware werk in de rekenwerker van de app.

import { maakPlan, laadManifest } from '../bronnen.js'
import * as K from '../kern.js'

/** Traject-coördinaten van de app ([lon, lat, …]) → [lat, lon]. */
const naarLatLon = (coords) => coords.map((c) => [c[1], c[0]])

/** Over water? De graaf schrijft highway=ferry (K.isVeer), BRouter geeft de OSM-tag route=ferry door. */
export const isVeerStuk = (tags) => K.isVeer(tags) || /(?:^|\s)route=ferry(?:\s|$)/.test(tags)

/** Een optie uit maakPlan → Route voor de planner. */
export function naarRoute(o, plan) {
  const an = o.analyse
  const stukken = an
    ? an.stukken.map((s) => ({ van: s.van, tot: s.tot, zacht: K.groep(s.eind) === 'zacht', klasse: s.eind, veer: isVeerStuk((s.tags && s.tags[0]) || ''), tags: (s.tags && s.tags[0]) || '', kaartje: !!s.kaartje }))
    : []
  const veerM = stukken.reduce((m, s) => m + (s.veer ? s.tot - s.van : 0), 0)
  return {
    coords: naarLatLon(o.traject.coords),
    km: o.km,
    zacht: o.zacht,
    score: o.score,
    label: o.label,
    stijgen: o.stijgen ?? (o.hoogte ? o.hoogte.stijgen : null),
    dalen: o.dalen ?? (o.hoogte ? o.hoogte.dalen : null),
    hoogte: o.hoogte || null, // { afstand[], hoogte[], stijgen, dalen, min, max }
    water: o.water || null, // { punten: [{ soort, km, lat, lon, naam }], langsteZonder }
    stukken,
    veerM,
    router: plan.router,
    graafBron: plan.graafBron,
    meldingen: plan.meldingen || [],
    optie: o, // voor GPX, verslepen en details in de app
    graaf: plan.graaf || null,
  }
}

/**
 * Maak een routeer-functie voor planner.js. 'graaf' = de vlag van de app (vooraf, nl of null).
 * Varianten: 'standaard' (beste score binnen 15% van de kortste), 'kort' (bijna de kortste: ook asfalt
 * mag); 'groen' rekent planner.js (groeneOmweg). Met rondjeKm en één punt: een rondje vanaf dat punt.
 */
export function maakRouteer({ graaf = 'nl', router = 'auto' } = {}) {
  return async function routeer(punten, { variant = 'standaard', signal, meld = () => {}, alternatieven = 1, rondjeKm = null } = {}) {
    const plan = await maakPlan({
      punten,
      graaf,
      router,
      trail: true,
      strandMijden: true,
      kaartje: false,
      alles: variant === 'kort',
      alternatieven,
      ...(rondjeKm && punten.length === 1 ? { rondjeKm } : {}),
      signal,
      meld,
    })
    if (!plan.opties.length) throw new Error('Geen route gevonden')
    const route = naarRoute(plan.opties[0], plan)
    if (alternatieven > 1) route.andere = plan.opties.slice(1).map((o) => naarRoute(o, plan))
    return route
  }
}

/**
 * Stations voor heel NL uit het manifest van de graaf (605 in nl20261121-r1), of null als alleen de graaf
 * van de regio Delft er is (dan houden de plekken het station uit de dataset).
 */
export async function laadStations(signal) {
  try {
    const m = await laadManifest(signal)
    if (m.soort !== 'nl') return null
    return m.stations.filter((s) => s.trein !== false)
  } catch {
    return null
  }
}

/** Tegel (x, y) op zoom z van een punt (web-mercator, zoals de POI-tegels van poi_pbf.py). */
export function tegelVan([lat, lon], z) {
  const n = 2 ** z
  const r = (lat * Math.PI) / 180
  return [Math.floor(((lon + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)]
}

const poiCache = new Map() // url → Promise<json>
const haalJson = (url, signal) => {
  // één verzoek per url, zonder het signaal van de eerste vrager: breekt die af, dan krijgen de anderen het toch
  if (!poiCache.has(url)) {
    const p = fetch(url).then((r) => (r.ok ? r.json() : null))
    poiCache.set(url, p)
    p.then((x) => { if (!x) poiCache.delete(url) }, () => poiCache.delete(url))
  }
  const gedeeld = poiCache.get(url)
  if (!signal) return gedeeld
  if (signal.aborted) return Promise.reject(new DOMException('Afgebroken', 'AbortError'))
  return new Promise((ok, nee) => {
    const stop = () => nee(new DOMException('Afgebroken', 'AbortError'))
    signal.addEventListener('abort', stop, { once: true })
    gedeeld.then(ok, nee).finally(() => signal.removeEventListener('abort', stop))
  })
}

/**
 * Een POI-laag van de graaf van heel NL (A3), of null als die (nog) niet bestaat. Grote lagen staan in tegels
 * (zoom 10); geef dan 'omhullende' ([zuid, west, noord, oost]) mee en je krijgt de items van die tegels samen.
 */
export async function laadPoiLaag(naam, signal, { omhullende = null } = {}) {
  try {
    const m = await laadManifest(signal)
    const p = m.poi && m.poi[naam]
    if (!p) return null
    const kop = await haalJson(new URL(p.bestand, m.map).href, signal)
    if (!kop) return null
    const indeling = p.indeling || kop.indeling
    if (!indeling) return kop
    if (!omhullende) return null
    const [z, w, n, o] = omhullende
    const [x0, y0] = tegelVan([n, w], indeling.zoom)
    const [x1, y1] = tegelVan([z, o], indeling.zoom)
    const tegels = indeling.tegels.filter((t) => t.x >= x0 && t.x <= x1 && t.y >= y0 && t.y <= y1)
    const delen = await Promise.all(tegels.map((t) => haalJson(new URL(t.bestand, m.map).href, signal)))
    return { ...kop, indeling: undefined, items: delen.flatMap((d) => (d ? d.items : [])) }
  } catch {
    return null
  }
}

/** De eigen kampeerdataset. */
export async function laadDataset(signal) {
  const r = await fetch(new URL('../data/kampeerplekken.geojson', import.meta.url), { signal })
  if (!r.ok) throw new Error(`kampeerdataset: HTTP ${r.status}`)
  return await r.json()
}
