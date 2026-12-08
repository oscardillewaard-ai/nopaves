// Herkomst: huttenkaart/public/js/boeking.js@f8ab18c3192cf64dfa6933a6260797fadf3f110c (MIT, zelfde eigenaar).
// Aangepast: geen hutsystemen (hut-reservation.org, clubpagina's) en geen boekadvies ("boek 150 dagen vooraf" was
// een ervaringsregel voor Alpenhutten); wel per nacht een status ('nog boeken' | 'aangevraagd' | 'bevestigd'),
// een mailto-link met een kant-en-klare, beleefde aanvraag, een tel:-link met genormaliseerd NL-nummer, en per
// plek eerlijk wat er ontbreekt. Opeenvolgende nachten op dezelfde plek worden één boeking.
//
// Boekingslijst voor een kampeertocht. Puur: geen DOM, geen netwerk, geen opslag (de aanroeper bewaart de status).
// Vormen (zie docs/HUTTENKAART-LESSEN.md): Slaapplek, Etappe, Trip. Een Slaapplek mag een extra veld `email`
// hebben; zonder adres opent de mailto-link een lege mail met alleen onderwerp en tekst.

import { bereikTekst, datumTekst, plusDagen } from './opmaak.js'
import { openTijdens, periodeTekst } from './seizoen.js'

export const BOEKSTATUS = Object.freeze(['nog boeken', 'aangevraagd', 'bevestigd'])
export const geldigeStatus = (s) => (BOEKSTATUS.includes(s) ? s : 'nog boeken')

/** Nieuwe Slaapplek met een andere boekstatus (het origineel blijft gelijk, zodat Ongedaan maken eenvoudig is). */
export function zetStatus(slaapplek, status) {
  if (!BOEKSTATUS.includes(status)) throw new RangeError(`onbekende boekstatus: ${status}`)
  return { ...slaapplek, boekstatus: status }
}

/**
 * Telefoonnummer → { href: 'tel:+31…', tekst } of null als er geen bruikbaar nummer staat.
 * Nederlandse nummers worden internationaal (+31, zonder de 0 en zonder "(0)"); bij meerdere nummers
 * (OSM: "015 123 4567; 06 1234 5678") telt het eerste. Buitenlandse nummers met + of 00 blijven zoals ze zijn.
 */
export function telLink(nummer) {
  if (nummer == null) return null
  const eerste = String(nummer).split(/[;,]|\sof\s/)[0].trim()
  if (!eerste) return null
  let n = eerste.replace(/\(0\)/g, '').replace(/[\s.\-()]/g, '')
  if (/^00\d/.test(n)) n = `+${n.slice(2)}`
  if (/^\+31/.test(n)) n = `+31${n.slice(3).replace(/^0/, '')}`
  else if (/^0\d/.test(n)) n = `+31${n.slice(1)}`
  if (!/^\+\d{7,15}$/.test(n)) return null
  if (n.startsWith('+31')) {
    const rest = n.slice(3)
    const dienst = /^(800|900|906|909)/.test(rest) // 0800- en 090x-nummers: 7 tot 10 cijfers na de 0
    if (dienst ? rest.length < 7 || rest.length > 10 : rest.length !== 9) return null
  }
  return { href: `tel:${n}`, tekst: eerste }
}

const geldigAdres = (a) => typeof a === 'string' && /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(a.trim())
const mailCodeer = (s) => encodeURIComponent(s).replace(/%0A/g, '%0D%0A') // RFC 6068: regeleinde = CRLF

/** Per nacht: { nacht (1, 2, …), datum (aankomst), slaapplek, etappe }. Dagen zonder slaapplek tellen niet mee. */
export function nachten(trip) {
  const uit = []
  for (const e of trip?.etappes || []) {
    if (!e?.slaapplek) continue
    const datum = e.datum || (trip.startdatum ? plusDagen(trip.startdatum, (e.dag ?? uit.length + 1) - 1) : null)
    uit.push({ nacht: uit.length + 1, datum, slaapplek: e.slaapplek, etappe: e })
  }
  return uit
}

/**
 * Onderwerp en tekst van een reserveringsaanvraag, in het Nederlands, beleefd en kort.
 * @param {object} slaapplek
 * @param {{aankomst:string, vertrek:string, aantalNachten:number}} verblijf
 * @param {{personen?:number, hond?:boolean, tenten?:number, vervoer?:'te voet'|'fiets', natuurkampeerkaart?:boolean, naam?:string}} o
 */
