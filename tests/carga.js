// Pruebas del arranque sin carga: crear al vender, carga por voz (Inventario Express) y conteo rápido.
// Uso: node tests/carga.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof cargaSheet==="function"&&typeof inv!=="undefined"&&inv.length>0);
(async()=>{
  await new Promise(r=>srv.listen(0,r));const url="http://localhost:"+srv.address().port+"/index.html";
  const b=await chromium.launch();const errs=[];
  const pg=await (await b.newContext({viewport:{width:390,height:844}})).newPage();pg.on("pageerror",e=>errs.push(e.message));
  await pg.goto(url);await ready(pg);
  await pg.evaluate(()=>{negocio.acceso.pin=mkHash("1234");negocio.vendedores=[{id:"v1",nombre:"Miguel",pin:null}];save("negocio",negocio);enter("vendedor","v1")});

  // 1. Precios dichos
  const pr=await pg.evaluate(()=>["llave stilson 14 a 45","codo pvc a tres cincuenta","foco led 3 soles con 50","silicona s/ 12.90","bisagra recta 3 pulgadas"].map(t=>{const r=sacarPrecio(numerize(norm(t)));return r&&r.p}));
  ok(pr[0]===45&&pr[1]===3.5&&pr[2]===3.5&&pr[3]===12.9&&pr[4]===null,"Entiende el precio dicho: “a 45”, “a tres cincuenta”, “3 soles con 50”, “s/ 12.90”",pr);

  // 2. Crear al vender (vendedor): un producto que no existe, con su precio
  const v=await pg.evaluate(()=>{newOrder();addFromText("dos llaves stilson de 14 pulgadas a 45");const l=order[0];return{status:l.status,precio:l.precio,dicho:l.dicho,code:l.code}});
  ok(v.status==="unknown"&&v.precio===45&&/llaves stilson/.test(v.dicho),"Producto desconocido queda por identificar con su precio",v);
  const chip=await pg.textContent(".chip.new");
  ok(/Crear «Llave stilson de 14 pulgadas» a S\/ 45\.00/.test(chip),"Ofrece crearlo en un toque",chip);
  await pg.click(".chip.new");
  const c=await pg.evaluate(()=>{const l=order[0],p=byCode(l.code);return{ok:l.status,n:p&&p.n,p:p&&p.p,s:p&&p.s,nc:sinContar(p),por:p&&p.creado.por,total:orderTotal()}});
  ok(c.ok==="ok"&&c.p===45&&c.s===null&&c.nc&&c.por==="Miguel"&&c.total===90,"Se crea con stock sin contar, a nombre del vendedor, y entra al pedido",c);
  ok(await pg.evaluate(()=>faltantes().length===0&&!document.querySelector("#lines .flag")),"Sin contar no avisa “falta stock”");
  const sold=await pg.evaluate(()=>{show("proforma");const code=order[0].code,n=history.length;$("#btn-sell").click();const s=document.querySelector(".sheet");if(s){const b=[...s.querySelectorAll("button")].find(x=>/Registrar|Efectivo|Confirmar/.test(x.textContent));b&&b.click()}return{n:history.length-n,s:byCode(code).s}});
  ok(sold.n===1&&sold.s===null,"Al vender no inventa un stock negativo: sigue sin contar",sold);
  ok(await pg.evaluate(()=>{const p=inv.find(x=>x.creado);return !datosReporte(hoyISO(0)).low.includes(p)}),"No aparece como stock bajo");
  // Una segunda venta ya lo reconoce
  const again=await pg.evaluate(()=>{newOrder();addFromText("una llave stilson de 14");return order[0].status==="ok"&&byCode(order[0].code).creado!=null});
  ok(again,"La próxima vez que lo dictan ya lo reconoce");
  // Sin precio: abre el formulario
  await pg.evaluate(()=>{show("pedido");newOrder();addFromText("un candado yale grande")});
  ok(/Es nuevo/.test(await pg.textContent(".chip.new")),"Sin precio ofrece “Es nuevo: crearlo”");
  await pg.click(".chip.new");
  ok(await pg.isVisible("#cp-p")&&!/null/.test(await pg.textContent(".sheet")),"Abre el formulario para poner el precio, sin textos vacíos");
  await pg.fill("#cp-p","28");await pg.click(".sheet .btn.primary");
  ok(await pg.evaluate(()=>{const p=byCode(order[0].code);return p.p===28&&order[0].status==="ok"}),"Con el precio escrito se crea y entra al pedido");
  await pg.evaluate(()=>newOrder());

  // 3. Inventario: pill “Sin contar”, filtro y botones
  await pg.click(".tab[data-v=inventario]");
  ok(/2 sin contar/.test(await pg.textContent("#inv-count")),"Inventario cuenta los productos sin contar",await pg.textContent("#inv-count"));
  await pg.click("#catbar .seg:has-text('Sin contar')");
  ok(await pg.evaluate(()=>document.querySelectorAll("#inv .item").length===2&&/Sin contar/.test($("#inv .pill.nc").textContent)),"Filtro “Sin contar” y etiqueta en cada producto");
  // Inventario Express pide el PIN al vendedor
  await pg.click("#btn-carga");
  ok(await pg.isVisible("#pin-in"),"Inventario Express pide el PIN del dueño al vendedor");
  await pg.fill("#pin-in","1234");await pg.click(".sheet .btn.primary");
  ok(await pg.evaluate(()=>role==="dueno"&&/Inventario Express/.test(document.querySelector(".sheet h3").textContent)&&voiceTarget===cargaTexto),"Con el PIN abre Inventario Express y el micrófono dicta ahí");

  // 4. Carga por voz: varias frases, nuevos y existentes
  const pc=await pg.evaluate(()=>parseCarga("cuarenta tubos pvc de media a 3.50 doce codos de media a 1 50"));
  ok(pc.length===2&&pc[0].q===40&&pc[0].precio===3.5&&pc[1].q===12&&pc[1].precio===1.5,"Separa varias frases dictadas seguidas",pc);
  const pc2=await pg.evaluate(()=>parseCarga("pegamento oatey, 15, 9.90"));
  ok(pc2.length===1&&pc2[0].q===15&&pc2[0].precio===9.9,"También entiende “producto, cantidad, precio”",pc2);
  await pg.selectOption("#cg-cat","Tubos");
  await pg.evaluate(()=>onVoz("cuarenta tubos pvc de media a 3.50 doce codos de media a 1 50"));
  const k=await pg.evaluate(()=>cargaItems.map(it=>{const p=byCode(it.code);return{n:p.n,s:p.s,p:p.p,cat:p.cat,nuevo:it.nuevo}}));
  ok(k.length===2&&k.every(x=>x.nuevo&&x.cat==="Tubos")&&k.find(x=>/^Tubo pvc/.test(x.n)).s===40,"Crea los productos en la categoría del pasillo con su stock",k);
  ok(await pg.evaluate(()=>document.querySelectorAll(".carga-row").length===2&&!/null/.test(document.querySelector(".sheet").textContent)),"Muestra lo cargado, sin textos vacíos");
  const existente=await pg.evaluate(()=>{const p=inv.find(x=>x.c==="BIS-010");cargaTexto("80 bisagras rectas de 3 pulgadas a 4.80");const q=byCode("BIS-010");return{s:q.s,p:q.p,nuevo:cargaItems[0].nuevo}});
  ok(existente.s===80&&existente.p===4.8&&existente.nuevo===false,"Si ya existe, actualiza su stock y precio",existente);
  const undo=await pg.evaluate(()=>{const it=cargaItems[0],antes=it.antes.s;deshacerCarga(it);const a=byCode("BIS-010").s===antes;const nu=cargaItems.find(x=>x.nuevo);const c=nu.code;deshacerCarga(nu);return a&&!byCode(c)});
  ok(undo,"“Quitar” deshace el cambio o borra el producto nuevo");
  await pg.evaluate(()=>closeSheet());
  ok(await pg.evaluate(()=>voiceTarget===null),"Al cerrar la hoja el micrófono vuelve al pedido");

  // 5. Conteo rápido
  await pg.evaluate(()=>{cargaCat="Tubos";aplicarCarga({nombre:"Abrazadera galvanizada",q:null,precio:2})});
  await pg.click("#btn-conteo");
  await pg.selectOption("#ct-cat","Tubos");
  const antes=await pg.evaluate(()=>inv.filter(p=>p.cat==="Tubos"&&sinContar(p)).length);
  await pg.evaluate(()=>onVoz("abrazadera galvanizada 25"));
  ok(await pg.evaluate(()=>Object.keys(conteoVals).length===1&&Object.values(conteoVals)[0]===25),"Dictar “producto cantidad” llena el conteo");
  const tor=await pg.evaluate(()=>inv.find(p=>p.cat==="Tubos"&&!p.creado).c);
  await pg.fill("#ct-"+tor,"7");
  ok(/Guardar conteo \(2 de/.test(await pg.textContent("#ct-save")),"El botón dice cuántos se contaron");
  await pg.click("#ct-save");
  const ct=await pg.evaluate(t=>({s:byCode(t).s,cont:!!byCode(t).contado,nc:inv.filter(p=>p.cat==="Tubos"&&sinContar(p)).length,f:!!negocio.conteos.Tubos}),tor);
  ok(ct.s===7&&ct.cont&&ct.nc===antes-1&&antes>=1&&ct.f,"Guarda el stock contado y la fecha del conteo",ct);

  // 6. Formulario: stock vacío = sin contar
  const pf=await pg.evaluate(()=>{const p=inv.find(x=>x.creado&&sinContar(x));editProduct(p);const v=$("#pf-s").value;$(".sheet .btn.primary").click();return{v,s:byCode(p.c).s}});
  ok(pf.v===""&&pf.s===null,"Editar un producto sin contar no le pone 0 de stock",pf);

  // 7. Reporte: consejo de contar y de revisar lo creado
  const cs=await pg.evaluate(()=>{const d=datosReporte(hoyISO(0));Object.assign(d,{ej:false,low:[],pend:[],ventas:[{}],totSem:0,top:[],pares:{},ag30:{},caja:null,secs:null});clientes=clientes.filter(c=>c.ejemplo);return consejos(d)});
  ok(cs.some(t=>/productos? nuevos? al vender/.test(t))&&cs.some(t=>/sin contar\. Hoy cuenta/.test(t)),"El reporte sugiere revisar lo creado y qué categoría contar",cs);
  // Nombre comercial en un solo lugar
  ok(await pg.evaluate(()=>$("#btn-carga").textContent.includes(NOMBRES.carga)&&$("#btn-conteo").textContent.includes(NOMBRES.conteo)),"Los nombres salen de una sola constante");

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?"\n"+fails+" prueba(s) fallaron":"\nTodas las pruebas pasaron");process.exit(fails?1:0);
})();
