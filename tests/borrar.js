// Pruebas de "Empezar de cero" (borrar todo y dejar la app vacía).
// Uso: node tests/borrar.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof empezarDeCero==="function"&&typeof inv!=="undefined"&&!!document.querySelector("#biz-name").textContent);
(async()=>{
  await new Promise(r=>srv.listen(0,r));const url="http://localhost:"+srv.address().port+"/index.html";
  const b=await chromium.launch();const errs=[];
  const pg=await (await b.newContext()).newPage();pg.on("pageerror",e=>errs.push(e.message));
  await pg.goto(url);await ready(pg);
  await pg.evaluate(()=>{negocio.acceso.pin=mkHash("1234");save("negocio",negocio);enter("dueno",null,true)});

  // 1. Sin datos reales: "Empezar de cero" con un solo paso (el PIN), sin "Reiniciar demo"
  await pg.click("#btn-config");
  ok(await pg.isVisible("#cf-borrar")&&!(await pg.$("#cf-reset")),"Sin ventas reales se ve “Empezar de cero” y ya no existe “Reiniciar demo”");
  ok(!/null|undefined/.test(await pg.textContent(".sheet")),"⚙ no muestra textos vacíos (null)");
  ok(/Versión \d{4}\.\d{2}\.\d{2}/.test(await pg.textContent(".sheet")),"⚙ muestra la versión de la app");
  await pg.click("#cf-borrar");
  ok(!(await pg.$("#bt-txt"))&&await pg.isDisabled("#bt-go"),"Sin datos reales no pide escribir BORRAR, solo el PIN");
  await pg.fill("#bt-pin","1234");
  ok(await pg.isEnabled("#bt-go"),"Con el PIN se activa");
  await pg.evaluate(()=>closeSheet());

  // 2. Con una venta real: "Borrar todos los datos" y nada de "Reiniciar demo"
  await pg.evaluate(async()=>{closeSheet();history.push({n:1,f:new Date().toISOString(),t:10,pagado:10,metodo:"Efectivo",vendedor:"Dueño",items:[]});clientes.push({id:"c1",nombre:"Cliente real",cel:"",compras:1});persist();await flushStore()});
  await pg.click("#btn-config");
  ok(await pg.isVisible("#cf-borrar"),"Con datos reales se ve “Empezar de cero”");
  await pg.click("#cf-borrar");
  const t=await pg.textContent(".sheet");
  ok(/1 ventas, 1 clientes/.test(t)&&/Descargar respaldo primero/.test(t)&&/Aún no descargaste/.test(t),"Explica qué se borra y ofrece el respaldo antes",t.slice(0,200));

  // 3. Protegido: botón apagado hasta escribir BORRAR y el PIN; PIN equivocado no borra
  ok(await pg.isDisabled("#bt-go"),"El botón empieza desactivado");
  await pg.fill("#bt-pin","1234");
  ok(await pg.isDisabled("#bt-go"),"Solo con el PIN sigue desactivado");
  await pg.fill("#bt-txt","borrar");
  ok(await pg.isEnabled("#bt-go"),"Con PIN y “BORRAR” se activa");
  await pg.fill("#bt-pin","9999");await pg.click("#bt-go");
  ok(/PIN incorrecto/.test(await pg.textContent(".sheet .flag"))&&await pg.evaluate(()=>history.length===1),"PIN equivocado no borra nada");

  // 4. Con el PIN correcto se borra todo y vuelve la bienvenida
  await pg.fill("#bt-pin","1234");
  await Promise.all([pg.waitForNavigation(),pg.click("#bt-go")]);await ready(pg);
  const after=await pg.evaluate(()=>({ventas:history.length,cli:clientes.length,ped:pedidos.length,inv:inv.length,order:order.length,demo:isDemo,ej:conEjemplos(),pin:!!negocio.acceso.pin,welcome:!!document.querySelector(".gate .steps")}));
  ok(after.ventas===0&&after.cli===0&&after.ped===0&&!after.pin&&after.welcome,"Se borra todo y la app vuelve a la bienvenida",after);
  ok(after.inv===0&&after.order===0&&!after.demo&&!after.ej,"Queda vacía: sin productos de muestra, sin proforma ni ventas de ejemplo",after);
  // Sigue vacía después de cerrar y abrir
  await pg.reload();await ready(pg);
  ok(await pg.evaluate(()=>inv.length===0&&order.length===0&&clientes.length===0&&!conEjemplos()),"Al volver a abrir sigue vacía");
  ok(await pg.evaluate(()=>/Si el producto no existe/.test($("#mic-hint").textContent)),"La pista del micrófono ya no habla de bisagras");

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?"\n"+fails+" prueba(s) fallaron":"\nTodas las pruebas pasaron");process.exit(fails?1:0);
})();
