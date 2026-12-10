#!/usr/bin/env python3
"""Prepara el encargo de un escritor: todo lo que necesita en un solo fichero (fuera del repo).

Uso: python3 scripts/encargo.py "<parte del nombre del manual>" "<páginas, p. ej. 17-30,33>" <salida.md> [dir_temario]

El fichero de salida lleva: nombre exacto del manual, una pregunta de ejemplo (formato de t, f, src), los datos YA
preguntados de ese manual (id, página, tq → ta) y el texto de las páginas pedidas. Así el escritor no tiene que
buscar en preguntas.json ni hacer grep por el manual. La salida contiene texto del temario: NUNCA dentro del repo.
"""
import glob, json, os, re, sys

if len(sys.argv) < 4:
    sys.exit(__doc__)
parte, paginas, salida = sys.argv[1], sys.argv[2], sys.argv[3]
tdir = sys.argv[4] if len(sys.argv) > 4 else '/tmp/temario'
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if os.path.abspath(salida).startswith(raiz + os.sep):
    sys.exit('La salida no puede estar dentro del repo (lleva texto del temario).')

cands = [f for f in glob.glob(os.path.join(tdir, '*.txt')) if parte.lower() in os.path.basename(f).lower()]
if len(cands) != 1:
    sys.exit('Manual ambiguo o no encontrado: %s' % [os.path.basename(c) for c in cands])
fich = cands[0]
manual = os.path.basename(fich)[:-4]

pags = set()
for trozo in paginas.split(','):
    trozo = trozo.strip()
    if not trozo:
        continue
    if '-' in trozo:
        a, b = trozo.split('-')
        pags.update(range(int(a), int(b) + 1))
    else:
        pags.add(int(trozo))

# Texto por página
texto = open(fich, encoding='utf-8').read()
partes = re.split(r'=== Página (\d+) del PDF ===', texto)
porpag = {int(partes[i]): partes[i + 1].strip() for i in range(1, len(partes) - 1, 2)}

# Preguntas ya hechas de este manual (banco + apartadas + pendientes)
def cargar(f):
    try:
        d = json.load(open(f, encoding='utf-8'))
    except Exception:
        return []
    return d['preguntas'] if isinstance(d, dict) else d

todas = cargar(os.path.join(raiz, 'preguntas.json'))
for f in glob.glob(os.path.join(raiz, 'tandas', 'revisar', '*.json')) + glob.glob(os.path.join(raiz, 'tandas', 'pendientes', '*.json')):
    todas += cargar(f)
mapa = json.load(open(os.path.join(raiz, 'tandas', 'mapa_preguntas.json'), encoding='utf-8'))
mias = []
for q in todas:
    src = q.get('src') or mapa.get(str(q['id']))
    if src and src.get('m') == manual:
        mias.append((min(src.get('p') or [0]), q))
mias.sort(key=lambda x: (x[0], x[1]['id']))

out = ['# Encargo: %s' % manual, '', 'Páginas: %s' % paginas, '']
if mias:
    ej = dict(mias[-1][1])
    for k in ('que', 'porque', 'ojo', 'rec', 'img'):
        if k in ej:
            ej[k] = '…'
    out += ['## Pregunta de ejemplo de este manual (copia el formato de `t`, `f` y `src`)', '',
            json.dumps(ej, ensure_ascii=False), '']
out += ['## Datos YA preguntados en este manual (no repetir su dato: tq → ta)', '']
for p, q in mias:
    out.append('- #%s p.%s: %s → %s' % (q['id'], p, q.get('tq', q['q'][:80]), q.get('ta', q['o'][q['c']])))
if not mias:
    out.append('(ninguno)')
out += ['', '## Texto de las páginas', '']
for p in sorted(pags):
    if p in porpag:
        out += ['=== Página %d del PDF ===' % p, porpag[p], '']
open(salida, 'w', encoding='utf-8').write('\n'.join(out))
print('%s: %d páginas, %d preguntas previas → %s (%d KB)' % (manual, len([p for p in pags if p in porpag]), len(mias), salida, os.path.getsize(salida) // 1024))
