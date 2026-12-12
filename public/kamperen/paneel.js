// Kampeerplanner: de HTML van de panelen (links het plan, rechts de details). Pure functies: krijgen de
// toestand, geven tekst terug; ui.js zet die in de pagina en koppelt de knoppen (data-actie).

import { esc, nl, kmTekst, datumTekst, bereikTekst } from './opmaak.js'
import { openOp, periodeTekst } from './seizoen.js'
import { SOORTEN, BOEKSTATUS, datumVanDag } from './model.js'
import { FILTERNAAM } from './slaapplekken.js'
import { profielSvg } from './profielgrafiek.js'
import { aandachtspunten } from './reisgids.js'
import { telLink } from './boeking.js'
import { dagTijden, dagWaarschuwingen, bevoorrading } from './waarschuwing.js'
import { winkelRegel, winkelsVoorPaneel } from './winkels.js'
import { uitlegTijd, duur } from './tijd.js'
import { loopKm, veerKm, onverhardLopen, vaarMinutenRoute, veerStukken } from './veer.js'
import { teLang } from './plan.js'
import { hoofdMelding } from './kwaliteit.js'

const ico = (naam) => `<svg aria-hidden="true"><use href="#i-${naam}"/></svg>`
const pct = (x) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : 'onbekend')
const LETTERS = 'ABCDEFGHIJ'
const STATUS = { open: 'open', dicht: 'dicht', onbekend: 'open: onbekend' }
export const statusOp = (plek, datum) => (plek && datum ? openOp(plek.open, datum) : 'onbekend')
const statusPil = (st, bron) => `<span class="status ${st}" title="${st === 'onbekend' ? 'Geen openingsdata bekend' : `Volgens ${esc(bron || 'de bron')}`}">${STATUS[st]}</span>`
const MODUS = [['ab', 'Van A naar B'], ['lus', 'Rondtocht'], ['vast', 'Vaste camping']]
const VARIANTNAAM = { standaard: 'Zo onverhard mogelijk', kort: 'Zo kort mogelijk', groen: 'Groene omweg', anders: 'Andere route' }

/** Naam van de tocht, voor koppen, GPX en de reisgids. */
export function tochtNaam(t) {
  const s = t.start ? t.start.naam : 'Start'
  if (t.modus === 'lus') return `Rondje vanaf ${s}`
  if (t.modus === 'vast') return `Rondjes vanuit ${t.vast ? t.vast.naam : 'de camping'}`
  return `${s} naar ${t.eind ? t.eind.naam : 'eind'}`
}

/** Klaar om voorstellen te maken? Geeft null of de tekst die zegt wat er nog mist. */
export function nogNodig(t) {
  if (t.modus === 'lus') return t.start ? null : 'Kies eerst waar je begint.'
  if (t.modus === 'vast') return t.vast ? null : 'Kies eerst een camping.'
  return t.start && t.eind ? null : 'Kies eerst een start en een eind.'
}

const SOORT_KORT = { 'Groene Boekje': 'Groene Boekje', Trekkersveld: 'Trekkersveld', 'Camping (OSM)': 'Camping' }
const STAPPEN = ['Opzet', 'Voorstel', 'Dagplanning', 'Klaar voor vertrek']

function stappen(nu) {
  return `<ol class="stappen" aria-label="Stappen">${STAPPEN.map((s, i) => `<li${i === nu ? ' aria-current="step"' : ''}>${s}</li>`).join('')}</ol>`
}

function stapper(id, label, waarde, min, max, { stap = 1, eenheid = '' } = {}) {
  const minder = stap === 1 ? 'een minder' : `${stap} minder`
  const meer = stap === 1 ? 'een meer' : `${stap} meer`
  return `<div class="veld"><span class="veldnaam" id="l-${id}">${label}</span>
    <div class="stapper" role="group" aria-labelledby="l-${id}">
      <button type="button" data-actie="stap" data-veld="${id}" data-d="-${stap}" aria-label="${label}: ${minder}"${waarde <= min ? ' disabled' : ''}>−</button>
      <output id="o-${id}" aria-live="polite">${nl(waarde)}${eenheid}</output>
      <button type="button" data-actie="stap" data-veld="${id}" data-d="${stap}" aria-label="${label}: ${meer}"${waarde >= max ? ' disabled' : ''}>+</button>
    </div></div>`
}

function plaatsVeld(st, wat, label) {
  const p = st.trip[wat]
  const z = st.zoek[wat]
  if (p) {
    return `<div class="veld plaats"><span class="veldnaam">${label}</span>
      <div class="gekozen">${p.station ? ico('station') : ico('locatie')}<b>${esc(p.naam)}</b>
      <button type="button" class="ico" data-actie="wis-plaats" data-wat="${wat}" aria-label="${label} wijzigen">${ico('sluit')}</button></div></div>`
  }
  const lijst = z.resultaten.length && z.open
    ? `<ul class="resultaten" role="listbox" id="r-${wat}" aria-label="Gevonden plaatsen">${z.resultaten.map((r, i) => `<li role="option" id="r-${wat}-${i}" data-actie="kies-plaats" data-wat="${wat}" data-i="${i}" aria-selected="${i === z.index}">${esc(r.naam)}<small>${esc(r.soort)}</small></li>`).join('')}</ul>`
    : ''
  return `<div class="veld plaats"><label class="veldnaam" for="z-${wat}">${label}</label>
    <div class="rij"><input id="z-${wat}" data-zoek="${wat}" type="search" autocomplete="off" placeholder="Station, plaats of adres" value="${esc(z.tekst)}"
      role="combobox" aria-expanded="${!!lijst}" aria-controls="r-${wat}" aria-autocomplete="list"${z.index >= 0 && lijst ? ` aria-activedescendant="r-${wat}-${z.index}"` : ''}>
    <button type="button" class="ico" data-actie="kies-op-kaart" data-wat="${wat}" aria-label="${label} op de kaart kiezen" aria-pressed="${st.kies === wat}">${ico('locatie')}</button></div>
    ${z.melding ? `<p class="klein" role="status">${esc(z.melding)}</p>` : ''}${lijst}</div>`
}

function schakel(id, tekst, aan, { uitleg = '', uit = false } = {}) {
  return `<label class="schakel"><input type="checkbox" id="${id}"${aan ? ' checked' : ''}${uit ? ' disabled' : ''}><span>${tekst}${uitleg ? `<small>${uitleg}</small>` : ''}</span></label>`
}

export function tellingHtml(st) {
  const f = st.filter
  if (!f) return '<p class="telling">Slaapplekken laden…</p>'
  const mb = f.meestBeperkend
  return `<p class="telling" role="status"><b>${nl(f.telling.over)}</b> van ${nl(f.telling.totaal)} slaapplekken passen${mb ? `. Het strengst: <i>${esc(FILTERNAAM[mb.filter])}</i> (zonder dat filter ${nl(mb.extra)} meer)` : ''}.</p>`
}

