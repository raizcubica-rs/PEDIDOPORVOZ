# Cómo agregar un negocio

Cada negocio tiene su propia app, con su nombre, colores, logo e inventario, en un enlace propio:

    https://raizcubica-rs.github.io/pedidoporvoz/n/<negocio>/

Los datos (ventas, clientes, inventario, proformas) se guardan en el celular **separados por negocio**: dos negocios en el mismo celular no se mezclan.

## Pasos

1. Copia la carpeta `negocios/_plantilla/` y ponle el nombre del negocio en minúsculas, sin tildes ni espacios. Ejemplo: `negocios/ferreteria-san-jose/`. Ese nombre va en el enlace.
2. Llena `negocio.json`:
   - `nombre`: como sale en la proforma.
   - `nombre_app`: nombre corto bajo el ícono del celular (máximo 12 letras se ven bien).
   - `color`: color principal del negocio, por ejemplo `#1f5fa8`. Si es muy claro (amarillo, celeste), la app lo oscurece un poco para que se lea.
   - `ruc`, `direccion`, `celular`, `dueno`, `ayudante`, `siguiente_proforma`: opcionales; el dueño puede cambiarlos luego desde ⚙.
   - `frase_ejemplo`: opcional, el pedido de ejemplo que se muestra en la demo. Si no la pones, se arma con los primeros productos.
3. Pon el logo como `logo.png` (mejor con fondo transparente) o `logo.jpg`. Con él se hacen el ícono de la app y el logo de la proforma.
4. Opcional: pon el inventario como `inventario.xlsx` (la plantilla de inventario llena) o `inventario.csv`. Si no hay, la app empieza con el inventario de muestra y el dueño lo importa después desde Inventario › Importar.
5. Genera las apps:

       pip install pillow openpyxl
       python3 herramientas/generar.py

   Se crea `n/<negocio>/`. No edites esa carpeta a mano: se vuelve a generar.
6. Prueba: `node tests/negocios.js`. Luego sube los cambios a `main` y en 1 o 2 minutos el enlace funciona.

## Cambiar algo de un negocio

Edita su carpeta en `negocios/`, vuelve a correr `python3 herramientas/generar.py` y sube los cambios. Los celulares reciben la versión nueva al abrir la app con internet. Sus datos no se tocan.

## Quitar un negocio

Borra su carpeta en `negocios/` y corre el generador: también borra `n/<negocio>/`. Avisa antes al dueño que descargue un respaldo (⚙ › Descargar respaldo).

## La app de la raíz

`https://raizcubica-rs.github.io/pedidoporvoz/` sigue siendo la app de siempre (Decor Huaranca y la demo), con sus datos donde estaban. `index.html` de la raíz es además la plantilla de todas las apps: un arreglo ahí llega a todos los negocios al volver a generar.

`n/index.html` lista los enlaces de todos los negocios. No está enlazada desde ningún lado.
