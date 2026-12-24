// Pagos con Stripe (18/12/2026, de momento en modo de prueba). La web nunca ve la tarjeta: se paga en la página de Stripe.
// El acceso solo lo da el aviso firmado de Stripe (/pago/aviso) escribiendo en `licencias`; nunca lo que diga el navegador.
// Secretos del Worker (los pone .github/workflows/stripe.yml): STRIPE_SECRET y STRIPE_WEBHOOK_SECRET.
import { Fallo, quien, doc, esAdmin } from './persona.js';
import { GRACIA, impago, bcmAbierta } from './acceso.js';

// Cada oposición se paga aparte (Pedro, 24/12/2026): los de la Comunidad de Madrid llevan «bcm-» delante, con los mismos precios.
export const PRODUCTOS = { mazos: ['mazos'], test: ['test'], ambos: ['mazos', 'test'], 'bcm-mazos': ['bcm-mazos'], 'bcm-test': ['bcm-test'], 'bcm-ambos': ['bcm-mazos', 'bcm-test'] };
export const PRECIO = { mazos: 'mazos_mes', test: 'test_mes', ambos: 'ambos_mes', 'bcm-mazos': 'bcm_mazos_mes', 'bcm-test': 'bcm_test_mes', 'bcm-ambos': 'bcm_ambos_mes' };   // lookup_key de cada precio en Stripe
const esBcm = p => String(p || '').startsWith('bcm-');
const MARGEN = 2 * 864e5;   // el cobro de la renovación puede tardar un poco: no se corta el acceso justo al acabar el mes
const TOLERANCIA = 300;     // s: un aviso más viejo que esto se rechaza (repetición)

// Fijada: sin ella manda la de la cuenta, y Stripe quitó así un parámetro del que dependía el pago (24/12/2026). Al subirla, repetir una compra de prueba.
const VERSION = '2026-12-16.endive';
export async function stripe(env, ruta, datos, metodo = 'POST') {
  const r = await fetch('https://api.stripe.com/v1/' + ruta + (metodo === 'GET' && datos ? '?' + new URLSearchParams(datos) : ''), {
    method: metodo, headers: { authorization: `Bearer ${env.STRIPE_SECRET}`, 'stripe-version': VERSION, 'content-type': 'application/x-www-form-urlencoded' },
    ...(metodo !== 'GET' && datos ? { body: new URLSearchParams(datos) } : {}) });
  const j = await r.json();
  if (!r.ok) { console.error('Stripe', ruta, r.status, j.error?.message); throw new Fallo(502, 'El servicio de pagos no responde ahora. Prueba dentro de un rato.'); }
  return j;
}


