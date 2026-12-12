// Kampeerplanner: het datamodel van een tocht (B1), bewaren in de URL (deelbare link) en in localStorage,
// met een versienummer zodat het later te migreren is. Framework-vrij, geen DOM.
//
// Trip { v, modus, start, eind, vast, startdatum, nachten | kmPerDag, dagKm, personen, hond, tent, vervoer, filters,
//        tempo, vermoeidheid, omweg, maxOverlap, corridorKm, etappes[] }
//   Etappe { slaapplek (id van de plek aan het eind; null op de laatste dag), variant, rust, boekstatus,
//            via? ([lat, lon][]: tussenpunten, bij een lus), rondje? (vaste camping), keuze? (welk rondje) }
// Modus 'lus': eind = start (de auto). Modus 'vast': start = eind = de vaste camping ('vast' heeft ook het id).
// Routes zelf staan niet in de link (te groot); die rekent de app opnieuw uit.
import { lees as leesOpslag } from '../opslag.js'

export const VERSIE = 1
export const MODI = ['ab', 'lus', 'vast'] // A naar B in dagen, lus vanaf de auto, vaste camping met dagrondjes
export const SOORTEN = ['Groene Boekje', 'Trekkersveld', 'Camping (OSM)']
export const BOEKSTATUS = ['nog boeken', 'aangevraagd', 'bevestigd']
export const VARIANTEN = ['kort', 'standaard', 'groen', 'anders'] // anders = een alternatief van de router ('keuze')

/** Een nieuwe tocht met redelijke standaardwaarden. */
export function nieuweTocht(over = {}) {
  return normaliseer({
    v: VERSIE,
    modus: 'ab',
    start: null, // { naam, coords: [lat, lon], station: bool }
    eind: null,
    startdatum: null, // 'JJJJ-MM-DD'
    nachten: 2,
    kmPerDag: null, // zet je dit, dan volgt het aantal nachten uit de afstand
    dagKm: 18, // lus en vaste camping: hoe ver per dag (dag 1; bij een lus daarna 'vermoeidheid' korter)
    vast: null, // vaste camping: { id, naam, coords }
    personen: 2,
    hond: false,
    tent: true,
    vervoer: 'te voet', // of 'per fiets'
    komen: null, // Ronde 2: hoe je bij het begin komt en van het eind weg: 'ov', 'auto' of null (maakt niet uit)
    filters: { soorten: ['Groene Boekje', 'Trekkersveld'], openOpDatum: true, heleJaar: false, maxStationKm: null, hond: false, onbekendToestaan: true },
    tempo: { minPerKm: 12, klimPer100m: 8, pauzePer2u: 10, vertrek: '09:30' },
    vermoeidheid: 0.05, // elke dag 5% korter
    omweg: 0, // groene omweg: 0, 0,5 (+50%) of 1 (+100%)
    maxOverlap: 0.1, // lus: hoogstens 10% van de lengte dubbel
    corridorKm: 3,
    afwijkingVariant: 0.3, // varianten verschillen minstens 30% in wegstukken
    waterKm: 15, // waarschuw bij een stuk zonder kraan, winkel of café langer dan dit
    etenDagen: 2, // bevoorrading: eten mee voor hoogstens zoveel dagen; 0 = alles mee (geen melding)
    etappes: [],
    ...over,
  })
}

const getal = (x, min, max, standaard) => (Number.isFinite(+x) && x !== null && x !== '' ? Math.min(max, Math.max(min, +x)) : standaard)
const punt = (p) => (p && Array.isArray(p.coords) && p.coords.length === 2 && p.coords.every(Number.isFinite) ? { naam: String(p.naam || ''), coords: [+p.coords[0], +p.coords[1]], station: !!p.station } : null)
const datum = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null)

