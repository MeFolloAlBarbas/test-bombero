// Borrar a una persona (scripts/borrar.mjs): en la base de datos de Cloudflare no queda nada suyo y lo de los demás sigue cuadrando.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { sqlBorrar, sqlPaga } from '../scripts/borrar.mjs';

test('base de datos: se va todo lo suyo, sus preguntas con sus respuestas, y se recuentan las demás', () => {
  const sq = new DatabaseSync(':memory:');
  sq.exec(fs.readFileSync(new URL('../servidor/schema.sql', import.meta.url), 'utf8'));
  const preg = (id, pid) => sq.prepare("INSERT INTO com_preguntas (id, pid, sem, tema, q, o, c, porque, ojo, t, resp, bien, si) VALUES (?, ?, ?, 'T', 'q', '[]', 1, 'p', '', 0, 9, 9, 9)").run(id, pid, 'S' + id);
  preg(1, 'ana111'); preg(2, 'beto22');
  for (const [id, pid, o] of [[1, 'beto22', 1], [2, 'ana111', 1], [2, 'cris33', 0]]) sq.prepare('INSERT INTO com_respuestas VALUES (?, ?, ?)').run(id, pid, o);
  for (const [id, pid] of [[1, 'beto22'], [2, 'ana111'], [2, 'cris33']]) sq.prepare('INSERT INTO com_votos VALUES (?, ?, 1)').run(id, pid);
  sq.exec("INSERT INTO com_conteo SELECT id, SUM(o = 0), SUM(o = 1), SUM(o = 2) FROM com_respuestas GROUP BY id");
  sq.exec("INSERT INTO com_gente VALUES ('u1', 'ana111', 'Ana', 0), ('u2', 'beto22', 'Beto', 0)");
  sq.exec("INSERT INTO test_vistas VALUES ('ana111', '{}'), ('beto22', '{}'); INSERT INTO licencias VALUES ('ana111', 'test', 9, 'sub_x'); INSERT INTO maz_entregas VALUES ('ana111', 'd', 'm', '[]'); INSERT INTO demos VALUES ('ana111', 'test', 'd')");
  for (const p of ['ana111', 'beto22']) sq.exec(`INSERT INTO mk_envios (pid, dev, t, e) VALUES ('${p}', 'd', 1, '{}'); INSERT INTO mk_estado VALUES ('${p}', 'c:1', '{}', 1); INSERT INTO mk_cuenta (pid, hasta, t) VALUES ('${p}', 0, 1); INSERT INTO mk_bloqueo VALUES ('${p}', 'd', 1)`);
  sq.exec("INSERT INTO notas (id, t, ref, ctx, texto) VALUES ('s:ana111:5', 5, '', '', 'x'), ('s:beto22:5', 5, '', '', 'x'), ('q:1', 5, '', '', 'x')");

  for (const p of ['ana111|bcm', 'beto22|bcm']) sq.exec(`INSERT INTO mk_estado VALUES ('${p}', 'c:1', '{}', 1)`);
  // La otra Comunidad (bcm_…, 4 respuestas) se vacía igual.
  sq.exec("INSERT INTO bcm_preguntas (id, pid, sem, tema, q, o, c, porque, ojo, t) VALUES (1, 'ana111', 'S', 'T', 'q', '[]', 1, 'p', '', 0), (2, 'beto22', 'S', 'T', 'q', '[]', 3, 'p', '', 0); INSERT INTO bcm_respuestas VALUES (1, 'beto22', 0), (2, 'ana111', 1), (2, 'cris33', 3)");
  sq.exec(sqlBorrar('ana111'));
  assert.deepEqual(sq.prepare('SELECT id, resp, bien FROM bcm_preguntas').all().map(x => ({ ...x })), [{ id: 2, resp: 1, bien: 1 }]);
  assert.deepEqual({ ...sq.prepare('SELECT * FROM bcm_conteo').get() }, { id: 2, o0: 0, o1: 0, o2: 0, o3: 1 });
  assert.deepEqual(sq.prepare('SELECT id FROM notas ORDER BY id').all().map(x => x.id), ['q:1', 's:beto22:5'], 'sus sugerencias');

  const n = (t, w = '1') => sq.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${w}`).get().n;
  for (const t of ['com_preguntas', 'com_respuestas', 'com_votos', 'com_gente', 'test_vistas', 'licencias', 'maz_entregas', 'demos', 'mk_envios', 'mk_estado', 'mk_cuenta', 'mk_bloqueo']) assert.equal(n(t, "pid = 'ana111'"), 0, t);
  assert.equal(n('com_respuestas', 'id = 1'), 0, 'las respuestas a su pregunta se van con ella');
  assert.equal(n('com_gente'), 1); assert.equal(n('test_vistas'), 1); assert.equal(n('mk_estado'), 2, 'el Monkey de los demás se queda, en las dos oposiciones');
  assert.deepEqual({ ...sq.prepare('SELECT resp, bien, si FROM com_preguntas WHERE id = 2').get() }, { resp: 1, bien: 0, si: 1 }, 'la de Beto, recontada sin Ana');
  assert.deepEqual({ ...sq.prepare('SELECT * FROM com_conteo').get() }, { id: 2, o0: 1, o1: 0, o2: 0 });
  assert.throws(() => sqlBorrar("x'; DROP TABLE plan; --"), /no válido/);
});

test('ninguna tabla con datos de una persona se queda fuera del borrado: una nueva se añade a borrar.mjs o aquí, con su motivo', () => {
  const sq = new DatabaseSync(':memory:'), SE_CONSERVA = new Set(['consentimientos', 'desistimientos']);   // prueba legal de lo que aceptó o pidió
  sq.exec(fs.readFileSync(new URL('../servidor/schema.sql', import.meta.url), 'utf8'));
  const con = sq.prepare("SELECT m.name AS n FROM sqlite_master m JOIN pragma_table_info(m.name) c WHERE m.type = 'table' AND c.name = 'pid'").all().map(x => x.n), sql = sqlBorrar('ana111');
  assert.ok(con.length > 40);
  assert.deepEqual(con.filter(t => !SE_CONSERVA.has(t) && !sql.includes(`DELETE FROM ${t} WHERE pid = 'ana111'`)), []);
});

test('con una suscripción viva o un cobro pendiente no se borra: Stripe seguiría cobrando', () => {
  const sq = new DatabaseSync(':memory:'), n = pid => sq.prepare(sqlPaga(pid, 1000)).get().n;
  sq.exec(fs.readFileSync(new URL('../servidor/schema.sql', import.meta.url), 'utf8'));
  sq.exec("INSERT INTO licencias VALUES ('viva11', 'mazos', 2000, 'sub_a'), ('viva11', 'test', 2000, 'sub_a'), ('acabada', 'test', 1000, 'sub_b'), ('debe11', 'test', 500, 'sub_c'); INSERT INTO impagos VALUES ('debe11', 'sub_c', 1)");
  assert.deepEqual(['viva11', 'acabada', 'debe11', 'nadie1'].map(n), [1, 0, 1, 0]);
  assert.throws(() => sqlPaga("x' OR 1=1 --", 1000), /no válido/);
  const yml = fs.readFileSync(new URL('../.github/workflows/borrar.yml', import.meta.url), 'utf8');
  assert.ok(yml.indexOf('" paga') > 0 && yml.indexOf('" paga') < yml.indexOf('- name: Firestore'), 'se mira antes de borrar nada');
});
