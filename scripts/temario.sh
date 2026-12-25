#!/bin/sh
# Descifra el temario (carpeta temario/, cifrado con AES-256) en una carpeta local que NO se sube al repo.
# Uso: TEMARIO_CLAVE='la clave' sh scripts/temario.sh [texto|pdf|todo] [destino]
#   texto (por defecto): un .txt por manual con marcas «=== Página N del PDF ===» (para buscar con grep).
#   Destino por defecto: /tmp/temario  (NUNCA dentro del repo: el repo es público).
# Para cifrar un manual nuevo: TEMARIO_CLAVE=... sh scripts/temario.sh cifrar "Bloque II - Tema NN - Título.pdf"
# Mazos de tarjetas, con su propia clave (19/12: la del temario la tienen los usuarios; esta, solo Pedro y GitHub):
# Viven en mazos/ del repo privado test-bombero-datos (25/12), nunca en este: en GitHub, en .datos/; en el ordenador, clonado al lado.
#   MAZOS_CLAVE=... sh scripts/temario.sh mazo "/ruta/<Tema> α.apkg"  (cifra en mazos/ del repo privado)
#   MAZOS_CLAVE=... sh scripts/temario.sh mazos /tmp/mazos       (los descifra fuera del repo)
set -e
cd "$(dirname "$0")/.."
D=../test-bombero-datos; [ -d .datos ] && D=.datos
QUE=${1:-texto}; DEST=${2:-/tmp/temario}
case "$QUE" in mazo|mazos) [ -n "$MAZOS_CLAVE" ] || { echo "Falta MAZOS_CLAVE"; exit 1; };; *) [ -n "$TEMARIO_CLAVE" ] || { echo "Falta TEMARIO_CLAVE"; exit 1; };; esac
if [ "$QUE" = cifrar ]; then
  f="$2"; n=$(basename "$f" .pdf)
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:TEMARIO_CLAVE -in "$f" -out "temario/pdf/$n.pdf.enc"
  pdftotext -enc UTF-8 "$f" - | python3 -c "import sys;p=sys.stdin.read().split('\f');p=p[:-1] if p and not p[-1].strip() else p;sys.stdout.write(''.join(f'\n=== Página {i} del PDF ===\n{x}' for i,x in enumerate(p,1)))" > "/tmp/$n.txt"
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:TEMARIO_CLAVE -in "/tmp/$n.txt" -out "temario/texto/$n.txt.enc"
  rm -f "/tmp/$n.txt"; echo "Cifrado: $n (añádelo a temario/indice.json y a tandas/TEMARIO_BASES.md)"; exit 0
fi
if [ "$QUE" = mazo ]; then
  f="$2"; n=$(basename "$f")
  [ -d "$D" ] || { echo "Falta el repo privado test-bombero-datos al lado de este"; exit 1; }
  mkdir -p "$D/mazos"
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:MAZOS_CLAVE -in "$f" -out "$D/mazos/$n.enc"
  echo "Cifrado: $D/mazos/$n.enc (actualiza su entrada en temario/mazos/indice.json)"; exit 0
fi
[ "$QUE" = mazos ] && DEST=${2:-/tmp/mazos}
case "$DEST" in "$(pwd)"*) echo "El destino no puede estar dentro del repo"; exit 1;; esac
mkdir -p "$DEST"
for sub in texto pdf mazos; do
  [ "$QUE" = "$sub" ] || { [ "$QUE" = todo ] && [ "$sub" != mazos ]; } || continue
  o=temario/$sub; [ "$sub" = mazos ] && o=$D/mazos
  for f in "$o"/*.enc; do
    [ -f "$f" ] || { echo "No hay archivos en $o"; exit 1; }
    n=$(basename "$f" .enc)
    k=TEMARIO_CLAVE; [ "$sub" = mazos ] && k=MAZOS_CLAVE
    openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:$k -in "$f" -out "$DEST/$n"
  done
done
echo "Temario descifrado en $DEST ($(ls "$DEST" | wc -l) archivos)"
