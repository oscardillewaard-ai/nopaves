// Kampeerplanner: bevoorrading onderweg, fase 1 (docs/BEVOORRADING.md). Framework-vrij, geen DOM, geen netwerk.
//
// Welke winkels kom je per dag tegen, en zijn ze open op het moment dat je er bent? Drie bronnen:
//  - de punten langs de route uit de graafblokken (route.water.punten, soort 'winkel'; in nieuwe grafen met 'sub':
//    super, buurt of bakker);
//  - de POI-laag 'supermarkten' (naam en OSM opening_hours), gekoppeld op afstand;
//  - winkels uit die laag binnen loopafstand van de slaapplek: een avond- of ochtendboodschap zonder rugzak.
// Beslissing (dec 2026): een supermarkt of buurtwinkel telt als bevoorrading, een bakker niet; boerderijwinkels en
// automaten tellen niet (onvoorspelbaar aanbod).

import * as Geo from './geo.js'

// ---------- openingstijden (OSM opening_hours, het gangbare deel) ----------

const DAG = { Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6, Su: 0 }
const VOLGORDE = [1, 2, 3, 4, 5, 6, 0] // Mo..Su

function dagenUit(tekst) {
  // "Mo-Fr", "Mo,We,Fr", "Sa", "Su,PH", "PH" → { dagen: Set<0..6>, ph: boolean } of null
  const dagen = new Set()
  let ph = false
  for (const deel of tekst.split(',')) {
    if (deel === 'PH') { ph = true; continue }
    const m = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/.exec(deel)
    if (!m) return null
    const a = VOLGORDE.indexOf(DAG[m[1]])
    const b = m[2] ? VOLGORDE.indexOf(DAG[m[2]]) : a
    for (let i = a; ; i = (i + 1) % 7) {
      dagen.add(VOLGORDE[i])
      if (i === b) break
    }
  }
  return { dagen, ph }
}

function tijdenUit(tekst) {
  // "08:00-20:00", "08:00-12:00,13:00-18:00", "off", "closed" → [[van, tot]] in minuten (tot mag 24:00 of later)
  if (tekst === 'off' || tekst === 'closed') return []
  const uit = []
  for (const deel of tekst.split(',')) {
    const m = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/.exec(deel)
    if (!m) return null
    const van = +m[1] * 60 + +m[2]
    let tot = +m[3] * 60 + +m[4]
    if (tot <= van) tot += 24 * 60 // over middernacht
    uit.push([van, tot])
  }
  return uit
}

/**
 * Leest het gangbare deel van OSM opening_hours: regels met weekdagen (en PH), tijden of off, en 24/7. Alles wat
 * daarbuiten valt (maanden, weeknummers, zonsopkomst, "||", opmerkingen) geeft null: dan zeggen we "onbekend" in
 * plaats van te gokken.
 * @returns {{ regels: Array<{dagen:Set<number>, ph:boolean, tijden:number[][]}>, altijd: boolean } | null}
 */
export function leesOpeningstijden(tekst) {
  if (typeof tekst !== 'string') return null
  const t = tekst.trim().replace(/\s*;\s*$/, '')
  if (!t) return null
  if (t === '24/7') return { regels: [], altijd: true }
  const regels = []
  // "Mo-Sa 08:00-20:00, Su 09:00-18:00": een komma na een tijd of na off is ook een scheiding tussen regels
  const los = t.replace(/(\d|off|closed)\s*,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)/g, '$1;')
  for (const ruw of los.split(/\s*;\s*/)) {
    const r = ruw.trim().replace(/\s*,\s*/g, ',').replace(/\s*-\s*/g, '-')
    const m = /^([A-Za-z,-]+)\s+(.+)$/.exec(r) || (/^[\d:,-]+$/.test(r) ? [r, 'Mo-Su', r] : null)
    if (!m) return null
    const dagen = dagenUit(m[1])
    const tijden = tijdenUit(m[2].replace(/\s+/g, ''))
    if (!dagen || !tijden) return null
    regels.push({ ...dagen, tijden })
  }
  return { regels, altijd: false }
}

