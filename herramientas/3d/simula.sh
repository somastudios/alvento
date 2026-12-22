#!/bin/bash
# Simula todas las telas y deja sim/*.pkl. Tarda cerca de una hora con cuatro núcleos.
# Antes: python3 -m venv v && . v/bin/activate && pip install bpy numpy numba scipy opencv-python-headless pillow shapely
cd "$(dirname "$0")"; mkdir -p sim log
python3 peli_camina.py hoodie 430 sim/camina_h & python3 peli_camina.py pants 430 sim/camina_p & wait
python3 peli_quieta.py hoodie quieta_h 36 150 'cabeza=1.,cadera=5.,brazo=20.,brazoD=24.,codo=16.,codoD=30.,frenteI=2.,frenteD=4.,torso=5.' &
python3 peli_quieta.py pants quieta_p 36 150 'piernas=5.,pasoI=5.,pasoD=-4.,rodI=7.,rodD=3.' & wait
python3 peli_cose.py & python3 peli_tiende.py & python3 peli_bandera.py & wait
python3 peli_manta.py h 1.7 manta_h & python3 peli_manta.py v 1.75 manta_v & wait
