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
exacto = [f for f in cands if os.path.basename(f)[:-4].lower() == parte.lower()]
cands = exacto or cands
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
# Huecos según el grafo del temario (si está descifrado): conceptos de estas páginas sin pregunta y enlaces con otros temas
try:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import huecos
    g, txt, todos = huecos.cargar()
    nodos = {n['id']: n for n in g['nodes']}
    pag = lambda n: int((re.findall(r'\d+', n.get('source_location') or '') or [0])[0])
    mios = [n for n in g['nodes'] if huecos.man(n) == manual and pag(n) in pags]
    libres = [n for n in mios if not huecos.cubierto(n['label'], txt.get(manual, []))]
    out += ['', '## Conceptos de estas páginas que el grafo ve SIN ninguna pregunta (prioridad; compruébalo en la página)', '']
    out += ['- pág. %s · %s' % (pag(n), n['label']) for n in libres] or ['(ninguno)']
    ids = {n['id'] for n in mios}
    enl = []
    for e in g['links']:
        a, b = nodos.get(e['source']), nodos.get(e['target'])
        if not a or not b or huecos.man(a) == huecos.man(b): continue
        if a['id'] in ids or b['id'] in ids:
            mio, otro = (a, b) if a['id'] in ids else (b, a)
            enl.append('- [%s] %s (pág. %s) ↔ %s (%s, %s)' % (e.get('relation'), mio['label'], pag(mio), otro['label'], huecos.man(otro), otro.get('source_location')))
    out += ['', '## Enlaces con otros temas (para preguntas de aplicación, de distinguir conceptos y para el «Ojo»)', '']
    out += enl[:40] or ['(ninguno)']
except Exception as ex:
    out += ['', '(Grafo no disponible: %s)' % ex]
# PDF original (descifrado con «temario.sh todo» en el mismo directorio, o en /tmp/temario_pdf): tablas con columnas
pdf = next((x for x in (os.path.join(tdir, manual + '.pdf'), os.path.join('/tmp/temario_pdf', manual + '.pdf')) if os.path.exists(x)), None)
def layout(p):
    import subprocess
    try:
        return subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), '-layout', pdf, '-'], capture_output=True, text=True, timeout=60).stdout.strip()
    except Exception:
        return ''
TAB = re.compile(r'\b(tabla|cuadro|recuadro)\b', re.I)
imagenes = []
out += ['', '## Texto de las páginas', '',
        '(Las páginas con tablas o recuadros llevan además su versión «CON COLUMNAS», que conserva la posición de cada dato:',
        'úsala para saber a qué fila y columna pertenece cada valor. Las tablas también son datos para preguntar.)', '']
for p in sorted(pags):
    if p not in porpag:
        continue
    out += ['=== Página %d del PDF ===' % p, porpag[p], '']
    if pdf and (TAB.search(porpag[p]) or len(re.findall(r'\S {3,}\S', layout(p) or '')) > 8):
        lay = layout(p)
        if lay:
            out += ['--- Página %d CON COLUMNAS ---' % p, lay, '']
    if len(porpag[p].strip()) < 250:
        imagenes.append(p)
if imagenes and pdf:
    out += ['## Páginas casi sin texto (tablas o esquemas en imagen)', '',
            'Míralas con la herramienta Read sobre el PDF y saca preguntas de lo que se lea con seguridad: file_path="%s", pages="%s".' % (pdf, ','.join(map(str, imagenes))), '']
open(salida, 'w', encoding='utf-8').write('\n'.join(out))
print('%s: %d páginas, %d preguntas previas → %s (%d KB)' % (manual, len([p for p in pags if p in porpag]), len(mias), salida, os.path.getsize(salida) // 1024))