// ---------- feestdagen ----------

function pasen(jaar) {
  // anonieme gregoriaanse berekening (Meeus)
  const a = jaar % 19
  const b = Math.floor(jaar / 100)
  const c = jaar % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const maand = Math.floor((h + l - 7 * m + 114) / 31)
  const dag = ((h + l - 7 * m + 114) % 31) + 1
  return Date.UTC(jaar, maand - 1, dag)
}
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)
const DAGMS = 86400000

/** De naam van de Nederlandse feestdag op deze datum (winkels vaak dicht of korter open), of null. */
export function feestdag(datum) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum || '')) return null
  const jaar = +datum.slice(0, 4)
  const p = pasen(jaar)
  const koning = new Date(Date.UTC(jaar, 3, 27)).getUTCDay() === 0 ? `${jaar}-04-26` : `${jaar}-04-27`
  const lijst = {
    [`${jaar}-01-01`]: 'Nieuwjaarsdag',
    [iso(p)]: 'Eerste Paasdag',
    [iso(p + DAGMS)]: 'Tweede Paasdag',
    [koning]: 'Koningsdag',
    [iso(p + 39 * DAGMS)]: 'Hemelvaartsdag',
    [iso(p + 49 * DAGMS)]: 'Eerste Pinksterdag',
    [iso(p + 50 * DAGMS)]: 'Tweede Pinksterdag',
    [`${jaar}-12-25`]: 'Eerste Kerstdag',
    [`${jaar}-12-26`]: 'Tweede Kerstdag',
  }
  return lijst[datum] || null
}

const weekdag = (datum) => new Date(`${datum}T12:00:00Z`).getUTCDay()
const plusDag = (datum, n) => iso(Date.parse(`${datum}T12:00:00Z`) + n * DAGMS)

function intervallen(oh, datum) {
  // de open intervallen (minuten vanaf middernacht van 'datum'), of null als het onbekend is
  if (oh.altijd) return [[0, 24 * 60]]
  const fd = feestdag(datum)
  const wd = weekdag(datum)
  let gekozen = null
  for (const r of oh.regels) {
    // een latere regel voor dezelfde dag vervangt een eerdere (zoals in opening_hours)
    if (fd ? r.ph : r.dagen.has(wd)) gekozen = r.tijden
  }
  if (fd && gekozen === null) return null // feestdag zonder PH-regel: we weten het niet
  return gekozen || []
}

/** Open om 'minuut' (vanaf middernacht) op 'datum'? true, false of null (onbekend). Telt de nacht ervoor mee. */
export function openOp(oh, datum, minuut) {
  if (!oh || !datum || !Number.isFinite(minuut)) return null
  const nu = intervallen(oh, datum)
  const gister = intervallen(oh, plusDag(datum, -1))
  if (gister && gister.some(([, tot]) => tot > 24 * 60 && minuut < tot - 24 * 60)) return true
  if (nu === null) return null
  return nu.some(([van, tot]) => minuut >= van && minuut < tot)
}

