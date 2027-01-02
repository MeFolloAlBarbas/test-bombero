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
sq.prepare("INSERT INTO rk_des VALUES ('2026-12-28', 'p1', 1, '[]', 40, 3, 4, 1, 1)").run();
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

test('desempate: solo quien ha empatado y ha acabado, una vez, con el reloj y los puntos aquí; lo que diga Firestore no vale', async () => {
  const SAB = Date.UTC(2027, 0, 16, 20), sem = '2027-01-11', qs = [0, 1, 2, 0, 1].map((c, i) => ({ t: 'x', q: 'P' + i, o: ['a', 'b', 'c'], c }));
  const post = async (pid, ruta, b = {}, ahora = SAB) => { const r = await srv.fetch(new Request('https://x/desempate/' + ruta, { method: 'POST', headers: { authorization: 'Bearer ' + await firma('u' + pid, ahora) }, body: JSON.stringify({ yo: pid, ...b }) }), env, {}, () => ahora); return [r.status, await r.json()]; };
  sq.exec("DELETE FROM dia_resp; DELETE FROM rk_semana; UPDATE com_gente SET t = " + SAB); for (let i = 4; i <= 12; i++) sq.prepare('INSERT INTO preguntas VALUES (?, ?)').run(i, '{"c":0}');
  const pasa = pid => { for (let h = 9; h <= 20; h++) mete(pid, '2027-01-16', h, h - 8, 0); }; pasa('p1'); pasa('p2'); P.p2.weeks[sem].des = { ...des, pts: 9999 };
  assert.equal((await post('p1', 'empezar'))[0], 503, 'sin preguntas no se gasta'); sq.prepare('INSERT INTO desempate VALUES (?, ?)').run(sem, JSON.stringify(qs));
  assert.equal((await post('p3', 'empezar'))[0], 403); assert.equal((await post('p1', 'empezar', {}, SAB - 2 * 36e5))[0], 403, 'aún no está abierto');
  sq.prepare("UPDATE rk_semana SET sab = 19 WHERE pid = 'p2'").run(); assert.equal((await post('p1', 'empezar'))[0], 403, 'al otro le falta la última'); sq.prepare("UPDATE rk_semana SET sab = 20 WHERE pid = 'p2'").run();
  assert.equal((await post('p1', 'va', { a: [0] }))[0], 409);
  const [s, e] = await post('p1', 'empezar'); assert.equal(s, 200); assert.deepEqual([e.qs.length, e.queda, e.fin], [5, 6e4, false]);
  assert.equal((await pide('p2', SAB + 1))[1].p.p2.weeks[sem].des, undefined, 'el inventado, fuera');
  await post('p1', 'va', { a: [0, 1, 2] }, SAB + 9e3); assert.equal((await post('p1', 'va', { a: [1, 1, 2, 0] }, SAB + 1e4))[1].pts, 40, 'lo marcado no se cambia'); assert.equal((await post('p1', 'va', { a: [3] }))[0], 400);
  assert.deepEqual((await post('p1', 'empezar', {}, SAB + 2e4))[1].a, [0, 1, 2], 'vuelve a entrar y sigue, sin más tiempo'); assert.equal((await post('p1', 'va', { a: [0, 1, 2, 0], fin: 1 }, SAB + 69e3))[1].aciertos, 3, 'fuera de tiempo');
  const fin = await post('p1', 'empezar', {}, SAB + 7e4); assert.equal(fin[1].fin, true); assert.equal(fin[1].qs, undefined);
  await post('p2', 'empezar', {}, SAB + 1e5); await post('p2', 'va', { a: [0, 1, 2, 0], fin: 1 }, SAB + 12e4); assert.equal((await post('p2', 'va', { a: [0, 1, 2, 0, 1] }, SAB + 121e3))[1].pts, 60, 'terminado');
  const L = Object.entries((await pide('p1', SAB + 13e4))[1].p).map(([id, v]) => Ranking.fila(id, v)), R = Ranking.crear({ ahora: () => ({ key: '2027-01-16', hour: 21, min: 0 }), ids: () => undefined });
  assert.deepEqual(R.filas(L, sem).map(r => [r.pos, r.id, r.des.pts]), [[1, 'p2', 60], [2, 'p1', 40]]);
});
test('si alguien no es administrador, Firebase lo dice una vez por hora', async () => {
  const { acceso } = await import('../servidor/src/acceso.js'), { DB: D } = baseDatos(), f0 = globalThis.fetch; let n = 0, jefe = false;
  globalThis.fetch = async u => { if (String(u).includes('/admins/')) n++; return jefe ? Response.json({ fields: { pid: { stringValue: 'q1' } } }) : new Response('', { status: 404 }); };
  const y = { uid: 'uq1', pid: 'q1', sesion: { token: 't', check: '' } }, pide = t => acceso(D, y, ['test', 'mazos'], t, true);
  for (let i = 0; i < 5; i++) assert.deepEqual(await pide(AHORA + i), { dueno: false, puede: false }); assert.equal(n, 1);
  jefe = true; assert.equal((await pide(AHORA + 61 * MIN)).dueno, true); assert.equal(n, 2); globalThis.fetch = f0;
});
