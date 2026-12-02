#!/bin/sh
# Ejecutar antes de cada commit que cambie la web: fuerza a los navegadores a recargar
cd "$(dirname "$0")/.." && V=$(date +%s) && echo $V > version.txt && sed -i -e "s/const APPV='[0-9]*'/const APPV='$V'/" -e "s/monkey\/monkey\.css?v=[0-9]*/monkey\/monkey.css?v=$V/" index.html