/** Tot wanneer open, als hij om 'minuut' open is ('hh:mm'), anders null. */
export function openTot(oh, datum, minuut) {
  if (openOp(oh, datum, minuut) !== true) return null
  if (oh.altijd) return '24:00'
  const nu = intervallen(oh, datum) || []
  const i = nu.find(([van, tot]) => minuut >= van && minuut < tot)
  // niet in een interval van vandaag: dan in de nacht van gisteren (bv. vr 20:00-02:00, om 01:00 op zaterdag)
  const g = i ? null : (intervallen(oh, plusDag(datum, -1)) || []).find(([, tot]) => tot > 24 * 60 && minuut < tot - 24 * 60)
  const tot = i ? i[1] : g ? g[1] - 24 * 60 : 24 * 60
  const t = tot > 24 * 60 ? tot - 24 * 60 : tot
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** Ergens open tussen twee minuten op een datum (stappen van 15 min)? true, false of null. */
export function openTussen(oh, datum, van, tot) {
  if (!oh || !datum || !(tot > van)) return null
  let onbekend = false
  for (let m = van; m <= tot; m += 15) {
    const o = openOp(oh, datum, m)
    if (o === true) return { open: true, minuut: m }
    if (o === null) onbekend = true
  }
  return onbekend ? null : { open: false }
}

// ---------- winkels per dag ----------

const BUURT = /\b(spar|coop|plus|attent|troefmarkt|dagwinkel|buurtwinkel|dorpswinkel|buurtsuper|emt[ée]|jan linders|poiesz|dekamarkt|vomar|dirk|deen|boni|nettorama|hoogvliet|ekoplaza|marqt|lidl|aldi|jumbo|albert heijn|ah to go|ah\b)/i
const BAKKER = /bakker|bakkerij|banket|brood/i

/** Een winkelpunt uit de blokken: 'super', 'buurt', 'bakker' of 'klein' (onbekend, telt niet). */
export function soortWinkel(p, superMatch) {
  if (superMatch) return 'super'
  if (p.sub === 'super' || p.sub === 'buurt' || p.sub === 'bakker') return p.sub
  const naam = p.naam || ''
  if (BAKKER.test(naam)) return 'bakker'
  if (BUURT.test(naam)) return 'buurt'
  return 'klein'
}

export const TELT = new Set(['super', 'buurt'])

function supersUit(laag) {
  if (!laag || !Array.isArray(laag.items)) return []
  const v = laag.velden || ['lat', 'lon', 'osm', 'naam', 'opening_hours']
  const iLa = v.indexOf('lat')
  const iLo = v.indexOf('lon')
  const iN = v.indexOf('naam')
  const iOh = v.indexOf('opening_hours')
  const iOsm = v.indexOf('osm')
  return laag.items.map((it) => ({ coords: [it[iLa], it[iLo]], naam: it[iN] || 'Supermarkt', ohTekst: iOh >= 0 ? it[iOh] : null, osm: iOsm >= 0 ? it[iOsm] : null }))
}

/**
 * Winkels van één dag. 'tijden' = dagTijden(e, tempo).venster (minuten van vertrek en aankomst), mag ontbreken.
 * 'volgende' = de etappe erna (voor een ochtendboodschap bij de slaapplek; de datum en vertrektijd van die dag).
 * @returns {{ langs: object[], bijNacht: object[], status: 'ja'|'misschien'|'nee'|null }}
 */
export function winkelsDag(e, laag, { venster = null, vertrekMorgen = null, bijNachtKm = 1.5 } = {}) {
  if (!e || e.rust || !e.route) return { langs: [], bijNacht: [], status: null }
  const supers = supersUit(laag)
  const r = e.route
  const datum = e.datum || null
  const punten = ((r.water && r.water.punten) || []).filter((p) => p.soort === 'winkel' && Number.isFinite(p.km))
  const langs = []
  const gehad = new Set() // twee punten in de graaf bij dezelfde supermarkt (winkel en ingang): één keer noemen
  for (const p of punten) {
    const plek = Number.isFinite(p.lat) ? [p.lat, p.lon] : null
    const s = plek ? supers.find((x) => Geo.afstand(x.coords, plek) < 80) : null
    if (s && gehad.has(s)) continue
    if (s) gehad.add(s)
    const soort = soortWinkel(p, s)
    const oh = s ? leesOpeningstijden(s.ohTekst) : null
    const minuut = venster && r.km > 0 ? Math.round(venster.van + ((venster.tot - venster.van) * p.km) / r.km) : null
    const open = oh && datum && minuut != null ? openOp(oh, datum, minuut) : null
    langs.push({ naam: (s && s.naam) || p.naam || naamVoor(soort), soort, km: p.km, minuut, open, tot: open ? openTot(oh, datum, minuut) : null, metTijden: !!oh })
  }
  const bijNacht = []
  const plek = e.slaapplek && e.slaapplek.coords
  if (plek && supers.length) {
    const dichtbij = supers.map((s) => ({ s, m: Geo.afstand(s.coords, plek) })).filter((x) => x.m <= bijNachtKm * 1000).sort((a, b) => a.m - b.m).slice(0, 3)
    for (const { s, m } of dichtbij) {
      const oh = leesOpeningstijden(s.ohTekst)
      // 's avonds: van aankomst (plus een kwartier om de tent op te zetten is te krap; we nemen 20 min) tot 21:00
      const avond = oh && datum && venster ? openTussen(oh, datum, venster.tot + 20, 21 * 60) : null
      // 's ochtends: van 07:30 tot het vertrek van de dag erna
      const morgen = datum ? plusDag(datum, 1) : null
      const ochtend = oh && morgen && vertrekMorgen != null ? openTussen(oh, morgen, 7 * 60 + 30, vertrekMorgen) : null
      const wanneer = avond && avond.open ? { open: true, deel: 'avond', datum, minuut: avond.minuut } : ochtend && ochtend.open ? { open: true, deel: 'ochtend', datum: morgen, minuut: ochtend.minuut } : null
      // alleen de vensters die er zijn (de laatste nacht heeft geen ochtend in de planning)
      const vensters = [venster ? avond : undefined, vertrekMorgen != null ? ochtend : undefined].filter((x) => x !== undefined)
      bijNacht.push({
        naam: s.naam, km: m / 1000, metTijden: !!oh,
        open: wanneer ? true : vensters.length && vensters.every((x) => x && x.open === false) ? false : null,
        deel: wanneer ? wanneer.deel : null,
        tot: wanneer ? openTot(oh, wanneer.datum, wanneer.minuut) : null,
      })
    }
  }
  return { langs, bijNacht, status: status(langs, bijNacht) }
}

const naamVoor = (soort) => ({ super: 'Supermarkt', buurt: 'Buurtwinkel', bakker: 'Bakker' }[soort] || 'Winkel')

function status(langs, bijNacht) {
  const tellen = [...langs.filter((w) => TELT.has(w.soort)), ...bijNacht]
  if (tellen.some((w) => w.open === true)) return 'ja'
  if (tellen.some((w) => w.open === null)) return 'misschien'
  return 'nee'
}

const klok = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.round(min % 60)).padStart(2, '0')}`

/** De winkels voor het dagpaneel: eerst wat telt (supermarkt, buurtwinkel), dan de rest, elk op volgorde langs de route. */
export function winkelsVoorPaneel(langs, max = 4) {
  return [...langs].sort((a, b) => (TELT.has(b.soort) - TELT.has(a.soort)) || a.km - b.km).slice(0, max).sort((a, b) => a.km - b.km)
}

/** Eén regel tekst per winkel voor het dagpaneel. */
export function winkelRegel(w, { bijNacht = false } = {}) {
  const km = (x) => x.toLocaleString('nl-NL', { maximumFractionDigits: 1 })
  const waar = bijNacht ? `${km(w.km)} km van je slaapplek` : `km ${Math.round(w.km)}${w.minuut != null ? `, rond ${klok(w.minuut)}` : ''}`
  const wat = w.soort === 'bakker' ? ' (bakker)' : w.soort === 'klein' ? ' (kleine winkel)' : ''
  let open
  if (w.open === true) open = bijNacht ? `open ${w.deel === 'avond' ? 'na aankomst' : 'voor vertrek'}, tot ${w.tot}` : `open tot ${w.tot}`
  else if (w.open === false) open = bijNacht ? 'dicht na aankomst en voor vertrek' : 'dan dicht'
  else open = w.metTijden ? 'misschien dicht (feestdag of datum onbekend)' : 'openingstijden onbekend'
  return `${w.naam}${wat}: ${waar}, ${open}.`
}
