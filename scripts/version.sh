#!/bin/sh
# Ejecutar antes de cada commit que cambie la web: fuerza a los navegadores a recargar
# (incluidos todos los módulos de Monkey: cada import lleva ?v=, así nunca se mezclan archivos de versiones distintas).
cd "$(dirname "$0")/.." && V=$(date +%s) && echo $V > version.txt && sed -i -e "s/const APPV='[0-9]*'/const APPV='$V'/" -e "s/monkey\/monkey\.css?v=[0-9]*/monkey\/monkey.css?v=$V/" -e "s/\(src=\"[a-z]*\.js\)?v=[0-9]*\"/\1?v=$V\"/g" -e "s#import('\./monkey/main\.js\(?v=[0-9]*\)\{0,1\}')#import('./monkey/main.js?v=$V')#" index.html
sed -i "s/viaje\.js?v=[0-9]*/viaje.js?v=$V/" cambios-temario.html privacidad.html
sed -i -E -e "s#(from '\./[a-z0-9-]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" -e "s#(import\('\./[a-z0-9-]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" -e "s#(new URL\('\./[a-z0-9-]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" monkey/*.js test-pantalla.js
