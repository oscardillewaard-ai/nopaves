// Kampeerplanner: de kaart (Leaflet met de vectorkaart van Paadjes, zoals in app.js) en wat erop getekend
// wordt: slaapplekken, de basisroute, de dagen per ondergrond, nachten, start en eind. Kleuren en diktes alleen
// uit de tokens (tokens.css, kaarttokens.js).

import { kaartStijl, koppelKorrels, kanWebgl, KAART_BRON } from '../kaartstijl.js'
import { routeTokens, kaartTokens, kiesRand } from '../kaarttokens.js'
import { kaartNu, snelknoppen } from '../weergave.js'
import { opgeteld, stukLangs, puntLangs } from './geo.js'

/* global L */

const css = (naam) => getComputedStyle(document.documentElement).getPropertyValue(naam).trim()
const klasseNaam = (klasse) => String(klasse || 'onbekend').split(' ')[0]
export const isDonker = () => ['donker', 'nacht'].includes(kaartNu())

export function maakKaart(id) {
  const kaart = L.map(id, { maxZoom: 19, zoomSnap: 0.5 }).setView([52.2, 5.6], 8)
  let vector = null
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'osm-tegels', attribution: '© OpenStreetMap-bijdragers' })
  if (kanWebgl() && window.maplibregl && L.maplibreGL) {
    vector = L.maplibreGL({ style: kaartStijl(kaartNu()), attribution: KAART_BRON, interactive: false })
    vector.on('add', () => {
      const gl = vector.getMaplibreMap()
      koppelKorrels(gl)
      let geladen = false
      gl.once('load', () => { geladen = true })
      gl.on('error', () => {
        if (geladen || !kaart.hasLayer(vector)) return
        geladen = true
        kaart.removeLayer(vector)
        osm.addTo(kaart)
      })
    })
  }
  const lagen = { ...(vector ? { Kaart: vector } : {}), OpenStreetMap: osm,
    'Luchtfoto (PDOK)': L.tileLayer('https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg', { maxZoom: 19, attribution: 'Luchtfoto: PDOK / Het Waterschapshuis' }) }
  ;(vector || osm).addTo(kaart)
  L.control.layers(lagen, {}, { position: 'topright' }).addTo(kaart)
  L.control.scale({ imperial: false, position: 'bottomright' }).addTo(kaart)
  snelknoppen(L, kaart, 'topright') // Tent en Zon met één tik (leidraad); linksboven staan hier de zoomknoppen
  kaart.attributionControl.addAttribution('Slaapplekken: eigen dataset, OSM (ODbL); openingsdata volgens Staatsbosbeheer en andere bronnen')
  kaart.createPane('voorstellen').style.zIndex = 390
  kaart.createPane('plekken').style.zIndex = 620
  kaart.createPane('pinnen').style.zIndex = 640
  // alleen een nieuwe stijl als de kaartvariant echt verandert (Veldboek → Heide houdt de lichte kaart); staat de
  // vectorkaart uit, dan krijgt hij de goede stijl als hij weer aan gaat
  let variant = kaartNu()
  const wisselThema = () => {
    const nu = kaartNu()
    if (!vector || nu === variant) return
    variant = nu
    if (kaart.hasLayer(vector)) vector.getMaplibreMap().setStyle(kaartStijl(nu))
    else vector.options.style = kaartStijl(nu)
  }
  return { kaart, wisselThema }
}

const pin = (html, klasse, grootte) => L.divIcon({ className: '', html: `<div class="${klasse}">${html}</div>`, iconSize: grootte, iconAnchor: [grootte[0] / 2, grootte[1] / 2] })

/** Klasse van een slaapplek-pin: gb (Groene Boekje), tv (trekkersveld), osm (camping uit OSM). */
const plekKlasse = (p) => (p.categorie === 'Groene Boekje' ? 'gb' : p.categorie === 'Trekkersveld' ? 'tv' : 'osm')

/**
 * Laag met slaapplekken. teken(plekken, { status(p) }) zet ze opnieuw; licht(id) laat er één oplichten.
 * opKlik(plek) bij klikken; de naam staat als tooltip bij hover en focus.
 */
