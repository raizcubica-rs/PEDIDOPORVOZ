# Pedido por Voz

App para tiendas de accesorios y ferretería: dictas el pedido por voz y obtienes la proforma con los precios del inventario. Incluye clientes, promociones por WhatsApp, caja y resumen de ventas.

Se instala en Android desde Chrome (menú ⋮ → "Instalar app") y funciona sin internet. Los datos se guardan solo en el teléfono; usa ⚙ → "Descargar respaldo" con frecuencia.

## Varios negocios

Cada negocio puede tener su propia app con su nombre, colores, logo e inventario, en `n/<negocio>/`, y sus datos quedan separados de los demás. Se configuran en `negocios/` y se generan con `python3 herramientas/generar.py`. Paso a paso en [negocios/LEEME.md](negocios/LEEME.md).

## Quién atiende

Al abrir la app se elige quién atiende. El dueño entra con su PIN y ve todo; hasta 3 vendedores entran con su nombre (y su PIN si el dueño les pone uno) y no ven costos, caja, reportes ni ajustes: solo sus propias ventas del día. La primera vez, una bienvenida de 3 pasos crea el PIN del dueño y un código de recuperación por si lo olvida. La sesión del dueño se cierra sola tras 5 minutos sin uso (se cambia en ⚙). Los PIN se guardan cifrados y no van en el respaldo. Es un candado del celular: frena a un vendedor o a un curioso, no a alguien con conocimientos técnicos.

## Reporte diario del dueño

En Resumen, el dueño abre un reporte de ayer u hoy: ventas, comparación con el día anterior y con el mismo día de la semana pasada, cobros, ventas por vendedor, caja, lo más vendido, stock bajo, pedidos por entregar y 3 consejos calculados con reglas a partir de sus datos (sin IA). "Enviar a mi WhatsApp" abre su chat con el texto listo (número en ⚙).

El aviso de las 7 AM va en capas: con la app abierta o en segundo plano, un temporizador; con la app cerrada, el service worker cuando Chrome lo despierta (Periodic Background Sync, solo Android con la app instalada, sin hora exacta); al entrar el dueño después de las 7 AM, el reporte se abre solo si no lo vio; y opcionalmente un recordatorio diario en Google Calendar. Un aviso exacto con la app cerrada necesita un servidor (fase B).

## Arranque sin carga

El negocio no necesita contar ni cargar su inventario antes de empezar:

- **Crear al vender:** si se dicta un producto que no existe con su precio ("una llave stilson de 14 a 45"), un toque lo crea. Su stock queda "sin contar" y no genera avisos de stock bajo.
- **Inventario Express** (solo dueño): recorrido por la tienda dictando "40 tubos PVC de media a 3.50". Crea o actualiza productos en la categoría del pasillo.
- **Conteo rápido:** se cuenta una categoría por vez, por voz o escribiendo. El reporte diario sugiere qué categoría contar.

**Marcas:** desde la ficha de un producto, "Duplicar con otra marca" crea una copia con otra marca y precio. Si se dicta sin marca, el pedido pregunta cuál; si se dice la marca, la toma directo.

**Precio por mayor:** en la ficha del producto, precio por mayor y "desde" cuántas unidades. Se aplica solo al llegar a esa cantidad, siempre con clientes marcados como mayoristas, o en todo el pedido si el dueño marca "Venta por mayor" (o lo dicta). El dueño puede poner un precio especial a una línea. El reporte separa lo vendido por mayor y los descuentos.

**Proveedores** (solo dueño, desde Inventario): lista con llamar y WhatsApp; cada producto puede tener uno o varios proveedores con su precio de compra (el primero es el principal), lo que da el margen por producto y la ganancia estimada en el reporte; pedido para reponer agrupado por proveedor y enviado por WhatsApp; entradas de mercadería por voz que suben el stock, guardan el costo y llevan la deuda con cada proveedor.

**Datos de ejemplo:** un celular nuevo muestra ventas, clientes y un pedido de ejemplo (marcados “Ventas de ejemplo”). El dueño los quita con “Quitar” en Resumen o en ⚙ → “Quitar datos de ejemplo”; desde ahí la app queda solo con datos reales, aunque se cierre, Nunca toca ventas ni clientes reales.

