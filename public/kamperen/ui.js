// Kampeerplanner: de interface. Toestand, knoppen (data-actie), toetsenbord, kaart en opslag. Het rekenwerk
// zit in de modules zonder DOM (planner.js, etappes.js, slaapplekken.js, ...); de HTML in paneel.js.

import { cachesKlaar } from '../overstap.js' // eerst: oude opslag naar de nieuwe namen
import { lees as leesOpslag } from '../opslag.js'
import * as Weergave from '../weergave.js'
import * as M from './model.js'
import * as S from './slaapplekken.js'
import * as P from './planner.js'
import * as Geo from './geo.js'
import * as H from './paneel.js'
import * as K from './kant.js'
import * as Lus from './lus.js'
import { afsluitingenLangs } from './afsluitingen.js'
import * as Off from './offline.js'
import * as V from './veer.js'
import { maakKaart, plekkenLaag, routeLaag } from './kaart.js'
import { maakRouteer, laadStations, laadPoiLaag, laadDataset } from './koppeling.js'
import { openOp, helejaar } from './seizoen.js'
import { boekingslijst, telStatus } from './boeking.js'
import { bewerkOpties, plekVoorGat, besteVolgorde } from './plan.js'
import { maakTochtGpx, gpxBestandsnaam } from './gpx.js'
import { reisgidsHtml } from './reisgids.js'
import { dagWaarschuwingen, dagTijden, droogsteStuk, bevoorrading } from './waarschuwing.js'
import * as W from './winkels.js'
import { maakSheet } from '../sheet.js'
import { zoekPlaats, zetGraafSoort, zoekHaltes, natuurTegel } from '../bronnen.js'
import { natuurLangs, natuurRaster } from './natuur.js'
// Ronde 2 (R3): in de app staat deze planner in een vlak (iframe) met ?ingebed=1
const INGEBED = new URLSearchParams(location.search).get('ingebed') === '1' && window.parent !== window

/* global L */

const $ = (s, r = document) => r.querySelector(s)
const params = new URLSearchParams(location.search)
const GRAAF = params.get('graaf') || 'nl'
// ?router=paadjes is de nieuwe naam; intern (en in oude links) heet de router 'nopave'
const ROUTER = ({ paadjes: 'nopave', eigen: 'nopave' })[params.get('router')] || params.get('router') || 'auto'
zetGraafSoort(GRAAF === 'nl' ? 'nl' : 'regio')
const routeer = maakRouteer({ graaf: GRAAF, router: ROUTER })
const statusVan = (p, d) => openOp(p.open, d)

// ---------- toestand ----------
const leegZoek = () => ({ tekst: '', resultaten: [], open: false, index: -1, melding: '' })
const st = {
  trip: M.uitLink(location.hash) || M.laad(localStorage) || M.nieuweTocht(),
  fase: 'opzet', // opzet | laden | voorstellen | plan
  alle: [],
  perId: new Map(),
  stations: null,
  filter: null,
  perSoort: {},
  zoek: { start: leegZoek(), eind: leegZoek() },
  zoekVast: { tekst: '', resultaten: [] }, // vaste camping zoeken op naam
  parkeren: undefined, // lus: parkeersuggesties (undefined = nog zoeken, null = geen laag)
  offline: null, // { link, gemaakt, kb } als deze tocht offline klaarstaat
  dubbel: null, // lus en vaste camping: { aandeel, dubbelKm } als alle dagen gerekend zijn
  kies: null, // 'start' | 'eind': het volgende klikje op de kaart
  bezig: null,
  fout: null,
  voorstel: null,
  keuze: 0,
  etappes: [],
  dagNu: null,
  rekent: new Set(),
  details: null, // { soort: 'dag'|'plek'|'boeken'|'checklist'|'vergelijk'|'stations'|'buurt', ... }
  alternatieven: [],
  ongedaan: [],
  herhaal: [], // Ronde 2 (R2): opnieuw doen
  afbreken: null,
  eersteKeer: true,
  kant: null, // kant-en-klare tochten: { data, fout, gebied, tocht, filters } zolang je er een kiest
}

const kamp = $('#kamp')
const links = $('#links-inhoud')
const rechts = $('#rechts-inhoud')
const rechtsTitel = $('#rechts-titel')
const menu = $('#contextmenu')

// ---------- kaart ----------
const { kaart, wisselThema } = maakKaart('kaart')
const plekken = plekkenLaag(kaart, { opKlik: (p) => toonPlek(p) })
const routes = routeLaag(kaart, {
  opDag: (i) => kiesDag(i, { details: true }),
  opNacht: (n, p) => toonPlek(p),
})
let sheet = null
if (typeof maakSheet === 'function') sheet = maakSheet({ kaart, main: $('#links'), greep: $('#greep'), beginStand: 'half' })

function passKaart(punten) {
  const geldig = punten.filter((p) => p && Number.isFinite(p[0]))
  if (geldig.length < 2) return
  kaart.invalidateSize({ pan: false }) // het detailpaneel kan net open of dicht zijn gegaan
  // telefoon: het blad bedekt de onderkant van de kaart; de route moet erboven passen
  const blad = matchMedia('(max-width: 700px)').matches ? (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sheet-h')) || innerHeight / 2) : 0
  kaart.fitBounds(L.latLngBounds(geldig), { paddingTopLeft: [40, 40], paddingBottomRight: [40, 40 + Math.min(blad, innerHeight * 0.7)], maxZoom: 14 })
}

// ---------- opslag en ongedaan maken ----------
function bewaar() {
  st.trip = M.normaliseer(st.trip)
  M.bewaar(st.trip, localStorage)
  const hash = M.naarLink(st.trip)
  history.replaceState(null, '', `${location.pathname}${location.search}#${hash}`)
  // in de app (Ronde 2, R3): de app zet de tocht in zijn eigen adresbalk, zodat een gedeelde link hem weer opent
  naarApp({ hash })
}
function naarApp(bericht) {
  if (INGEBED) window.parent.postMessage({ type: 'paadjes', ...bericht }, location.origin)
}
const momentopname = () => ({ trip: structuredClone(st.trip), etappes: st.etappes.slice(), fase: st.fase, voorstel: st.voorstel, keuze: st.keuze, dagNu: st.dagNu })
function onthoud() {
  st.ongedaan.push(momentopname())
  if (st.ongedaan.length > 30) st.ongedaan.shift()
  st.herhaal = [] // een nieuwe wijziging: opnieuw doen kan niet meer
}
function ongedaan() {
  // op de telefoon staat Opnieuw niet in de werkbalk (te weinig ruimte): dan in de melding
  terugNaar(st.ongedaan, st.herhaal, 'Ongedaan gemaakt', { knop: 'Opnieuw doen', actie: 'herhaal' })
}
// Ronde 2 (R2): opnieuw doen (Ctrl+Shift+Z of Ctrl+Y), het omgekeerde van ongedaan maken
function herhaal() {
  terugNaar(st.herhaal, st.ongedaan, 'Opnieuw gedaan')
}
function terugNaar(van, naar, melding, toastOpties = {}) {
  const v = van.pop()
  if (!v) return
  naar.push(momentopname())
  if (st.afbreken) st.afbreken.abort()
  st.rekent.clear()
  Object.assign(st, { trip: v.trip, etappes: v.etappes, fase: v.fase, voorstel: v.voorstel, keuze: v.keuze, dagNu: v.dagNu })
  if (st.details && st.details.soort === 'dag' && !st.etappes[st.details.i]) st.details = null
  bewaar()
  filter()
  alles()
  toast(melding, toastOpties)
  // een moment dat werd vastgelegd terwijl er nog dagen rekenden: die dagen alsnog uitrekenen (uit de cache)
  const open = st.etappes.map((e, i) => (!e.rust && !e.route && !e.fout ? i : -1)).filter((i) => i >= 0)
  if (st.fase === 'plan' && open.length) rekenPlan({ vanaf: open[0] + 1, tot: open[open.length - 1] + 1 })
}

// ---------- data ----------
async function laadData() {
  try {
    const [ds, stations, osm] = await Promise.all([laadDataset(), laadStations(), laadPoiLaag('campings')])
    let lijst = ds.features.map(S.uitDataset)
    if (osm) lijst = S.voegSamen(lijst, S.uitOsmLaag(osm))
    if (stations) lijst = S.metStations(lijst, stations)
    st.alle = lijst
    st.perId = new Map(lijst.map((p) => [p.id, p]))
    st.stations = stations
    laadOv()
    st.perSoort = {}
    for (const p of lijst) st.perSoort[p.categorie] = (st.perSoort[p.categorie] || 0) + 1
    filter()
    herstelPlan()
  } catch (e) {
    st.fout = `De slaapplekken laden niet (${e.message}). Controleer je verbinding en laad de pagina opnieuw.`
  }
  alles()
}

function filter() {
  if (!st.alle.length) return
  const t = st.trip
  const nachten = t.startdatum ? P.nachtDatums(t, t.nachten || 1) : []
  st.filter = S.filterPlekken(st.alle, t.filters, { nachten, openOp: statusVan, heleJaar: (p) => helejaar(p.open) })
}

/** Een bewaarde tocht met slaapplekken: meteen naar de dagplanning en de routes opnieuw rekenen. */
function herstelPlan() {
  const t = st.trip
  if (!t.etappes.length || !t.start || !t.eind) return
  const ontbreekt = t.etappes.filter((e) => e.slaapplek && !st.perId.has(e.slaapplek))
  if (ontbreekt.length) {
    st.fout = 'Een slaapplek uit deze tocht staat niet meer in de lijst. Maak opnieuw voorstellen.'
    t.etappes = []
    bewaar()
    return
  }
  st.etappes = t.etappes.map((e) => ({ slaapplek: e.slaapplek ? st.perId.get(e.slaapplek) : null, variant: e.variant, rust: e.rust, ...extraVan(e, t) }))
  st.fase = 'plan'
  st.dagNu = 0
  laadOffline().then((klaar) => { if (!klaar) rekenPlan() })
}

// ---------- offline (B9) ----------
/** De link van de tocht zonder boekstatus: een boeking bijwerken maakt de offline routes niet ongeldig. */
const offlineLink = () => M.naarLink({ ...st.trip, etappes: st.trip.etappes.map((e) => ({ ...e, boekstatus: 'nog boeken' })) })
const offlineUrl = (link) => new URL(Off.sleutel(link), location.href).href

/** Staat deze tocht offline klaar? Dan de routes daaruit, zonder te rekenen. Geeft true als dat lukte. */
async function laadOffline() {
  if (!('caches' in window)) return false
  const link = offlineLink()
  try {
    await cachesKlaar
    const r = await (await caches.open(Off.OFFLINE_CACHE)).match(offlineUrl(link))
    const data = r ? await r.json() : null
    const uit = Off.pakUit(data, link, st.etappes.length)
    if (!uit) return false
    st.etappes = st.etappes.map((e, i) => ({ ...e, route: uit[i].route, afsluit: uit[i].afsluit || undefined }))
    st.offline = { link, gemaakt: data.gemaakt, kb: Off.grootteKb(data) }
    vanNaar()
    await vernieuw()
    st.dubbel = st.trip.modus !== 'ab' ? P.overlapTocht(st.etappes) : null
    if (st.eersteKeer) {
      st.eersteKeer = false
      // niet als de kant-en-klare tochten in beeld zijn: dan zou de kaart naar je eigen (verborgen) tocht springen
      if (!st.kant) passKaart(st.etappes.flatMap((e) => (e.route ? e.route.coords.filter((_, k) => k % 50 === 0) : [])))
    }
    alles()
    return true
  } catch {
    return false
  }
}

async function bewaarOffline() {
  if (!('caches' in window)) return toast('Deze browser kan niets offline bewaren.')
  if (st.rekent.size || st.etappes.some((e) => !e.rust && !e.route)) return toast('Wacht tot alle dagen zijn uitgerekend.')
  const link = offlineLink()
  const data = Off.pakIn(link, st.etappes)
  try {
    await cachesKlaar // eerst de overstap af, anders zet die een oude kopie terug
    await (await caches.open(Off.OFFLINE_CACHE)).put(offlineUrl(link), new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } }))
  } catch {
    return toast('Offline bewaren lukte niet: is de opslag van de browser vol?')
  }
  st.offline = { link, gemaakt: data.gemaakt, kb: Off.grootteKb(data) }
  toonLinks()
  toast('Offline klaargezet. De achtergrondkaart werkt offline alleen waar je al gekeken hebt: neem ook de GPX mee.')
}

