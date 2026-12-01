// Pruebas de la app por negocio: cada negocio con sus colores, su inventario y sus datos aparte.
// Uso: python3 herramientas/generar.py && node tests/negocios.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const SLUG="ferreteria-el-perno";
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof parseOrder==="function"&&typeof inv!=="undefined"&&inv.length>0);
(async()=>{
  await new Promise(r=>srv.listen(0,r));const base="http://localhost:"+srv.address().port+"/";
  const b=await chromium.launch();const ctx=await b.newContext();
  const errs=[];
  const open=async u=>{const pg=await ctx.newPage();pg.on("pageerror",e=>errs.push(u+": "+e.message));await pg.goto(base+u);await ready(pg);return pg};

  // 1. La app del negocio usa su nombre, color e inventario
  let neg=await open("n/"+SLUG+"/");
  const info=await neg.evaluate(()=>({title:document.title,name:$("#biz-name").textContent,
    head:getComputedStyle(document.querySelector("header.top")).backgroundColor,n:inv.length,first:inv[0].c,
    db:APP_CFG.db,logo:negocio.logo,ruc:negocio.ruc}));
  ok(/El Perno/.test(info.title),"Título con el nombre del negocio",info.title);
  ok(info.name==="Ferretería El Perno","Cabecera con el nombre del negocio",info.name);
  ok(info.head==="rgb(31, 95, 168)","Cabecera con el color del negocio",info.head);
  ok(info.n===18&&info.first==="BIS-001","Inventario del negocio (18 productos de su Excel)",info);
  ok(info.db==="pedido-por-voz--"+SLUG&&info.ruc==="20601234567"&&info.logo==="logo-proforma.png","Base de datos propia y datos de proforma",info);
  const demo=await neg.evaluate(()=>parseOrder(EJEMPLO).map(l=>l.code));
  ok(demo.length===3&&demo.every(Boolean),"El pedido de ejemplo usa productos del negocio",demo);
  const lib=await neg.evaluate(async()=>{await loadLib("xlsx");return typeof XLSX});
  ok(lib==="object","Las librerías compartidas cargan desde el negocio",lib);

  // 2. Datos separados: lo que se guarda en un negocio no aparece en otro
  await neg.evaluate(async()=>{clientes.push({id:"t1",nombre:"Cliente de El Perno",cel:"",doc:""});save("clientes",clientes);await flushStore()});
  const raiz=await open("");
  const r=await raiz.evaluate(()=>({name:$("#biz-name").textContent,cli:clientes.some(c=>c.nombre==="Cliente de El Perno"),n:inv.length,db:APP_CFG.db}));
  ok(!r.cli,"El cliente de El Perno no aparece en la app de la raíz",r);
  ok(r.db==="pedido-por-voz"&&r.n>18,"La raíz sigue con su base y su inventario de siempre",r);
  await raiz.evaluate(async()=>{clientes.push({id:"t2",nombre:"Cliente de la raíz",cel:"",doc:""});save("clientes",clientes);await flushStore()});
  await neg.reload();await ready(neg);
  const n2=await neg.evaluate(()=>({mine:clientes.some(c=>c.nombre==="Cliente de El Perno"),other:clientes.some(c=>c.nombre==="Cliente de la raíz")}));
  ok(n2.mine&&!n2.other,"El negocio conserva sus datos y no ve los de la raíz",n2);

  // 3. Cada service worker solo borra su propia copia
  await neg.evaluate(()=>navigator.serviceWorker.ready);await raiz.evaluate(()=>navigator.serviceWorker.ready);
  await raiz.reload();await ready(raiz);await raiz.evaluate(()=>navigator.serviceWorker.ready);
  const ks=await raiz.evaluate(()=>caches.keys());
  ok(ks.some(k=>k.startsWith("ppv-"+SLUG+"-"))&&ks.some(k=>k.startsWith("pedido-por-voz-")),"Las copias sin internet de ambos conviven",ks);
  const scope=await neg.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.scope));
  ok(scope.endsWith("/n/"+SLUG+"/"),"El negocio tiene su propio service worker",scope);

  // 4. La proforma en PDF sale sin errores con el color del negocio
  const pdf=await neg.evaluate(()=>{order=parseOrder(EJEMPLO);renderOrder();return typeof BRAND_RGB!=="undefined"&&BRAND_RGB.join(",")});
  ok(pdf==="31,95,168","Color del negocio en PDF e imágenes",pdf);

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?fails+" prueba(s) fallaron":"Todas las pruebas pasaron");process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
