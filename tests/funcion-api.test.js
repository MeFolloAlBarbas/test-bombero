// 20/12: la función que reenvía /api/… al servidor (functions/index.js) pasa método, ruta, cabeceras y cuerpo, y devuelve la respuesta tal cual.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';

test('la función /api reenvía al servidor y devuelve su respuesta', async t => {
  let visto;
  const srv = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { visto = { m: q.method, u: q.url, a: q.headers.authorization, h: q.headers.host, f: q.headers['x-forwarded-for'], b }; r.writeHead(201, { 'content-type': 'application/json', 'x-mio': '1' }); r.end('{"ok":true}'); }); }).listen(0);
  t.after(() => srv.close());   // si algo falla antes del final, que la prueba no se quede colgada
  process.env.API_DESTINO = 'http://localhost:' + srv.address().port;
  const { api } = createRequire(import.meta.url)('../functions/index.js');
  const res = { cab: {}, status(s) { this.s = s; return this; }, set(k, v) { this.cab[k] = v; }, send(b) { this.b = b; this.fin(); }, json(o) { this.b = JSON.stringify(o); this.fin(); } };
  const hecho = new Promise(r => res.fin = r);
  await api.run ? api.run({ method: 'POST', originalUrl: '/api/monkey/cambios?yo=x', headers: { authorization: 'Bearer t', host: 'mefolloalbarbas.es', 'x-forwarded-for': '1.2.3.4', 'content-type': 'application/json' }, rawBody: Buffer.from('{"a":1}') }, res)
    : api({ method: 'POST', originalUrl: '/api/monkey/cambios?yo=x', headers: { authorization: 'Bearer t', host: 'mefolloalbarbas.es', 'x-forwarded-for': '1.2.3.4', 'content-type': 'application/json' }, rawBody: Buffer.from('{"a":1}') }, res);
  await hecho;
  assert.deepEqual({ m: visto.m, u: visto.u, a: visto.a, b: visto.b, f: visto.f }, { m: 'POST', u: '/monkey/cambios?yo=x', a: 'Bearer t', b: '{"a":1}', f: undefined });
  assert.notEqual(visto.h, 'mefolloalbarbas.es');
  assert.equal(res.s, 201); assert.equal(res.cab['x-mio'], '1'); assert.equal(res.cab['cache-control'], 'no-store'); assert.equal(String(res.b), '{"ok":true}');
});

test('el toque de una racha avisa a los móviles de quien diga el servidor, y si Firebase falla el toque vale igual', async t => {
  let respuesta = { rachas: [], aviso: { para: 'p2', de: 'Pedro' } };
  const srv = http.createServer((q, r) => { q.resume(); q.on('end', () => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(respuesta)); }); }).listen(0); t.after(() => srv.close());
  process.env.API_DESTINO = 'http://localhost:' + srv.address().port;
  const req = createRequire(new URL('../functions/index.js', import.meta.url)), pon = (m, exports) => { const id = req.resolve(m); req.cache[id] = { id, filename: id, loaded: true, exports }; };
  let mandados = [], falla = false; const docs = [['t1', {}], ['t2', { viejo: 't3' }], ['t3', {}]].map(([id, d]) => ({ id, data: () => ({ pid: 'p2', ...d }) }));
  pon('firebase-admin/app', { getApps: () => [1], initializeApp() {} });
  pon('firebase-admin/firestore', { getFirestore: () => ({ collection: c => ({ where: (campo, _, v) => ({ get: async () => ({ docs: c === 'tokens' && campo === 'pid' && v === 'p2' ? docs : [] }) }) }) }) });
  pon('firebase-admin/messaging', { getMessaging: () => ({ sendEach: async L => { if (falla) throw new Error('sin permiso'); mandados.push(...L); return { successCount: L.length }; } }) });
  delete req.cache[req.resolve('./index.js')]; const { api } = req('./index.js');
  const pide = async (originalUrl = '/api/racha/toque') => { const res = { status() { return this; }, set() {}, send(b) { this.fin(JSON.parse(b)); }, json(o) { this.fin(o); } }, hecho = new Promise(r => res.fin = r); await (api.run || api)({ method: 'POST', originalUrl, headers: {}, rawBody: Buffer.from('{}') }, res); return hecho; };
  assert.deepEqual(await pide(), { rachas: [], avisados: 2 }); assert.deepEqual(mandados.map(m => m.token), ['t1', 't2']); assert.equal(mandados[0].data.title, 'Pedro te da un toque'); assert.match(mandados[0].data.link, /#racha$/);
  falla = true; const e = console.error; console.error = () => {}; assert.equal((await pide()).avisados, 0); console.error = e;
  falla = false; mandados = []; respuesta = { rachas: [] }; assert.equal((await pide()).avisados, 0); assert.equal(mandados.length, 0);
  assert.equal((await pide('/api/racha/dejar')).avisados, undefined);
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-05T11:00:00Z') }); mandados = []; respuesta = { ok: true, aviso: { para: 'p2', de: 'Javi' } };
  assert.deepEqual(await pide('/api/buzon/chulito'), { ok: true }); assert.deepEqual(mandados.map(m => m.data.title), Array(2).fill('Javi te ha lanzado un Chulito'));
  t.mock.timers.setTime(Date.parse('2027-01-05T22:30:00Z')); await pide('/api/buzon/chulito'); assert.equal(mandados.length, 2, 'de noche, no');
  mandados = []; respuesta = { modo: 2, avisos: [{ para: ['p2', 'p9'], title: 'Marta va contigo en dúo', body: 'Completo' }] }; assert.deepEqual(await pide('/api/equipo/buscar'), { modo: 2 }, 'a quién se avisa no llega a la web');
  assert.deepEqual(mandados.map(m => [m.token, m.data.title]), [['t1', 'Marta va contigo en dúo'], ['t2', 'Marta va contigo en dúo']]); assert.match(mandados[0].data.link, /#equipo$/);
});

