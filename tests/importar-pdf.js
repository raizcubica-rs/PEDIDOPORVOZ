// Importar el inventario de ejemplo en PDF (tabla con encabezados) en la app limpia n/app/.
// Uso: python3 herramientas/generar.py && node tests/importar-pdf.js [ruta.pdf]
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const PDF=process.argv[2]||path.join(__dirname,"inventario-ejemplo.pdf");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
let fails=0;const ok=(c,msg,extra)=>{console.log((c?"OK   ":"FALLA")+" "+msg+(c||extra===undefined?"":" → "+JSON.stringify(extra)));if(!c)fails++};
(async()=>{
  await new Promise(r=>srv.listen(0,r));const base="http://localhost:"+srv.address().port+"/";
  const b=await chromium.launch();const pg=await (await b.newContext()).newPage();const errs=[];pg.on("pageerror",e=>errs.push(e.message));
  await pg.goto(base+"n/app/");await pg.waitForFunction(()=>typeof empezarDeCero==="function"&&typeof inv!=="undefined");
  await pg.evaluate(()=>{negocio.acceso.pin=mkHash("1234");negocio.nombre="Ferretería Prueba";save("negocio",negocio);enter("dueno",null,true);renderBiz()});
  ok(await pg.evaluate(()=>inv.length===0),"La app limpia empieza sin inventario");
  await pg.setInputFiles("#file-import",PDF);
  await pg.waitForSelector("text=Revisar importación",{timeout:15000});
  ok(/Leí 60 productos/.test(await pg.textContent(".sheet, body")),"Lee los 60 productos del PDF");
  await pg.click("text=Importar 60 productos");
  const st=await pg.evaluate(()=>({n:inv.length,cats:catList(),p:inv.find(p=>p.c==="BIS-003"),t:inv.find(p=>p.c==="ELE-001"),h:inv.find(p=>p.c==="HER-004")}));
  ok(st.n===60,"Quedan 60 productos en el inventario",st.n);
  ok(st.cats.length===10&&st.cats.includes("Pernos y tuercas")&&st.cats.includes("Tubos y conexiones"),"Con sus 10 categorías",st.cats);
  const p=st.p;ok(p&&p.n==="Bisagra cangrejo recta 35 mm"&&p.cat==="Bisagras"&&p.tipo==="Cangrejo"&&p.u==="par"&&p.p===3&&p.pm===2.4&&p.md===20&&p.s===200&&p.ficha.marca==="Hettich","Bisagra: nombre, categoría, tipo, se vende por, precios, mayor desde, stock y marca",p);
  ok(st.t&&st.t.u==="metro"&&st.t.p===1.6&&st.t.pm===1.4&&st.t.md===100,"Cable por metro con precio por mayor",st.t);
  ok(st.h&&st.h.u==="juego","Juego de desarmadores se vende por juego",st.h&&st.h.u);
  await pg.click('.tab[data-v="inventario"]');
  ok((await pg.evaluate(()=>[...document.querySelectorAll("#catbar .seg")].length))===11,"El inventario muestra Todas + 10 categorías");
  ok(await pg.evaluate(()=>parsePdfLine("PER-001 Perno hexagonal 1/4 S/ 18.50 40").price===18.5),"Un PDF simple (sin encabezados) se sigue leyendo línea por línea");
  ok(!errs.length,"Sin errores en la página",errs);
  await b.close();srv.close();console.log(fails?fails+" fallas":"Todo OK");process.exit(fails?1:0);
})();
