// Panel → Hacienda: servidor/src/hacienda.js, hacienda-reglas.js y hacienda-libros.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import srv from '../servidor/src/index.js';
import { limpiaLectura, incompleta } from '../servidor/src/hacienda.js';
import { tareas, pendiente, aviso as avisa, plazo, triMas, faltanDe, recargo } from '../hacienda-reglas.js';
import { libro, filasGastos, filasVentas } from '../hacienda-libros.js';

let HOY; const AHORA = Date.UTC(2026, 11, 18, 11), SECRETO = 'whsec_prueba';
const sq = new DatabaseSync(':memory:'); sq.exec(fs.readFileSync(new URL('../servidor/schema.sql', import.meta.url), 'utf8'));
const num = (s, a) => Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m => m[1]))].map(n => [`?${n}`, a[n - 1]]));
const prep = s => ({ s, a: [], bind(...a) { return { ...this, a }; }, _() { return sq.prepare(this.s); }, async all() { return { results: this._().all(num(this.s, this.a)) }; }, async first() { return this._().get(num(this.s, this.a)) ?? null; }, async run() { return this._().run(num(this.s, this.a)); } });
const env = { DB: { prepare: prep, async batch(L) { for (const x of L) await x.run(); } }, STRIPE_SECRET: 'sk_test_x', STRIPE_WEBHOOK_SECRET: SECRETO };

// Firebase simulado: u1 tiene el perfil protegido con Google; u2 no.
const par = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', par.publicKey), kid: 'k1' }, b = x => Buffer.from(x).toString('base64url');
async function sesion(uid) { const t = b(JSON.stringify({ alg: 'RS256', kid: 'k1' })) + '.' + b(JSON.stringify({ aud: 'test-bombero-7268b', iss: 'https://securetoken.google.com/test-bombero-7268b', sub: uid, iat: HOY / 1000 - 10, exp: HOY / 1000 + 3600 })); return t + '.' + b(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', par.privateKey, new TextEncoder().encode(t)))); }
const FB = { 'duenos/p1': { uid: 'u1' } }; for (const n of [1, 2]) { FB[`devices/u${n}`] = { pid: 'p' + n, key: 'k' + n }; FB[`perfiles/k${n}`] = { pid: 'p' + n, nombre: 'N' + n }; }
const aStripe = [];
globalThis.fetch = async (u, o = {}) => {
  u = String(u);
  if (u.includes('/jwk/')) return Response.json({ keys: [jwk] });
  if (u.startsWith('https://api.stripe.com/')) {
    aStripe.push([o.method || 'GET', u.slice(26).split('?')[0], Object.fromEntries(new URLSearchParams(o.body || u.split('?')[1] || ''))]);
    if (u.includes('/prices')) return Response.json({ data: [{ id: 'price_1' }] });
    if (u.includes('/tax_rates')) return Response.json({ data: [{ id: 'txr_1', metadata: { app: 'test-bombero' } }] });
    if (u.includes('/checkout/sessions')) return Response.json({ id: 'cs_1', url: 'https://checkout.stripe.com/x' });
    if (u.includes('/billing_portal/configurations')) return Response.json({ data: [{ id: 'bpc_1', metadata: { app: 'test-bombero' } }] });
    if (u.includes('/billing_portal/sessions')) return Response.json({ url: 'https://billing.stripe.com/y' });
    if (u.includes('/subscriptions')) return Response.json(o.method === 'DELETE' ? { id: 'sub_1' } : { data: [{ id: 'sub_1' }] });
  }
  const d = FB[decodeURIComponent(u.split('/documents/')[1])];
  return d ? Response.json({ fields: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, { stringValue: v }])) }) : new Response('{}', { status: 404 });
};
const pide = async (n, ruta, datos) => { const h = { authorization: 'Bearer ' + await sesion('u' + n), origin: 'https://mefolloalbarbas.github.io' };
  const r = await srv.fetch(datos ? new Request('https://x/pago' + ruta, { method: 'POST', headers: h, body: JSON.stringify({ yo: 'p' + n, ...datos }) }) : new Request(`https://x/pago${ruta}${ruta.includes("?")?"&":"?"}yo=p${n}`, { headers: h }), env, {}, () => HOY);
  return { estado: r.status, ...await r.json() }; };
