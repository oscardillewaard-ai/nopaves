// Kampeerplanner B9: een uitgerekende tocht offline klaarzetten. De routes (lijn, cijfers, ondergrond, hoogte)
// gaan als compacte JSON in de Cache Storage van de browser, onder de link van de tocht; opent de tocht later
// (ook zonder netwerk), dan komen de routes daaruit en hoeft er niets gerekend te worden. Framework-vrij, geen
// DOM: inpakken en uitpakken hier, het bewaren zelf in ui.js (caches).
//
// Bewust niet: kaarttegels van anderen in bulk downloaden. De achtergrondkaart werkt offline alleen voor wat de
// browser al heeft; voor onderweg is er de GPX (in een app met offline kaarten) en de reisgids (afdrukken).

export const OFFLINE_CACHE = 'nopaves-tochten'
export const VERSIE = 1

const rond = (x, d = 5) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : x)

/** FNV-1a (32 bit) als korte, stabiele sleutel voor een link. */
export function hash(tekst) {
  let h = 0x811c9dc5
  for (let i = 0; i < tekst.length; i++) {
    h ^= tekst.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(36)
}

/** De (nep-)URL waaronder de tocht in de cache staat, ten opzichte van de pagina. */
export const sleutel = (link) => `offline/tocht-${hash(link)}.json`

function pakRoute(r) {
  if (!r) return null
  return {
    coords: r.coords.map(([la, lo]) => [rond(la), rond(lo)]),
    km: r.km,
    zacht: r.zacht,
    score: r.score ?? null,
    stijgen: r.stijgen ?? null,
    dalen: r.dalen ?? null,
    hoogte: r.hoogte || null,
    water: r.water || null,
    stukken: (r.stukken || []).map((s) => ({ van: Math.round(s.van), tot: Math.round(s.tot), zacht: !!s.zacht, klasse: s.klasse || null, veer: !!s.veer })),
    veerM: r.veerM || 0,
    veren: r.veren || null,
    router: r.router || null,
    graafBron: r.graafBron || null,
    meldingen: r.meldingen || [],
    omweg: r.omweg || null,
    natuur: r.natuur || null,
  }
}

/** Een uitgerekende tocht inpakken: alleen wat de planning, details, GPX en reisgids nodig hebben. */
export function pakIn(link, etappes, gemaakt = new Date().toISOString()) {
  return { v: VERSIE, link, gemaakt, etappes: etappes.map((e) => ({ rust: !!e.rust, route: pakRoute(e.route), afsluit: e.afsluit || null })) }
}

/**
 * Uitpakken voor de tocht met deze link en dit aantal dagen; null als het niet past (andere tocht, andere
 * versie, een dag zonder route). Geeft per dag { route, afsluit } in dezelfde volgorde.
 */
export function pakUit(data, link, dagen) {
  if (!data || data.v !== VERSIE || data.link !== link || !Array.isArray(data.etappes) || data.etappes.length !== dagen) return null
  if (data.etappes.some((e) => !e.rust && !(e.route && Array.isArray(e.route.coords) && e.route.coords.length > 1))) return null
  return data.etappes.map((e) => ({ route: e.route, afsluit: e.afsluit }))
}

/** Grootte in kB (afgerond), voor de melding. */
export const grootteKb = (data) => Math.round(new TextEncoder().encode(JSON.stringify(data)).length / 1024)
