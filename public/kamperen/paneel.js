// Kampeerplanner: de HTML van de panelen (links het plan, rechts de details). Pure functies: krijgen de
// toestand, geven tekst terug; ui.js zet die in de pagina en koppelt de knoppen (data-actie).

import { esc, nl, kmTekst, datumTekst, bereikTekst } from './opmaak.js'
import { openOp, periodeTekst } from './seizoen.js'
import { SOORTEN, BOEKSTATUS, datumVanDag } from './model.js'
import { FILTERNAAM } from './slaapplekken.js'
import { profielSvg } from './profielgrafiek.js'
import { aandachtspunten } from './reisgids.js'
import { telLink } from './boeking.js'
import { dagTijden, dagWaarschuwingen } from './waarschuwing.js'
import { uitlegTijd, duur } from './tijd.js'

const ico = (naam) => `<svg aria-hidden="true"><use href="#i-${naam}"/></svg>`
const pct = (x) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : 'onbekend')
const LETTERS = 'ABCDEFGHIJ'
const STATUS = { open: 'open', dicht: 'dicht', onbekend: 'open: onbekend' }
export const statusOp = (plek, datum) => (plek && datum ? openOp(plek.open, datum) : 'onbekend')
const statusPil = (st, bron) => `<span class="status ${st}" title="${st === 'onbekend' ? 'Geen openingsdata bekend' : `Volgens ${esc(bron || 'de bron')}`}">${STATUS[st]}</span>`
const SOORT_KORT = { 'Groene Boekje': 'Groene Boekje', Trekkersveld: 'Trekkersveld', 'Camping (OSM)': 'Camping' }
const STAPPEN = ['Opzet', 'Voorstel', 'Dagplanning', 'Klaar voor vertrek']

function stappen(nu) {
  return `<ol class="stappen" aria-label="Stappen">${STAPPEN.map((s, i) => `<li${i === nu ? ' aria-current="step"' : ''}>${s}</li>`).join('')}</ol>`
}

