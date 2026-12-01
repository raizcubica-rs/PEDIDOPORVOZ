// Pruebas de marcas: duplicar un producto con otra marca y elegir la marca en el pedido.
// Uso: node tests/marcas.js   (requiere Playwright con Chromium)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
const ready=pg=>pg.waitForFunction(()=>typeof duplicarSheet==="function"&&typeof inv!=="undefined"&&inv.length>0);
(async()=>{
  await new Promise(r=>srv.listen(0,r));const url="http://localhost:"+srv.address().port+"/index.html";
  const b=await chromium.launch();const errs=[];
  const pg=await (await b.newContext({viewport:{width:390,height:844}})).newPage();pg.on("pageerror",e=>errs.push(e.message));
  await pg.goto(url);await ready(pg);
  await pg.evaluate(()=>{negocio.acceso.pin=mkHash("1234");negocio.vendedores=[{id:"v1",nombre:"Miguel",pin:null}];save("negocio",negocio);enter("dueno",null,true);closeSheet()});

  // 1. Duplicar desde la ficha del producto
  await pg.click(".tab[data-v=inventario]");
  await pg.fill("#inv-q","bisagra recta 3");
  await pg.click("#inv .item >> nth=0");
  ok(/Duplicar con otra marca/.test(await pg.textContent(".sheet")),"La ficha ofrece “Duplicar con otra marca”");
  await pg.click(".sheet button:has-text('Duplicar con otra marca')");
  ok(await pg.isVisible("#dp-ma")&&!/null/.test(await pg.textContent(".sheet")),"Pide la marca del actual (si no tiene) y la nueva, sin textos vacíos");
  await pg.fill("#dp-ma","Genérica");await pg.fill("#dp-mb","hettich");await pg.fill("#dp-p","6.50");
  await pg.click(".sheet .btn.primary");
  const d=await pg.evaluate(()=>{const v=variantes(byCode("BIS-010"));return v.map(x=>({c:x.c,m:x.ficha.marca,p:x.p,s:x.s,cat:x.cat,u:x.u,nm:nombreP(x)}))});
  ok(d.length===2&&d[0].m==="Genérica"&&d[1].m==="Hettich"&&d[1].p===6.5&&d[1].s===null&&d[1].cat===d[0].cat&&d[1].u===d[0].u,"Crea la copia con la marca y precio nuevos; el original queda con su marca",d);
  ok(await pg.evaluate(()=>[...document.querySelectorAll("#inv .item .nm")].some(e=>/Bisagra recta 3 pulg Hettich/.test(e.textContent))),"El inventario muestra el nombre con la marca");
  // No se repite la marca
  await pg.evaluate(()=>duplicarSheet(byCode("BIS-010")));
  await pg.fill("#dp-mb","Hettich");await pg.click(".sheet .btn.primary");
  ok(await pg.evaluate(()=>variantes(byCode("BIS-010")).length===2),"No deja crear dos veces la misma marca");
  await pg.evaluate(()=>closeSheet());

  // 2. Al dictar sin marca, el pedido pregunta la marca
  await pg.evaluate(()=>{show("pedido");newOrder();addFromText("dos bisagras rectas de 3 pulgadas")});
  const pre=await pg.evaluate(()=>({st:order[0].status,flag:document.querySelector("#lines .flag")?.textContent,chips:[...document.querySelectorAll("#lines .chip.marca")].map(c=>c.textContent)}));
  ok(pre.st!=="ok"&&/Qué marca/.test(pre.flag)&&pre.chips.length===2&&pre.chips.some(t=>/Hettich · S\/ 6\.50/.test(t))&&pre.chips.some(t=>/Genérica · S\/ 4\.50/.test(t)),"Sin marca dictada, pide elegir la marca con su precio",pre);
  await pg.click("#lines .chip.marca:has-text('Hettich')");
  const el2=await pg.evaluate(()=>({st:order[0].status,t:orderTotal(),d:lineDesc(order[0]),u:document.querySelector("#lines .pname").textContent}));
  ok(el2.st==="ok"&&el2.t===13&&/Hettich/.test(el2.d)&&/Hettich/.test(el2.u),"Al elegir la marca se usa su precio y la marca sale en la proforma",el2);

  // 3. Si se dice la marca, la reconoce directo
  const dir=await pg.evaluate(()=>{newOrder();addFromText("tres bisagras rectas de 3 pulgadas hettich");const a=order[0];newOrder();addFromText("una bisagra recta de 3 pulgadas generica");const g=order[0];return{a:a.status+"|"+byCode(a.code).ficha.marca,g:g.status+"|"+byCode(g.code).ficha.marca}});
  ok(dir.a==="ok|Hettich"&&dir.g==="ok|Genérica","Diciendo la marca la reconoce sin preguntar",dir);

  // 4. Productos sin variantes siguen igual
  ok(await pg.evaluate(()=>{newOrder();addFromText("una bisagra cangrejo cierre lento");return order[0].status==="ok"}),"Un producto con una sola marca no pregunta nada");

  // 5. El vendedor no puede duplicar
  await pg.evaluate(()=>{newOrder();enter("vendedor","v1");showProduct(byCode("BIS-010"))});
  ok(!(await pg.isVisible(".sheet button:has-text('Duplicar con otra marca')")),"El vendedor no ve “Duplicar”");
  await pg.evaluate(()=>closeSheet());
  // No cuenta como “creado al vender” en el reporte
  ok(await pg.evaluate(()=>{const d=datosReporte(hoyISO(0));Object.assign(d,{ej:false,low:[],pend:[],ventas:[{}],totSem:0,top:[],pares:{},ag30:{},caja:null,secs:null});return !consejos(d).some(t=>/al vender/.test(t))}),"Una copia de marca no aparece como “creado al vender”");

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?"\n"+fails+" prueba(s) fallaron":"\nTodas las pruebas pasaron");process.exit(fails?1:0);
})();