test('un Chulito avisa una vez a quien lo recibe, con los datos del propio Chulito, y nunca de noche', async t => {
  const req = createRequire(new URL('../functions/index.js', import.meta.url)), pon = (m, exports) => { const id = req.resolve(m); req.cache[id] = { id, filename: id, loaded: true, exports }; };
  const DIA = Date.parse('2026-12-28T11:00:00Z'), id = 'a'.repeat(20), C = { [id]: { to: 'p2', from: 'p1', fromName: 'Javi', t: DIA, usado: false } }, mandados = [];
  pon('firebase-admin/app', { getApps: () => [1], initializeApp() {} });
  pon('firebase-admin/firestore', { getFirestore: () => ({ collection: c => ({ doc: i => i, where: (_, __, v) => ({ get: async () => ({ docs: c === 'tokens' && v === 'p2' ? [{ id: 't1', data: () => ({ pid: 'p2' }) }] : [] }) }) }), runTransaction: f => f({ get: async i => ({ data: () => C[i] }), update: (i, x) => Object.assign(C[i], x) }) }) });
  pon('firebase-admin/messaging', { getMessaging: () => ({ sendEach: async L => { mandados.push(...L); return { successCount: L.length }; } }) });
  delete req.cache[req.resolve('./index.js')]; const { api } = req('./index.js'); t.mock.timers.enable({ apis: ['Date'], now: DIA });
  const pide = async b => { const res = { status() { return this; }, set() {}, json(o) { this.fin(o); } }, hecho = new Promise(r => res.fin = r); await (api.run || api)({ method: 'POST', originalUrl: '/api/chulito', headers: {}, rawBody: Buffer.from(JSON.stringify(b)) }, res); return (await hecho).avisados; };
  assert.equal(await pide({ id }), 1); assert.equal(mandados[0].data.title, 'Javi te ha lanzado un Chulito'); assert.equal(mandados[0].data.body, 'Tu próxima pregunta tendrá 4 opciones');
  assert.equal(await pide({ id }), 0, 'una sola vez');
  for (const x of [{ usado: true }, { t: DIA - 6e5 }]) { Object.assign(C[id], { avisado: false, usado: false, t: DIA }, x); assert.equal(await pide({ id }), 0); }
  assert.equal(await pide({ id: 'b'.repeat(20) }), 0, 'inventado'); assert.equal(await pide({ id: '../tokens' }), 0);
  const NOCHE = Date.parse('2026-12-28T22:30:00Z'); t.mock.timers.setTime(NOCHE); Object.assign(C[id], { avisado: false, usado: false, t: NOCHE }); assert.equal(await pide({ id }), 0, 'de noche, no'); assert.equal(mandados.length, 1);
});