async function wegOffline() {
  if (!st.offline) return
  await cachesKlaar // eerst de overstap af, anders zet die de tocht terug
  try { await (await caches.open(Off.OFFLINE_CACHE)).delete(offlineUrl(st.offline.link)) } catch { /* al weg */ }
  st.offline = null
  toonLinks()
  toast('Offline kopie weggehaald')
}

/** Wat een etappe uit de link extra meeneemt: tussenpunten (lus), rondje en keuze (vaste camping, andere route). */
function extraVan(e, t) {
  return { ...(e.via ? { via: e.via } : {}), ...(e.doel ? { doel: e.doel } : {}), ...(e.rondje ? { rondje: true, doel: t.dagKm } : {}), ...(e.keuze != null ? { keuze: e.keuze } : {}) }
}

// ---------- tekenen ----------
function alles() {
  toonLinks()
  toonRechts()
  tekenKaart()
  werkbalk()
}

function focusSleutel() {
  const a = document.activeElement
  if (!a || !(links.contains(a) || rechts.contains(a))) return null
  if (a.id) return `#${CSS.escape(a.id)}`
  const d = a.dataset
  if (!d.actie) return null
  return ['actie', 'i', 'wat', 'veld', 'd', 'soort', 's', 'v', 'id', 'nacht'].filter((k) => d[k] != null).map((k) => `[data-${k}="${CSS.escape(d[k])}"]`).join('')
}
function herstelFocus(sleutel) {
  if (!sleutel) return
  const el = document.querySelector(sleutel)
  if (el && !el.disabled) el.focus({ preventScroll: true })
}

function toonLinks() {
  const f = focusSleutel()
  st.offlineLink = st.offline && st.fase === 'plan' ? offlineLink() : null
  if (st.kant) links.innerHTML = H.kantHtml(st, K)
  else if (st.fase === 'laden') links.innerHTML = H.ladenHtml(st)
  else if (st.fase === 'voorstellen') links.innerHTML = H.voorstellenHtml(st)
  else if (st.fase === 'plan') links.innerHTML = H.planHtml(st)
  else links.innerHTML = H.opzetHtml(st)
  herstelFocus(f)
  if (sheet) sheet.herbereken()
}

function toonRechts() {
  const d = st.details
  if (!d) {
    kamp.dataset.rechts = 'dicht'
    rechts.innerHTML = ''
    $('[data-actie="paneel-rechts"]').setAttribute('aria-pressed', 'false')
    return
  }
  const f = focusSleutel()
  let titel = 'Details'
  let html = ''
  if (d.soort === 'dag' && st.etappes[d.i]) {
    titel = `Dag ${d.i + 1}: ${H.dagTitel(st.etappes[d.i])}`
    html = H.dagDetailsHtml(st, d.i)
  } else if (d.soort === 'plek') {
    titel = d.plek.naam
    html = H.plekDetailsHtml(st, d.plek, st.fase === 'plan' ? bewerkOpties({ etappes: st.etappes }, d.plek) : null)
  } else if (d.soort === 'boeken') {
    titel = 'Boeken'
    const rijen = boekRijen()
    html = H.boekenHtml(st, rijen, telStatus(rijen))
  } else if (d.soort === 'checklist') {
    titel = 'Klaar voor vertrek'
    html = H.checklistHtml(checklist(), afgevinkt())
  } else if (d.soort === 'vergelijk' && st.voorstel) {
    titel = 'Voorstellen naast elkaar'
    html = H.vergelijkHtml(st)
  } else if (d.soort === 'stations') {
    titel = 'Naar een station of bushalte'
    html = d.lijst ? H.stationsHtml(d.lijst, d.bron) : `<p class="leeg">${d.melding}</p>`
  } else if (d.soort === 'buurt') {
    titel = 'Slaapplekken in de buurt'
    html = H.inDeBuurtHtml(st, d.lijst)
  } else {
    st.details = null
    return toonRechts()
  }
  rechtsTitel.textContent = titel
  rechts.innerHTML = html
  kamp.dataset.rechts = 'open'
  $('[data-actie="paneel-rechts"]').setAttribute('aria-pressed', 'true')
  herstelFocus(f)
}

function tekenKaart() {
  routes.wis()
  if (st.kant) return tekenKant()
  const t = st.trip
  const verborgen = new Set()
  if (st.fase === 'voorstellen' && st.voorstel && st.voorstel.voorstellen.length) {
    routes.neutraal(st.voorstel.basis ? st.voorstel.basis.coords : st.voorstel.voorstellen[st.keuze].schets)
    st.voorstel.voorstellen.forEach((v, i) => {
      if (i === st.keuze) return
      v.etappes.forEach((e) => { if (e.slaapplek) routes.nacht(e.dag, e.slaapplek, { klein: true }) })
    })
    const v = st.voorstel.voorstellen[st.keuze]
    v.etappes.forEach((e) => {
      if (!e.slaapplek) return
      verborgen.add(e.slaapplek.id)
      routes.nacht(e.dag, e.slaapplek)
    })
  } else if (st.fase === 'plan') {
    let n = 0
    const klaar = st.rekent.size === 0
    st.etappes.forEach((e, i) => {
      if (e.route) routes.dag(i, e.route)
      if (e.slaapplek && !e.rust) {
        n++
        verborgen.add(e.slaapplek.id)
        routes.nacht(n, e.slaapplek, { opSleep: klaar && !e.rondje ? (punt) => sleepNacht(i, punt) : null })
      } else if (e.rust) n++
    })
    if (st.dagNu != null) {
      routes.licht(st.dagNu)
      const e = st.etappes[st.dagNu]
      if (klaar && e && e.route && !e.rondje && !e.rust) routes.greep(e.route.coords, { opSleep: (punt) => sleepRoute(st.dagNu, punt) })
    }
  }
  if (st.nood && st.nood.route) routes.neutraal(st.nood.route.coords)
  if (t.modus !== 'vast') routes.startEind(t.start, t.eind, { label: t.modus === 'lus' ? 'Auto' : null }) // bij een vaste camping is de tent de pin
  const lijst = st.filter ? st.filter.over : st.alle
  const datum = t.startdatum ? M.datumVanDag(t.startdatum, 1) : null
  plekken.teken(lijst, { status: (p) => (datum ? statusVan(p, datum) : 'onbekend'), verborgen })
}

// ---------- kant-en-klare tochten (docs/TOCHTEN.md) ----------
function tekenKant() {
  plekken.teken([], {})
  const k = st.kant
  if (!k.data) return
  if (k.tocht) {
    const g = k.data.gebieden.find((x) => x.id === k.tocht.gebied)
    if (g) routes.gebied(g.vlakken, { nadruk: true })
    k.tocht.dagen.forEach((d, i) => routes.dag(i, d.route))
    k.tocht.trip.etappes.forEach((e, i) => { const p = e.slaapplek && k.tocht.slaapplekken.find((x) => x.id === e.slaapplek); if (p) routes.nacht(i + 1, p) })
    routes.startEind(k.tocht.beginPunt, k.tocht.eindPunt || k.tocht.beginPunt)
    return
  }
  const zichtbaar = k.gebied ? k.data.gebieden.filter((g) => g.id === k.gebied) : k.data.gebieden.filter((g) => k.data.tochten.some((t) => t.gebied === g.id && K.past(t, k.filters)))
  for (const g of zichtbaar) routes.gebied(g.vlakken, { naam: g.naam, opKlik: k.gebied ? null : () => kantGebied(g.id), nadruk: !!k.gebied })
  if (k.gebied && k.lijnen) for (const [i, l] of k.lijnen.entries()) routes.neutraal(l.coords, { letter: String.fromCharCode(65 + (l.nr ?? i)), opKlik: () => kantTocht(l.id) })
}

function kantBeeld() {
  const k = st.kant
  if (!k || !k.data) return
  let bbox = null
  if (k.tocht) return passKaart(k.tocht.dagen.flatMap((d) => [d.route.coords[0], d.route.coords.at(-1)]).concat(k.tocht.slaapplekken.map((p) => p.coords)))
  const lijst = k.gebied ? k.data.gebieden.filter((g) => g.id === k.gebied) : k.data.gebieden.filter((g) => g.aantal)
  for (const g of lijst) bbox = bbox ? [Math.min(bbox[0], g.bbox[0]), Math.min(bbox[1], g.bbox[1]), Math.max(bbox[2], g.bbox[2]), Math.max(bbox[3], g.bbox[3])] : g.bbox.slice()
  if (bbox) passKaart([[bbox[0], bbox[1]], [bbox[2], bbox[3]]])
}

/** Het adres volgt wat je bekijkt (#kant, #kant=<gebied> of #kant=<tocht>), zodat je het kunt delen. */
function kantAdres() {
  const k = st.kant
  const h = !k ? M.naarLink(st.trip) : k.tocht ? `kant=${k.tocht.id}` : k.gebied ? `kant=${k.gebied}` : 'kant'
  history.replaceState(null, '', `${location.pathname}${location.search}#${h}`)
  naarApp({ hash: h })
}

async function kantOpen(doel = null, { focus = true } = {}) {
  st.kant = { data: st.kant && st.kant.data, fout: null, gebied: null, tocht: null, filters: (st.kant && st.kant.filters) || {}, lijnen: null }
  st.details = null
  alles()
  if (!st.kant.data) {
    try {
      st.kant.data = await K.laadKant()
    } catch (e) {
      if (st.kant) st.kant.fout = foutTekst(e)
      return alles()
    }
  }
  if (!st.kant) return
  const d = st.kant.data
  if (doel && d.tochten.some((t) => t.id === doel)) return kantTocht(doel, { focus })
  if (doel && d.gebieden.some((g) => g.id === doel)) return kantGebied(doel, { focus })
  kantAdres()
  alles()
  kantBeeld()
}

