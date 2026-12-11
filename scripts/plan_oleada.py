#!/usr/bin/env python3
"""Reparte una oleada de preguntas (~500) en encargos de 40: manual + páginas, más uno de MEZCLA entre temas.

Uso: python3 scripts/plan_oleada.py [nº_encargos=12] [dir_temario=/tmp/temario]   → JSON por stdout
Criterio: capacidad estimada de cada manual ≈ 3 preguntas por página útil; se priorizan los manuales con menos
preguntas por página y, dentro de cada uno, las páginas sin preguntas, las de tablas o en imagen y las de conceptos
del grafo sin pregunta. Si no queda capacidad en ningún manual, devuelve {"agotado": true}.
"""
import glob, json, math, os, re, sys, collections

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = int(sys.argv[1]) if len(sys.argv) > 1 else 12
T = sys.argv[2] if len(sys.argv) > 2 else '/tmp/temario'
POR_PAGINA = 3.0
FUERA = {'Bloque II - Tema 29 - Reglamento del Cuerpo de Bomberos del Ayuntamiento de Madrid': set(range(21, 27))}
TAB = re.compile(r'\b(tabla|cuadro|recuadro)\b', re.I)

def cargar(f):
    try:
        d = json.load(open(f, encoding='utf-8'))
        return d['preguntas'] if isinstance(d, dict) else d
    except Exception:
        return []

qs = cargar(os.path.join(RAIZ, 'preguntas.json'))
for f in glob.glob(os.path.join(RAIZ, 'tandas', 'pendientes', '*.json')) + glob.glob(os.path.join(RAIZ, 'tandas', 'revisar', '*.json')):
    qs += cargar(f)
mapa = json.load(open(os.path.join(RAIZ, 'tandas', 'mapa_preguntas.json'), encoding='utf-8'))
pp = json.load(open(os.path.join(RAIZ, 'tandas', 'mapa_paginas.json'), encoding='utf-8'))
existe = collections.Counter()
for q in qs:
    m = (q.get('src') or mapa.get(str(q['id'])) or {}).get('m')
    if m: existe[m] += 1

# Páginas de conceptos del grafo sin pregunta
huecos_pag = collections.defaultdict(set)
try:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import huecos
    g, txt, _ = huecos.cargar()
    for n in g['nodes']:
        m = huecos.man(n)
        if m and not huecos.cubierto(n['label'], txt.get(m, [])):
            p = re.findall(r'\d+', n.get('source_location') or '')
            if p: huecos_pag[m].add(int(p[0]))
except Exception:
    pass

cands = []
for f in sorted(glob.glob(os.path.join(T, 'Bloque*.txt'))):
    m = os.path.basename(f)[:-4]
    partes = re.split(r'=== Página (\d+) del PDF ===', open(f, encoding='utf-8').read())
    pags = {int(partes[i]): partes[i + 1] for i in range(1, len(partes) - 1, 2)}
    utiles = [p for p, t in pags.items() if p > 2 and p not in FUERA.get(m, set()) and (len(t.strip()) >= 250 or os.path.exists(os.path.join(T, m + '.pdf')))]
    cap = round(len(utiles) * POR_PAGINA) - existe[m]
    if cap < 15 or not utiles:
        continue
    sin = set(pp.get(m, {}).get('sin_preguntas', []))
    tabla = {p for p in utiles if TAB.search(pags[p]) or len(pags[p].strip()) < 250}
    prio = sorted(utiles, key=lambda p: (-(p in sin) - (p in tabla) - (p in huecos_pag[m]), p))
    cands.append({'manual': m, 'densidad': existe[m] / len(utiles), 'capacidad': cap, 'prio': prio})

cands.sort(key=lambda c: c['densidad'])
if not cands:
    print(json.dumps({'agotado': True}, ensure_ascii=False)); sys.exit()
enc = []
for c in cands:
    if len(enc) >= N: break
    k = min(3, math.ceil(c['capacidad'] / 40), N - len(enc))
    top = sorted(c['prio'][:k * 18])
    paso = math.ceil(len(top) / k)
    for i in range(k):
        grupo = top[i * paso:(i + 1) * paso]
        if grupo:
            enc.append({'manual': c['manual'], 'paginas': ','.join(map(str, grupo)), 'n': 40,
                        'capacidad_manual': c['capacidad'], 'preguntas_por_pagina': round(c['densidad'], 2)})
enc.append({'manual': 'MEZCLA', 'paginas': '', 'n': 40, 'nota': 'Preguntas de aplicación que juntan dos temas: python3 scripts/huecos.py enlaces 120'})
print(json.dumps({'agotado': False, 'capacidad_total_estimada': sum(c['capacidad'] for c in cands), 'encargos': enc}, ensure_ascii=False, indent=1))
