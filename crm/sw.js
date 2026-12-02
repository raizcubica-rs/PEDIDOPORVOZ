// Guarda la app para que abra sin internet (en la calle con poca señal).
const CACHE="visitas-stockia-v3";
const CORE=["./","index.html","licencias.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","../vendor/xlsx.full.min.js"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k.startsWith("visitas-stockia-")).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const req=e.request;if(req.method!=="GET")return;
  if(req.mode==="navigate"){// Cada página se guarda con su propio nombre (index.html o licencias.html).
    const pag=/licencias\.html$/.test(new URL(req.url).pathname)?"licencias.html":"index.html";
    e.respondWith(fetch(req).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put(pag,cp));return r}).catch(()=>caches.match(pag)));return}
  e.respondWith(caches.match(req).then(m=>m||fetch(req).then(r=>{if(r.ok&&new URL(req.url).origin===location.origin){const cp=r.clone();caches.open(CACHE).then(c=>c.put(req,cp))}return r})));
});
