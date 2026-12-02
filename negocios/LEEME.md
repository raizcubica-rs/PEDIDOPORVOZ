# Cómo agregar un negocio

Cada negocio tiene su propia app, con su nombre, colores, logo e inventario, en un enlace propio:

    https://raizcubica-rs.github.io/pedidoporvoz/n/<negocio>/

Los datos (ventas, clientes, inventario, proformas) se guardan en el celular **separados por negocio**: dos negocios en el mismo celular no se mezclan.

## Lo mínimo: solo el nombre

Si todavía no tienes el logo ni los colores, basta con esto en `negocios/<negocio>/negocio.json`:

    { "nombre": "Comercial San José" }

La app sale con un color provisional y un logo con las iniciales (SJ). Cuando llegue lo real, agregas `logo.png` y `"color"`, vuelves a generar y subes: el celular recibe el logo, el color y el nombre nuevos y **conserva todas sus ventas, clientes e inventario**. Lo que el dueño haya cambiado desde ⚙ se respeta, salvo los datos que tú cambies en `negocio.json`.

## Pasos

1. Copia la carpeta `negocios/_plantilla/` y ponle el nombre del negocio en minúsculas, sin tildes ni espacios. Ejemplo: `negocios/ferreteria-san-jose/`. Ese nombre va en el enlace.
2. Llena `negocio.json`:
   - `nombre`: como sale en la proforma.
   - `nombre_app`: nombre corto bajo el ícono del celular (máximo 12 letras se ven bien).
   - `color`: opcional, color principal del negocio, por ejemplo `#1f5fa8`. Si falta, se usa uno provisional. Si es muy claro (amarillo, celeste), la app lo oscurece un poco para que se lea.
   - `ruc`, `direccion`, `celular`, `dueno`, `siguiente_proforma`: opcionales; el dueño puede cambiarlos luego desde ⚙. Los vendedores (hasta 3) y los PIN los crea el dueño en la app, no aquí (`ayudante` ya no se usa).
   - `frase_ejemplo`: opcional, el pedido de ejemplo que se muestra en la demo. Si no la pones, se arma con los primeros productos.
3. Opcional: pon el logo como `logo.png` (mejor con fondo transparente) o `logo.jpg`. Con él se hacen el ícono de la app y el logo de la proforma. Si falta, se usan las iniciales.
4. Opcional: pon el inventario como `inventario.xlsx` (la plantilla de inventario llena) o `inventario.csv`. Si no hay, la app empieza con el inventario de muestra y el dueño lo importa después desde Inventario › Importar.
5. Genera las apps:

       pip install pillow openpyxl
       python3 herramientas/generar.py

   Se crea `n/<negocio>/`. No edites esa carpeta a mano: se vuelve a generar.
6. Prueba: `node tests/negocios.js`. Luego sube los cambios a `main` y en 1 o 2 minutos el enlace funciona.

## Cambiar algo de un negocio

**No cambies el nombre de la carpeta** de un negocio que ya usa la app: es su enlace y la llave de sus datos en el celular. Cambia el `nombre` dentro de `negocio.json`, que sí se puede.

Edita su carpeta en `negocios/`, vuelve a correr `python3 herramientas/generar.py` y sube los cambios. Los celulares reciben la versión nueva al abrir la app con internet. Sus datos no se tocan.

## Quitar un negocio

Borra su carpeta en `negocios/` y corre el generador: también borra `n/<negocio>/`. Avisa antes al dueño que descargue un respaldo (⚙ › Descargar respaldo).

## App limpia, ícono propio y versión fija

- `"limpio": true` en `negocio.json`: la app arranca sin inventario de muestra, sin ejemplos y sin logo en la proforma. Es lo que usa `negocios/app/` (la app genérica `n/app/` para instalar en celulares nuevos).
- `icono.png` (cuadrado, 1024 px): ícono de la app sin tocar el logo de la proforma.
- `icono-maskable.png` (opcional, 1024 px): ícono adaptable de Android (logo dentro del 50 % central).
- `"marca_app": "Stockia.pe"`: nombre de la app al instalarla, en el título, el encabezado y la bienvenida (lo usa `negocios/app/`).
- `"version"`: número de versión que se ve al final de ⚙.
- `"version_fija": true`: `python3 herramientas/generar.py` (sin nombre) no toca la app de ese negocio. Para actualizarla: `python3 herramientas/generar.py <negocio>`. La versión se ve al final de ⚙.
- Pasar de la app genérica a la propia: cuando un cliente se afilia, crea su carpeta (nombre, logo, color) y genera. Al abrir su enlace en el mismo celular, la bienvenida ofrece **Traer mis datos** de la app de prueba (ventas, productos, clientes). La app de prueba no se borra.

## Prueba gratis de 24 horas

`negocios/prueba/` genera `n/prueba/`: inventario de ejemplo (`inventario.csv`, con precio por mayor), ejemplos, sin PIN y con un contador. Lo que se cambia en `"prueba"` de su `negocio.json`:

- `horas`: duración (24).
- `wa`: WhatsApp para activar, con 51 delante (`51925463731`).
- `paquetes` (meses, precio, renovacion): paquetes de un solo pago. `precio` es la primera vez (“Instalación + N meses”); `renovacion`, cuando el celular ya tuvo licencia. Deben coincidir con `PAQUETES` de `crm/licencias.html`.
- `promo`: texto opcional bajo el precio.
- `licencia`: clave pública (x, y) con la que la app comprueba los códigos. Cambiarla invalida todas las licencias.
- `nombre_instalada`: nombre bajo el ícono (`Stockia.pe`).

Para cambiar precios, edita `paquetes` y vuelve a generar. El dueño activa pegando la licencia en la misma app (ver README). También puede pasar sus datos a `n/app/` o a su app propia con **Traer mis datos**.

## La app de la raíz

`https://raizcubica-rs.github.io/pedidoporvoz/` sigue siendo la app de siempre (Decor Huaranca y la demo), con sus datos donde estaban. `index.html` de la raíz es además la plantilla de todas las apps: un arreglo ahí llega a todos los negocios al volver a generar.

`n/index.html` lista los enlaces de todos los negocios. No está enlazada desde ningún lado.
