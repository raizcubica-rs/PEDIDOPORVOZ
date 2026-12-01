// Service worker de un negocio (lo genera herramientas/generar.py; no editar en n/).
// Solo toca su propia copia: otros negocios del mismo sitio tienen la suya.
const CACHE="__CACHE__";
const CORE=__CORE__;
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k.startsWith("__PREFIJO__")).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const req=e.request;if(req.method!=="GET")return;
  const url=new URL(req.url);
  // La página: primero la red (para recibir actualizaciones), si no hay internet, la copia guardada.
  if(req.mode==="navigate"){e.respondWith(fetch(req).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put("index.html",cp));return r}).catch(()=>caches.open(CACHE).then(c=>c.match("index.html"))));return}
  // Librerías, fuentes e íconos: la copia guardada, y si no existe, la red y se guarda.
  if(url.origin===location.origin||/fonts\.(googleapis|gstatic)\.com/.test(url.host)){
    e.respondWith(caches.open(CACHE).then(c=>c.match(req)).then(hit=>hit||fetch(req).then(r=>{if(r.ok||r.type==="opaque"){const cp=r.clone();caches.open(CACHE).then(c=>c.put(req,cp))}return r})))}
});
