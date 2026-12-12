// Network-first: haal altijd de nieuwste versie op als er internet is, val
// terug op de cache als je offline bent. Plannen zelf heeft internet nodig
// (BRouter en PDOK); offline zie je alleen de app en je bewaarde punten.
// Paadjes: nieuwe naam (was nopaves-app-v63; v2: kant-en-klare tochten). De datacache (datacache.js) houdt zijn naam: kaartdata opnieuw
// ophalen kost alleen bandbreedte, en kopiëren duurt lang. Caches met 'onverhard-' raken we nooit aan (Tezt).
const CACHE = 'paadjes-app-v3'
const SHELL = [
  './',
  'index.html',
  'tokens.css',
  'themas.css',
  'styles.css',
  'app.js',
  'overstap.js',
  'opslag.js',
  'thema.js',
  'weergave.js',
  'modus.js',
  'sheet.js',
  'teller.js',
  'gebieden.js',
  'meting.js',
  'datacache.js',
  'rekenen.js',
  'rekenwerker.js',
  'kaarttokens.js',
  'kaartstijl.js',
  'bronnen.js',
  'kern.js',
  'graaf.js',
  'osmtegels.js',
  'hoogte.js',
  'blokgraaf.js',
  'vendor/leaflet.js',
  'vendor/leaflet.css',
  'vendor/maplibre-gl.js',
  'vendor/maplibre-gl.css',
  'vendor/leaflet-maplibre-gl.js',
  'kamperen.html',
  'kamperen.css',
  'kamperen/afsluitingen.js',
  'kamperen/boeking.js',
  'kamperen/etappes.js',
  'kamperen/geo.js',
  'kamperen/gpx.js',
  'kamperen/kaart.js',
  'kamperen/kant.js',
  'tochten/lijn.js',
  'tochten/actueel.json',
  'tochten/gebieden.json',
  'kamperen/koppeling.js',
  'kamperen/lus.js',
  'kamperen/model.js',
  'kamperen/offline.js', 'kamperen/veer.js',
  'kamperen/opmaak.js',
  'kamperen/paneel.js',
  'kamperen/plan.js',
  'kamperen/planner.js',
  'kamperen/reeks.js',
  'kamperen/kwaliteit.js',
  'kamperen/natuur.js',
  'kamperen/profielgrafiek.js',
  'kamperen/reisgids.js',
  'kamperen/seizoen.js',
  'kamperen/slaapplekken.js',
  'kamperen/tijd.js',
  'kamperen/ui.js',
  'kamperen/voorstellen.js',
  'kamperen/waarschuwing.js', 'kamperen/winkels.js',
  'kamperen/zon.js',
  'data/kampeerplekken.geojson',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'icons/favicon.svg',
  'icons/favicon-32.png',
  'icons/favicon.ico',
  'fonts/karla-latin-variable.woff2',
  'fonts/literata-latin-variable.woff2',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // alleen oude app-caches weg (ook die van Nopav.es); de datacache (kaarttegels, BGT, AHN) en je offline tochten
      // blijven staan (die zet overstap.js over)
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('nopaves-app-') || k.startsWith('paadjes-app-')) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  // Alleen de app zelf; kaarttegels, BRouter en PDOK gaan rechtstreeks.
  if (new URL(event.request.url).origin !== self.location.origin) return
  // de blokken van de vooraf bewerkte graaf: die bewaart de datacache al (onveranderlijk, versie in het pad)
  if (/\/graaf(-nl)?\/[^?]+\.npg\.gz$/.test(new URL(event.request.url).pathname)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      try {
        // no-cache: altijd bij de server navragen of er iets nieuws is (GitHub
        // Pages laat de browser anders tot 10 minuten een oude kopie gebruiken).
        const res = await fetch(event.request, { cache: 'no-cache' })
        if (res.ok) cache.put(event.request, res.clone())
        return res
      } catch {
        const cached = await cache.match(event.request, { ignoreSearch: true })
        return cached || Response.error()
      }
    })(),
  )
})
