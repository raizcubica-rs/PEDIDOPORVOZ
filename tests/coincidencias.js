// Coincidencias del dictado con el inventario (inventario de ejemplo de 60 artículos, app de prueba n/prueba/).
// Lo que está en el inventario debe reconocerse; lo que NO está (otro tipo, otra medida, otra marca) no debe
// anotarse como si fuera otro producto: queda en amarillo para revisar o crearlo.
// Uso: node tests/coincidencias.js        (node tests/coincidencias.js -v muestra cada caso)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".png":"image/png",".webmanifest":"application/manifest+json",".json":"application/json"};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(d)})});
const V=process.argv.includes("-v");

// [frase dictada, código esperado]  → debe quedar reconocido (verde) con ese producto
const SI=[
  ["dos alicates universales","HER-003"],["un alicate universal de 8 pulgadas","HER-003"],["un alicate universal de ocho","HER-003"],
  ["un alicate truper","HER-003"],["alicate universal truper","HER-003"],["un martillo","HER-001"],["un martillo de uña","HER-001"],
  ["un martillo truper de 16 onzas","HER-001"],["una wincha de cinco metros","HER-002"],["una wincha stanley","HER-002"],
  ["diez pernos hexagonales de 3/8 por 2","PER-002"],["dos cientos de tuercas de 3/8","PER-005"],["un ciento de tuercas de media","PER-006"],
  ["cuatro tubos de desagüe de 4","TUB-004"],["dos tubos de desague de cuatro pulgadas","TUB-004"],["cinco cintas teflón","GAS-003"],
  ["un pegamento PVC","TUB-008"],["un galón de pintura látex blanco","PIN-001"],["veinte metros de cable 14","ELE-001"],
  ["15 metros de cable thw número 12","ELE-002"],["tres tubos de agua de media","TUB-001"],["dos tubos pvc de tres cuartos","TUB-002"],
  ["un candado de bronce","CER-003"],["un candado yale","CER-004"],["un candado de 50","CER-004"],["un candado de 40 milímetros","CER-003"],
  ["seis focos led","ELE-005"],["un foco de 12 watts","ELE-005"],["un tomacorriente doble","ELE-003"],["dos interruptores simples","ELE-004"],
  ["una brocha de 3 pulgadas","PIN-003"],["un thinner","PIN-004"],["un esmalte negro","PIN-002"],["diez lijas al agua número 100","HER-007"],
  ["una lija de 100","HER-007"],["cinco discos de corte","HER-005"],["un disco de corte de 4 y medio","HER-005"],
  ["una broca para concreto de 3/8","HER-006"],["dos brocas de tres octavos","HER-006"],["una caja de clavos de 3 pulgadas","CLA-002"],
  ["una caja de clavos de calamina","CLA-003"],["un clavo de acero","CLA-004"],["un rollo de alambre negro número 16","CLA-005"],
  ["dos pares de bisagras capuchinas de 3","BIS-001"],["un par de bisagras capuchina de 4 por 4","BIS-002"],
  ["bisagra cangrejo cierre lento","BIS-004"],["una bisagra piano","BIS-005"],["tres bisagras de soldar","BIS-006"],["dos pomelas","BIS-006"],
  ["un ciento de tarugos","TOR-005"],["tarugos de un cuarto","TOR-005"],["un ciento de tornillos drywall","TOR-001"],
  ["tornillo autorroscante","TOR-002"],["tornillos para techo","TOR-004"],["tornillos para madera","TOR-003"],
  ["una llave de paso de media","GAS-001"],["un grifo de jardín","GAS-002"],["dos mangueras de abasto","GAS-004"],
  ["una trampa para lavadero","GAS-005"],["una cerradura de 3 golpes","CER-001"],["una chapa de perilla","CER-002"],
  ["un pasador de 4 pulgadas","CER-005"],["un juego de desarmadores","HER-004"],["dos varillas roscadas de 3/8","PER-008"],
  ["un ciento de arandelas de 3/8","PER-007"],["diez pernos coche","PER-004"],["ocho pernos de expansión","TOR-006"],
  ["un codo de desagüe de 2","TUB-007"],["cuatro tees de media","TUB-006"],["una cinta aislante","ELE-006"],["dos cintas aislantes negras","ELE-006"],
  ["un perno hexagonal de media por 3","PER-003"],["un ciento de pernos de un cuarto","PER-001"],["un tubo de desagüe de 2 pulgadas","TUB-003"],
  ["diez codos de media","TUB-005"],["un tubo de 4 de desagüe pavco","TUB-004"],["dame un martillo de uña porfa","HER-001"],
  ["un alicate universal nomás","HER-003"],["una pintura latex blanca","PIN-001"],["un thinner acrílico","PIN-004"],
];
// [frase dictada, producto parecido que NO debe anotarse]  → no está en el inventario: amarillo, no verde
const NO=[
  ["un alicate pico de loro","HER-003"],["un alicate de corte","HER-003"],["un alicate de presión","HER-003"],["un alicate universal de 10 pulgadas","HER-003"],
  ["un alicate universal stanley","HER-003"],["un alicate de punta","HER-003"],["un martillo de goma","HER-001"],["un martillo de bola","HER-001"],
  ["una wincha de 8 metros","HER-002"],["una wincha truper","HER-002"],["una llave stilson","GAS-001"],["una llave de paso de 3/4","GAS-001"],
  ["un candado de 60","CER-004"],["un candado de bronce de 30 milímetros","CER-003"],["un foco led de 9 watts","ELE-005"],
  ["un foco ahorrador","ELE-005"],["un foco led luz cálida","ELE-005"],["una pintura látex verde","PIN-001"],["un esmalte sintético blanco","PIN-002"],
  ["una brocha de 2 pulgadas","PIN-003"],["una brocha de 4","PIN-003"],["un tubo pvc de agua caliente","TUB-001"],["un tubo de desagüe de 3","TUB-003"],
  ["un tubo galvanizado","TUB-001"],["un codo de 3/4","TUB-005"],["un codo de 45","TUB-005"],["diez metros de cable mellizo","ELE-001"],
  ["diez metros de cable 10","ELE-001"],["una cinta aislante blanca","ELE-006"],["una cinta de embalaje","ELE-006"],
  ["un par de bisagras vaivén","BIS-001"],["una bisagra cangrejo de 26 milímetros","BIS-003"],["un ciento de clavos de 4 pulgadas","CLA-002"],
  ["una caja de clavos sin cabeza","CLA-001"],["una lija de 80","HER-007"],["una lija para fierro","HER-007"],["un disco de corte de 7","HER-005"],
  ["un disco de desbaste","HER-005"],["una broca para metal","HER-006"],["una broca de madera de un cuarto","HER-006"],["una cerradura de baño","CER-001"],
  ["una tuerca de 1/4","PER-005"],["un ciento de tuercas mariposa","PER-005"],["un perno allen","PER-002"],["un perno hexagonal de 5/8","PER-002"],
  ["un interruptor doble","ELE-004"],["un tomacorriente simple","ELE-003"],["un grifo de cocina","GAS-002"],["una manguera de jardín","GAS-004"],
  ["un pegamento de contacto","TUB-008"],["un juego de llaves mixtas","HER-004"],["un desarmador estrella","HER-004"],["una trampa de 2 pulgadas","GAS-005"],
  ["un esmalte sintético negro de un galón","PIN-002"],["una pintura látex blanco de un cuarto de galón","PIN-001"],["un thinner standard","PIN-004"],
  ["un tornillo autorroscante de 10","TOR-002"],["un candado de fierro","CER-003"],["un clavo de calamina de 3","CLA-003"],
  ["alambre galvanizado número 16","CLA-005"],["una llave francesa","GAS-001"],["un serrucho","HER-001"],["una silicona","TUB-008"],
];
// Inventario de Decor Huaranca (app principal, con sinónimos)
const SI2=[
  ["cinco bisagras rectas de 3 pulgadas","BIS-010"],["bisagra cangrejo curva","BIS-003"],["diez bisagras media curva","BIS-002"],
  ["cuatro bisagras cierre lento","BIS-004"],["una bisagra vaivén","BIS-005"],["una bisagra piano","BIS-006"],
  ["un par de correderas de 45","COR-045"],["corredera telescópica de 30","COR-030"],["corredera cierre lento","COR-145"],["riel z","COR-Z40"],
  ["un pistón de 60","PIS-060"],["dos pistones de 100","PIS-100"],["soporte cromado","SOP-CRO"],["cuatro escuadras de repisa","SOP-ESC"],
  ["soporte oculto","SOP-OCU"],["un ciento de tornillos 3.5 x 15","TOR-350"],["una caja de tornillo 4 por 50","TOR-450"],
  ["un ciento de tornillos confirmat","TOR-CON"],["una plancha de tapa tornillo capri","TAP-CAP"],["tres metros de tapacanto madera","TAP-MAD"],
  ["una cola sintética","COL-001"],["una silicona","SIL-280"],["seis jaladores de 96","JAL-096"],["jalador negro","JAL-NEG"],
  ["dos perillas","JAL-PER"],["diez pernos de un cuarto","PER-014"],["tuercas de tres octavos","TUE-038"],["cien arandelas","ARA-014"],
  ["veinte minifix","MIN-FIX"],["un tubo colgador","TUB-OVA"],["tubo redondo","TUB-RED"],["cuatro patas regulables","PAT-REG"],
  ["cuatro garruchas","GAR-002"],["una chapa de cajón","CHA-CAJ"],["dos imanes","CIE-IMA"],["un pestillo","PES-EMB"],["dos metros de riel de aluminio","RIE-ALU"],
];
const NO2=[
  ["bisagra recta de 4 pulgadas","BIS-010"],["un par de correderas de 60","COR-045"],["un pistón de 80","PIS-060"],["jalador de 192","JAL-096"],
  ["jalador dorado de 128","JAL-128"],["un ciento de tornillos 4 x 60","TOR-440"],["tapacanto negro","TAP-BLA"],["silicona negra","SIL-280"],
  ["una garrucha de 3 pulgadas","GAR-002"],["tubo cuadrado","TUB-RED"],["una chapa de baño","CHA-PUE"],["un pistón hidráulico","PIS-060"],
  ["corredera de cajón invisible","COR-045"],["tarugo de 10 milímetros","TAR-008"],["tuerca de 1/2","TUE-014"],
];
(async()=>{
  await new Promise(r=>srv.listen(0,r));const url="http://localhost:"+srv.address().port+"/n/prueba/index.html";
  const b=await chromium.launch();const pg=await (await b.newContext()).newPage();
  const errs=[];pg.on("pageerror",e=>errs.push(e.message));
  await pg.goto(url);await pg.waitForFunction(()=>typeof parseOrder==="function"&&typeof inv!=="undefined"&&inv.length>=60);
  const res=await pg.evaluate(([SI,NO])=>{const r=t=>{const l=parseOrder(t)[0];return l?{code:l.code,status:l.status,cands:l.cands}:{code:null,status:"none",cands:[]}};
    return {si:SI.map(([t,c])=>Object.assign({t,c},r(t))),no:NO.map(([t,c])=>Object.assign({t,c},r(t)))}},[SI,NO]);
  await pg.goto(url.replace("/n/prueba/index.html","/index.html"));await pg.waitForFunction(()=>typeof parseOrder==="function"&&typeof inv!=="undefined"&&inv.length>0);
  const res2=await pg.evaluate(([SI,NO])=>{const r=t=>{const l=parseOrder(t)[0];return l?{code:l.code,status:l.status,cands:l.cands}:{code:null,status:"none",cands:[]}};
    return {si:SI.map(([t,c])=>Object.assign({t,c},r(t))),no:NO.map(([t,c])=>Object.assign({t,c},r(t)))}},[SI2,NO2]);
  res.si.push(...res2.si);res.no.push(...res2.no);SI.push(...SI2);NO.push(...NO2);
  let malSi=0,malNo=0,dudaNo=0;
  res.si.forEach(x=>{const bien=x.status==="ok"&&x.code===x.c;if(!bien)malSi++;if(V||!bien)console.log((bien?"OK   ":"FALLA")+" reconoce  «"+x.t+"» → "+(x.code||"—")+" ("+x.status+")"+(bien?"":" esperaba "+x.c))});
  res.no.forEach(x=>{const bien=x.status!=="ok";if(!bien)malNo++;else if(x.code)dudaNo++;if(V||!bien)console.log((bien?"OK   ":"FALLA")+" no anota  «"+x.t+"» → "+(x.code||"—")+" ("+x.status+")"+(bien?"":" lo anotó como "+x.code))});
  console.log("\nEn inventario: "+(SI.length-malSi)+"/"+SI.length+" bien · No en inventario: "+(NO.length-malNo)+"/"+NO.length+" bien ("+dudaNo+" quedan como “¿es este?”)");
  if(errs.length)console.log("Errores JS:",errs);
  await b.close();srv.close();process.exit(malSi+malNo||errs.length?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
