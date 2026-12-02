// Service worker: guarda la app y sus librerías para que abra sin internet.
const CACHE="pedido-por-voz-v19-2026-12-02";
// Las apps de cada negocio viven en n/<negocio>/ con su propio service worker y su propia copia.
const NEGOCIOS=new URL("n/",self.registration.scope).href;
// La app de prospección (crm/) tiene su propio service worker.
const CRM=new URL("crm/",self.registration.scope).href;
const CORE=["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","logo-proforma.png",
 "vendor/jspdf.umd.min.js","vendor/xlsx.full.min.js","vendor/pdf.min.js","vendor/pdf.worker.min.js"];
const LAZY=[];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(async c=>{await c.addAll(CORE);
  await Promise.all(LAZY.map(u=>c.add(u).catch(()=>{})))}).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k.startsWith("pedido-por-voz-")).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const req=e.request;if(req.method!=="GET")return;
  const url=new URL(req.url);
  if(url.href.startsWith(NEGOCIOS)||url.href.startsWith(CRM))return;
  // La página: primero la red (para recibir actualizaciones), si no hay internet, la copia guardada.
  if(req.mode==="navigate"){e.respondWith(fetch(req).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put("index.html",cp));return r}).catch(()=>caches.match("index.html")));return}
  // Librerías, fuentes e iconos: la copia guardada, y si no existe, la red y se guarda.
  if(url.origin===location.origin||/fonts\.(googleapis|gstatic)\.com/.test(url.host)){
    e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(r=>{if(r.ok||r.type==="opaque"){const cp=r.clone();caches.open(CACHE).then(c=>c.put(req,cp))}return r})))}
});
// Aviso del reporte diario. Chrome en Android despierta al service worker de vez en cuando
// (Periodic Background Sync, solo con la app instalada; Chrome decide cuándo). Desde las 7 AM,
// si el dueño activó el aviso y aún no vio el reporte de hoy, se muestra la notificación una vez.
const ESTADO="ppv-estado|"+self.registration.scope;
const hoyLocal=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
async function leerEstado(c,k){const r=await c.match(k);return r?r.text():""}
async function avisoReporte(){
  if(new Date().getHours()<7)return;
  const c=await caches.open(ESTADO);
  if(await leerEstado(c,"reporte-on")!=="1"||await leerEstado(c,"aviso")===hoyLocal())return;
  if(self.Notification&&Notification.permission!=="granted")return;
  await self.registration.showNotification("Tu reporte de ayer está listo",{body:"Tócalo para verlo y enviarlo a tu WhatsApp.",tag:"reporte",
    icon:new URL("icons/icon-192.png",self.registration.scope).href,data:{url:new URL("./?reporte=1",self.registration.scope).href}});
  await c.put("aviso",new Response(hoyLocal()));
}
self.addEventListener("periodicsync",e=>{if(e.tag==="reporte-diario")e.waitUntil(avisoReporte())});
self.addEventListener("notificationclick",e=>{e.notification.close();
  const url=(e.notification.data&&e.notification.data.url)||self.registration.scope;
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(ws=>{
    const w=ws.find(x=>x.url.split(/[?#]/)[0]===self.registration.scope||x.url.split(/[?#]/)[0]===self.registration.scope+"index.html");
    if(w){w.postMessage({t:"reporte"});return w.focus()}
    return self.clients.openWindow(url)}))});
