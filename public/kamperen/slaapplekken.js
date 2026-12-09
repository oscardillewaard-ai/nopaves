// Kampeerplanner: de slaapplekken (B0, B6). De eigen dataset (public/data/kampeerplekken.geojson: Groene
// Boekje en trekkersvelden) plus de campings uit OpenStreetMap (POI-laag van de graafbouw), gekoppeld via de
// OSM-link zodat website, telefoon en opening_hours uit OSM aanvullen waar de dataset leeg is.
// Wildkamperen is in Nederland vrijwel nergens toegestaan: de planner stelt alleen deze plekken voor.
// Framework-vrij, geen DOM.

import { afstand } from './geo.js'

/** 'https://www.openstreetmap.org/way/96574676' → 'w96574676' (n/w/r), anders null. */
export function osmSleutel(link) {
  const m = /openstreetmap\.org\/(node|way|relation)\/(\d+)/.exec(link || '')
  return m ? m[1][0] + m[2] : null
}

const leeg = (x) => x == null || String(x).trim() === '' || String(x).trim().toLowerCase() === 'onbekend'

function kortHash(tekst) {
  let h = 2166136261
  for (let i = 0; i < tekst.length; i++) h = Math.imul(h ^ tekst.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}

/** Eén feature uit de dataset → Slaapplek. */
export function uitDataset(f) {
  const p = f.properties || {}
  const [lon, lat] = f.geometry.coordinates
  const osm = osmSleutel(p.osm)
  return {
    id: osm || 'k' + kortHash(`${p.naam}|${lat.toFixed(5)}|${lon.toFixed(5)}`),
    naam: p.naam || 'Naamloos terrein',
    categorie: p.categorie === 'Groene Boekje' ? 'Groene Boekje' : 'Trekkersveld',
    coords: [lat, lon],
    provincie: p.provincie || null,
    gbType: p.gb_type || null,
    gbPagina: p.gb_pagina || null,
    website: leeg(p.website) ? null : p.website,
    telefoon: null,
    trekkersveld: p.trekkersveld === 'ja' ? 'ja' : 'onbekend',
    osm,
    osmLink: p.osm || null,
    locatiebron: p.locatiebron || null,
    station: p.station || null,
    stationKm: Number.isFinite(+p.station_km_hemelsbreed) && p.station_km_hemelsbreed !== '' ? +p.station_km_hemelsbreed : null,
    open: leeg(p.open) ? null : p.open,
    openBron: leeg(p.open_bron) ? null : p.open_bron,
    openUrl: leeg(p.open_url) ? null : p.open_url,
    hond: 'onbekend',
    // Natuurkampeerkaart: verplicht op alle Groene Boekje-terreinen (behalve groepsterreinen)
    natuurkampeerkaart: p.categorie === 'Groene Boekje',
    bron: 'dataset',
  }
}

/**
 * Campings uit de OSM-laag ({ velden, items }, zie tools/graaf/poi_pbf.py) → Slaapplek. Velden die we
 * kennen worden gebruikt; ontbrekende velden worden null.
 */
export function uitOsmLaag(laag) {
  if (!laag || !Array.isArray(laag.items)) return []
  const v = laag.velden || []
  // items zijn [lat, lon, ...velden]; staan lat en lon zelf in 'velden', dan zonder verschuiving
  const schuif = v[0] === 'lat' ? 0 : 2
  const i = (naam) => v.indexOf(naam)
  const get = (r, naam) => (i(naam) >= 0 ? r[i(naam) + schuif] ?? null : null)
  const sleutel = (x) => {
    const m = /^(node|way|relation)\/(\d+)$/.exec(x || '')
    return m ? m[1][0] + m[2] : x || null
  }
  // geen tenten, alleen groepen of niet openbaar: geen plek voor een trektocht
  const bruikbaar = (r) => get(r, 'tents') !== 'no' && get(r, 'group_only') !== 'yes' && !['private', 'no', 'members'].includes(get(r, 'access'))
  return laag.items.filter(bruikbaar).map((r) => {
    const osm = sleutel(get(r, 'osm'))
    return {
      id: osm || 'o' + kortHash(String(r[0]) + String(r[1])),
      naam: get(r, 'naam') || 'Camping (naam onbekend)',
      categorie: 'Camping (OSM)',
      coords: [r[0], r[1]],
      website: get(r, 'website') || null,
      telefoon: get(r, 'telefoon') || null,
      trekkersveld: 'onbekend',
      osm,
      osmLink: osm ? `https://www.openstreetmap.org/${{ n: 'node', w: 'way', r: 'relation' }[osm[0]]}/${osm.slice(1)}` : null,
      station: null,
      stationKm: null,
      open: get(r, 'opening_hours') || null,
      openBron: get(r, 'opening_hours') ? 'OSM opening_hours' : null,
      openUrl: null,
      hond: { yes: 'ja', leashed: 'ja', no: 'nee' }[get(r, 'dog')] || 'onbekend',
      tenten: get(r, 'tents'),
      natuurkampeerkaart: false,
      bron: 'osm',
    }
  })
}

/**
 * Dataset en OSM samenvoegen: een OSM-camping met dezelfde OSM-sleutel als een plek uit de dataset vult
 * die aan (website, telefoon, opening_hours, hond) en komt er niet nog eens bij.
 */
export function voegSamen(dataset, osm = []) {
  const bijSleutel = new Map(osm.filter((o) => o.osm).map((o) => [o.osm, o]))
  const gebruikt = new Set()
  const uit = dataset.map((d) => {
    const o = d.osm && bijSleutel.get(d.osm)
    if (!o) return d
    gebruikt.add(o.osm)
    const plek = { ...d }
    if (!plek.website && o.website) plek.website = o.website
    if (!plek.telefoon && o.telefoon) plek.telefoon = o.telefoon
    if (!plek.open && o.open) {
      plek.open = o.open
      plek.openBron = 'OSM opening_hours'
      plek.openUrl = d.osmLink
    }
    if (plek.hond === 'onbekend' && o.hond !== 'onbekend') plek.hond = o.hond
    return plek
  })
  for (const o of osm) if (!o.osm || !gebruikt.has(o.osm)) uit.push(o)
  return uit
}

/** Dichtstbijzijnde treinstation (hemelsbreed): { naam, km } of null. stations: [{ naam, lat, lon, trein }]. */
export function dichtsteStation(coords, stations) {
  let beste = null
  for (const s of stations || []) {
    if (s.trein === false) continue
    const d = afstand(coords, [s.lat, s.lon])
    if (!beste || d < beste.m) beste = { naam: s.naam, m: d, coords: [s.lat, s.lon] }
  }
  return beste ? { naam: beste.naam, km: Math.round(beste.m / 100) / 10, coords: beste.coords } : null
}

/** Station en afstand opnieuw uitrekenen met de actuele stationslaag (die is actueler dan de dataset). */
export function metStations(plekken, stations) {
  if (!stations || !stations.length) return plekken
  return plekken.map((p) => {
    const s = dichtsteStation(p.coords, stations)
    return s ? { ...p, station: s.naam, stationKm: s.km, stationCoords: s.coords } : p
  })
}

/**
 * Filters (B6) met tellingen. filters = trip.filters; ctx = { nachten: ['JJJJ-MM-DD', ...], openOp(plek, datum) →
 * 'open'|'dicht'|'onbekend', heleJaar(plek) → bool }. Geeft { over, telling: { totaal, over, zonder: { filter: n } },
 * meestBeperkend: { filter, extra } | null }: 'zonder[f]' = hoeveel er over zouden zijn zonder filter f.
 */
export function filterPlekken(plekken, filters, ctx = {}) {
  const nachten = ctx.nachten || []
  const openOp = ctx.openOp || (() => 'onbekend')
  const toetsen = {
    soort: (p) => filters.soorten.includes(p.categorie),
    open: (p) => {
      if (!filters.openOpDatum || !nachten.length) return true
      // open op minstens één nacht van de tocht (per nacht beslist de etappeplanner)
      let onbekend = false
      for (const d of nachten) {
        const st = openOp(p, d)
        if (st === 'open') return true
        if (st === 'onbekend') onbekend = true
      }
      return onbekend && filters.onbekendToestaan
    },
    heleJaar: (p) => !filters.heleJaar || (ctx.heleJaar ? ctx.heleJaar(p) : false),
    station: (p) => filters.maxStationKm == null || (p.stationKm != null && p.stationKm <= filters.maxStationKm),
    hond: (p) => !filters.hond || p.hond !== 'nee', // onbekend blijft staan
  }
  const actief = Object.keys(toetsen).filter((k) => {
    if (k === 'soort') return true
    if (k === 'open') return filters.openOpDatum && nachten.length
    if (k === 'heleJaar') return filters.heleJaar
    if (k === 'station') return filters.maxStationKm != null
    if (k === 'hond') return filters.hond
    return false
  })
  const uitslag = plekken.map((p) => Object.fromEntries(actief.map((k) => [k, toetsen[k](p)])))
  const over = plekken.filter((_, i) => actief.every((k) => uitslag[i][k]))
  const zonder = {}
  for (const f of actief) zonder[f] = uitslag.filter((u) => actief.every((k) => k === f || u[k])).length
  let meestBeperkend = null
  for (const f of actief) {
    const extra = zonder[f] - over.length
    if (extra > 0 && (!meestBeperkend || extra > meestBeperkend.extra)) meestBeperkend = { filter: f, extra }
  }
  return { over, telling: { totaal: plekken.length, over: over.length, zonder }, meestBeperkend }
}

export const FILTERNAAM = { soort: 'soort terrein', open: 'open op je data', heleJaar: 'het hele jaar open', station: 'afstand tot een station', hond: 'hond toegestaan' }
