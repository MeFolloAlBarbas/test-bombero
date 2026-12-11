#!/usr/bin/env python3
"""Convierte preguntas.json y plan.json en un archivo SQL para cargarlo en D1.
Uso: python3 cargar.py preguntas.json plan.json salida.sql
Sustituye todo el contenido de las tablas (borra y vuelve a meter) en una sola carga."""
import json, sys
qs = json.load(open(sys.argv[1], encoding='utf-8'))
plan = json.load(open(sys.argv[2], encoding='utf-8'))
esc = lambda s: s.replace("'", "''")
with open(sys.argv[3], 'w', encoding='utf-8') as f:
    f.write('DELETE FROM preguntas;\nDELETE FROM plan;\n')
    for q in qs:
        f.write(f"INSERT INTO preguntas (id, j) VALUES ({int(q['id'])}, '{esc(json.dumps(q, ensure_ascii=False, separators=(',', ':')))}');\n")
    for fecha, ids in sorted(plan.items()):
        f.write(f"INSERT INTO plan (fecha, ids) VALUES ('{esc(fecha)}', '{json.dumps(ids)}');\n")
print(f'{len(qs)} preguntas, {len(plan)} días')
