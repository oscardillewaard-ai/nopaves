// Overstap van Nopav.es naar Paadjes in de browser: wat je bewaard hebt, gaat mee.
// Eenmalig en veilig: de oude sleutels en caches blijven staan (een oudere versie kan ze nog lezen), we
// kopiëren alleen naar de nieuwe naam als die nog leeg is. Zie docs/PAADJES.md, stap 5.
// Let op: de origin is gedeeld met /Tezt/onverhard/ (die wist caches die met 'onverhard-' beginnen);
// nieuwe namen beginnen daarom met 'paadjes'.

/** Oud → nieuw, voor localStorage. De themakeuze zet thema.js zelf om (andere waarden). */
export const SLEUTELS = {
  'onverhard.v1': 'paadjes.v1', // instellingen
  'onverhard.routes': 'paadjes.routes', // Mijn routes
  'nopaves.soort': 'paadjes.soort',
  'nopaves.log': 'paadjes.log', // lokale teller, blijft in je browser
  'nopaves.checklist.v1': 'paadjes.checklist.v1',
  'nopaves.tocht.v1': 'paadjes.tocht.v1', // de kampeertocht
}
/** Oud → nieuw, voor de Cache API (alleen wat van de gebruiker is; de app-schil en brondata komen opnieuw). */
export const CACHES = { 'nopaves-tochten': 'paadjes-tochten' }
export const KLAAR_SLEUTEL = 'paadjes.overgezet'

/**
 * Kopieer elke oude sleutel naar zijn nieuwe naam, als de nieuwe er nog niet is. Geeft de lijst van wat
 * gekopieerd is. Zonder opslag (privévenster met blokkade) gebeurt er niets en blijft alles werken.
 */
export function zetSleutelsOver(opslag) {
  const gedaan = []
  try {
    // maar één keer: wat je daarna in Paadjes weggooit, komt niet terug uit de oude sleutel
    if (opslag.getItem(KLAAR_SLEUTEL) !== null) return gedaan
    for (const [oud, nieuw] of Object.entries(SLEUTELS)) {
      const waarde = opslag.getItem(oud)
      if (waarde === null || opslag.getItem(nieuw) !== null) continue
      opslag.setItem(nieuw, waarde)
      gedaan.push(oud)
    }
    opslag.setItem(KLAAR_SLEUTEL, '1')
  } catch {
    // geen opslag of vol: de app leest dan uit de oude sleutel (lees(), in app.js, teller.js, model.js en ui.js)
  }
  return gedaan
}

/** Lees een nieuwe sleutel, met de oude als terugval (alleen zolang het overzetten niet gelukt is). */
export function lees(opslag, nieuw) {
  try {
    const v = opslag.getItem(nieuw)
    if (v !== null || opslag.getItem(KLAAR_SLEUTEL) !== null) return v
    const oud = Object.keys(SLEUTELS).find((k) => SLEUTELS[k] === nieuw)
    return oud ? opslag.getItem(oud) : null
  } catch {
    return null
  }
}

export const CACHES_KLAAR = 'paadjes.cachesOvergezet'

/**
 * Kopieer de inhoud van oude caches naar de nieuwe naam (alleen wat er nog niet in staat), één keer: een tocht
 * die je daarna offline weghaalt, komt niet terug. Het vinkje staat in localStorage (opslag).
 */
export async function zetCachesOver(cacheOpslag = globalThis.caches, opslag = globalThis.localStorage) {
  if (!cacheOpslag) return 0
  try { if (opslag && opslag.getItem(CACHES_KLAAR) !== null) return 0 } catch { /* geen opslag: gewoon kopiëren */ }
  let n = 0
  for (const [oud, nieuw] of Object.entries(CACHES)) {
    if (!(await cacheOpslag.has(oud))) continue
    const van = await cacheOpslag.open(oud)
    const naar = await cacheOpslag.open(nieuw)
    for (const verzoek of await van.keys()) {
      if (await naar.match(verzoek)) continue
      const antwoord = await van.match(verzoek)
      if (antwoord) { await naar.put(verzoek, antwoord); n++ }
    }
  }
  try { if (opslag) opslag.setItem(CACHES_KLAAR, '1') } catch { /* volgende keer opnieuw, er komt niets dubbel */ }
  return n
}
