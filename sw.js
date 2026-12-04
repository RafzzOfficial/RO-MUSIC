// RO MUSIC v5 — cache app shell only. All other requests pass through untouched.
const VERSION = 'romusic-v7';
const BASE = self.registration.scope;
const INDEX = new URL('index.html', BASE).href;
const HOME = BASE;

async function storeShell(cache, response) {
  if (!response || !response.ok) return false;
  const copy = await response.clone().arrayBuffer();
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  const clean = new Response(copy, { status: 200, statusText: 'OK', headers });
  await cache.put(INDEX, clean.clone());
  await cache.put(HOME, clean.clone());
  return true;
}

async function refreshShell() {
  const cache = await caches.open(VERSION);
  let response = await fetch(INDEX, { cache: 'no-cache' }).catch(() => null);
  if (!response || !response.ok) response = await fetch(HOME, { cache: 'no-cache' }).catch(() => null);
  return storeShell(cache, response);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    await refreshShell();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('romusic-') && key !== VERSION).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'cache-shell') event.waitUntil(refreshShell());
});

// Hanya request navigasi halaman dalam scope yang ditangani.
// Request audio, API, gambar, font, dan file unduhan tidak diintersep.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  const baseUrl = new URL(BASE);
  if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) return;

  const cacheUpdate = fetch(request).then(async response => {
    if (response && response.ok) {
      const cache = await caches.open(VERSION);
      await storeShell(cache, response);
    }
    return response;
  });
  event.waitUntil(cacheUpdate.then(() => undefined).catch(() => undefined));
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(request) || await cache.match(INDEX) || await cache.match(HOME);
    if (cached) return cached;
    try {
      const response = await cacheUpdate;
      if (response) return response;
    } catch (error) {}
    return new Response('<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RO MUSIC</title><body style="margin:0;background:#070b1f;color:#fff;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px"><main><h2>RO MUSIC belum tersimpan</h2><p>Buka aplikasi sekali saat online, lalu coba lagi saat offline.</p></main></body></html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  })());
});
