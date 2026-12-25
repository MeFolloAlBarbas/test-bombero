// Lo que intentaría alguien con malas intenciones (revisión de seguridad, 25/12/2026): peticiones a la vez para saltarse los topes, soluciones antes de
// tiempo, perfiles con un identificador puesto a mano, avisos de Stripe desordenados y llenar la base de datos. SQLite real y Firebase simulado.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { DatabaseSync } from 'node:sqlite';
import srv from '../servidor/src/index.js'; import { TOPE, TOPE_RAP } from '../servidor/src/test.js'; import { TOPE_CLAVES, TOPE_ENVIOS, TOPE_LETRAS } from '../servidor/src/monkey.js';
import { tirada } from '../servidor/src/dia.js'; import { SIN_ESTUDIAR } from '../servidor/src/mazos.js'; import { TEMAS, EXAMENES, reservada } from '../test-reglas.js'; import { sqlBorrar } from '../scripts/borrar.mjs';
import { permite } from './reglas.js';

const esquema = fs.readFileSync(new URL('../servidor/schema.sql', import.meta.url), 'utf8'), sq = new DatabaseSync(':memory:'); sq.exec(esquema);
const num = (s, a) => Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m => m[1]))].map(n => [`?${n}`, a[n - 1]]));
// lento: como la base de datos de verdad, cada orden tarda; así las peticiones hechas a la vez leen todas antes de que ninguna escriba.
let lento = 0; const espera = () => lento && new Promise(si => { setTimeout(si, lento); });
const prep = s => ({ s, a: [], bind(...a) { return { ...this, a }; }, async all() { await espera(); return { results: sq.prepare(this.s).all(num(this.s, this.a)) }; }, async first() { await espera(); return sq.prepare(this.s).get(num(this.s, this.a)) ?? null; },
  async run() { await espera(); const r = sq.prepare(this.s).run(num(this.s, this.a)); return { meta: { changes: Number(r.changes) } }; } });
const SK = 'a'.repeat(20), ARCHIVOS = { 'mazos.json': [{ sk: SK }], [SK + '/bloques.json']: Object.fromEntries(Array.from({ length: 900 }, (_, i) => [i, 0])), [SK + '/b0.json']: Object.fromEntries(Array.from({ length: 900 }, (_, i) => [i, { q: i }])) };
const env = { STRIPE_SECRET: 'sk_live_x', STRIPE_WEBHOOK_SECRET: 'whsec_prueba', ASSETS: { async fetch(u) { const x = ARCHIVOS[new URL(u).pathname.slice(1)]; return x ? Response.json(x) : new Response('', { status: 404 }); } },
  DB: { prepare: prep, async batch(L) { sq.exec('BEGIN'); try { const r = L.map(x => ({ results: sq.prepare(x.s).all(num(x.s, x.a)), meta: {} })); sq.exec('COMMIT'); return r; } catch (e) { sq.exec('ROLLBACK'); throw e; } } } };
let id = 0; for (const t of TEMAS) for (let k = 0; k < 30; k++) { id++; sq.prepare('INSERT INTO preguntas VALUES (?, ?)').run(id, JSON.stringify({ id, q: 'P' + id, o: ['a', 'b', 'c'], c: id % 3, t, porque: 'P', src: { m: 'x' } }));
  sq.prepare('INSERT INTO rapidas VALUES (?, ?)').run(id, JSON.stringify({ q: 'R', o: ['a', 'b', 'c'], c: 0 })); sq.prepare('INSERT INTO textos VALUES (?, ?)').run(id, JSON.stringify(['Art. 1', '', 'Ley', 'La {solución}'])); }
sq.exec(esquema);   // rehace los índices, como cada carga

const par = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', par.publicKey), kid: 'k1' }, b64 = x => Buffer.from(x).toString('base64url');
async function sesion(uid, ahora) { const t = b64(JSON.stringify({ alg: 'RS256', kid: 'k1' })) + '.' + b64(JSON.stringify({ aud: 'test-bombero-7268b', iss: 'https://securetoken.google.com/test-bombero-7268b', sub: uid, iat: ahora / 1000 - 10, exp: ahora / 1000 + 3600 }));
  return t + '.' + b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', par.privateKey, new TextEncoder().encode(t)))); }
const FB = {}, persona = (n, pid = 'p' + n) => { FB['devices/u' + n] = { pid, key: 'k' + n }; FB['perfiles/k' + n] = { pid, nombre: 'N' + n }; }; for (let n = 1; n <= 9; n++) persona(n);
let claves = 0; globalThis.fetch = async u => { u = String(u); if (u.includes('/jwk/')) { claves++; return Response.json({ keys: [jwk] }); } const d = FB[decodeURIComponent(u.split('/documents/')[1])];
  return d ? Response.json({ fields: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, { stringValue: v }])) }) : new Response('{}', { status: 404 }); };
