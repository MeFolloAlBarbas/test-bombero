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
