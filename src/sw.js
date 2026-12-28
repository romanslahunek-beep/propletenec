/* Service worker: appka běží bez internetu. Hodnoty __…__ doplní vite.config.ts při sestavení. */
const VERSION = '__VERSION__'
const FILES = __FILES__
const AUDIO = '__AUDIO__'
const SHELL = `propletenec-app-${VERSION}`

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then((cache) =>
      Promise.all(
        FILES.map(async (file) => {
          const response = await fetch(`${file}?v=${encodeURIComponent(VERSION)}`, { cache: 'reload' })
          if (!response.ok) throw new Error(`${file}: ${response.status}`)
          await cache.put(file, response)
        }),
      ),
    ),
  )
})

// Nová verze čeká, dokud appka neřekne, že se zrovna nehraje.
self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('propletenec-') && n !== SHELL && n !== AUDIO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  if (request.mode === 'navigate') event.respondWith(stored(SHELL, './').then((r) => r ?? fetch(request)))
  else if (request.url.includes('/audio/')) event.respondWith(audio(request))
  else event.respondWith(stored(SHELL, request).then((r) => (r ? part(request, r) : fetch(request))))
})

const stored = (name, request) => caches.open(name).then((cache) => cache.match(request, { ignoreVary: true }))

async function audio(request) {
  const hit = await stored(AUDIO, request)
  if (hit) return hit
  const response = await fetch(request)
  if (response.status === 200) {
    const copy = response.clone()
    // Plné úložiště nesmí pokazit přehrání.
    await caches.open(AUDIO).then((cache) => cache.put(request, copy)).catch(() => {})
  }
  return response
}

/** Safari si o video a zvuk říká po kouscích a celý soubor odmítne. */
async function part(request, response) {
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '')
  if (!range) return response
  const body = await response.arrayBuffer()
  const start = Number(range[1])
  const end = Math.min(range[2] ? Number(range[2]) : Infinity, body.byteLength - 1)
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': response.headers.get('Content-Type') ?? '',
      'Content-Range': `bytes ${start}-${end}/${body.byteLength}`,
      'Content-Length': String(end - start + 1),
    },
  })
}