async function kantGebied(id, { focus = true } = {}) {
  const k = st.kant
  const nieuw = k.gebied !== id || k.tocht
  Object.assign(k, { gebied: id, tocht: null, lijnen: null })
  kantAdres()
  alles()
  kantBeeld()
  if (focus && nieuw) kopFocus()
  // de lijnen van de tochten in dit gebied, in neutraal grijs met een letter (zoals voorstellen)
  const lijst = k.data.tochten.filter((t) => t.gebied === id && K.past(t, k.filters))
  const vraag = (k.vraag = (k.vraag || 0) + 1) // een latere tik (ander filter, ander gebied) wint
  const lijnen = []
  for (const [i, t] of lijst.entries()) {
    try {
      const vol = await K.laadTocht(k.data, t.id)
      lijnen.push({ id: t.id, nr: i, coords: vol.dagen.flatMap((d) => d.route.coords) }) // nr: de letter uit de lijst
    } catch { /* zonder lijn: de tocht staat wel in de lijst */ }
  }
  if (st.kant === k && k.vraag === vraag && k.gebied === id && !k.tocht) {
    k.lijnen = lijnen
    tekenKaart()
  }
}

async function kantTocht(id, { focus = true } = {}) {
  const k = st.kant
  const vraag = (k.vraag = (k.vraag || 0) + 1)
  try {
    const t = await K.laadTocht(k.data, id)
    if (st.kant !== k || k.vraag !== vraag) return // intussen ergens anders heen getikt
    Object.assign(k, { tocht: t, gebied: t.gebied })
  } catch (e) {
    if (st.kant !== k || k.vraag !== vraag) return
    return toast(`Deze tocht laadt niet: ${foutTekst(e)}`)
  }
  kantAdres()
  alles()
  kantBeeld()
  if (focus) kopFocus()
}

/** Na een stap vooruit of terug: de kop van het paneel in beeld en in focus (schermlezer hoort waar je bent). */
function kopFocus() {
  const kop = links.querySelector('.kop')
  if (!kop) return
  kop.tabIndex = -1
  kop.focus({ preventScroll: true })
  const l = document.getElementById('links')
  if (l) l.scrollTop = 0
  links.scrollTop = 0
}

function kantVernieuw() {
  if (st.kant.gebied) kantGebied(st.kant.gebied)
  else alles()
}

/** De link om te delen: het adres van de app (niet van dit vlak), met dezelfde vlaggen en ?modus=kamperen#kant=… */
function kantDeelLink() {
  const q = new URLSearchParams(location.search)
  q.delete('ingebed')
  q.set('modus', 'kamperen')
  return new URL(`./?${q}${location.hash}`, location.href).href
}

function kantSluit() {
  st.kant = null
  kantAdres()
  alles()
  if (st.trip.start && st.trip.eind) passKaart([st.trip.start.coords, st.trip.eind.coords])
}

/** "Deze tocht lopen": de tocht wordt jouw tocht in de planner, met dezelfde nachten en tussenpunten. */
function kantLopen() {
  const t = st.kant.tocht
  // wacht alleen zolang de slaapplekken nog laden; lukte dat niet, dan gaat het met de plekken uit de tocht zelf
  if (!st.alle.length && !st.fout) return toast('De slaapplekken laden nog. Probeer het zo opnieuw.')
  // een slaapplek die de planner nu niet kent (bv. de OSM-campings zijn niet geladen): de tocht heeft hem zelf bij zich
  const nieuw = t.slaapplekken.filter((p) => !st.perId.has(p.id)).map((p) => ({ ...p, provincie: null, telefoon: null, osm: null, osmLink: null, openBron: null, openUrl: null, hond: 'onbekend', bron: 'tocht' }))
  if (nieuw.length) {
    st.alle = st.alle.concat(nieuw)
    for (const p of nieuw) st.perId.set(p.id, p)
  }
  onthoud()
  const trip = M.normaliseer({ ...M.nieuweTocht(), ...t.trip, startdatum: st.trip.startdatum, personen: st.trip.personen, tempo: st.trip.tempo, hond: st.trip.hond })
  st.trip = trip
  st.kant = null
  Object.assign(st, { fase: 'opzet', voorstel: null, etappes: [], details: null, fout: null })
  bewaar()
  filter()
  herstelPlan()
  alles()
  passKaart(t.dagen.flatMap((d) => [d.route.coords[0], d.route.coords.at(-1)]))
  toast('De tocht staat in de planner. Kies je eerste dag om te zien of de slaapplekken open zijn.')
}

function kantGpx() {
  const t = st.kant.tocht
  const perId = new Map(t.slaapplekken.map((p) => [p.id, p]))
  const naam = `${K.soortNaam(t)}, ${st.kant.data.gebieden.find((g) => g.id === t.gebied).naam}`
  const etappes = t.dagen.map((d, i) => {
    const p = t.trip.etappes[i].slaapplek ? perId.get(t.trip.etappes[i].slaapplek) : null
    const vorige = i ? perId.get(t.trip.etappes[i - 1].slaapplek) : null
    return { dag: i + 1, slaapplek: p, van: i ? { naam: vorige.naam, coords: vorige.coords } : t.beginPunt, naar: p ? { naam: p.naam, coords: p.coords } : t.eindPunt || t.beginPunt, lijn: d.route.coords }
  })
  download(gpxBestandsnaam(naam), maakTochtGpx({ etappes, startdatum: null }, { naam }), 'application/gpx+xml')
  toast('GPX van de hele tocht gedownload')
}

function werkbalk() {
  // met de kant-en-klare tochten in beeld gaan de knoppen voor je eigen (verborgen) tocht uit
  const plan = !st.kant && st.fase === 'plan' && st.etappes.length > 0
  const klaar = plan && st.rekent.size === 0
  $('[data-actie="ongedaan"]').disabled = !!st.kant || !st.ongedaan.length
  $('[data-actie="herhaal"]').disabled = !!st.kant || !(st.herhaal && st.herhaal.length)
  for (const a of ['boeken', 'checklist']) $(`.werkbalk [data-actie="${a}"]`).disabled = !plan
  for (const a of ['gpx-alles', 'reisgids']) $(`.werkbalk [data-actie="${a}"]`).disabled = !klaar
}

let toastTijd = null
function toast(tekst, { knop = null, actie = null } = {}) {
  const el = $('#toast')
  el.textContent = tekst
  if (knop && actie) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'toastknop'
    b.dataset.actie = actie
    b.textContent = knop
    el.append(' ', b)
  }
  el.hidden = false
  clearTimeout(toastTijd)
  toastTijd = setTimeout(() => { el.hidden = true }, knop ? 6000 : 3200)
}

function kaartmelding(tekst) {
  const el = $('#kaartmelding')
  el.hidden = !tekst
  el.textContent = tekst || ''
}

const foutTekst = (e) => (e && e.message ? e.message.replace(/^Error: /, '') : String(e))

// ---------- opzet ----------
function wijzig(fn, { opnieuwTekenen = true } = {}) {
  const oudeStart = st.trip.start && st.trip.start.coords.join()
  fn(st.trip)
  if (st.fase === 'opzet') st.trip.etappes = []
  bewaar()
  if ((st.trip.start && st.trip.start.coords.join()) !== oudeStart || st.parkeren === undefined) laadParkeren()
  laadOv()
  filter()
  if (opnieuwTekenen) toonLinks()
  else { const el = $('#telling'); if (el) el.innerHTML = H.tellingHtml(st) }
  tekenKaart()
}

// ---------- lus: parkeren bij de start ----------
async function laadParkeren() {
  const t = st.trip
  const metAuto = t.komen === 'auto' || (t.modus === 'lus' && !t.komen)
  if (t.modus === 'vast' || !metAuto || !t.start) { st.parkeren = undefined; return }
  st.parkeren = undefined
  const punt = t.start.coords
  const laag = await laadPoiLaag('parkeren', undefined, { omhullende: Geo.omhullende([punt], 2500) })
  if (!st.trip.start || st.trip.start.coords.join() !== punt.join()) return // intussen een andere start
  st.parkeren = laag ? Lus.parkeerSuggesties(laag, punt) : null
  if (st.fase === 'opzet') toonLinks()
}

// ---------- met het ov: haltes bij begin en eind (Ronde 2, R4) ----------
// Het dichtstbijzijnde treinstation (uit de graaf, hemelsbreed) en de bus- en tramhaltes binnen 1,2 km (Overpass).
// Eén keer per punt; st.ov[wat].sleutel onthoudt voor welk punt het is.
function laadOv() {
  const t = st.trip
  if (t.komen !== 'ov' || t.modus === 'vast') return
  if (!st.ov) st.ov = {}
  for (const wat of t.modus === 'ab' ? ['start', 'eind'] : ['start']) {
    const p = t[wat]
    if (!p || p.station) { delete st.ov[wat]; continue }
    const sleutel = `${p.coords.join()}|${(st.stations || []).length}` // opnieuw zodra de stations er zijn
    if (st.ov[wat] !== undefined && (st.ov[wat] === null || st.ov[wat].sleutel === sleutel)) continue
    const trein = (st.stations || []).map((s) => ({ naam: s.naam, soort: 'trein', coords: [s.lat, s.lon], m: Geo.afstand(p.coords, [s.lat, s.lon]) }))
      .sort((a, b) => a.m - b.m)[0] || null
    st.ov[wat] = null // zoekt
    zoekHaltes(p.coords, 1200)
      .then((lijst) => ({ trein, haltes: lijst.filter((h) => h.soort !== 'trein').slice(0, 3), fout: null }))
      .catch(() => ({ trein, haltes: [], fout: 'Bushaltes uit OpenStreetMap zijn nu niet te laden' }))
      .then((o) => {
        if (!st.trip[wat] || `${st.trip[wat].coords.join()}|${(st.stations || []).length}` !== sleutel) { if (st.ov[wat] === null) delete st.ov[wat]; return laadOv() } // intussen een ander punt
        st.ov[wat] = { sleutel, ...o }
        if (st.fase === 'opzet') toonLinks()
      })
  }
}

/** Vaste camping zoeken op naam, in de plekken die door de filters komen. */
function zoekVast(tekst) {
  const q = tekst.trim().toLowerCase()
  st.zoekVast = { tekst, resultaten: q.length < 2 ? [] : (st.filter ? st.filter.over : st.alle).filter((p) => p.naam.toLowerCase().includes(q)).slice(0, 6) }
  toonLinks()
}

function kiesVast(p) {
  if (!p) return
  wijzig((t) => { t.vast = { id: p.id, naam: p.naam, coords: p.coords } })
  st.zoekVast = { tekst: '', resultaten: [] }
  kaart.setView(p.coords, Math.max(kaart.getZoom(), 13))
  if (st.details && st.details.soort === 'plek') toonRechts()
  toonLinks()
  const knop = $('[data-actie="voorstellen"]')
  if (knop) knop.focus()
}

