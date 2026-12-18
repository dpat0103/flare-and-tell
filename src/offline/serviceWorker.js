// Offline support for the app shell. The build replaces PRECACHE with the list of files
// it produced (see offlineCache in vite.config.ts). This worker only ever caches those
// build files: the journal lives in IndexedDB and never passes through here.
const { version, files } = PRECACHE
const cacheName = 'flare-and-tell-' + version

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()))
})

// A new deployment takes over on its first visit and drops the previous build's files.
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('flare-and-tell-') && key !== cacheName).map(key => caches.delete(key))))
    .then(() => self.clients.claim()))
})

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // Pages: prefer the network so a new deployment shows up, and fall back to the cached shell.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/', { cacheName })))
    return
  }
  // Every cached file belongs to this build: a change to any of them, hashed name or not,
  // gives a new worker version and a fresh cache, so the cached copy matches the build.
  // Scripts and styles are requested with an Origin header (crossorigin) but were cached
  // without one, so ignore Vary: Origin when matching.
  event.respondWith(caches.match(request, { cacheName, ignoreVary: true }).then(cached => cached ?? fetch(request)))
})
