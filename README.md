# Pedido por Voz

App para tiendas de accesorios y ferretería: dictas el pedido por voz y obtienes la proforma con los precios del inventario. Incluye clientes, promociones por WhatsApp, caja y resumen de ventas.

Se instala en Android desde Chrome (menú ⋮ → "Instalar app") y funciona sin internet. Los datos se guardan solo en el teléfono; usa ⚙ → "Descargar respaldo" con frecuencia.

## Varios negocios

Cada negocio puede tener su propia app con su nombre, colores, logo e inventario, en `n/<negocio>/`, y sus datos quedan separados de los demás. Se configuran en `negocios/` y se generan con `python3 herramientas/generar.py`. Paso a paso en [negocios/LEEME.md](negocios/LEEME.md).

Pruebas: `node tests/regresion.js` (la app) y `node tests/negocios.js` (apps por negocio).
