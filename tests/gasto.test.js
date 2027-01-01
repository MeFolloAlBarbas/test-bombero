// El freno de gasto (tests/gasto.mjs) para la consulta del 22/12 y deja pasar la arreglada.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { DatabaseSync } from 'node:sqlite'; import { derroche } from './gasto.mjs';
const sq = new DatabaseSync(':memory:'); sq.exec(fs.readFileSync(new URL('../servidor/schema.sql', import.meta.url), 'utf8'));
const mira = sql => derroche(sql, sq.prepare('EXPLAIN QUERY PLAN ' + sql).all());
sq.exec('DROP INDEX correcciones_id');   // como estaba el 22/12
test('para lo que multiplica o recorre el banco entero', () => {
  assert.match(mira('SELECT DISTINCT r.id FROM correcciones k JOIN dia_resp r ON r.id = k.id AND r.pid = ?1 AND r.dia < ?2 WHERE k.n > ?3').join(), /multiplica/);
  assert.match(mira('SELECT id FROM preguntas').join(), /lee entera preguntas/);
  assert.deepEqual(mira('SELECT DISTINCT id FROM dia_resp WHERE pid = ?1 AND dia < ?2 AND id IN (SELECT id FROM correcciones WHERE n > ?3)'), []);
});
test('las cuentas de la semana se hacen una vez por hora para todos, también al arrancar otro servidor (1/1/2027)', async () => {
  await import('../dia.js'); const { semana } = await import('../servidor/src/semana.js'), { baseDatos } = await import('./servidor-prueba.js');
  const { sq, DB } = baseDatos(), T = Date.UTC(2027, 0, 1, 12), otro = () => ({ prepare: q => { if (/FROM dia_resp/.test(q)) n++; return DB.prepare(q); }, batch: L => DB.batch(L) });
  let n = 0, publico = false; const trae = async () => ({ ok: publico, json: async () => ({ fields: { p: { mapValue: { fields: { p1: {} } } } } }) }), ve = t => semana(otro(), '2026-12-28', '2027-01-01', t, trae);
  sq.exec(`INSERT INTO preguntas VALUES (1, '{"c":0}'); INSERT INTO dia_resp (pid, dia, hora, id, a, t) VALUES ('p1', '2026-12-29', 9, 1, 0, 1)`);
  await ve(T); await ve(T + 1); assert.equal(n, 4, 'sin la lista de quién sigue, no se guarda'); publico = true;
  const x = await ve(T + 2); assert.equal(x.docs[0].w['2026-12-28'].ok, 1); n = 0; assert.deepEqual(await ve(T + 59 * 6e4), x); assert.equal(n, 0); await ve(T + 61 * 6e4); assert.equal(n, 2);
});
