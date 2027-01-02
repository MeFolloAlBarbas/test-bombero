// El buzón (servidor/src/buzon.js): Chulitos y mensajes del ranking, con el servidor de verdad. Y el paso de lo que había en Firestore (scripts/buzon-trae.mjs).
import { baseDatos, firma, jwk } from './servidor-prueba.js'; import test from 'node:test'; import assert from 'node:assert/strict'; import srv from '../servidor/src/index.js'; import { SQL, chulito, charla } from '../scripts/buzon-trae.mjs';
const { sq, DB } = baseDatos(), HOY = '2027-01-05', AHORA = Date.UTC(2027, 0, 5, 11), DIA = 864e5; globalThis.fetch = async u => (String(u).includes('/jwk/') ? Response.json({ keys: [jwk] }) : new Response('', { status: 404 }));
for (const p of ['ana', 'bea', 'cris', 'dani']) sq.prepare('INSERT INTO com_gente VALUES (?, ?, ?, ?)').run('u' + p, p, p[0].toUpperCase() + p.slice(1), AHORA);
for (let i = 1; i <= 12; i++) sq.prepare('INSERT INTO preguntas VALUES (?, ?)').run(i, JSON.stringify({ id: i, t: 'x', q: 'P', o: ['a', 'b', 'c'], o4: 'd', c: 0, porque: '' }));
sq.prepare('INSERT INTO plan VALUES (?, ?)').run(HOY, JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])); sq.exec("INSERT INTO dia_nuevo VALUES ('ana', '0'), ('bea', '0'), ('cris', '0'), ('dani', '0')");
const pide = async (p, ruta, b, ahora = AHORA) => { sq.prepare('UPDATE com_gente SET t = ?').run(ahora); const r = await srv.fetch(new Request('https://x' + ruta + (b ? '' : '?yo=' + p), { method: b ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + await firma('u' + p, ahora) }, ...(b && { body: JSON.stringify({ yo: p, ...b }) }) }), { DB }, {}, () => ahora); return { s: r.status, ...await r.json() }; };
const buz = async (p, t) => (await pide(p, '/dia', null, t)).buz;

test('Chulitos: dos al día por persona, llega con /dia, lo gasta su respuesta y quien lo lanzó se entera una vez', async () => {
  assert.equal((await srv.fetch(new Request('https://x/buzon'), { DB }, {}, () => AHORA)).status, 401);
  const id = 'a'.repeat(36), a = await pide('ana', '/buzon/chulito', { para: 'bea', id }); assert.deepEqual([a.s, a.aviso], [200, { para: 'bea', de: 'Ana' }]);
  const otra = await pide('ana', '/buzon/chulito', { para: 'bea', id }); assert.deepEqual([otra.s, otra.aviso], [200, undefined], 'el mismo envío, repetido, no lanza otro');
  assert.equal((await pide('cris', '/buzon/chulito', { para: 'bea' })).s, 200); assert.equal((await pide('dani', '/buzon/chulito', { para: 'bea' })).s, 409);
  for (const para of ['ana', 'nadie', 7, undefined]) assert.equal((await pide('ana', '/buzon/chulito', { para })).s, 404);
  const b = await buz('bea'); assert.deepEqual(b.chu.map(x => x.fromName), ['Ana', 'Cris']); assert.deepEqual((await buz('ana')).chu, []);
  await pide('ana', '/dia/responder', { dia: HOY, hora: 9, o: 1, chu: id }); assert.equal((await buz('bea')).chu.length, 2, 'el de otro no se gasta');
  await pide('bea', '/dia/responder', { dia: HOY, hora: 9, o: 1, sab: 'Ana', chu: id }); await pide('bea', '/dia/responder', { dia: HOY, hora: 10, o: 0, sab: 'Cris', chu: b.chu[1].id });
  assert.deepEqual((await buz('bea')).chu, []); assert.deepEqual((await buz('ana')).lan.map(x => [x.toName, x.res]), [['Bea', 'ko']]); assert.equal((await buz('cris')).lan[0].res, 'ok');
  await pide('bea', '/buzon/visto', { id }); assert.equal((await buz('ana')).lan.length, 1, 'solo lo da por visto quien lo lanzó'); await pide('ana', '/buzon/visto', { id }); assert.deepEqual((await buz('ana')).lan, []);
});

