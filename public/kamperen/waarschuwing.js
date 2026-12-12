// Kampeerplanner: waarschuwingen en tijden per dag (B7). Framework-vrij, geen DOM.
// Een etappe hier is wat planner.rekenEtappes teruggeeft: { dag, datum, van, naar, slaapplek, route, tijd }.
// route.water = { punten: [{ soort, km, naam }], langsteZonder (m) } uit de app (graaf.waterLangs);
// route.veerM = meters met de veerpont.

import { zonOpOnder, klok } from './zon.js'
import { veerStukken, vaarMinutenRoute } from './veer.js'
import { duur } from './tijd.js'

const minuten = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '')
  return m ? +m[1] * 60 + +m[2] : null
}
const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.round(min % 60)).padStart(2, '0')}`

/**
 * Vertrek, aankomst en zonsondergang van een dag (lokale tijd, Europe/Amsterdam).
 * @returns {{ venster, vertrek: string, aankomst: string|null, zonOnder: string|null, naDonker: boolean, krap: boolean }}
 */
export function dagTijden(e, tempo) {
  const v = minuten(tempo && tempo.vertrek) ?? 9 * 60 + 30
  const aankomstMin = e.tijd && Number.isFinite(e.tijd.minuten) && e.tijd.minuten > 0 ? v + e.tijd.minuten : null
  let zonOnder = null
  let zonOp = null
  const plek = e.naar && e.naar.coords
  if (e.datum && plek) {
    const z = zonOpOnder(e.datum, plek)
    if (z.onder) zonOnder = klok(z.onder)
    if (z.op) zonOp = klok(z.op)
  }
  const zonMin = minuten(zonOnder)
  return {
    // wanneer je onderweg bent, in minuten (voor afsluitingen met uren, zie afsluitingen.js geldtOp)
    venster: aankomstMin == null ? null : { van: v, tot: aankomstMin, zonOp: minuten(zonOp), zonOnder: zonMin },
    vertrek: hhmm(v),
    aankomst: aankomstMin == null ? null : hhmm(aankomstMin),
    zonOnder,
    naDonker: aankomstMin != null && zonMin != null && aankomstMin > zonMin,
    krap: aankomstMin != null && zonMin != null && aankomstMin > zonMin - 60 && aankomstMin <= zonMin,
  }
}

/** Punten waar je water kunt krijgen: kraan, winkel of horeca (een toilet of tankstation telt niet). */
export const WATERSOORT = new Set(['water', 'winkel', 'horeca'])

/**
 * Het langste stuk zonder drinkwater, winkel of horeca op deze dag, in km, met waar het begint. Start en eind
 * tellen als waterpunt: een camping of trekkersveld heeft een kraan (aanname; bij het Groene Boekje meestal ook).
 * Punten zonder soort (oude data) tellen mee.
 */
export function droogsteStuk(route) {
  if (!route || !Number.isFinite(route.km)) return null
  const punten = ((route.water && route.water.punten) || []).filter((p) => Number.isFinite(p.km) && (!p.soort || WATERSOORT.has(p.soort))).map((p) => p.km)
  // op de boot loop je niet (en is er meestal water): de steigers tellen als waterpunt, de overtocht niet
  const boot = veerStukken(route.stukken)
  const grens = [0, ...punten, ...boot.flat(), route.km].sort((a, b) => a - b)
  const opBoot = (a, b) => boot.some(([v, t]) => (a + b) / 2 > v && (a + b) / 2 < t)
  let beste = { km: 0, van: 0, tot: 0 }
  for (let i = 1; i < grens.length; i++) {
    const d = grens[i] - grens[i - 1]
    if (d > beste.km && !opBoot(grens[i - 1], grens[i])) beste = { km: d, van: grens[i - 1], tot: grens[i] }
  }
  return { ...beste, bekend: !!route.water }
}

/** Waarschuwingen voor een dag: [{ soort: 'donker'|'krap'|'water'|'veer', tekst }]. */
export function dagWaarschuwingen(e, trip) {
  const uit = []
  if (!e || e.rust || !e.route) return uit
  const t = dagTijden(e, trip.tempo)
  if (t.naDonker) uit.push({ soort: 'donker', tekst: `Aankomst rond ${t.aankomst}, na zonsondergang (${t.zonOnder}). Vertrek eerder of kies een kortere dag.` })
  else if (t.krap) uit.push({ soort: 'krap', tekst: `Aankomst rond ${t.aankomst}, kort voor zonsondergang (${t.zonOnder}).` })
  const droog = droogsteStuk(e.route)
  const grens = trip.waterKm ?? 15
  if (droog && droog.bekend && droog.km > grens) {
    uit.push({ soort: 'water', tekst: `${Math.round(droog.km)} km zonder kraan, winkel of café langs de route (km ${Math.round(droog.van)} tot ${Math.round(droog.tot)}). Neem genoeg water mee.` })
  }
  // tijdelijke afsluitingen op de datum (B7; e.afsluit komt uit afsluitingen.js, zie ui.js)
  const dicht = (e.afsluit || []).filter((a) => a.status === 'dicht')
  const misschien = (e.afsluit || []).filter((a) => a.status === 'misschien')
  const namen = (l) => [...new Set(l.map((a) => a.naam || 'een pad zonder naam'))].slice(0, 3).join(', ')
  if (dicht.length) uit.push({ soort: 'afgesloten', tekst: `Afgesloten op deze dag volgens OpenStreetMap: ${namen(dicht)} (${dicht[0].reden}). Kies een andere variant of slaapplek, of loop om.` })
  if (misschien.length) uit.push({ soort: 'afgesloten', tekst: `Misschien afgesloten: ${namen(misschien)} (${misschien[0].reden}). Kijk ter plekke naar de borden.` })
  if (e.route.veerM > 0) {
    const km = e.route.veerM / 1000
    const n = veerStukken(e.route.stukken).length
    const wat = n > 1 ? `${n} veerponten` : km >= 3 ? 'de boot' : 'de veerpont'
    // namen en vaartijd uit de POI-laag (ui.js veerVoor), als die er zijn
    const veren = (e.route.veren || []).filter(Boolean)
    const dienst = (v) => `${v.naam}${v.duurMin ? `, ${duur(v.duurMin)} varen` : ''}`
    const namen = veren.filter((v) => v.naam).slice(0, 2).map((v) => [v, ...(v.ook || [])].map(dienst).join(' of ') + (v.operator ? ` (${v.operator})` : ''))
    const uitOsm = veren.length === n && veren.every((v) => v.duurMin)
    uit.push({ soort: 'veer', tekst: `Met ${wat}${namen.length ? `: ${namen.join('; ')}` : ''}. ${km.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} km over water, ongeveer ${duur(vaarMinutenRoute(e.route))} met wachten${uitOsm ? ' (vaartijd volgens OpenStreetMap)' : ' (schatting)'}; telt niet als lopen. Kijk de vaartijden na: de laatste boot gaat soms vroeg, en buiten het seizoen vaart niet elke pont.` })
  }
  return uit
}

/**
 * Bevoorrading over de hele tocht (ronde 2, R5; fase 1 uit docs/BEVOORRADING.md). Per loopdag: kom je langs een
 * supermarkt of buurtwinkel die open is als je er bent, of ligt er een bij je slaapplek die na aankomst of voor
 * vertrek open is? e.winkels komt uit winkels.js (winkelsDag); zonder die gegevens telt, zoals eerst, elke winkel
 * binnen 500 m van de route. Meldt pas iets als de langste reeks dagen zonder winkel langer is dan 'etenDagen'
 * (de instelling "eten mee voor hoogstens"; 0 = alles mee, geen melding).
 * @returns {{ zonder: number[], reeks: number[], tekst: string } | null}  dagnummers vanaf 1
 */
export function bevoorrading(etappes, { etenDagen = 2 } = {}) {
  if (etenDagen === 0) return null
  const wvan = (e) => e.winkels || (e.route && e.route.winkels) || null
  const dagen = (etappes || []).map((e, i) => ({ nr: i + 1, e })).filter(({ e }) => e && !e.rust && e.route && (wvan(e) || e.route.water))
  if (dagen.length < 2) return null
  const status = (e) => (wvan(e) && wvan(e).status) || ((((e.route.water && e.route.water.punten) || [])).some((p) => p.soort === 'winkel') ? 'ja' : 'nee')
  const metWinkel = (e) => status(e) !== 'nee'
  const zonder = dagen.filter(({ e }) => !metWinkel(e)).map(({ nr }) => nr)
  if (!zonder.length) return null
  // de langste reeks loopdagen achter elkaar zonder winkel (een rustdag ertussen breekt de reeks niet)
  let reeks = []
  let nu = []
  dagen.forEach(({ nr, e }) => {
    nu = metWinkel(e) ? [] : [...nu, nr]
    if (nu.length > reeks.length) reeks = nu
  })
  const dicht = reeks.some((nr) => { const w = wvan(etappes[nr - 1]); return w && w.langs.some((x) => x.open === false) })
  const reden = dicht ? ' (de winkels langs de route zijn dicht als je er bent)' : ''
  if (reeks.length <= etenDagen) return null
  if (zonder.length === dagen.length) return { zonder, reeks, tekst: `Geen open winkel langs de route of bij een slaapplek op de hele tocht${reden}. Neem eten voor alle dagen mee.` }
  const eerste = dagen.find(({ e }) => metWinkel(e))
  const dagenTekst = `dag ${reeks.slice(0, -1).join(', ')} en ${reeks.at(-1)}`
  const voor = dagen[dagen.findIndex((d) => d.nr === reeks[0]) - 1]
  const waar = voor && wvan(voor.e) ? boodschapPlek(wvan(voor.e)) : ''
  const meer = `, meer dan de ${etenDagen} ${etenDagen === 1 ? 'dag' : 'dagen'} die je wilt meedragen`
  return {
    zonder,
    reeks,
    tekst: reeks[0] === dagen[0].nr
      ? `Eerste open winkel pas op dag ${eerste.nr}${reden}. Neem eten mee voor ${reeks.length} dagen${meer}.`
      : `Geen open winkel op ${dagenTekst}${reden}. Doe boodschappen op dag ${voor.nr}${waar} voor ${reeks.length} dagen${meer}.`,
  }
}

function boodschapPlek(w) {
  const route = w.langs.filter((x) => (x.soort === 'super' || x.soort === 'buurt') && x.open === true).at(-1)
  const nacht = w.bijNacht.find((x) => x.open === true)
  if (nacht) return ` (${nacht.naam}, ${nacht.km.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} km van je slaapplek)`
  if (route) return ` (${route.naam}, km ${Math.round(route.km)})`
  return ''
}
