// Pagos (servidor/src/pago.js): solo el aviso firmado de Stripe da acceso; sin Google ni casilla no se empieza a pagar.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import srv from '../servidor/src/index.js';
import { firmaValida, hastaDe } from '../servidor/src/pago.js';

const AHORA = Date.UTC(2026, 11, 18, 11), SECRETO = 'whsec_prueba';
const sq = new DatabaseSync(':memory:'); sq.exec(fs.readFileSync(new URL('../servidor/schema.sql', import.meta.url), 'utf8'));
const num = (s, a) => Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m => m[1]))].map(n => [`?${n}`, a[n - 1]]));
const prep = s => ({ s, a: [], bind(...a) { return { ...this, a }; }, _() { return sq.prepare(this.s); }, async all() { return { results: this._().all(num(this.s, this.a)) }; }, async first() { return this._().get(num(this.s, this.a)) ?? null; }, async run() { return this._().run(num(this.s, this.a)); } });
const env = { DB: { prepare: prep }, STRIPE_SECRET: 'sk_test_x', STRIPE_WEBHOOK_SECRET: SECRETO };

// Firebase simulado: u1 tiene el perfil protegido con Google; u2 no.
const par = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', par.publicKey), kid: 'k1' }, b = x => Buffer.from(x).toString('base64url');
async function sesion(uid) { const t = b(JSON.stringify({ alg: 'RS256', kid: 'k1' })) + '.' + b(JSON.stringify({ aud: 'test-bombero-7268b', iss: 'https://securetoken.google.com/test-bombero-7268b', sub: uid, iat: AHORA / 1000 - 10, exp: AHORA / 1000 + 3600 })); return t + '.' + b(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', par.privateKey, new TextEncoder().encode(t)))); }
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
  const r = await srv.fetch(datos ? new Request('https://x/pago' + ruta, { method: 'POST', headers: h, body: JSON.stringify({ yo: 'p' + n, ...datos }) }) : new Request(`https://x/pago${ruta}${ruta.includes("?")?"&":"?"}yo=p${n}`, { headers: h }), env, {}, () => AHORA);
  return { estado: r.status, ...await r.json() }; };
async function firma(cuerpo, t = AHORA / 1000, secreto = SECRETO) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return `t=${t},v1=${Buffer.from(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${t}.${cuerpo}`))).toString('hex')}`; }
const aviso = async (ev, cab) => { const c = JSON.stringify(ev); return (await srv.fetch(new Request('https://x/pago/aviso', { method: 'POST', headers: { 'stripe-signature': cab ?? await firma(c) }, body: c }), env, {}, () => AHORA)).status; };
const sub = (status, extra = {}) => ({ id: 'sub_1', status, metadata: { pid: 'p1', producto: 'ambos' }, items: { data: [{ current_period_end: AHORA / 1000 + 30 * 86400 }] }, ...extra });
const acceso = (ruta, n = 1) => srv.fetch(new Request(`https://x/${ruta}?yo=p${n}`, { headers: { authorization: 'Bearer ' + 'x' } }), env, {}, () => AHORA);

test('firma de Stripe: buena, cambiada, con otro secreto o vieja', async () => {
  const c = '{"a":1}';
  assert.ok(await firmaValida(c, await firma(c), SECRETO, AHORA));
  assert.ok(!await firmaValida(c + ' ', await firma(c), SECRETO, AHORA), 'otro cuerpo');
  assert.ok(!await firmaValida(c, await firma(c, AHORA / 1000, 'otro'), SECRETO, AHORA), 'otro secreto');
  assert.ok(!await firmaValida(c, await firma(c, AHORA / 1000 - 301), SECRETO, AHORA), 'repetida más tarde');
  assert.ok(!await firmaValida(c, '', SECRETO, AHORA)); assert.ok(!await firmaValida(c, await firma(c), '', AHORA), 'sin secreto en el servidor, nada vale');
});

test('hasta cuándo da acceso una suscripción', () => {
  assert.equal(hastaDe(sub('active'), AHORA), AHORA + 32 * 864e5);
  assert.equal(hastaDe({ status: 'active', current_period_end: AHORA / 1000 }, AHORA), AHORA + 2 * 864e5, 'versión antigua del API');
  assert.equal(hastaDe(sub('canceled'), AHORA), AHORA); assert.equal(hastaDe(sub('unpaid'), AHORA), AHORA);
});

