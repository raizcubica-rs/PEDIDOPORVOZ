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
  // Las licencias se firman con una clave de prueba: la app servida en la prueba usa su clave pública en lugar de la real.
  const {subtle}=require("crypto").webcrypto;
  const kp=await subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
  const pub=await subtle.exportKey("jwk",kp.publicKey),priv=await subtle.exportKey("jwk",kp.privateKey);
  const real=JSON.parse(fs.readFileSync(path.join(ROOT,"negocios/prueba/negocio.json"),"utf8")).prueba.licencia;
  await ctx.route(/\/n\/prueba\/(index\.html)?(#.*)?$/,async rt=>{const res=await rt.fetch();rt.fulfill({response:res,body:(await res.text()).replace(real.x,pub.x).replace(real.y,pub.y)})});
  const open=async u=>{const pg=await ctx.newPage();pg.on("pageerror",e=>errs.push(u+": "+e.message));await pg.goto(base+u);await ready(pg);return pg};

  // 1. Primera vez: bienvenida de la prueba, sin PIN, con inventario y ejemplos
  let pg=await open("n/prueba/");
  ok(await pg.evaluate(()=>!!document.querySelector("#pb-go")&&/Prueba gratis 24 horas/.test(document.querySelector(".gate").textContent)),"Abre en la bienvenida de la prueba");
  const man=JSON.parse(fs.readFileSync(path.join(ROOT,"n/prueba/manifest.webmanifest"),"utf8"));
  ok(man.short_name==="Stockia.pe"&&!/Decor|Huaranca/i.test(JSON.stringify(man)),"Se instala como Stockia.pe",man.short_name);
  ok(await pg.evaluate(()=>inv.length===60&&inv.filter(p=>p.pm>0).length===60&&byCode("PER-001").u==="ciento"),"60 productos de ferretería con precio por mayor y unidad");
  await pg.fill("#pb-n","Ferretería San Martín");await pg.click("#pb-go");
  ok(await pg.evaluate(()=>!document.querySelector(".gate")&&isOwner()&&negocio.nombre==="Ferretería San Martín"),"Entra como dueño sin crear PIN");
  ok(await pg.evaluate(()=>/te quedan 2[34] h/.test($("#prueba-txt").textContent)),"Muestra cuántas horas quedan",await pg.evaluate(()=>$("#prueba-txt").textContent));
  await pg.click("#prueba-activar");
  ok(await pg.evaluate(()=>!!$("#prueba-fin")&&!!$("#lic-cerrar")&&/wa\.me\/51925463731\?text=.*San%20Mart.*C%C3%B3digo%20de%20mi%20celular/.test($("#prueba-wa").href)),"Activar abre la pantalla de planes, con WhatsApp, nombre y código del celular");
  await pg.click("#lic-cerrar");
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
  ok(await pg.evaluate(()=>!!$("#prueba-fin")&&/terminó/.test($("#prueba-fin").textContent)&&!$("#lic-cerrar")),"Al pasar 24 horas se tapa la app y no se puede cerrar");
  ok(await pg.evaluate(()=>/1 venta/.test($("#prueba-fin").textContent)),"Le recuerda que sus datos siguen guardados");
  const precios=async()=>pg.evaluate(()=>$("#lic-precio").textContent);
  ok(/Instalación \+ 3 meses de licencia/.test(await precios())&&/S\/ 149\.90/.test(await precios())&&/un solo pago/i.test(await precios())&&!/al mes/.test(await precios()),"Instalación + 3 meses: S/149.90, un solo pago, sin precio mensual",await precios());
  await pg.click('.lic-opc .seg[data-m="6"]');
  ok(/Instalación \+ 6 meses/.test(await precios())&&/S\/ 219\.90/.test(await precios()),"Instalación + 6 meses: S/219.90",await precios());
  await pg.click('.lic-opc .seg[data-m="12"]');
  ok(/12 meses/.test(await precios())&&/S\/ 319\.90/.test(await precios()),"12 meses: S/319.90",await precios());
  ok(await pg.evaluate(()=>/instalaci%C3%B3n%20%2B%2012%20meses%20de%20licencia%20\(S%2F%20319\.90\)/.test($("#prueba-wa").href)),"El WhatsApp lleva el paquete elegido",await pg.evaluate(()=>$("#prueba-wa").href));
  ok(await pg.evaluate(()=>{const r=$("#mic").getBoundingClientRect();const x=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!x.closest("#prueba-fin")}),"La pantalla tapa el micrófono");
  await pg.evaluate(()=>localStorage.clear());await pg.reload();await ready(pg);
  ok(await pg.evaluate(()=>!!$("#prueba-fin")),"Borrar solo el localStorage no reinicia la prueba");

  // 6. Licencias (firmadas con la clave de prueba; la real no está en el repositorio)
  const dev=await pg.evaluate(()=>dispositivo());
  const B32="0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const devBytes=s=>{let bits=0,v=0;const o=[];for(const c of s){v=((v<<5)|B32.indexOf(c))&0xffff;bits+=5;if(bits>=8){o.push((v>>>(bits-8))&255);bits-=8}}return o};
  const iso=d=>new Date(Date.now()+d*864e5).toISOString().slice(0,10);
  const firmar=async(devS,plan,meses,vence,key=kp.privateKey)=>{const dias=Math.round((Date.parse(vence)-Date.UTC(2026,0,1))/864e5);
    const d=new Uint8Array([1,plan,meses,dias>>8,dias&255,...devBytes(devS)]);const f=new Uint8Array(await subtle.sign({name:"ECDSA",hash:"SHA-256"},key,d));
    const t=new Uint8Array(74);t.set(d);t.set(f,10);return "STK1."+Buffer.from(t).toString("base64url")};
  const probar=async c=>{await pg.fill("#lic-code",c);await pg.click("#lic-go");await pg.waitForTimeout(300);return pg.evaluate(()=>({abierta:!!$("#prueba-fin"),err:($("#prueba-fin .flag")||{}).textContent||""}))};
  let r=await probar(await firmar("ZZZZZZZZ",1,3,iso(90)));
  ok(r.abierta&&/otro celular/.test(r.err),"Un código de otro celular no sirve",r);
  const otra=await subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign"]);
  r=await probar(await firmar(dev,1,3,iso(90),otra.privateKey));
  ok(r.abierta&&/no es válido/.test(r.err),"Un código firmado por otra clave no sirve",r);
  const bueno=await firmar(dev,2,6,iso(180));
  r=await probar(bueno.slice(0,60));
  ok(r.abierta&&/incompleto/.test(r.err),"Un código cortado avisa que está incompleto",r);
  r=await probar("Hola, aquí está tu licencia:\n"+bueno+"\nGracias");
  ok(!r.abierta,"Pegando el mensaje completo se activa y se abre la app",r);
  const lic=await pg.evaluate(()=>({l:negocio.licencia,bar:!!$("#prueba-bar"),ventas:history.length}));
  ok(lic.l&&lic.l.meses===6&&lic.l.vence===iso(180)&&!lic.bar&&lic.ventas===1,"Licencia de 6 meses guardada, sin barra de prueba y con sus datos",lic);
  await pg.reload();await ready(pg);
  ok(await pg.evaluate(()=>!$("#prueba-fin")&&!document.querySelector(".gate")&&licEstado().tipo==="licencia"),"Al volver a abrir sigue activada");
  // Atrasar la hora del celular no alarga el plan
  await pg.evaluate(v=>{negocio.licencia.vence=v;negocio.relojMax=Date.now()+5*864e5;save("negocio",negocio)},iso(3));
  ok(await pg.evaluate(()=>licEstado().tipo==="bloqueada"),"Si el celular ya vio una fecha más adelante, no sirve atrasar la hora");
  await pg.evaluate(v=>{negocio.licencia.vence=v;negocio.relojMax=0;save("negocio",negocio);pruebaTick()},iso(5));
  ok(await pg.evaluate(()=>/vence en 5 días/.test($("#prueba-txt").textContent)&&$("#prueba-activar").textContent==="Renovar"),"Faltando 5 días avisa y ofrece Renovar",await pg.evaluate(()=>($("#prueba-txt")||{}).textContent));
  await pg.evaluate(v=>{negocio.licencia.vence=v;save("negocio",negocio);pruebaTick()},iso(-1));
  ok(await pg.evaluate(()=>!!$("#prueba-fin")&&/Tu licencia venció/.test($("#prueba-fin").textContent)&&!/instalación/i.test($("#lic-precio").textContent)),"Al vencer se tapa con “Tu licencia venció” y los paquetes ya no dicen instalación");
  ok(await pg.evaluate(()=>[...document.querySelectorAll(".lic-opc .seg small")].map(x=>x.textContent).join("|")==="S/ 69.90|S/ 129.90|S/ 249.90"&&/S\/ 69\.90/.test($("#lic-precio").textContent)&&/renovar/.test(decodeURIComponent($("#prueba-wa").href))),"Renovación: S/69.90, S/129.90 y S/249.90",await pg.evaluate(()=>$("#lic-precio").textContent));
  r=await probar(await firmar(dev,1,12,iso(-2)));
  ok(r.abierta&&/ya venció/.test(r.err),"Un código vencido no sirve",r);
  // Renovar con el enlace de WhatsApp (#licencia=)
  const renov=await firmar(dev,1,12,iso(365));
  await pg.evaluate(c=>{location.hash="licencia="+c},renov);await pg.reload();await ready(pg);
  await pg.waitForTimeout(400);ok(await pg.evaluate(v=>!$("#prueba-fin")&&negocio.licencia.vence===v&&negocio.licencia.meses===12&&!location.hash,iso(365)),"El enlace #licencia= renueva y se borra de la barra de direcciones");

  // 7. Generador de licencias (crm/licencias.html) crea códigos que la app acepta
  const gp=await ctx.newPage();gp.on("pageerror",e=>errs.push("licencias: "+e.message));
  await gp.route("**/crm/licencias.html",async rt=>{const res=await rt.fetch();rt.fulfill({response:res,body:(await res.text()).replace(/const PUB_X="[^"]*"/,'const PUB_X="'+pub.x+'"')})});
  await gp.goto(base+"crm/licencias.html");
  ok(await gp.isVisible("#s-clave"),"El generador pide la clave la primera vez");
  await gp.fill("#clave",JSON.stringify(Object.assign({},pub,{x:"otra"},{d:"x"})));await gp.click("#b-clave");
  ok(await gp.isVisible("#clave-err"),"Rechaza una clave que no es de la app");
  await gp.fill("#clave",JSON.stringify(priv));await gp.click("#b-clave");
  await gp.fill("#cel",dev.slice(0,4).toLowerCase()+"-"+dev.slice(4).toLowerCase());await gp.fill("#neg","Ferretería San Martín");await gp.fill("#tel","987 654 321");
  await gp.click('#o-meses button[data-m="3"]');
  ok(/S\/ 149\.90/.test(await gp.textContent("#total")),"Muestra cuánto cobrar",await gp.textContent("#total"));
  await gp.check("#renov");ok(/S\/ 69\.90/.test(await gp.textContent("#total")),"Con “Es renovación” cobra S/69.90",await gp.textContent("#total"));await gp.uncheck("#renov");
  await gp.click("#b-gen");await gp.waitForSelector("#res:not([hidden])");
  const gen=await gp.inputValue("#res-code");
  ok(/^STK1\./.test(gen)&&/wa\.me\/51987654321\?text=.*STK1\./.test(await gp.getAttribute("#b-wa","href")),"Crea el código y el WhatsApp para el cliente");
  ok(/Ferretería San Martín/.test(await gp.textContent("#hist")),"Queda en el historial");
  await pg.evaluate(()=>{negocio.licencia.vence="2026-01-02";save("negocio",negocio);pruebaTick()});
  r=await probar(gen);
  ok(!r.abierta&&await pg.evaluate(()=>negocio.licencia.meses===3),"La app acepta el código del generador",r);

  // 8. Traer mis datos a n/app/ sigue funcionando (sin la licencia de este celular)
  await pg.evaluate(()=>flushStore());
  const pa=await open("n/app/");
  await pa.waitForSelector("#bv-traer-go",{timeout:4000}).catch(()=>{});
  ok(await pa.evaluate(()=>!!$("#bv-traer")&&/Probaste Stockia\.pe 24 horas/.test($("#bv-traer").textContent)),"La app genérica ofrece traer los datos de la prueba");
  await Promise.all([pa.waitForNavigation(),pa.click("#bv-traer-go")]);await ready(pa);
  const tr=await pa.evaluate(()=>({inv:inv.length,ventas:history.length,nom:negocio.nombre,wincha:(byCode("HER-002")||{}).p,cli:clientes.filter(c=>c.ejemplo).length,lic:!!negocio.licencia,prueba:!!negocio.pruebaInicio}));
  ok(tr.inv===60&&tr.ventas===1&&tr.nom==="Ferretería San Martín"&&tr.wincha===19&&tr.cli===0&&!tr.lic&&!tr.prueba,"Trae productos, venta, nombre y precios, sin ejemplos ni licencia",tr);

  // 9. La app de la raíz (Decor Huaranca) no cambia
  const pr=await open("");
  ok(await pr.evaluate(()=>!PRUEBA&&!$("#prueba-bar")&&!$("#pb-go")),"La app de la raíz no tiene prueba");

  ok(!errs.length,"Sin errores de JavaScript",errs);
  await b.close();srv.close();
  console.log(fails?fails+" prueba(s) fallaron":"Todo bien");process.exit(fails?1:0);
})();
