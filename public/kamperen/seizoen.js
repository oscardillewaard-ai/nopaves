// Herkomst: huttenkaart/public/js/seizoen.js@f8ab18c3192cf64dfa6933a6260797fadf3f110c (MIT, zelfde eigenaar).
// Aangepast: alleen het seizoensdeel (sneeuw, gletsjers en lawinebronnen horen bij de Alpen); naast OSM
// opening_hours nu ook het datasetformaat "dd/mm - dd/mm"; rekenen met maand*100+dag in plaats van dag-van-het-jaar
// (Huttenkaart telde 28 dagen voor februari, zodat 29/02 in een schrikkeljaar wegviel en alles erna een dag
// verschoof); latere OSM-regels gaan voor eerdere (zoals de specificatie zegt); "Dec 24-26" (dagen in één maand)
// en jaartallen ("2027 Apr-Oct") worden gelezen; drie uitkomsten als tekst ('open' | 'dicht' | 'onbekend')
// in plaats van true/false/null.
//
// Openingsperiodes van slaapplekken lezen en toetsen. Puur: geen DOM, geen netwerk.
//
// Twee bronformaten:
//  - dataset (Groene Boekje, trekkersvelden): "15/03 - 31/10", meerdere met ; of ,. Leeg = onbekend.
//    "01/01 - 31/12" = het hele jaar. Een jaartal achter de datum ("15/03/2027") wordt genegeerd.
//  - OpenStreetMap opening_hours: alleen het seizoensdeel. "Apr-Oct", "Mar 15-Oct 31",
//    "Apr 01-Sep 30: Mo-Su 08:00-22:00", "Nov-Mar off", "off", "24/7". Weekdagen en uren negeren we: bij een
//    camping gaan die meestal over de receptie of de kantine, niet over of je er kunt slapen (aanname).
//    Regels zonder maanden ("Mo-Su 08:00-18:00") zeggen formeel "het hele jaar", maar staan bij campings vaak
//    voor de receptietijden; die tellen daarom niet mee en het seizoen blijft onbekend. Staat er naast zo'n regel
//    wél een seizoen, dan is een datum buiten dat seizoen 'onbekend' in plaats van 'dicht' (vaag: true). Uren op
//    één dag toetsen kan met isOpen() in public/kern.js.
//
// Periode: { soort: 'onbekend' | 'helejaar' | 'dicht' | 'seizoen', bron: 'dataset' | 'osm' | null, tekst,
//            regels: [{ van, tot, open }], vaag?: true }
// met van/tot = maand*100+dag (bv. 1101 = 1 november), tot inclusief.
// Een regel met van > tot loopt over de jaargrens (1101–0331). Februari zonder dag ("Feb", "Nov-Feb") loopt tot
// en met 29/02; een expliciete einddatum "28/02" telt letterlijk, dus 29 februari valt daar dan buiten.

import { dagenInMaand, dagenTussen, leesDatum, MAANDEN, plusDagen } from './opmaak.js'

const OSM_MAAND = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }
const MAAND_EINDE = (m) => dagenInMaand(2000, m) // 2000 is een schrikkeljaar: februari tot en met de 29e
const md = (m, d) => m * 100 + d
const ONBEKEND = Object.freeze({ soort: 'onbekend', bron: null, tekst: '', regels: Object.freeze([]) })

const binnen = (k, r) => (r.van <= r.tot ? k >= r.van && k <= r.tot : k >= r.van || k <= r.tot)

/** Alle 366 sleutels van een (schrikkel)jaar, om te zien of de regels het hele jaar dekken. */
const ALLE_DAGEN = []
for (let m = 1; m <= 12; m++) for (let d = 1; d <= MAAND_EINDE(m); d++) ALLE_DAGEN.push(md(m, d))

