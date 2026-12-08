// Unit-tests voor public/kamperen/reisgids.js. Draaien: npm run test:kamperen
import test from 'node:test'
import assert from 'node:assert/strict'
import { aandachtspunten, onverhardTotaal, reisgidsHtml } from '../public/kamperen/reisgids.js'

// Verzonnen testplekken
const gb = { id: 'gb', naam: 'De Boshoek', categorie: 'Groene Boekje', coords: [52.1, 5.8], open: '15/03 - 31/10', openBron: 'Groene Boekje 2027', openUrl: 'www.natuurkampeerterreinen.example', website: 'boshoek.example', telefoon: '0577-123456', station: 'Ede-Wageningen', stationKm: 6.2, trekkersveld: 'onbekend', natuurkampeerkaart: true, boekstatus: 'bevestigd' }
const tv = { id: 'tv', naam: 'Trekkersveld <Heide>', categorie: 'Trekkersveld', coords: [52.15, 5.9], open: null, openBron: null, openUrl: null, website: null, telefoon: null, station: null, stationKm: null, trekkersveld: 'ja', natuurkampeerkaart: false, boekstatus: 'aangevraagd' }
const trip = {
  naam: 'Veluwe in drie dagen', startdatum: '2027-06-11', personen: 2, hond: true,
  etappes: [
    { dag: 1, datum: '2027-06-11', van: { naam: 'Ede-Wageningen', coords: [52.03, 5.67] }, naar: { naam: gb.naam, coords: gb.coords }, km: 21.4, onverhardPct: 78, stijgen: 85, dalen: 40, tijdMin: 270, slaapplek: gb, waarschuwingen: ['Klaphek bij km 7: hond aanlijnen.'], hoogte: { afstand: [0, 10000, 21400], hoogte: [10, 30, 25] } },
    { dag: 2, datum: '2027-06-12', van: { naam: gb.naam, coords: gb.coords }, naar: { naam: tv.naam, coords: tv.coords }, km: 18.6, onverhardPct: 64, stijgen: 60, dalen: 70, tijdMin: 230, slaapplek: tv, waarschuwingen: [] },
    { dag: 3, datum: '2027-06-13', van: { naam: tv.naam, coords: tv.coords }, naar: { naam: 'Apeldoorn', coords: [52.21, 5.97] }, km: 16, onverhardPct: null, stijgen: 30, dalen: 50, tijdMin: 200, slaapplek: null, waarschuwingen: [] },
  ],
}

test('onverhard over de hele tocht: gewogen naar km, onbekende dagen tellen niet mee', () => {
  assert.equal(onverhardTotaal(trip.etappes), (21.4 * 78 + 18.6 * 64) / 40)
  assert.equal(onverhardTotaal([{ km: 10, onverhardPct: null }]), null)
})

test('aandachtspunten: waarschuwingen, open volgens de bron en Natuurkampeerkaart', () => {
  assert.deepEqual(aandachtspunten(trip.etappes[0]), ['Klaphek bij km 7: hond aanlijnen.', 'Natuurkampeerkaart verplicht: zonder kaart mag je hier niet staan.'])
  assert.deepEqual(aandachtspunten(trip.etappes[1]), ['Openingsperiode van Trekkersveld <Heide> onbekend: bel of mail vooraf.'])
  assert.match(aandachtspunten(trip.etappes[0], '2027-11-02')[1], /^Volgens Groene Boekje 2027 is De Boshoek dicht op deze nacht \(open 15 maart – 31 oktober\)\. Kies een andere plek\.$/)
  assert.deepEqual(aandachtspunten(trip.etappes[2]), [])
})

