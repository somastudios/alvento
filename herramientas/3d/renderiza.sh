#!/bin/bash
# Atiende fila.txt: "película parte/partes escala muestras". Se puede reordenar mientras corre. uso: renderiza.sh trabajadores
cd "$(dirname "$0")"; mkdir -p log final; touch fila.txt; renice -n 15 -p $$ > /dev/null
toma(){ exec 9>fila.cerrojo; flock 9; J=$(head -n1 fila.txt); [ -n "$J" ] && { tail -n +2 fila.txt > fila.tmp; cat fila.tmp > fila.txt; }; flock -u 9; exec 9>&-; }
uno(){ while :; do toma; if [ -z "$J" ]; then sleep 5; continue; fi; set -- $J; [ "$1" = fin ] && return; HILOS=1 ESC=$3 MUESTRAS=$4 SAL=final python3 peliculas.py $1 $2 > log/f_$1_${2%/*}.txt 2>&1; echo "$(date +%H:%M) $1 $2 $?" >> log/final.txt; done; }
for w in $(seq $1); do uno & done; wait
