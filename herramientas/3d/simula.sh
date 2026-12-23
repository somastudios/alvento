#!/bin/bash
# Simula las telas que usa la página y deja sim/*.pkl. Tarda cerca de una hora con cuatro núcleos.
# Antes: python3 -m venv v && . v/bin/activate && pip install bpy numpy numba scipy opencv-python-headless pillow shapely
cd "$(dirname "$0")"; mkdir -p sim log muestra
# la portada: caminan contra el viento
python3 peli_anda.py hoodie 370 sim/camina_h & python3 peli_anda.py pants 370 sim/camina_p 'flex=36.' & wait
python3 verdentro.py sim/camina_h.pkl sim/camina_p.pkl # el pants no debe atravesar el hoodie
# las prendas vivas: flotan con brisa y saben cómo responden al girarlas
python3 flota.py flota_h 75 "abierta=1,cabeza=.8,cadera=4,plano=1.35,brazos=.62,ancho=1.05,A=25.,h=1.25,lado_r=3.2,gira=-10.,banda=6.6,frenteI=9,frenteD=3,brazo=34,brazoD=31,codo=34,codoD=24,flex=9.,junta=12.5,pres=0.,z=87.5,tuerce=40.,frente=3.6" &
python3 posa_p.py flota_p "piernas=5.,pasoI=7.,pasoD=-4.,rodI=12.,rodD=4.,flex=11.,sube=2.8,A=8.3,B=8.1,tuerce=6.,frente=1.7" 75 & wait
# la intro
python3 peli_manta.py h 1.7 manta_h & python3 peli_manta.py v 1.75 manta_v & wait
