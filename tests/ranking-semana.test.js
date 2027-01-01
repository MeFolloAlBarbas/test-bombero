// El ranking contado por el servidor (rk_semana, servidor/schema.sql): lo que suma cada respuesta es lo mismo que contarlo todo desde cero con las reglas de la web.
import test from 'node:test'; import assert from 'node:assert/strict'; import { baseDatos, ESQUEMA } from './servidor-prueba.js'; import { cuentas } from '../scripts/ranking-repara.mjs';
const { Dia } = globalThis, Q = new Map([[1, { c: 0 }], [2, { c: 2 }], [3, {}]]);   // la 3, sin solución
const R = []; let s = 7; const azar = n => (s = s * 48271 % 2147483647) % n;
for (const pid of ['a1', 'b2', 'c3']) for (let d = 0; d < 21; d++) for (const hora of [9, 14, 20]) if (azar(4)) {
  const a = [0, 1, 2, null][azar(4)], salva = a === null && azar(2);
  R.push({ pid, dia: Dia.keyOf(Dia.parse('2026-12-21') + d * 864e5), hora, id: 1 + azar(4), a, wa: salva ? 1 : null });   // la 4 no está en el banco
}
const lee = (sq, sem) => new Map(sq.prepare('SELECT pid, resp, ok, ko, sab FROM rk_semana WHERE sem = ? ORDER BY pid').all(sem).map(x => [x.pid, [x.resp, x.ok, x.ko, x.sab]]));
const cuadra = sq => { for (const m of ['2026-12-21', '2026-12-28', '2027-01-04']) { const sab = Dia.keyOf(Dia.parse(m) + 5 * 864e5), bien = cuentas(R.filter(r => Dia.lunes(r.dia) === m), id => Q.get(id), sab); assert.equal(bien.size, 3); assert.deepEqual(lee(sq, m), bien, m); } };
const mete = sq => { const p = sq.prepare('INSERT INTO dia_resp (pid, dia, hora, id, a, wa, t) VALUES (?, ?, ?, ?, ?, ?, 1) ON CONFLICT DO NOTHING'); for (const r of R) p.run(r.pid, r.dia, r.hora, r.id, r.a, r.wa); };
const base = () => { const { sq } = baseDatos(); for (const [id, q] of Q) sq.prepare('INSERT INTO preguntas VALUES (?, ?)').run(id, JSON.stringify(q)); return sq; };
test('cada respuesta suma en su semana; repetida, no', () => { const sq = base(); mete(sq); cuadra(sq); mete(sq); cuadra(sq); sq.exec(ESQUEMA); cuadra(sq); });
test('al estrenarlo se cuenta lo que ya había', () => { const sq = base(); sq.exec('DROP TRIGGER al_responder'); mete(sq); assert.equal(lee(sq, '2026-12-28').size, 0); sq.exec(ESQUEMA); cuadra(sq); });