const AHORA = Date.UTC(2026, 11, 30, 11), DIA = 864e5;   // miércoles 30/12, 12:00 en Madrid
async function pide(n, ruta, datos, ahora = AHORA) { const h = { authorization: 'Bearer ' + await sesion('u' + n, ahora) }, yo = FB['devices/u' + n].pid;
  const r = await srv.fetch(datos ? new Request('https://x' + ruta, { method: 'POST', headers: h, body: typeof datos === 'string' ? datos : JSON.stringify({ yo, ...datos }) }) : new Request(`https://x${ruta}${ruta.includes('?') ? '&' : '?'}yo=${encodeURIComponent(yo)}`, { headers: h }), env, {}, () => ahora);
  return { estado: r.status, ...await r.json() }; }
const veces = async (n, f) => { lento = 40; try { return await Promise.all(Array.from({ length: n }, (_, i) => f(i))); } finally { lento = 0; } }, da = n => sq.prepare('INSERT OR IGNORE INTO test_acceso VALUES (?, 1)').run('p' + n), calla = async f => { const e = console.error; console.error = () => {}; try { return await f(); } finally { console.error = e; } };

test('Test: pedir muchas tandas a la vez no se salta el tope del día', async () => {
  da(1); await pide(1, '/test'); const R = await veces(40, () => pide(1, '/test/empezar', { tipo: 'tema', temas: ['EPI', 'NRBQ'], n: 30 })), n = R.reduce((a, r) => a + (r.preguntas?.length || 0), 0);
  assert.equal(n, TOPE); assert.ok(R.every(r => [200, 429].includes(r.estado)));
  const P = await veces(30, () => pide(1, '/test/rapidas', { temas: [], n: 50 })); assert.equal(P.reduce((a, r) => a + (r.preguntas?.length || 0), 0), TOPE_RAP);
  assert.equal((await pide(1, '/test/empezar', { tipo: 'sim' }, AHORA + DIA)).preguntas.length, 90, 'mañana, otra vez'); assert.equal((await pide(1, '/test/rapidas', { temas: [], n: 50 }, AHORA + DIA)).preguntas.length, 50); });

test('Tarjetas: a la vez tampoco se pasa del tope de nuevas sin estudiar', async () => {
  sq.exec("INSERT INTO maz_acceso VALUES ('p1', 1)"); sq.prepare('INSERT INTO maz_entregas VALUES (?, ?, ?, ?)').run('p1', '2026-12-29', 'otro', JSON.stringify(Array.from({ length: SIN_ESTUDIAR - 60 }, (_, i) => i)));
  const R = await veces(5, i => pide(1, '/mazos/tarjetas', { sk: SK, ids: Array.from({ length: 60 }, (_, k) => String(i * 60 + k)) }));
  assert.equal(R.reduce((a, r) => a + Object.keys(r.tarjetas || {}).length, 0), 60);
  sq.exec("DELETE FROM maz_entregas"); assert.equal(Object.keys((await pide(1, '/mazos/tarjetas', { sk: SK, ids: ['1', '2'] })).tarjetas).length, 2); sq.exec("DELETE FROM maz_entregas"); });

test('Comodines: uno ganado no se gasta en dos preguntas a la vez, y el 50/50 repetido tacha siempre las mismas', async () => {
  sq.prepare('INSERT OR REPLACE INTO plan VALUES (?, ?)').run('2026-12-30', JSON.stringify(Array.from({ length: 12 }, (_, i) => 3 * (i + 1)))); sq.exec("INSERT INTO dia_tir VALUES ('p2', '2026-12-22', 'ext'), ('p2', '2026-12-22b', 'manc')");
  const R = await veces(4, i => pide(2, '/dia/comodin', { dia: '2026-12-30', hora: 9 + i, t: 'f50' })); assert.deepEqual(R.map(r => r.estado).sort(), [200, 403, 403, 403]);
  assert.equal(sq.prepare("SELECT COUNT(*) n FROM dia_gasto WHERE pid = 'p2'").get().n, 1);
  sq.exec("INSERT INTO dia_tir VALUES ('p3', '2026-12-22', 'ext')"); const X = await veces(12, () => pide(3, '/dia/comodin', { dia: '2026-12-30', hora: 9, t: 'f50' })); assert.equal(new Set(X.map(r => JSON.stringify(r.x))).size, 1, 'con dos distintas se sabría la buena');
  assert.equal((await pide(3, '/dia/comodin', { dia: '2026-12-30', hora: 9, t: 'esc' })).estado, 409); });
