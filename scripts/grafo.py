#!/usr/bin/env python3
"""Grafo de conocimiento del temario (graphify). El grafo va CIFRADO en temario/texto/ y se descifra con el temario
(scripts/temario.sh texto) en /tmp/temario/grafo.json y /tmp/temario/grafo_extraccion.json. Nunca en claro en el repo.

Uso:
  python3 scripts/grafo.py añadir <trozo.json> [...]   # añade la extracción de manuales nuevos o enlaces, reconstruye
                                                       # y vuelve a cifrar (necesita TEMARIO_CLAVE en el entorno)
Consultas (pip install --break-system-packages -q graphifyy):
  graphify explain "<etiqueta>" --graph /tmp/temario/grafo.json
  graphify path "<A>" "<B>" --graph /tmp/temario/grafo.json --undirected
  graphify query "<palabras clave>" --graph /tmp/temario/grafo.json
"""
import json, os, subprocess, sys

T = '/tmp/temario'
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def cifrar(src, dst):
    subprocess.run(['openssl', 'enc', '-aes-256-cbc', '-pbkdf2', '-iter', '200000', '-salt', '-pass', 'env:TEMARIO_CLAVE',
                    '-in', src, '-out', dst], check=True)


def main():
    if len(sys.argv) < 3 or sys.argv[1] != 'añadir':
        sys.exit(__doc__)
    if not os.environ.get('TEMARIO_CLAVE'):
        sys.exit('Falta TEMARIO_CLAVE')
    from graphify.build import build_from_json
    from graphify.cluster import cluster
    from graphify.export import to_json
    ext = json.load(open(os.path.join(T, 'grafo_extraccion.json'), encoding='utf-8'))
    ids = {n['id'] for n in ext['nodes']}
    nuevos = 0
    for f in sys.argv[2:]:
        d = json.load(open(f, encoding='utf-8'))
        for n in d.get('nodes', []):
            n.setdefault('_origin', 'semantic')
            if n['id'] not in ids:
                ids.add(n['id']); ext['nodes'].append(n); nuevos += 1
        for e in d.get('edges', []):
            e.setdefault('_origin', 'semantic'); e.setdefault('source_file', 'enlaces entre temas'); e.setdefault('weight', 1.0)
            ext['edges'].append(e)
        ext.setdefault('hyperedges', []).extend(d.get('hyperedges', []))
    ext['edges'] = [e for e in ext['edges'] if e['source'] in ids and e['target'] in ids]
    G = build_from_json(ext, root=T, directed=False)
    com = cluster(G)
    json.dump(ext, open(os.path.join(T, 'grafo_extraccion.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    to_json(G, com, os.path.join(T, 'grafo.json'), force=True)
    for n in ('grafo.json', 'grafo_extraccion.json'):
        cifrar(os.path.join(T, n), os.path.join(RAIZ, 'temario', 'texto', n + '.enc'))
    print('Grafo: %d nodos (%d nuevos), %d aristas; cifrado en temario/texto/' % (G.number_of_nodes(), nuevos, G.number_of_edges()))


if __name__ == '__main__':
    main()