export function plekkenLaag(kaart, { opKlik }) {
  const laag = L.layerGroup().addTo(kaart)
  const markers = new Map()
  let lichtId = null
  function teken(plekken, { status = () => 'onbekend', verborgen = new Set() } = {}) {
    laag.clearLayers()
    markers.clear()
    for (const p of plekken) {
      if (verborgen.has(p.id)) continue
      const st = status(p)
      const m = L.marker(p.coords, {
        icon: pin('', `plek ${plekKlasse(p)}${st === 'dicht' ? ' dicht' : ''}${p.id === lichtId ? ' licht' : ''}`, [18, 18]),
        pane: 'plekken', keyboard: false, title: `${p.naam} (${p.categorie})`, alt: p.naam, riseOnHover: true,
      })
      m.bindTooltip(`<b>${esc(p.naam)}</b><br>${esc(p.categorie)}`, { direction: 'top', offset: [0, -8], className: 'plek-tip' })
      m.on('click', () => opKlik(p))
      m.on('keypress', (e) => { if (e.originalEvent.key === 'Enter') opKlik(p) })
      m.addTo(laag)
      markers.set(p.id, m)
    }
  }
  function licht(id) {
    const oud = markers.get(lichtId)
    if (oud && oud._icon) oud._icon.firstChild.classList.remove('licht')
    lichtId = id
    const m = markers.get(id)
    if (m && m._icon) m._icon.firstChild.classList.add('licht')
  }
  return { laag, teken, licht }
}

function esc(s) {
  return String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c])
}

/** Stukken van dezelfde klasse samenvoegen (minder lijnen op de kaart). */
function samenvoegen(stukken) {
  const uit = []
  for (const s of stukken) {
    const k = klasseNaam(s.klasse)
    const vorige = uit[uit.length - 1]
    if (vorige && vorige.k === k && Math.abs(vorige.tot - s.van) < 1) vorige.tot = s.tot
    else uit.push({ k, van: s.van, tot: s.tot })
  }
  return uit
}

/**
 * Laag voor routes en pinnen. Alle tekenfuncties wissen eerst wat er stond.
 */