test('Comodines de la Comunidad de Madrid: lo mismo', async () => {
  for (const [i, t] of EXAMENES.bcm.TEMAS.entries()) for (let k = 1; k <= 4; k++) sq.prepare('INSERT INTO preguntas VALUES (?, ?)').run(901000 + i * 1000 + k, JSON.stringify({ id: 901000 + i * 1000 + k, t, q: 'P', o: ['a', 'b', 'c', 'd'], c: 3 }));
  sq.prepare('INSERT INTO bcm_plan VALUES (?, ?)').run('2026-12-30', JSON.stringify(Array.from({ length: 12 }, (_, i) => 901001 + i * 1000))); sq.exec("INSERT INTO bcm_dia_nuevo VALUES ('p2', '2026-12-01'); INSERT INTO bcm_tir VALUES ('p2', '2026-12-22', 'ext')"); env.BCM_ABIERTA = 'si';
  const R = await veces(4, i => pide(2, '/dia/comodin', { opo: 'bcm', dia: '2026-12-30', hora: 9 + i, t: 'f50' })); delete env.BCM_ABIERTA;
  assert.deepEqual(R.map(r => r.estado).sort(), [200, 403, 403, 403]); assert.equal(sq.prepare("SELECT COUNT(*) n FROM bcm_gasto").get().n, 1); });

test('El duelo no enseña una pregunta guardada para Hoy', async () => {
  const futura = 99, k = 100; assert.ok(reservada({ id: futura })); sq.prepare('INSERT INTO apartados VALUES (?, ?)').run('x', JSON.stringify([[k, futura, 101]])); const hoy = Math.round(Date.parse('2026-12-30') / DIA);
  sq.prepare('INSERT INTO test_duelo VALUES (?, ?, ?)').run('p4', 'madrid', JSON.stringify({ [k]: [0, 1, hoy - 3, hoy - 1] })); sq.exec("INSERT INTO dia_nuevo VALUES ('p4', '2026-12-01')"); const T = AHORA + 18e5;   // otra media hora: el índice se vuelve a leer
  assert.equal((await pide(4, '/test/duelo/responde', { k, id: futura, o: (futura + 1) % 3 }, T)).estado, 200);
  const m = await pide(4, '/test/duelo', {}, T + DIA); assert.ok(!JSON.stringify([m.parejas, m.preguntas]).includes(`"id":${futura}`), 'ni ella ni su solución');
  assert.equal((await pide(4, '/test/duelo/responde', { k, id: 101, o: 0 }, T)).estado, 200); assert.ok(101 in JSON.parse(sq.prepare("SELECT j FROM test_duelo WHERE pid = 'p4' AND opo = 'madrid'").get().j), 'la que tocaba sí cuenta'); });

test('Open: mientras dura, sus preguntas no salen con solución por ningún otro sitio; con el ranking, sí', async () => {
  const H = (h, m = 0) => Date.UTC(2027, 0, 30, h - 1, m); da(5); const e = await pide(5, '/open/empezar', {}, H(10, 5)); assert.equal(e.preguntas.length, 95); const suyas = new Set(e.preguntas.map(q => q.id));
  const t = await pide(5, '/test/texto', { id: e.preguntas[0].id }, H(10, 6)); assert.equal(t.estado, 403); assert.ok(!t.texto); assert.equal((await pide(5, '/test/texto', { id: [...Array(id).keys()].slice(1).find(x => !suyas.has(x) && x % 3) }, H(10, 6))).estado, 200, 'las demás, como siempre');
  for (const [ruta, b] of [['/test/empezar', { tipo: 'sim' }], ['/test/empezar', { tipo: 'sim' }], ['/test/rapidas', { temas: [], n: 50 }], ['/test/demo', { tipo: 'tema', temas: TEMAS }]]) { const r = await pide(5, ruta, b, H(10, 7)); assert.equal(r.estado, 200, ruta); assert.ok(!r.preguntas.some(q => suyas.has(q.id)), ruta); }
  assert.equal((await pide(5, '/test/texto', { id: e.preguntas[0].id }, H(21, 1))).estado, 200); });