**App limpia para clientes nuevos (Stockia.pe):** `https://raizcubica-rs.github.io/PEDIDOPORVOZ/n/app/` se instala como **Stockia.pe**, con su logo y arranca vacía: sin inventario de muestra, sin proforma, ventas ni clientes de ejemplo. El dueño pone su nombre, logo y color en ⚙. **Empezar de cero** (⚙, solo dueño) borra todo el celular y deja la app vacía; con datos reales pide el PIN y escribir BORRAR.

**Prueba gratis de 24 horas y licencias:** `https://raizcubica-rs.github.io/PEDIDOPORVOZ/n/prueba/` se instala como **Stockia.pe** y arranca con 60 productos de ferretería (con precio por mayor), ventas, clientes y un pedido de ejemplo ya dictado, sin PIN. Una barra muestra las horas que quedan. A las 24 horas la app se tapa hasta que se active con una **licencia**; los datos no se borran.

- Cada celular tiene un **código de celular** (8 letras, ej. `K7Q2-M9XA`) que se ve en la pantalla de activación. El dueño elige un paquete de un solo pago, sin mensualidad: instalación + 3 meses S/149.90, instalación + 6 meses S/219.90 o 12 meses S/319.90 (renovaciones: 3 meses S/69.90, 6 meses S/129.90, 12 meses S/249.90), y pide su código por WhatsApp (925 463 731) con todo eso escrito.
- La licencia (`STK1.…`) se crea en `crm/licencias.html` (botón “Crear licencia” en Visitas Stockia) y se firma con una clave privada ECDSA P-256 que vive solo en el celular del vendedor; la app solo tiene la clave pública. Sirve para un solo celular y dice plan, meses y fecha de vencimiento. Se pega en la app o se toca el enlace `…/n/prueba/#licencia=STK1.…` (en iPhone, pegar dentro de la app).
- 7 días antes de vencer, la barra avisa y ofrece Renovar; al vencer, la app se tapa hasta pegar un código nuevo. Atrasar la hora del celular no alarga el plan.
- Límites: todo vive en el celular. Si se borran los datos del navegador, la app vuelve a empezar vacía y con otro código de celular. Quien tenga la clave privada puede crear licencias: no va en el repositorio.
- Precios y textos en `negocios/prueba/negocio.json` (`"prueba"`: horas, wa, paquetes, promo opcional, licencia). Si se cambian los paquetes, también en `PAQUETES` de `crm/licencias.html`.

**Yape:** al registrar una venta o cobrar un saldo con Yape, la app pide la foto de la pantalla del Yape, la guarda y abre Compartir con la foto y los datos para enviarla al grupo de WhatsApp (WhatsApp no deja enviar solo a un grupo: se elige el grupo y se toca Enviar). Se apaga en ⚙.

Los nombres comerciales están en la constante `NOMBRES` de `index.html`.

Pruebas: `node tests/regresion.js` (la app), `node tests/negocios.js` (apps por negocio), `node tests/acceso.js` (dueño y vendedores), `node tests/reporte.js` (reporte y aviso), `node tests/borrar.js` (borrar datos), `node tests/carga.js` (arranque sin carga), `node tests/marcas.js` (marcas), `node tests/mayor.js` (precio por mayor) `node tests/proveedores.js` (proveedores) `node tests/demo.js` (quitar datos de ejemplo) y `node tests/limpio.js` (app limpia, color, Yape, pasar datos) `node tests/importar-pdf.js` (importar inventario en PDF) y `node tests/prueba.js` (prueba de 24 horas) y `node tests/coincidencias.js` (que lo dictado no se confunda con otro producto: otro tipo, medida o marca queda en amarillo).

**Importar inventario en PDF:** si el PDF es una tabla con encabezados (Código, Producto, Categoría, Tipo, Se vende por, Marca, Precio, Precio por mayor, Mayor desde, Stock), cada columna se lee por su posición; si no tiene encabezados, se lee línea por línea (nombre y precio). `tests/inventario-ejemplo.pdf` es un inventario de ejemplo de ferretería con 60 artículos.
