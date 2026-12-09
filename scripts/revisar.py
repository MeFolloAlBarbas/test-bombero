"""Preguntas apartadas para que el usuario las vea antes de entrar (deducir, erratas y las marcadas «revisar»).

Desde el 9/12/2026 (usuario): «quiero ver las preguntas de deducir y de erratas antes de que se suban, pero que se sigan
haciendo preguntas mientras yo no las veo». aprobar.py las aparta en tandas/revisar/AAAA-MM-DD.json y el resto entra.

Uso:
  python3 scripts/revisar.py                      lista todas las apartadas (id, fecha, tipo, tema y enunciado)
  python3 scripts/revisar.py ver 1401             la pregunta entera
  python3 scripts/revisar.py publicar 1401,1405   pasan a la web (preguntas.json + glosario + fichas de erratas) y
                                                  se amplía el calendario. «publicar todas» = todas las apartadas.
  python3 scripts/revisar.py descartar 1402       se mueven a tandas/descartadas/revisar.json (no se borran)
Después de publicar o descartar: scripts/version.sh, commit y push.
"""
import json, os, sys, glob, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RV = os.path.join(ROOT, 'tandas', 'revisar')


def leer(p): return json.load(open(p, encoding='utf-8'))
def escribir(p, d, indent=1): open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=indent) + ('\n' if indent else ''))
def tipo(q): return 'deducir' if q.get('ded') else 'errata' if q.get('errata') else 'revisar'


def apartadas():
    for f in sorted(glob.glob(os.path.join(RV, '*.json'))):
        d = leer(f)
        for q in d.get('preguntas', []): yield f, d, q


def ids(arg):
    if arg == 'todas': return {q['id'] for _, _, q in apartadas()}
    return {int(x) for x in arg.split(',') if x.strip()}


def sacar(sel, aplicar=True):
    """Quita de tandas/revisar las preguntas elegidas; devuelve (preguntas, glosario relacionado, fichas de erratas)."""
    preg, glos, errs = [], [], []
    for f in sorted(glob.glob(os.path.join(RV, '*.json'))):
        d = leer(f); sale = [q for q in d.get('preguntas', []) if q['id'] in sel]
        if not sale: continue
        preg += sale; d['preguntas'] = [q for q in d['preguntas'] if q['id'] not in sel]
        texto = json.dumps(sale, ensure_ascii=False).lower()
        glos += [g for g in d.get('glosario', []) if g.get('t', '').lower() in texto]
        if any(q.get('errata') for q in sale):  # fichas cuyo título aparece en las preguntas que salen (o todas si queda sin erratas)
            quedan = any(q.get('errata') for q in d['preguntas'])
            mias = [e for e in d.get('erratas', []) if not quedan or e.get('tema') in {q.get('t') for q in sale}]
            errs += mias; d['erratas'] = [e for e in d.get('erratas', []) if e not in mias]
        if not aplicar: continue
        if d['preguntas']: escribir(f, d)
        else: os.remove(f)
    return preg, glos, errs


def main(a):
    if not a:
        n = 0
        for f, _, q in apartadas():
            n += 1; print(f"{q['id']:>5}  {os.path.basename(f)[:-5]}  {tipo(q):<8} {q.get('t', '')[:28]:<28}  {q['q'][:90]}")
        print(f'{n} apartadas.' if n else 'No hay preguntas apartadas.'); return
    if a[0] == 'ver':
        for _, _, q in apartadas():
            if q['id'] == int(a[1]): print(json.dumps(q, ensure_ascii=False, indent=1)); return
        sys.exit('No está apartada.')
    sel = ids(a[1]); preg, glos, errs = sacar(sel, aplicar=False)
    if not preg: sys.exit('Ninguno de esos ids está apartado.')
    for q in preg: q.pop('revisar', None)
    if a[0] == 'descartar':
        p = os.path.join(ROOT, 'tandas', 'descartadas', 'revisar.json')
        d = leer(p) if os.path.exists(p) else {'preguntas': []}
        sacar(sel); d['preguntas'] += preg; escribir(p, d); print(f'Descartadas {len(preg)}.'); return
    if a[0] != 'publicar': sys.exit(__doc__)
    tmp = os.path.join('/tmp', 'revisar-publicar.json'); escribir(tmp, {'preguntas': preg, 'glosario': glos})
    if subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'reglas.py'), tmp]).returncode:
        sys.exit('reglas.py da errores: no se ha publicado nada; siguen apartadas.')
    sacar(sel)
    PQ, GL, LB = (os.path.join(ROOT, x) for x in ('preguntas.json', 'glosario.json', 'laboratorio.json'))
    banco = leer(PQ); ya_ids = {q['id'] for q in banco}
    banco += [q for q in preg if q['id'] not in ya_ids]; escribir(PQ, banco, 0)
    gl = leer(GL); ya = {g['t'].lower() for g in gl}; nuevos = [g for g in glos if g['t'].lower() not in ya]
    escribir(GL, gl + nuevos, 0)
    n_err = 0
    if errs:
        lab = leer(LB); vistos = {e.get('t', '').lower() for e in lab.get('err', [])}
        for e in errs:
            if e.get('t') and e['t'].lower() not in vistos: lab.setdefault('err', []).append(e); vistos.add(e['t'].lower()); n_err += 1
        escribir(LB, lab)
    print(f'Publicadas {len(preg)} preguntas, {len(nuevos)} términos del glosario y {n_err} fichas de erratas.')
    subprocess.run(['sh', os.path.join(ROOT, 'scripts', 'calendario.sh')], check=True)


if __name__ == '__main__':
    main(sys.argv[1:])
