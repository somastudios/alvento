# Alvento

Tienda y CRM de Alvento. Sitio estático sin framework: la raíz es la tienda y `/crm/` es el panel del equipo. Se publica solo con GitHub Pages desde `main`.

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
| `fuente/tienda` | La tienda. `tela.js` dibuja la ropa, `visor.js` la gira, `armado.js` la cose e `intro.js` abre la página |
| `fuente/crm` | El CRM |
| `fuente/comun` | Lo que comparten: conexión a la base, la marca y utilidades |
| `peli` | Las prendas 3D, las películas y sus fotos fijas, listas para la web |
| `herramientas` | El generador, las tarjetas para compartir y el taller 3D |
| `sql` | Base de datos en orden (`00` a `03`) y su reversa (`99`, borra todo) |
| `pruebas` | Base, tienda, CRM, micrófono, medidas y pulido |

## Ver la tienda en otro estado

La página cambia sola según el estado del drop en la base. Para verla de otra forma sin tocar nada:

- `?ver=proximo`, `?ver=abierto` o `?ver=cerrado` enseñan cada estado.
- `?diagnostico` dice qué puede y qué no puede ese teléfono, sirve para mandar una captura si algo no se ve.

## La ropa en 3D

El hoodie y el pants son patrones de costura en centímetros, cosidos por una simulación de tela. El 3D es más amplio que la talla M real: enseña la prenda, no la mide.

- **Prendas vivas:** se dibujan al momento en la tarjeta gráfica, con la luz ya calculada en Blender. Cada una son tres archivos: `hoodie.malla`, `hoodie-luz.webp` y `hoodie-marca.webp`. Los dos colores salen de la misma malla, por eso al cambiarlos no se mueve nada.
- **Películas:** la intro (`manta-*.mp4`) y la portada (`camina-*.mp4`) sí están renderizadas cuadro por cuadro. El video trae el color y la transparencia juntos, y `cinta.js` los separa.
- **Fotos fijas:** `giro-*`, `fit-*` y `cosido*` son lo que se ve mientras carga el 3D, o si el teléfono no puede con él.

`ritmo.js` cuida que la ropa vaya fluida: si los cuadros tardan, baja la nitidez antes que la velocidad.

Si falta una prenda o una película, el generador quita su sección y la página sigue funcionando. Para esconder una a propósito: `SIN=hoodie.malla npm run generar`.

Para volver a hacerlas desde cero está `herramientas/3d/LEEME.md`. Después de cambiar una prenda, un encuadre o un color:

```bash
node herramientas/carteles.mjs       # las fotos fijas
npm run generar
node herramientas/tarjetas.cjs       # las imágenes al compartir, con el sitio en el 8080
```

El wordmark (`logo.py`) está trazado sobre la foto del relieve. La firma del pants (`firma.json`) sale de Pinyon Script, una letra de licencia libre muy parecida a la bordada: si aparece el vector original, se cambia en ese archivo.

## Base de datos

El público no lee ni escribe tablas: entra por funciones que recalculan precio, descuento y existencia. El equipo entra con su cuenta y un código de activación de un solo uso; en la base solo vive su huella.

La llave que aparece en `fuente/comun/base.js` es la publicable de Supabase, está hecha para el navegador. Aquí no van llaves privadas, costos ni datos de clientes.

## Pruebas

El ajuste de nitidez se prueba solo, con siete teléfonos simulados:

```bash
node pruebas/ritmo.mjs
```

Las demás, y las fotos fijas, abren un navegador: `npm install --no-save playwright && npx playwright install chromium`. Con el sitio en el 8080:

```bash
node pruebas/condiciones.cjs         # intro y ropa con mal internet, ahorro de datos, sin WebGL
```

Y con un Postgres y la API local (`pruebas/base-local.sh` y `pruebas/api.mjs` dicen cómo), para no tocar nunca la base real:

```bash
node pruebas/sql.mjs                 # permisos y reglas de la base
node pruebas/tienda.cjs carpeta      # compra, avisos, apertura, sin red, teclado, enlaces
node pruebas/crm.cjs carpeta         # el equipo de punta a punta
node pruebas/microfono.cjs           # soplarle al fit
node pruebas/pulido.cjs              # contraste, letra tapada, alineación, tamaños, saltos y peso
```

## Dominio propio

Las rutas son relativas, funciona igual en un dominio. Al tenerlo, arma con `SITIO=https://tudominio.com/ npm run generar` para que las vistas previas apunten bien.