export function aanvraagTekst(slaapplek, verblijf, o = {}) {
  const personen = o.personen ?? 2
  const tenten = o.tenten ?? 1
  const vervoer = o.vervoer === 'fiets' ? 'fiets' : 'te voet'
  const n = verblijf.aantalNachten
  const wie = `${personen} ${personen === 1 ? 'persoon' : 'personen'}`
  const tent = `${tenten} ${tenten === 1 ? 'kleine tent' : 'kleine tenten'}`
  const onderwerp = `Reservering ${bereikTekst(verblijf.aankomst, verblijf.vertrek)}: ${wie}, ${tenten} ${tenten === 1 ? 'tent' : 'tenten'}${o.hond ? ', hond' : ''} (${vervoer === 'fiets' ? 'per fiets' : 'te voet'})`
  const regels = [
    'Beste beheerder,',
    '',
    `Graag reserveer ik een plek op ${slaapplek.naam} voor ${n} ${n === 1 ? 'nacht' : 'nachten'}: aankomst ${datumTekst(verblijf.aankomst)}, vertrek ${datumTekst(verblijf.vertrek)}.`,
    `We zijn met ${wie} en hebben ${tent}. We komen ${vervoer === 'fiets' ? 'op de fiets' : 'te voet, als trektocht'}${o.hond ? ' en hebben een hond bij ons (aangelijnd)' : ''}.`,
  ]
  if (slaapplek.trekkersveld === 'ja' || slaapplek.categorie === 'Trekkersveld') regels.push('Als het kan, staan we graag op het trekkersveld.')
  if (o.natuurkampeerkaart === true && slaapplek.natuurkampeerkaart) regels.push('We hebben een geldige Natuurkampeerkaart.')
  regels.push(`Is er plek${o.hond ? ', is de hond welkom' : ''} en wat kost het? Moet ik vooraf betalen?`, '', 'Met vriendelijke groet,', o.naam || '')
  return { onderwerp, tekst: regels.join('\n').trimEnd() }
}

/** mailto:-link met onderwerp en tekst; zonder (geldig) e-mailadres blijft de ontvanger leeg. */
export function mailtoLink(slaapplek, verblijf, o = {}) {
  const { onderwerp, tekst } = aanvraagTekst(slaapplek, verblijf, o)
  const aan = geldigAdres(slaapplek.email) ? encodeURIComponent(slaapplek.email.trim()).replace(/%40/g, '@') : ''
  return `mailto:${aan}?subject=${mailCodeer(onderwerp)}&body=${mailCodeer(tekst)}`
}

/**
 * Boekingslijst: één rij per verblijf (opeenvolgende nachten op dezelfde plek samen), in volgorde.
 * Rij: { slaapplek, nachten: [1, 2], aankomst, vertrek, aantalNachten, status, open, openTekst, openBron,
 *        mailto, email, tel, website, ontbreekt: [tekst], aandacht: [tekst] }
 *  - open: 'open' | 'dicht' | 'onbekend' voor alle nachten van het verblijf, volgens de bron van de plek
 *  - ontbreekt: wat we niet weten (eerlijk "onbekend" in plaats van iets te verzinnen)
 *  - aandacht: aandachtspunten (dicht volgens de bron, Natuurkampeerkaart verplicht, …)
 */
export function boekingslijst(trip, o = {}) {
  const opties = { personen: trip?.personen, hond: !!trip?.hond, ...o }
  const rijen = []
  for (const n of nachten(trip)) {
    const vorige = rijen.at(-1)
    if (vorige && vorige.slaapplek.id === n.slaapplek.id && n.datum && vorige.vertrek === n.datum) {
      vorige.nachten.push(n.nacht)
      vorige.vertrek = plusDagen(n.datum, 1)
      vorige.aantalNachten++
      continue
    }
    rijen.push({ slaapplek: n.slaapplek, nachten: [n.nacht], aankomst: n.datum, vertrek: n.datum ? plusDagen(n.datum, 1) : null, aantalNachten: 1 })
  }
  return rijen.map((r) => {
    const s = r.slaapplek
    const open = r.aankomst ? openTijdens(s.open, r.aankomst, plusDagen(r.vertrek, -1)) : 'onbekend'
    const tel = telLink(s.telefoon)
    const email = geldigAdres(s.email) ? s.email.trim() : null
    const website = typeof s.website === 'string' && s.website.trim() ? (/^https?:\/\//i.test(s.website.trim()) ? s.website.trim() : `https://${s.website.trim()}`) : null
    const ontbreekt = []
    if (!tel) ontbreekt.push(s.telefoon ? `telefoonnummer onleesbaar (${s.telefoon})` : 'telefoonnummer onbekend')
    if (!email) ontbreekt.push(website ? 'e-mailadres onbekend: zie de website' : 'e-mailadres onbekend')
    if (!website) ontbreekt.push('website onbekend')
    if (open === 'onbekend') ontbreekt.push(r.aankomst ? 'openingsperiode onbekend: vraag het na' : 'datum onbekend: kies een startdatum')
    const aandacht = []
    if (open === 'dicht') aandacht.push(`Volgens ${s.openBron || 'de bron'} dicht op ${r.aantalNachten === 1 ? 'deze nacht' : 'een of meer van deze nachten'} (${periodeTekst(s.open)}).`)
    if (s.natuurkampeerkaart || s.categorie === 'Groene Boekje') aandacht.push('Natuurkampeerkaart verplicht: neem hem mee.')
    if (!tel && !email && !website) aandacht.push('Geen contactgegevens bekend: zoek de plek op voordat je gaat.')
    return {
      ...r,
      status: geldigeStatus(s.boekstatus),
      open,
      openTekst: periodeTekst(s.open),
      openBron: s.openBron || null,
      mailto: r.aankomst ? mailtoLink(s, r, opties) : null,
      email,
      tel,
      website,
      ontbreekt,
      aandacht,
    }
  })
}

/** Hoeveel verblijven per status: { 'nog boeken': n, aangevraagd: n, bevestigd: n }. */
export function telStatus(rijen) {
  const uit = Object.fromEntries(BOEKSTATUS.map((s) => [s, 0]))
  for (const r of rijen) uit[geldigeStatus(r.status)]++
  return uit
}
