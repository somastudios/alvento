#!/bin/bash
# De la simulación a las prendas vivas de la página: malla ligera, luz horneada en 12 ángulos y un archivo por prenda.
# Tarda cerca de 10 minutos con cuatro núcleos. Después: node herramientas/carteles.mjs && node herramientas/generar.mjs
cd "$(dirname "$0")"; mkdir -p web horno log cuadros; D=../../peli
for q in hoodie:h pants:p; do n=${q%%:*}; l=${q##*:}
  python3 exporta.py $n sim/flota_$l.pkl web/$l.pkl || exit 1
  for p in 0 1 2 3; do HILOS=1 PC=3 MUESTRAS=28 python3 hornea.py web/$l.pkl horno/$l $p/4 > log/horno_${l}_$p.txt 2>&1 & done; wait
  python3 empaqueta.py $n web/$l.pkl horno/$l $D || exit 1
done
python3 curva_agx.py && python3 estudio_web.py # solo si cambian las luces de escena.py
