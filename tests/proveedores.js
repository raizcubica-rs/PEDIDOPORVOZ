// Pruebas de Proveedores: lista, productos con precio de compra y margen, pedido para reponer, entradas y deuda.
// Uso: node tests/proveedores.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof renderProv==="function"&&typeof inv!=="undefined"&&inv.length>0);
const sheet=pg=>pg.evaluate(()=>document.querySelector(".sheet")?.textContent||"");
(async()=>{
  await new Promise(r=>srv.listen(0,r));const url="http://localhost:"+srv.address().port+"/index.html";
  const b=await chromium.launch();const errs=[];
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  const pg=await ctx.newPage();pg.on("pageerror",e=>errs.push(e.message));
  await pg.goto(url);await ready(pg);
  await pg.evaluate(()=>{negocio.acceso.pin=mkHash("1234");negocio.vendedores=[{id:"v1",nombre:"Miguel",pin:null}];save("negocio",negocio);enter("vendedor","v1");closeSheet()});

  // 0. El vendedor no ve proveedores
  await pg.click(".tab[data-v=inventario]");
  ok(!(await pg.isVisible("#btn-prov")),"El vendedor no ve Proveedores");
  ok(await pg.evaluate(()=>{show("proveedores");return current==="inventario"}),"Ni entrando directo: vuelve a Inventario");

  // 1. Lista de proveedores
  await pg.evaluate(()=>{enter("dueno",null,true);closeSheet();show("inventario")});
  await pg.click("#btn-prov");
  ok(await pg.evaluate(()=>current==="proveedores"&&/Aún no hay proveedores/.test($("#provs").textContent)),"El dueño entra a Proveedores (vacío con explicación)");
  await pg.click("#btn-newprov");
  await pg.fill("#pv-nombre","Distribuidora Lima Herrajes");await pg.fill("#pv-contacto","Julio Rojas");await pg.fill("#pv-cel","987 654 321");
  await pg.fill("#pv-vende","bisagras, tornillos");await pg.fill("#pv-dias","martes y viernes");await pg.click(".sheet .btn.primary");
  await pg.evaluate(()=>{proveedores.push({id:"pv2",nombre:"Ferrocentro",cel:"",pagos:[]});persist();renderProv()});
  const l1=await pg.evaluate(()=>({n:proveedores.length,t:$("#provs").textContent}));
  ok(l1.n===2&&/Distribuidora Lima Herrajes/.test(l1.t)&&/martes y viernes/.test(l1.t),"Agrega proveedores y los lista con qué vende y días",l1);
  await pg.click("#provs .item:has-text('Distribuidora')");
  const ps=await pg.evaluate(()=>({tel:document.querySelector(".sheet a[href^='tel:']")?.getAttribute("href"),wa:document.querySelector(".sheet a.wa")?.href,t:document.querySelector(".sheet").textContent}));
  ok(ps.tel==="tel:987654321"&&ps.wa.startsWith("https://wa.me/51987654321")&&/Hola Julio/.test(decodeURIComponent(ps.wa)),"Botones para llamar y escribir por WhatsApp",ps);
  ok(!/null|undefined/.test(ps.t),"La ficha del proveedor no muestra textos vacíos");
  await pg.evaluate(()=>closeSheet());

  // 2. Producto con proveedor y precio de compra → margen
  await pg.evaluate(()=>editProduct(byCode("BIS-010")));
  await pg.selectOption("#pe-add",{label:"Distribuidora Lima Herrajes"});
  await pg.fill("#pe-k-0","3.00");
  await pg.selectOption("#pe-add",{label:"Ferrocentro"});
  await pg.fill("#pe-k-0","3.00");await pg.fill("#pe-k-1","3.40");
  await pg.click(".sheet .btn.primary");
  const pr=await pg.evaluate(()=>{const p=byCode("BIS-010");return{prov:p.prov,k:costoDe(p),m:margen(p),fp:p.ficha.proveedor,fk:p.ficha.costo}});
  ok(pr.prov.length===2&&pr.k===3&&pr.m===33&&pr.fp==="Distribuidora Lima Herrajes"&&pr.fk==="3","Guarda dos proveedores con su costo; el principal da el margen (33%)",pr);
  await pg.evaluate(()=>showProduct(byCode("BIS-010")));
  ok(/Margen33% · ganas S\/ 1\.50 por unidad/.test(await sheet(pg))&&/ProveedorDistribuidora Lima Herrajes \(\+1 más\)/.test(await sheet(pg)),"La ficha muestra proveedor y margen");
  await pg.evaluate(()=>{closeSheet();enter("vendedor","v1");showProduct(byCode("BIS-010"))});
  ok(!/Margen|Proveedor/.test(await sheet(pg)),"El vendedor no ve proveedor ni margen");
  await pg.evaluate(()=>{closeSheet();enter("dueno",null,true);closeSheet()});
  // Venta: guarda el costo y el reporte calcula la ganancia
  const g=await pg.evaluate(()=>{history=[];cobros=[];show("pedido");newOrder();addFromText("diez bisagras rectas de 3 pulgadas");show("proforma");$("#btn-sell").click();
    const s=document.querySelector(".sheet");if(s){const b=[...s.querySelectorAll("button")].find(x=>/Registrar|Efectivo|Confirmar/.test(x.textContent));b&&b.click()}
    return{k:history[0].items[0].k,t:textoReporte(hoyISO(0))}});
  ok(g.k===3&&/📈 Ganancia estimada: S\/ 15\.00 \(margen 33%\)/.test(g.t),"La venta guarda el costo y el reporte muestra la ganancia",g.t.split("\n").slice(0,6));

  // 3. Pedido para reponer agrupado por proveedor
  await pg.evaluate(()=>{setProd("BIS-010",{s:5});buildInv();show("proveedores")});
  await pg.click("#btn-reponer");
  const rp=await pg.evaluate(()=>({t:document.querySelector(".sheet").textContent,v:$("#rp-BIS-010").value}));
  ok(/Distribuidora Lima Herrajes/.test(rp.t)&&/Sin proveedor asignado/.test(rp.t)&&rp.v==="25","Agrupa el stock bajo por proveedor y sugiere cantidad (25 para llegar a 2× el mínimo)",rp.v);
  await pg.fill("#rp-BIS-010","30");
  await pg.evaluate(()=>{window.open=u=>{window._abierto=u}});await pg.click(".sheet .btn.wa");
  const wa=decodeURIComponent(await pg.evaluate(()=>window._abierto||""));
  ok(/wa\.me\/51987654321/.test(wa)&&/Hola Julio/.test(wa)&&/• 30 unidad · Bisagra recta 3 pulg/.test(wa),"Envía el pedido por WhatsApp al proveedor",wa.slice(0,160));
  ok(await pg.evaluate(()=>compras.length===1&&compras[0].estado==="pedido"&&compras[0].items[0].q===30),"Queda guardado como pedido enviado");
  await pg.evaluate(()=>closeSheet());

  // 4. Llega el pedido: entrada con costo nuevo y a crédito
  await pg.evaluate(()=>provSheet(proveedores[0]));
  ok(/pedido enviado/.test(await sheet(pg)),"El proveedor muestra el pedido pendiente");
  await pg.click(".sheet button:has-text('Llegó: registrar')");
  ok(await pg.evaluate(()=>$("#en-q-0").value==="30"&&$("#en-k-0").value==="3"),"La entrada viene armada con lo pedido y el último costo");
  await pg.fill("#en-k-0","3.20");
  await pg.evaluate(()=>onVoz("doce tornillos 4 x 50 a 20"));
  ok(await pg.evaluate(()=>entrada.items.length===2&&entrada.items[1].q===12&&entrada.items[1].k===20&&/S\/ 336\.00/.test($("#en-total").textContent)),"Por voz agrega “12 tornillos a 20” y suma el total");
  await pg.fill("#en-pag","200");await pg.click("#en-save");
  const en=await pg.evaluate(()=>{const p=byCode("BIS-010"),t=byCode("TOR-450");return{s:p.s,k:p.prov[0].k,ts:t.s,tp:t.prov.map(x=>x.id).join(),c:compras.length,e:compras[0].estado,deuda:provDeuda(proveedores[0])}});
  ok(en.s===35&&en.k===3.2&&en.ts===21&&en.c===1&&en.e==="recibido","Suma el stock, actualiza el costo y cierra el pedido",en);
  ok(en.deuda===136&&/Debes S\/ 136\.00/.test(await pg.evaluate(()=>$("#provs").textContent)),"Lo no pagado queda como deuda con el proveedor",en.deuda);
  ok(/pv/.test(en.tp),"El tornillo queda vinculado al proveedor solo con la entrada");
  // Pago
  await pg.evaluate(()=>pagoProvSheet(proveedores[0]));await pg.fill("#pp-monto","100");await pg.click(".sheet .btn.primary");
  ok(await pg.evaluate(()=>provDeuda(proveedores[0])===36&&/Por pagar a proveedores: S\/ 36\.00/.test(textoReporte(hoyISO(0)))),"Registrar un pago baja la deuda y el reporte la muestra");
  await pg.evaluate(()=>closeSheet());
  // Entrada a un producto sin contar: el stock pasa a ser lo que llegó
  ok(await pg.evaluate(()=>{const p=crearProducto({n:"Llave stilson 14",p:45});entradaSheet("pv2");entradaTexto("tres llaves stilson 14 a 30");$("#en-save").click();const q=byCode(p.c);return q.s===3&&q.prov[0].id==="pv2"&&q.prov[0].k===30}),"Entrada a un producto sin contar: su stock queda en lo que llegó");

  // Respaldo y persistencia
  ok(await pg.evaluate(()=>{const d=datosRespaldo();return d.proveedores.length===2&&d.compras.length===2}),"El respaldo incluye proveedores y compras");
  await pg.evaluate(()=>flushStore());await pg.reload();await ready(pg);
  ok(await pg.evaluate(()=>proveedores.length===2&&compras.length===2),"Proveedores y compras quedan guardados al recargar");

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?"\n"+fails+" prueba(s) fallaron":"\nTodas las pruebas pasaron");process.exit(fails?1:0);
})();
