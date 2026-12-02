// Pruebas de la app genérica limpia (n/app/), color de marca, foto del Yape y pasar datos a la app propia.
// Uso: python3 herramientas/generar.py && node tests/limpio.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof empezarDeCero==="function"&&typeof inv!=="undefined"&&!!document.querySelector("#biz-name").textContent);
const PNG=fs.readFileSync(path.join(ROOT,"icons/icon-192.png"));
(async()=>{
  await new Promise(r=>srv.listen(0,r));const base="http://localhost:"+srv.address().port+"/";
  const b=await chromium.launch();const ctx=await b.newContext();const errs=[];
  const open=async u=>{const pg=await ctx.newPage();pg.on("pageerror",e=>errs.push(u+": "+e.message));await pg.goto(base+u);await ready(pg);return pg};

  // 1. Celular nuevo con la app genérica: bienvenida y todo vacío
  const pg=await open("n/app/");
  ok(await pg.evaluate(()=>!!document.querySelector(".gate .steps")),"Abre en la bienvenida");
  ok(await pg.evaluate(()=>APP_CFG.limpio&&negocio.logo===""&&negocio.direccion===""),"Sin logo ni rubro de otro negocio");
  ok(await pg.evaluate(()=>document.querySelector('link[rel="manifest"]')&&true),"Tiene su propio manifiesto");
  const man=JSON.parse(fs.readFileSync(path.join(ROOT,"n/app/manifest.webmanifest"),"utf8"));
  ok(man.name==="Stockia.pe"&&man.short_name==="Stockia.pe"&&!/Decor|Huaranca/i.test(JSON.stringify(man)),"Se instala como Stockia.pe, no como Decor Huaranca",man.short_name);
  ok(man.icons.some(i=>i.purpose==="maskable")&&fs.existsSync(path.join(ROOT,"n/app/icons/maskable-512.png")),"Íconos de Stockia.pe (normal y adaptable)");
  ok(await pg.evaluate(()=>document.title==="Stockia.pe"&&/Stockia\.pe/.test(document.querySelector(".gate").textContent)),"Bienvenida y título con Stockia.pe");
  await pg.evaluate(()=>{negocio.acceso.pin=mkHash("1234");negocio.nombre="Bodega Lucía";save("negocio",negocio);enter("dueno",null,true);renderBiz()});
  ok(await pg.evaluate(()=>!!document.querySelector("header.top .app-mark")&&/Stockia\.pe/.test(document.querySelector("header.top").textContent)),"Encabezado con el logo y el nombre Stockia.pe");
  const st=await pg.evaluate(()=>({inv:inv.length,order:order.length,demo:isDemo,cli:clientes.length,ped:pedidos.length,ej:conEjemplos(),demoBanner:!$("#demo-banner").hidden}));
  ok(st.inv===0&&st.order===0&&!st.demo&&!st.demoBanner,"Sin inventario de muestra y sin proforma de ejemplo",st);
  ok(st.cli===0&&st.ped===0&&!st.ej,"Sin clientes, pedidos ni ventas de ejemplo",st);
  await pg.click('.tab[data-v="resumen"]');
  ok(!(await pg.isVisible("#res-tag .tag-ex"))&&/Ventas0/.test(await pg.evaluate(()=>[...document.querySelectorAll("#kpis .kpi")].map(k=>k.textContent).join("|"))),"Resumen en 0, sin “Ventas de ejemplo”");

  // 2. Categorías propias: “Nueva categoría…”
  await pg.click('.tab[data-v="inventario"]');
  ok(await pg.evaluate(()=>[...document.querySelectorAll("#catbar .seg")].map(b=>b.textContent).join()==="Todas"),"Inventario vacío sin categorías de melamina");
  await pg.click("#btn-newprod");
  await pg.selectOption("#pf-cat","__nueva");
  await pg.fill("#pf-cat-nueva","abarrotes");
  await pg.fill("#pf-n","Arroz Costeño 5 kg");await pg.fill("#pf-p","24.5");
  await pg.evaluate(()=>[...document.querySelectorAll(".sheet button")].find(b=>/Guardar|Crear|Agregar/.test(b.textContent)).click());
  const pr=await pg.evaluate(()=>inv.map(p=>p.n+"|"+p.cat));
  ok(pr.length===1&&pr[0]==="Arroz Costeño 5 kg|Abarrotes","Producto creado con la categoría escrita",pr);
  ok(await pg.evaluate(()=>[...document.querySelectorAll("#catbar .seg")].some(b=>b.textContent==="Abarrotes")),"La categoría nueva sale en la barra de Inventario");

  // 3. Color de la marca desde ⚙
  await pg.click("#btn-config");
  await pg.click('#cf-colores .swatch[aria-label="Color #1f5fa8"]');
  const brand=await pg.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue("--brand").trim());
  ok(brand==="#1f5fa8","El color elegido se aplica a la app",brand);
  ok(await pg.evaluate(()=>BRAND_RGB.join()==="31,95,168"&&document.querySelector('meta[name="theme-color"]').content==="#1f5fa8"),"También en el PDF y la barra del celular");

  // 4. Venta con Yape: foto y Compartir con la foto
  await pg.evaluate(()=>{closeSheet();window.__sh=null;navigator.canShare=()=>true;navigator.share=d=>{window.__sh={n:d.files.length,type:d.files[0].type,text:d.text};return Promise.resolve()};
    addFromText("dos arroz costeño 5 kg");show("proforma")});
  ok(await pg.evaluate(()=>validLines().length===1),"El pedido dictado encuentra el producto nuevo");
  await pg.selectOption("#pago","Yape");
  await pg.click("#btn-sell");
  await pg.evaluate(()=>{const b=[...document.querySelectorAll(".sheet button")].find(x=>/Registrar/.test(x.textContent));if(b)b.click()});
  await pg.waitForSelector("#yape-tomar",{timeout:3000}).catch(()=>{});
  ok(await pg.isVisible("#yape-tomar"),"Al registrar con Yape se pide la foto del Yape");
  await pg.setInputFiles("#yape-cam",{name:"yape.png",mimeType:"image/png",buffer:PNG});
  await pg.waitForSelector("#yape-prev img",{timeout:3000}).catch(()=>{});
  ok(await pg.isVisible("#yape-enviar")&&await pg.evaluate(()=>!!comprobantes["v1"]),"Muestra la foto y la guarda con la venta");
  await pg.click("#yape-enviar");
  const sh=await pg.evaluate(()=>window.__sh);
  ok(sh&&sh.n===1&&sh.type==="image/jpeg"&&/Yape recibido/.test(sh.text)&&/S\/ 49\.00/.test(sh.text)&&/Bodega Lucía/.test(sh.text),"Comparte la foto con monto, N° y negocio para elegir el grupo",sh);
  // Con Efectivo no pide foto; con la opción apagada tampoco
  await pg.evaluate(()=>{addFromText("un arroz costeño 5 kg");show("proforma")});
  await pg.selectOption("#pago","Efectivo");await pg.click("#btn-sell");
  await pg.evaluate(()=>{const b=[...document.querySelectorAll(".sheet button")].find(x=>/Registrar/.test(x.textContent));if(b)b.click()});
  ok(!(await pg.$("#yape-tomar")),"Con Efectivo no pide foto");
  await pg.evaluate(()=>{negocio.yapeFoto=false;addFromText("un arroz costeño 5 kg");show("proforma")});
  await pg.selectOption("#pago","Yape");await pg.click("#btn-sell");
  await pg.evaluate(()=>{const b=[...document.querySelectorAll(".sheet button")].find(x=>/Registrar/.test(x.textContent));if(b)b.click()});
  ok(!(await pg.$("#yape-tomar"))&&await pg.evaluate(()=>history.length===3),"Si el dueño lo apaga en ⚙, no la pide");
  await pg.evaluate(()=>flushStore());

  // 5. Pasar los datos de la app de prueba a la app propia del negocio (mismo celular)
  const pg2=await open("n/ferreteria-el-perno/");
  await pg2.waitForSelector("#bv-traer",{timeout:3000}).catch(()=>{});
  ok(await pg2.isVisible("#bv-traer"),"La app propia ofrece traer los datos de la app de prueba");
  await Promise.all([pg2.waitForNavigation(),pg2.click("#bv-traer-go")]);await ready(pg2);
  const t=await pg2.evaluate(()=>({v:history.length,p:custom.map(p=>p.n),base:inv.length-custom.length,nombre:negocio.nombre,legado:!!document.querySelector(".gate")}));
  ok(t.v===3&&t.p.includes("Arroz Costeño 5 kg"),"Trae las ventas y los productos",t);
  ok(t.base>0&&t.legado,"Conserva el inventario propio del negocio y pide crear el PIN",t);
  const pg3=await open("n/app/");
  ok(await pg3.evaluate(()=>history.length===3),"La app de prueba no se borra");

  // 6. La app de Decor Huaranca (raíz) sigue con su inventario
  const pg4=await open("");
  ok(await pg4.evaluate(()=>!APP_CFG.limpio&&inv.length>=50),"La app de la raíz no cambia su inventario");

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?fails+" pruebas fallaron":"Todas las pruebas pasaron");process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
