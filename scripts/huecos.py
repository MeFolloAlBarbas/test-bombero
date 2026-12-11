#!/usr/bin/env python3
"""Cruza el grafo del temario (/tmp/temario/grafo.json) con las preguntas para encontrar huecos:
conceptos de cada manual sin ninguna pregunta y enlaces entre temas que no usa ninguna pregunta.
Uso: python3 scripts/huecos.py [resumen | manual "<parte del nombre>" | enlaces [N]]
Solo imprime etiquetas, manual y página (nada de texto del temario)."""
import json, os, re, sys, unicodedata, collections, glob
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STOP = set('para como sobre entre desde hasta donde cuando según este esta estos estas cada otro otra otros otras tipo tipos parte partes forma uso usos caso casos general generales'.split())
def norm(s):
    s = unicodedata.normalize('NFD', (s or '').lower()); s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'<[^>]+>', ' ', s)
def palabras(label):
    base = re.sub(r'\(.*?\)', ' ', norm(label))
    return [w for w in re.findall(r'[a-z0-9]{4,}', base) if w not in STOP]
def cargar():
    g = json.load(open('/tmp/temario/grafo.json', encoding='utf-8'))
    qs = json.load(open(os.path.join(RAIZ, 'preguntas.json'), encoding='utf-8'))
    for f in glob.glob(os.path.join(RAIZ, 'tandas', 'revisar', '*.json')) + glob.glob(os.path.join(RAIZ, 'tandas', 'pendientes', '*.json')):
        qs += json.load(open(f, encoding='utf-8')).get('preguntas', [])
    mapa = json.load(open(os.path.join(RAIZ, 'tandas', 'mapa_preguntas.json'), encoding='utf-8'))
    txt = collections.defaultdict(list)  # manual -> textos de pregunta (enunciado, correcta, tarjeta)
    todos = []
    for q in qs:
        m = (q.get('src') or mapa.get(str(q['id'])) or {}).get('m', '')
        t = norm(' '.join([q['q'], q['o'][q['c']], q.get('tq', ''), q.get('ta', '')]))
        txt[m].append(t); todos.append(t)
    return g, txt, todos
def cubierto(label, textos):
    w = palabras(label)
    if not w: return True
    need = max(1, round(len(w) * 0.6))
    return any(sum(1 for x in w if x in t) >= need for t in textos)
def man(n): return (n.get('source_file') or '').replace('.txt', '')
def main():
    modo = sys.argv[1] if len(sys.argv) > 1 else 'resumen'
    g, txt, todos = cargar()
    nodos = {n['id']: n for n in g['nodes']}
    if modo == 'resumen':
        tot = collections.Counter(); sin = collections.Counter()
        for n in g['nodes']:
            m = man(n); tot[m] += 1
            if not cubierto(n['label'], txt.get(m, [])): sin[m] += 1
        print('conceptos sin pregunta / conceptos del manual')
        for m in sorted(tot, key=lambda m: -sin[m] / tot[m]):
            print('%4d / %4d  %s' % (sin[m], tot[m], m))
        print('TOTAL %d de %d conceptos sin ninguna pregunta' % (sum(sin.values()), sum(tot.values())))
    elif modo == 'manual':
        parte = norm(sys.argv[2])
        for n in sorted(g['nodes'], key=lambda n: (man(n), int((re.findall(r'\d+', n.get('source_location') or '0') or [0])[0]))):
            m = man(n)
            if parte in norm(m) and not cubierto(n['label'], txt.get(m, [])):
                print('%s · %s' % (n.get('source_location'), n['label']))
    elif modo == 'enlaces':
        lim = int(sys.argv[2]) if len(sys.argv) > 2 else 40
        usados = libres = 0; out = []
        for e in g['links']:
            a, b = nodos.get(e['source']), nodos.get(e['target'])
            if not a or not b or man(a) == man(b) or not man(a) or not man(b): continue
            if any(cubierto(a['label'], [t]) and cubierto(b['label'], [t]) for t in todos): usados += 1; continue
            libres += 1; out.append((e.get('relation'), a, b))
        print('enlaces entre temas: %d usados por alguna pregunta, %d sin usar' % (usados, libres))
        orden = {'se_confunde_con': 0, 'principio_aplicado': 1, 'riesgo_en_intervencion': 2, 'mismo_concepto': 3}
        for r, a, b in sorted(out, key=lambda x: orden.get(x[0], 9))[:lim]:
            print('[%s] %s (%s %s) ↔ %s (%s %s)' % (r, a['label'], man(a)[:28], a.get('source_location'), b['label'], man(b)[:28], b.get('source_location')))
    else:
        sys.exit(__doc__)
if __name__ == '__main__':
    main()
