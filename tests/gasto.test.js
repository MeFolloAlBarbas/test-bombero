// El freno de gasto (tests/gasto.mjs) para la consulta del 22/12 y deja pasar la arreglada.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { DatabaseSync } from 'node:sqlite'; import { derroche } from './gasto.mjs';
const sq = new DatabaseSync(':memory:'); sq.exec(fs.readFileSync(new URL('../servidor/schema.sql', import.meta.url), 'utf8'));
const mira = sql => derroche(sql, sq.prepare('EXPLAIN QUERY PLAN ' + sql).all());
test('para lo que multiplica o recorre el banco entero', () => {
  assert.match(mira('SELECT DISTINCT r.id FROM correcciones k JOIN dia_resp r ON r.id = k.id AND r.pid = ?1 AND r.dia < ?2 WHERE k.n > ?3').join(), /multiplica/);
  assert.match(mira('SELECT id FROM preguntas').join(), /lee entera preguntas/);
  assert.deepEqual(mira('SELECT DISTINCT id FROM dia_resp WHERE pid = ?1 AND dia < ?2 AND id IN (SELECT id FROM correcciones WHERE n > ?3)'), []);
});