const zoekTimers = {}
function zoek(wat, tekst) {
  const z = st.zoek[wat]
  z.tekst = tekst
  clearTimeout(zoekTimers[wat])
  if (tekst.trim().length < 2) {
    z.resultaten = []
    z.open = false
    z.melding = ''
    return toonLinks()
  }
  zoekTimers[wat] = setTimeout(async () => {
    const q = tekst.trim().toLowerCase()
    // stations eerst (uit de graaf), dan de Locatieserver van PDOK
    const stations = (st.stations || []).filter((s) => s.naam.toLowerCase().includes(q)).slice(0, 3)
      .map((s) => ({ naam: `${s.naam} (station)`, soort: 'treinstation', punt: [s.lat, s.lon], station: true }))
    let gevonden = []
    try {
      gevonden = await zoekPlaats(tekst)
    } catch {
      z.melding = 'Zoeken lukt nu niet. Kies het punt op de kaart.'
    }
    if (z.tekst !== tekst) return
    z.resultaten = [...stations, ...gevonden.map((g) => ({ naam: g.naam, soort: g.soort, punt: g.punt }))].slice(0, 8)
    z.open = true
    z.index = -1
    if (!z.resultaten.length && !z.melding) z.melding = 'Niets gevonden. Probeer een andere naam of kies op de kaart.'
    else if (z.resultaten.length) z.melding = ''
    toonLinks()
  }, 250)
}

function zetPlaats(wat, plaats) {
  wijzig((t) => { t[wat] = { naam: plaats.naam.replace(/ \(station\)$/, ''), coords: plaats.punt, station: !!plaats.station } })
  st.zoek[wat] = leegZoek()
  st.fout = null
  toonLinks()
  const t = st.trip
  if (t.start && t.eind) passKaart([t.start.coords, t.eind.coords])
  else kaart.setView(plaats.punt, Math.max(kaart.getZoom(), 11))
  // focus naar het volgende lege veld, of de hoofdknop
  const volgende = !t.start ? '#z-start' : !t.eind ? '#z-eind' : '[data-actie="voorstellen"]'
  const el = $(volgende)
  if (el) el.focus()
}

async function puntNaam(punt) {
  const s = (st.stations || []).map((x) => ({ x, m: Geo.afstand(punt, [x.lat, x.lon]) })).sort((a, b) => a.m - b.m)[0]
  if (s && s.m < 600) return { naam: s.x.naam, station: true }
  try {
    const r = await fetch(`https://api.pdok.nl/bzk/locatieserver/search/v3_1/reverse?lat=${punt[0].toFixed(5)}&lon=${punt[1].toFixed(5)}&rows=1&type=adres&type=weg&type=woonplaats`)
    const d = await r.json()
    const doc = d.response && d.response.docs && d.response.docs[0]
    if (doc && doc.weergavenaam) return { naam: doc.weergavenaam, station: false }
  } catch {
    // geen naam: dan het punt zelf
  }
  return { naam: `Punt ${punt[0].toFixed(4)}, ${punt[1].toFixed(4)}`, station: false }
}

async function kiesOpKaart(wat, punt) {
  const { naam, station } = await puntNaam(punt)
  zetPlaats(wat, { naam, punt, station })
}

// ---------- voorstellen ----------
let ladenFrame = null
async function maakVoorstellen() {
  const t = st.trip
  const nodig = H.nogNodig(t)
  if (nodig) {
    toast(nodig)
    const el = $(t.modus === 'vast' ? '#z-vast' : !t.start ? '#z-start' : '#z-eind')
    if (el) el.focus()
    return
  }
  if (!st.filter) return toast('De slaapplekken laden nog even.')
  if (t.modus === 'vast') return werkUitVast()
  if (st.afbreken) st.afbreken.abort()
  const ac = new AbortController()
  st.afbreken = ac
  onthoud()
  Object.assign(st, { fase: 'laden', bezig: { tekst: 'Basisroute rekenen', log: [] }, fout: null, details: null })
  alles()
  const meld = (x) => {
    if (typeof x !== 'string' || !x) return
    st.bezig.tekst = x
    if (st.bezig.log[st.bezig.log.length - 1] !== x) st.bezig.log.push(x)
    if (!ladenFrame) ladenFrame = requestAnimationFrame(() => { ladenFrame = null; if (st.fase === 'laden') toonLinks() })
  }
  try {
    const v = t.modus === 'lus'
      ? Lus.lusVoorstellen(t, { plekken: st.filter.over, openOp: statusVan })
      : await P.planVoorstellen(t, { plekken: st.filter.over, routeer, natuur, natuurRaster: natuurGebied, openOp: statusVan, meld, signal: ac.signal })
    if (ac.signal.aborted) return
    Object.assign(st, { voorstel: v, keuze: 0, fase: 'voorstellen' })
    alles()
    passKaart(v.basis ? v.basis.coords : v.voorstellen.length ? v.voorstellen[0].schets : [t.start.coords])
    const kop = $('.kop', links)
    if (kop) { kop.tabIndex = -1; kop.focus() }
  } catch (e) {
    if (ac.signal.aborted) return
    st.fase = 'opzet'
    st.fout = `Geen voorstel: ${foutTekst(e)}`
    alles()
  }
}

function kiesVoorstel(i) {
  if (!st.voorstel || !st.voorstel.voorstellen[i]) return
  st.keuze = i
  toonLinks()
  tekenKaart()
  const v = st.voorstel.voorstellen[i]
  passKaart(v.schets || [st.trip.start.coords, ...v.etappes.filter((e) => e.slaapplek).map((e) => e.slaapplek.coords), st.trip.eind.coords])
}

function werkUit(i) {
  const v = st.voorstel.voorstellen[i]
  onthoud()
  const variant = st.trip.omweg > 0 ? 'groen' : 'standaard'
  const doel = (e) => (e.doel ? { doel: Math.round(e.doel * 10) / 10 } : {})
  st.trip.etappes = v.etappes.map((e) => ({ slaapplek: e.slaapplek ? e.slaapplek.id : null, variant, rust: false, boekstatus: 'nog boeken', ...(e.via ? { via: e.via } : {}), ...doel(e) }))
  st.trip.nachten = v.etappes.filter((e) => e.slaapplek).length
  bewaar()
  st.etappes = v.etappes.map((e) => ({ slaapplek: e.slaapplek, variant, rust: false, ...(e.via ? { via: e.via } : {}), ...doel(e) }))
  Object.assign(st, { fase: 'plan', dagNu: 0, details: null, eersteKeer: true, dubbel: null })
  rekenPlan()
}

/** Vaste camping: geen voorstellen, meteen elke dag een rondje. */
function werkUitVast() {
  const t = st.trip
  const plek = st.perId.get(t.vast.id) || { ...t.vast, categorie: 'Camping (OSM)' }
  onthoud()
  const et = Lus.vastEtappes(t, plek)
  st.trip.etappes = et.map((_, k) => ({ slaapplek: plek.id, variant: 'standaard', rust: false, boekstatus: 'nog boeken', rondje: true, keuze: k }))
  bewaar()
  st.etappes = et.map((_, k) => ({ slaapplek: plek, variant: 'standaard', rust: false, rondje: true, keuze: k, doel: t.dagKm }))
  Object.assign(st, { voorstel: null, fase: 'plan', dagNu: 0, details: null, eersteKeer: true, fout: null, dubbel: null })
  rekenPlan()
}

// ---------- dagplanning ----------
/** Van, naar en datum voor alle dagen (zonder te routeren). */
function vanNaar() {
  const t = st.trip
  st.etappes = st.etappes.map((e, i) => {
    const vorige = st.etappes[i - 1]
    const naar = e.slaapplek ? { naam: e.slaapplek.naam, coords: e.slaapplek.coords } : t.eind
    const van = e.rondje && e.slaapplek ? naar : i === 0 ? t.start : { naam: vorige.slaapplek.naam, coords: vorige.slaapplek.coords }
    return { ...e, dag: i + 1, datum: M.datumVanDag(t.startdatum, i + 1), van, naar }
  })
}

// natuur: de natuurmaat uit de kaarttegels (Ronde 2, R5); de tegels blijven bewaard zolang de pagina open is
const natuur = (coords) => natuurLangs(coords, (z, x, y) => natuurTegel(z, x, y))
const natuurGebied = (bbox) => natuurRaster(bbox, (z, x, y) => natuurTegel(z, x, y))
const ctx = (signal) => ({ routeer, natuur, natuurRaster: natuurGebied, signal, meld: () => {} })

/** Routes rekenen voor dag 'vanaf' t/m 'tot' (1-based), één dag tegelijk zodat je ze ziet verschijnen. */
async function rekenPlan({ vanaf = 1, tot = Infinity } = {}) {
  if (st.afbreken) st.afbreken.abort()
  const ac = new AbortController()
  st.afbreken = ac
  const n = st.etappes.length
  const eind = Math.min(tot, n)
  vanNaar()
  for (let d = vanaf; d <= eind; d++) {
    const e = st.etappes[d - 1]
    if (e.rust) continue
    st.etappes[d - 1] = { ...e, route: null, tijd: null, fout: null }
    st.rekent.add(d - 1)
  }
  alles()
  for (let d = vanaf; d <= eind; d++) {
    if (ac.signal.aborted) return
    if (!st.rekent.has(d - 1)) continue
    try {
      const nieuw = await P.rekenEtappes(st.trip, st.etappes, ctx(ac.signal), { vanaf: d, tot: d })
      if (ac.signal.aborted) return
      st.etappes = nieuw
      afsluitVoor(d - 1)
      veerVoor(d - 1)
      winkelsVoor(d - 1)
    } catch (e) {
      if (ac.signal.aborted) return
      st.etappes[d - 1] = { ...st.etappes[d - 1], route: null, fout: foutTekst(e) }
    }
    st.rekent.delete(d - 1)
    toonLinks()
    tekenKaart()
    werkbalk()
    if (st.details && st.details.soort === 'dag' && st.details.i === d - 1) toonRechts()
  }
  st.dubbel = st.trip.modus !== 'ab' && st.etappes.every((e) => e.rust || e.route) ? P.overlapTocht(st.etappes) : null
  if (st.eersteKeer) {
    st.eersteKeer = false
    if (!st.kant) passKaart(st.etappes.flatMap((e) => (e.route ? [e.route.coords[0], e.route.coords[e.route.coords.length - 1]] : [])).concat(st.etappes.flatMap((e) => (e.route ? e.route.coords.filter((_, k) => k % 50 === 0) : []))))
  }
  alles()
}

/** Tijdelijke afsluitingen op de datum van dag i (B7), uit de POI-laag; daarna opnieuw tekenen als er iets is. */
async function afsluitVoor(i) {
  const e = st.etappes[i]
  if (!e) return
  if (!e.route || !e.datum) {
    // geen datum (meer): oude afsluitingen van een eerdere datum horen er niet meer bij
    if (e.afsluit && e.afsluit.length) { e.afsluit = undefined; toonLinks(); if (st.details && st.details.soort === 'dag' && st.details.i === i) toonRechts() }
    return
  }
  const route = e.route
  const datum = e.datum
  const laag = await laadPoiLaag('afsluitingen', undefined, { omhullende: Geo.omhullende(route.coords.filter((_, k) => k % 20 === 0).concat([route.coords[route.coords.length - 1]]), 500) })
  const nu = st.etappes[i]
  if (!nu || nu.route !== route || nu.datum !== datum) return
  if (!laag) { nu.afsluit = undefined; return } // geen laag (bv. alleen de regio Delft): niets zeggen in plaats van iets ouds
  const oud = JSON.stringify(nu.afsluit || [])
  nu.afsluit = afsluitingenLangs(route.coords, laag, datum, { venster: dagTijden(nu, st.trip.tempo).venster })
  if (JSON.stringify(nu.afsluit) === oud) return
  toonLinks()
  if (st.details && st.details.soort === 'dag' && st.details.i === i) toonRechts()
}