function statusOpSleutel(regels, k, vaag = false) {
  let uit = null
  for (const r of regels) if (binnen(k, r)) uit = r.open ? 'open' : 'dicht' // latere regel gaat voor
  if (uit) return uit
  return regels.some((r) => r.open) && !vaag ? 'dicht' : 'onbekend' // buiten een bekend seizoen = dicht
}

function maak(regels, bron, tekst, vaag = false) {
  const extra = vaag ? { vaag: true } : {}
  if (!regels.length) return { soort: 'onbekend', bron, tekst, regels: [], ...extra }
  if (ALLE_DAGEN.every((k) => statusOpSleutel(regels, k, vaag) === 'open')) return { soort: 'helejaar', bron, tekst, regels }
  if (ALLE_DAGEN.every((k) => statusOpSleutel(regels, k, vaag) === 'dicht')) return { soort: 'dicht', bron, tekst, regels }
  return { soort: 'seizoen', bron, tekst, regels, ...extra }
}

const geldig = (m, d) => m >= 1 && m <= 12 && d >= 1 && d <= MAAND_EINDE(m)

function leesDataset(t) {
  if (/^(het\s+)?hele\s+jaar(\s+open)?$|^jaarrond$/i.test(t)) return { soort: 'helejaar', bron: 'dataset', tekst: t, regels: [{ van: 101, tot: 1231, open: true }] }
  if (/^(gesloten|dicht)$/i.test(t)) return { soort: 'dicht', bron: 'dataset', tekst: t, regels: [] }
  const regels = []
  const re = /(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*\d{2,4})?\s*[-–]\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*\d{2,4})?/g
  let x
  while ((x = re.exec(t))) {
    const [d1, m1, d2, m2] = x.slice(1).map(Number)
    if (!geldig(m1, d1) || !geldig(m2, d2)) return { soort: 'onbekend', bron: 'dataset', tekst: t, regels: [], fout: `onleesbare datum in "${x[0]}"` }
    regels.push({ van: md(m1, d1), tot: md(m2, d2), open: true })
  }
  return maak(regels, 'dataset', t)
}

const MND = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)'
// maand, optioneel dag (geen uur: "08:00"), optioneel "-" met maand en/of dag
const OSM_BEREIK = new RegExp(`\\b${MND}\\b(?:\\s*(\\d{1,2})\\b(?!:\\d))?(?:\\s*-\\s*(?:${MND}\\b)?(?:\\s*(\\d{1,2})\\b(?!:\\d))?)?`, 'gi')

function leesOsm(t) {
  if (/^24\/7$/.test(t)) return { soort: 'helejaar', bron: 'osm', tekst: t, regels: [{ van: 101, tot: 1231, open: true }] }
  if (/^(off|closed)$/i.test(t)) return { soort: 'dicht', bron: 'osm', tekst: t, regels: [] }
  const regels = []
  let vaag = false
  for (const ruw of t.replace(/\b(19|20)\d{2}\b/g, ' ').split(/;|\|\|/)) {
    const regel = ruw.trim()
    if (!regel) continue
    const uit = /\b(off|closed)\b/i.test(regel)
    OSM_BEREIK.lastIndex = 0
    let x
    let maanden = false
    while ((x = OSM_BEREIK.exec(regel))) {
      maanden = true
      const m1 = OSM_MAAND[x[1].toLowerCase()]
      const d1 = x[2] ? Number(x[2]) : 1
      const heeftTot = /-/.test(x[0])
      const m2 = x[3] ? OSM_MAAND[x[3].toLowerCase()] : m1
      // "Apr" = hele maand; "Jun 15" = één dag; "Dec 24-26" = dagen in één maand; "Jun-Sep" = tot eind september
      const d2 = x[4] ? Number(x[4]) : heeftTot ? MAAND_EINDE(m2) : x[2] ? d1 : MAAND_EINDE(m1)
      if (!geldig(m1, d1) || !geldig(m2, d2)) return { soort: 'onbekend', bron: 'osm', tekst: t, regels: [], fout: `onleesbare datum in "${x[0]}"` }
      regels.push({ van: md(m1, d1), tot: md(m2, d2), open: !uit })
    }
    if (!maanden && !uit && !/^PH\b/.test(regel)) vaag = true // bv. "Mo-Fr 09:00-17:00": zegt niets over het seizoen
  }
  return maak(regels, 'osm', t, vaag)
}

