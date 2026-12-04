// Service worker RO MUSIC v2: aplikasi bisa dibuka walau tanpa internet. Audio & API TIDAK disentuh.
const V='romusic-v2';
const SHELL=['/','/index.html','/manifest.webmanifest','/icon-192.png','/icon-512.png','/maskable-512.png','/apple-touch-icon.png','/favicon-32.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||r.headers.has('range'))return;
  const nav=r.mode==='navigate';
  e.respondWith((async()=>{
    const c=await caches.open(V);
    const hit=await c.match(nav?'/index.html':r,{ignoreSearch:true});
    const net=fetch(r).then(res=>{if(res&&res.ok){c.put(nav?'/index.html':r,res.clone()).catch(()=>{})}return res}).catch(()=>null);
    if(hit){e.waitUntil(net);return hit}          // ada salinan: buka langsung (cepat & tetap bisa tanpa internet)
    const res=await net;
    return res||(nav?await c.match('/index.html'):Response.error());
  })());
});