/**
 * Bevoorrading (docs/BEVOORRADING.md, fase 1): de winkels van dag i langs de route en bij de slaapplek, met
 * openingstijden op je datum en geschatte tijd. Uit de POI-laag 'supermarkten'; zonder die laag (regio Delft) alleen
 * de punten uit de graaf, zonder openingstijden.
 */
async function winkelsVoor(i) {
  const e = st.etappes[i]
  if (!e || e.rust || !e.route) return
  const route = e.route
  const datum = e.datum
  const plek = e.slaapplek && e.slaapplek.coords
  const laag = await laadPoiLaag('supermarkten', undefined, { omhullende: Geo.omhullende(route.coords.filter((_, k) => k % 20 === 0).concat(plek ? [plek] : [route.coords[route.coords.length - 1]]), 2000) })
  const nu = st.etappes[i]
  if (!nu || nu.route !== route || nu.datum !== datum) return
  const volgende = st.etappes.slice(i + 1).find((x) => !x.rust)
  const vertrek = /^(\d{1,2}):(\d{2})$/.exec(st.trip.tempo.vertrek || '')
  // op de route zelf: st.etappes wordt tijdens het rekenen van de volgende dag vervangen door een kopie van vóór
  // deze await, en dan zou een veld op de etappe verloren gaan; de route blijft hetzelfde object
  route.winkels = W.winkelsDag(nu, laag, {
    venster: dagTijden(nu, st.trip.tempo).venster,
    vertrekMorgen: volgende && vertrek ? +vertrek[1] * 60 + +vertrek[2] : null,
  })
  toonLinks()
  if (st.details && st.details.soort === 'dag' && st.details.i === i) toonRechts()
}

/** Naam, rederij en vaartijd van de veerponten op dag i, uit de POI-laag; daarna de tijd van die dag opnieuw. */
async function veerVoor(i) {
  const e = st.etappes[i]
  if (!e || !e.route || !(e.route.veerM > 0) || e.route.veren) return
  const route = e.route
  const laag = await laadPoiLaag('veerponten')
  const nu = st.etappes[i]
  if (!laag || !nu || nu.route !== route) return
  route.veren = V.koppelVeren(route, laag)
  if (!route.veren.some(Boolean)) return
  nu.tijd = P.dagTijd(st.trip, i + 1, route)
  toonLinks()
  if (st.details && st.details.soort === 'dag' && st.details.i === i) toonRechts()
}

/** Datums, tijden en van/naar opnieuw zonder te routeren (na een rustdag of een andere datum). */
async function vernieuw() {
  vanNaar()
  st.etappes = await P.rekenEtappes(st.trip, st.etappes, ctx(), { vanaf: Infinity })
  alles()
  st.etappes.forEach((_, i) => { afsluitVoor(i); winkelsVoor(i) })
}

function kiesDag(i, { details = false } = {}) {
  if (i < 0 || i >= st.etappes.length) return
  st.dagNu = i
  if (details || (st.details && st.details.soort === 'dag')) st.details = { soort: 'dag', i }
  toonLinks()
  toonRechts()
  tekenKaart() // licht de dag op en zet de greep op deze dag
  const e = st.etappes[i]
  if (e.route) passKaart(e.route.coords.filter((_, k) => k % 10 === 0).concat([e.route.coords[e.route.coords.length - 1]]))
  else if (e.slaapplek) kaart.setView(e.slaapplek.coords, Math.max(kaart.getZoom(), 12))
}

function synchroonNachten() {
  st.trip.nachten = Math.max(1, st.trip.etappes.filter((e) => e.slaapplek).length)
}

function vervang(i, plek) {
  onthoud()
  const oud = st.trip.etappes[i].slaapplek
  let tot = i + 2
  st.trip.etappes[i].slaapplek = plek.id
  st.trip.etappes[i].boekstatus = 'nog boeken'
  st.etappes[i] = { ...st.etappes[i], slaapplek: plek }
  // een rustdag erna staat op dezelfde plek
  for (let k = i + 1; k < st.trip.etappes.length && st.trip.etappes[k].rust && st.trip.etappes[k].slaapplek === oud; k++) {
    st.trip.etappes[k].slaapplek = plek.id
    st.etappes[k] = { ...st.etappes[k], slaapplek: plek }
    tot = k + 2
  }
  bewaar()
  st.details = { soort: 'dag', i }
  rekenPlan({ vanaf: i + 1, tot })
}

/** Nachtpin losgelaten: de dichtstbijzijnde slaapplek (binnen 5 km) die door de filters komt. */
function sleepNacht(i, punt) {
  const huidig = st.etappes[i].slaapplek
  const beste = (st.filter ? st.filter.over : st.alle).map((p) => ({ p, m: Geo.afstand(punt, p.coords) })).filter((x) => x.m <= 5000).sort((a, b) => a.m - b.m)[0]
  if (!beste) { toast('Geen slaapplek binnen 5 km van die plek die door je filters komt.'); return tekenKaart() }
  if (beste.p.id === huidig.id) return tekenKaart()
  vervang(i, beste.p)
  toast(`Nacht nu bij ${beste.p.naam}`)
}

/** Greep losgelaten: dag i loopt via dat punt (bij een lus vervangt het het tussenpunt op de ring). */
function sleepRoute(i, punt) {
  onthoud()
  const via = [[Math.round(punt[0] * 1e5) / 1e5, Math.round(punt[1] * 1e5) / 1e5]]
  st.trip.etappes[i].via = via
  st.etappes[i] = { ...st.etappes[i], via, varianten: {} }
  bewaar()
  st.details = { soort: 'dag', i }
  rekenPlan({ vanaf: i + 1, tot: i + 1 })
  toast(`Dag ${i + 1} loopt nu via het punt dat je sleepte`)
}

function wegVia(i) {
  onthoud()
  delete st.trip.etappes[i].via
  const { via: _via, ...rest } = st.etappes[i]
  st.etappes[i] = { ...rest, varianten: {} }
  bewaar()
  rekenPlan({ vanaf: i + 1, tot: i + 1 })
}

function rustdag(i) {
  onthoud()
  const e = st.trip.etappes[i]
  st.trip.etappes.splice(i + 1, 0, { slaapplek: e.slaapplek, variant: 'standaard', rust: true, boekstatus: e.boekstatus })
  st.etappes.splice(i + 1, 0, { slaapplek: st.etappes[i].slaapplek, variant: 'standaard', rust: true, route: null, km: 0, tijd: { minuten: 0 } })
  synchroonNachten()
  bewaar()
  st.details = { soort: 'dag', i: i + 1 }
  st.dagNu = i + 1
  vernieuw()
  toast('Rustdag toegevoegd')
}

function wegRustdag(i) {
  onthoud()
  st.trip.etappes.splice(i, 1)
  st.etappes.splice(i, 1)
  synchroonNachten()
  bewaar()
  st.details = null
  st.dagNu = Math.max(0, i - 1)
  vernieuw()
}

function wegNacht(i) {
  onthoud()
  let weg = 1
  while (st.trip.etappes[i + weg] && st.trip.etappes[i + weg].rust) weg++
  st.trip.etappes.splice(i, weg)
  st.etappes.splice(i, weg)
  synchroonNachten()
  bewaar()
  st.details = { soort: 'dag', i }
  st.dagNu = i
  rekenPlan({ vanaf: i + 1, tot: i + 1 })
  toast('Nacht weggehaald: twee dagen zijn er nu één')
}

// ---------- zelf plannen (Ronde 2, R2) ----------
/** Zonder voorstel: één dag van start naar eind, en dan zelf nachten toevoegen (Extra nacht of Dag splitsen). */
function zelfPlannen() {
  const t = st.trip
  if (t.modus !== 'ab' || !t.start || !t.eind) return toast(H.nogNodig(t) || 'Kies eerst een start en een eind.')
  onthoud()
  const variant = t.omweg > 0 ? 'groen' : 'standaard'
  st.trip.etappes = [{ slaapplek: null, variant, rust: false, boekstatus: 'nog boeken' }]
  bewaar()
  st.etappes = [{ slaapplek: null, variant, rust: false }]
  Object.assign(st, { voorstel: null, fase: 'plan', dagNu: 0, details: null, eersteKeer: true, fout: null, dubbel: null })
  rekenPlan()
}

/** Dag i in tweeën: een slaapplek bij het midden van de route, die door je filters komt. */
function splits(i) {
  const e = st.etappes[i]
  if (!e || !e.route) return
  const inTocht = st.etappes.filter((x) => x.slaapplek).map((x) => x.slaapplek.id)
  const keuze = plekVoorGat(e.route, st.filter ? st.filter.over : st.alle, { uitsluiten: inTocht })
  if (!keuze) return toast('Geen slaapplek bij het midden van deze dag die door je filters komt. Zet een filter uit, of tik zelf een plek op de kaart.')
  extraNacht(i, keuze.plek)
  toast(`Nacht bij ${keuze.plek.naam}: ongeveer ${kmTekstKort(keuze.dag1Km)} en ${kmTekstKort(keuze.dag2Km)} km`)
}
const kmTekstKort = (x) => Math.round(x).toLocaleString('nl-NL')

/** De nachten van een A-naar-B-tocht (geen rustdagen): indexen in st.etappes. */
const nachtIndexen = () => st.etappes.map((x, k) => (x.slaapplek && !x.rust && !x.rondje ? k : -1)).filter((k) => k >= 0)

/** Zet de nachten in deze volgorde (lijst van slaapplekken, even lang als nachtIndexen()) en reken wat veranderde. */
function zetNachten(plekken) {
  const idx = nachtIndexen()
  let eerste = Infinity
  let laatste = -1
  idx.forEach((k, n) => {
    if (st.etappes[k].slaapplek.id === plekken[n].id) return
    st.trip.etappes[k] = { ...st.trip.etappes[k], slaapplek: plekken[n].id, boekstatus: 'nog boeken' }
    delete st.trip.etappes[k].via
    const { via: _v, route: _r, ...rest } = st.etappes[k]
    st.etappes[k] = { ...rest, slaapplek: plekken[n], varianten: {} }
    // de dag erna begint nu ergens anders: zijn versleepte punt en varianten horen bij de oude start
    if (st.etappes[k + 1]) {
      if (st.trip.etappes[k + 1]) {
        const { via: _v3, ...tna } = st.trip.etappes[k + 1]
        st.trip.etappes[k + 1] = tna
      }
      const { via: _v2, ...na } = st.etappes[k + 1]
      st.etappes[k + 1] = { ...na, varianten: {} }
    }
    eerste = Math.min(eerste, k)
    laatste = Math.max(laatste, k)
  })
  if (laatste < 0) return false
  bewaar()
  rekenPlan({ vanaf: eerste + 1, tot: laatste + 2 })
  return true
}