/** Maak een tocht geldig: onbekende velden weg, getallen binnen grenzen. Ook voor wat uit een link komt. */
export function normaliseer(t) {
  const f = t.filters || {}
  const modus = MODI.includes(t.modus) ? t.modus : 'ab'
  const vast = punt(t.vast) && t.vast.id ? { id: String(t.vast.id), ...punt(t.vast) } : null
  const start = modus === 'vast' ? (vast ? punt(vast) : null) : punt(t.start)
  const eind = modus === 'ab' ? punt(t.eind) : start
  return {
    v: VERSIE,
    modus,
    start,
    eind,
    vast,
    startdatum: datum(t.startdatum),
    nachten: t.kmPerDag ? null : getal(t.nachten, 1, 21, 2),
    kmPerDag: t.kmPerDag ? getal(t.kmPerDag, 3, 80, 20) : null,
    dagKm: getal(t.dagKm, 4, 60, 18),
    personen: getal(t.personen, 1, 20, 2),
    hond: !!t.hond,
    tent: t.tent !== false,
    vervoer: t.vervoer === 'per fiets' ? 'per fiets' : 'te voet',
    komen: t.komen === 'ov' || t.komen === 'auto' ? t.komen : null,
    filters: {
      soorten: Array.isArray(f.soorten) ? f.soorten.filter((s) => SOORTEN.includes(s)) : ['Groene Boekje', 'Trekkersveld'],
      openOpDatum: f.openOpDatum !== false,
      heleJaar: !!f.heleJaar,
      maxStationKm: null, // Ronde 2 (R4): dit filter is weg uit de planner; oude links zetten het niet meer stil aan
      hond: !!f.hond,
      onbekendToestaan: f.onbekendToestaan !== false,
    },
    tempo: {
      minPerKm: getal(t.tempo && t.tempo.minPerKm, 4, 30, 12),
      klimPer100m: getal(t.tempo && t.tempo.klimPer100m, 0, 30, 8),
      pauzePer2u: getal(t.tempo && t.tempo.pauzePer2u, 0, 60, 10),
      vertrek: t.tempo && /^\d{1,2}:\d{2}$/.test(t.tempo.vertrek) ? t.tempo.vertrek : '09:30',
    },
    vermoeidheid: getal(t.vermoeidheid, 0, 0.3, 0.05),
    omweg: getal(t.omweg, 0, 2, 0),
    maxOverlap: getal(t.maxOverlap, 0, 0.2, 0.1),
    corridorKm: getal(t.corridorKm, 0.5, 15, 3),
    afwijkingVariant: getal(t.afwijkingVariant, 0.1, 0.8, 0.3),
    waterKm: getal(t.waterKm, 3, 50, 15),
    etenDagen: Math.round(getal(t.etenDagen, 0, 7, 2)),
    etappes: Array.isArray(t.etappes)
      ? t.etappes.map((e) => ({
        slaapplek: e && e.slaapplek ? String(e.slaapplek) : null,
        variant: VARIANTEN.includes(e && e.variant) ? e.variant : 'standaard',
        rust: !!(e && e.rust),
        boekstatus: BOEKSTATUS.includes(e && e.boekstatus) ? e.boekstatus : 'nog boeken',
        ...(e && Array.isArray(e.via) && e.via.length ? { via: e.via.filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)).slice(0, 5).map(([a, b]) => [+a, +b]) } : {}),
        ...(e && e.rondje ? { rondje: true } : {}),
        ...(e && Number.isFinite(+e.doel) && +e.doel > 0 ? { doel: Math.round(Math.min(80, +e.doel) * 10) / 10 } : {}),
        ...(e && (e.rondje || e.variant === 'anders') ? { keuze: getal(e.keuze, 0, 9, 0) } : {}),
      }))
      : [],
  }
}

/** Datum van dag k (1 = de startdatum) als 'JJJJ-MM-DD'. */
export function datumVanDag(startdatum, k) {
  if (!startdatum) return null
  const d = new Date(startdatum + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + k - 1)
  return d.toISOString().slice(0, 10)
}

// ---------- link en opslag ----------
const naarBase64 = (tekst) => {
  const bytes = new TextEncoder().encode(tekst)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const uitBase64 = (b64) => {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

/** Alleen wat afwijkt van de standaard gaat in de link (korter). */
function verschil(t) {
  const basis = nieuweTocht()
  const uit = { v: VERSIE }
  for (const [k, w] of Object.entries(t)) if (JSON.stringify(w) !== JSON.stringify(basis[k])) uit[k] = w
  return uit
}

/** De tocht als stukje URL: 'tocht=<...>' (in de hash, zodat niets naar een server gaat). */
export function naarLink(t) {
  return 'tocht=' + naarBase64(JSON.stringify(verschil(normaliseer(t))))
}

/** Uit een hash of zoekdeel ('#tocht=...' of 'tocht=...'); null als er geen (geldige) tocht in staat. */
export function uitLink(tekst) {
  const m = /(?:^|[#&?])tocht=([A-Za-z0-9_-]+)/.exec(tekst || '')
  if (!m) return null
  try {
    return migreer(JSON.parse(uitBase64(m[1])))
  } catch {
    return null
  }
}

/** Oudere versies omzetten (nu is er alleen versie 1). */
export function migreer(ruw) {
  if (!ruw || typeof ruw !== 'object') return null
  const v = ruw.v || 1
  if (v > VERSIE) return null // van een nieuwere app: niet raden
  return nieuweTocht(ruw)
}

export const OPSLAG = 'paadjes.tocht.v1'

/** Bewaren in localStorage (opslag = window.localStorage of een nep-object in tests). */
export function bewaar(t, opslag) {
  try {
    opslag.setItem(OPSLAG, JSON.stringify(normaliseer(t)))
    return true
  } catch {
    return false
  }
}

export function laad(opslag) {
  try {
    return migreer(JSON.parse(leesOpslag(opslag, OPSLAG)))
  } catch {
    return null
  }
}