export function routeLaag(kaart, { opDag, opNacht, opVoorstel }) {
  const onder = L.layerGroup().addTo(kaart) // voorstellen en de basisroute (neutraal)
  const dagen = L.layerGroup().addTo(kaart)
  const nadruk = L.layerGroup().addTo(kaart)
  const pinnen = L.layerGroup().addTo(kaart)
  const perDag = new Map() // index -> [polylines]

  const RT = () => routeTokens(kaartNu())
  const KT = () => kaartTokens(kaartNu())
  const kleur = (k) => css(`--${k}`) || css('--onbekend')
  const lijnStijl = (k) => {
    const t = RT().klassen[k] || {}
    return { color: kleur(k), weight: (t.dikte || RT().lijn.dikte) * (KT().lijnSchaal || 1), dashArray: t.streep || null, lineCap: t.kap || RT().lijn.kap }
  }
  const randStijl = (k) => ({ color: kiesRand(kleur(k), KT()), weight: lijnStijl(k).weight + 2 * RT().rand.breedte, opacity: RT().rand.doorzicht, lineCap: 'round', lineJoin: 'round' })

  function wis() {
    onder.clearLayers()
    dagen.clearLayers()
    nadruk.clearLayers()
    pinnen.clearLayers()
    perDag.clear()
  }

  function neutraal(coords, { letter = null, opKlik = null, dun = false } = {}) {
    const a = RT().alternatief
    const randLijn = L.polyline(coords, { color: a.rand, weight: a.randDikte, opacity: a.randDoorzicht, pane: 'voorstellen', interactive: false })
    const lijn = L.polyline(coords, { color: a.kleur, weight: dun ? a.dikte - 1 : a.dikte, opacity: a.doorzicht, lineCap: a.kap, pane: 'voorstellen', interactive: !!opKlik })
    if (opKlik) lijn.on('click', opKlik)
    randLijn.addTo(onder)
    lijn.addTo(onder)
    if (letter) L.marker(coords[Math.floor(coords.length / 2)], { icon: pin(letter, 'letterpin', [24, 24]), pane: 'pinnen', interactive: !!opKlik }).on('click', opKlik || (() => {})).addTo(pinnen)
  }

  /** Eén dag per ondergrond, met rand. */
  function dag(i, route) {
    const lijnen = []
    const cum = opgeteld(route.coords)
    const stukken = route.stukken && route.stukken.length ? samenvoegen(route.stukken) : [{ k: 'onbekend', van: 0, tot: cum[cum.length - 1] }]
    const delen = stukken.map((s) => ({ k: s.k, xy: stukLangs(route.coords, s.van, s.tot, cum) })).filter((d) => d.xy.length > 1)
    for (const d of delen) lijnen.push(L.polyline(d.xy, { ...randStijl(d.k), interactive: false }).addTo(dagen))
    for (const d of delen) lijnen.push(L.polyline(d.xy, { ...lijnStijl(d.k), interactive: false }).addTo(dagen))
    // een brede onzichtbare tikzone over de hele dag
    const tik = L.polyline(route.coords, { color: css('--inkt'), opacity: 0, weight: RT().tikzone, interactive: true }).addTo(dagen)
    tik.on('click', () => opDag(i))
    tik.bindTooltip(`Dag ${i + 1}`, { sticky: true })
    lijnen.push(tik)
    perDag.set(i, { lijnen, coords: route.coords })
  }

  /** Laat één dag oplichten (hover in de lijst): een rand in heide eronder. */
  function licht(i) {
    nadruk.clearLayers()
    const d = perDag.get(i)
    if (!d) return
    L.polyline(d.coords, { color: css('--heide'), weight: 16, opacity: 0.35, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(nadruk)
    nadruk.eachLayer((l) => l.bringToBack())
  }

  function startEind(start, eind, { label = null } = {}) {
    // lus of vaste camping: start en eind vallen samen, één pin
    if (start && eind && start.coords.join() === eind.coords.join()) {
      L.marker(start.coords, { icon: pin(label || 'Start en eind', 'eindpin', [label ? 52 : 96, 28]), pane: 'pinnen', title: `${label || 'Start en eind'}: ${start.naam}`, keyboard: false }).addTo(pinnen)
      return
    }
    if (start) L.marker(start.coords, { icon: pin('Start', 'eindpin', [52, 28]), pane: 'pinnen', title: `Start: ${start.naam}`, keyboard: false }).addTo(pinnen)
    if (eind) L.marker(eind.coords, { icon: pin('Eind', 'eindpin', [52, 28]), pane: 'pinnen', title: `Eind: ${eind.naam}`, keyboard: false }).addTo(pinnen)
  }

  function nacht(n, plek, { klein = false, opSleep = null } = {}) {
    const m = L.marker(plek.coords, { icon: pin(klein ? '' : String(n), klein ? 'letterpin' : 'nachtpin', klein ? [16, 16] : [30, 30]), pane: 'pinnen', title: `Nacht ${n}: ${plek.naam}${opSleep ? ' (sleep naar een andere slaapplek)' : ''}`, riseOnHover: true, draggable: !!opSleep, autoPan: true })
    m.on('click', () => opNacht(n, plek))
    if (opSleep) m.on('dragend', () => { const ll = m.getLatLng(); opSleep([ll.lat, ll.lng]) })
    m.addTo(pinnen)
  }

  /** Een greep halverwege de dag: sleep hem om de route via die plek te laten lopen (B10). */
  function greep(coords, { opSleep }) {
    const cum = opgeteld(coords)
    const midden = puntLangs(coords, cum[cum.length - 1] / 2, cum)
    const m = L.marker(midden, { icon: pin('', 'routegreep', [22, 22]), pane: 'pinnen', title: 'Sleep om de route te verleggen', draggable: true, autoPan: true, keyboard: false })
    m.on('dragend', () => { const ll = m.getLatLng(); opSleep([ll.lat, ll.lng]) })
    m.addTo(pinnen)
  }

  function station(s) {
    L.marker(s.coords, { icon: pin('<svg><use href="#i-station"/></svg>', 'stationpin', [26, 26]), pane: 'pinnen', title: s.naam }).bindTooltip(esc(s.naam)).addTo(pinnen)
  }

  /** Kant-en-klare tochten: de grens van een tochtgebied (gestippeld in inkt, heel licht gevuld), aantikbaar. */
  function gebied(vlakken, { naam = '', opKlik = null, nadruk = false } = {}) {
    const ringen = vlakken.map((v) => v.map((r) => r.map(([la, lo]) => [la, lo])))
    const vlak = L.polygon(ringen, { color: css('--inkt-2'), weight: nadruk ? 2 : 1.5, dashArray: '4 4', fillColor: css('--onverhard'), fillOpacity: nadruk ? 0.04 : 0.1, pane: 'voorstellen', interactive: !!opKlik })
    if (opKlik) vlak.on('click', opKlik)
    if (naam) vlak.bindTooltip(esc(naam), { sticky: true })
    vlak.addTo(onder)
  }

  return { wis, neutraal, dag, licht, startEind, nacht, greep, station, gebied, opVoorstel }
}