function stapper(id, label, waarde, min, max) {
  return `<div class="veld"><span class="veldnaam" id="l-${id}">${label}</span>
    <div class="stapper" role="group" aria-labelledby="l-${id}">
      <button type="button" data-actie="stap" data-veld="${id}" data-d="-1" aria-label="${label}: een minder"${waarde <= min ? ' disabled' : ''}>−</button>
      <output id="o-${id}" aria-live="polite">${waarde}</output>
      <button type="button" data-actie="stap" data-veld="${id}" data-d="1" aria-label="${label}: een meer"${waarde >= max ? ' disabled' : ''}>+</button>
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

/** Linkerpaneel, stap 1: de zoekvraag. */
export function opzetHtml(st) {
  const t = st.trip
  const f = t.filters
  const vandaag = new Date().toISOString().slice(0, 10)
  const tempo = [[15, 'Rustig, 4 km/u'], [12, 'Gewoon, 5 km/u'], [10, 'Stevig, 6 km/u'], [8, 'Hardlopend, 7,5 km/u']]
  const klaar = t.start && t.eind
  return `${stappen(0)}
  <h2 class="kop">Plan een kampeertocht</h2>
  <p class="uitleg">Een paar dagen lopen over onverharde paden, met elke nacht een legale slaapplek: Groene Boekje, trekkersveld of camping.</p>
  <section class="blok" aria-labelledby="k-waar"><h3 id="k-waar">Van waar naar waar</h3>
    ${plaatsVeld(st, 'start', 'Start')}${plaatsVeld(st, 'eind', 'Eind')}
    ${t.start || t.eind ? '<button type="button" class="tekstknop" data-actie="wissel">Start en eind omwisselen</button>' : '<p class="klein">Of klik met de rechtermuisknop op de kaart.</p>'}
  </section>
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
      <p class="klein">Tijd = afstand × tempo, plus ${t.tempo.klimPer100m} min per 100 m klimmen en ${t.tempo.pauzePer2u} min pauze per 2 uur lopen. Een schatting.</p>
    </details>
  </section>
  <section class="blok" aria-labelledby="k-slaap"><h3 id="k-slaap">Slaapplekken</h3>
    <div class="chips" role="group" aria-label="Soort slaapplek">${SOORTEN.map((s) => `<button type="button" class="chip" data-actie="soort" data-soort="${esc(s)}" aria-pressed="${f.soorten.includes(s) && (st.perSoort[s] || 0) > 0}"${st.alle.length && !st.perSoort[s] ? ` disabled title="${s === 'Camping (OSM)' ? 'De campings uit OpenStreetMap zijn niet geladen' : 'Geen plekken van deze soort geladen'}"` : ''}><i class="vorm ${s === 'Groene Boekje' ? 'gb' : s === 'Trekkersveld' ? 'tv' : 'osm'}" aria-hidden="true"></i>${esc(SOORT_KORT[s])} <small>${nl(st.perSoort[s] || 0)}</small></button>`).join('')}</div>
    ${schakel('f-open', 'Alleen open op mijn data', f.openOpDatum, { uitleg: t.startdatum ? 'Volgens de openingsdata van de plek zelf.' : 'Kies eerst een eerste dag.', uit: !t.startdatum })}
    ${schakel('f-onbekend', 'Plekken zonder openingsdata toch meenemen', f.onbekendToestaan, { uitleg: 'Van de meeste trekkersvelden is niet bekend wanneer ze open zijn. Bel of mail dan vooraf.' })}
    ${schakel('f-jaar', 'Alleen het hele jaar open', f.heleJaar)}
    <label class="veld"><span>Station in de buurt van de slaapplek</span><select id="f-station">${[[null, 'Maakt niet uit'], [3, 'Binnen 3 km'], [5, 'Binnen 5 km'], [10, 'Binnen 10 km']].map(([v, n]) => `<option value="${v ?? ''}"${f.maxStationKm === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <div id="telling">${tellingHtml(st)}</div>
    <p class="klein">De vorm op elke knop is die op de kaart. Wild kamperen mag niet in Nederland. Voor het Groene Boekje heb je een Natuurkampeerkaart nodig.</p>
  </section>
  ${st.fout ? `<div class="melding fout" role="alert">${ico('let-op')}<div><p>${esc(st.fout)}</p></div></div>` : ''}
  <button type="button" class="hoofdknop" data-actie="voorstellen"${klaar ? '' : ' aria-disabled="true"'}>Voorstellen maken</button>
  ${klaar ? '' : '<p class="klein" id="hint">Kies eerst een start en een eind.</p>'}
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

/** Linkerpaneel, stap 2: voorstellen. */
export function voorstellenHtml(st) {
  const v = st.voorstel
  const t = st.trip
  const kop = `<button type="button" class="terug" data-actie="naar-opzet">${ico('terug')}Instellingen</button>${stappen(1)}`
  if (!v.voorstellen.length) {
    return `${kop}<h2 class="kop">Geen voorstel gevonden</h2>
    <div class="melding fout" role="alert">${ico('let-op')}<div>${v.meldingen.map((m) => `<p>${esc(m)}</p>`).join('')}</div></div>
    <p class="uitleg">De basisroute is ${kmTekst(v.lengteKm)}; binnen ${t.corridorKm} km ervan liggen ${v.kandidaten.length} slaapplekken die door je filters komen.</p>
    <button type="button" class="hoofdknop" data-actie="naar-opzet">Instellingen aanpassen</button>`
  }
  const items = v.voorstellen.map((p, i) => {
    const km = p.etappes.reduce((s, e) => s + e.kmGeschat, 0)
    const max = Math.max(...p.etappes.map((e) => e.kmGeschat), 1)
    const nachten = p.etappes.filter((e) => e.slaapplek)
    return `<li class="voorstel" data-i="${i}" aria-current="${i === st.keuze}">
      <button type="button" class="voorstel-kies" data-actie="kies-voorstel" data-i="${i}" aria-pressed="${i === st.keuze}">
        <span class="voorstel-kop"><span class="letter">${LETTERS[i]}</span><b>${p.etappes.length} dagen</b><span>ongeveer ${kmTekst(km)}</span></span></button>
      <ol class="nachtlijst">${nachten.map((e) => `<li><span>Nacht ${e.dag}</span><span>${esc(e.slaapplek.naam)} <small class="zacht">${esc(SOORT_KORT[e.slaapplek.categorie] || e.slaapplek.categorie)}${e.dwarsKm > 0.3 ? `, ${nl(e.dwarsKm, 1)} km van de route` : ''}</small></span> ${statusPil(e.status, e.slaapplek.openBron)}</li>`).join('')}</ol>
      <div class="staafjes" aria-hidden="true">${p.etappes.map((e) => `<i style="height:${Math.max(8, Math.round((100 * e.kmGeschat) / max))}%" title="Dag ${e.dag}: ${nl(e.kmGeschat)} km"></i>`).join('')}</div>
      <div class="staafjes-as">${p.etappes.map((e) => `<span>${nl(e.kmGeschat)} km</span>`).join('')}</div>
      <p class="sr">Per dag: ${p.etappes.map((e) => `dag ${e.dag} ${nl(e.kmGeschat)} km`).join(', ')}.</p>
      ${p.meldingen.map((m) => `<div class="melding">${ico('let-op')}<div><p>${esc(m)}</p></div></div>`).join('')}
      <button type="button" class="knop" data-actie="plan-voorstel" data-i="${i}">Voorstel ${LETTERS[i]} uitwerken</button>
    </li>`
  }).join('')
  return `${kop}<h2 class="kop">Kies een voorstel</h2>
  <p class="uitleg">${esc(t.start.naam)} naar ${esc(t.eind.naam)}: ${kmTekst(v.lengteKm)} langs de basisroute, ${t.nachten} ${t.nachten === 1 ? 'nacht' : 'nachten'}${t.startdatum ? ` vanaf ${datumTekst(t.startdatum, { kort: true })}` : ''}. De afstanden per dag zijn schattingen; als je een voorstel uitwerkt, rekent de app elke dag precies uit.</p>
  <ul class="voorstellen">${items}</ul>
  ${v.voorstellen.length > 1 ? '<div class="knoppen"><button type="button" class="knop" data-actie="vergelijk">Naast elkaar zetten</button></div>' : ''}
  ${toetsenHtml()}`
}

/** Totalen van de berekende dagen. */
function totaalHtml(etappes) {
  let km = 0
  let zacht = 0
  let stijgen = 0
  let min = 0
  let klaar = true
  for (const e of etappes) {
    if (e.rust) continue
    if (!e.route) { klaar = false; continue }
    km += e.route.km
    zacht += (e.route.zacht || 0) * e.route.km
    stijgen += e.route.stijgen || 0
    min += e.tijd ? e.tijd.minuten : 0
  }
  const v = (x) => (klaar ? x : '…')
  return `<div class="totaal"><div><b>${v(nl(km, 0))}</b><span>km</span></div><div><b>${v(km ? `${Math.round((100 * zacht) / km)}%` : '–')}</b><span>onverhard</span></div>
    <div><b>${v(nl(stijgen))}</b><span>m klimmen</span></div><div><b>${v(`${nl(min / 60, 1)} u`)}</b><span>lopen</span></div></div>`
}

export function dagTitel(e) {
  if (e.rust) return `Rustdag bij ${e.slaapplek ? e.slaapplek.naam : 'de slaapplek'}`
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
          : e.route ? [e.datum ? datumTekst(e.datum, { kort: true }) : null, `${pct(e.route.zacht)} onverhard`, Number.isFinite(e.route.stijgen) ? `↗ ${nl(e.route.stijgen)} m` : null, e.tijd ? duur(e.tijd.minuten) : null, tijden && tijden.aankomst ? `aankomst ${tijden.aankomst}` : null].filter(Boolean).join(' · ')
            : ''
    const waarsch = e.route ? dagWaarschuwingen(e, t) : []
    const st2 = e.slaapplek ? statusOp(e.slaapplek, e.datum) : null
    const boek = e.slaapplek ? t.etappes[i].boekstatus : null
    return `<li class="dag${e.rust ? ' rustdag' : ''}" data-i="${i}" aria-current="${i === st.dagNu}">
      <button type="button" class="dagknop" data-actie="dag" data-i="${i}" aria-describedby="dc-${i}">
        <span class="dagnr"><small>Dag</small><b>${i + 1}</b></span>
        <span class="dagtitel">${esc(dagTitel(e))}</span>
        <span class="dagkm">${e.route ? kmTekst(e.route.km) : e.rust ? '' : rekent ? '…' : ''}</span>
        <span class="dagcijfers" id="dc-${i}">${esc(cijfers)}</span>
      </button>
      ${waarsch.length ? `<ul class="waarsch">${waarsch.map((w) => `<li>${ico(w.soort === 'veer' ? 'veer' : w.soort === 'water' ? 'water' : w.soort === 'donker' || w.soort === 'krap' ? 'zon' : 'let-op')}<span>${esc(w.tekst)}</span></li>`).join('')}</ul>` : ''}
      ${e.slaapplek && !(et[i + 1] && et[i + 1].rust) ? `<div class="nacht">${ico('tent')}<b>Nacht ${nacht}${e.rust ? ' (en de nacht ervoor)' : ''}: ${esc(e.slaapplek.naam)}</b>${statusPil(st2, e.slaapplek.openBron)}<span class="status ${boek === 'bevestigd' ? 'bevestigd' : boek === 'aangevraagd' ? 'aangevraagd' : ''}">${esc(boek)}</span></div>` : ''}
    </li>`
  }).join('')
  return `<button type="button" class="terug" data-actie="${st.voorstel ? 'naar-voorstellen' : 'naar-opzet'}">${ico('terug')}${st.voorstel ? 'Andere voorstellen' : 'Instellingen'}</button>${stappen(2)}
  <h2 class="kop">${esc(t.start ? t.start.naam : 'Start')} → ${esc(t.eind ? t.eind.naam : 'Eind')}</h2>
  <p class="uitleg">${eerste ? `${bereikTekst(eerste, laatste)} · ` : ''}${et.length} ${et.length === 1 ? 'dag' : 'dagen'}, ${nachten} ${nachten === 1 ? 'nacht' : 'nachten'} · ${t.personen} ${t.personen === 1 ? 'persoon' : 'personen'}${t.hond ? ' en een hond' : ''}</p>
  ${totaalHtml(et)}
  <ol class="dagen">${dagen}</ol>
  <div class="knoppen"><button type="button" class="knop" data-actie="boeken">${ico('boek')}Boeken</button><button type="button" class="knop" data-actie="checklist">${ico('lijst')}Checklist</button>
  <button type="button" class="knop" data-actie="gpx-alles">${ico('gpx')}GPX</button><button type="button" class="knop" data-actie="reisgids">${ico('gids')}Reisgids</button></div>
  ${toetsenHtml()}`
}

// ---------- rechts: details ----------

function strookHtml(route) {
  if (!route || !route.stukken || !route.stukken.length) return ''
  const totaal = route.stukken[route.stukken.length - 1].tot || 1
  const per = new Map()
  const delen = []
  for (const s of route.stukken) {
    const k = String(s.klasse || 'onbekend').split(' ')[0]
    per.set(k, (per.get(k) || 0) + (s.tot - s.van))
    const vorige = delen[delen.length - 1]
    if (vorige && vorige.k === k) vorige.m += s.tot - s.van
    else delen.push({ k, m: s.tot - s.van })
  }
  const namen = { onverhard: 'onverhard', half: 'half verhard', open: 'klinkers en tegels', gesloten: 'asfalt', onbekend: 'onbekend' }
  return `<div class="strook" role="img" aria-label="Ondergrond: ${[...per].map(([k, m]) => `${namen[k]} ${Math.round((100 * m) / totaal)}%`).join(', ')}">${delen.map((d) => `<i class="k-${d.k}" style="width:${((100 * d.m) / totaal).toFixed(2)}%"></i>`).join('')}</div>
    <p class="klein">${[...per].sort((a, b) => b[1] - a[1]).map(([k, m]) => `${namen[k]} ${Math.round((100 * m) / totaal)}%`).join(' · ')}</p>`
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
    ${rij('Station', p.station ? `${esc(p.station)}${Number.isFinite(p.stationKm) ? `, ${kmTekst(p.stationKm)} hemelsbreed` : ''}` : 'onbekend')}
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
    delen.push(`<div class="feiten"><div><b>${kmTekst(r.km)}</b><span>afstand</span></div><div><b>${pct(r.zacht)}</b><span>onverhard</span></div>
      <div><b>↗ ${nl(r.stijgen || 0)} ↘ ${nl(r.dalen || 0)}</b><span>meter klimmen en dalen</span></div><div><b>${e.tijd ? duur(e.tijd.minuten) : '–'}</b><span>lopen, schatting</span></div></div>`)
    delen.push(strookHtml(r))
    if (r.hoogte) delen.push(`<div class="profielvak">${profielSvg(r.hoogte, { breedte: 360, hoogte: 132, label: `Hoogteprofiel dag ${i + 1}`, stukken: r.stukken.map((s) => ({ van: s.van, tot: s.tot, klasse: String(s.klasse || 'onbekend').split(' ')[0] })) })}</div>`)
    delen.push(`<h3>Tijden</h3><p>Vertrek ${tijden.vertrek}${tijden.aankomst ? ` · aankomst rond ${tijden.aankomst}` : ''}${tijden.zonOnder ? ` · zon onder ${tijden.zonOnder}` : ''}</p>
      <p class="klein">${esc(uitlegTijd({ km: r.km, stijgen: r.stijgen || 0 }, t.tempo))}</p>`)
    const w = [...dagWaarschuwingen(e, t).map((x) => x.tekst), ...aandachtspunten({ ...e, waarschuwingen: [] }, e.datum)]
    if (w.length) delen.push(`<h3>Let op</h3>${w.map((x) => `<div class="melding">${ico('let-op')}<div><p>${esc(x)}</p></div></div>`).join('')}`)
    const variant = t.etappes[i].variant
    delen.push(`<h3>Route</h3><div class="boekkeuze" role="group" aria-label="Soort route" style="grid-template-columns:1fr 1fr">
      <button type="button" data-actie="variant" data-i="${i}" data-v="standaard" aria-pressed="${variant !== 'kort'}">Zo onverhard mogelijk</button>
      <button type="button" data-actie="variant" data-i="${i}" data-v="kort" aria-pressed="${variant === 'kort'}">Zo kort mogelijk</button></div>
      <p class="klein">${r.router === 'nopave' || r.graafBron ? 'Gerekend in je browser op de graaf van Nopav.es' : 'Gerekend met BRouter (brouter.de)'}${r.meldingen && r.meldingen.length ? `. ${esc(r.meldingen.join(' '))}` : ''}.</p>`)
  }
  if (e.slaapplek && !e.rust) {
    const s = e.slaapplek
    delen.push(`<h3>Nacht ${nachtNr}: ${esc(s.naam)}</h3>${plekGegevens(s, e.datum ? [e.datum] : [])}
      <span class="veldnaam" id="bk-${i}">Boeking</span>${boekKeuze(i, t.etappes[i].boekstatus, `bk-${i}`)}`)
  }
  const acties = []
  if (e.slaapplek && !e.rust) acties.push(`<button type="button" class="knop" data-actie="andere-plek" data-i="${i}" aria-expanded="${!!(st.details && st.details.anders)}">Andere slaapplek</button>`)
  if (e.slaapplek && !e.rust) acties.push(`<button type="button" class="knop" data-actie="rustdag" data-i="${i}">Rustdag erna</button>`)
  if (e.rust) acties.push(`<button type="button" class="knop" data-actie="weg-rustdag" data-i="${i}">Rustdag weghalen</button>`)
  if (e.slaapplek && !e.rust && st.etappes.filter((x) => x.slaapplek && !x.rust).length > 1) acties.push(`<button type="button" class="knop" data-actie="weg-nacht" data-i="${i}">Nacht ${nachtNr} weghalen</button>`)
  if (e.route) acties.push(`<button type="button" class="knop" data-actie="gpx-dag" data-i="${i}">${ico('gpx')}GPX van dag ${i + 1}</button>`)
  if (acties.length) delen.push(`<h3>Aanpassen</h3><div class="knoppen">${acties.join('')}</div>`)
  if (st.details && st.details.anders) delen.push(alternatievenHtml(st, i))
  return delen.join('')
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
  return `<p class="uitleg">Nopav.es ziet niet of er plek is. Vraag het na bij de beheerder: de mail staat klaar met je data en het aantal personen.</p>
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
  <ul class="alternatieven">${lijst.map((s, i) => `<li><div><b>${esc(s.naam)}</b><small>${kmTekst(s.km)} naar het ${richting(s.peiling)}</small></div>
  <button type="button" class="knop" data-actie="route-station" data-i="${i}">Route</button></li>`).join('')}</ul>
  <p class="klein">Bij nood: bel 112.</p>`
}

/** Rechts: slaapplekken bij een punt (rechtsklik 'overnachting hier zoeken'). */
export function inDeBuurtHtml(st, lijst) {
  if (!lijst.length) return '<p class="leeg">Geen slaapplek binnen 5 km die door je filters komt. Zet een filter uit of kies een ander punt.</p>'
  return `<ul class="alternatieven">${lijst.map((a) => `<li><div><b>${esc(a.plek.naam)}</b><small>${esc(SOORT_KORT[a.plek.categorie] || a.plek.categorie)} · ${nl(a.km, 1)} km</small></div>
    <button type="button" class="knop" data-actie="toon-plek" data-id="${esc(a.plek.id)}">Bekijken</button></li>`).join('')}</ul>`
}
