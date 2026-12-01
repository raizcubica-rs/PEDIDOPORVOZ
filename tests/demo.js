// Pruebas de "Quitar datos de ejemplo": las ventas de ejemplo desaparecen para siempre
// y nunca se tocan las ventas ni los clientes reales.
// Uso: node tests/demo.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof quitarEjemplos==="function"&&typeof inv!=="undefined"&&inv.length>0);
const owner=pg=>pg.evaluate(()=>{negocio.acceso.pin=mkHash("1234");save("negocio",negocio);enter("dueno",null,true)});
const kpiVentas=pg=>pg.evaluate(()=>{renderResumen();return [...document.querySelectorAll("#kpis .kpi")].map(k=>k.textContent).join(" | ")});
(async()=>{
  await new Promise(r=>srv.listen(0,r));const url="http://localhost:"+srv.address().port+"/index.html";
  const b=await chromium.launch();const errs=[];

  // A. Celular nuevo (como el del dueño): ventas de ejemplo y "Reiniciar demo"
  const pg=await (await b.newContext()).newPage();pg.on("pageerror",e=>errs.push(e.message+" @"+(e.stack||"").split("\n").slice(1,3).join(" ")));
  await pg.goto(url);await ready(pg);await owner(pg);
  await pg.click('.tab[data-v="resumen"]');
  ok(await pg.isVisible("#res-tag .tag-ex")&&!/Ventas0/.test(await kpiVentas(pg)),"Al inicio Resumen muestra ventas de ejemplo, marcadas como ejemplo");
  ok(await pg.isVisible("#res-quitar"),"Junto a “Ventas de ejemplo” hay un botón para quitarlas");
  await pg.click("#btn-config");
  ok(await pg.isVisible("#cf-ejemplos")&&!(await pg.$("#cf-reset")),"En ⚙ se ve “Quitar datos de ejemplo” y ya no “Reiniciar demo”");

  // B. Quitar los ejemplos desde ⚙
  await pg.click("#cf-ejemplos");
  ok(/Ventas0/.test(await kpiVentas(pg))&&!(await pg.isVisible("#res-tag .tag-ex")),"Después de quitarlos Resumen queda en 0 ventas y sin la etiqueta de ejemplo",await kpiVentas(pg));
  ok(await pg.evaluate(()=>!isDemo&&order.length===0),"También se va la proforma de ejemplo");
  ok(await pg.evaluate(()=>!clientes.some(c=>c.ejemplo)&&!pedidos.some(p=>p.ejemplo)),"Se van los clientes y pedidos de ejemplo");
  ok(await pg.evaluate(()=>!datosReporte(hoyISO(0)).ej&&datosReporte(hoyISO(0)).ventas.length===0),"El reporte del día ya no usa ventas de ejemplo");
  await pg.click("#btn-config");
  ok(!(await pg.$("#cf-reset"))&&await pg.isVisible("#cf-borrar")&&!(await pg.isVisible("#cf-ejemplos")),"Ya no se ofrece quitar ejemplos; queda “Empezar de cero”");

  // C. Sigue así después de cerrar y abrir la app
  await pg.evaluate(()=>flushStore());await pg.reload();await ready(pg);
  await pg.evaluate(()=>enter("dueno",null,true));
  ok(/Ventas0/.test(await kpiVentas(pg))&&await pg.evaluate(()=>!clientes.some(c=>c.ejemplo)&&!conEjemplos()),"Al volver a abrir la app no regresan los ejemplos");
  await pg.click("#btn-config");
  ok(!(await pg.isVisible("#cf-reset")),"Al volver a abrir la app no regresa “Reiniciar demo”");
  await pg.evaluate(()=>closeSheet());

  // D. Con ventas reales: quitar ejemplos no toca nada real
  const pg2=await (await b.newContext()).newPage();pg2.on("pageerror",e=>errs.push(e.message+" @"+(e.stack||"").split("\n").slice(1,3).join(" ")));
  await pg2.goto(url);await ready(pg2);await owner(pg2);
  await pg2.evaluate(()=>{history.push({n:1,f:new Date().toISOString(),t:25,pagado:25,metodo:"Efectivo",vendedor:"Dueño",items:[{c:inv[0].c,q:1,p:25}]});
    clientes.push({id:"c1",nombre:"Cliente real",cel:"",compras:1});pedidos.push({id:"p1",n:1,f:new Date().toISOString(),cli:"Cliente real",items:["1 x algo"],total:50,inicial:0,saldo:50,entrega:hoyISO(2),estado:"pendiente"});persist()});
  ok(await pg2.evaluate(()=>!conEjemplos()),"Con una venta real nunca se muestran ventas de ejemplo");
  await pg2.click("#btn-config");
  ok(await pg2.isVisible("#cf-ejemplos"),"Si quedan clientes de ejemplo, ⚙ ofrece quitarlos");
  await pg2.click("#cf-ejemplos");
  const r=await pg2.evaluate(()=>({v:history.length,t:history[0].t,c:clientes.map(c=>c.id),p:pedidos.map(p=>p.id)}));
  ok(r.v===1&&r.t===25&&r.c.join()==="c1"&&r.p.join()==="p1","Quitar ejemplos conserva la venta, el cliente y el pedido reales",r);

  // E. El vendedor no ve el botón de quitar
  const pg3=await (await b.newContext()).newPage();pg3.on("pageerror",e=>errs.push(e.message+" @"+(e.stack||"").split("\n").slice(1,3).join(" ")));
  await pg3.goto(url);await ready(pg3);
  await pg3.evaluate(()=>{negocio.acceso.pin=mkHash("1234");negocio.vendedores=[{id:"v1",nombre:"Ana",pin:mkHash("5678")}];save("negocio",negocio);enter("vendedor","v1",true);renderResumen()});
  ok(!(await pg3.isVisible("#res-quitar")),"El vendedor no ve el botón para quitar ejemplos");

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?fails+" pruebas fallaron":"Todas las pruebas pasaron");process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
