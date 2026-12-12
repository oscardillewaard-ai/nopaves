// KLAAR OM TE GEBRUIKEN, NIET ONLINE. Vervanger van de oude service worker op /nopaves/ (zie ../DOORVERWIJZING.md):
// een browser die de oude app nog heeft, haalt deze op, die meldt zich af en stuurt open vensters naar het nieuwe adres.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('nopaves-app-')) await caches.delete(k)
    await self.registration.unregister()
    for (const c of await self.clients.matchAll({ type: 'window' })) {
      const u = new URL(c.url)
      c.navigate('/paadjes/' + u.search + u.hash)
    }
  })())
})