// Resumen para Hacienda (solo el administrador). Todo lo que se vende lleva el 21 % de IVA incluido.
// Medianoche de Madrid del día 1 de un mes, en ms (el cambio de hora lo resuelve Intl).
export function inicioMesMadrid(anio, mes) {
  const t = Date.UTC(anio, mes - 1, 1), ver = z => Date.parse(new Date(t).toLocaleString('en-US', { timeZone: z }));
  return t - (ver('Europe/Madrid') - ver('UTC'));
}
// Suma los movimientos de Stripe (céntimos): cobros, devoluciones y comisiones.
export function sumar(movs) {
  const r = { cobrado: 0, devuelto: 0, comisiones: 0 };
  for (const m of movs) {
    if (m.type === 'charge' || m.type === 'payment') r.cobrado += m.amount;
    else if (m.type === 'refund' || m.type === 'payment_refund') r.devuelto -= m.amount;
    else if (m.type === 'stripe_fee') r.comisiones -= m.amount;
    r.comisiones += m.fee || 0;
  }
  const neto = r.cobrado - r.devuelto, base = Math.round(neto / 1.21);
  return { ...r, neto, base, iva: neto - base };
}
// Casillas del 303 y del 130 de un trimestre, en céntimos. Se calculan todos los del año hasta él porque cada uno arrastra lo del anterior.
// tris: [{ base, iva, comisiones }] de cada trimestre; gastos: [{ tri, base, iva }].
// shortcut: la rebaja de 100 € (casilla 13) y lo que sobra de IVA solo se siguen dentro del año; revisar los dos en enero de 2028.
export function modelos(tris, gastos) {
  let ing = 0, gas = 0, pagado = 0, negativos = 0, compensar = 0, r;
  const suma = (L, k) => L.reduce((t, x) => t + x[k], 0);
  tris.forEach((t, i) => {
    const G = gastos.filter(g => g.tri === i + 1), con = G.filter(g => g.iva), c29 = suma(con, 'iva'), c46 = t.iva - c29, c78 = Math.min(compensar, Math.max(0, c46));
    compensar += Math.max(0, -c46) - c78;
    ing += t.base; gas += suma(G, 'base') + t.comisiones;
    const extra = Math.min(200000, Math.round(Math.max(0, ing - gas) * .05));   // difícil justificación: 5 %, hasta 2.000 € al año
    const c03 = ing - gas - extra, c04 = Math.round(Math.max(0, c03) * .2), c07 = c04 - pagado, c14 = Math.max(0, c07) - 10000, c15 = Math.min(negativos, Math.max(0, c14)), c19 = c14 - c15;
    r = { iva: { c07: t.base, c09: t.iva, c28: suma(con, 'base'), c29, c46, c78, c71: c46 - c78 },
      irpf: { c01: ing, gastos: gas, extra, c02: gas + extra, c03, c04, c05: pagado, c07, c13: 10000, c15, c19 } };
    pagado += Math.max(0, c07); negativos += Math.max(0, -c19) - c15;
  });
  return r;
}
async function movimientos(env, desde, hasta) {
  const L = []; let tras;
  for (let i = 0; i < 100; i++) {
    const p = await stripe(env, 'balance_transactions', { limit: '100', 'created[gte]': String(Math.floor(desde / 1000)), 'created[lt]': String(Math.floor(hasta / 1000)), ...(tras && { starting_after: tras }) }, 'GET');
    L.push(...p.data); if (!p.has_more || !p.data.length) return L; tras = p.data.at(-1).id;
  }
  throw new Fallo(500, 'Demasiados movimientos para un trimestre.');
}

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
// Firma de Stripe: cabecera «t=…,v1=…»; v1 = HMAC-SHA256(secreto, `${t}.${cuerpo}`).
export async function firmaValida(cuerpo, cabecera, secreto, ahora) {
  const partes = String(cabecera || '').split(','), t = partes.find(x => x.startsWith('t='))?.slice(2), v1 = partes.filter(x => x.startsWith('v1=')).map(x => x.slice(3));
  if (!secreto || !t || !v1.length || Math.abs(ahora / 1000 - Number(t)) > TOLERANCIA) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bien = hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${t}.${cuerpo}`)));
  return v1.some(x => x.length === bien.length && [...x].reduce((d, c, i) => d | (c.charCodeAt(0) ^ bien.charCodeAt(i)), 0) === 0);
}

// Hasta cuándo da acceso una suscripción. En las versiones nuevas del API las fechas del periodo van en cada línea.
// Si falla la renovación, Stripe ya ha adelantado el fin del periodo: se cuenta desde que empezó lo que está sin pagar (`desde`, ms).
const periodo = (sub, k) => (sub.items?.data?.[0]?.[k] ?? sub[k] ?? 0) * 1000;
export function hastaDe(sub, ahora, desde = periodo(sub, 'current_period_start')) {
  if (sub.status === 'past_due') return desde + GRACIA;
  if (!['active', 'trialing'].includes(sub.status)) return ahora;
  const fin = periodo(sub, 'current_period_end');
  return fin ? fin + MARGEN : ahora;
}

async function aviso(req, env, ahora, db) {
  const cuerpo = await req.text();
  if (!await firmaValida(cuerpo, req.headers.get('stripe-signature'), env.STRIPE_WEBHOOK_SECRET, ahora)) throw new Fallo(400, 'Firma no válida.');
  const ev = JSON.parse(cuerpo), o = ev.data?.object || {};
  if (ev.type === 'checkout.session.completed' && o.client_reference_id && o.customer)
    await db.prepare('INSERT INTO clientes (pid, cliente) VALUES (?1, ?2) ON CONFLICT (pid) DO UPDATE SET cliente = ?2').bind(o.client_reference_id, o.customer).run();
  if (/^customer\.subscription\.(created|updated|deleted)$/.test(ev.type)) {
    const { pid, producto } = o.metadata || {};
    if (!pid || !PRODUCTOS[producto]) { console.error('Suscripción sin pid o producto', o.id); return; }
    // Se guarda desde cuándo debe, y solo la primera vez: otro mes sin pagar no da otros 14 días.
    const baja = ev.type.endsWith('deleted'), debe = !baja && ['past_due', 'unpaid'].includes(o.status); let desde;
    if (debe) {
      await db.prepare('INSERT INTO impagos (pid, ref, desde) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(pid, o.id, periodo(o, 'current_period_start') || ahora).run();
      desde = (await db.prepare('SELECT desde FROM impagos WHERE pid = ?1 AND ref = ?2').bind(pid, o.id).first()).desde;
    } else await db.prepare('DELETE FROM impagos WHERE pid = ?1 AND ref = ?2').bind(pid, o.id).run();
    const hasta = baja ? ahora : hastaDe(o, ahora, desde);
    for (const p of PRODUCTOS[producto]) await db.prepare('INSERT INTO licencias (pid, producto, hasta, ref) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (pid, producto) DO UPDATE SET hasta = ?3, ref = ?4')
      .bind(pid, p, hasta, o.id).run();
  }
}

export async function atenderPago(req, env, { ahora, responder, origenes }) {
  const db = env.DB, ruta = new URL(req.url).pathname.slice('/pago'.length);
  try {
    if (ruta === '/aviso' && req.method === 'POST') { await aviso(req, env, ahora, db); return responder({ ok: true }); }
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > 2000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const y = await quien(req, env, req.method === 'POST' ? b.yo : new URL(req.url).searchParams.get('yo'), ahora);
    if (ruta === '/hacienda' && req.method === 'GET') {
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      const m = /^(\d{4})-([1-4])$/.exec(new URL(req.url).searchParams.get('t') || ''); if (!m) throw new Fallo(400, 'Trimestre no válido.');
      const anio = +m[1], tri = +m[2], fin = tri === 4 ? inicioMesMadrid(anio + 1, 1) : inicioMesMadrid(anio, tri * 3 + 1);
      const L = await movimientos(env, inicioMesMadrid(anio, 1), Math.min(fin, ahora));
      const tris = Array.from({ length: tri }, (_, i) => { const de = inicioMesMadrid(anio, i * 3 + 1), a = i === 3 ? fin : inicioMesMadrid(anio, i * 3 + 4); return sumar(L.filter(x => x.created * 1000 >= de && x.created * 1000 < a)); });
      const G = (await db.prepare('SELECT id, fecha, concepto, base, iva FROM gastos WHERE fecha >= ?1 AND fecha <= ?2 ORDER BY fecha, id').bind(`${anio}-01-01`, `${anio}-${String(tri * 3).padStart(2, '0')}-31`).all()).results
        .map(g => ({ ...g, tri: Math.ceil(+g.fecha.slice(5, 7) / 3) }));
      return responder({ trimestre: tris.at(-1), ...modelos(tris, G), gastos: G.filter(g => g.tri === tri), reservas: (await db.prepare('SELECT producto, COUNT(*) AS n FROM reservas GROUP BY producto').all()).results });
    }
    if (ruta === '/gasto' && req.method === 'POST') {
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      if (b.borrar) { await db.prepare('DELETE FROM gastos WHERE id = ?1').bind(+b.borrar || 0).run(); return responder({ ok: true }); }
      const concepto = String(b.concepto || '').trim().slice(0, 80), total = b.total, f = String(b.fecha || '');
      if (!concepto) throw new Fallo(400, 'Escribe qué has pagado.');
      if (!/^\d{4}-\d\d-\d\d$/.test(f) || new Date(f + 'T00:00:00Z').toJSON()?.slice(0, 10) !== f) throw new Fallo(400, 'Pon la fecha de la factura.');
      if (!Number.isSafeInteger(total) || total <= 0) throw new Fallo(400, 'Pon el importe de la factura.');
      const base = b.iva === true ? Math.round(total / 1.21) : total;
      await db.prepare('INSERT INTO gastos (fecha, concepto, base, iva) VALUES (?1, ?2, ?3, ?4)').bind(f, concepto, base, total - base).run();
      return responder({ ok: true });
    }
    const cliente = async () => (await db.prepare('SELECT cliente FROM clientes WHERE pid = ?1').bind(y.pid).first())?.cliente;
    const origen = origenes.includes(req.headers.get('origin')) ? req.headers.get('origin') : origenes[0];
    if (ruta === '' && req.method === 'GET') {   // `hasta` va sin el margen: el día en que Stripe vuelve a cobrar
      const L = (await db.prepare('SELECT producto, hasta, ref FROM licencias WHERE pid = ?1').bind(y.pid).all()).results, debe = await impago(db, y.pid);
      const refs = debe ? (await db.prepare('SELECT ref FROM impagos WHERE pid = ?1').bind(y.pid).all()).results.map(x => x.ref) : [];
      return responder({ licencias: L.filter(l => l.hasta > ahora || refs.includes(l.ref)).map(({ producto, hasta }) => ({ producto, hasta: hasta - MARGEN })), cliente: !!await cliente(), impago: debe, reserva: (await db.prepare('SELECT producto FROM reservas WHERE pid = ?1').bind(y.pid).first())?.producto || null });   // con un cobro sin pagar, la suscripción sigue ahí aunque esté cortada
    }
    if (req.method !== 'POST') throw new Fallo(404, 'no encontrado');
    if (ruta === '/reservar') {   // producto: null la quita
      if (b.producto === null) await db.prepare('DELETE FROM reservas WHERE pid = ?1').bind(y.pid).run();
      else if (!PRECIO[b.producto]) throw new Fallo(400, 'Elige qué te interesa.');
      else await db.prepare('INSERT INTO reservas (pid, producto, t) VALUES (?1, ?2, ?3) ON CONFLICT (pid) DO UPDATE SET producto = ?2').bind(y.pid, b.producto, ahora).run();
      return responder({ ok: true });
    }
    if (ruta === '/empezar') {
      if (!PRECIO[b.producto]) throw new Fallo(400, 'Elige qué quieres contratar.');
      if (esBcm(b.producto) && !bcmAbierta(env) && !await esAdmin(y)) throw new Fallo(503, 'Ese producto no está a la venta ahora.');
      if (b.acepto !== true) throw new Fallo(400, 'Marca la casilla para empezar ya.');
      // Solo perfiles protegidos con Google: un PIN de 4 cifras se puede adivinar y alguien se quedaría con lo que otro ha pagado.
      if ((await doc(`duenos/${y.pid}`, y.sesion))?.uid !== y.uid) throw new Fallo(403, 'Para contratar, protege antes tu perfil con Google.');
      if (await impago(db, y.pid)) throw new Fallo(409, 'Tienes un cobro pendiente. Cambia la tarjeta en «Gestionar suscripción».');
      const ya = (await db.prepare('SELECT producto FROM licencias WHERE pid = ?1 AND hasta > ?2').bind(y.pid, ahora).all()).results.map(x => x.producto);
      if (PRODUCTOS[b.producto].some(p => ya.includes(p))) throw new Fallo(409, 'Ya tienes eso contratado. Puedes cambiarlo en «Gestionar suscripción».');
      const precio = (await stripe(env, 'prices', { 'lookup_keys[]': PRECIO[b.producto], active: 'true' }, 'GET')).data[0];
      if (!precio) throw new Fallo(503, 'Ese producto no está a la venta ahora.');
      const iva = (await stripe(env, 'tax_rates', { active: 'true', limit: '100' }, 'GET')).data.find(t => t.metadata?.app === 'test-bombero');
      if (!iva) throw new Fallo(503, 'Los pagos aún no están preparados.');
      const c = await cliente(), s = await stripe(env, 'checkout/sessions', {
        mode: 'subscription', locale: 'es', 'allowed_payment_method_types[0]': 'card', 'line_items[0][price]': precio.id, 'line_items[0][quantity]': '1', 'line_items[0][tax_rates][0]': iva.id,
        client_reference_id: y.pid, 'subscription_data[metadata][pid]': y.pid, 'subscription_data[metadata][producto]': b.producto,
        'custom_text[submit][message]': 'Has pedido empezar ya: al usarlo pierdes el derecho a desistir en 14 días. Puedes darte de baja cuando quieras en Perfil.',
        success_url: `${origen}/?pago=ok#perfil`, cancel_url: `${origen}/#perfil`, ...(c && { customer: c }) });
      await db.prepare('INSERT INTO consentimientos (pid, t, producto, sesion) VALUES (?1, ?2, ?3, ?4)').bind(y.pid, ahora, b.producto, s.id).run();   // prueba de la casilla (art. 103 m TRLGDCU)
      return responder({ url: s.url });
    }
    const c = await cliente(); if (!c) throw new Fallo(404, 'No tienes ninguna suscripción.');
    if (ruta === '/portal') {
      const conf = (await stripe(env, 'billing_portal/configurations', { active: 'true', limit: '20' }, 'GET')).data.find(x => x.metadata?.app === 'test-bombero');
      return responder({ url: (await stripe(env, 'billing_portal/sessions', { customer: c, return_url: `${origen}/#perfil`, ...(conf && { configuration: conf.id }) })).url });
    }
    if (ruta === '/desistir') {
      // Corta ya las suscripciones de esa oposición (la otra, si la tiene, sigue); si procede devolver el dinero, Pedro lo hace en Stripe (queda apuntado en `desistimientos`).
      const subs = (await stripe(env, 'subscriptions', { customer: c }, 'GET')).data.filter(s => s.status !== 'incomplete_expired' && esBcm(s.metadata?.producto) === (b.opo === 'bcm'));   // sin «status»: todas las no canceladas, también las que deben un cobro (Stripe seguiría intentando cobrarlas)
      for (const s of subs) await stripe(env, 'subscriptions/' + s.id, null, 'DELETE');
      // Sin esperar al aviso de Stripe: la web vuelve a mirar el acceso justo después.
      await db.prepare(`UPDATE licencias SET hasta = ?2 WHERE pid = ?1 AND hasta > ?2 AND producto ${b.opo === 'bcm' ? '' : 'NOT '}GLOB 'bcm-*'`).bind(y.pid, ahora).run();
      for (const s of subs) await db.prepare('DELETE FROM impagos WHERE pid = ?1 AND ref = ?2').bind(y.pid, s.id).run();
      await db.prepare('INSERT INTO desistimientos (pid, t, subs) VALUES (?1, ?2, ?3)').bind(y.pid, ahora, JSON.stringify(subs.map(s => s.id))).run();
      return responder({ ok: true, canceladas: subs.length });
    }
    throw new Fallo(404, 'no encontrado');
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Los pagos no responden ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