test('mensajes: hasta cuatro seguidos, la respuesta los sustituye, solo los ven los dos y caducan a los 7 días', async () => {
  const manda = (de, para, texto, antes, t) => pide(de, '/buzon/mensaje', { para, texto, antes }, t); let c;
  for (let i = 1; i <= 4; i++) { const r = await manda('ana', 'bea', 'm' + i, c && { de: c.de, m: c.m }, AHORA + i); c = r.c; assert.equal(c.m.length, i); }
  assert.equal((await manda('ana', 'bea', 'm5', { de: c.de, m: c.m })).s, 409);
  assert.deepEqual((await buz('bea')).msj, [c]); assert.deepEqual((await buz('ana')).msj, [c]); assert.deepEqual((await buz('cris')).msj, []);
  const r = await manda('bea', 'ana', 'sí', { de: 'ana', m: ['m1'] }); assert.deepEqual([r.c, r.cambio], [undefined, c], 'sin haber leído lo último no se pisa');
  const s = await manda('bea', 'ana', ' <b>sí</b> ', { de: c.de, m: c.m }, AHORA + 9); assert.deepEqual([s.c.de, s.c.m], ['bea', ['<b>sí</b>']]); assert.deepEqual((await buz('ana')).msj, [s.c]);
  for (const t of ['', '  ', 'x'.repeat(301), 5, { a: 1 }]) assert.equal((await manda('ana', 'bea', t)).s, 400); assert.equal((await manda('ana', 'ana', 'yo')).s, 404);
  const [x, y] = await Promise.all([manda('cris', 'dani', 'a'), manda('dani', 'cris', 'b')]); assert.equal([x, y].filter(z => z.c).length, 1, 'a la vez, entra uno');
  assert.deepEqual((await buz('ana', AHORA + 8 * DIA)).msj, []); assert.equal(sq.prepare("SELECT COUNT(*) AS n FROM charlas WHERE id = 'ana_bea'").get().n, 0);
});

test('lo de Firestore pasa una vez, sin pisar lo nuevo', () => {
  const mete = (t, L) => sq.prepare(SQL[t]).run(JSON.stringify(L)), F = { from: 'ana', to: 'dani', fromName: 'Ana', toName: 'Dani', dia: HOY, t: 5, usado: false, visto: false };
  mete('chulitos', [chulito('f1', F), chulito('f2', { ...F, usado: true, q: 7, res: 'ok', t2: 9 })]); sq.exec("UPDATE chulitos SET usado = 1 WHERE id = 'f1'"); mete('chulitos', [chulito('f1', F)]);
  assert.deepEqual(sq.prepare("SELECT usado, q, res FROM chulitos WHERE id IN ('f1', 'f2') ORDER BY id").all().map(x => ({ ...x })), [{ usado: 1, q: null, res: null }, { usado: 1, q: '7', res: 'ok' }]);
  const m = (t, x) => charla('bea_dani', { de: 'bea', para: 'dani', m: [x], t: { toMillis: () => t } }), lee = () => sq.prepare("SELECT m FROM charlas WHERE id = 'bea_dani'").get().m;
  mete('charlas', [m(100, 'a')]); mete('charlas', [m(90, 'vieja')]); assert.equal(lee(), '["a"]'); mete('charlas', [m(110, 'nueva')]); assert.equal(lee(), '["nueva"]');
});

test('la sesión se recuerda 12 horas, y al cambiar algo de la cuenta se vuelve a mirar en el acto', async () => {
  const f0 = globalThis.fetch, pedidos = [], t = AHORA + 20 * DIA; let veto = false;
  const F = { 'devices/uana': { pid: 'ana', key: 'k' }, 'perfiles/k': { pid: 'ana', nombre: 'Ana Dos' } };
  globalThis.fetch = async u => { u = String(u); if (u.includes('/jwk/')) return f0(u); const k = decodeURIComponent(u.split('/documents/')[1]); pedidos.push(k); const d = veto && k === 'vetados/uana' ? { pid: 'ana' } : F[k]; return d ? Response.json({ fields: Object.fromEntries(Object.entries(d).map(([a, v]) => [a, { stringValue: v }])) }) : new Response('', { status: 404 }); };
  sq.prepare("UPDATE com_gente SET t = ?").run(t); const ve = async (d, ruta = '/buzon', b) => (await srv.fetch(new Request('https://x' + ruta + (b ? '' : '?yo=ana'), { method: b ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + await firma('uana', t + d) }, ...(b && { body: JSON.stringify({ yo: 'ana' }) }) }), { DB }, {}, () => t + d)).status;
  assert.equal(await ve(11.9 * 36e5), 200); assert.equal(pedidos.length, 0);
  assert.equal(await ve(12e3, '/buzon/sesiones', true), 200); veto = true; assert.equal(await ve(13e3), 403, 'expulsado: en el acto'); veto = false; assert.equal(await ve(14e3), 200);
  assert.equal(sq.prepare("SELECT nombre AS n FROM com_gente WHERE uid = 'uana'").get().n, 'Ana Dos'); globalThis.fetch = f0;
});
