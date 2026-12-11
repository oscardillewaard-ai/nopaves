// Kant-en-klare tochten per nationaal park (docs/TOCHTEN.md): laden, filteren en de teksten die erbij horen.
// De tochten zelf maakt tools/tochten/maak.mjs vooraf, met dezelfde planner als de app, en alleen wat door de
// keuring kwam staat erin. Geen DOM.
import { leesLijn } from '../tochten/lijn.js'

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']

/** De index en de parkgrenzen. haal = fetch (te vervangen in tests). */
export async function laadKant(haal = fetch, basis = 'tochten/') {
  const a = await haal(basis + 'actueel.json')
  if (!a.ok) throw new Error(`HTTP ${a.status}`)
  const { index } = await a.json()
  const [i, g] = await Promise.all([haal(basis + index), haal(basis + 'gebieden.json')])
  if (!i.ok || !g.ok) throw new Error(`HTTP ${i.ok ? g.status : i.status}`)
  const idx = await i.json()
  const grenzen = new Map((await g.json()).gebieden.map((x) => [x.id, x.vlakken]))
  const map = basis + index.replace(/[^/]+$/, '')
  return { ...idx, map, gebieden: idx.gebieden.map((x) => ({ ...x, vlakken: grenzen.get(x.id) || [] })) }
}

/** Eén tocht met de lijnen per dag als coords en stukken (zoals een route van de planner). */
export async function laadTocht(kant, id, haal = fetch) {
  const t = kant.tochten.find((x) => x.id === id)
  if (!t) throw new Error('Deze tocht bestaat niet (meer).')
  const r = await haal(kant.map + t.bestand)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const vol = await r.json()
  return { ...vol, dagen: vol.dagen.map((d) => ({ ...d, route: { coords: leesLijn(d.lijn), km: d.km, stukken: d.klassen.map(([van, tot, klasse]) => ({ van, tot, klasse })) } })) }
}

/** Soort in gewone taal: "1 nacht, heen en terug", "2 nachten, rondtocht", "3 nachten, van A naar B". */
export function soortNaam(t) {
  const n = t.nachten === 1 ? '1 nacht' : `${t.nachten} nachten`
  return `${n}, ${t.soort === 'terug' ? 'heen en terug' : t.soort === 'rond' ? 'rondtocht' : 'van A naar B'}`
}

/** Filters: nachten (null = alle) en vorm ('rond' = rondtocht of heen en terug, 'lijn' = van A naar B, null = alle). */
export function past(t, f = {}) {
  if (f.nachten && t.nachten !== f.nachten) return false
  if (f.vorm === 'rond' && t.soort === 'lijn') return false
  if (f.vorm === 'lijn' && t.soort !== 'lijn') return false
  return true
}

/** Gebieden met minstens één tocht die past, per provincie (de eerste provincie van het gebied), op naam. */
export function perProvincie(kant, f = {}) {
  const groepen = new Map()
  for (const g of kant.gebieden) {
    const n = kant.tochten.filter((t) => t.gebied === g.id && past(t, f)).length
    if (!n) continue
    const p = g.provincies[0]
    if (!groepen.has(p)) groepen.set(p, [])
    groepen.get(p).push({ ...g, passend: n })
  }
  return [...groepen.entries()].sort((a, b) => a[0].localeCompare(b[0], 'nl')).map(([provincie, lijst]) => ({ provincie, gebieden: lijst.sort((a, b) => a.naam.localeCompare(b.naam, 'nl')) }))
}

/**
 * Het seizoen in gewone taal, uit 12 tekens (jan..dec): 'o' alle slaapplekken open, 'd' minstens één dicht,
 * '?' van minstens één onbekend. { tekst, zeker }.
 */
export function seizoenTekst(s) {
  if (!s || s.length !== 12) return { tekst: 'Van de slaapplekken weten we niet wanneer ze open zijn. Bel of mail vooraf.', zeker: false }
  if (s === 'oooooooooooo') return { tekst: 'Alle slaapplekken zijn het hele jaar open.', zeker: true }
  if (!s.includes('o')) {
    return s.includes('d') && !s.includes('?')
      ? { tekst: 'Er is geen maand waarin alle slaapplekken open zijn.', zeker: true }
      : { tekst: 'Van minstens één slaapplek weten we niet wanneer hij open is. Bel of mail vooraf.', zeker: false }
  }
  // de langste reeks open maanden (ook over de jaargrens)
  let best = [0, 0]
  for (let i = 0; i < 12; i++) {
    let n = 0
    while (n < 12 && s[(i + n) % 12] === 'o') n++
    if (n > best[1]) best = [i, n]
  }
  const [van, lengte] = best
  const tot = (van + lengte - 1) % 12
  const reeks = lengte === 1 ? `in ${MAANDEN[van]}` : `van ${MAANDEN[van]} tot en met ${MAANDEN[tot]}`
  const vaag = s.includes('?')
  return { tekst: `Alle slaapplekken zijn open ${reeks}${vaag ? '; van sommige weten we de rest van het jaar niet' : ''}.`, zeker: !vaag }
}

/** Kort seizoen voor in een lijst: "apr–okt", "hele jaar" of null. */
export function seizoenKort(s) {
  if (!s || !s.includes('o')) return null
  if (s === 'oooooooooooo') return 'hele jaar'
  let best = [0, 0]
  for (let i = 0; i < 12; i++) {
    let n = 0
    while (n < 12 && s[(i + n) % 12] === 'o') n++
    if (n > best[1]) best = [i, n]
  }
  const k = (m) => MAANDEN[m].slice(0, 3)
  return best[1] === 1 ? k(best[0]) : `${k(best[0])}–${k((best[0] + best[1] - 1) % 12)}`
}

/** Waar je begint, in een zin: "Begin en eind bij station Rheden" of "Begin bij een parkeerplaats". */
export function beginTekst(t) {
  const b = t.begin || {}
  const plek = (p) => (/^Station /.test(p.naam) ? `station ${p.naam.replace(/^Station /, '')}` : /^Parkeerplaats .+/.test(p.naam) ? `parkeerplaats ${p.naam.replace(/^Parkeerplaats /, '')}` : 'een parkeerplaats')
  if (t.soort === 'lijn' && t.eind) return `Van ${plek(b)} naar ${plek(t.eind)}`
  return `Begin en eind bij ${plek(b)}`
}
