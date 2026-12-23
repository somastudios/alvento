# El taller 3D

Las prendas salen de un patrón de costura en centímetros, se cosen y se dejan caer con un simulador de tela, y Blender pone la luz.
El corte es más amplio que la talla M real: sirve para mostrar la prenda, no para medirla.

| Paso | Qué hace | Qué deja |
|---|---|---|
| `simula.sh` | Cose las piezas y mueve la tela | `sim/*.pkl` |
| `prendas.sh` | Prepara las prendas que se giran con el dedo | `peli/hoodie.*`, `peli/pants.*`, `estudio.json` |
| `renderiza.sh 4` | Renderiza lo que diga `fila.txt` (ver `fila.ejemplo.txt`) | `final/<película>/*.png` |
| `empaqueta.sh <película>` | Pasa una película a video para la página | `peli/camina-*`, `peli/manta-*` |

- `patron.py` tiene las medidas y las piezas, `detalles.py` las costuras, los cordones y los estampados, `escena.py` las luces y las telas.
- `tela.py` es el simulador, `vestir.py` cose y acomoda, `capucha.py` y `posa*.py` dan la pose.
- `medio.py` calcula la figura intermedia para que la tela se enrolle al armarse, sin aplastarse.