function schuifNacht(i, richting) {
  const idx = nachtIndexen()
  const pos = idx.indexOf(i)
  const ander = pos + richting
  if (pos < 0 || ander < 0 || ander >= idx.length) return
  if (st.etappes.some((x) => x.rust)) return toast('Haal eerst de rustdagen weg; daarna kun je de nachten verschuiven.')
  onthoud()
  const plekken = idx.map((k) => st.etappes[k].slaapplek)
  ;[plekken[pos], plekken[ander]] = [plekken[ander], plekken[pos]]
  zetNachten(plekken)
  st.details = { soort: 'dag', i: idx[ander] }
  st.dagNu = idx[ander]
  toast(`${plekken[ander].naam} is nu nacht ${ander + 1}`)
}

/** Zoals een routeplanner tussenstops ordent: de volgorde met de kortste tocht (hemelsbreed). */
function opVolgorde() {
  if (st.etappes.some((x) => x.rust)) return toast('Haal eerst de rustdagen weg; daarna kan de planner de nachten ordenen.')
  const idx = nachtIndexen()
  const plekken = idx.map((k) => st.etappes[k].slaapplek)
  const volgorde = besteVolgorde(st.trip.start.coords, st.trip.eind.coords, plekken.map((p) => p.coords))
  const nieuw = volgorde.map((k) => plekken[k])
  if (nieuw.every((p, n) => p.id === plekken[n].id)) return toast('De nachten staan al in de kortste volgorde')
  onthoud()
  zetNachten(nieuw)
  toast('Nachten op volgorde gezet')
}

function extraNacht(na, plek) {
  onthoud()
  st.trip.etappes.splice(na, 0, { slaapplek: plek.id, variant: 'standaard', rust: false, boekstatus: 'nog boeken' })
  st.etappes.splice(na, 0, { slaapplek: plek, variant: 'standaard', rust: false })
  synchroonNachten()
  bewaar()
  st.details = { soort: 'dag', i: na }
  st.dagNu = na
  rekenPlan({ vanaf: na + 1, tot: na + 2 })
}

function variant(i, v) {
  onthoud()
  st.trip.etappes[i].variant = v
  const e = st.etappes[i]
  bewaar()
  if (e.varianten && e.varianten[v]) {
    st.etappes[i] = { ...e, variant: v, route: e.varianten[v] }
    vernieuw()
  } else {
    st.etappes[i] = { ...e, variant: v }
    rekenPlan({ vanaf: i + 1, tot: i + 1 })
  }
}

function boekstatus(i, s) {
  onthoud()
  const id = st.trip.etappes[i].slaapplek
  st.trip.etappes[i].boekstatus = s
  // dezelfde plek in de nachten erna (rustdag) krijgt dezelfde status
  for (let k = i + 1; k < st.trip.etappes.length && st.trip.etappes[k].slaapplek === id; k++) st.trip.etappes[k].boekstatus = s
  bewaar()
  toonLinks()
  toonRechts()
}

/** Andere slaapplekken binnen 8 km van die van dag i, die door de filters komen. */
function zoekAlternatieven(i) {
  const e = st.etappes[i]
  const lijst = (st.filter ? st.filter.over : st.alle)
    .filter((p) => p.id !== e.slaapplek.id)
    .map((p) => ({ plek: p, km: Geo.afstand(p.coords, e.slaapplek.coords) / 1000, status: e.datum ? statusVan(p, e.datum) : 'onbekend' }))
    .filter((a) => a.km <= 8 && a.status !== 'dicht')
    .sort((a, b) => a.km - b.km)
    .slice(0, 6)
  st.alternatieven = lijst
}

// ---------- boeken, checklist, export ----------
function gidsTrip() {
  const t = st.trip
  return {
    naam: H.tochtNaam(t),
    startdatum: t.startdatum,
    personen: t.personen,
    hond: t.hond,
    etappes: st.etappes.map((e, i) => ({
      dag: i + 1,
      datum: e.datum,
      van: e.van,
      naar: e.naar,
      slaapplek: e.slaapplek ? { ...e.slaapplek, boekstatus: t.etappes[i] ? t.etappes[i].boekstatus : 'nog boeken' } : null,
      km: e.route ? V.loopKm(e.route) : e.rust ? 0 : null,
      veerKm: e.route ? V.veerKm(e.route) : 0,
      onverhardPct: e.route ? 100 * V.onverhardLopen(e.route) : null,
      stijgen: e.route ? e.route.stijgen : null,
      dalen: e.route ? e.route.dalen : null,
      tijdMin: e.tijd ? e.tijd.minuten : null,
      waarschuwingen: dagWaarschuwingen(e, t).map((w) => w.tekst),
      hoogte: e.route ? e.route.hoogte : null,
      lijn: e.route && e.route.optie && e.route.optie.traject ? e.route.optie.traject.coords : e.route ? e.route.coords.map(([la, lo]) => [lo, la]) : null,
    })),
  }
}

function boekRijen() {
  const g = gidsTrip()
  const rijen = boekingslijst(g, { personen: st.trip.personen, hond: st.trip.hond })
  // per rij de index van de eerste dag met die nacht (voor de statusknoppen)
  const nachtIndex = []
  st.etappes.forEach((e, i) => { if (e.slaapplek) nachtIndex.push(i) })
  return rijen.map((r) => ({ ...r, i: nachtIndex[r.nachten[0] - 1] }))
}

const CHECK = 'paadjes.checklist.v1'
function afgevinkt() {
  try { return new Set(JSON.parse(leesOpslag(localStorage, CHECK)) || []) } catch { return new Set() }
}
function vink(id, aan) {
  const s = afgevinkt()
  if (aan) s.add(id)
  else s.delete(id)
  try { localStorage.setItem(CHECK, JSON.stringify([...s])) } catch { /* geen opslag */ }
}

function checklist() {
  const t = st.trip
  const et = st.etappes
  const items = []
  const nachten = et.filter((e) => e.slaapplek && !e.rust)
  if (nachten.some((e) => e.slaapplek.categorie === 'Groene Boekje')) items.push({ id: 'nkk', tekst: 'Natuurkampeerkaart mee', uitleg: 'Verplicht op terreinen uit het Groene Boekje.' })
  const rijen = boekRijen()
  const tel = telStatus(rijen)
  items.push({ id: 'boeken', tekst: 'Alle nachten aangevraagd of bevestigd', uitleg: `${tel.bevestigd} van ${rijen.length} bevestigd, ${tel.aangevraagd} aangevraagd.` })
  items.push({ id: 'gpx', tekst: 'GPX op je telefoon of horloge', uitleg: 'Elke dag een eigen track, met de slaapplekken als punt.' })
  et.forEach((e, i) => {
    const d = e.route ? droogsteStuk(e.route) : null
    if (d && d.bekend && d.km > t.waterKm) items.push({ id: `water-${i}`, tekst: `Genoeg water voor dag ${i + 1}`, uitleg: `${Math.round(d.km)} km zonder kraan, winkel of café langs de route.` })
    if (e.route && e.route.veerM > 0) items.push({ id: `veer-${i}`, tekst: `Vaartijden van de veerpont op dag ${i + 1} nagekeken` })
    if (e.route && dagTijden(e, t.tempo).naDonker) items.push({ id: `lamp-${i}`, tekst: 'Hoofdlamp mee', uitleg: `Dag ${i + 1} eindigt na zonsondergang.` })
  })
  const eten = bevoorrading(et, { etenDagen: t.etenDagen })
  if (eten) items.push({ id: 'eten', tekst: `Eten mee voor ${eten.reeks.length} dagen`, uitleg: eten.tekst })
  if (t.eind && st.stations) {
    const s = S.dichtsteStation(t.eind.coords, st.stations)
    if (s) items.push({ id: 'terug', tekst: 'Terugreis gepland', uitleg: `Station ${s.naam} ligt ${s.km.toLocaleString('nl-NL')} km (hemelsbreed) van het eind.` })
  }
  items.push({ id: 'offline', tekst: 'Tocht offline klaargezet', uitleg: st.offline && st.offline.link === offlineLink() ? `Klaar, ${st.offline.kb} kB in deze browser.` : 'Met de knop Offline onder de dagen.' })
  items.push({ id: 'weer', tekst: 'Weerbericht bekeken, de dag voor vertrek' })
  items.push({ id: 'stroom', tekst: 'Telefoon opgeladen en een powerbank mee', uitleg: 'Bij nood: 112.' })
  return items
}

function download(naam, tekst, type) {
  const url = URL.createObjectURL(new Blob([tekst], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = naam
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function gpx(dag = null) {
  const g = gidsTrip()
  download(gpxBestandsnaam(g.naam, dag), maakTochtGpx(g, { naam: g.naam, dag }), 'application/gpx+xml')
  toast(dag == null ? 'GPX van de hele tocht gedownload' : `GPX van dag ${dag + 1} gedownload`)
}

function gpxVariant(i, k) {
  const x = st.details && Array.isArray(st.details.varianten) ? st.details.varianten[k] : null
  if (!x) return
  const g = gidsTrip()
  const r = x.route
  const naam = `${g.naam}, dag ${i + 1}, ${'ABC'[k]}`
  g.etappes[i] = { ...g.etappes[i], km: V.loopKm(r), veerKm: V.veerKm(r), onverhardPct: 100 * V.onverhardLopen(r), stijgen: r.stijgen, dalen: r.dalen, hoogte: r.hoogte,
    lijn: r.optie && r.optie.traject ? r.optie.traject.coords : r.coords.map(([la, lo]) => [lo, la]) }
  download(gpxBestandsnaam(naam, i), maakTochtGpx(g, { naam, dag: i }), 'application/gpx+xml')
  toast(`GPX van variant ${'ABC'[k]} gedownload`)
}

async function vergelijkVarianten(i) {
  if (st.details && st.details.varianten) { st.details = { soort: 'dag', i }; return toonRechts() }
  st.details = { soort: 'dag', i, varianten: 'laden' }
  toonRechts()
  try {
    const lijst = await P.variantenVan(st.trip, st.etappes[i], ctx())
    if (!st.details || st.details.i !== i) return
    st.details = { soort: 'dag', i, varianten: lijst }
  } catch (e) {
    if (!st.details || st.details.i !== i) return
    st.details = { soort: 'dag', i, varianten: `Varianten rekenen lukte niet: ${foutTekst(e)}` }
  }
  toonRechts()
  tekenVarianten()
}

function kiesVariant(i, k) {
  const x = st.details.varianten[k]
  onthoud()
  const e = st.etappes[i]
  Object.assign(st.trip.etappes[i], { variant: x.variant, ...(x.variant === 'anders' ? { keuze: x.keuze } : {}) })
  st.etappes[i] = { ...e, variant: x.variant, keuze: x.keuze, route: x.route, varianten: { ...(e.varianten || {}), [x.variant]: x.route } }
  bewaar()
  vernieuw().then(tekenVarianten)
}

/** De varianten van de open dag in grijs met een letter op de kaart (de gekozen in kleur). */
function tekenVarianten() {
  const d = st.details
  if (!d || !Array.isArray(d.varianten)) return
  d.varianten.forEach((x, k) => { if (x.route !== st.etappes[d.i].route) routes.neutraal(x.route.coords, { letter: 'ABC'[k], opKlik: () => kiesVariant(d.i, k) }) })
}

function reisgids() {
  const w = window.open('', '_blank')
  if (!w) return toast('Je browser hield het nieuwe venster tegen. Sta pop-ups toe voor deze site.')
  w.document.write(reisgidsHtml(gidsTrip(), { basisUrl: new URL('.', location.href).href, gemaakt: new Date().toISOString().slice(0, 10) }))
  w.document.close()
}

// ---------- afbreken: naar een station of bushalte (Ronde 2, R4: in het menu van een dag) ----------
async function nood() {
  st.details = { soort: 'stations', melding: 'Je plek bepalen…' }
  toonRechts()
  let pos = null
  let bron = 'kaart'
  if (navigator.geolocation) {
    try {
      pos = await new Promise((ok, nee) => navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude]), nee, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }))
      bron = 'gps'
    } catch {
      pos = null
    }
  }
  if (!pos) {
    const c = kaart.getCenter()
    pos = [c.lat, c.lng]
  }
  const metAfstand = (naam, soort, coords) => ({ naam, soort, coords, km: Geo.afstand(pos, coords) / 1000, peiling: Geo.peiling(pos, coords) })
  const treinen = (st.stations || []).map((s) => metAfstand(s.naam, 'trein', [s.lat, s.lon])).sort((a, b) => a.km - b.km).slice(0, 2)
  st.details = { soort: 'stations', melding: 'Haltes zoeken…' }
  toonRechts()
  const bus = await zoekHaltes(pos, 2000).then((l) => l.filter((h) => h.soort !== 'trein').slice(0, 3).map((h) => metAfstand(h.naam, h.soort, h.coords))).catch(() => [])
  const lijst = [...bus, ...treinen].sort((a, b) => a.km - b.km)
  if (!lijst.length) {
    st.details = { soort: 'stations', melding: 'Geen station of bushalte gevonden: de planner heeft de graaf van heel Nederland nodig voor stations, en internet voor bushaltes. Zoek in je reisapp of bel bij nood 112.' }
    return toonRechts()
  }
  st.nood = { pos, lijst }
  st.details = { soort: 'stations', lijst, bron }
  toonRechts()
  routes.station(lijst[0])
}

