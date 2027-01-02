// Pagos (servidor/src/pago.js): solo el aviso firmado de Stripe da acceso; sin Google ni casilla no se empieza a pagar.
import {baseDatos,firma as firmaSesion,jwk} from './servidor-prueba.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import srv from '../servidor/src/index.js';
import { firmaValida, hastaDe } from '../servidor/src/pago.js';

const AHORA = Date.UTC(2026, 11, 18, 11), SECRETO = 'whsec_prueba';
const {sq,DB}=baseDatos();
const correos = []; let correoFalla = false;
const env = { DB, STRIPE_SECRET: 'sk_live_x', STRIPE_WEBHOOK_SECRET: SECRETO, CORREO: { send: async m => { if (correoFalla) throw new Error('caído'); correos.push(m); return { messageId: '1' }; } } };

// Firebase simulado: u1 tiene el perfil protegido con Google; u2 no.
const sesion=uid=>firmaSesion(uid,AHORA);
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
    if (/\/customers\/\w+$/.test(u)) return Response.json({ email: 'pago@ejemplo.es', name: 'Ana Prueba' });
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
  assert.equal((await pide(1, '/suscriptores')).estado, 403, 'quién paga, solo el administrador');
  FB['admins/u2'] = { pid: 'p2' };
  assert.deepEqual((await pide(2, '/suscriptores')).lista.map(x => [x.pid, x.producto, x.impago]).sort(), [['p1', 'mazos', false], ['p1', 'test', false]]);
  delete FB['admins/u2'];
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

test('justificante de desistimiento: al correo que se elija o al del pago, con contrato, día y hora; si falla el envío, se corta igual y se puede descargar', async () => {
  assert.equal((await pide(1, '/desistir-datos', {})).correo, 'pago@ejemplo.es'); const antes = correos.length, cortes = () => aStripe.filter(x => x[0] === 'DELETE').length, n = cortes();
  for (const correo of ['', 'no', 'a@b', 'a@b.es, c@d.es', 'a@b.es\nBcc: x@y.es', 7]) assert.equal((await pide(1, '/desistir', { correo })).estado, 400, String(correo));
  assert.equal(cortes(), n, 'con un correo mal escrito no se corta nada'); assert.equal(correos.length, antes);
  const r = await pide(1, '/desistir', { correo: 'otro@ejemplo.es' }), m = correos.at(-1); assert.equal(r.enviado, true); assert.equal(m.to, 'otro@ejemplo.es'); assert.equal(m.bcc, 'hola@mefollolaviga.es'); assert.equal(m.text, r.texto);
  assert.match(m.text, /Presentado: 18 de diciembre de 2026 a las 12:00:00 \(hora de Madrid\)\nNombre: Ana Prueba\nCorreo: otro@ejemplo\.es\nContrato: suscripción a [^\n]+\nReferencia: sub_1\n/);
  await pide(1, '/desistir', {}); assert.equal(correos.at(-1).to, 'pago@ejemplo.es', 'una web sin actualizar: al correo del pago');
  correoFalla = true; const f = await pide(1, '/desistir', { correo: 'otro@ejemplo.es' }); correoFalla = false; assert.equal(f.estado, 200); assert.equal(f.enviado, false); assert.match(f.texto, /Presentado: 18 de diciembre/);
});