test('empezar a pagar: solo con Google y la casilla; nunca da acceso por sí solo', async () => {
  assert.match((await pide(2, '/empezar', { producto: 'test', acepto: true })).error, /protege/);
  assert.match((await pide(1, '/empezar', { producto: 'test' })).error, /casilla/);
  assert.equal((await pide(1, '/empezar', { producto: 'otro', acepto: true })).estado, 400);
  const r = await pide(1, '/empezar', { producto: 'ambos', acepto: true });
  assert.equal(r.url, 'https://checkout.stripe.com/x');
  const [, , d] = aStripe.find(x => x[1] === 'checkout/sessions');
  assert.equal(d.mode, 'subscription'); assert.equal(d['allowed_payment_method_types[0]'], 'card', 'solo tarjeta (con Apple y Google Pay)'); assert.equal(d['line_items[0][tax_rates][0]'], 'txr_1', 'con el IVA incluido'); assert.equal(d.client_reference_id, 'p1'); assert.equal(d['subscription_data[metadata][producto]'], 'ambos');
  assert.equal(d.success_url, 'https://mefolloalbarbas.github.io/?pago=ok#perfil');
  assert.equal(sq.prepare("SELECT COUNT(*) n FROM consentimientos WHERE pid = 'p1'").get().n, 1, 'queda la prueba de la casilla');
  assert.deepEqual((await pide(1, '')).licencias, [], 'volver de Stripe no da acceso: solo el aviso firmado');
});

test('avisos de Stripe: dan, renuevan y quitan el acceso; los falsos no hacen nada', async () => {
  assert.equal(await aviso({ type: 'customer.subscription.created', data: { object: sub('active') } }, 't=1,v1=00'), 400);
  assert.equal(sq.prepare('SELECT COUNT(*) n FROM licencias').get().n, 0);
  assert.equal(await aviso({ type: 'checkout.session.completed', data: { object: { client_reference_id: 'p1', customer: 'cus_1' } } }), 200);
  assert.equal(await aviso({ type: 'customer.subscription.created', data: { object: sub('active') } }), 200);
  assert.deepEqual((await pide(1, '')).licencias.map(l => l.producto).sort(), ['mazos', 'test'], '«las dos» abre las dos');
  assert.match((await pide(1, '/empezar', { producto: 'test', acepto: true })).error, /Ya tienes/);
  assert.equal((await pide(1, '/portal', {})).url, 'https://billing.stripe.com/y');
  await aviso({ type: 'customer.subscription.deleted', data: { object: sub('canceled') } });
  assert.deepEqual((await pide(1, '')).licencias, [], 'de baja: sin acceso');
  assert.equal((await pide(2, '/portal', {})).estado, 404, 'sin suscripción no hay portal');
});

test('si falla la renovación: 14 días con acceso y luego se corta; otro mes sin pagar no da más', async () => {
  const D = 864e5, mes = (status, desde) => ({ type: 'customer.subscription.updated', data: { object: sub(status, { items: { data: [{ current_period_start: desde / 1000, current_period_end: (desde + 30 * D) / 1000 }] } }) } });
  const licencia = () => sq.prepare("SELECT hasta FROM licencias WHERE pid = 'p1' AND producto = 'mazos'").get().hasta;
  await aviso(mes('active', AHORA)); assert.equal(licencia(), AHORA + 32 * D); assert.equal((await pide(1, '')).impago, undefined);
  assert.equal((await pide(1, '')).licencias[0].hasta, AHORA + 30 * D, 'se enseña el día en que Stripe vuelve a cobrar, no el margen');
  await aviso(mes('past_due', AHORA)); assert.equal(licencia(), AHORA + 14 * D, 'no el mes entero que ya adelanta Stripe');
  assert.equal((await pide(1, '')).impago, AHORA + 14 * D);
  await aviso(mes('past_due', AHORA + 30 * D)); assert.equal(licencia(), AHORA + 14 * D, 'el segundo mes no vuelve a dar 14 días');
  await aviso(mes('active', AHORA)); assert.equal(licencia(), AHORA + 32 * D, 'pagado'); assert.equal((await pide(1, '')).impago, undefined);
  await aviso(mes('past_due', AHORA - 20 * D));   // el margen ya ha pasado
  const r = await pide(1, ''); assert.deepEqual(r.licencias.map(l => l.producto).sort(), ['mazos', 'test'], 'la suscripción se sigue viendo, para cambiar la tarjeta'); assert.ok(r.impago < AHORA);
  assert.match((await pide(1, '/empezar', { producto: 'test', acepto: true })).error, /cobro pendiente/, 'no se contrata otra encima');
  await aviso({ type: 'customer.subscription.deleted', data: { object: sub('canceled') } }); assert.deepEqual([(await pide(1, '')).licencias, (await pide(1, '')).impago], [[], undefined]);
});

