// Hält die KitzSki-Karte ohne Empfang verfügbar. Der Rest der Website bleibt unberührt.
const SEITE = 'kitzkarte-seite-1', KACHELN = 'kitzkarte-kacheln-1'
self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(caches.open(SEITE).then((c) => fetch(self.registration.scope, { cache: 'reload' }).then((r) => r.ok && c.put('karte', sauber(r)))))
})
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
// Umgeleitete Antworten darf ein Service Worker nicht für Seitenaufrufe zurückgeben.
const sauber = (r) => (r.redirected ? new Response(r.body, { status: r.status, headers: r.headers }) : r)
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (url.hostname === 'mapsneu.wien.gv.at') {
    e.respondWith(caches.open(KACHELN).then(async (c) => {
      const da = await c.match(url.href)
      if (da) return da
      const r = await fetch(e.request)
      if (r.ok) e.waitUntil(c.put(url.href, r.clone()))
      return r
    }))
  } else if (e.request.mode === 'navigate' && e.request.url.split(/[?#]/)[0] === self.registration.scope) {
    e.respondWith(caches.open(SEITE).then(async (c) => {
      const da = await c.match('karte')
      const neu = fetch(self.registration.scope, { cache: 'no-cache' }).then((r) => { if (r.ok) return c.put('karte', sauber(r.clone())).then(() => r); return r })
      if (!da) return neu
      const alt = da.headers.get('etag')
      e.waitUntil(neu.then(async (r) => {
        if (!r.ok || !alt || !r.headers.get('etag') || r.headers.get('etag') === alt) return
        for (const k of await self.clients.matchAll({ type: 'window' })) if (k.url.split(/[?#]/)[0] === self.registration.scope) k.postMessage('neu')
      }).catch(() => {}))
      return da
    }))
  }
})
