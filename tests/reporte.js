// Pruebas del reporte diario: contenido, consejos, WhatsApp, apertura automática y aviso del service worker.
// Uso: node tests/reporte.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof textoReporte==="function"&&typeof inv!=="undefined"&&inv.length>0);
// Dueño con PIN 1234 ya creado, sin pasar por la bienvenida
const owner=pg=>pg.evaluate(()=>{negocio.acceso.pin=mkHash("1234");negocio.nombre="Ferretería Prueba";negocio.celReporte="987654321";save("negocio",negocio);enter("dueno",null,true)});
(async()=>{
  await new Promise(r=>srv.listen(0,r));const base="http://localhost:"+srv.address().port+"/";
  // El Chromium completo (no el "headless shell") permite probar notificaciones
  const b=await chromium.launch({channel:"chromium"});const errs=[];
  // Zona horaria con hora local de día para que "después de las 7 AM" se cumpla siempre igual
  const ctx=await b.newContext({timezoneId:"Asia/Tokyo",permissions:["notifications"]});
  const pg=await ctx.newPage();pg.on("pageerror",e=>errs.push(e.message));
  await pg.goto(base+"index.html");await ready(pg);await owner(pg);

  // 1. Con ventas de ejemplo el reporte trae todas sus partes
  const ej=await pg.evaluate(()=>textoReporte(hoyISO(-1)));
  ok(/Ferretería Prueba · Reporte del/.test(ej)&&/ventas de ejemplo/.test(ej),"Título con el negocio y aviso de ventas de ejemplo",ej.slice(0,120));
  ok(/💰 Vendiste S\/ [\d.]+ en \d+ ventas/.test(ej)&&/📊 .*que el día anterior/.test(ej),"Ventas del día y comparación con el día anterior",ej);
  ok(/🏆 \*Lo más vendido\*\n1\. /.test(ej)&&/⚠️ \*Stock bajo\*/.test(ej),"Lo más vendido y stock bajo",ej);
  ok(/💡 \*Consejos\*\n1\. /.test(ej),"Incluye consejos",ej);

  // 2. Datos reales armados: consejos según los datos
  const real=await pg.evaluate(()=>{
    const ayer=hoyISO(-1),f=(d,h)=>new Date(d+"T"+String(h).padStart(2,"0")+":00:00").toISOString();
    const sem=diaISO(ayer,-7);
    history=[];cobros=[];
    for(let i=0;i<6;i++){history.push({n:i+1,f:f(sem,10+i),t:100,pagado:100,metodo:"Efectivo",vendedor:"Carlos",items:[{c:"BIS-010",q:10,p:4.5},{c:"TOR-350",q:1,p:4}]})}
    history.push({n:10,f:f(ayer,10),t:45,pagado:45,metodo:"Yape",vendedor:"Miguel",secs:240,items:[{c:"BIS-010",q:10,p:4.5}]});
    history.push({n:11,f:f(ayer,11),t:54,pagado:54,metodo:"Efectivo",vendedor:"Carlos",secs:240,items:[{c:"BIS-010",q:12,p:4.5}]});
    cobros=history.map(v=>({f:v.f,monto:v.t,metodo:v.metodo}));
    overrides["BIS-010"]=Object.assign({},overrides["BIS-010"],{s:4});buildInv();
    cajas[ayer]={apertura:50,salidas:[],cierre:{contado:90,esperado:104,dif:-14,por:"Carlos"}};
    clientes.push({id:"c9",nombre:"Carpintería Sol",cel:"",compras:6,gastado:900,ultima:new Date(Date.now()-45*864e5).toISOString()});
    const t=textoReporte(ayer);return{t,c:consejos(datosReporte(ayer))}});
  ok(/S\/ 99\.00 en 2 ventas/.test(real.t)&&!/ejemplo/.test(real.t),"Reporte real: S/ 99.00 en 2 ventas",real.t);
  ok(/Por vendedor: Carlos S\/ 54\.00 · Miguel S\/ 45\.00/.test(real.t),"Ventas por vendedor",real.t);
  ok(/Caja: faltaron S\/ 14\.00/.test(real.t),"Caja que no cuadró",real.t);
  ok(real.c.length===3&&/^Repón Bisagra recta 3 pulg \(quedan 4\)/.test(real.c[0])&&/caja no cuadró/.test(real.c[1]),"Primero los consejos urgentes: reponer lo que más se vende y la caja",real.c);
  ok(/menos que el/.test(real.c[2]),"Avisa la caída frente al mismo día de la semana pasada",real.c);
  const todos=await pg.evaluate(()=>JSON.stringify(datosReporte(hoyISO(-1)).pares));
  ok(/BIS-010\|TOR-350/.test(todos),"Detecta productos que se compran juntos",todos);

  // 3. Botón de WhatsApp al número del dueño
  await pg.click(".tab[data-v=resumen]");
  await pg.click("#btn-reporte");
  const wa=await pg.evaluate(()=>{const a=$("#rep-wa");return{href:a.href,txt:$("#rep-txt").textContent}});
  ok(wa.href.startsWith("https://wa.me/51987654321?text=")&&decodeURIComponent(wa.href.split("text=")[1])===wa.txt,"“Enviar a mi WhatsApp” abre el chat del dueño con el reporte",wa.href.slice(0,60));
  ok(/Hoy \(hasta ahora\)/.test(await pg.textContent(".sheet")),"Se puede elegir ayer u hoy");
  ok(!/null/.test(await pg.evaluate(()=>{negocio.celReporte="";negocio.celular="";reporteSheet(hoyISO(0));const t=document.querySelector(".sheet").textContent;negocio.celReporte="987654321";reporteSheet(hoyISO(0));return t})),"La hoja no muestra textos vacíos (null)");

  // 4. El vendedor no tiene el reporte
  await pg.evaluate(()=>{closeSheet();negocio.vendedores=[{id:"v1",nombre:"Miguel",pin:null}];enter("vendedor","v1")});
  ok(!(await pg.isVisible("#btn-reporte")),"El vendedor no ve el reporte");

  // 5. Activar el aviso, y al entrar el dueño después de las 7 AM el reporte se abre solo una vez
  await pg.evaluate(async()=>{enter("dueno",null,true);await activarAviso();negocio.reporteVisto="";respaldoVisto=true;save("negocio",negocio);closeSheet()});
  ok(await pg.evaluate(()=>negocio.reporte.on&&/Activado/.test(estadoAviso())),"Aviso activado con permiso de notificaciones",await pg.evaluate(()=>estadoAviso()));
  await pg.evaluate(()=>{showGate()});await pg.click(".gate-who.owner");await pg.fill("#gate-pin","1234");await pg.click(".gate .btn.primary");
  await pg.waitForTimeout(700);
  ok(/Tu reporte de ayer está listo/.test(await pg.evaluate(()=>document.querySelector(".sheet")?.textContent||"")),"Al entrar el dueño se abre el reporte de ayer");
  await pg.evaluate(()=>{closeSheet();showGate()});await pg.click(".gate-who.owner");await pg.fill("#gate-pin","1234");await pg.click(".gate .btn.primary");
  await pg.waitForTimeout(700);
  ok(!/reporte de ayer/.test(await pg.evaluate(()=>document.querySelector(".sheet")?.textContent||"")),"No se vuelve a abrir el mismo día");

  // 6. Llegar desde la notificación (?reporte=1) abre el reporte tras el PIN
  const pg2=await ctx.newPage();pg2.on("pageerror",e=>errs.push(e.message));
  await pg2.goto(base+"index.html?reporte=1");await ready(pg2);
  await pg2.click(".gate-who.owner");await pg2.fill("#gate-pin","1234");await pg2.click(".gate .btn.primary");await pg2.waitForTimeout(700);
  ok(/Tu reporte de ayer está listo/.test(await pg2.evaluate(()=>document.querySelector(".sheet")?.textContent||""))&&!/reporte=1/.test(pg2.url()),"Desde la notificación se abre el reporte después del PIN");

  // 7. Service worker: muestra la notificación una vez por día, solo si el aviso está activo y no se vio el reporte
  await pg2.evaluate(()=>navigator.serviceWorker.ready);
  const sw=ctx.serviceWorkers().find(w=>w.url().endsWith("/sw.js"));
  const r=await sw.evaluate(async()=>{const c=await caches.open(ESTADO);await c.put("aviso",new Response("x"));await c.put("reporte-on",new Response("1"));
    for(const n of await self.registration.getNotifications())n.close();
    await avisoReporte();const a=(await self.registration.getNotifications()).length;
    for(const n of await self.registration.getNotifications())n.close();
    await avisoReporte();const b=(await self.registration.getNotifications()).length;
    await c.put("aviso",new Response("x"));await c.put("reporte-on",new Response("0"));await avisoReporte();const d=(await self.registration.getNotifications()).length;
    return{a,b,d}});
  ok(r.a===1&&r.b===0&&r.d===0,"El service worker avisa una sola vez al día y nada si el aviso está apagado",r);

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?"\n"+fails+" prueba(s) fallaron":"\nTodas las pruebas pasaron");process.exit(fails?1:0);
})();
