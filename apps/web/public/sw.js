// Cakra Smart Farm Service Worker — app-shell caching only.
// NEVER caches Supabase Auth, REST/RPC responses, or private tenant data.
const CACHE_NAME = 'cakra-shell-v1'
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  // Bypass cross-origin calls (Supabase API, Auth, Realtime, fonts, CDNs)
  if (url.origin !== self.location.origin) return

  // Network-first for HTML navigation so users get fresh builds
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone))
          return res
        })
        .catch(() => caches.match('/index.html')),
    )
    return
  }

  // Cache-first for static same-origin assets
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached
      return fetch(req).then((res) => {
        if (res.ok && (url.pathname.startsWith('/assets/') || APP_SHELL.includes(url.pathname))) {
          const clone = res.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put(req, clone))
        }
        return res
      })
    }),
  )
})
