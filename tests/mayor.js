// Pruebas del precio por mayor: por cantidad, por cliente mayorista, "Venta por mayor", precio especial y reporte.
// Uso: node tests/mayor.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof mayorAplica==="function"&&typeof inv!=="undefined"&&inv.length>0);
const B="dos bisagras rectas de 3 pulgadas";
(async()=>{
  await new Promise(r=>srv.listen(0,r));const url="http://localhost:"+srv.address().port+"/index.html";
  const b=await chromium.launch();const errs=[];
  const pg=await (await b.newContext({viewport:{width:390,height:844}})).newPage();pg.on("pageerror",e=>errs.push(e.message));
  await pg.goto(url);await ready(pg);
  await pg.evaluate(()=>{negocio.acceso.pin=mkHash("1234");negocio.vendedores=[{id:"v1",nombre:"Miguel",pin:null}];save("negocio",negocio);enter("dueno",null,true);closeSheet()});

  // 1. Configurar en la ficha del producto
  await pg.evaluate(()=>editProduct(byCode("BIS-010")));
  ok(await pg.isVisible("#pf-pm")&&await pg.isVisible("#pf-md"),"La ficha tiene “Precio por mayor” y “desde cuántas unidades”");
  await pg.fill("#pf-pm","5");await pg.fill("#pf-md","12");await pg.click(".sheet .btn.primary");
  ok(await pg.evaluate(()=>byCode("BIS-010").pm==null&&!!document.querySelector(".sheet")),"No acepta un precio por mayor más alto que el normal");
  await pg.fill("#pf-pm","3.80");await pg.click(".sheet .btn.primary");
  ok(await pg.evaluate(()=>{const p=byCode("BIS-010");return p.pm===3.8&&p.md===12}),"Guarda precio por mayor 3.80 desde 12");
  await pg.evaluate(()=>showProduct(byCode("BIS-010")));
  ok(/Precio por mayorS\/ 3\.80 desde 12/.test(await pg.textContent(".sheet")),"La ficha muestra el precio por mayor");
  await pg.evaluate(()=>closeSheet());

  // 2. Por cantidad
  const q=await pg.evaluate(()=>{show("pedido");newOrder();addFromText("diez bisagras rectas de 3 pulgadas");const a={u:unitPrice(order[0]),hint:$("#lines").textContent};
    newOrder();addFromText("doce bisagras rectas de 3 pulgadas");const l=order[0];return{a,u:unitPrice(l),tag:priceTag(l),t:orderTotal(),pill:$("#lines .pill.esp")?.textContent}});
  ok(q.a.u===4.5&&/Desde 12 el precio baja a S\/ 3\.80/.test(q.a.hint),"Con 10 cobra normal y avisa que desde 12 baja",q.a.u);
  ok(q.u===3.8&&q.tag==="por mayor"&&Math.abs(q.t-45.6)<1e-9&&q.pill==="por mayor","Con 12 aplica solo el precio por mayor y lo marca",q);
  ok(await pg.evaluate(()=>{order[0].q=11;renderOrder();return unitPrice(order[0])===4.5}),"Si baja de 12 vuelve al precio normal");

  // 3. Cliente mayorista
  await pg.evaluate(()=>{clientes.push({id:"cm",nombre:"Carpintería Sol",cel:"",doc:"",compras:0});newOrder();clienteForm(clientes.find(c=>c.id==="cm"))});
  ok(await pg.isEnabled("#cl-m"),"El dueño puede marcar al cliente como mayorista");
  await pg.check("#cl-m");await pg.click(".sheet .btn.primary");
  const cm=await pg.evaluate(B=>{cliente={id:"cm",nombre:"Carpintería Sol",cel:"",doc:"",promo:false};addFromText(B);return{m:clientes.find(c=>c.id==="cm").mayorista,u:unitPrice(order[0]),ban:$("#cli-banner").textContent}},B);
  ok(cm.m===true&&cm.u===3.8&&/mayorista/.test(cm.ban),"Con cliente mayorista paga por mayor aunque lleve 2",cm);
  ok(await pg.evaluate(()=>{const p=inv.find(x=>!x.pm&&x.u==="unid");newOrder();cliente={id:"cm",nombre:"Carpintería Sol",cel:"",doc:"",promo:false};addProductToOrder(p);return unitPrice(order[0])===p.p}),"Un producto sin precio por mayor no cambia");

  // 4. Vendedor: no puede activar “Venta por mayor” ni marcar mayoristas
  await pg.evaluate(()=>{newOrder();enter("vendedor","v1");closeSheet()});
  const vv=await pg.evaluate(B=>{addFromText("al por mayor "+B);return{m:mayor,u:unitPrice(order[0])}},B);
  ok(!vv.m&&vv.u===4.5,"Si el vendedor dicta “al por mayor” no se aplica",vv);
  await pg.click("#mayor-on");
  ok(await pg.isVisible("#pin-in")&&!(await pg.isChecked("#mayor-on")),"La casilla “Venta por mayor” pide el PIN del dueño");
  await pg.evaluate(()=>closeSheet());
  await pg.click(".lines .price-btn");
  ok(await pg.isVisible("#pin-in"),"Cambiar el precio de una línea pide el PIN del dueño");
  await pg.evaluate(()=>{closeSheet();clienteForm(clientes.find(c=>c.id==="cm"))});
  ok(await pg.isDisabled("#cl-m"),"El vendedor no puede cambiar si un cliente es mayorista");
  await pg.evaluate(()=>closeSheet());

  // 5. Dueño: dictar “precio por mayor” y precio especial
  await pg.evaluate(()=>{newOrder();enter("dueno",null,true);closeSheet()});
  const dm=await pg.evaluate(B=>{addFromText("precio por mayor, "+B);return{m:mayor,ck:$("#mayor-on").checked,u:unitPrice(order[0])}},B);
  ok(dm.m&&dm.ck&&dm.u===3.8,"El dueño dicta “precio por mayor” y se aplica a todo el pedido",dm);
  await pg.evaluate(B=>{newOrder();addFromText("un tornillo 4 x 50 caja")},B);
  await pg.click(".lines .price-btn");await pg.fill("#pp-in","25");await pg.click(".sheet .btn.primary");
  ok(await pg.evaluate(()=>unitPrice(order[0])===25&&priceTag(order[0])==="precio especial"),"El dueño pone un precio especial solo para este pedido");
  ok(!/null/.test(await pg.evaluate(()=>{priceSheet(order[0]);const t=document.querySelector(".sheet").textContent;closeSheet();return t})),"Hoja de precio sin textos vacíos");

  // 6. Venta y reporte
  const rep=await pg.evaluate(B=>{history=[];cobros=[];
    const vender=()=>{show("proforma");$("#btn-sell").click();const s=document.querySelector(".sheet");if(s){const b=[...s.querySelectorAll("button")].find(x=>/Registrar|Efectivo|Confirmar/.test(x.textContent));b&&b.click()}};
    newOrder();addFromText("doce bisagras rectas de 3 pulgadas");vender();
    show("pedido");addFromText("un tornillo 4 x 50 caja");order[0].pp=25;vender();
    const it=history[0].items[0];return{it,t:textoReporte(hoyISO(0))}},B);
  ok(rep.it.tipo==="por mayor"&&rep.it.lista===4.5&&rep.it.p===3.8,"La venta guarda que fue por mayor y el precio de lista",rep.it);
  ok(/📦 Por mayor: S\/ 45\.60/.test(rep.t)&&/Descuentos por precio especial: S\/ 3\.00/.test(rep.t),"El reporte separa lo vendido por mayor y los descuentos",rep.t);

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?"\n"+fails+" prueba(s) fallaron":"\nTodas las pruebas pasaron");process.exit(fails?1:0);
})();
