// Herkomst: huttenkaart/public/js/gpx.js@f8ab18c3192cf64dfa6933a6260797fadf3f110c (MIT, zelfde eigenaar).
// Aangepast: per dag een eigen <trk> (met <number>) in plaats van één track met een segment per dag, omdat
// horloges en apps (Garmin, Komoot, OsmAnd) losse tracks als losse dagen tonen en segmenten vaak aan elkaar
// plakken; slaapplekken als waypoint met categorie, open volgens de bron, telefoon en website; geen <time> (net
// als maakGpx in public/kern.js: met tijden ziet Strava de GPX als gelopen activiteit); coördinaten in de
// Nopav.es-vorm [lon, lat, hoogte]. Een dag zonder lijn krijgt géén rechte lijn van start naar eind.
//
// Waarom niet maakGpx uit public/kern.js: die schrijft één route (één track, waypoints Start/Via/Finish). Voor
// een meerdaagse tocht wil je per dag een track en de slaapplekken als waypoint. Voor één losse route blijft
// kern.maakGpx de juiste.
//
// GPX schrijven voor een meerdaagse kampeertocht. Puur: krijgt gewone objecten, geeft tekst terug.
// Lijnen: Etappe.lijn = [[lon, lat, hoogte?], …] (zoals traject.coords in Nopav.es; let op: punten als
// Slaapplek.coords en Etappe.van.coords zijn [lat, lon]), of o.lijnen[i].

import { esc, plusDagen } from './opmaak.js'
import { openOp, periodeTekst } from './seizoen.js'

const pt = (p) => `<trkpt lat="${p[1].toFixed(6)}" lon="${p[0].toFixed(6)}">${Number.isFinite(p[2]) ? `<ele>${p[2].toFixed(1)}</ele>` : ''}</trkpt>`
const wpt = (w) =>
  `<wpt lat="${w.lat.toFixed(6)}" lon="${w.lon.toFixed(6)}"><name>${esc(w.naam)}</name>${w.desc ? `<desc>${esc(w.desc)}</desc>` : ''}${w.link ? `<link href="${esc(w.link)}"><text>website</text></link>` : ''}<sym>${esc(w.sym)}</sym>${w.type ? `<type>${esc(w.type)}</type>` : ''}</wpt>`
const geldigPunt = (c) => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1])

/** Beschrijving van een slaapplek voor in de GPX: nachten, categorie, open volgens de bron, contact. */
function slaapplekDesc(s, nachten) {
  const delen = [`${nachten.length === 1 ? 'Nacht' : 'Nachten'} ${nachten.map((n) => n.nacht).join(' en ')}`, s.categorie]
  const st = nachten.map((n) => (n.datum ? openOp(s.open, n.datum) : 'onbekend'))
  const bron = s.openBron ? ` volgens ${s.openBron}` : ''
  delen.push(st.includes('dicht') ? `dicht${bron} op een van deze nachten` : st.includes('onbekend') ? 'openingsperiode onbekend' : `open${bron}`)
  if (s.open) delen.push(periodeTekst(s.open))
  if (s.natuurkampeerkaart || s.categorie === 'Groene Boekje') delen.push('Natuurkampeerkaart verplicht')
  if (s.telefoon) delen.push(`tel. ${s.telefoon}`)
  return delen.filter(Boolean).join(' · ')
}

/**
 * @param {object} trip   Trip { startdatum, personen, hond, etappes }, met optioneel trip.naam
 * @param {object} o
 * @param {string} [o.naam]      naam van de tocht (anders trip.naam of 'Kampeertocht')
 * @param {number|null} [o.dag]  index van één dag (0 = dag 1), of null voor de hele tocht
 * @param {number[][][]} [o.lijnen] lijnen per etappe als Etappe.lijn ontbreekt
 */
export function maakTochtGpx(trip, { naam = trip?.naam || 'Kampeertocht', dag = null, lijnen = [] } = {}) {
  const alle = trip?.etappes || []
  if (dag != null && !alle[dag]) throw new RangeError(`dag ${dag} bestaat niet`)
  const keuze = dag == null ? alle.map((e, i) => [e, i]) : [[alle[dag], dag]]
  const titel = dag == null ? naam : `${naam}: dag ${(alle[dag].dag ?? dag + 1)}`
  // waypoints: start, elke slaapplek één keer (met al haar nachten), eind
  const wp = []
  const [eerste] = keuze[0]
  const laatste = keuze.at(-1)[0]
  if (geldigPunt(eerste.van?.coords)) wp.push({ naam: `Start: ${eerste.van.naam || 'start'}`, lat: eerste.van.coords[0], lon: eerste.van.coords[1], sym: 'Flag, Green' })
  const perPlek = new Map()
  for (const [e, i] of keuze) {
    if (!e.slaapplek) continue
    const s = e.slaapplek
    const datum = e.datum || (trip.startdatum ? plusDagen(trip.startdatum, (e.dag ?? i + 1) - 1) : null)
    const nacht = alle.slice(0, i + 1).filter((x) => x.slaapplek).length
    if (!perPlek.has(s.id)) perPlek.set(s.id, { s, nachten: [] })
    perPlek.get(s.id).nachten.push({ nacht, datum })
  }
  for (const { s, nachten } of perPlek.values()) {
    if (!geldigPunt(s.coords)) continue
    wp.push({ naam: s.naam, lat: s.coords[0], lon: s.coords[1], desc: slaapplekDesc(s, nachten), link: /^https?:\/\//i.test(s.website || '') ? s.website : null, sym: 'Campground', type: s.categorie })
  }
  if (!laatste.slaapplek && geldigPunt(laatste.naar?.coords)) wp.push({ naam: `Eind: ${laatste.naar.naam || 'eind'}`, lat: laatste.naar.coords[0], lon: laatste.naar.coords[1], sym: 'Flag, Red' })
  const tracks = keuze.map(([e, i]) => {
    const lijn = (e.lijn || lijnen[i] || []).filter(geldigPunt)
    const kop = `Dag ${e.dag ?? i + 1}: ${e.van?.naam || 'start'} → ${e.naar?.naam || e.slaapplek?.naam || 'eind'}`
    if (lijn.length < 2) return `<!-- ${esc(kop).replace(/-{2,}/g, '–')}: geen lijn beschikbaar -->` // "--" mag niet in XML-commentaar
    return `<trk><name>${esc(kop)}</name><number>${e.dag ?? i + 1}</number><trkseg>${lijn.map(pt).join('')}</trkseg></trk>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="nopaves-planner" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><name>${esc(titel)}</name><desc>Gemaakt met Nopav.es. Kaartdata © OpenStreetMap-bijdragers (ODbL). Openingsperiodes volgens de genoemde bron: controleer ze vooraf.</desc></metadata>
${wp.map(wpt).join('\n')}
${tracks.join('\n')}
</gpx>
`
}

/** Veilige bestandsnaam: 'Veluwe: 3 dagen!' → 'veluwe-3-dagen.gpx'; met dag (0 = dag 1) → '…-dag-1.gpx'. */
export const gpxBestandsnaam = (naam, dag = null) =>
  `${String(naam ?? '').normalize('NFKD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'tocht'}${dag == null ? '' : `-dag-${dag + 1}`}.gpx`
