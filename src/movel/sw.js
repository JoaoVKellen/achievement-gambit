/* Modelo do service worker: o vite.movel.config.ts preenche a versão e a lista de ficheiros. */
const SHELL = 'ourox-app-__VERSION__'
const IMAGES = 'ourox-imagens'
const FILES = __FILES__
const MAX_IMAGES = 400
/** servidores de imagens que não deixam guardar (sem CORS): não se pergunta duas vezes */
const refuses = new Set()

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SHELL && k !== IMAGES) await caches.delete(k)
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin === location.origin) {
    // os dados cifrados nunca passam pela cache
    // nem a página dos links, que é de quem não tem a app aberta no telemóvel
    if (url.pathname.startsWith('/v1/') || url.pathname.startsWith('/abrir')) return
    e.respondWith(req.mode === 'navigate' ? page(req) : file(req))
  } else if (req.destination === 'image' && url.protocol === 'https:') e.respondWith(image(req, url))
})

async function page(req) {
  return (await caches.match('/', { cacheName: SHELL })) ?? fetch(req)
}
async function file(req) {
  const hit = await caches.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok && new URL(req.url).pathname.startsWith('/assets/')) await (await caches.open(SHELL)).put(req, res.clone())
  return res
}
async function image(req, url) {
  const cache = await caches.open(IMAGES)
  const hit = await cache.match(req.url)
  if (hit) return hit
  if (!refuses.has(url.host)) {
    try {
      const res = await fetch(req.url, { mode: 'cors', credentials: 'omit' })
      if (res.ok) {
        await cache.put(req.url, res.clone())
        const keys = await cache.keys()
        for (const k of keys.slice(0, Math.max(0, keys.length - MAX_IMAGES))) await cache.delete(k)
      }
      return res
    } catch {
      if (navigator.onLine) refuses.add(url.host)
    }
  }
  return fetch(req)
}