HOY = AHORA;
test('resumen para Hacienda: trimestre en hora de Madrid, IVA incluido y comisiones; solo el administrador', async () => {
  const { inicioMesMadrid, sumar } = await import('../servidor/src/hacienda.js');
  assert.equal(new Date(inicioMesMadrid(2026, 1)).toISOString(), '2025-12-31T23:00:00.000Z');
  assert.equal(new Date(inicioMesMadrid(2026, 7)).toISOString(), '2026-06-30T22:00:00.000Z', 'en verano, +2');
  assert.deepEqual(sumar([{ type: 'charge', amount: 1490, fee: 47 }, { type: 'charge', amount: 990, fee: 40 }, { type: 'refund', amount: -990, fee: 0 }, { type: 'stripe_fee', amount: -10, fee: 0 }]),
    { cobrado: 2480, devuelto: 990, comisiones: 97, disputado: 0, neto: 1490, base: 1231, iva: 259 });
  assert.equal((await pide(2, '/hacienda?t=2026-4')).estado, 403, 'otro usuario no lo ve');
  FB['admins/u1'] = { pid: 'p1' };
  const de = s => Math.floor(Date.UTC(2026, ...s) / 1000), pedidas = [];
  const fetch0 = globalThis.fetch;
  const M = [{ id: 'b1', type: 'charge', amount: 1490, fee: 47, created: de([1, 10]) }, { id: 'b2', type: 'charge', amount: 990, fee: 40, created: de([10, 5]) }, { id: 'b3', type: 'charge', amount: 790, fee: 37, created: de([11, 1]) }];
  globalThis.fetch = async (u, o) => { u = String(u); if (!u.includes('/balance_transactions')) return fetch0(u, o); const q = new URL(u).searchParams; pedidas.push(Object.fromEntries(q));   // de una en una, para ver que sigue página a página
    const L = M.filter(m => m.created >= +q.get('created[gte]') && m.created < +q.get('created[lt]')), i = L.findIndex(m => m.id === q.get('starting_after')) + 1; return Response.json({ data: L.slice(i, i + 1), has_more: i + 1 < L.length }); };
  const r = await pide(1, '/hacienda?t=2026-4'); globalThis.fetch = fetch0; delete FB['admins/u1']; sq.exec('DELETE FROM hac_tri');
  assert.equal(r.trimestre.cobrado, 990 + 790, 'solo octubre-diciembre'); assert.equal(r.irpf.c01, 1231 + 1471, 'el año entero, para el 130');
  assert.ok(pedidas.some(q => q['created[gte]'] === String(inicioMesMadrid(2026, 1) / 1000))); assert.ok(pedidas.some(q => q.starting_after === 'b2'), 'sigue página a página');
  assert.equal((await pide(1, '/hacienda?t=2026-5')).estado, 403, 'sin admin otra vez');
});

test('casillas del 303 y del 130: arrastran lo de los trimestres anteriores', async () => {
  const { modelos } = await import('../servidor/src/hacienda.js');
  const t1 = { base: 73860, iva: 15540, comisiones: 2820 }, G = [{ tri: 1, base: 26592, iva: 0 }, { tri: 1, base: 1380, iva: 0 }, { tri: 1, base: 1000, iva: 210 }];
  const a = modelos([t1], G);   // el ejemplo de la maqueta que aprobó Pedro
  assert.deepEqual(a.iva, { c07: 73860, c09: 15540, c10: 0, c11: 0, c12: 0, c13: 0, c27: 15540, c28: 1000, c29: 210, c30: 0, c31: 0, c36: 0, c37: 0, c45: 210, c46: 15330, c110: 0, c78: 0, c87: 0, c71: 15330 });
  assert.equal(a.irpf.c02, 33895); assert.equal(a.irpf.c03, 39965); assert.equal(a.irpf.c04, 7993); assert.equal(a.irpf.c19, -2007);
  const b = modelos([t1, { base: 200000, iva: 42000, comisiones: 0 }], G).irpf;
  assert.equal(b.c05, 7993, 'la casilla 07 de antes, aunque no se pagara'); assert.equal(b.c04, 45993); assert.equal(b.c15, 2007, 'lo negativo de antes'); assert.equal(b.c19, 45993 - 7993 - 10000 - 2007);
  const c = modelos([{ base: 0, iva: 0, comisiones: 0 }, { base: 1000, iva: 210, comisiones: 0 }], [{ tri: 1, base: 1000, iva: 300 }]);
  assert.equal(c.iva.c78, 210, 'solo hasta dejarlo a cero'); assert.equal(c.iva.c71, 0); assert.equal(c.irpf.c19, -10000);
  assert.equal(modelos([{ base: 1e7, iva: 0, comisiones: 0 }], []).irpf.extra, 200000, 'tope de 2.000 €');
});

