// Pruebas del acceso por roles: bienvenida, PIN cifrado, vendedores, permisos, recuperación, bloqueo y respaldo.
// Uso: node tests/acceso.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof showGate==="function"&&typeof inv!=="undefined"&&inv.length>0);
const visible=(pg,sel)=>pg.evaluate(s=>{const e=document.querySelector(s);return !!e&&e.offsetParent!==null},sel);
(async()=>{
  await new Promise(r=>srv.listen(0,r));const url="http://localhost:"+srv.address().port+"/index.html";
  const b=await chromium.launch();const errs=[];
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  let pg=await ctx.newPage();pg.on("pageerror",e=>errs.push(e.message));
  await pg.goto(url);await ready(pg);

  // 1. Primer uso: bienvenida de 3 pasos, nadie entra como dueño sin PIN
  ok(await visible(pg,".gate .steps")&&await pg.evaluate(()=>role)!=="dueno","Primer uso muestra la bienvenida y no entra como dueño");
  ok(!(await visible(pg,"#btn-config"))||await pg.evaluate(()=>document.body.classList.contains("gated")),"La app queda tapada por la pantalla de entrada");
  await pg.fill("#bv-d","Carlos");await pg.click(".gate .btn.primary");
  await pg.fill("#pin-a","1234");await pg.fill("#pin-b","9999");await pg.click(".gate .btn.primary");
  ok(/no coinciden/.test(await pg.textContent(".gate .flag")),"Avisa si los dos PIN no coinciden");
  await pg.fill("#pin-b","1234");await pg.click(".gate .btn.primary");
  const code=await pg.textContent("#rec-code");
  ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code),"Muestra un código de recuperación",code);
  await pg.click(".gate .btn.primary");
  ok(await pg.evaluate(()=>role==="dueno"&&!document.querySelector(".gate")&&/Carlos/.test($("#btn-who").textContent)),"Termina la bienvenida dentro como dueño");

  // 2. El PIN no se guarda a la vista
  const st=await pg.evaluate(async()=>{await flushStore();return JSON.stringify(negocio)});
  ok(!/1234/.test(st)&&!/"pin":"/.test(st)&&!st.includes(code.replace("-","")),"El PIN y el código se guardan cifrados",st.slice(0,200));

  // 3. Agregar vendedores (máximo 3) desde ⚙
  await pg.evaluate(()=>{negocio.vendedores.push({id:"v1",nombre:"Miguel",pin:mkHash("5678")},{id:"v2",nombre:"Rosa",pin:null});save("negocio",negocio)});
  await pg.click("#btn-config");
  ok(await pg.evaluate(()=>document.querySelectorAll(".sheet .vend-row").length===2&&/\+ Agregar vendedor/.test(document.querySelector(".sheet").textContent)),"⚙ lista los vendedores y permite agregar");
  await pg.evaluate(()=>{negocio.vendedores.push({id:"v3",nombre:"Luis",pin:null});save("negocio",negocio);configSheet()});
  ok(await pg.evaluate(()=>!/\+ Agregar vendedor/.test(document.querySelector(".sheet").textContent)),"Con 3 vendedores ya no deja agregar más");
  await pg.evaluate(()=>closeSheet());

  // 4. Cambiar de persona: el vendedor con PIN
  await pg.click("#btn-who");
  ok(await pg.evaluate(()=>document.querySelectorAll(".gate-who").length===4),"La entrada muestra dueño y 3 vendedores");
  await pg.click(".gate-who:has-text('Miguel')");await pg.fill("#gate-pin","0000");await pg.click(".gate .btn.primary");
  ok(/incorrecto/.test(await pg.textContent(".gate .flag")),"PIN de vendedor incorrecto no entra");
  ok(!/null/.test(await pg.textContent(".gate")),"La pantalla del PIN no muestra textos vacíos (null)");
  await pg.fill("#gate-pin","5678");await pg.click(".gate .btn.primary");
  ok(await pg.evaluate(()=>role==="vendedor"&&quien()==="Miguel"&&!document.querySelector(".gate")),"Miguel entra con su PIN");

  // 5. Permisos del vendedor
  await pg.click(".tab[data-v=resumen]");
  ok(await visible(pg,"#mine")&&!(await visible(pg,"#kpis"))&&!(await visible(pg,"#caja"))&&!(await visible(pg,"#btn-ventas-xlsx")),"El vendedor ve solo su resumen, sin caja ni totales del negocio");
  await pg.click(".tab[data-v=inventario]");
  ok(!(await visible(pg,"#btn-inv-xlsx"))&&/solo lectura/.test(await pg.textContent("#inv-count")),"Inventario en solo lectura y sin exportar");
  const costo=await pg.evaluate(()=>{const p=inv[0];p.ficha.costo="3.10";renderInv();document.querySelector("#inv button, #inv [role=button], #inv .prod")?.click();const t=document.querySelector(".sheet")?.textContent||"";closeSheet();return t});
  ok(!/Precio de compra/.test(costo),"El vendedor no ve el precio de compra",costo.slice(0,120));
  const venta=await pg.evaluate(()=>{newOrder();order=parseOrder("cinco bisagras rectas de tres pulgadas");isDemo=false;renderOrder();show("proforma");const n=history.length;$("#btn-sell").click();
    const s=document.querySelector(".sheet");if(s){const b=[...s.querySelectorAll("button")].find(x=>/Registrar|Efectivo|Confirmar/.test(x.textContent));b&&b.click()}
    show("resumen");const v=history[history.length-1];return{nuevas:history.length-n,vendedor:v&&v.vendedor,vid:v&&v.vid,mine:$("#mine").textContent}});
  ok(venta.nuevas===1&&venta.vendedor==="Miguel"&&venta.vid==="v1"&&/S\/ 22\.50/.test(venta.mine),"La venta queda a nombre de Miguel y aparece en su resumen",venta);
  await pg.click("#btn-config");
  ok(await visible(pg,"#pin-in"),"⚙ pide el PIN del dueño al vendedor");
  await pg.fill("#pin-in","1111");await pg.click(".sheet .btn.primary");
  ok(/incorrecto/.test(await pg.textContent(".sheet .flag")),"PIN de dueño incorrecto no abre ⚙");
  await pg.evaluate(()=>closeSheet());

  // 6. Varios intentos fallidos esperan 30 s
  await pg.click("#btn-who");await pg.click(".gate-who.owner");
  for(let i=0;i<5;i++){await pg.fill("#gate-pin","0000");await pg.click(".gate .btn.primary")}
  ok(/Espera 30 segundos/.test(await pg.textContent(".gate .flag")),"5 intentos fallidos bloquean 30 segundos");
  await pg.fill("#gate-pin","1234");await pg.click(".gate .btn.primary");
  ok(await pg.evaluate(()=>role!=="dueno"),"Durante la espera ni el PIN correcto entra");
  await pg.evaluate(()=>{pinWait=0});

  // 7. Olvidé mi PIN: con el código se crea uno nuevo
  await pg.click(".gate button:has-text('Olvidé mi PIN')");
  await pg.fill("#gate-rec","zzzz-zzzz");await pg.click(".gate .btn.primary");
  ok(/no es correcto/.test(await pg.textContent(".gate .flag")),"Código de recuperación equivocado no sirve");
  await pg.fill("#gate-rec",code.toLowerCase().replace("-"," "));await pg.click(".gate .btn.primary");
  await pg.fill("#pin-a","2468");await pg.fill("#pin-b","2468");await pg.click(".gate .btn.primary");
  const code2=await pg.textContent("#rec-code");await pg.click(".gate .btn.primary");
  ok(code2!==code&&await pg.evaluate(c=>role==="dueno"&&checkHash(negocio.acceso.pin,"2468")&&!checkHash(negocio.acceso.rec,normCode(c)),code),"Con el código se crea un PIN nuevo y otro código");

  // 8. Cierre automático del dueño
  await pg.evaluate(()=>{lastAct=Date.now()-6*60000;idleCheck()});
  ok(await pg.evaluate(()=>!!document.querySelector(".gate")&&role!=="dueno"),"Tras 5 minutos sin uso se cierra la sesión del dueño");

  // 9. Respaldo sin PIN y recordatorio
  const bk=await pg.evaluate(()=>JSON.stringify(datosRespaldo()));
  ok(!/"acceso"/.test(bk)&&!/"pin"/.test(bk)&&/Miguel/.test(bk),"El respaldo no lleva PIN ni código");
  await pg.evaluate(()=>{negocio.ultimoRespaldo=new Date(Date.now()-10*864e5).toISOString();respaldoVisto=false});
  await pg.click(".gate-who.owner");await pg.fill("#gate-pin","2468");await pg.click(".gate .btn.primary");
  await pg.waitForTimeout(600);
  ok(/hace 10 días/.test(await pg.evaluate(()=>document.querySelector(".sheet")?.textContent||"")),"Al entrar, el dueño ve el recordatorio de respaldo");
  await pg.close();

  // 10. Datos de la versión anterior: PIN a la vista y ayudante
  const ctx2=await b.newContext();pg=await ctx2.newPage();pg.on("pageerror",e=>errs.push(e.message));
  await pg.goto(url);await ready(pg);
  await pg.evaluate(async()=>{await idbTx("readwrite",st=>{st.put({nombre:"Tienda Vieja",dueno:"Ana",ayudante:"Pepe",pin:"4321"},"negocio");st.put([{n:1,f:new Date().toISOString(),t:10,pagado:10,items:[],vendedor:"Pepe"}],"ventas")})});
  await pg.reload();await ready(pg);
  const mig=await pg.evaluate(()=>({pin:negocio.pin,hash:checkHash(negocio.acceso.pin,"4321"),v:negocio.vendedores.map(v=>v.nombre),gate:document.querySelectorAll(".gate-who").length,ventas:history.length}));
  ok(mig.pin===undefined&&mig.hash&&mig.v.join()==="Pepe"&&mig.gate===2&&mig.ventas===1,"Versión anterior: el PIN se cifra, el ayudante pasa a vendedor y no se pierden ventas",mig);

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?"\n"+fails+" prueba(s) fallaron":"\nTodas las pruebas pasaron");process.exit(fails?1:0);
})();