test('gids: voorpagina, een pagina per dag, slaapplekken met bron, en eerlijk onbekend', () => {
  const h = reisgidsHtml(trip, { basisUrl: 'https://voorbeeld.example/nopaves/', gemaakt: '2027-05-01' })
  assert.match(h, /^<!doctype html>\n<html lang="nl" data-theme="light">/)
  assert.match(h, /<base href="https:\/\/voorbeeld.example\/nopaves\/"><link rel="stylesheet" href="tokens.css">/)
  assert.match(h, /<h1>Veluwe in drie dagen<\/h1>/)
  assert.match(h, /11 – 13 juni 2027 · 3 dagen · 2 nachten · 2 personen · met hond/)
  assert.match(h, /56,0 km · 71% onverhard · ↗ 175 m · ↘ 160 m · 11 u 40 min lopen \(schatting\)/)
  assert.equal((h.match(/<section class="pagina">/g) || []).length, 5) // voorpagina, 3 dagen, toelichting
  assert.match(h, /<h2>Dag 1 · vrijdag 11 juni 2027<\/h2>/)
  assert.match(h, /21,4 km · 78% onverhard · ↗ 85 m · ↘ 40 m · 4 u 30 min \(schatting\)/)
  assert.match(h, /16,0 km · onverhard onbekend/)
  assert.match(h, /<svg class="profiel"[^>]*aria-label="Hoogteprofiel dag 1: 21,4 km/)
  assert.match(h, /<h3>Nacht 1: De Boshoek<\/h3>/)
  assert.match(h, /open 15 maart – 31 oktober, volgens Groene Boekje 2027 \(<a href="https:\/\/www.natuurkampeerterreinen.example">/)
  assert.match(h, /Op deze nacht: <b class="status status--open">open<\/b>/)
  assert.match(h, /<a href="https:\/\/boshoek.example">boshoek.example<\/a>/)
  assert.match(h, /Ede-Wageningen, 6,2 km hemelsbreed/)
  assert.match(h, /<th scope="row">Natuurkampeerkaart<\/th><td><b>verplicht<\/b>/)
  // trekkersveld zonder gegevens: onbekend, niets verzonnen
  assert.match(h, /<h3>Nacht 2: Trekkersveld &lt;Heide&gt;<\/h3>/)
  assert.match(h, /openingsperiode onbekend, bron onbekend\. Op deze nacht: <b class="status status--onbekend">onbekend<\/b>/)
  assert.match(h, /<th scope="row">Telefoon<\/th><td>onbekend<\/td>/)
  assert.match(h, /<th scope="row">Trekkersveld<\/th><td>ja<\/td>/)
  assert.match(h, /Geen overnachting: einde van de tocht\./)
  // boekingslijst op de voorpagina, met status
  assert.match(h, /<td>1<br>vr 11 jun<\/td><td>De Boshoek<br>Groene Boekje<\/td><td><span class="status status--open">open<\/span>/)
  assert.match(h, /<td>bevestigd<\/td>/)
  assert.match(h, /Gemaakt met Nopav.es op zaterdag 1 mei 2027\./)
  assert.doesNotMatch(h, /<Heide>/) // alles ontsnapt
})

test('gids: alleen tokens, geen losse kleuren of externe scripts', () => {
  const h = reisgidsHtml(trip)
  const stijl = /<style>([\s\S]*?)<\/style>/.exec(h)[1]
  assert.doesNotMatch(stijl, /#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i)
  assert.doesNotMatch(stijl, /font-family:\s*['"A-Z]/) // letters alleen via var(--kop) en var(--tekst)
  assert.doesNotMatch(h, /<script/i)
  assert.doesNotMatch(h, /<base/) // zonder basisUrl geen base
  assert.match(h, /<p>Gemaakt met Nopav.es.<\/p>/)
})

test('gids zonder datum en zonder nachten', () => {
  const h = reisgidsHtml({ personen: 1, etappes: [{ dag: 1, van: { naam: 'A' }, naar: { naam: 'B' }, km: 12, onverhardPct: 50, slaapplek: null }] })
  assert.match(h, /<h1>Kampeertocht<\/h1>/)
  assert.match(h, /datum nog niet gekozen · 1 dag · 0 nachten · 1 persoon/)
  assert.match(h, /<p>Geen overnachtingen\.<\/p>/)
})