test('preparar Stripe: no duplica precios ni la página de baja, y rehace el aviso', async () => {
  const { preparar, EVENTOS } = await import('../scripts/stripe-preparar.mjs');
  const hechas = [], hay = { prices: new Set(['test_mes', 'ambos_mes']), portal: false, avisos: [{ id: 'we_viejo', url: 'https://test-bombero-api.pedro-ireneo.workers.dev/pago/aviso' }] };
  const stripe = async (ruta, d, m = 'POST') => { hechas.push([m, ruta, d]);
    if (ruta === 'prices' && m === 'GET') return { data: hay.prices.has(d['lookup_keys[]']) ? [{ unit_amount: d['lookup_keys[]'] === 'test_mes' ? 790 : 1803 }] : [] };
    if (ruta === 'tax_rates' && m === 'GET') return { data: [] };
    if (ruta === 'billing_portal/configurations' && m === 'GET') return { data: hay.portal ? [{ metadata: { app: 'test-bombero' } }] : [] };
    if (ruta === 'webhook_endpoints' && m === 'GET') return { data: hay.avisos };
    if (ruta === 'webhook_endpoints') return { secret: 'whsec_nuevo' };
    return {}; };
  let secreto; const log = console.log; console.log = () => {}; await preparar(stripe, s => { secreto = s; }); console.log = log;
  const creados = hechas.filter(([m, r]) => m === 'POST' && r === 'prices').map(x => x[2]);
  assert.deepEqual(creados.map(x => [x.lookup_key, x.unit_amount, x.tax_behavior]), [['mazos_mes', '990', 'inclusive'], ['ambos_mes', '1490', 'inclusive'], ['bcm_mazos_mes', '990', 'inclusive'], ['bcm_test_mes', '790', 'inclusive'], ['bcm_ambos_mes', '1490', 'inclusive']]);
  assert.deepEqual(creados.map(x => x.transfer_lookup_key), [undefined, 'true', undefined, undefined, undefined], 'el que ha cambiado de precio pasa su nombre al nuevo');
  assert.ok(hechas.some(([m, r]) => m === 'DELETE' && r === 'webhook_endpoints/we_viejo'));
  assert.deepEqual(Object.values(hechas.findLast(([m, r]) => m === 'POST' && r === 'webhook_endpoints')[2]).slice(1), EVENTOS);
  assert.equal(secreto, 'whsec_nuevo');
  const iva = hechas.find(([m, r]) => m === 'POST' && r === 'tax_rates')[2]; assert.equal(iva.percentage, '21'); assert.equal(iva.inclusive, 'true');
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

test('con la clave de prueba de Stripe solo empieza el administrador: una tarjeta de prueba no puede abrir el acceso a nadie más', async () => {
  const antes = env.STRIPE_SECRET; env.STRIPE_SECRET = 'sk_test_x'; FB['duenos/p3'] = { uid: 'u3' }; FB['devices/u3'] = { pid: 'p3', key: 'k3' }; FB['perfiles/k3'] = { pid: 'p3', nombre: 'N3' };
  try {
    const n = aStripe.length;
    assert.equal((await pide(3, '/empezar', { producto: 'test', acepto: true })).estado, 503); assert.equal(aStripe.length, n, 'no se llega a pedir nada a Stripe');
    FB['admins/u3'] = { pid: 'p3' }; assert.equal((await pide(3, '/empezar', { producto: 'test', acepto: true })).estado, 200);
  } finally { env.STRIPE_SECRET = antes; for (const k of ['duenos/p3', 'devices/u3', 'perfiles/k3', 'admins/u3']) delete FB[k]; }
});

test('carta Espartano: una sola, para la primera compra de verdad; ni de prueba, ni sin pagar, ni del administrador', async () => {
  const compra = (n, status, mas = {}, admin) => aviso({ type: 'customer.subscription.updated', livemode: true, data: { object: sub(status, { id: 'sub_c' + n, metadata: { pid: 'p' + n, producto: 'bcm-test', ...(admin && { admin: '1' }) } }) }, ...mas });
  const quien = () => sq.prepare('SELECT pid, n FROM cartas_evento WHERE carta = 14').all().map(x => ({ ...x }));
  await compra(71, 'active', { livemode: false }); await compra(72, 'incomplete'); await compra(73, 'active', {}, true); assert.deepEqual(quien(), []);
  await compra(74, 'active'); await compra(75, 'active'); await compra(74, 'active'); assert.deepEqual(quien(), [{ pid: 'p74', n: 1 }]);
});

test('no se puede pagar dos veces: al empezar otra compra se cierra la página anterior, y si ya está pagada se espera al aviso', async () => {
  sq.exec("DELETE FROM licencias; DELETE FROM impagos; DELETE FROM clientes; DELETE FROM consentimientos; DELETE FROM avisos_stripe");
  const antes = globalThis.fetch, S = {}; let n = 0;   // las páginas de pago, como en Stripe
  globalThis.fetch = async (u, o = {}) => { const m = String(u).match(/\/checkout\/sessions(?:\/([^/?]+))?(\/expire)?/); if (!m) return antes(u, o);
    if (m[2]) { assert.equal(S[m[1]].status, 'open'); S[m[1]].status = 'expired'; return Response.json(S[m[1]]); }
    if (m[1]) return S[m[1]] ? Response.json(S[m[1]]) : Response.json({ error: {} }, { status: 404 });
    const id = 'cs_live_' + ++n; S[id] = { id, status: 'open', url: 'https://checkout.stripe.com/' + id, pide: Object.fromEntries(new URLSearchParams(o.body)) }; return Response.json(S[id]); };
  const compra = producto => pide(1, '/empezar', { producto, acepto: true });
  try {
    sq.prepare("INSERT INTO consentimientos VALUES ('p1', ?, 'ambos', 'cs_test_vieja')").run(AHORA - 1000);   // la de prueba de Pedro no estorba a la real
    await compra('test'); assert.ok((await compra('ambos')).url);
    assert.deepEqual([S.cs_live_1.status, S.cs_live_2.status], ['expired', 'open'], 'solo queda una por pagar');
    Object.assign(S.cs_live_2, { status: 'complete', customer: 'cus_9', subscription: 'sub_9' });
    const r = await compra('ambos'); assert.equal(r.estado, 409); assert.match(r.error, /en camino/);
    const suya = st => sub(st, { id: 'sub_9', metadata: { pid: 'p1', producto: 'test' } });
    await aviso({ type: 'customer.subscription.created', created: 10, data: { object: suya('incomplete') } });
    assert.equal((await compra('ambos')).estado, 409, 'creada y aún sin cobrar: también se espera');
    await aviso({ type: 'customer.subscription.updated', created: 11, data: { object: suya('active') } });
    assert.match((await compra('test')).error, /Ya tienes/);
    assert.ok((await compra('mazos')).url, 'lo que no tiene sí se puede contratar'); assert.equal(S.cs_live_3.pide.customer, 'cus_9', 'con el mismo cliente, aunque su aviso no haya llegado');
    await aviso({ type: 'customer.subscription.deleted', created: 12, data: { object: suya('canceled') } });
    assert.ok((await compra('test')).url, 'tras darse de baja puede volver el mismo día');
  } finally { globalThis.fetch = antes; }
});

test('pasar de Test a Las dos a mano: al cambiar en Stripe el «producto» de la misma suscripción se abren también las tarjetas, y la baja corta todo', async () => {
  const suya = (producto, status = 'active') => sub(status, { id: 'sub_mas', metadata: { pid: 'p77', producto } }), L = () => sq.prepare("SELECT producto, hasta FROM licencias WHERE pid = 'p77' AND hasta > ? ORDER BY producto").all(AHORA).map(x => x.producto);
  await aviso({ type: 'customer.subscription.created', created: 1, data: { object: suya('test') } }); assert.deepEqual(L(), ['test']);
  await aviso({ type: 'customer.subscription.updated', created: 2, data: { object: suya('ambos') } }); assert.deepEqual(L(), ['mazos', 'test']);
  await aviso({ type: 'customer.subscription.deleted', created: 3, data: { object: suya('ambos', 'canceled') } }); assert.deepEqual(L(), []);
});

test('añadir lo que falta: primero dice cuánto es hoy, se cobra justo eso y, si el banco pide confirmarlo, no cambia nada hasta que se paga', async () => {
  const S = { sub: null, pendiente: false }, antes = globalThis.fetch, hechas = [], T = AHORA / 1000, L = () => sq.prepare("SELECT producto FROM licencias WHERE pid = 'p1' AND hasta > ? ORDER BY producto").all(AHORA).map(x => x.producto).join('+');
  const pon = (producto, mas = {}) => { S.sub = { id: 'sub_amp', status: 'active', metadata: { pid: 'p1', producto }, items: { data: [{ id: 'si_1', price: { id: 'price_viejo', lookup_key: producto.replace('-', '_') + '_mes' }, current_period_start: T - 864e3, current_period_end: T + 1728e3 }] }, ...mas }; };
  globalThis.fetch = async (u, o = {}) => { const url = String(u); if (!url.startsWith('https://api.stripe.com/')) return antes(u, o);
    const ruta = url.slice(26).split('?')[0], q = Object.fromEntries(new URLSearchParams(o.body || url.split('?')[1] || '')); hechas.push([o.method, ruta, q]);
    if (ruta === 'subscriptions') return Response.json({ data: [S.sub] }); if (ruta === 'prices') return Response.json({ data: [{ id: 'price_' + q['lookup_keys[]'] }] }); if (ruta === 'invoices/create_preview') return Response.json({ total: 467 });
    if (q['metadata[producto]']) { S.sub.metadata.producto = q['metadata[producto]']; return Response.json(S.sub); }
    if (S.pendiente) return Response.json({ ...S.sub, pending_update: { expires_at: 1 }, latest_invoice: { hosted_invoice_url: 'https://invoice.stripe.com/i/x' } });
    S.sub.items.data[0].price = { id: q['items[0][price]'], lookup_key: q['items[0][price]'].slice(6) }; return Response.json({ ...S.sub, pending_update: null }); };
  const limpia = () => sq.exec("DELETE FROM licencias WHERE pid = 'p1';DELETE FROM impagos;DELETE FROM avisos_stripe WHERE ref = 'sub_amp';DELETE FROM consentimientos WHERE pid = 'p1';INSERT OR REPLACE INTO clientes VALUES ('p1', 'cus_1')");
  const llega = n => aviso({ type: 'customer.subscription.updated', created: n, data: { object: structuredClone(S.sub) } }), cobros = () => hechas.filter(x => x[2]['items[0][price]']).length;
  try {
    for (const [producto, opo, fin, abre] of [['test', {}, 'ambos', 'mazos+test'], ['bcm-mazos', { opo: 'bcm' }, 'bcm-ambos', 'bcm-mazos+bcm-test']]) {
      limpia(); pon(producto); await llega(1); hechas.length = 0; assert.equal(L(), producto);
      const v = await pide(1, '/ampliar', opo); assert.deepEqual([v.hoy, v.t, v.desde], [467, T, (T + 1728e3) * 1000]); assert.equal(cobros(), 0, 'mirar no cobra');
      for (const t of [undefined, T + 1, T - 3601, 'x']) assert.equal((await pide(1, '/ampliar', { ...opo, acepto: true, t })).estado, 409); assert.equal(cobros(), 0);
      assert.equal((await pide(1, '/ampliar', { ...opo, acepto: true, t: v.t })).ok, true); const c = hechas.find(x => x[2]['items[0][price]'])[2];
      assert.deepEqual([c['items[0][id]'], c['items[0][price]'], c.proration_behavior, c.proration_date, c.payment_behavior], ['si_1', `price_${fin.replace('-', '_')}_mes`, 'always_invoice', String(T), 'pending_if_incomplete']);
      assert.equal(L(), abre, 'al momento'); assert.equal(sq.prepare("SELECT producto FROM consentimientos WHERE sesion = 'sub_amp'").get().producto, fin, 'queda la casilla');
      await llega(2); assert.equal(S.sub.metadata.producto, fin, 'y en Stripe'); assert.equal(L(), abre); assert.match((await pide(1, '/ampliar', opo)).error, /Ya tienes las dos/);
    }
    limpia(); pon('test'); await llega(1); S.pendiente = true; assert.match((await pide(1, '/ampliar', { acepto: true, t: T })).url, /invoice\.stripe/); await llega(2); assert.equal(L(), 'test', 'sin confirmar no se abre');
    S.pendiente = false; S.sub.items.data[0].price = { id: 'price_ambos_mes', lookup_key: 'ambos_mes' }; await llega(3); assert.equal(L(), 'mazos+test', 'al pagarla');
    limpia(); pon('test', { cancel_at_period_end: true }); assert.match((await pide(1, '/ampliar', {})).error, /Quita antes la baja/);
    pon('test'); S.sub.metadata.pid = 'otra'; assert.equal((await pide(1, '/ampliar', {})).estado, 404, 'la de otra persona, no');
    sq.exec("INSERT INTO licencias VALUES ('p1', 'test', 9e15, 'sub_amp');INSERT INTO impagos VALUES ('p1', 'sub_amp', " + AHORA + ")"); assert.match((await pide(1, '/ampliar', {})).error, /cobro pendiente/);
  } finally { limpia(); globalThis.fetch = antes; }
});