test('Un perfil con un identificador puesto a mano no abre lo de otro ni rompe el ranking', async () => {
  await pide(6, '/monkey/bcm/envio', { dev: 'A', e: { 'c:secreta': { s: { p: 'review' }, m: 1 } } });
  // Las reglas nuevas ya no dejan crearlo; el servidor tampoco lo acepta, por si ya hubiera alguno.
  const D = new Map([['devices/u20', { key: 'k20', pid: 'p6|bcm' }]]); assert.ok(!permite(D, { uid: 'u20', google: true }, 'create', 'perfiles/k20', { pid: 'p6|bcm', nombre: 'Malo' }));
  persona(20, 'p6|bcm'); const r = await pide(20, '/monkey/cambios?v=0'); assert.equal(r.estado, 403); assert.ok(!JSON.stringify(r).includes('secreta'));
  assert.equal((await pide(20, '/monkey/envio', { dev: 'B', e: { 'c:secreta': { s: { del: 1 }, m: 9e15 } } })).estado, 403);
  for (const pid of ['constructor', 'i-u1', 'a/b', '__proto__']) { persona(21, pid); assert.equal((await pide(21, '/cartas', {})).estado, 403, pid); }
  assert.equal((await pide(6, '/monkey/bcm/cambios?v=0')).envios.length, 1, 'su dueño, como siempre'); });

test('El traspaso ya no apunta respuestas ni tiradas de los días que lleva el servidor, y la fecha de una respuesta vieja es la de su día', async () => {
  sq.prepare('INSERT OR REPLACE INTO plan VALUES (?, ?)').run('2026-12-28', JSON.stringify(Array.from({ length: 12 }, (_, i) => 3 * (i + 20))));
  let d = '2026-12-22'; while (await tirada('p7', d) === 'none') d = new Date(Date.parse(d) + DIA).toISOString().slice(0, 10); const T = Math.max(AHORA, Date.parse(d) + 12 * 36e5);
  await pide(7, '/dia/traspaso', { tir: { [d]: await tirada('p7', d) }, daily: { '2026-12-28': { 9: { id: 60, a: 0, t: 1 } } } }); assert.deepEqual((await pide(7, '/dia/mias')).banco, []);
  await pide(7, '/dia/traspaso', { tir: { [d]: await tirada('p7', d) } }, T); assert.equal(sq.prepare("SELECT COUNT(*) n FROM dia_tir WHERE pid = 'p7'").get().n, 0);
  sq.prepare('INSERT OR REPLACE INTO plan VALUES (?, ?)').run('2026-12-07', JSON.stringify(Array.from({ length: 12 }, (_, i) => 3 * (i + 40)))); const antes = globalThis.fetch;
  globalThis.fetch = async u => String(u).includes('rk/todo') ? Response.json({ fields: { p: { mapValue: { fields: { p7: { mapValue: { fields: { weeks: { mapValue: { fields: { '2026-12-07': {} } } } } } } } } } } }) : antes(u);
  try { await pide(7, '/dia/historia', { daily: { '2026-12-07': { 9: { id: 120, a: 0, t: 1 }, 10: { id: 123, a: 0, t: Date.UTC(2026, 11, 7, 10) } } } }); } finally { globalThis.fetch = antes; }
  assert.deepEqual(sq.prepare("SELECT t FROM dia_resp WHERE pid = 'p7' ORDER BY hora").all().map(x => x.t), [Date.UTC(2026, 11, 7, 12), Date.UTC(2026, 11, 7, 10)]); });
test('Invitaciones: no cuenta una respuesta con fecha anterior a la invitación', async () => {
  sq.exec("INSERT INTO inv_codigos VALUES ('p8', 'AAAAAAA')"); sq.prepare("INSERT INTO invitados (pid, de, t) VALUES ('p7', 'p8', ?)").run(AHORA); assert.deepEqual((({ n, esperan }) => [n, esperan])(await pide(8, '/invitar', null, AHORA + 1e5)), [0, 1]);
  await pide(7, '/dia/responder', { dia: '2026-12-30', hora: 9, o: 0 }, AHORA + 1e5); assert.deepEqual((({ n, esperan }) => [n, esperan])(await pide(8, '/invitar', null, AHORA + 2e5)), [1, 0]); });

