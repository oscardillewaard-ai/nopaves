// Herkomst: huttenkaart/public/js/gids.js@f8ab18c3192cf64dfa6933a6260797fadf3f110c (MIT, zelfde eigenaar).
// Aangepast: inhoud voor een kampeertocht over onverhard (per dag km, % onverhard, hoogtemeters, tijd en de
// slaapplek met open volgens de bron, website, telefoon, station en Natuurkampeerkaart) in plaats van hutten,
// ferrata's, sneeuw en gletsjers; geen kaarttegels (OpenTopoMap-tegels in een printvenster vallen buiten de
// bronnen van Nopav.es); geen paklijst en geen kostenraming; stijl alleen via de tokens van de huisstijl
// Veldboek (tokens.css wordt gelinkt, geen losse kleuren of lettertypes) in plaats van vaste kleuren.
//
// Printbare reisgids als HTML-tekst. De aanroeper opent hem in een nieuw venster en roept window.print() aan;
// de browser maakt er een PDF van ("Opslaan als PDF"). Puur: geen DOM, geen netwerk, geen Date.now().
//
//   const w = window.open('', '_blank')
//   w.document.write(reisgidsHtml(trip, { basisUrl: new URL('.', location.href).href, gemaakt: '2027-05-01' }))
//   w.document.close()

import { boekingslijst } from './boeking.js'
import { bereikTekst, datumTekst, esc, kmTekst, nl, plusDagen, tijdTekst } from './opmaak.js'
import { openOp, periodeTekst } from './seizoen.js'
import { profielSvg } from './profielgrafiek.js'

const som = (l) => l.reduce((a, b) => a + b, 0)
const datumVan = (trip, e, i) => e.datum || (trip.startdatum ? plusDagen(trip.startdatum, (e.dag ?? i + 1) - 1) : null)
const STATUS_TEKST = { open: 'open', dicht: 'dicht', onbekend: 'onbekend' }
const webLink = (url) => {
  if (typeof url !== 'string' || !url.trim()) return null
  const u = url.trim()
  return /^https?:\/\//i.test(u) ? u : `https://${u}`
}

/** Gewogen aandeel onverhard over etappes met een bekend percentage, of null. */
export function onverhardTotaal(etappes) {
  const m = etappes.filter((e) => Number.isFinite(e.onverhardPct) && Number.isFinite(e.km))
  const km = som(m.map((e) => e.km))
  return km ? som(m.map((e) => e.km * e.onverhardPct)) / km : null
}

/**
 * Aandachtspunten voor een dag: de waarschuwingen van de etappe plus wat uit de slaapplek volgt
 * (dicht of onbekend volgens de bron op deze nacht, Natuurkampeerkaart verplicht).
 */
export function aandachtspunten(etappe, datum = etappe.datum) {
  const uit = [...(etappe.waarschuwingen || [])]
  const s = etappe.slaapplek
  if (!s) return uit
  const st = datum ? openOp(s.open, datum) : 'onbekend'
  if (st === 'dicht') uit.push(`Volgens ${s.openBron || 'de bron'} is ${s.naam} dicht op deze nacht (${periodeTekst(s.open)}). Kies een andere plek.`)
  else if (st === 'onbekend') uit.push(`Openingsperiode van ${s.naam} onbekend: bel of mail vooraf.`)
  if (s.natuurkampeerkaart || s.categorie === 'Groene Boekje') uit.push('Natuurkampeerkaart verplicht: zonder kaart mag je hier niet staan.')
  return uit
}

const cijfers = (e) => [
  Number.isFinite(e.km) ? kmTekst(e.km) : 'afstand onbekend',
  Number.isFinite(e.onverhardPct) ? `${Math.round(e.onverhardPct)}% onverhard` : 'onverhard onbekend',
  Number.isFinite(e.stijgen) ? `↗ ${nl(e.stijgen)} m` : '',
  Number.isFinite(e.dalen) ? `↘ ${nl(e.dalen)} m` : '',
  Number.isFinite(e.tijdMin) ? `${tijdTekst(e.tijdMin)} (schatting)` : '',
].filter(Boolean).join(' · ')

