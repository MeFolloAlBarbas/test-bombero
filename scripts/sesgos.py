#!/usr/bin/env python3
"""Sesgos de forma de un fichero de preguntas (para la autocomprobación del escritor).
Uso: python3 scripts/sesgos.py <fichero.json>
Señala las preguntas cuya correcta se delata por la forma y da el reparto del lote."""
import json, re, sys
d = json.load(open(sys.argv[1], encoding='utf-8')); P = d['preguntas'] if isinstance(d, dict) else d
MAT = re.compile(r'\b(aunque|salvo|excepto|siempre que|solo si)\b', re.I)
med = largas = 0; avisos = []
for p in P:
    o, c = p['o'], p['c']; L = [len(x) for x in o]
    if len(set(L)) > 1 and sorted(L)[1] == L[c]: med += 1
    if L[c] == max(L) and len(set(L)) > 1: largas += 1
    otras = [L[i] for i in range(3) if i != c]
    if L[c] > 1.3 * max(otras): avisos.append('#%s correcta >30%% más larga' % p['id'])
    if MAT.search(o[c]) and not any(MAT.search(o[i]) for i in range(3) if i != c): avisos.append('#%s matiz solo en la correcta' % p['id'])
    for k in ('que', 'porque', 'ojo', 'rec'):
        w = len(re.sub(r'<[^>]+>', ' ', p.get(k) or '').split())
        if w > 45: avisos.append('#%s explicación larga en %s (%d palabras; máx. ~35)' % (p['id'], k, w))
    if re.search(r'seg[uú]n el manual|del manual|que cita el manual', p['q'], re.I): avisos.append('#%s enunciado con «según el manual»: quítalo salvo que haga falta saber de qué manual es (entonces nómbralo)' % p['id'])
    nums = [re.findall(r'\d+(?:[.,]\d+)?', x) for x in o]
    if p.get('cifra') and all(len(x) == 1 for x in nums):
        v = [float(x[0].replace('.', '').replace(',', '.')) for x in nums]
        if len(set(v)) == 3 and sorted(v)[1] == v[c]: avisos.append('#%s cifra: la correcta es el valor del medio' % p['id'])
n = len(P) or 1
print('\n'.join(avisos))
print('%d preguntas · correcta de longitud intermedia: %d %% (ideal ~33 %%) · la más larga: %d %%' % (len(P), 100 * med // n, 100 * largas // n))