test('gastos: solo el administrador los apunta y los borra; separa el IVA y revisa los datos', async () => {
  const g = { concepto: 'Dominio', fecha: '2026-11-03', total: 1210, iva: true };
  assert.equal((await pide(1, '/gasto', g)).estado, 403);
  FB['admins/u1'] = { pid: 'p1' };
  for (const malo of [{ concepto: ' ' }, { fecha: '2026-02-30' }, { fecha: 'x' }, { total: 0 }, { total: 1.5 }, { total: '12' }]) assert.equal((await pide(1, '/gasto', { ...g, ...malo })).estado, 400, JSON.stringify(malo));
  assert.equal((await pide(1, '/gasto', g)).ok, true); await pide(1, '/gasto', { ...g, concepto: 'De julio', fecha: '2026-07-31', iva: false });
  const f0 = globalThis.fetch; globalThis.fetch = async (u, o) => String(u).includes('/balance_transactions') ? Response.json({ data: [], has_more: false }) : f0(u, o);
  const r = await pide(1, '/hacienda?t=2026-4'); assert.deepEqual(r.gastos.map(x => [x.concepto, x.base, x.iva]), [['Dominio', 1000, 210]]); assert.equal(r.irpf.gastos, 2210, 'el año entero');
  assert.equal((await pide(1, '/hacienda?t=2026-3')).irpf.gastos, 1210, 'el 31 de julio es del tercero');
  await pide(1, '/gasto', { borrar: r.gastos[0].id }); assert.equal((await pide(1, '/hacienda?t=2026-4')).gastos.length, 0);
  globalThis.fetch = f0; delete FB['admins/u1'];
});


const sinStripe = async f => { const f0 = globalThis.fetch; globalThis.fetch = async (u, o) => /balance_transactions|\/invoices/.test(String(u)) ? Response.json({ data: [], has_more: false }) : f0(u, o); FB['admins/u1'] = { pid: 'p1' }; try { return await f(); } finally { globalThis.fetch = f0; delete FB['admins/u1']; HOY = AHORA; sq.exec('DELETE FROM facturas; DELETE FROM facturas_foto; DELETE FROM gastos_fijos; DELETE FROM hac_hecho; DELETE FROM hac_tri; DELETE FROM facturas_bien; DELETE FROM hac_doc'); } };

