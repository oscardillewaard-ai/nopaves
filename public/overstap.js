// Overstap van Nopav.es naar Paadjes: draait als eerste import van app.js en kamperen/ui.js, dus vóór iets
// de opslag leest. Kopieert eenmalig je routes, instellingen, tocht en offline tochten naar de nieuwe namen
// (zie opslag.js). Zonder opslag gebeurt er niets en werkt de app gewoon.
import { zetSleutelsOver, zetCachesOver, KLAAR_SLEUTEL } from './opslag.js'

/** '1': laat één keer zien dat Nopav.es nu Paadjes heet (alleen aan wie Nopav.es al gebruikte); daarna 'gezien'. */
export const AANKONDIGING = 'paadjes.aankondiging'

try {
  const o = globalThis.localStorage
  const eerste = o.getItem(KLAAR_SLEUTEL) === null
  const gedaan = zetSleutelsOver(o)
  if (eerste && (gedaan.length || o.getItem('onverhard.thema') !== null) && o.getItem(AANKONDIGING) === null) o.setItem(AANKONDIGING, '1')
} catch { /* geen opslag */ }
/** Klaar met de offline tochten overzetten (lees de cache pas daarna). */
export const cachesKlaar = zetCachesOver().catch(() => 0) // geen Cache API of vol: de oude cache blijft staan
