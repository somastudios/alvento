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
| `fuente/tienda` | La tienda. `peli.js` reproduce las películas y lo demás se apoya en él |
| `fuente/crm` | El CRM |
| `fuente/comun` | Lo que comparten: conexión a la base, la marca y utilidades |
| `peli` | Las películas ya renderizadas, listas para la web |
| `herramientas` | El generador, las tarjetas para compartir y el taller 3D |
| `sql` | Base de datos en orden (`00` a `03`) y su reversa (`99`, borra todo) |
| `pruebas` | Base, tienda, CRM, micrófono, medidas y pulido |

## Las películas

Las prendas de la página no son fotos animadas: son patrones de costura en centímetros, cosidos por una simulación de tela y renderizados cuadro por cuadro en Blender. Todo está en `herramientas/3d`.

1. `patron.py` corta las piezas del hoodie y del pants con las medidas de la talla M.
2. `tela.py` y `manta.py` son la física. Los `peli_*.py` simulan cada escena.
3. `peliculas.py escena parte/partes` renderiza sus cuadros con transparencia.
4. `empaca.py` los convierte en lo que carga la página.

El wordmark (`logo.py`) está trazado sobre la foto del relieve. La firma del pants (`firma.json`) sale de Pinyon Script, una letra de licencia libre muy parecida a la bordada: si aparece el vector original, se cambia en ese archivo.

Hay dos formatos. Los que corren solos (`.mp4`) traen el color arriba y la transparencia abajo, un shader los junta. Los que mueve el dedo o el scroll (`.bin`) son un solo archivo con todos los cuadros en WebP: primero llegan salteados, para que se puedan usar mientras baja el resto.

Cuando una prenda deja de girar, `peli/alta` pone encima la misma vista en alta: por eso siempre se detiene en una de ocho posiciones.

Si falta una película, el generador quita su sección y la página sigue funcionando. Para esconder una a propósito: `SIN=cosido,tendedero npm run generar`.

Para volver a hacerlas desde cero, dentro de `herramientas/3d` (con cuatro núcleos son unas cuatro horas):

```bash
./simula.sh                          # las telas, quedan en sim/
cp fila.ejemplo.txt fila.txt && ./renderiza.sh 4
python3 revisa.py final/manta_h      # cuadros dañados, tirones, parpadeo
./empaqueta.sh manta_h               # y así con cada una, quedan en peli/
```

## Base de datos

El público no lee ni escribe tablas: entra por funciones que recalculan precio, descuento y existencia. El equipo entra con su cuenta y un código de activación de un solo uso; en la base solo vive su huella.

La llave que aparece en `fuente/comun/base.js` es la publicable de Supabase, está hecha para el navegador. Aquí no van llaves privadas, costos ni datos de clientes.

## Pruebas

Con el sitio en el 8080 y una API local en el 8090 (`pruebas/api.mjs`):

```bash
node pruebas/tienda.cjs carpeta      # compra completa, sin red, sin WebGL, teclado, regalos
node pruebas/crm.cjs carpeta         # el equipo de punta a punta
node pruebas/pulido.cjs              # contraste, letra tapada, alineación, tamaños, saltos y peso
```

## Dominio propio

Las rutas son relativas, funciona igual en un dominio. Al tenerlo, arma con `SITIO=https://tudominio.com/ npm run generar` para que las vistas previas apunten bien.
