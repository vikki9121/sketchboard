/* Service worker: keeps a copy of the app so it opens without a network. Filled in at build time. */
const BASE = '__BASE__'
const PREFIX = `sketchboard:${BASE}:`
const CACHE = PREFIX + '__VERSION__'
const FILES = __FILES__

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // 'reload' so that a stale copy in the HTTP cache is never what gets kept
      .then((cache) => cache.addAll(FILES.map((file) => new Request(BASE + file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // Other sites can share this origin, so only our own old copies go
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return

  if (request.mode === 'navigate') {
    // The network first, so that a new release shows up; the copy when there is none
    const page = /\/design(\/(index\.html)?)?$/.test(url.pathname) ? 'design/index.html' : 'index.html'
    event.respondWith(fetch(request).catch(() => caches.match(BASE + page, { cacheName: CACHE })))
    return
  }
  event.respondWith(caches.match(request, { cacheName: CACHE, ignoreVary: true }).then((hit) => hit ?? fetch(request)))
})