test('avisarme de la venta: una por persona, se cambia y se quita; no da acceso', async () => {
  assert.equal((await pide(2, '/reservar', { producto: 'otro' })).estado, 400);
  await pide(2, '/reservar', { producto: 'test' }); await pide(2, '/reservar', { producto: 'ambos' });
  const r = await pide(2, ''); assert.equal(r.reserva, 'ambos'); assert.deepEqual(r.licencias, []);
  assert.equal(sq.prepare('SELECT COUNT(*) n FROM reservas').get().n, 1); assert.equal((await pide(1, '')).reserva, null, 'la de otro no se ve');
  await pide(2, '/reservar', { producto: null }); assert.equal((await pide(2, '')).reserva, null);
});

test('desistir corta la suscripción y queda apuntado', async () => {
  await aviso({ type: 'customer.subscription.created', data: { object: sub('active') } });
  const r = await pide(1, '/desistir', {}); assert.deepEqual((await pide(1, '')).licencias, [], 'al momento, sin esperar al aviso');
  assert.equal(r.canceladas, 1); assert.ok(aStripe.some(x => x[0] === 'DELETE' && x[1] === 'subscriptions/sub_1'));
  assert.equal(sq.prepare("SELECT subs FROM desistimientos WHERE pid = 'p1'").get().subs, '["sub_1"]');
});

test('preparar Stripe: no duplica precios ni la página de baja, y rehace el aviso', async () => {
  const { preparar, EVENTOS } = await import('../scripts/stripe-preparar.mjs');
  const hechas = [], hay = { prices: new Set(['test_mes']), portal: false, avisos: [{ id: 'we_viejo', url: 'https://test-bombero-api.pedro-ireneo.workers.dev/pago/aviso' }] };
  const stripe = async (ruta, d, m = 'POST') => { hechas.push([m, ruta, d]);
    if (ruta === 'prices' && m === 'GET') return { data: hay.prices.has(d['lookup_keys[]']) ? [{}] : [] };
    if (ruta === 'tax_rates' && m === 'GET') return { data: [] };
    if (ruta === 'billing_portal/configurations' && m === 'GET') return { data: hay.portal ? [{ metadata: { app: 'test-bombero' } }] : [] };
    if (ruta === 'webhook_endpoints' && m === 'GET') return { data: hay.avisos };
    if (ruta === 'webhook_endpoints') return { secret: 'whsec_nuevo' };
    return {}; };
  let secreto; const log = console.log; console.log = () => {}; await preparar(stripe, s => { secreto = s; }); console.log = log;
  const creados = hechas.filter(([m, r]) => m === 'POST' && r === 'prices').map(x => x[2]);
  assert.deepEqual(creados.map(x => [x.lookup_key, x.unit_amount, x.tax_behavior]), [['mazos_mes', '990', 'inclusive'], ['ambos_mes', '1490', 'inclusive'], ['bcm_mazos_mes', '990', 'inclusive'], ['bcm_test_mes', '790', 'inclusive'], ['bcm_ambos_mes', '1490', 'inclusive']]);
  assert.ok(hechas.some(([m, r]) => m === 'DELETE' && r === 'webhook_endpoints/we_viejo'));
  assert.deepEqual(Object.values(hechas.findLast(([m, r]) => m === 'POST' && r === 'webhook_endpoints')[2]).slice(1), EVENTOS);
  assert.equal(secreto, 'whsec_nuevo');
  const iva = hechas.find(([m, r]) => m === 'POST' && r === 'tax_rates')[2]; assert.equal(iva.percentage, '21'); assert.equal(iva.inclusive, 'true');
});