async function routeNaarStation(i) {
  const s = st.nood && st.nood.lijst[i]
  if (!s) return
  toast(`Route naar ${s.naam} rekenen…`)
  try {
    st.nood.route = await routeer([st.nood.pos, s.coords], { soort: 'etappe' })
    tekenKaart()
    routes.station(s)
    passKaart(st.nood.route.coords)
    toast(`${s.naam}: ${st.nood.route.km.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} km lopen`)
  } catch (e) {
    toast(`Geen route: ${foutTekst(e)}`)
  }
}

// ---------- contextmenu op de kaart ----------
let menuPunt = null
function openMenu(punt, x, y) {
  menuPunt = punt
  const m = st.trip.modus
  const items = [...(m === 'vast' ? [] : [['start', 'Start hier']]), ...(m === 'ab' ? [['eind', 'Eind hier']] : []), ['buurt', 'Overnachting hier zoeken']]
  menu.innerHTML = items.map(([a, t]) => `<button type="button" role="menuitem" data-menu="${a}">${t}</button>`).join('')
  menu.hidden = false
  const r = menu.getBoundingClientRect()
  menu.style.left = `${Math.min(x, innerWidth - r.width - 8)}px`
  menu.style.top = `${Math.min(y, innerHeight - r.height - 8)}px`
  menu.querySelector('button').focus()
}
function sluitMenu() {
  menu.hidden = true
  menuPunt = null
}
menu.addEventListener('click', (e) => {
  const b = e.target.closest('[data-menu]')
  if (!b || !menuPunt) return
  const punt = menuPunt
  sluitMenu()
  const a = b.dataset.menu
  if (a === 'start' || a === 'eind') {
    if (st.fase !== 'opzet') { st.fase = 'opzet'; st.voorstel = null }
    kiesOpKaart(a, punt)
  } else {
    const lijst = (st.filter ? st.filter.over : st.alle).map((p) => ({ plek: p, km: Geo.afstand(punt, p.coords) / 1000 })).filter((x) => x.km <= 5).sort((x, y) => x.km - y.km).slice(0, 8)
    st.details = { soort: 'buurt', lijst }
    toonRechts()
  }
})
menu.addEventListener('keydown', (e) => {
  const knoppen = [...menu.querySelectorAll('button')]
  const i = knoppen.indexOf(document.activeElement)
  if (e.key === 'ArrowDown') { e.preventDefault(); knoppen[(i + 1) % knoppen.length].focus() }
  if (e.key === 'ArrowUp') { e.preventDefault(); knoppen[(i - 1 + knoppen.length) % knoppen.length].focus() }
})
kaart.on('contextmenu', (e) => openMenu([e.latlng.lat, e.latlng.lng], e.originalEvent.clientX, e.originalEvent.clientY))
kaart.on('click', (e) => {
  sluitMenu()
  if (st.kies) {
    const wat = st.kies
    st.kies = null
    kaartmelding('')
    kiesOpKaart(wat, [e.latlng.lat, e.latlng.lng])
  }
})
document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) sluitMenu() })

// ---------- plek op de kaart ----------
function toonPlek(p) {
  st.details = { soort: 'plek', plek: p }
  plekken.licht(p.id)
  toonRechts()
}

// ---------- knoppen ----------
const ACTIES = {
  'kant-open': () => kantOpen(),
  'kant-sluit': kantSluit,
  'kant-alle': () => { Object.assign(st.kant, { gebied: null, tocht: null, lijnen: null }); kantAdres(); alles(); kantBeeld(); kopFocus() },
  'kant-gebied': (b) => kantGebied(b.dataset.id),
  'kant-tocht': (b) => kantTocht(b.dataset.id),
  'kant-nachten': (b) => { st.kant.filters.nachten = st.kant.filters.nachten === +b.dataset.n ? null : +b.dataset.n; kantVernieuw() },
  'kant-vorm': (b) => { st.kant.filters.vorm = st.kant.filters.vorm === b.dataset.v ? null : b.dataset.v; kantVernieuw() },
  'kant-wis': () => { st.kant.filters = {}; kantVernieuw() },
  'kant-lopen': kantLopen,
  'kant-gpx': kantGpx,
  'kant-link': async () => {
    try {
      await navigator.clipboard.writeText(kantDeelLink())
      toast('Link gekopieerd. Wie hem opent, ziet deze tocht.')
    } catch {
      toast('Kopiëren lukte niet. Kopieer het adres uit de adresbalk.')
    }
  },
  'paneel-links': (b) => {
    const open = kamp.dataset.links !== 'dicht'
    kamp.dataset.links = open ? 'dicht' : 'open'
    b.setAttribute('aria-pressed', String(!open))
    setTimeout(() => kaart.invalidateSize(), 50)
  },
  'paneel-rechts': () => {
    if (st.details) st.details = null
    else if (st.fase === 'plan') st.details = { soort: 'dag', i: st.dagNu ?? 0 }
    else if (st.fase === 'voorstellen') st.details = { soort: 'vergelijk' }
    else return toast('Kies een dag of een slaapplek op de kaart.')
    toonRechts()
    setTimeout(() => kaart.invalidateSize(), 50)
  },
  'sluit-details': () => { st.details = null; toonRechts(); setTimeout(() => kaart.invalidateSize(), 50) },
  ongedaan,
  link: async () => {
    bewaar()
    try {
      await navigator.clipboard.writeText(kantDeelLink())
      toast('Link gekopieerd. Wie hem opent, ziet dezelfde tocht.')
    } catch {
      toast('Kopiëren lukt niet: kopieer de adresbalk.')
    }
  },
  boeken: () => { st.details = { soort: 'boeken' }; toonRechts() },
  checklist: () => { st.details = { soort: 'checklist' }; toonRechts() },
  vergelijk: () => { st.details = { soort: 'vergelijk' }; toonRechts() },
  'gpx-alles': () => gpx(null),
  'gpx-dag': (b) => gpx(+b.dataset.i),
  reisgids,
  nood,
  'route-station': (b) => routeNaarStation(+b.dataset.i),
  wissel: () => wijzig((t) => { [t.start, t.eind] = [t.eind, t.start] }),
  'wis-plaats': (b) => {
    wijzig((t) => { t[b.dataset.wat] = null })
    const el = $(`#z-${b.dataset.wat}`)
    if (el) el.focus()
  },
  'kies-op-kaart': (b) => {
    st.kies = st.kies === b.dataset.wat ? null : b.dataset.wat
    kaartmelding(st.kies ? `Klik op de kaart voor je ${st.kies === 'start' ? 'start' : 'eind'}. Esc om te stoppen.` : '')
    toonLinks()
  },
  'kies-plaats': (b) => zetPlaats(b.dataset.wat, st.zoek[b.dataset.wat].resultaten[+b.dataset.i]),
  stap: (b) => {
    const veld = b.dataset.veld
    const d = +b.dataset.d
    wijzig((t) => {
      if (veld === 'dagKm') t.dagKm = Math.min(60, Math.max(4, t.dagKm + d))
      if (veld === 'nachten') { t.nachten = Math.min(14, Math.max(1, (t.nachten || 2) + d)); t.kmPerDag = null }
      if (veld === 'personen') t.personen = Math.min(12, Math.max(1, t.personen + d))
    })
  },
  soort: (b) => wijzig((t) => {
    const s = b.dataset.soort
    t.filters.soorten = t.filters.soorten.includes(s) ? t.filters.soorten.filter((x) => x !== s) : [...t.filters.soorten, s]
  }),
  voorstellen: maakVoorstellen,
  modus: (b) => {
    const m = b.dataset.modus
    if (m === st.trip.modus) return
    onthoud()
    wijzig((t) => {
      if (t.modus !== 'ab' && m === 'ab') t.eind = null // de auto of de camping is geen eindpunt meer
      t.modus = m
    })
  },
  komen: (b) => {
    const v = b.dataset.v || null
    wijzig((t) => { t.komen = v })
    const knop = $(`[data-actie="komen"][data-v="${b.dataset.v}"]`)
    if (knop) knop.focus()
  },
  parkeer: (b) => {
    const x = st.parkeren && st.parkeren[+b.dataset.i]
    if (!x) return
    wijzig((t) => { t.start = { naam: x.naam || 'Parkeerplaats', coords: x.coords, station: false } })
    kaart.setView(x.coords, Math.max(kaart.getZoom(), 14))
    toast('Je start nu bij deze parkeerplaats')
  },
  'kies-vast': (b) => kiesVast(st.perId.get(b.dataset.id)),
  'wis-vast': () => {
    wijzig((t) => { t.vast = null })
    const el = $('#z-vast')
    if (el) el.focus()
  },
  'ander-rondje': (b) => {
    const i = +b.dataset.i
    onthoud()
    const k = ((st.trip.etappes[i].keuze ?? i) + 1) % 4
    st.trip.etappes[i].keuze = k
    st.etappes[i] = { ...st.etappes[i], keuze: k }
    bewaar()
    rekenPlan({ vanaf: i + 1, tot: i + 1 })
  },
  'vergelijk-varianten': (b) => vergelijkVarianten(+b.dataset.i),
  offline: bewaarOffline,
  'weg-via': (b) => wegVia(+b.dataset.i),
  'offline-weg': wegOffline,
  'kies-variant': (b) => kiesVariant(+b.dataset.i, +b.dataset.k),
  'gpx-variant': (b) => gpxVariant(+b.dataset.i, +b.dataset.k),
  stop: () => {
    if (st.afbreken) st.afbreken.abort()
    st.fase = 'opzet'
    alles()
  },
  'naar-opzet': () => {
    if (st.afbreken) st.afbreken.abort()
    onthoud()
    st.rekent.clear()
    Object.assign(st, { fase: 'opzet', details: null, etappes: [] })
    st.trip.etappes = []
    bewaar()
    alles()
  },
  'naar-voorstellen': () => {
    if (st.afbreken) st.afbreken.abort()
    onthoud()
    st.rekent.clear()
    Object.assign(st, { fase: 'voorstellen', details: null })
    alles()
  },
  'kies-voorstel': (b) => kiesVoorstel(+b.dataset.i),
  'plan-voorstel': (b) => werkUit(+b.dataset.i),
  dag: (b) => kiesDag(+b.dataset.i, { details: true }),
  opnieuw: (b) => rekenPlan({ vanaf: +b.dataset.i + 1, tot: +b.dataset.i + 1 }),
  variant: (b) => variant(+b.dataset.i, b.dataset.v),
  boekstatus: (b) => boekstatus(+b.dataset.i, b.dataset.s),
  'andere-plek': (b) => {
    const i = +b.dataset.i
    const open = !(st.details && st.details.anders)
    if (open) zoekAlternatieven(i)
    st.details = { soort: 'dag', i, anders: open }
    toonRechts()
  },
  vervang: (b) => vervang(+b.dataset.i, st.perId.get(b.dataset.id)),
  rustdag: (b) => rustdag(+b.dataset.i),
  'weg-rustdag': (b) => wegRustdag(+b.dataset.i),
  'weg-nacht': (b) => wegNacht(+b.dataset.i),
  'vervang-nacht': (b) => {
    const n = +b.dataset.nacht
    let k = 0
    const i = st.etappes.findIndex((e) => e.slaapplek && ++k === n)
    if (i >= 0) vervang(i, st.perId.get(b.dataset.id))
  },
  'extra-nacht': (b) => extraNacht(+b.dataset.na, st.perId.get(b.dataset.id)),
  zelf: zelfPlannen,
  splits: (b) => splits(+b.dataset.i),
  'nacht-eerder': (b) => schuifNacht(+b.dataset.i, -1),
  'nacht-later': (b) => schuifNacht(+b.dataset.i, 1),
  'op-volgorde': opVolgorde,
  herhaal,
  'toon-plek': (b) => {
    const p = st.perId.get(b.dataset.id)
    if (!p) return
    kaart.setView(p.coords, Math.max(kaart.getZoom(), 13))
    toonPlek(p)
  },
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-actie]')
  if (!b || b.disabled) return
  const f = ACTIES[b.dataset.actie]
  if (f) f(b, e)
})

