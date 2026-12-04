// RO MUSIC v4 — simpan app shell pada alamat yang sesuai dengan lokasi hosting.
const V = 'romusic-v4';
const BASE = self.registration.scope;
const INDEX = new URL('index.html', BASE).href;
const HOME = BASE;
const EXTRA = ['manifest.webmanifest','icon-192.png','icon-512.png','maskable-512.png','apple-touch-icon.png','favicon-32.png'].map(x=>new URL(x,BASE).href);
async function cleanResponse(res) {
  const body = await res.arrayBuffer();
  const headers = new Headers();
  headers.set('Content-Type', res.headers.get('Content-Type') || 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-cache');
  return new Response(body, { status: 200, statusText: 'OK', headers });
}
async function saveShell(cache) {
  let response = await fetch(INDEX, { cache: 'reload', redirect: 'follow' }).catch(() => null);
  if (!response || !response.ok) response = await fetch(HOME, { cache: 'reload', redirect: 'follow' }).catch(() => null);
  if (!response || !response.ok) return false;
  const copy = await cleanResponse(response);
  await cache.put(INDEX, copy.clone());
  await cache.put(HOME, copy.clone());
  return true;
}
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(V);
  await saveShell(cache);
  await Promise.all(EXTRA.map(url => cache.add(url).catch(() => null)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith('romusic-') && key !== V).map(key => caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('message', event => {
  if (event.data === 'cache-shell') event.waitUntil(caches.open(V).then(saveShell));
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method === 'GET' && (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com')) {
    event.respondWith((async () => {
      const cache = await caches.open(V), cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone()).catch(() => {});
        return response;
      } catch (error) { return new Response('', { status: 504 }); }
    })());
    return;
  }
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('range')) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(V);
      const cached = await cache.match(request, { ignoreSearch: true }) || await cache.match(INDEX) || await cache.match(HOME);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const copy = await cleanResponse(response);
          await cache.put(INDEX, copy.clone()); await cache.put(HOME, copy.clone());
        }
        return response;
      } catch (error) {
        return new Response('<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RO MUSIC</title><body style="margin:0;background:#070b1f;color:#fff;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px"><main><h2>RO MUSIC belum tersimpan</h2><p>Buka aplikasi sekali saat online, tunggu sampai proses penyimpanan selesai, lalu coba lagi saat offline.</p><button onclick="location.reload()">Coba lagi</button></main></body></html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }
  // Hanya cache aset lokal. API dan audio eksternal tetap memakai jaringan seperti semula.
  if (url.pathname.startsWith(new URL(BASE).pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(V), cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      try { const response = await fetch(request); if (response && response.ok) cache.put(request, response.clone()).catch(() => {}); return response; }
      catch (error) { return new Response('', { status: 504 }); }
    })());
  }
});