test('resumen para Hacienda: trimestre en hora de Madrid, IVA incluido y comisiones; solo el administrador', async () => {
  const { inicioMesMadrid, sumar } = await import('../servidor/src/pago.js');
  assert.equal(new Date(inicioMesMadrid(2026, 1)).toISOString(), '2025-12-31T23:00:00.000Z');
  assert.equal(new Date(inicioMesMadrid(2026, 7)).toISOString(), '2026-06-30T22:00:00.000Z', 'en verano, +2');
  assert.deepEqual(sumar([{ type: 'charge', amount: 1490, fee: 47 }, { type: 'charge', amount: 990, fee: 40 }, { type: 'refund', amount: -990, fee: 0 }, { type: 'stripe_fee', amount: -10, fee: 0 }]),
    { cobrado: 2480, devuelto: 990, comisiones: 97, neto: 1490, base: 1231, iva: 259 });
  assert.equal((await pide(2, '/hacienda?t=2026-4')).estado, 403, 'otro usuario no lo ve');
  FB['admins/u1'] = { pid: 'p1' };
  const de = s => Math.floor(Date.UTC(2026, ...s) / 1000), pedidas = [];
  const fetch0 = globalThis.fetch;
  globalThis.fetch = async (u, o) => { u = String(u); if (u.includes('/balance_transactions')) { const q = new URL(u).searchParams; pedidas.push(Object.fromEntries(q));
    return Response.json(q.get('starting_after') ? { data: [{ id: 'b3', type: 'charge', amount: 790, fee: 37, created: de([11, 1]) }], has_more: false }
      : { data: [{ id: 'b1', type: 'charge', amount: 1490, fee: 47, created: de([1, 10]) }, { id: 'b2', type: 'charge', amount: 990, fee: 40, created: de([10, 5]) }], has_more: true }); }
    return fetch0(u, o); };
  const r = await pide(1, '/hacienda?t=2026-4'); globalThis.fetch = fetch0; delete FB['admins/u1'];
  assert.equal(r.trimestre.cobrado, 990 + 790, 'solo octubre-diciembre'); assert.equal(r.irpf.c01, 1231 + 1471, 'el año entero, para el 130');
  assert.equal(pedidas[0]['created[gte]'], String(inicioMesMadrid(2026, 1) / 1000)); assert.equal(pedidas[1].starting_after, 'b2', 'sigue página a página');
  assert.equal((await pide(1, '/hacienda?t=2026-5')).estado, 403, 'sin admin otra vez');
});

test('casillas del 303 y del 130: arrastran lo de los trimestres anteriores', async () => {
  const { modelos } = await import('../servidor/src/pago.js');
  const t1 = { base: 73860, iva: 15540, comisiones: 2820 }, G = [{ tri: 1, base: 26592, iva: 0 }, { tri: 1, base: 1380, iva: 0 }, { tri: 1, base: 1000, iva: 210 }];
  const a = modelos([t1], G);   // el ejemplo de la maqueta que aprobó Pedro
  assert.deepEqual(a.iva, { c07: 73860, c09: 15540, c28: 1000, c29: 210, c46: 15330, c78: 0, c71: 15330 });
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

test('cada oposición se paga aparte: contratar una no abre la otra, y desistir de una no corta la otra', async () => {
  sq.exec("DELETE FROM licencias; DELETE FROM impagos");
  assert.equal((await pide(1, '/empezar', { producto: 'bcm-ambos', acepto: true })).estado, 503, 'cerrada: no se vende');
  env.BCM_ABIERTA = 'si';
  const suya = (id, producto) => sub('active', { id, metadata: { pid: 'p1', producto } });
  await aviso({ type: 'checkout.session.completed', data: { object: { client_reference_id: 'p1', customer: 'cus_1' } } });
  await aviso({ type: 'customer.subscription.created', data: { object: suya('sub_m', 'ambos') } });
  assert.equal((await pide(1, '/empezar', { producto: 'bcm-ambos', acepto: true })).url, 'https://checkout.stripe.com/x', 'con la del Ayuntamiento puede contratar la otra');
  const s = aStripe.filter(x => x[1] === 'checkout/sessions').at(-1)[2]; assert.equal(s['subscription_data[metadata][producto]'], 'bcm-ambos'); assert.equal(aStripe.filter(x => x[1] === 'prices').at(-1)[2]['lookup_keys[]'], 'bcm_ambos_mes');
  await aviso({ type: 'customer.subscription.created', data: { object: suya('sub_b', 'bcm-ambos') } });
  const tiene = async () => (await pide(1, '')).licencias.map(l => l.producto).sort(); assert.deepEqual(await tiene(), ['bcm-mazos', 'bcm-test', 'mazos', 'test']);
  const antes = globalThis.fetch, borradas = []; globalThis.fetch = async (u, o = {}) => { u = String(u); if (!u.includes('/subscriptions')) return antes(u, o); if (o.method === 'DELETE') { borradas.push(u.split('/').pop()); return Response.json({}); } return Response.json({ data: [{ id: 'sub_m', metadata: { producto: 'ambos' } }, { id: 'sub_b', metadata: { producto: 'bcm-ambos' } }] }); };
  assert.equal((await pide(1, '/desistir', { opo: 'bcm' })).canceladas, 1); assert.deepEqual(borradas, ['sub_b']); assert.deepEqual(await tiene(), ['mazos', 'test']);
  await pide(1, '/desistir', {}); assert.deepEqual(borradas, ['sub_b', 'sub_m']); assert.deepEqual(await tiene(), []);
  globalThis.fetch = antes; delete env.BCM_ABIERTA;
});
