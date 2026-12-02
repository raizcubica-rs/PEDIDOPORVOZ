// Pruebas de la prueba gratis de 24 horas (n/prueba/) y del paso de sus datos a la app activada (n/app/).
// Uso: python3 herramientas/generar.py && node tests/prueba.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof empezarDeCero==="function"&&typeof inv!=="undefined"&&!!document.querySelector("#biz-name").textContent);
(async()=>{
  await new Promise(r=>srv.listen(0,r));const base="http://localhost:"+srv.address().port+"/";
  const b=await chromium.launch();const ctx=await b.newContext();const errs=[];
  const open=async u=>{const pg=await ctx.newPage();pg.on("pageerror",e=>errs.push(u+": "+e.message));await pg.goto(base+u);await ready(pg);return pg};

  // 1. Primera vez: bienvenida de la prueba, sin PIN, con inventario y ejemplos
  let pg=await open("n/prueba/");
  ok(await pg.evaluate(()=>!!document.querySelector("#pb-go")&&/Prueba gratis 24 horas/.test(document.querySelector(".gate").textContent)),"Abre en la bienvenida de la prueba");
  const man=JSON.parse(fs.readFileSync(path.join(ROOT,"n/prueba/manifest.webmanifest"),"utf8"));
  ok(man.short_name==="Stockia 24h"&&!/Decor|Huaranca/i.test(JSON.stringify(man)),"Se instala como Stockia 24h",man.short_name);
  ok(await pg.evaluate(()=>inv.length===60&&inv.filter(p=>p.pm>0).length===60&&byCode("PER-001").u==="ciento"),"60 productos de ferretería con precio por mayor y unidad");
  await pg.fill("#pb-n","Ferretería San Martín");await pg.click("#pb-go");
  ok(await pg.evaluate(()=>!document.querySelector(".gate")&&isOwner()&&negocio.nombre==="Ferretería San Martín"),"Entra como dueño sin crear PIN");
  ok(await pg.evaluate(()=>/te quedan 2[34] h/.test($("#prueba-txt").textContent)),"Muestra cuántas horas quedan",await pg.evaluate(()=>$("#prueba-txt").textContent));
  ok(await pg.evaluate(()=>/wa\.me\/51925463731\?text=.*San%20Mart/.test($("#prueba-activar").href)),"Botón Activar abre WhatsApp 925 463 731 con el nombre del negocio");
  const demo=await pg.evaluate(()=>({demo:isDemo,lineas:validLines().length,todas:order.length,rev:order.filter(l=>l.status!=="ok").length,ej:conEjemplos(),ped:pedidos.length,cli:clientes.length}));
  ok(demo.demo&&demo.lineas===demo.todas&&demo.lineas>=7&&demo.rev===0,"Proforma de ejemplo dictada y todos los productos encontrados",demo);
  ok(demo.ej&&demo.ped===1&&demo.cli===5,"Ventas, clientes y pedido de ejemplo",demo);

  // 2. El dueño usa la app: una venta real y un cambio de precio
  await pg.evaluate(()=>{newOrder();addFromText("veinte codos PVC de agua de media y una wincha de 5 metros");});
  ok(await pg.evaluate(()=>validLines().length===2),"Dicta un pedido y encuentra los productos");
  await pg.evaluate(()=>{const s=byCode("HER-002");overrides["HER-002"]=Object.assign({},overrides["HER-002"],{p:19});persist();buildInv()});
  await pg.evaluate(()=>{show("proforma")});await pg.click("#btn-sell");
  await pg.evaluate(()=>{const b=[...document.querySelectorAll(".sheet button")].find(x=>/Registrar/.test(x.textContent));if(b)b.click()});
  await pg.waitForFunction(()=>history.length===1,null,{timeout:4000}).catch(()=>{});
  ok(await pg.evaluate(()=>history.length===1),"Registra una venta real");
  await pg.evaluate(()=>flushStore());

  // 3. Al recargar sigue la prueba (sin bienvenida) y el contador no se reinicia
  const t0=await pg.evaluate(()=>negocio.pruebaInicio);
  await pg.reload();await ready(pg);
  ok(await pg.evaluate(t0=>!document.querySelector(".gate")&&negocio.pruebaInicio===t0&&!!$("#prueba-bar"),t0),"Al volver a abrir entra directo y el contador sigue");

  // 4. Faltan menos de 3 horas: barra en ámbar
  await pg.evaluate(()=>{negocio.pruebaInicio=Date.now()-22*3600e3;save("negocio",negocio);localStorage.setItem(LS("prueba-inicio"),String(negocio.pruebaInicio));pruebaTick()});
  ok(await pg.evaluate(()=>$("#prueba-bar").classList.contains("ultima")&&/2 h/.test($("#prueba-txt").textContent)),"Últimas horas en ámbar",await pg.evaluate(()=>$("#prueba-txt").textContent));

  // 5. Pasaron 24 horas: pantalla de activación que no se puede cerrar
  await pg.evaluate(()=>{negocio.pruebaInicio=Date.now()-24.1*3600e3;save("negocio",negocio);localStorage.setItem(LS("prueba-inicio"),String(negocio.pruebaInicio));flushStore()});
  await pg.reload();await ready(pg);
  ok(await pg.evaluate(()=>!!$("#prueba-fin")&&/terminó/.test($("#prueba-fin").textContent)),"Al pasar 24 horas se tapa la app");
  ok(await pg.evaluate(()=>/S\/ 300/.test($("#prueba-fin").textContent)&&/S\/ 150/.test($("#prueba-fin").textContent)&&/wa\.me\/51925463731/.test($("#prueba-wa").href)),"Muestra la promo S/150 (antes S/300) y el botón de WhatsApp");
  ok(await pg.evaluate(()=>/1 venta/.test($("#prueba-fin").textContent)),"Le recuerda que sus datos siguen guardados");
  await pg.evaluate(()=>{const b=document.querySelector("#mic");b&&b.click()});
  ok(await pg.evaluate(()=>{const r=$("#mic").getBoundingClientRect();const x=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!x.closest("#prueba-fin")}),"La pantalla tapa el micrófono");
  // Borrar solo el localStorage no reinicia la prueba (la fecha también está en la base)
  await pg.evaluate(()=>localStorage.clear());await pg.reload();await ready(pg);
  ok(await pg.evaluate(()=>!!$("#prueba-fin")),"Borrar solo el localStorage no reinicia la prueba");

  // 6. Activar: la app Stockia.pe (n/app/) en el mismo celular trae los datos de la prueba
  const pa=await open("n/app/");
  await pa.waitForSelector("#bv-traer-go",{timeout:4000}).catch(()=>{});
  ok(await pa.evaluate(()=>!!$("#bv-traer")&&/Probaste Stockia\.pe 24 horas/.test($("#bv-traer").textContent)),"La app activada ofrece traer los datos de la prueba");
  await Promise.all([pa.waitForNavigation(),pa.click("#bv-traer-go")]);await ready(pa);
  const tr=await pa.evaluate(()=>({inv:inv.length,ventas:history.length,nom:negocio.nombre,wincha:(byCode("HER-002")||{}).p,cli:clientes.filter(c=>c.ejemplo).length,ped:pedidos.filter(p=>p.ejemplo).length,prueba:!!negocio.pruebaInicio,bloqueo:negocio.bloqueo,pin:!!negocio.acceso.pin}));
  ok(tr.inv===60&&tr.ventas===1&&tr.nom==="Ferretería San Martín","Trae los 60 productos, la venta y el nombre",tr);
  ok(tr.wincha===19,"Respeta el precio que cambió el dueño",tr);
  ok(tr.cli===0&&tr.ped===0&&!tr.prueba,"Sin clientes ni pedidos de ejemplo, sin contador de prueba",tr);
  ok(tr.bloqueo===5&&!tr.pin,"Pide crear PIN de dueño como cualquier app",tr);
  ok(await pa.evaluate(()=>!$("#prueba-bar")&&!$("#prueba-fin")),"La app activada no tiene contador ni bloqueo");

  // 7. La app de la raíz (Decor Huaranca) no cambia
  const pr=await open("");
  ok(await pr.evaluate(()=>!PRUEBA&&!$("#prueba-bar")&&!$("#pb-go")),"La app de la raíz no tiene prueba");

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?fails+" prueba(s) fallaron":"Todo bien");process.exit(fails?1:0);
})();