/**
 * Leest een openingsperiode uit de dataset ("dd/mm - dd/mm") of uit OSM opening_hours. Leeg of null = onbekend.
 * Een al gelezen Periode komt ongewijzigd terug, zodat je overal tekst of Periode kunt meegeven.
 */
export function leesPeriode(tekst) {
  if (tekst && typeof tekst === 'object' && typeof tekst.soort === 'string') return tekst
  const t = tekst == null ? '' : String(tekst).trim()
  if (!t) return ONBEKEND
  if (t === '24/7') return leesOsm(t)
  if (/\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*\d{2,4})?\s*[-–]/.test(t) || /^(het\s+)?hele\s+jaar|^jaarrond$|^(gesloten|dicht)$/i.test(t)) return leesDataset(t)
  return leesOsm(t)
}

/** 'open' | 'dicht' | 'onbekend' op één datum ('JJJJ-MM-DD' of Date). Een niet-bestaande datum geeft een fout. */
export function openOp(periode, datum) {
  const p = leesPeriode(periode)
  const { m, d } = leesDatum(datum)
  if (p.soort === 'helejaar') return 'open'
  if (p.soort === 'dicht') return 'dicht'
  if (p.soort === 'onbekend') return 'onbekend'
  return statusOpSleutel(p.regels, md(m, d), p.vaag)
}

/** Per nacht van `van` tot en met `tot` (beide de datum waarop je aankomt): [{ datum, status }]. */
export function nachtenStatus(periode, van, tot = van) {
  const p = leesPeriode(periode)
  const n = dagenTussen(van, tot)
  if (n < 0) throw new RangeError(`tot (${tot}) ligt vóór van (${van})`)
  return Array.from({ length: n + 1 }, (_, i) => {
    const datum = plusDagen(van, i)
    return { datum, status: openOp(p, datum) }
  })
}

/**
 * Alle nachten van een reeks in één woord: 'dicht' als er één nacht dicht is, anders 'onbekend' als er één
 * onbekend is, anders 'open'. `van` en `tot` zijn de eerste en de laatste nacht (inclusief).
 */
export function openTijdens(periode, van, tot = van) {
  const lijst = nachtenStatus(periode, van, tot)
  if (lijst.some((n) => n.status === 'dicht')) return 'dicht'
  if (lijst.some((n) => n.status === 'onbekend')) return 'onbekend'
  return 'open'
}

/** Is de plek volgens de bron het hele jaar open? (onbekend telt als nee) */
export const helejaar = (periode) => leesPeriode(periode).soort === 'helejaar'

const dagTekst = (k) => `${k % 100} ${MAANDEN[Math.floor(k / 100) - 1]}`
const regelTekst = (r) => (r.van === r.tot ? dagTekst(r.van) : `${dagTekst(r.van)} – ${dagTekst(r.tot)}`)

/** Leesbaar: 'het hele jaar open', 'open 15 maart – 31 oktober', 'dicht', 'openingsperiode onbekend'. */
export function periodeTekst(periode) {
  const p = leesPeriode(periode)
  if (p.soort === 'helejaar') return 'het hele jaar open'
  if (p.soort === 'dicht') return 'dicht'
  if (p.soort === 'onbekend') return 'openingsperiode onbekend'
  const open = p.regels.filter((r) => r.open).map(regelTekst)
  const dicht = p.regels.filter((r) => !r.open).map(regelTekst)
  const en = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l.at(-1)}` : l[0])
  return [open.length ? `open ${en(open)}` : '', dicht.length ? `dicht ${en(dicht)}` : ''].filter(Boolean).join('; ')
}
