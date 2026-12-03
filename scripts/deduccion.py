"""Coloca las preguntas de deducir (`ded: 1`) aceptadas en el calendario.

- Con la extra de las 20:00 ACTIVADA (`extra_20h: true` en tandas/estado.json): una como 13.ª pregunta de cada día futuro.
- Con la extra DESACTIVADA (lo normal desde el 3/12/2026, decisión del usuario): van dentro de las 12 del día, en una hora
  de 9:00 a 19:00, repartidas de forma homogénea entre los días futuros (cada una en el día libre más alejado de los que ya
  tienen una) y como mucho una por día. Sustituyen a una pregunta normal del mismo tema si la hay (para no repetir tema),
  nunca a la difícil de las 20:00 ni a una de intervención, examen o dibujo. La sustituida vuelve a quedar sin usar.
- Solo días posteriores a hoy (Madrid); nunca toca hoy ni días pasados. Usa solo `ded` que no hayan salido nunca.
"""
import json, os, re, random, datetime as dt
from zoneinfo import ZoneInfo
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXTRA = json.load(open(os.path.join(ROOT, 'tandas', 'estado.json'), encoding='utf-8')).get('extra_20h')
P = os.path.join(ROOT, 'plan.json')
plan = json.load(open(P, encoding='utf-8')); B = {q['id']: q for q in json.load(open(os.path.join(ROOT, 'preguntas.json'), encoding='utf-8'))}
t = open(os.path.join(ROOT, 'scripts', 'plan.py'), encoding='utf-8').read()
antes = {int(x) for x in re.findall(r'\d+', re.sub(r'#.*', '', re.search(r'YA_USADAS_ANTES = \{([^}]*)\}', t, re.S).group(1)))}
usadas = {i for ids in plan.values() for i in ids} | antes
libres = [q for q in sorted(B.values(), key=lambda q: q['id']) if q.get('ded') and q['id'] not in usadas]
hoy = dt.datetime.now(ZoneInfo('Europe/Madrid')).date().isoformat()
n = 0
if not EXTRA:
    futuros = [d for d in sorted(plan) if d > hoy and len(plan[d]) >= 12]
    con = {d for d in futuros if any(B.get(i, {}).get('ded') for i in plan[d])}
    pos = {d: k for k, d in enumerate(futuros)}
    especial = lambda i: any(B[i].get(f) for f in ('int', 'ex', 'dib', 'ded'))
    def sitio(d, q):  # hueco (0-10) donde puede ir q ese día, o None
        ids = plan[d]
        if B[ids[11]]['t'] == q['t']: return None
        mismo = [k for k in range(11) if B[ids[k]]['t'] == q['t']]
        if mismo: return None if especial(ids[mismo[0]]) else mismo[0]
        return -1
    for q in list(libres):
        cand = [d for d in futuros if d not in con and sitio(d, q) is not None]
        if not cand: continue
        lejos = lambda d: min([abs(pos[d] - pos[c]) for c in con] or [10**6])
        d = max(cand, key=lambda d: (lejos(d), -pos[d]))
        ids = plan[d]; s0 = sitio(d, q); mismo = [s0] if s0 >= 0 else []
        rnd = random.Random('ded-' + d); libres_k = [k for k in range(11) if not especial(ids[k])]
        k = mismo[0] if mismo else rnd.choice(libres_k)
        ids[k] = q['id']; con.add(d); libres.remove(q); n += 1
        print(d, f'{9 + k}:00', q['id'], q['t'])
    open(P, 'w', encoding='utf-8').write(json.dumps(plan, ensure_ascii=False, indent=0) + '\n')
    print(f'Preguntas de deducir colocadas dentro de las 12 del día: {n} · quedan sin usar: {len(libres)}')
    raise SystemExit(0)
for d in sorted(plan):
    if d <= hoy or len(plan[d]) != 12: continue
    temas = {B[i]['t'] for i in plan[d] if i in B}
    q = next((q for q in libres if q['t'] not in temas), None)
    if not q: continue
    plan[d].append(q['id']); libres.remove(q); n += 1
open(P, 'w', encoding='utf-8').write(json.dumps(plan, ensure_ascii=False, indent=0) + '\n')
print(f'Preguntas de deducir (20:00 extra) añadidas: {n} · quedan sin usar: {len(libres)}')