function slaapplekHtml(s, datum, nacht) {
  const st = datum ? openOp(s.open, datum) : 'onbekend'
  const bron = s.openBron ? `volgens ${esc(s.openBron)}${s.openUrl ? ` (<a href="${esc(webLink(s.openUrl))}">${esc(s.openUrl)}</a>)` : ''}` : 'bron onbekend'
  const web = webLink(s.website)
  const rij = (k, v) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`
  return `<h3>Nacht ${nacht}: ${esc(s.naam)}</h3>
    <table class="gegevens">
      ${rij('Soort', esc(s.categorie || 'onbekend'))}
      ${rij('Open', `${esc(periodeTekst(s.open))}, ${bron}. Op deze nacht: <b class="status status--${st}">${STATUS_TEKST[st]}</b>`)}
      ${rij('Website', web ? `<a href="${esc(web)}">${esc(s.website)}</a>` : 'onbekend')}
      ${rij('Telefoon', s.telefoon ? esc(s.telefoon) : 'onbekend')}
      ${rij('Station', s.station ? `${esc(s.station)}${Number.isFinite(s.stationKm) ? `, ${kmTekst(s.stationKm)} hemelsbreed` : ''}` : 'onbekend')}
      ${s.trekkersveld === 'ja' || s.categorie === 'Trekkersveld' ? rij('Trekkersveld', 'ja') : ''}
      ${s.natuurkampeerkaart || s.categorie === 'Groene Boekje' ? rij('Natuurkampeerkaart', '<b>verplicht</b>') : ''}
      ${rij('Boeking', esc(s.boekstatus || 'nog boeken'))}
    </table>`
}

/**
 * @param {object} trip  Trip { startdatum, personen, hond, etappes } (optioneel trip.naam; Etappe.hoogte voor een profiel)
 * @param {object} o
 * @param {string} [o.naam]      titel
 * @param {string} [o.stijlUrl]  tokens.css (relatief aan basisUrl)
 * @param {string} [o.basisUrl]  <base href>, nodig als de gids in een leeg venster (about:blank) staat
 * @param {string} [o.gemaakt]   'JJJJ-MM-DD' voor "gemaakt op"
 * @param {object} [o.boeking]   opties voor de boekingslijst (zie boeking.js)
 */
export function reisgidsHtml(trip, { naam = trip?.naam || 'Kampeertocht', stijlUrl = 'tokens.css', basisUrl = null, gemaakt = null, boeking = {} } = {}) {
  const et = trip?.etappes || []
  const datums = et.map((e, i) => datumVan(trip, e, i))
  const nachtNr = []
  let n = 0
  for (const e of et) nachtNr.push(e.slaapplek ? ++n : null)
  const totKm = som(et.map((e) => (Number.isFinite(e.km) ? e.km : 0)))
  const onv = onverhardTotaal(et)
  const metTijd = et.filter((e) => Number.isFinite(e.tijdMin))
  const kop = [
    datums[0] && datums.at(-1) ? bereikTekst(datums[0], datums.at(-1)) : 'datum nog niet gekozen',
    `${et.length} ${et.length === 1 ? 'dag' : 'dagen'}`,
    `${n} ${n === 1 ? 'nacht' : 'nachten'}`,
    trip?.personen ? `${trip.personen} ${trip.personen === 1 ? 'persoon' : 'personen'}` : '',
    trip?.hond ? 'met hond' : '',
  ].filter(Boolean).join(' · ')
  const totaal = [
    kmTekst(totKm),
    onv == null ? 'onverhard onbekend' : `${Math.round(onv)}% onverhard`,
    `↗ ${nl(som(et.map((e) => e.stijgen || 0)))} m`,
    `↘ ${nl(som(et.map((e) => e.dalen || 0)))} m`,
    metTijd.length === et.length && et.length ? `${tijdTekst(som(metTijd.map((e) => e.tijdMin)))} lopen (schatting)` : '',
  ].filter(Boolean).join(' · ')
  const rijen = boekingslijst(trip, boeking)
  const dagPagina = (e, i) => {
    const d = datums[i]
    const punten = aandachtspunten(e, d)
    return `<section class="pagina">
    <h2>Dag ${e.dag ?? i + 1}${d ? ` · ${esc(datumTekst(d))}` : ''}</h2>
    <p class="route">${esc(e.van?.naam || 'start')} → ${esc(e.naar?.naam || e.slaapplek?.naam || 'eind')}</p>
    <p class="cijfers">${esc(cijfers(e))}</p>
    ${e.hoogte ? profielSvg(e.hoogte, { breedte: 680, hoogte: 150, label: `Hoogteprofiel dag ${e.dag ?? i + 1}` }) : ''}
    ${punten.length ? `<div class="let"><h3>Let op</h3><ul>${punten.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
    ${e.slaapplek ? slaapplekHtml(e.slaapplek, d, nachtNr[i]) : '<p>Geen overnachting: einde van de tocht.</p>'}
  </section>`
  }
  return `<!doctype html>
<html lang="nl" data-theme="light"><head><meta charset="utf-8">
<title>${esc(naam)}: reisgids</title>
${basisUrl ? `<base href="${esc(basisUrl)}">` : ''}<link rel="stylesheet" href="${esc(stijlUrl)}">
<style>
  @page { size: A4; margin: 14mm; }
  body { margin: 0; background: var(--vlak); color: var(--inkt); font-family: var(--tekst); font-size: 11pt; line-height: var(--tekst-regel); }
  h1, h2, h3 { font-family: var(--kop); font-weight: var(--kop-gewicht); letter-spacing: var(--kop-spatie); color: var(--inkt); margin: 0 0 var(--r-2); }
  h1 { font-size: 24pt; } h2 { font-size: 16pt; } h3 { font-size: 12pt; margin-top: var(--r-4); }
  .pagina { break-after: page; padding: var(--r-3) 0; } .pagina:last-child { break-after: auto; }
  .sub, .route { color: var(--inkt-2); margin: 0 0 var(--r-2); } .route { font-family: var(--kop); font-size: 13pt; color: var(--inkt); }
  .cijfers { font-variant-numeric: tabular-nums; margin: 0 0 var(--r-3); }
  table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; vertical-align: top; padding: var(--r-1) var(--r-2); border-bottom: var(--scheiding); }
  th { font-weight: 600; color: var(--inkt-2); } .gegevens th { width: 28%; }
  .let { background: var(--let-op-vlak); border-left: var(--lijn) solid var(--let-op-rand); border-radius: var(--hoek-vlak); padding: var(--r-2) var(--r-3); margin: var(--r-3) 0; }
  .let h3 { margin-top: 0; } .let ul { margin: 0; padding-left: var(--r-4); }
  .uitleg { background: var(--vlak-2); border-radius: var(--hoek-vlak); padding: var(--r-2) var(--r-3); }
  .status--dicht { color: var(--fout-inkt); } .status--onbekend { color: var(--inkt-2); }
  a { color: var(--inkt); }
  .profiel { width: 100%; height: auto; margin: var(--r-2) 0; }
  .profiel .vlak { fill: var(--hoogtelijn); opacity: .16; } .profiel .lijn { fill: none; stroke: var(--hoogtelijn); stroke-width: 2; stroke-linejoin: round; }
  .profiel .lijn--onverhard { stroke: var(--onverhard); } .profiel .lijn--half { stroke: var(--half); } .profiel .lijn--open { stroke: var(--open); }
  .profiel .lijn--gesloten { stroke: var(--gesloten); } .profiel .lijn--onbekend { stroke: var(--onbekend); }
  .profiel .as, .profiel .raster { stroke: var(--rand); stroke-width: 1; } .profiel .raster { stroke-dasharray: 2 3; }
  .profiel .markering { stroke: var(--inkt-2); stroke-width: 1; stroke-dasharray: 3 3; }
  .profiel text { fill: var(--inkt-3); font-family: var(--tekst); font-size: 9px; font-variant-numeric: tabular-nums; }
  .noprint { position: fixed; top: var(--r-2); right: var(--r-2); }
  .noprint button { font-family: var(--kop); font-size: 11pt; min-height: var(--doel); padding: 0 var(--r-4); border: 0; border-radius: var(--hoek); background: var(--route); color: var(--route-inkt); cursor: pointer; }
  @media screen { body { max-width: 760px; margin: 0 auto; padding: var(--r-4); } }
  @media print { .noprint { display: none; } body { background: none; } }
</style></head><body>
<div class="noprint"><button type="button" onclick="print()">Opslaan als PDF of afdrukken</button></div>
<section class="pagina">
  <h1>${esc(naam)}</h1>
  <p class="sub">${esc(kop)}</p>
  <p class="cijfers">${esc(totaal)}</p>
  <h2>Dagen</h2>
  <ol>${et.map((e, i) => `<li>${datums[i] ? `${esc(datumTekst(datums[i], { kort: true }))}: ` : ''}${esc(e.van?.naam || 'start')} → ${esc(e.naar?.naam || e.slaapplek?.naam || 'eind')} · ${esc(cijfers(e))}</li>`).join('')}</ol>
  <h2>Nachten en boekingen</h2>
  ${rijen.length ? `<table><thead><tr><th>Nacht</th><th>Slaapplek</th><th>Open volgens de bron</th><th>Contact</th><th>Status</th></tr></thead><tbody>
  ${rijen.map((r) => `<tr><td>${r.nachten.join(', ')}${r.aankomst ? `<br>${esc(datumTekst(r.aankomst, { kort: true }))}` : ''}</td><td>${esc(r.slaapplek.naam)}<br>${esc(r.slaapplek.categorie || '')}</td><td><span class="status status--${r.open}">${STATUS_TEKST[r.open]}</span><br>${esc(r.openTekst)}${r.openBron ? ` (${esc(r.openBron)})` : ''}</td><td>${r.tel ? esc(r.tel.tekst) : 'telefoon onbekend'}${r.email ? `<br>${esc(r.email)}` : ''}${r.website ? `<br>${esc(r.website)}` : ''}</td><td>${esc(r.status)}</td></tr>`).join('')}
  </tbody></table>` : '<p>Geen overnachtingen.</p>'}
</section>
${et.map(dagPagina).join('\n')}
<section class="pagina">
  <h2>Over deze gids</h2>
  <div class="uitleg">
  <p>Openingsperiodes komen uit de bron die bij elke slaapplek staat. Dat is geen garantie: bel of mail vooraf, zeker buiten het hoogseizoen. Staat er "onbekend", dan stond het niet in de bron.</p>
  <p>Afstand, aandeel onverhard en hoogtemeters: Nopav.es, uit OpenStreetMap (© OpenStreetMap-bijdragers, ODbL), de BGT en het AHN van PDOK. Tijden zijn een schatting.</p>
  <p>Groene Boekje-terreinen zijn alleen toegankelijk met een geldige Natuurkampeerkaart.</p>
  ${gemaakt ? `<p>Gemaakt met Nopav.es op ${esc(datumTekst(gemaakt))}.</p>` : '<p>Gemaakt met Nopav.es.</p>'}
  </div>
</section>
</body></html>
`
}
