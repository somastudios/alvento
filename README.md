# ALVENTO

Tienda y CRM de ALVENTO. Sitio estático sin framework: la raíz es la tienda y `/crm/` es el panel del equipo. Se publica solo con GitHub Pages desde `main`.

- Tienda: https://somastudios.github.io/alvento/
- CRM: https://somastudios.github.io/alvento/crm/ (con datos de ejemplo: `/crm/?muestra`)

## Cambiar algo

Precios, existencias, códigos, drops y textos de envío se cambian desde el CRM, sin tocar código.

Para cambiar el diseño se edita `fuente/` y se vuelve a armar:

```bash
npm install
npm run generar                      # escribe index.html, tienda/, fit/, crm/, js/ y css/
node pruebas/servidor.mjs 8080       # http://localhost:8080/alvento/
```

No edites `index.html`, `js/` ni `css/` a mano, el generador los sobrescribe.

| Carpeta | Qué hay |
| --- | --- |
| `fuente/tienda` | La tienda. `viento.js` es la simulación de aire y `escena.js` el motor WebGL2; todo lo demás los lee |
| `fuente/crm` | El CRM |
| `fuente/comun` | Lo que comparten: conexión a la base y utilidades |
| `herramientas` | Generador, recortes de las fotos y tarjetas para compartir |
| `sql` | Base de datos en orden (`00` a `03`) y su reversa (`99`, borra todo) |
| `pruebas` | Base, tienda, CRM, micrófono y medidas |

## Base de datos

El público no lee ni escribe tablas: entra por funciones que recalculan precio, descuento y existencia. El equipo entra con su cuenta y un código de activación de un solo uso; en la base solo vive su huella.

La llave que aparece en `fuente/comun/base.js` es la publicable de Supabase, está hecha para el navegador. Aquí no van llaves privadas, costos ni datos de clientes.

## Dominio propio

Las rutas son relativas, funciona igual en un dominio. Al tenerlo, arma con `SITIO=https://tudominio.com/ npm run generar` para que las vistas previas apunten bien.
