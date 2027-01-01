// GET /ranking (servidor/src/clasificacion.js): los puntos salen de las respuestas guardadas, no de lo que mande cada móvil; lo demás, de rk/todo.
import { baseDatos, firma, jwk } from './servidor-prueba.js'; import test from 'node:test'; import assert from 'node:assert/strict'; import srv from '../servidor/src/index.js'; import '../ranking.js';
const { Dia, Ranking } = globalThis, { sq, DB } = baseDatos(), env = { DB }, AHORA = Date.UTC(2027, 0, 12, 11), HOY = '2027-01-12', MIN = 6e4;
const val = v => typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
const des = { pts: 40, mejor: 3, fallos: 1, aciertos: 4, ini: 1, fin: true };
let cae = false, leido = 0; const P = {
  p1: { nombre: 'Marta', c: '3.10.1.2', f: 'abc', weeks: { '2026-12-14': { neta: 50.5, resp: 60, ok: 52 }, '2026-12-28': { neta: 1, resp: 1, ok: 1, des }, '2027-01-11': { neta: 78, resp: 78, ok: 78 } } },
  p2: { nombre: 'Rubén', weeks: { '2027-01-11': { neta: 0, resp: 0, ok: 0 } } }, p3: { nombre: 'Tramposo', weeks: { '2027-01-11': { neta: 78, resp: 78, ok: 78 } } } };
globalThis.fetch = async u => { u = String(u); if (u.includes('/jwk/')) return Response.json({ keys: [jwk] });
  if (u.endsWith('/documents/rk/todo')) { leido++; return cae ? new Response('', { status: 500 }) : Response.json({ fields: val({ p: P }).mapValue.fields }); } return new Response('', { status: 404 }); };
for (const p of ['p1', 'p2', 'p3', 'fuera']) sq.prepare('INSERT INTO com_gente VALUES (?, ?, ?, ?)').run('u' + p, p, p, AHORA);
for (const id of [1, 2, 3]) sq.prepare('INSERT INTO preguntas VALUES (?, ?)').run(id, '{"c":0}');
for (const d of ['2027-01-02', '2027-01-09', '2027-01-16']) sq.prepare('INSERT INTO plan VALUES (?, ?)').run(d, JSON.stringify(Array.from({ length: 12 }, (_, i) => i + 1)));
const mete = (pid, dia, hora, id, a, wa = null) => sq.prepare('INSERT INTO dia_resp (pid, dia, hora, id, a, wa, t) VALUES (?, ?, ?, ?, ?, ?, 1)').run(pid, dia, hora, id, a, wa);
mete('p1', HOY, 9, 1, 0); mete('p1', HOY, 10, 2, 1); mete('p1', HOY, 11, 3, null, 2); mete('p2', HOY, 9, 1, 0); mete('fuera', HOY, 9, 1, 0);
mete('p1', '2026-12-29', 9, 1, 0); mete('p2', '2026-12-29', 9, 1, 0); mete('p3', '2026-12-29', 9, 1, 1);   // hace dos semanas: ganan p1 y p2
mete('p3', '2027-01-09', 20, 2, 0); mete('p3', '2027-01-05', 9, 1, 1);
const pide = async (pid, ahora = AHORA) => { const tok = await firma('u' + pid, ahora), r = await srv.fetch(new Request('https://x/ranking?yo=' + pid, { headers: { authorization: 'Bearer ' + tok } }), env, {}, () => ahora); return [r.status, await r.json()]; };

test('los puntos, del servidor; quien se los pone no los tiene y quien no está en la lista no sale', async () => {
  assert.equal((await srv.fetch(new Request('https://x/ranking'), env, {}, () => AHORA)).status, 401);
  const [s, { p }] = await pide('p2'); assert.equal(s, 200); assert.deepEqual(Object.keys(p), ['p1', 'p2', 'p3']);
  assert.deepEqual(p.p1, { nombre: 'Marta', c: '3.10.1.2', f: 'abc', weeks: { '2026-12-14': { neta: 50.5, resp: 60, ok: 52 }, '2026-12-28': { neta: 1, resp: 1, ok: 1, des }, '2027-01-11': { neta: 0.67, resp: 3, ok: 1 } } });
  assert.deepEqual(p.p3.weeks, { '2027-01-04': { neta: 0.67, resp: 2, ok: 1, fin: true } }, 'ni la semana inventada ni la que no ganó');
  const L = Object.entries(p).map(([id, v]) => Ranking.fila(id, v)), R = Ranking.crear({ ahora: () => ({ key: HOY, hour: 12, min: 0 }), ids: () => undefined });
  assert.deepEqual(R.filas(L, '2027-01-11').map(r => [r.pos, r.id]), [[1, 'p2'], [2, 'p1']]); assert.deepEqual([...R.victorias(L).rayas].sort(), [['p1', 2], ['p3', 1]], 'la corona empatada, por su desempate');
});
test('Firestore se lee una vez por minuto; si falla, vale lo último, y los puntos siguen al día', async () => {
  const n = leido; await pide('p1', AHORA + 1); assert.equal(leido, n); cae = true; mete('p2', HOY, 10, 2, 0);
  const [s, { p }] = await pide('p1', AHORA + 2 * MIN); assert.equal(s, 200); assert.ok(leido > n); assert.equal(p.p2.weeks['2027-01-11'].neta, 2); cae = false;
});