// velden
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.dataset.zoek) zoek(el.dataset.zoek, el.value)
  else if (el.dataset.zoekPlek) zoekVast(el.value)
})
document.addEventListener('change', (e) => {
  const el = e.target
  const id = el.id
  if (el.dataset.check) return vink(el.dataset.check, el.checked)
  const zonder = { opnieuwTekenen: false }
  if (id === 'v-datum') wijzig((t) => { t.startdatum = el.value || null })
  else if (id === 'v-hond') wijzig((t) => { t.hond = el.checked; t.filters.hond = el.checked }, zonder)
  else if (id === 'v-tempo') wijzig((t) => { t.tempo.minPerKm = +el.value }, zonder)
  else if (id === 'v-vertrek') wijzig((t) => { t.tempo.vertrek = el.value || '09:30' }, zonder)
  else if (id === 'v-moe') wijzig((t) => { t.vermoeidheid = +el.value }, zonder)
  else if (id === 'v-strook') wijzig((t) => { t.corridorKm = +el.value }, zonder)
  else if (id === 'v-water') wijzig((t) => { t.waterKm = +el.value }, zonder)
  else if (id === 'v-eten') wijzig((t) => { t.etenDagen = +el.value }, zonder)
  else if (id === 'v-overlap') wijzig((t) => { t.maxOverlap = +el.value }, zonder)
  else if (id === 'v-omweg') wijzig((t) => { t.omweg = +el.value }, zonder)
  else if (id === 'f-open') wijzig((t) => { t.filters.openOpDatum = el.checked }, zonder)
  else if (id === 'f-onbekend') wijzig((t) => { t.filters.onbekendToestaan = el.checked }, zonder)
  else if (id === 'f-jaar') wijzig((t) => { t.filters.heleJaar = el.checked }, zonder)
})

// zoekveld als combobox: pijltjes, Enter, Esc
links.addEventListener('keydown', (e) => {
  const el = e.target
  if (!el.dataset || !el.dataset.zoek) return
  const z = st.zoek[el.dataset.zoek]
  if (!z.resultaten.length) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    z.open = true
    z.index = (z.index + (e.key === 'ArrowDown' ? 1 : -1) + z.resultaten.length) % z.resultaten.length
    toonLinks()
  } else if (e.key === 'Enter') {
    e.preventDefault()
    zetPlaats(el.dataset.zoek, z.resultaten[Math.max(0, z.index)])
  } else if (e.key === 'Escape' && z.open) {
    e.stopPropagation()
    z.open = false
    toonLinks()
  }
})

// hover in de dagenlijst: de dag licht op de kaart op
links.addEventListener('mouseover', (e) => {
  const li = e.target.closest('.dag')
  if (li) routes.licht(+li.dataset.i)
})
links.addEventListener('mouseleave', () => routes.licht(st.dagNu))
links.addEventListener('focusin', (e) => {
  const li = e.target.closest('.dag')
  if (li) routes.licht(+li.dataset.i)
})

// ---------- toetsenbord ----------
const inVeld = (el) => el && (el.matches('input, select, textarea, [contenteditable]') || el.closest('#kaart'))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!menu.hidden) return sluitMenu()
    if (st.kies) { st.kies = null; kaartmelding(''); return toonLinks() }
    if (st.details) { st.details = null; toonRechts(); return }
    return
  }
  if (st.kant) return // de sneltoetsen werken op je eigen tocht, die nu niet in beeld is
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !(e.target.matches && e.target.matches('input, textarea'))) {
    e.preventDefault()
    return ongedaan()
  }
  const toets = e.key.toLowerCase()
  if ((e.ctrlKey || e.metaKey) && ((e.shiftKey && toets === 'z') || (!e.shiftKey && toets === 'y')) && !(e.target.matches && e.target.matches('input, textarea'))) {
    e.preventDefault()
    return herhaal()
  }
  if (e.ctrlKey || e.metaKey || e.altKey || inVeld(e.target)) return
  const cijfer = /^[1-9]$/.test(e.key) ? +e.key - 1 : null
  if (st.fase === 'plan' && st.etappes.length) {
    if (e.key === 'ArrowRight') { e.preventDefault(); kiesDag(Math.min(st.etappes.length - 1, (st.dagNu ?? -1) + 1)) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); kiesDag(Math.max(0, (st.dagNu ?? 1) - 1)) }
    else if (cijfer != null) kiesDag(cijfer, { details: true })
  } else if (st.fase === 'voorstellen' && st.voorstel) {
    const n = st.voorstel.voorstellen.length
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); kiesVoorstel(Math.min(n - 1, st.keuze + 1)) }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); kiesVoorstel(Math.max(0, st.keuze - 1)) }
    else if (cijfer != null && cijfer < n) kiesVoorstel(cijfer)
  }
})

// thema: de kaart en de routelijnen volgen de tokens. weergave.js volgt de systeeminstellingen en een keuze in de
// app eromheen (storage) en laat het weten met 'paadjes:thema'.
document.addEventListener('paadjes:thema', () => {
  wisselThema()
  tekenKaart()
})
Weergave.luister()

// een gedeelde link openen terwijl de pagina al open is
addEventListener('hashchange', () => {
  const kant = /(?:^|[#&])kant(?:=([\w-]+))?(?:&|$)/.exec(location.hash)
  if (kant) {
    const nu = st.kant && (st.kant.tocht ? st.kant.tocht.id : st.kant.gebied)
    if (!st.kant || (kant[1] || null) !== (nu || null)) kantOpen(kant[1] || null)
    return
  }
  const t = M.uitLink(location.hash)
  if (!t || (!st.kant && JSON.stringify(M.normaliseer(t)) === JSON.stringify(st.trip))) return
  st.kant = null // een gedeelde tocht gaat voor de kant-en-klare tochten
  st.trip = t
  Object.assign(st, { fase: 'opzet', voorstel: null, etappes: [], details: null })
  filter()
  herstelPlan()
  alles()
})

// ---------- start ----------
// terug naar de gewone app met dezelfde vlaggen (?graaf=, ?router=)
// Ronde 2 (R3): de soortkeuze bovenaan is dezelfde als in de app. Rondje, A naar B en Meer gaan naar de app; de
// tocht blijft hier staan (en in de opslag), dus terug naar Kamperen is één tik zonder iets kwijt te raken.
const merk = document.querySelector('.merk')
const appLink = () => { const q = new URLSearchParams(location.search); q.delete('ingebed'); return './' + (q.toString() ? '?' + q : '') }
if (merk) merk.href = appLink()
document.addEventListener('click', (e) => {
  const b = e.target.closest('#soortkeuze [data-soort], .merk') // niet de filterchips: die hebben ook data-soort
  if (!b || b.dataset.soort === 'kamperen') return
  e.preventDefault()
  if (INGEBED) return naarApp({ soort: b.dataset.soort })
  location.href = appLink() // los geopend (zou niet moeten: de pagina stuurt door), dan gewoon naar de app
})
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {})
const kaartUitApp = (new URLSearchParams(location.search).get('kaart') || '').split(',').map(Number)
if (st.trip.start && st.trip.eind) passKaart([st.trip.start.coords, st.trip.eind.coords])
else if (kaartUitApp.length === 3 && kaartUitApp.every(Number.isFinite)) kaart.setView([kaartUitApp[0], kaartUitApp[1]], Math.min(14, Math.max(9, kaartUitApp[2])))
alles()
laadData()
if (/(?:^|[#&])kant(?:=|$|&)/.test(location.hash)) kantOpen((/(?:^|[#&])kant=([\w-]+)/.exec(location.hash) || [])[1] || null, { focus: false }) // via een link: geen focus vooraf
laadParkeren()
laadOv()
// voor tests en foutzoeken (de Playwright-tests gebruiken de knoppen, niet dit)
window.kamperen = { st }
