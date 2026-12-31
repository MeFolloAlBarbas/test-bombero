#!/bin/sh
# Lo ejecuta GitHub al publicar (.github/workflows/web.yml), sobre la copia que se sube: fuerza a los navegadores a recargar
# (incluidos todos los módulos de Monkey: cada import lleva ?v=, así nunca se mezclan archivos de versiones distintas).
# En el repo la versión es siempre 1 y no se toca: antes cada chat la escribía en más de 20 archivos y chocaban al publicar (23/12/2026).
cd "$(dirname "$0")/.." && V=${1:-$(date +%s)} && echo $V > version.txt && sed -i -e "s/const APPV='[0-9]*'/const APPV='$V'/" -e "s/monkey\/monkey\.css?v=[0-9]*/monkey\/monkey.css?v=$V/" -e "s/\(src=\"[a-z]*\.js\)?v=[0-9]*\"/\1?v=$V\"/g" -e "s#import('\./monkey/main\.js\(?v=[0-9]*\)\{0,1\}')#import('./monkey/main.js?v=$V')#" index.html
sed -i "s/viaje\.js?v=[0-9]*/viaje.js?v=$V/" cambios-temario.html cambios-comunidad.html privacidad.html
sed -i -E -e "s#((from|import) '\.\.?/[a-z0-9-]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" -e "s#(import\('\./[a-z0-9-]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" -e "s#(new URL\('\./[a-z0-9-]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" monkey/*.js test-pantalla.js duelo-pantalla.js hacienda-pantalla.js desempate-bcm.js racha-pantalla.js viga-pantalla.js psico-mueve.js
