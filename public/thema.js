// Thema's van Paadjes: welke van de zes, welke kaart, en hoe het op de pagina komt.
// Leidraad: docs/MERK-PAADJES.md, hoofdstuk 2. Kleuren: tokens.css (Veldboek, Bos) en themas.css (de rest).
// Puur en zonder DOM, behalve pasToe(); getest in tests/test_paadjes_opslag.mjs.

export const THEMAS = ['veldboek', 'bos', 'heide', 'duin', 'tent', 'zon']
/** Namen zoals de gebruiker ze ziet. */
export const THEMA_NAAM = { auto: 'Automatisch', veldboek: 'Veldboek', bos: 'Bos', heide: 'Heide', duin: 'Duin', tent: 'Tent', zon: 'Zon' }
/** Donkere thema's (voor color-scheme en de oude `data-theme`). */
const DONKER = new Set(['bos', 'tent'])
export const THEMA_SLEUTEL = 'paadjes.thema'
export const KAART_SLEUTEL = 'paadjes.kaartDonker'
/** De keuze van voor Paadjes (Nopav.es): auto, licht of donker. */
const OUDE_THEMA = { 'onverhard.thema': { auto: 'auto', licht: 'veldboek', donker: 'bos' } }

/**
 * Welk thema er geldt. keuze: 'auto' of een van THEMAS. Automatisch: meer contrast gevraagd → Zon,
 * systeem donker → Bos, anders Veldboek (leidraad, vaste regel 8). Een eigen keuze gaat altijd voor.
 */
export function bepaalThema(keuze, { donker = false, meerContrast = false } = {}) {
  if (THEMAS.includes(keuze)) return keuze
  if (meerContrast) return 'zon'
  return donker ? 'bos' : 'veldboek'
}

/**
 * Welke kaart. Tent en Zon hebben hun eigen kaart (nacht, helder). Voor de andere: "Kaart donker" is
 * 'auto' (volgt het thema, niet blind het systeem), 'altijd' of 'nooit' (leidraad, vaste regel 9).
 */
export function kaartVariant(thema, kaartDonker = 'auto') {
  if (thema === 'tent') return 'nacht'
  if (thema === 'zon') return 'helder'
  if (kaartDonker === 'altijd') return 'donker'
  if (kaartDonker === 'nooit') return 'licht'
  return DONKER.has(thema) ? 'donker' : 'licht'
}

const lees = (opslag, sleutel) => { try { return opslag.getItem(sleutel) } catch { return null } }
const schrijf = (opslag, sleutel, waarde) => { try { opslag.setItem(sleutel, waarde); return true } catch { return false } }

/** De opgeslagen themakeuze ('auto' als er niets is), met de keuze van Nopav.es als terugval. */
export function leesThemaKeuze(opslag) {
  const nu = lees(opslag, THEMA_SLEUTEL)
  if (nu === 'auto' || THEMAS.includes(nu)) return nu
  for (const [sleutel, omzet] of Object.entries(OUDE_THEMA)) {
    const oud = lees(opslag, sleutel)
    if (oud && omzet[oud]) return omzet[oud]
  }
  return 'auto'
}
export function zetThemaKeuze(opslag, keuze) {
  if (keuze !== 'auto' && !THEMAS.includes(keuze)) throw new Error(`onbekend thema: ${keuze}`)
  return schrijf(opslag, THEMA_SLEUTEL, keuze)
}
export function leesKaartDonker(opslag) {
  const v = lees(opslag, KAART_SLEUTEL)
  return ['auto', 'altijd', 'nooit'].includes(v) ? v : 'auto'
}
export function zetKaartDonker(opslag, waarde) {
  if (!['auto', 'altijd', 'nooit'].includes(waarde)) throw new Error(`onbekende waarde: ${waarde}`)
  return schrijf(opslag, KAART_SLEUTEL, waarde)
}

/**
 * Zet het thema op de pagina: `data-thema` (themas.css), `data-theme` light/dark (tokens.css en de
 * @media-terugval), en de kleur van de statusbalk uit --pagina. Geeft het thema terug.
 */
export function pasToe(doc, thema) {
  const html = doc.documentElement
  html.dataset.thema = thema
  html.dataset.theme = DONKER.has(thema) ? 'dark' : 'light'
  const kleur = doc.defaultView ? doc.defaultView.getComputedStyle(html).getPropertyValue('--pagina').trim() : ''
  if (kleur) for (const m of doc.querySelectorAll('meta[name="theme-color"]')) { m.setAttribute('content', kleur); m.removeAttribute('media') }
  return thema
}