const OMWEG = [[0, 'Geen omweg'], [0.5, '+50% voor meer onverhard'], [1, '+100% voor meer onverhard']]
const keuzeLijst = (id, label, opties, waarde) => `<label class="veld"><span>${label}</span><select id="${id}">${opties.map(([v, n]) => `<option value="${v}"${waarde === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`

function waarHtml(st) {
  const t = st.trip
  if (t.modus === 'lus') {
    return `<section class="blok" aria-labelledby="k-waar"><h3 id="k-waar">Waar begin en eindig je?</h3>
    ${plaatsVeld(st, 'start', 'Start en eind')}
    ${t.start ? '' : '<p class="klein">Of klik met de rechtermuisknop op de kaart.</p>'}
    ${komenHtml(st)}
    <div class="naast">${stapper('dagKm', 'Km per dag', t.dagKm, 4, 60, { stap: 2, eenheid: ' km' })}
    ${keuzeLijst('v-overlap', 'Hoogstens dubbel', [[0, 'Niets'], [0.05, '5%'], [0.1, '10%'], [0.2, '20%']], t.maxOverlap)}</div>
    ${keuzeLijst('v-omweg', 'Groene omweg', OMWEG, t.omweg)}
    <p class="klein">De nachten liggen op een ring rond je start, zodat je terugweg niet over je heenweg gaat.</p>
  </section>`
  }
  if (t.modus === 'vast') {
    return `<section class="blok" aria-labelledby="k-waar"><h3 id="k-waar">Welke camping?</h3>
    ${vastVeld(st)}
    ${stapper('dagKm', 'Km per rondje', t.dagKm, 4, 60, { stap: 2, eenheid: ' km' })}
    <p class="klein">Elke dag een ander rondje vanaf de camping, ook op de dag dat je aankomt.</p>
  </section>`
  }
  return `<section class="blok" aria-labelledby="k-waar"><h3 id="k-waar">Van waar naar waar</h3>
    ${plaatsVeld(st, 'start', 'Start')}${plaatsVeld(st, 'eind', 'Eind')}
    ${t.start || t.eind ? '<button type="button" class="tekstknop" data-actie="wissel">Start en eind omwisselen</button>' : '<p class="klein">Of klik met de rechtermuisknop op de kaart.</p>'}
    ${komenHtml(st)}
    ${keuzeLijst('v-omweg', 'Groene omweg', OMWEG, t.omweg)}
  </section>`
}

// Ronde 2 (R4): ov of auto is een keuze bij begin en eind. Met het ov: de haltes en het station in de buurt, en
// een link naar de reisplanner (Nopav.es plant zelf geen ov). Met de auto: parkeerplaatsen bij het begin.
const KOMEN = [['ov', 'Met het ov'], ['auto', 'Met de auto'], ['', 'Maakt niet uit']]
function komenHtml(st) {
  const t = st.trip
  const k = t.komen || ''
  const keuze = `<div class="veld"><span class="veldnaam" id="l-komen">${t.modus === 'ab' ? 'Hoe kom je er en weer weg?' : 'Hoe kom je er?'}</span>
    <div class="boekkeuze" role="group" aria-labelledby="l-komen">${KOMEN.map(([v, n]) => `<button type="button" data-actie="komen" data-v="${v}" aria-pressed="${k === v}">${n}</button>`).join('')}</div></div>`
  if (t.komen === 'auto' || (t.modus === 'lus' && !t.komen)) {
    if (!t.start) return keuze
    return keuze + parkerenHtml(st) + (t.modus === 'ab' ? '<p class="klein">Je auto staat bij het begin. Terug naar je auto ga je met het ov, of plan een rondtocht: dan eindig je weer bij de auto.</p>' : '')
  }
  if (t.komen === 'ov') return keuze + ovHtml(st, 'start', t.modus === 'ab' ? 'Bij het begin' : 'Bij start en eind') + (t.modus === 'ab' ? ovHtml(st, 'eind', 'Bij het eind') : '') + ovLinks(st)
  return keuze
}

const SOORT_HALTE = { trein: 'station', bus: 'bushalte', tram: 'tramhalte' }
function afstandTekst(m) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${nl(m / 1000, 1)} km`
}
function ovHtml(st, wat, label) {
  const p = st.trip[wat]
  if (!p) return ''
  const o = st.ov && st.ov[wat]
  const kop = `<span class="veldnaam" id="l-ov-${wat}">${label}</span>`
  if (p.station) return `<div class="veld">${kop}<p class="klein">${ico('station')} Je ${wat === 'start' ? 'begint' : 'eindigt'} op station ${esc(p.naam)}.</p></div>`
  if (!o) return `<div class="veld">${kop}<p class="klein" role="status">Haltes zoeken…</p></div>`
  const lijst = [...(o.trein ? [o.trein] : []), ...o.haltes]
  const items = lijst.map((h) => `<li>${ico(h.soort === 'trein' ? 'station' : 'halte')}<span>${esc(h.naam)}<small>${SOORT_HALTE[h.soort]}, ${afstandTekst(h.m)}${h.soort === 'trein' && h.m > 1500 ? ' hemelsbreed' : ''}</small></span></li>`).join('')
  const geenBus = o.fout ? `<p class="klein">${esc(o.fout)}.</p>` : !o.haltes.length ? '<p class="klein">Geen bushalte binnen 1,2 km volgens OpenStreetMap.</p>' : ''
  return `<div class="veld">${kop}${items ? `<ul class="ovlijst" aria-labelledby="l-ov-${wat}">${items}</ul>` : ''}${geenBus}</div>`
}
function ovLinks(st) {
  const t = st.trip
  const trein = (wat) => (t[wat] && t[wat].station ? t[wat].naam : st.ov && st.ov[wat] && st.ov[wat].trein && st.ov[wat].trein.naam) || null
  const heen = trein('start')
  const ns = heen ? `https://www.ns.nl/reisplanner/#/?aankomst=${encodeURIComponent(heen)}&aankomsttype=treinstation&type=aankomst` : 'https://www.ns.nl/reisplanner/'
  return `<p class="klein">Wanneer er iets rijdt, zie je in de reisplanner van <a href="https://9292.nl/" target="_blank" rel="noopener">9292</a> of <a href="${esc(ns)}" target="_blank" rel="noopener">NS</a>. Haltes uit OpenStreetMap; de planner rekent zelf geen ov.</p>`
}

function parkerenHtml(st) {
  const p = st.parkeren
  if (p === undefined) return '<p class="klein" role="status">Parkeerplaatsen zoeken…</p>'
  if (p === null) return '<p class="klein">Parkeerplaatsen uit OpenStreetMap zijn niet geladen.</p>'
  if (!p.length) return '<p class="klein">Geen openbare parkeerplaats uit OpenStreetMap binnen 2 km.</p>'
  return `<div class="veld"><span class="veldnaam" id="l-parkeer">Parkeren in de buurt</span>
    <ul class="parkeerlijst" aria-labelledby="l-parkeer">${p.map((x, i) => `<li><button type="button" class="knop" data-actie="parkeer" data-i="${i}">${ico('locatie')}<span>${esc(x.naam || 'Parkeerplaats')}<small>${x.m < 1000 ? `${Math.round(x.m / 10) * 10} m` : `${nl(x.m / 1000, 1)} km`}${x.fee === 'no' ? ', gratis' : x.fee === 'yes' ? ', betaald' : ''}</small></span></button></li>`).join('')}</ul>
    <p class="klein">Uit OpenStreetMap. Kies er een om daar te starten; of het er vol is of wat het kost, zie je pas ter plekke.</p></div>`
}

function vastVeld(st) {
  const v = st.trip.vast
  if (v) {
    return `<div class="veld plaats"><span class="veldnaam">Camping</span>
      <div class="gekozen">${ico('tent')}<b>${esc(v.naam)}</b>
      <button type="button" class="ico" data-actie="wis-vast" aria-label="Camping wijzigen">${ico('sluit')}</button></div></div>`
  }
  const z = st.zoekVast
  const lijst = z.resultaten.length
    ? `<ul class="resultaten" id="r-vast" aria-label="Gevonden slaapplekken">${z.resultaten.map((p) => `<li><button type="button" class="tekstknop" data-actie="kies-vast" data-id="${esc(p.id)}">${esc(p.naam)}<small>${esc(SOORT_KORT[p.categorie] || p.categorie)}${p.plaats ? `, ${esc(p.plaats)}` : ''}</small></button></li>`).join('')}</ul>`
    : ''
  return `<div class="veld plaats"><label class="veldnaam" for="z-vast">Camping</label>
    <input id="z-vast" data-zoek-plek="vast" type="search" autocomplete="off" placeholder="Naam van de slaapplek" value="${esc(z.tekst)}" aria-controls="r-vast">
    ${z.tekst.trim().length >= 2 && !z.resultaten.length ? '<p class="klein" role="status">Geen slaapplek met die naam die door je filters komt.</p>' : ''}${lijst}
    <p class="klein">Of klik een slaapplek op de kaart.</p></div>`
}

