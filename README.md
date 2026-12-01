# Pedido por Voz

App para tiendas de accesorios y ferretería: dictas el pedido por voz y obtienes la proforma con los precios del inventario. Incluye clientes, promociones por WhatsApp, caja y resumen de ventas.

Se instala en Android desde Chrome (menú ⋮ → "Instalar app") y funciona sin internet. Los datos se guardan solo en el teléfono; usa ⚙ → "Descargar respaldo" con frecuencia.

## Varios negocios

Cada negocio puede tener su propia app con su nombre, colores, logo e inventario, en `n/<negocio>/`, y sus datos quedan separados de los demás. Se configuran en `negocios/` y se generan con `python3 herramientas/generar.py`. Paso a paso en [negocios/LEEME.md](negocios/LEEME.md).

## Quién atiende

Al abrir la app se elige quién atiende. El dueño entra con su PIN y ve todo; hasta 3 vendedores entran con su nombre (y su PIN si el dueño les pone uno) y no ven costos, caja, reportes ni ajustes: solo sus propias ventas del día. La primera vez, una bienvenida de 3 pasos crea el PIN del dueño y un código de recuperación por si lo olvida. La sesión del dueño se cierra sola tras 5 minutos sin uso (se cambia en ⚙). Los PIN se guardan cifrados y no van en el respaldo. Es un candado del celular: frena a un vendedor o a un curioso, no a alguien con conocimientos técnicos.

Pruebas: `node tests/regresion.js` (la app), `node tests/negocios.js` (apps por negocio) y `node tests/acceso.js` (dueño y vendedores).