const aviso = async (tipo, o, created, ahora = AHORA) => { const c = JSON.stringify({ type: 'customer.subscription.' + tipo, created, data: { object: { metadata: { pid: 'p9', producto: 'test' }, items: { data: [{ current_period_start: AHORA / 1000, current_period_end: AHORA / 1000 + 30 * 86400 }] }, ...o } } }), t = ahora / 1000;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('whsec_prueba'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), v = Buffer.from(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${t}.${c}`))).toString('hex');
  return (await srv.fetch(new Request('https://x/pago/aviso', { method: 'POST', headers: { 'stripe-signature': `t=${t},v1=${v}` }, body: c }), env, {}, () => ahora)).status; };
const hasta = () => sq.prepare("SELECT hasta FROM licencias WHERE pid = 'p9' AND producto = 'test'").get()?.hasta;
test('Avisos de Stripe repetidos o desordenados: no devuelven el acceso cortado ni quitan el pagado', async () => {
  const S = AHORA / 1000, FIN = AHORA + 32 * DIA;
  assert.equal(await aviso('updated', { id: 'A', status: 'active' }, S), 200); assert.equal(hasta(), FIN); await aviso('created', { id: 'A', status: 'incomplete' }, S); assert.equal(hasta(), FIN, 'el de «creada» llega después del de «activa»');
  await aviso('updated', { id: 'A', status: 'past_due' }, S + 50); assert.equal(hasta(), AHORA + 14 * DIA); await aviso('updated', { id: 'A', status: 'active' }, S + 10); assert.equal(hasta(), AHORA + 14 * DIA, 'uno anterior al impago no lo perdona');
  assert.equal(sq.prepare("SELECT COUNT(*) n FROM impagos WHERE pid = 'p9'").get().n, 1); await aviso('updated', { id: 'A', status: 'active' }, S + 60); assert.equal(hasta(), FIN, 'pagado');
  await aviso('deleted', { id: 'A', status: 'canceled' }, S + 100); assert.equal(hasta(), AHORA); await aviso('updated', { id: 'A', status: 'active' }, S + 60); assert.equal(hasta(), AHORA, 'repetido tras la baja'); await aviso('updated', { id: 'A', status: 'active' }, S + 100); assert.equal(hasta(), AHORA);
  await aviso('created', { id: 'B', status: 'active' }, S + 200); assert.equal(hasta(), FIN, 'vuelve a contratar'); await aviso('updated', { id: 'C', status: 'canceled' }, S + 210); assert.equal(hasta(), FIN, 'el final de otra suscripción no corta la que está pagada'); });

test('Monkey: tope diario de lo que guarda cada cuenta y nada que luego no se pueda leer', async () => {
  const e = { 'c:a': { s: { p: 'review' }, m: 1 } }, envia = (e, a = AHORA) => pide(3, '/monkey/envio', { dev: 'A', e }, a), gasto = (k, x) => sq.prepare(`UPDATE mk_tope SET ${k} = ?`).run(x);
  assert.equal((await envia(e)).estado, 200); for (const [k, x] of [['n', TOPE_ENVIOS], ['claves', TOPE_CLAVES], ['letras', TOPE_LETRAS]]) { gasto(k, x); const r = await envia(e); assert.equal(r.estado, 429, k); gasto(k, 0); }
  assert.equal(sq.prepare("SELECT COUNT(*) n FROM mk_envios WHERE pid = 'p3'").get().n, 1, 'lo rechazado no se guarda'); gasto('n', TOPE_ENVIOS); assert.equal((await envia(e, AHORA + DIA)).estado, 200, 'mañana, otra vez');
  for (const x of [{ 'c:a': 'texto' }, { 'c:a': null }, { 'c:a': { s: 'texto', m: 1 } }, { 'c:a': { s: {}, m: 'z' } }, { ['c:' + 'x'.repeat(2000)]: { s: {}, m: 1 } }]) assert.equal((await envia(x, AHORA + DIA)).estado, 400);
  assert.equal((await envia({ 'r:2026-12-30:A': { s: [['x', 'y', 'g']], m: 1 }, 's:config': { s: {}, m: 2 }, 'c:n': { s: { nv: 1 }, m: 3 }, 'y:1:A': { m: 1 } }, AHORA + DIA)).estado, 200);
  assert.equal((await pide(3, '/monkey/cambios?v=0', null, AHORA + 4 * DIA)).foto, true, 'y se junta sin fallar'); });

test('Peticiones mal formadas: un error claro, nunca un fallo del servidor', async () => {
  da(5); await pide(5, '/pago/reservar', { producto: 'constructor' }); assert.equal(sq.prepare("SELECT COUNT(*) n FROM reservas").get().n, 0);
  const raras = ['constructor', '__proto__', ['test'], ['AAAAAAA'], { a: 1 }, 1e999, -1, '', null, true], malas = [];
  await calla(async () => { for (const [ruta, campos] of Object.entries({ '/test/demo': { tipo: 'tema', temas: ['EPI'], opo: 0 }, '/test/empezar': { tipo: 'tema', temas: ['EPI'], n: 10, opo: 0 }, '/test/acabar': { id: 1, a: [] }, '/test/rapidas': { temas: [], n: 25 }, '/test/rapidas/vistas': { v: { 1: 1 } }, '/test/texto': { id: 1 }, '/test/duelo': { fallos: [], opo: 0 },
    '/test/duelo/responde': { k: 1, id: 1, o: 0 }, '/test/duelo/leer': { ids: [1] }, '/test/duelo/demo': { ids: [1], a: [1] }, '/dia/responder': { dia: '2026-12-30', hora: 9, o: 0, id: 1, sab: '' }, '/dia/comodin': { dia: '2026-12-30', hora: 9, t: 'f50', n: 3 }, '/dia/estreno': { dia: '2026-12-30', resp: {} }, '/dia/traspaso': { tir: {}, gasto: {}, daily: {} },
    '/comunidad/publicar': { tema: 'T', q: 'Pregunta larga', o: ['a', 'b'], c: 0, porque: 'Porque es así', ojo: '' }, '/comunidad/responder': { id: 1, o: 0 }, '/comunidad/votar': { id: 1, v: 1 }, '/open/voto': { v: 1 }, '/open/guardar': { a: [], entregar: 1 }, '/equipo/unirse': { c: 'AAAAAAA' }, '/invitar': { codigo: 'AAAAAAA' }, '/sugerencia': { texto: 'x', ctx: '' }, '/cartas': {},
    '/monkey/envio': { dev: 'A', e: {} }, '/monkey/bloqueo': { dev: 'A', que: 'coger' }, '/pago/reservar': { producto: 'test' }, '/pago/empezar': { producto: 'test', acepto: true }, '/mazos/tarjetas': { sk: SK, ids: ['1'] }, '/widget/vincular': { cod: 'AAAAAAAA' } }))
    for (const k of Object.keys(campos)) for (const x of raras) { const r = await pide(5, ruta, { ...campos, [k]: x }); if (r.estado === 500) malas.push([ruta, k, JSON.stringify(x)].join(' ')); }
    for (const c of ['null', '5', '"x"', '[]', '{', '{"yo":{"a":1}}']) for (const ruta of ['/test/demo', '/dia/responder', '/comunidad/votar', '/monkey/envio', '/pago/reservar', '/equipo/crear', '/invitar', '/open/voto', '/sugerencia', '/cartas', '/widget/mios']) if ((await pide(5, ruta, c)).estado === 500) malas.push(ruta + ' ' + c); });
  assert.deepEqual(malas, []);
  const r = await srv.fetch(new Request('https://x/equipo/crear', { method: 'POST', headers: { 'content-length': '50000000' }, body: '{}' }), env, {}, () => AHORA); assert.equal(r.status, 413, 'lo enorme se rechaza sin leerlo'); });
test('Sugerencias: cinco al día también a la vez; una sesión con firma inventada no hace volver a pedir las claves de Google cada vez', async () => {
  let k = 0; const R = await veces(9, i => pide(8, '/sugerencia', { texto: 'Hola ' + i }, AHORA + i)); assert.equal(R.filter(r => r.estado === 200).length, 5);
  claves = 0; for (k = 0; k < 6; k++) assert.equal((await srv.fetch(new Request('https://x/cartas', { method: 'POST', headers: { authorization: 'Bearer ' + b64(JSON.stringify({ alg: 'RS256', kid: 'falsa' + k })) + (await sesion('u1', AHORA + 5 * DIA)).replace(/^[^.]+/, '') }, body: '{}' }), env, {}, () => AHORA + 5 * DIA)).status, 401);
  assert.ok(claves <= 1, 'peticiones a Google: ' + claves); });
test('Borrar a una persona vacía todas las tablas con su identificador, menos lo que obliga a guardar la ley', () => {
  const s = sqlBorrar('ana111'), quedan = sq.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(x => x.name).filter(t => sq.prepare(`PRAGMA table_info(${t})`).all().some(c => c.name === 'pid') && !s.includes(`DELETE FROM ${t} WHERE pid = 'ana111'`));
  assert.deepEqual(quedan.sort(), ['consentimientos', 'desistimientos']); });