/** Linkerpaneel, stap 1: de zoekvraag. */
export function opzetHtml(st) {
  const t = st.trip
  const f = t.filters
  const vandaag = new Date().toISOString().slice(0, 10)
  const tempo = [[15, 'Rustig, 4 km/u'], [12, 'Gewoon, 5 km/u'], [10, 'Stevig, 6 km/u'], [8, 'Hardlopend, 7,5 km/u']]
  const nodig = nogNodig(t)
  return `${stappen(0)}
  <h2 class="kop">Plan een kampeertocht</h2>
  <p class="uitleg">Een paar dagen lopen over onverharde paden, met elke nacht een legale slaapplek: Groene Boekje, trekkersveld of camping.</p>
  <div class="kantkeuze"><p>Liever een tocht die al klaarstaat? Er zijn tochten van 1 tot 3 nachten door de nationale parken.</p><button type="button" class="knop" data-actie="kant-open">Kant-en-klare tochten</button></div>
  <div class="boekkeuze modus" role="group" aria-label="Soort tocht">${MODUS.map(([m, n]) => `<button type="button" data-actie="modus" data-modus="${m}" aria-pressed="${t.modus === m}">${n}</button>`).join('')}</div>
  ${waarHtml(st)}
  <section class="blok" aria-labelledby="k-wanneer"><h3 id="k-wanneer">Wanneer en met wie</h3>
    <div class="naast"><label class="veld"><span>Eerste dag</span><input type="date" id="v-datum" min="${vandaag}" value="${t.startdatum || ''}"></label>
    ${stapper('nachten', 'Nachten', t.nachten || 2, 1, 14)}</div>
    <div class="naast">${stapper('personen', 'Personen', t.personen, 1, 12)}
    <div class="veld"><span class="veldnaam">&nbsp;</span>${schakel('v-hond', 'Hond mee', t.hond)}</div></div>
  </section>
  <section class="blok" aria-labelledby="k-tempo"><h3 id="k-tempo">Tempo</h3>
    <label class="veld"><span>Hoe snel loop je met bepakking?</span><select id="v-tempo">
      ${tempo.map(([v, n]) => `<option value="${v}"${t.tempo.minPerKm === v ? ' selected' : ''}>${n}</option>`).join('')}
      ${tempo.some(([v]) => v === t.tempo.minPerKm) ? '' : `<option value="${t.tempo.minPerKm}" selected>${nl(60 / t.tempo.minPerKm, 1)} km/u</option>`}</select></label>
    <details class="meer"><summary>Meer instellingen</summary>
      <div class="naast"><label class="veld"><span>Vertrek</span><input type="time" id="v-vertrek" value="${t.tempo.vertrek}"></label>
      <label class="veld"><span>Elke dag korter</span><select id="v-moe">${[[0, 'Nee'], [0.05, '5%'], [0.1, '10%']].map(([v, n]) => `<option value="${v}"${t.vermoeidheid === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div class="naast"><label class="veld"><span>Zoekstrook langs de route</span><select id="v-strook">${[1, 2, 3, 5, 8].map((v) => `<option value="${v}"${t.corridorKm === v ? ' selected' : ''}>${v} km</option>`).join('')}</select></label>
      <label class="veld"><span>Waarschuw bij geen water na</span><select id="v-water">${[10, 15, 20, 25].map((v) => `<option value="${v}"${t.waterKm === v ? ' selected' : ''}>${v} km</option>`).join('')}</select></label></div>
      <label class="veld"><span>Eten mee voor hoogstens</span><select id="v-eten">${[[1, '1 dag'], [2, '2 dagen'], [3, '3 dagen'], [4, '4 dagen'], [5, '5 dagen'], [0, 'Alles mee, geen melding']].map(([v, n]) => `<option value="${v}"${t.etenDagen === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <p class="klein">Tijd = afstand × tempo, plus ${t.tempo.klimPer100m} min per 100 m klimmen en ${t.tempo.pauzePer2u} min pauze per 2 uur lopen. Een schatting.</p>
    </details>
  </section>
  <section class="blok" aria-labelledby="k-slaap"><h3 id="k-slaap">Slaapplekken</h3>
    <div class="chips" role="group" aria-label="Soort slaapplek">${SOORTEN.map((s) => `<button type="button" class="chip" data-actie="soort" data-soort="${esc(s)}" aria-pressed="${f.soorten.includes(s) && (st.perSoort[s] || 0) > 0}"${st.alle.length && !st.perSoort[s] ? ` disabled title="${s === 'Camping (OSM)' ? 'De campings uit OpenStreetMap zijn niet geladen' : 'Geen plekken van deze soort geladen'}"` : ''}><i class="vorm ${s === 'Groene Boekje' ? 'gb' : s === 'Trekkersveld' ? 'tv' : 'osm'}" aria-hidden="true"></i>${esc(SOORT_KORT[s])} <small>${nl(st.perSoort[s] || 0)}</small></button>`).join('')}</div>
    ${schakel('f-open', 'Alleen open op mijn data', f.openOpDatum, { uitleg: t.startdatum ? 'Volgens de openingsdata van de plek zelf.' : 'Kies eerst een eerste dag.', uit: !t.startdatum })}
    ${schakel('f-onbekend', 'Plekken zonder openingsdata toch meenemen', f.onbekendToestaan, { uitleg: 'Van de meeste trekkersvelden is niet bekend wanneer ze open zijn. Bel of mail dan vooraf.' })}
    ${schakel('f-jaar', 'Alleen het hele jaar open', f.heleJaar)}
    <div id="telling">${tellingHtml(st)}</div>
    <p class="klein">De vorm op elke knop is die op de kaart. Wild kamperen mag niet in Nederland. Voor het Groene Boekje heb je een Natuurkampeerkaart nodig.</p>
  </section>
  ${st.fout ? `<div class="melding fout" role="alert">${ico('let-op')}<div><p>${esc(st.fout)}</p></div></div>` : ''}
  <button type="button" class="hoofdknop" data-actie="voorstellen"${nodig ? ' aria-disabled="true" aria-describedby="hint"' : ''}>${t.modus === 'vast' ? 'Plan rondjes' : 'Plan tocht'}</button>
  ${nodig ? `<p class="klein" id="hint">${nodig}</p>` : ''}
  ${t.modus === 'ab' && !nodig ? '<p class="zelf"><button type="button" class="tekstknop" data-actie="zelf">Liever zelf je slaapplekken kiezen</button></p>' : ''}
  ${toetsenHtml()}`
}

function toetsenHtml() {
  return `<div class="toetsen" aria-label="Sneltoetsen"><p><kbd>←</kbd> <kbd>→</kbd> of <kbd>1</kbd>–<kbd>9</kbd> vorige, volgende of dag N · <kbd>Esc</kbd> sluiten · <kbd>Ctrl</kbd>+<kbd>Z</kbd> ongedaan maken</p><p>Rechtsklik op de kaart: start, eind of een overnachting zoeken.</p></div>`
}

/** Bezig met rekenen: wat er gebeurt en een knop om te stoppen. */
export function ladenHtml(st) {
  return `${stappen(1)}<h2 class="kop">Voorstellen maken</h2>
  <div class="laden" role="status" aria-live="polite"><p>${esc(st.bezig.tekst)}</p><div class="balkje"></div>
  ${st.bezig.log.length ? `<ol>${st.bezig.log.slice(-4).map((r) => `<li>${esc(r)}</li>`).join('')}</ol>` : ''}</div>
  <button type="button" class="knop" data-actie="stop">Stoppen</button>`
}

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']

/** November tot en met maart: veel campings zijn dicht, en van veel weten we de openingstijden niet (testtocht 4). */
export function winterHtml(t, v) {
  const m = t.startdatum ? +t.startdatum.slice(5, 7) : 0
  if (!m || (m > 3 && m < 11)) return ''
  const onbekend = new Set(v.voorstellen.flatMap((p) => p.etappes.filter((e) => e.slaapplek && e.status === 'onbekend').map((e) => e.slaapplek.id)))
  if (!onbekend.size) return ''
  return `<div class="melding">${ico('let-op')}<div><p>In ${MAANDEN[m - 1]} zijn veel campings dicht. Van ${onbekend.size === 1 ? 'één slaapplek' : `${onbekend.size} slaapplekken`} in deze voorstellen weten we niet of ${onbekend.size === 1 ? 'hij' : 'ze'} dan open ${onbekend.size === 1 ? 'is' : 'zijn'}.</p><p>Bel of mail vooraf, of zet bij de instellingen "Plekken zonder openingsdata toch meenemen" uit.</p></div></div>`
}

/** Linkerpaneel, stap 2: voorstellen. */
export function voorstellenHtml(st) {
  const v = st.voorstel
  const t = st.trip
  const kop = `<button type="button" class="terug" data-actie="naar-opzet">${ico('terug')}Instellingen</button>${stappen(1)}`
  if (!v.voorstellen.length) {
    return `${kop}<h2 class="kop">Geen voorstel gevonden</h2>
    <div class="melding fout" role="alert">${ico('let-op')}<div>${v.meldingen.map((m) => `<p>${esc(m)}</p>`).join('')}</div></div>
    <p class="uitleg">${t.modus === 'lus' ? `Een rondje van ongeveer ${kmTekst(v.lengteKm)}; binnen bereik van je start liggen ${v.kandidaten.length} slaapplekken die door je filters komen.` : `De basisroute is ${kmTekst(v.lengteKm - (v.veerKm || 0))}${v.veerKm > 0.05 ? ` lopen, plus ${kmTekst(v.veerKm)} met de boot of pont` : ''}; ${v.opKaart ? 'tussen start en eind' : `binnen ${nl(v.zoekKm ?? t.corridorKm, 0)} km ervan`} liggen ${v.kandidaten.length} slaapplekken die door je filters komen.`}</p>
    <button type="button" class="hoofdknop" data-actie="naar-opzet">Instellingen aanpassen</button>`
  }
  const items = v.voorstellen.map((p, i) => {
    const km = p.etappes.reduce((s, e) => s + e.kmGeschat, 0)
    const max = Math.max(...p.etappes.map((e) => e.kmGeschat), 1)
    const nachten = p.etappes.filter((e) => e.slaapplek)
    return `<li class="voorstel" data-i="${i}" aria-current="${i === st.keuze}">
      <button type="button" class="voorstel-kies" data-actie="kies-voorstel" data-i="${i}" aria-pressed="${i === st.keuze}">
        <span class="voorstel-kop"><span class="letter">${LETTERS[i]}</span><b>${p.etappes.length} dagen</b><span>ongeveer ${kmTekst(km)}</span></span></button>
      <ol class="nachtlijst">${nachten.map((e) => `<li><span>Nacht ${e.dag}</span><span>${esc(e.slaapplek.naam)} <small class="zacht">${esc(SOORT_KORT[e.slaapplek.categorie] || e.slaapplek.categorie)}${e.dwarsKm > 0.3 && !v.opKaart ? `, ${nl(e.dwarsKm, 1)} km ${t.modus === 'lus' ? 'van het ideale punt' : 'van de route'}` : ''}</small></span> ${statusPil(e.status, e.slaapplek.openBron)}</li>`).join('')}</ol>
      <div class="staafjes" aria-hidden="true">${p.etappes.map((e) => `<i style="height:${Math.max(8, Math.round((100 * e.kmGeschat) / max))}%" title="Dag ${e.dag}: ${nl(e.kmGeschat)} km"></i>`).join('')}</div>
      <div class="staafjes-as">${p.etappes.map((e) => `<span>${nl(e.kmGeschat)} km</span>`).join('')}</div>
      <p class="sr">Per dag: ${p.etappes.map((e) => `dag ${e.dag} ${nl(e.kmGeschat)} km`).join(', ')}.</p>
      ${p.meldingen.map((m) => `<div class="melding">${ico('let-op')}<div><p>${esc(m)}</p></div></div>`).join('')}
      <button type="button" class="knop" data-actie="plan-voorstel" data-i="${i}">Voorstel ${LETTERS[i]} uitwerken</button>
    </li>`
  }).join('')
  return `${kop}<h2 class="kop">Kies een voorstel</h2>
  <p class="uitleg">${t.modus === 'lus' ? `Rondje vanaf ${esc(t.start.naam)}: ongeveer ${kmTekst(v.lengteKm)}` : `${esc(t.start.naam)} naar ${esc(t.eind.naam)}: ${v.veerKm > 0.05 ? `${kmTekst(v.lengteKm - v.veerKm)} lopen langs de basisroute, plus ${kmTekst(v.veerKm)} met de boot of pont` : `${kmTekst(v.lengteKm)} langs de basisroute`}`}, ${t.nachten} ${t.nachten === 1 ? 'nacht' : 'nachten'}${t.startdatum ? ` vanaf ${datumTekst(t.startdatum, { kort: true })}` : ''}. De afstanden per dag zijn schattingen; als je een voorstel uitwerkt, rekent de app elke dag precies uit.</p>
  ${winterHtml(t, v)}
  ${t.modus === 'ab' && v.zoekKm > t.corridorKm ? `<div class="melding">${ico('let-op')}<div><p>Binnen ${nl(t.corridorKm, 0)} km van de route lagen te weinig slaapplekken die door je filters komen; daarom tot ${nl(v.zoekKm, 0)} km gezocht.</p><p>De omweg naar zo'n plek telt mee in de dagafstand.</p></div></div>` : ''}
  <ul class="voorstellen">${items}</ul>
  ${v.voorstellen.length > 1 ? '<div class="knoppen"><button type="button" class="knop" data-actie="vergelijk">Naast elkaar zetten</button></div>' : ''}
  ${toetsenHtml()}`
}

/** Offline klaarzetten (B9): de knop, of de stand als deze tocht al klaarstaat. */
function offlineHtml(st) {
  const klaar = st.offline && st.offline.link === st.offlineLink
  if (klaar) {
    return `<p class="klein offline" role="status">${ico('vink')}Offline klaar sinds ${datumTekst(st.offline.gemaakt.slice(0, 10), { kort: true })} (${nl(st.offline.kb)} kB in deze browser). <button type="button" class="tekstknop" data-actie="offline-weg">Weghalen</button></p>`
  }
  const bezig = st.rekent.size > 0 || st.etappes.some((e) => !e.rust && !e.route)
  return `<div class="knoppen"><button type="button" class="knop" data-actie="offline"${bezig ? ' aria-disabled="true"' : ''}>${ico('offline')}Offline klaarzetten</button></div>
  <p class="klein">Bewaart de routes in deze browser, zodat de tocht ook zonder netwerk opent. De achtergrondkaart niet: neem daarvoor de GPX mee in een app met offline kaarten.</p>`
}

/** Lus en vaste camping: hoeveel loop je dubbel (pas als alle dagen gerekend zijn). */
function dubbelHtml(st) {
  const d = st.dubbel
  if (!d || st.trip.modus === 'ab') return ''
  const te = st.trip.modus === 'lus' && d.aandeel > st.trip.maxOverlap
  const tekst = `${pct(d.aandeel)} dubbel gelopen (${nl(d.dubbelKm, 1)} km)`
  if (!te) return `<p class="klein">${tekst}${st.trip.modus === 'vast' ? '. Rondjes vanaf dezelfde camping delen vaak het eerste stuk' : ''}.</p>`
  return `<div class="melding">${ico('let-op')}<div><p>${tekst}: meer dan je maximum van ${pct(st.trip.maxOverlap)}.</p><p>Kies een ander voorstel, minder km per dag of een andere slaapplek.</p></div></div>`
}

/** Totalen van de berekende dagen. */
function totaalHtml(etappes) {
  let km = 0
  let boot = 0
  let zacht = 0
  let stijgen = 0
  let min = 0
  let klaar = true
  for (const e of etappes) {
    if (e.rust) continue
    if (!e.route) { klaar = false; continue }
    km += loopKm(e.route)
    boot += veerKm(e.route)
    zacht += onverhardLopen(e.route) * loopKm(e.route) // alleen onverhard, zoals de strook en de gewone app
    stijgen += e.route.stijgen || 0
    min += e.tijd ? e.tijd.minuten : 0
  }
  const v = (x) => (klaar ? x : '…')
  return `<div class="totaal"><div><b>${v(nl(km, 0))}</b><span>km</span></div><div><b>${v(km ? `${Math.round((100 * zacht) / km)}%` : '–')}</b><span>onverhard</span></div>
    <div><b>${v(nl(stijgen))}</b><span>m klimmen</span></div><div><b>${v(`${nl(min / 60, 1)} u`)}</b><span>${boot > 0 ? 'onderweg, met varen' : 'lopen'}</span></div></div>`
}

export function dagTitel(e) {
  if (e.rust) return `Rustdag bij ${e.slaapplek ? e.slaapplek.naam : 'de slaapplek'}`
  if (e.rondje) return `Rondje vanaf ${e.slaapplek ? e.slaapplek.naam : 'de camping'}`
  return `${e.van ? e.van.naam : 'Start'} → ${e.naar ? e.naar.naam : 'Eind'}`
}

/** Linkerpaneel, stap 3: de dagplanning. */
export function planHtml(st) {
  const t = st.trip
  const et = st.etappes
  const eerste = t.startdatum
  const laatste = eerste ? datumVanDag(eerste, et.length) : null
  const nachten = et.filter((e) => e.slaapplek).length
  let nacht = 0
  const dagen = et.map((e, i) => {
    if (e.slaapplek) nacht++
    const rekent = st.rekent.has(i)
    const tijden = e.route ? dagTijden(e, t.tempo) : null
    const cijfers = e.rust
      ? 'Geen route: je blijft staan.'
      : rekent ? 'Route rekenen…'
        : e.fout ? `Geen route: ${e.fout}`
          : e.route ? [e.datum ? datumTekst(e.datum, { kort: true }) : null, `${pct(onverhardLopen(e.route))} onverhard`, e.route.natuur && e.route.natuur.compleet ? `${pct(e.route.natuur.natuur)} natuur` : null, Number.isFinite(e.route.stijgen) ? `↗ ${nl(e.route.stijgen)} m` : null, e.tijd ? duur(e.tijd.minuten) : null, tijden && tijden.aankomst ? `aankomst ${tijden.aankomst}` : null].filter(Boolean).join(' · ')
            : ''
    const waarsch = e.route ? dagWaarschuwingen(e, t) : []
    const st2 = e.slaapplek ? statusOp(e.slaapplek, e.datum) : null
    const boek = e.slaapplek ? t.etappes[i].boekstatus : null
    return `<li class="dag${e.rust ? ' rustdag' : ''}" data-i="${i}" aria-current="${i === st.dagNu}">
      <button type="button" class="dagknop" data-actie="dag" data-i="${i}" aria-describedby="dc-${i}">
        <span class="dagnr"><small>Dag</small><b>${i + 1}</b></span>
        <span class="dagtitel">${esc(dagTitel(e))}</span>
        <span class="dagkm">${e.route ? kmTekst(loopKm(e.route)) : e.rust ? '' : rekent ? '…' : ''}</span>
        <span class="dagcijfers" id="dc-${i}">${esc(cijfers)}</span>
      </button>
      ${waarsch.length ? `<ul class="waarsch">${waarsch.map((w) => `<li>${ico(w.soort === 'veer' ? 'veer' : w.soort === 'water' ? 'water' : w.soort === 'donker' || w.soort === 'krap' ? 'zon' : 'let-op')}<span>${esc(w.tekst)}</span></li>`).join('')}</ul>` : ''}
      ${e.slaapplek && !(et[i + 1] && et[i + 1].rust) ? `<div class="nacht">${ico('tent')}<b>Nacht ${nacht}${e.rust ? ' (en de nacht ervoor)' : ''}: ${esc(e.slaapplek.naam)}</b>${statusPil(st2, e.slaapplek.openBron)}<span class="status ${boek === 'bevestigd' ? 'bevestigd' : boek === 'aangevraagd' ? 'aangevraagd' : ''}">${esc(boek)}</span></div>` : ''}
    </li>`
  }).join('')
  return `<button type="button" class="terug" data-actie="${st.voorstel ? 'naar-voorstellen' : 'naar-opzet'}">${ico('terug')}${st.voorstel ? 'Andere voorstellen' : 'Instellingen'}</button>${stappen(2)}
  <h2 class="kop">${t.modus === 'ab' ? `${esc(t.start ? t.start.naam : 'Start')} → ${esc(t.eind ? t.eind.naam : 'Eind')}` : esc(tochtNaam(t))}</h2>
  <p class="uitleg">${eerste ? `${bereikTekst(eerste, laatste)} · ` : ''}${et.length} ${et.length === 1 ? 'dag' : 'dagen'}, ${nachten} ${nachten === 1 ? 'nacht' : 'nachten'} · ${t.personen} ${t.personen === 1 ? 'persoon' : 'personen'}${t.hond ? ' en een hond' : ''}</p>
  ${totaalHtml(et)}
  ${dubbelHtml(st)}
  ${zelfHtml(st)}
  ${(() => { const b = bevoorrading(et, { etenDagen: t.etenDagen }); return b ? `<div class="melding">${ico('let-op')}<div><p>${esc(b.tekst)}</p></div></div>` : '' })()}
  <ol class="dagen">${dagen}</ol>
  ${gatenHtml(st)}
  <div class="knoppen"><button type="button" class="knop" data-actie="boeken">${ico('boek')}Boeken</button><button type="button" class="knop" data-actie="checklist">${ico('lijst')}Checklist</button>
  <button type="button" class="knop" data-actie="gpx-alles">${ico('gpx')}GPX</button><button type="button" class="knop" data-actie="reisgids">${ico('gids')}Reisgids</button></div>
  ${offlineHtml(st)}
  ${toetsenHtml()}`
}

// Ronde 2 (R2): zelf plannen. Zonder nachten: hoe je er een toevoegt. Een dag die veel langer is dan je doel:
// de vraag of er een nacht tussen moet (de planner zoekt dan een plek bij het midden van die dag).
const dagDoel = (st, e) => e.doel || st.trip.dagKm
function zelfHtml(st) {
  if (st.trip.modus !== 'ab' || st.etappes.some((e) => e.slaapplek)) return ''
  return `<div class="melding">${ico('tent')}<div><p>Nog geen nacht in je tocht. Tik een slaapplek op de kaart en kies <i>Extra nacht</i>: de planner zet hem op de goede plek in de volgorde. Of laat de planner een nacht zoeken bij het midden van de dag.</p></div></div>`
}
function gatenHtml(st) {
  const gaten = st.etappes.map((e, i) => ({ e, i })).filter(({ e }) => !e.rust && !e.rondje && e.route && teLang(loopKm(e.route), dagDoel(st, e))).slice(0, 2)
  return gaten.map(({ e, i }) => `<div class="melding gat">${ico('let-op')}<div><p>Dag ${i + 1} is ${kmTekst(loopKm(e.route))}, veel meer dan je ongeveer ${kmTekst(dagDoel(st, e))} per dag.</p>
    <button type="button" class="tekstknop" data-actie="splits" data-i="${i}">Nacht toevoegen tussen ${esc(e.van ? e.van.naam : 'start')} en ${esc(e.naar ? e.naar.naam : 'eind')}</button></div></div>`).join('')
}

// ---------- rechts: details ----------

function strookHtml(route) {
  if (!route || !route.stukken || !route.stukken.length) return ''
  // alleen wat je loopt: een stuk met de boot heeft geen ondergrond
  const lopen = route.stukken.filter((s) => !s.veer)
  if (!lopen.length) return ''
  const totaal = lopen.reduce((m, s) => m + (s.tot - s.van), 0) || 1
  const per = new Map()
  const delen = []
  for (const s of lopen) {
    const k = String(s.klasse || 'onbekend').split(' ')[0]
    per.set(k, (per.get(k) || 0) + (s.tot - s.van))
    const vorige = delen[delen.length - 1]
    if (vorige && vorige.k === k) vorige.m += s.tot - s.van
    else delen.push({ k, m: s.tot - s.van })
  }
  const namen = { onverhard: 'onverhard', half: 'half verhard', open: 'klinkers en tegels', gesloten: 'asfalt', onbekend: 'onbekend' }
  return `<div class="strook" role="img" aria-label="Ondergrond: ${[...per].map(([k, m]) => `${namen[k]} ${Math.round((100 * m) / totaal)}%`).join(', ')}">${delen.map((d) => `<i class="k-${d.k}" style="width:${((100 * d.m) / totaal).toFixed(2)}%"></i>`).join('')}</div>
    <p class="klein">${[...per].sort((a, b) => b[1] - a[1]).map(([k, m]) => `${namen[k]} ${Math.round((100 * m) / totaal)}%`).join(' · ')}${lopen.length < route.stukken.length ? ' (zonder het stuk met de boot)' : ''}</p>`
}

function plekGegevens(p, nachtDatums = []) {
  const rij = (k, v) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`
  const bron = p.openBron ? `volgens ${p.openUrl ? `<a href="${esc(p.openUrl)}" target="_blank" rel="noopener">${esc(p.openBron)}</a>` : esc(p.openBron)}` : ''
  const opData = nachtDatums.map((d) => `${datumTekst(d, { kort: true })}: ${statusPil(statusOp(p, d), p.openBron)}`).join('<br>')
  return `<table class="gegevens">
    ${rij('Soort', `${esc(p.categorie)}${p.gbType ? ` (${esc(p.gbType)})` : ''}`)}
    ${rij('Open', `${esc(periodeTekst(p.open))}${bron ? `, ${bron}` : ''}`)}
    ${opData ? rij('Op je nachten', opData) : ''}
    ${p.trekkersveld === 'ja' ? rij('Trekkersveld', 'ja') : ''}
    ${p.natuurkampeerkaart || p.categorie === 'Groene Boekje' ? rij('Natuurkampeerkaart', '<b>verplicht</b>') : ''}
    ${rij('Hond', p.hond === 'ja' ? 'welkom' : p.hond === 'nee' ? 'niet welkom' : 'onbekend: vraag het na')}
    ${p.gbPagina ? rij('Groene Boekje', `pagina ${esc(p.gbPagina)}`) : ''}
    ${rij('Bron', `${p.bron === 'osm' ? 'OpenStreetMap (ODbL)' : 'eigen dataset'}${p.osmLink ? ` · <a href="${esc(p.osmLink)}" target="_blank" rel="noopener">OSM</a>` : ''}`)}
  </table>`
}

function contactKnoppen(p, mailto = null) {
  const tel = telLink(p.telefoon)
  const web = p.website ? (/^https?:\/\//i.test(p.website) ? p.website : `https://${p.website}`) : null
  const k = []
  if (mailto) k.push(`<a class="knop" href="${esc(mailto)}">Aanvraag mailen</a>`)
  if (tel) k.push(`<a class="knop" href="${esc(tel.href)}">Bellen</a>`)
  if (web) k.push(`<a class="knop" href="${esc(web)}" target="_blank" rel="noopener">Website</a>`)
  return k.length ? `<div class="knoppen">${k.join('')}</div>` : '<p class="klein">Geen contactgegevens bekend: zoek de plek op voordat je gaat.</p>'
}

/** Rechts: één dag. */
export function dagDetailsHtml(st, i) {
  const t = st.trip
  const e = st.etappes[i]
  if (!e) return '<p class="leeg">Kies een dag.</p>'
  const nachtNr = st.etappes.slice(0, i + 1).filter((x) => x.slaapplek).length
  const delen = []
  if (e.datum) delen.push(`<p class="klein">${datumTekst(e.datum)}</p>`)
  if (e.rust) {
    delen.push(`<p>Een dag zonder lopen bij ${esc(e.slaapplek.naam)}. Je slaapt hier twee nachten.</p>`)
  } else if (st.rekent.has(i)) {
    delen.push('<div class="laden" role="status"><p>Route rekenen…</p><div class="balkje"></div></div>')
  } else if (e.fout) {
    delen.push(`<div class="melding fout" role="alert">${ico('let-op')}<div><p>Geen route voor deze dag: ${esc(e.fout)}</p><p>Kies een andere slaapplek of probeer het opnieuw.</p></div></div>
      <button type="button" class="knop" data-actie="opnieuw" data-i="${i}">Opnieuw rekenen</button>`)
  } else if (e.route) {
    const r = e.route
    const tijden = dagTijden(e, t.tempo)
    const boot = veerKm(r)
    delen.push(`<div class="feiten"><div><b>${kmTekst(loopKm(r))}</b><span>${boot ? `lopen, plus ${kmTekst(boot)} varen` : 'afstand'}</span></div><div><b>${pct(onverhardLopen(r))}</b><span>onverhard</span></div>
      <div><b>↗ ${nl(r.stijgen || 0)} ↘ ${nl(r.dalen || 0)}</b><span>meter klimmen en dalen</span></div><div><b>${e.tijd ? duur(e.tijd.minuten) : '–'}</b><span>${boot ? 'onderweg, schatting' : 'lopen, schatting'}</span></div></div>`)
    delen.push(strookHtml(r))
    if (r.natuur && r.natuur.compleet) delen.push(`<p class="klein">${pct(r.natuur.natuur)} door bos, heide, duin of natuurgebied${r.natuur.gebieden.length ? `: ${esc(r.natuur.gebieden.slice(0, 3).join(', '))}` : ''}.</p>`)
    if (r.hoogte) delen.push(`<div class="profielvak">${profielSvg(r.hoogte, { breedte: 360, hoogte: 132, label: `Hoogteprofiel dag ${i + 1}`, stukken: r.stukken.map((s) => ({ van: s.van, tot: s.tot, klasse: s.veer ? 'boot' : String(s.klasse || 'onbekend').split(' ')[0] })), markeringen: veerStukken(r.stukken).map(([v]) => ({ d: v * 1000, label: 'boot' })) })}</div>`)
    delen.push(`<h3>Tijden</h3><p>Vertrek ${tijden.vertrek}${tijden.aankomst ? ` · aankomst rond ${tijden.aankomst}` : ''}${tijden.zonOnder ? ` · zon onder ${tijden.zonOnder}` : ''}</p>
      <p class="klein">${esc(uitlegTijd({ km: r.km, stijgen: r.stijgen || 0, veerKm: boot, vaarMin: vaarMinutenRoute(r) }, t.tempo))}</p>`)
    const kw = r.kwaliteit && hoofdMelding(r.kwaliteit)
    const w = [...(kw ? [kw.tekst] : []), ...dagWaarschuwingen(e, t).map((x) => x.tekst), ...aandachtspunten({ ...e, waarschuwingen: [] }, e.datum)]
    if (w.length) delen.push(`<h3>Let op</h3>${w.map((x) => `<div class="melding">${ico('let-op')}<div><p>${esc(x)}</p></div></div>`).join('')}`)
    const wk = e.winkels || r.winkels
    if (wk && (wk.langs.length || wk.bijNacht.length)) {
      const route = winkelsVoorPaneel(wk.langs)
      const regels = [...route.map((x) => winkelRegel(x)), ...wk.bijNacht.slice(0, 2).map((x) => winkelRegel(x, { bijNacht: true }))]
      const klein = route.some((x) => x.soort === 'bakker' || x.soort === 'klein')
      delen.push(`<h3>Boodschappen</h3>${regels.map((x) => `<p>${esc(x)}</p>`).join('')}
        <p class="klein">Openingstijden volgens OpenStreetMap, op je datum en geschatte tijd.${klein ? ' Een bakker of kleine winkel telt niet als boodschappen voor meer dagen.' : ''}</p>`)
    }
    const variant = t.etappes[i].variant
    const knoppen = e.rondje
      ? `<div class="knoppen"><button type="button" class="knop" data-actie="ander-rondje" data-i="${i}">Ander rondje</button></div>`
      : `<div class="boekkeuze" role="group" aria-label="Soort route">${['standaard', 'kort', 'groen'].map((v) => `<button type="button" data-actie="variant" data-i="${i}" data-v="${v}" aria-pressed="${variant === v}">${VARIANTNAAM[v]}</button>`).join('')}</div>
        ${variant === 'anders' ? '<p class="klein">Nu: een andere route uit de vergelijking.</p>' : ''}
        <button type="button" class="tekstknop" data-actie="vergelijk-varianten" data-i="${i}" aria-expanded="${!!(st.details && st.details.varianten)}">Varianten naast elkaar</button>`
    delen.push(`<h3>Route</h3>${knoppen}
      ${st.details && st.details.varianten && !e.rondje ? variantenHtml(st, i) : ''}
      <p class="klein">${r.router === 'nopave' || r.graafBron ? 'Gerekend in je browser op de graaf van Paadjes' : 'Gerekend met BRouter (brouter.de)'}${r.omweg ? `. Omweg via een punt opzij, doel ${kmTekst(r.omweg.doelKm)}` : ''}${r.meldingen && r.meldingen.length ? `. ${esc(r.meldingen.join(' ').replace(/\.$/, ''))}` : ''}.</p>`)
  }
  if (e.slaapplek && !e.rust) {
    const s = e.slaapplek
    delen.push(`<h3>Nacht ${nachtNr}: ${esc(s.naam)}</h3>${plekGegevens(s, e.datum ? [e.datum] : [])}
      <span class="veldnaam" id="bk-${i}">Boeking</span>${boekKeuze(i, t.etappes[i].boekstatus, `bk-${i}`)}`)
  }
  const acties = []
  if (e.slaapplek && !e.rust && !e.rondje) acties.push(`<button type="button" class="knop" data-actie="andere-plek" data-i="${i}" aria-expanded="${!!(st.details && st.details.anders)}">Andere slaapplek</button>`)
  if (e.slaapplek && !e.rust) acties.push(`<button type="button" class="knop" data-actie="rustdag" data-i="${i}">Rustdag erna</button>`)
  if (e.rust) acties.push(`<button type="button" class="knop" data-actie="weg-rustdag" data-i="${i}">Rustdag weghalen</button>`)
  if (e.slaapplek && !e.rust && !e.rondje && (t.modus === 'ab' || st.etappes.filter((x) => x.slaapplek && !x.rust).length > 1)) acties.push(`<button type="button" class="knop" data-actie="weg-nacht" data-i="${i}" aria-label="Nacht ${nachtNr} weghalen: dag ${i + 1} en de dag erna worden één dag">Samenvoegen met de dag erna</button>`)
  if (e.slaapplek && !e.rust && !e.rondje && t.modus === 'ab') {
    const nachtIdx = st.etappes.map((x, k) => (x.slaapplek && !x.rust && !x.rondje ? k : -1)).filter((k) => k >= 0)
    const pos = nachtIdx.indexOf(i)
    if (pos > 0) acties.push(`<button type="button" class="knop" data-actie="nacht-eerder" data-i="${i}">${esc(e.slaapplek.naam)} een nacht eerder</button>`)
    if (pos >= 0 && pos < nachtIdx.length - 1) acties.push(`<button type="button" class="knop" data-actie="nacht-later" data-i="${i}">${esc(e.slaapplek.naam)} een nacht later</button>`)
    if (nachtIdx.length > 1) acties.push(`<button type="button" class="knop" data-actie="op-volgorde">Nachten in de kortste volgorde</button>`)
  }
  if (e.route && !e.rust && !e.rondje && t.modus === 'ab' && loopKm(e.route) >= 8) acties.push(`<button type="button" class="knop" data-actie="splits" data-i="${i}">Dag ${i + 1} splitsen</button>`)
  if (e.via && t.modus === 'ab') acties.push(`<button type="button" class="knop" data-actie="weg-via" data-i="${i}">Tussenpunt weghalen</button>`)
  if (e.route) acties.push(`<button type="button" class="knop" data-actie="gpx-dag" data-i="${i}">${ico('gpx')}GPX van dag ${i + 1}</button>`)
  if (acties.length) delen.push(`<h3>Aanpassen</h3><div class="knoppen">${acties.join('')}</div>`)
  // Ronde 2 (R4): onderweg stoppen staat hier, rustig, in plaats van als knop over de kaart
  if (e.route && !e.rust) delen.push(`<p class="klein"><button type="button" class="tekstknop" data-actie="nood">Afbreken: naar een station of bushalte</button></p>`)
  if (st.details && st.details.anders) delen.push(alternatievenHtml(st, i))
  return delen.join('')
}

function variantenHtml(st, i) {
  const v = st.details.varianten
  if (v === 'laden') return '<div class="laden" role="status"><p>Varianten rekenen…</p><div class="balkje"></div></div>'
  if (typeof v === 'string') return `<div class="melding fout" role="alert">${ico('let-op')}<div><p>${esc(v)}</p></div></div>`
  const nu = st.trip.etappes[i]
  return `<ol class="varianten">${v.map((x, k) => {
    const gekozen = nu.variant === x.variant && (x.variant !== 'anders' || nu.keuze === x.keuze)
    return `<li aria-current="${gekozen}"><span class="letter">${LETTERS[k]}</span>
      <span><b>${VARIANTNAAM[x.variant]}</b>${x.inPlaatsVan ? ` <small>(in plaats van ${VARIANTNAAM[x.inPlaatsVan].toLowerCase()}: die leek te veel op A)</small>` : ''}
      <small>${kmTekst(loopKm(x.route))} · ${pct(onverhardLopen(x.route))} onverhard${k ? ` · ${pct(x.verschil)} anders dan A` : ''}</small>
      ${x.genoeg ? '' : `<small>Lijkt voor ${pct(1 - x.verschil)} op A: de router vond geen route die meer verschilt.</small>`}</span>
      <span class="knoppen"><button type="button" class="knop" data-actie="kies-variant" data-i="${i}" data-k="${k}" aria-pressed="${gekozen}">${gekozen ? 'Gekozen' : 'Kies'}</button>
      <button type="button" class="knop" data-actie="gpx-variant" data-i="${i}" data-k="${k}" aria-label="GPX van variant ${LETTERS[k]}">${ico('gpx')}GPX</button></span></li>`
  }).join('')}</ol>`
}

function boekKeuze(i, status, label) {
  return `<div class="boekkeuze" role="group" aria-labelledby="${label}">${BOEKSTATUS.map((b) => `<button type="button" data-actie="boekstatus" data-i="${i}" data-s="${b}" aria-pressed="${status === b}">${b[0].toUpperCase() + b.slice(1)}</button>`).join('')}</div>`
}

function alternatievenHtml(st, i) {
  const lijst = st.alternatieven || []
  if (!lijst.length) return '<p class="leeg">Geen andere slaapplek binnen 8 km die door je filters komt.</p>'
  return `<h3>Andere slaapplekken in de buurt</h3><ul class="alternatieven">${lijst.map((a) => `<li><div><b>${esc(a.plek.naam)}</b><small>${esc(SOORT_KORT[a.plek.categorie] || a.plek.categorie)} · ${nl(a.km, 1)} km van de huidige${a.status !== 'onbekend' ? ` · ${STATUS[a.status]}` : ''}</small></div>
    <button type="button" class="knop" data-actie="vervang" data-i="${i}" data-id="${esc(a.plek.id)}">Kiezen</button></li>`).join('')}</ul>`
}

/** Rechts: een slaapplek (van de kaart). */
export function plekDetailsHtml(st, p, opties) {
  const datums = st.trip.startdatum ? Array.from({ length: st.trip.nachten || 1 }, (_, k) => datumVanDag(st.trip.startdatum, k + 1)) : []
  const delen = [plekGegevens(p, st.fase === 'plan' ? [] : datums), contactKnoppen(p)]
  if (st.fase === 'opzet' && st.trip.modus === 'vast') {
    delen.push(st.trip.vast && st.trip.vast.id === p.id ? '<p>Dit is je vaste camping.</p>' : `<div class="knoppen"><button type="button" class="knop" data-actie="kies-vast" data-id="${esc(p.id)}">${ico('tent')}Kies als vaste camping</button></div>`)
  }
  if (st.fase === 'plan' && opties) {
    if (opties.alInTocht && opties.alInTocht.length) delen.push(`<p>Je slaapt hier in nacht ${opties.alInTocht.join(' en ')}.</p>`)
    const k = []
    for (const v of opties.vervang || []) k.push(`<button type="button" class="knop" data-actie="vervang-nacht" data-nacht="${v.nacht}" data-id="${esc(p.id)}">Vervang nacht ${v.nacht} (${esc(v.naam)}, ${nl(v.km, 1)} km)</button>`)
    if (opties.invoeg) k.push(`<button type="button" class="knop" data-actie="extra-nacht" data-na="${opties.invoeg.na}" data-id="${esc(p.id)}">Extra nacht hier (${nl(opties.invoeg.omwegKm, 1)} km omweg)</button>`)
    if (k.length) delen.push(`<h3>In je tocht</h3><div class="knoppen">${k.join('')}</div>`)
    else if (!(opties.alInTocht && opties.alInTocht.length)) delen.push('<p class="klein">Te ver van je route om hier te slapen (meer dan 10 km omweg).</p>')
  }
  return delen.join('')
}

/** Rechts: boekingen per verblijf. */
export function boekenHtml(st, rijen, telling) {
  if (!rijen.length) return '<p class="leeg">Nog geen nachten om te boeken.</p>'
  return `<p class="uitleg">Of er plek is, weet de beheerder. De mail staat klaar met je data en het aantal personen.</p>
  <p class="telling">${BOEKSTATUS.map((b) => `<b>${telling[b]}</b> ${b}`).join(' · ')}</p>
  ${rijen.map((r) => `<section class="blok"><h3>Nacht ${r.nachten.join(' en ')}${r.aankomst ? ` (${bereikTekst(r.aankomst, r.vertrek)})` : ''}: ${esc(r.slaapplek.naam)}</h3>
    <p>${statusPil(r.open, r.openBron)} <span class="klein">${esc(r.openTekst)}${r.openBron ? `, volgens ${esc(r.openBron)}` : ''}</span></p>
    <span class="veldnaam" id="bb-${r.i}">Status</span>${boekKeuze(r.i, r.status, `bb-${r.i}`)}
    ${contactKnoppen(r.slaapplek, r.mailto)}
    ${r.aandacht.map((a) => `<div class="melding">${ico('let-op')}<div><p>${esc(a)}</p></div></div>`).join('')}
    ${r.ontbreekt.length ? `<p class="klein">Onbekend: ${esc(r.ontbreekt.join('; '))}.</p>` : ''}</section>`).join('')}`
}

/** Rechts: klaar voor vertrek. items: [{ id, tekst, uitleg, klaar }] */
export function checklistHtml(items, afgevinkt) {
  return `${stappen(3)}<ul class="checklist">${items.map((it) => `<li><label><input type="checkbox" data-check="${esc(it.id)}"${afgevinkt.has(it.id) ? ' checked' : ''}><span>${esc(it.tekst)}${it.uitleg ? `<small>${esc(it.uitleg)}</small>` : ''}</span></label></li>`).join('')}</ul>
  <p class="klein">Je vinkjes blijven alleen in deze browser.</p>`
}

/** Rechts: voorstellen naast elkaar (schattingen langs de basisroute). */
export function vergelijkHtml(st) {
  const vs = st.voorstel.voorstellen
  const rij = (naam, f, beter) => {
    const w = vs.map(f)
    const doel = beter ? (beter === 'hoog' ? Math.max(...w) : Math.min(...w)) : null
    return `<tr><th scope="row">${naam}</th>${w.map((x) => `<td${doel != null && x === doel ? ' class="beste"' : ''}>${typeof x === 'number' ? nl(x, 0) : esc(x)}</td>`).join('')}</tr>`
  }
  const km = (v) => v.etappes.map((e) => e.kmGeschat)
  const zacht = (v) => {
    const m = v.etappes.filter((e) => Number.isFinite(e.zachtGeschat))
    const tot = m.reduce((s, e) => s + e.kmGeschat, 0)
    return tot ? Math.round((100 * m.reduce((s, e) => s + e.kmGeschat * e.zachtGeschat, 0)) / tot) : 0
  }
  const nachten = (v) => v.etappes.filter((e) => e.slaapplek)
  return `<p class="uitleg">Schattingen langs de basisroute. Vet: het beste in die rij.</p>
  <table class="vergelijk"><thead><tr><th></th>${vs.map((_, i) => `<th scope="col">${LETTERS[i]}</th>`).join('')}</tr></thead><tbody>
  ${rij('Totaal (km)', (v) => km(v).reduce((a, b) => a + b, 0))}
  ${rij('Langste dag (km)', (v) => Math.max(...km(v)), 'laag')}
  ${rij('Kortste dag (km)', (v) => Math.min(...km(v)))}
  ${rij('Onverhard (%)', zacht, 'hoog')}
  ${rij('Nachten zeker open', (v) => nachten(v).filter((e) => e.status === 'open').length, 'hoog')}
  ${rij('Groene Boekje of trekkersveld', (v) => nachten(v).filter((e) => e.slaapplek.categorie !== 'Camping (OSM)').length, 'hoog')}
  </tbody></table>
  <div class="knoppen">${vs.map((_, i) => `<button type="button" class="knop" data-actie="plan-voorstel" data-i="${i}">${LETTERS[i]} uitwerken</button>`).join('')}</div>`
}

/** Rechts: dichtstbijzijnde stations (noodknop). */
export function stationsHtml(lijst, bron) {
  if (!lijst.length) return '<p class="leeg">Geen station gevonden.</p>'
  const richting = (g) => ['noord', 'noordoost', 'oost', 'zuidoost', 'zuid', 'zuidwest', 'west', 'noordwest'][Math.round((((g % 360) + 360) % 360) / 45) % 8]
  return `<p class="uitleg">${bron === 'gps' ? 'Vanaf je huidige plek (GPS). Je locatie blijft op je toestel en wordt niet bewaard.' : 'Vanaf het midden van de kaart.'} Afstanden hemelsbreed.</p>
  <ul class="alternatieven">${lijst.map((s, i) => `<li><div><b>${esc(s.naam)}</b><small>${s.soort && s.soort !== 'trein' ? `${SOORT_HALTE[s.soort]}, ` : 'station, '}${kmTekst(s.km)} naar het ${richting(s.peiling)}</small></div>
  <button type="button" class="knop" data-actie="route-station" data-i="${i}">Route</button></li>`).join('')}</ul>
  <p class="klein">Wanneer er iets rijdt: <a href="https://9292.nl/" target="_blank" rel="noopener">9292</a>. Bij nood: bel 112.</p>`
}

/** Rechts: slaapplekken bij een punt (rechtsklik 'overnachting hier zoeken'). */
export function inDeBuurtHtml(st, lijst) {
  if (!lijst.length) return '<p class="leeg">Geen slaapplek binnen 5 km die door je filters komt. Zet een filter uit of kies een ander punt.</p>'
  return `<ul class="alternatieven">${lijst.map((a) => `<li><div><b>${esc(a.plek.naam)}</b><small>${esc(SOORT_KORT[a.plek.categorie] || a.plek.categorie)} · ${nl(a.km, 1)} km</small></div>
    <button type="button" class="knop" data-actie="toon-plek" data-id="${esc(a.plek.id)}">Bekijken</button></li>`).join('')}</ul>`
}

// ---------- kant-en-klare tochten (docs/TOCHTEN.md) ----------
const KLASSEN = ['onverhard', 'half', 'open', 'gesloten', 'onbekend']

/** De tocht in één strook: elke dag een vak zo breed als zijn km, gevuld met de ondergrond van die dag. */
function dagstrookHtml(t) {
  if (!t.ondergrond || !t.ondergrond.length) return ''
  const tot = t.dagenKm.reduce((s, x) => s + x, 0) || 1
  const dagen = t.ondergrond.map((o, i) => `<span class="dagvak" style="flex-basis:${((100 * t.dagenKm[i]) / tot).toFixed(1)}%">${o.map((p, k) => (p ? `<i class="k-${KLASSEN[k]}" style="width:${p}%"></i>` : '')).join('')}</span>`).join('')
  return `<div class="dagstrook" aria-hidden="true">${dagen}</div>`
}

const kantFilters = (f) => `<div class="chips" role="group" aria-label="Filter op nachten en vorm">${[[1, '1 nacht'], [2, '2 nachten'], [3, '3 nachten']].map(([n, naam]) => `<button type="button" class="chip" data-actie="kant-nachten" data-n="${n}" aria-pressed="${f.nachten === n}">${naam}</button>`).join('')}
  ${[['rond', 'Rondtocht'], ['lijn', 'Van A naar B']].map(([v, naam]) => `<button type="button" class="chip" data-actie="kant-vorm" data-v="${v}" aria-pressed="${f.vorm === v}">${naam}</button>`).join('')}</div>`

const kantKm = (t) => `${t.dagenKm.length} dagen: ${t.dagenKm.map((x) => nl(x, 0)).join(', ').replace(/, ([^,]*)$/, ' en $1')} km`

/** Linkerpaneel: kant-en-klare tochten kiezen (gebieden, een gebied, een tocht), met laden en fout. */
export function kantHtml(st, K) {
  const k = st.kant
  const terugZelf = `<button type="button" class="terug" data-actie="kant-sluit">${ico('terug')}Zelf plannen</button>`
  if (k.fout) {
    return `${terugZelf}<h2 class="kop">Kant-en-klare tochten</h2>
    <div class="melding fout" role="alert">${ico('let-op')}<div><p>De tochten konden niet laden (${esc(k.fout)}).</p><p>Controleer je verbinding en probeer het opnieuw, of plan zelf een tocht.</p></div></div>
    <div class="knoppen"><button type="button" class="knop" data-actie="kant-open">Opnieuw proberen</button></div>`
  }
  if (!k.data) {
    return `${terugZelf}<h2 class="kop">Kant-en-klare tochten</h2><div class="laden" role="status" aria-live="polite"><p>Tochten laden…</p><div class="balkje"></div></div>`
  }
  const d = k.data
  if (k.tocht) return kantTochtHtml(st, K)
  if (k.gebied) {
    const g = d.gebieden.find((x) => x.id === k.gebied)
    const alle = d.tochten.filter((t) => t.gebied === g.id)
    const lijst = alle.filter((t) => K.past(t, k.filters))
    const parken = g.parken.length > 1 ? `Nationale parken ${g.parken.slice(0, -1).join(', ')} en ${g.parken.at(-1)}` : `Nationaal park ${g.parken[0]}`
    const rijen = lijst.map((t, i) => `<li class="kantrij"><button type="button" class="kantknop" data-actie="kant-tocht" data-id="${esc(t.id)}">
        <span class="kanttitel"><span class="letter" aria-hidden="true">${LETTERS[i]}</span>${esc(K.soortNaam(t))}</span><span class="dagkm">${nl(t.km, 0)} km</span>
        ${dagstrookHtml(t)}
        <span class="kantcijfers">${kantKm(t)}, ${pct(t.onverhard)} onverhard, ${pct(t.natuur)} door de natuur</span>
        <span class="kantcijfers">${esc(K.beginTekst(t))}${K.seizoenKort(t.seizoen) ? `, slaapplekken open ${K.seizoenKort(t.seizoen)}` : ''}</span>
      </button></li>`).join('')
    return `<button type="button" class="terug" data-actie="kant-alle">${ico('terug')}Alle parken</button>
    <h2 class="kop">${esc(g.naam)}</h2>
    <p class="uitleg">${esc(parken)}, ${esc(g.provincies.join(' en '))}. ${alle.length === 1 ? 'Eén tocht die door dit gebied loopt' : `${alle.length} tochten die door dit gebied lopen`}, met elke nacht een legale slaapplek.</p>
    ${kantFilters(k.filters)}
    ${lijst.length ? `<ul class="kantlijst">${rijen}</ul>` : kantLeegGebied(d, k, g, K)}
    <p class="klein">De km per dag zijn uitgerekend; de stroken tonen de ondergrond per dag.</p>`
  }
  const groepen = K.perProvincie(d, k.filters)
  const totaal = d.tochten.filter((t) => K.past(t, k.filters)).length
  return `${terugZelf}<h2 class="kop">Kant-en-klare tochten</h2>
  <p class="uitleg">Tochten door de nationale parken, van 1 tot 3 nachten, met elke nacht een legale slaapplek. Uitgerekend met deze planner en daarna gekeurd: geen heen en weer over hetzelfde pad, dagen van 10 tot 22 km, zo veel mogelijk onverhard en door de natuur.</p>
  ${kantFilters(k.filters)}
  ${groepen.length ? groepen.map((p) => `<section class="blok" aria-labelledby="kp-${esc(p.provincie)}"><h3 id="kp-${esc(p.provincie)}">${esc(p.provincie)}</h3>
    <ul class="kantlijst">${p.gebieden.map((g) => `<li class="kantrij"><button type="button" class="kantknop gebiedknop" data-actie="kant-gebied" data-id="${esc(g.id)}"><span class="kanttitel">${esc(g.naam)}</span><span class="zacht">${g.passend === 1 ? '1 tocht' : `${g.passend} tochten`}</span></button></li>`).join('')}</ul></section>`).join('')
    : `<p class="leeg">Geen tocht met deze keuze. <button type="button" class="tekstknop" data-actie="kant-wis">Alle tochten tonen</button></p>`}
  <p class="klein">${totaal === 1 ? '1 tocht' : `${totaal} tochten`} in ${groepen.reduce((s, p) => s + p.gebieden.length, 0)} gebieden. Parkgrenzen: PDOK, Nationale Parken. Gekeurd op ${datumTekst(d.gemaakt, { kort: true })}.</p>`
}

/** Leeg na filteren in een gebied: zeg het, en wijs naar gebieden waar de keuze wel kan. */
function kantLeegGebied(d, k, g, K) {
  const elders = d.gebieden.filter((x) => x.id !== g.id && d.tochten.some((t) => t.gebied === x.id && K.past(t, k.filters))).slice(0, 3)
  return `<p class="leeg">Hier is geen tocht met deze keuze. <button type="button" class="tekstknop" data-actie="kant-wis">Alle tochten in dit gebied</button></p>
  ${elders.length ? `<p class="klein">Wel in:</p><ul class="kantlijst">${elders.map((x) => `<li class="kantrij"><button type="button" class="kantknop gebiedknop" data-actie="kant-gebied" data-id="${esc(x.id)}"><span class="kanttitel">${esc(x.naam)}</span></button></li>`).join('')}</ul>` : ''}`
}

function kantTochtHtml(st, K) {
  const k = st.kant
  const d = k.data
  const t = k.tocht
  const g = d.gebieden.find((x) => x.id === t.gebied)
  const terug = `<button type="button" class="terug" data-actie="kant-gebied" data-id="${esc(g.id)}">${ico('terug')}${esc(g.naam)}</button>`
  const s = K.seizoenTekst(t.seizoen)
  const perId = new Map(t.slaapplekken.map((p) => [p.id, p]))
  const nachtIds = t.trip.etappes.map((e) => e.slaapplek)
  const dagen = t.dagen.map((dag, i) => {
    const p = nachtIds[i] ? perId.get(nachtIds[i]) : null
    return `<li class="dag"><div class="dagknop kantdag"><span class="dagnr"><small>dag</small><b>${i + 1}</b></span><span class="dagtitel">${esc(dag.van)} naar ${esc(dag.naar)}</span><span class="dagkm">${nl(dag.km, 1)} km</span>
      <span class="dagcijfers">${pct(dag.onverhard)} onverhard${dag.natuur != null ? `, ${pct(dag.natuur)} natuur` : ''}${dag.gebieden.length ? `: ${esc(dag.gebieden.join(', '))}` : ''}</span></div>
      ${p ? `<div class="nacht">${ico('tent')}<b>Nacht ${i + 1}: ${esc(p.naam)}</b><span class="status">${esc(SOORT_KORT[p.categorie] || p.categorie)}</span>${p.website ? `<a href="${esc(p.website)}" target="_blank" rel="noopener">Website<span class="sr"> van ${esc(p.naam)}</span></a>` : ''}</div>` : ''}
      ${dag.waarschuwingen.length ? `<ul class="waarsch">${dag.waarschuwingen.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}</li>`
  }).join('')
  return `${terug}
  <h2 class="kop">${esc(K.soortNaam(t))}</h2>
  <p class="uitleg">${esc(K.beginTekst(t))}, door ${esc(g.naam)}.</p>
  <div class="totaal"><div><b>${nl(t.km, 0)}</b><span>km</span></div><div><b>${pct(t.onverhard)}</b><span>onverhard</span></div><div><b>${pct(t.natuur)}</b><span>natuur</span></div><div><b>${pct(t.inPark)}</b><span>in het park</span></div></div>
  ${dagstrookHtml(t)}
  <ol class="dagen">${dagen}</ol>
  ${t.meldingen.map((m) => `<div class="melding">${ico('let-op')}<div><p>${esc(m)}</p></div></div>`).join('')}
  <p class="${s.zeker ? 'klein' : 'klein let'}">${esc(s.tekst)}${t.slaapplekken.some((p) => p.natuurkampeerkaart) ? ' Voor het Groene Boekje heb je een Natuurkampeerkaart nodig.' : ''}</p>
  <button type="button" class="hoofdknop" data-actie="kant-lopen">Deze tocht lopen</button>
  <div class="knoppen"><button type="button" class="knop" data-actie="kant-gpx">${ico('gpx')}GPX</button><button type="button" class="knop" data-actie="kant-link">${ico('link')}Link</button></div>
  <p class="klein">"Deze tocht lopen" zet hem in de planner: daar kies je je data, zie je of de slaapplekken dan open zijn, boek je en pas je alles aan. Gekeurd op ${datumTekst(t.keuring.datum, { kort: true })}.</p>`
}
