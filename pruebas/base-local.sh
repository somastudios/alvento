#!/bin/bash
# Crea una base limpia con todo el SQL. Uso: PGHOST=/tmp PGPORT=5499 PGUSER=postgres bash pruebas/base-local.sh nombre
set -e
cd "$(dirname "$0")/.."
psql -q -d postgres -c "drop database if exists $1 with (force)" -c "create database $1" 2>/dev/null
for f in pruebas/supabase-local.sql sql/00-base.sql sql/01-tablas.sql sql/02-funciones.sql sql/03-datos.sql; do psql -q -v ON_ERROR_STOP=1 -1 -d "$1" -f "$f"; done