test('compras a la UE y de fuera: el IVA se suma y se resta, y no cambia lo que se paga', async () => {
  const { modelos } = await import('../servidor/src/hacienda.js'), T = [{ base: 100000, iva: 21000, comisiones: 3000 }];
  const a = modelos(T, [{ tri: 1, base: 2000, iva: 0, tipo: 'ue' }, { tri: 1, base: 1000, iva: 0, tipo: 'fuera' }, { tri: 1, base: 10000, iva: 2100, tipo: '21' }], true).iva;
  assert.deepEqual([a.c10, a.c11, a.c12, a.c13, a.c36, a.c37], [5000, 1050, 1000, 210, 5000, 1050]); assert.equal(a.c28, 11000); assert.equal(a.c29, 2310); assert.equal(a.c27, 22260); assert.equal(a.c71, 21000 - 2100);
  assert.equal(modelos(T, []).iva.c10, 0, 'sin saber lo de Stripe no se declara nada');
  const d = modelos([...T, ...T], []); assert.equal(d.anual.c07, 200000); assert.equal(d.cada.length, 2);
});
test('lo reclamado al banco se ve aparte y no baja solo los impuestos', async () => {
  const { sumar } = await import('../servidor/src/hacienda.js');
  const r = sumar([{ type: 'charge', amount: 1210, fee: 40 }, { type: 'adjustment', reporting_category: 'dispute', amount: -1210, fee: 2000 }]); assert.deepEqual([r.disputado, r.base, r.comisiones], [1210, 1000, 2040]);
  assert.equal(sumar([{ type: 'adjustment', reporting_category: 'dispute', amount: -1210 }, { type: 'adjustment', reporting_category: 'dispute_reversal', amount: 1210 }]).disputado, 0, 'reclamación ganada');
  assert.equal(sumar([{ type: 'refund', amount: -990 }, { type: 'refund_failure', amount: 990 }]).devuelto, 0);
});
test('qué toca: antes del alta, en plazo, tarde y con todo presentado', () => {
  assert.equal(tareas('2026-12-24', {})[0].id, '763'); assert.equal(avisa('2026-12-31', {}), null);
  assert.equal(avisa('2027-01-01', {}).title, 'Comunica tu segunda actividad'); assert.equal(avisa('2027-01-02', { 763: 'si' }), null);
  assert.equal(pendiente('2026-12-24', {}), '2027-1'); assert.equal(pendiente('2027-03-31', {}), '2027-1'); assert.equal(pendiente('2027-04-05', {}), '2027-1', 'en abril, el que hay que presentar');
  const h = { '2027-1-303': '1', '2027-1-130': '0' }; assert.equal(pendiente('2027-04-05', h), '2027-2'); assert.equal(pendiente('2027-04-05', h, ['2027-1']), '2027-1', 'falta el 349');
  assert.deepEqual(faltanDe('2027-4', { stripe: 'isp' }), ['303', '130', '349', '390']); assert.deepEqual(plazo('2027-4'), ['2028-01-01', '2028-01-30']); assert.equal(triMas('2027-4', 1), '2028-1'); assert.equal(triMas('2027-1', -1), '2026-4');
  assert.equal(tareas('2027-04-12', {})[0].id, '2027-1', 'en plazo, presentar va lo primero'); assert.match(avisa('2027-04-20', {}).title, /^Presenta los modelos 303 y 130/);
  assert.match(avisa('2027-04-20', { 763: 'si', stripe: 'exenta' }).body, /^Último día/); assert.match(avisa('2027-04-26', { 763: 'si', stripe: 'exenta', verifactu: 'si' }).body, /^Fuera de plazo desde hace 6 días/);
});
test('un gasto que se repite se apunta solo, una vez por mes, y el borrado no vuelve', () => sinStripe(async () => {
  HOY = Date.UTC(2027, 0, 31, 12);
  assert.equal((await pide(1, '/gasto', { concepto: 'Cuota', fecha: '2027-01-31', total: 8856, tipo: 'no', fijo: true })).ok, true);
  HOY = Date.UTC(2027, 2, 31, 12); const r = await pide(1, '/hacienda'); assert.equal(r.t, '2027-1'); assert.deepEqual(r.gastos.map(g => g.fecha), ['2027-01-31', '2027-02-28', '2027-03-31']); assert.equal(r.faltan.length, 0, 'la cuota no lleva factura');
  await pide(1, '/gasto', { borrar: r.gastos[1].id }); assert.equal((await pide(1, '/hacienda')).gastos.length, 2);
  await pide(1, '/gasto', { quitarFijo: r.fijos[0].id }); HOY = Date.UTC(2027, 4, 31, 12); assert.equal((await pide(1, '/hacienda?t=2027-2')).gastos.length, 0, 'ya no se repite');
}));
test('gastos: avisa de los repetidos, se completan, guardan la factura y dicen si faltan datos', () => sinStripe(async () => {
  HOY = Date.UTC(2027, 1, 10); const g = { concepto: 'Servidor', fecha: '2027-02-03', total: 500, tipo: 'ue' }, foto = { tipo: 'image/jpeg', datos: 'AAAA' }, { id } = await pide(1, '/gasto', { ...g, foto });
  assert.equal((await pide(1, '/gasto', g)).repetida, 'Servidor'); let r = await pide(1, '/hacienda'); assert.equal(r.faltan.length, 1); assert.equal(r.gastos[0].foto, 1); assert.deepEqual(r.hay349, ['2027-1']);
  assert.equal((await pide(1, '/gasto', { ...g, id, proveedor: 'X', nif: 'ie 123-4', numero: 'A1' })).ok, true, 'cambiarlo no es repetirlo'); r = await pide(1, '/hacienda'); assert.equal(r.faltan.length, 0); assert.equal(r.gastos[0].nif, 'IE1234'); assert.deepEqual(r.empresas, [{ proveedor: 'X', nif: 'IE1234', tipo: 'ue', concepto: 'Servidor' }], 'para rellenarla sola la próxima vez');
  assert.equal((await pide(1, '/gasto', { ...g, fecha: '2027-02-09', proveedor: 'X', nif: 'IE1234', numero: 'A1' })).repetida, 'Servidor', 'mismo número');
  assert.deepEqual([(await pide(1, '/foto?id=' + id)).datos, (await pide(2, '/foto?id=' + id)).estado], ['AAAA', 403]);
  for (const f of [{ tipo: 'text/html', datos: 'AAAA' }, { tipo: 'image/jpeg', datos: '<x>' }]) assert.equal((await pide(1, '/gasto', { ...g, repe: true, foto: f })).estado, 400);
  assert.equal((await pide(1, '/gasto', { ...g, repe: true, tipo: 'constructor' })).estado, 400); assert.equal((await pide(1, '/gasto', { ...g, id: 999, repe: true })).estado, 404);
  await pide(1, '/gasto', { borrar: id }); assert.equal((await pide(1, '/foto?id=' + id)).estado, 404);
}));
test('presentado: se guarda con su resultado y se deshace; claves raras, no', () => sinStripe(async () => {
  HOY = Date.UTC(2027, 3, 5); assert.equal((await pide(2, '/hecho', { clave: 'stripe', valor: 'isp' })).estado, 403); await pide(1, '/hecho', { clave: '2027-1-303', valor: 15330 }); await pide(1, '/hecho', { clave: '2027-1-130', valor: 0 });
  let r = await pide(1, '/hacienda'); assert.equal(r.t, '2027-2'); assert.equal(r.hechos['2027-1-303'], '15330'); await pide(1, '/hecho', { clave: '2027-1-303', valor: null }); assert.equal((await pide(1, '/hacienda')).t, '2027-1');
  assert.equal((await pide(1, '/hecho', { clave: 'otra', valor: 1 })).estado, 400);
}));
test('leer una factura: propone datos limpios; sin IA o si falla, se rellena a mano', () => sinStripe(async () => {
  const foto = { tipo: 'image/jpeg', datos: 'AAAA' }; assert.equal((await pide(1, '/leer', { foto })).estado, 503);
  env.AI = { run: async () => ({ response: '```json\n{"proveedor":" Hosting  SL ","nif":"b-1234","numero":"F1","fecha":"2027-02-30","concepto":"Dominio","total":12.1,"moneda":"eur","iva":21,"pais":"ES"}\n```' }) };
  const r = await pide(1, '/leer', { foto }); assert.deepEqual([r.proveedor, r.nif, r.fecha, r.total, r.moneda, r.tipo], ['Hosting SL', 'B1234', '', 1210, 'EUR', '21']);
  let n = 0; env.AI = { run: async (m, b) => { n++; if (b.guided_json) throw new Error('no admitido'); assert.match(b.messages[0].content[0].text, /solo con un JSON/); return { choices: [{ message: { content: '{"proveedor":"Otra","total":5}' } }] }; } }; assert.equal((await pide(1, '/leer', { foto })).proveedor, 'Otra', 'segundo intento'); assert.equal(n, 2);
  env.AI = { run: async () => { throw new Error('caída'); } }; assert.equal((await pide(1, '/leer', { foto })).estado, 502); delete env.AI;
  assert.equal(limpiaLectura({ iva: 0, pais: 'IE' }).tipo, 'ue'); assert.equal(limpiaLectura({ iva: 0, pais: 'US' }).tipo, 'fuera'); assert.equal(limpiaLectura({ iva: 0, pais: '' }).tipo, ''); assert.equal(limpiaLectura(null).total, 0);
}));
test('libros: facturas de Stripe por fecha de pago, devoluciones, gastos y descuadre; el Excel se puede leer', () => sinStripe(async () => {
  HOY = Date.UTC(2027, 3, 5); await pide(1, '/gasto', { concepto: 'IA', fecha: '2027-03-03', total: 1000, tipo: 'fuera', proveedor: 'A & B', nif: 'US1', numero: '7' });
  const s = (...a) => Date.UTC(2027, ...a) / 1000, f0 = globalThis.fetch; globalThis.fetch = async (u, o) => String(u).includes('/invoices') ? Response.json({ data: [{ id: 'in1', number: 'A-1', amount_paid: 1210, created: s(-1, 30), status_transitions: { paid_at: s(0, 2) } }, { id: 'in0', number: 'A-0', amount_paid: 1210, created: s(-1, 30), status_transitions: { paid_at: s(-1, 30) } }, { id: 'in2', amount_paid: 0, created: s(1, 1) }] })
    : String(u).includes('/balance_tr') ? Response.json({ data: [{ id: 't1', type: 'charge', amount: 1210, fee: 0, created: s(0, 2) }, { id: 't2', type: 'refund', amount: -1210, source: 're_1', created: s(0, 5) }] }) : f0(u, o);
  const r = await pide(1, '/libros?t=2027-1'); globalThis.fetch = f0; assert.deepEqual(r.ventas.map(v => [v.fecha, v.numero, v.total]), [['2027-01-02', 'A-1', 1210], ['2027-01-05', 're_1', -1210]]); assert.equal(r.descuadre, 0);
  const V = filasVentas(r.ventas), G = filasGastos(r.gastos); assert.ok(V.every(f => f.length === V[0].length) && G.every(f => f.length === G[0].length)); assert.equal(G[1][16], 'S'); assert.equal(G[1][20], 2.1);
  const { zipStore, readZip } = await import('../monkey/zip-reader.js'); const z = await readZip(zipStore(libro(r))); assert.ok(z); if (process.env.LIBROS) fs.writeFileSync(process.env.LIBROS, Buffer.from(await zipStore(libro(r)).arrayBuffer()));
}));
test('los gastos de la tabla anterior pasan a la nueva una sola vez', () => {
  const db = new DatabaseSync(':memory:'), esq = fs.readFileSync(new URL('../servidor/schema.sql', import.meta.url), 'utf8'); db.exec(esq); db.exec("INSERT INTO gastos (fecha, concepto, base, iva) VALUES ('2027-01-01', 'a', 100, 21), ('2027-01-02', 'b', 5, 0)");
  db.exec(esq); db.exec(esq); assert.deepEqual(db.prepare('SELECT concepto, tipo FROM facturas').all().map(x => [x.concepto, x.tipo]), [['a', '21'], ['b', 'no']]);
});
test('un trimestre cerrado se pide a Stripe una sola vez; el abierto, siempre; y la copia de prueba no vale para la clave real', () => sinStripe(async () => {
  const f0 = globalThis.fetch, clave = env.STRIPE_SECRET; let n = 0; globalThis.fetch = async (u, o) => { if (!String(u).includes('/balance_tr')) return f0(u, o); n++; const q = new URL(u).searchParams, c = Date.UTC(2027, 1, 1) / 1000; return Response.json({ data: +q.get('created[gte]') <= c && c < +q.get('created[lt]') ? [{ id: 'a', type: 'charge', amount: 1210, fee: 10, created: c }] : [], has_more: false }); };
  try {
    HOY = Date.UTC(2027, 3, 2); await pide(1, '/hacienda?t=2027-1'); await pide(1, '/hacienda?t=2027-1'); assert.equal(n, 2, 'recién acabado, aún se pide');
    HOY = Date.UTC(2027, 3, 12); n = 0; const a = await pide(1, '/hacienda?t=2027-1'), b = await pide(1, '/hacienda?t=2027-1'); assert.equal(n, 1); assert.deepEqual(a, b); assert.equal(a.trimestre.base, 1000);
    n = 0; assert.equal((await pide(1, '/hacienda?t=2027-2')).irpf.c01, 1000); assert.equal(n, 1, 'solo el abierto'); env.STRIPE_SECRET = 'sk_live_x'; n = 0; await pide(1, '/hacienda?t=2027-1'); assert.equal(n, 1);
  } finally { globalThis.fetch = f0; env.STRIPE_SECRET = clave; }
}));
test('un aparato: el IVA entero ya y el IRPF al 26 % al año por días, hasta agotarlo; hasta 300 € entero', async () => {
  const { amortiza, modelos, rebaja } = await import('../servidor/src/hacienda.js'), b = { fecha: '2027-04-01', base: 100000 };
  assert.equal(amortiza(b, 2027, 1), 0); assert.equal(amortiza(b, 2027, 2), Math.round(26000 * 91 / 365)); assert.equal(amortiza(b, 2028, 4), 26071, 'año bisiesto');
  let s = 0; for (let a = 2027; a < 2040; a++) s += amortiza(b, a, 4); assert.equal(s, 100000, 'nunca más de lo que costó');
  const T = { base: 500000, iva: 105000, comisiones: 0 }, g = { tri: 1, base: 100000, iva: 21000, tipo: '21', bien: 1, fecha: '2027-01-01' }, r = modelos([T], [g], false, { anio: 2027, bienes: [g] });
  assert.equal(r.iva.c29, 21000); assert.equal(r.irpf.gastos, Math.round(26000 * 90 / 365)); assert.equal(r.irpf.aparatos, r.irpf.gastos);
  const caro = { ...g, base: 400000, iva: 84000 }, c = modelos([T], [caro], false, { anio: 2027, bienes: [caro] }).iva; assert.deepEqual([c.c28, c.c30, c.c31, c.c46], [0, 400000, 84000, 21000]);
  assert.deepEqual([900000, 900001, 1000001, 1100001, 1200001].map(rebaja), [10000, 7500, 5000, 2500, 0]);
});
test('de un año a otro pasan el IVA a favor y lo ganado', () => sinStripe(async () => {
  HOY = Date.UTC(2027, 11, 20); await pide(1, '/gasto', { concepto: 'Servidor', fecha: '2027-12-10', total: 12100, tipo: '21', proveedor: 'A', nif: 'B', numero: '1' });
  HOY = Date.UTC(2028, 0, 10); let r = await pide(1, '/hacienda?t=2027-4'); assert.equal(r.iva.c71, -2100); r = await pide(1, '/hacienda?t=2028-1'); assert.deepEqual([r.iva.c110, r.iva.c78, r.iva.c87], [2100, 0, 2100]); assert.equal(r.irpf.gastos, 0, 'los gastos, no'); assert.equal(r.irpf.c13, 10000);
}));
test('cambiar la cuota cambia también las siguientes, solo si se pide; aparato y justificante se guardan', () => sinStripe(async () => {
  HOY = Date.UTC(2027, 0, 31, 12); const q = { concepto: 'Cuota', fecha: '2027-01-31', tipo: 'no' }, { id } = await pide(1, '/gasto', { ...q, total: 8951, fijo: true });
  await pide(1, '/gasto', { ...q, id, total: 9000, proximos: true }); HOY = Date.UTC(2027, 1, 28, 12); let r = await pide(1, '/hacienda'); assert.deepEqual(r.gastos.map(g => g.base), [9000, 9000]); await pide(1, '/gasto', { ...q, id, total: 9100 }); HOY = Date.UTC(2027, 2, 31, 12); r = await pide(1, '/hacienda'); assert.deepEqual(r.gastos.map(g => g.base), [9100, 9000, 9000]);
  const o = await pide(1, '/gasto', { concepto: 'Portátil', fecha: '2027-02-01', total: 121000, tipo: '21', bien: true }), p = await pide(1, '/gasto', { concepto: 'Ratón', fecha: '2027-02-02', total: 3000, tipo: '21', bien: true }); r = await pide(1, '/hacienda'); assert.deepEqual([o.id, p.id].map(i => r.gastos.find(g => g.id === i).bien), [1, 0]);
  const foto = { tipo: 'application/pdf', datos: 'AAAA' }; assert.equal((await pide(2, '/justificante', { clave: '2027-1-303', foto })).estado, 403); await pide(1, '/justificante', { clave: '2027-1-303', foto }); assert.equal((await pide(1, '/justificante', { clave: 'x', foto })).estado, 400);
  assert.deepEqual((await pide(1, '/hacienda')).docs, ['2027-1-303']); assert.equal((await pide(1, '/foto?clave=2027-1-303')).datos, 'AAAA'); assert.equal((await pide(1, '/libros?t=2027-1')).bienes.length, 1);
}));

test('el recargo por presentar tarde sube un 1 % por mes completo', () => {
  assert.equal(recargo('2027-04-20', '2027-04-20', 10000), null);
  assert.deepEqual(['2027-04-21', '2027-05-19', '2027-05-20', '2028-04-19', '2028-04-20'].map(h => recargo('2027-04-20', h, 10000).pct), [1, 1, 2, 12, 15]);
  assert.deepEqual(recargo('2027-04-20', '2027-04-21', 10000), { pct: 1, total: 75, intereses: false });
  assert.equal(recargo('2027-04-20', '2027-06-01', -500).total, 0);
});
