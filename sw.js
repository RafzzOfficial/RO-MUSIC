// Service worker RO MUSIC v3: aplikasi bisa dibuka tanpa internet. Audio & API TIDAK disentuh.
const V='romusic-v3';
const EXTRA=['/manifest.webmanifest','/icon-192.png','/icon-512.png','/maskable-512.png','/apple-touch-icon.png','/favicon-32.png'];
const OFFLINE_HTML='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RO MUSIC</title><body style="margin:0;background:#070b1f;color:#fff;font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px"><div><h2>Anda sedang offline</h2><p style="opacity:.7">Aplikasi belum tersimpan di perangkat ini.<br>Buka sekali saat online, tunggu beberapa detik, lalu coba lagi.</p><button onclick="location.reload()" style="background:#8a2cff;color:#fff;border:0;border-radius:999px;padding:12px 22px;font-size:15px">Coba lagi</button></div>';
// salinan bersih tanpa status "redirect" (Chrome menolak halaman hasil redirect dari cache -> ERR_FAILED)
async function clean(res){const b=await res.blob();return new Response(b,{status:200,statusText:'OK',headers:{'Content-Type':res.headers.get('Content-Type')||'text/html; charset=utf-8'}})}
async function saveShell(c){
  let r=await fetch('/index.html',{cache:'reload',redirect:'follow'}).catch(()=>null);
  if(!r||!r.ok)r=await fetch('/',{cache:'reload',redirect:'follow'}).catch(()=>null);
  if(r&&r.ok){await c.put('/index.html',await clean(r));return true}
  return false;
}
self.addEventListener('install',e=>{e.waitUntil((async()=>{
  const c=await caches.open(V);
  await saveShell(c);
  await Promise.all(EXTRA.map(u=>c.add(u).catch(()=>{})));
  await self.skipWaiting();
})())});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==V)await caches.delete(k);
  await self.clients.claim();
})())});
self.addEventListener('message',e=>{if(e.data==='cache-shell')e.waitUntil(caches.open(V).then(saveShell))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  // font Google: disimpan supaya tampilan tetap sama saat offline & tidak menghambat pembukaan
  if(r.method==='GET'&&(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com')){
    e.respondWith(caches.open(V).then(async c=>{
      const hit=await c.match(r);
      const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque'))c.put(r,res.clone()).catch(()=>{});return res}).catch(()=>null);
      if(hit){e.waitUntil(net);return hit}
      return (await net)||new Response('',{status:504});
    }));return;
  }
  if(r.method!=='GET'||u.origin!==location.origin||r.headers.has('range'))return;   // audio/situs lain lewat jaringan biasa
  const nav=r.mode==='navigate';
  e.respondWith((async()=>{
    try{
      const c=await caches.open(V);
      if(nav){
        const hit=await c.match('/index.html');
        if(hit){e.waitUntil(saveShell(c).catch(()=>{}));return hit}   // buka langsung dari simpanan, perbarui diam-diam
        try{const res=await fetch(r);e.waitUntil(saveShell(c).catch(()=>{}));return res}
        catch(err){return new Response(OFFLINE_HTML,{status:200,headers:{'Content-Type':'text/html; charset=utf-8'}})}
      }
      const hit=await c.match(r,{ignoreSearch:true});
      const net=fetch(r).then(res=>{if(res&&res.ok)c.put(r,res.clone()).catch(()=>{});return res}).catch(()=>null);
      if(hit){e.waitUntil(net);return hit}
      return (await net)||new Response('',{status:504});
    }catch(err){
      return nav?new Response(OFFLINE_HTML,{status:200,headers:{'Content-Type':'text/html; charset=utf-8'}}):new Response('',{status:504});
    }
  })());
});
