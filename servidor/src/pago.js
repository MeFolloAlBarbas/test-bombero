// Pagos con Stripe (18/12/2026, de momento en modo de prueba). La web nunca ve la tarjeta: se paga en la página de Stripe.
// El acceso solo lo da el aviso firmado de Stripe (/pago/aviso) escribiendo en `licencias`; nunca lo que diga el navegador.
// Secretos del Worker (los pone .github/workflows/stripe.yml): STRIPE_SECRET y STRIPE_WEBHOOK_SECRET.
import { Fallo, quien, doc, esAdmin } from './persona.js';
import { GRACIA, impago, bcmAbierta } from './acceso.js';
import { atenderHacienda, FOTO_MAX } from './hacienda.js'; // Panel → Hacienda

// Cada oposición se paga aparte (Pedro, 24/12/2026): los de la Comunidad de Madrid llevan «bcm-» delante, con los mismos precios.
export const PRODUCTOS = { mazos: ['mazos'], test: ['test'], ambos: ['mazos', 'test'], 'bcm-mazos': ['bcm-mazos'], 'bcm-test': ['bcm-test'], 'bcm-ambos': ['bcm-mazos', 'bcm-test'] };
export const PRECIO = { mazos: 'mazos_mes', test: 'test_mes', ambos: 'ambos_mes', 'bcm-mazos': 'bcm_mazos_mes', 'bcm-test': 'bcm_test_mes', 'bcm-ambos': 'bcm_ambos_mes' };   // lookup_key de cada precio en Stripe
const hay = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);   // «constructor» también está en cualquier objeto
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

// El final de una suscripción no corta otra posterior que sí está pagada.
const LICENCIA = `INSERT INTO licencias (pid, producto, hasta, ref) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (pid, producto) DO UPDATE SET hasta = excluded.hasta, ref = excluded.ref
      WHERE licencias.ref IS excluded.ref OR excluded.hasta > licencias.hasta`;
const VISTO = 'INSERT INTO avisos_stripe (ref, pid, t, fin) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (ref) DO UPDATE SET t = MAX(t, excluded.t), fin = MAX(fin, excluded.fin)';
async function aviso(req, env, ahora, db) {
  const cuerpo = await req.text();
  if (!await firmaValida(cuerpo, req.headers.get('stripe-signature'), env.STRIPE_WEBHOOK_SECRET, ahora)) throw new Fallo(400, 'Firma no válida.');
  const ev = JSON.parse(cuerpo), o = ev.data?.object || {};
  if (ev.type === 'checkout.session.completed' && o.client_reference_id && o.customer)
    await db.prepare('INSERT INTO clientes (pid, cliente) VALUES (?1, ?2) ON CONFLICT (pid) DO UPDATE SET cliente = ?2').bind(o.client_reference_id, o.customer).run();
  if (/^customer\.subscription\.(created|updated|deleted)$/.test(ev.type)) {
    let { pid, producto } = o.metadata || {};
    if (!pid || !hay(PRODUCTOS, producto)) { console.error('Suscripción sin pid o producto', o.id); return; }
    // Stripe no asegura el orden y repite los avisos durante días: uno anterior al último, o cualquiera tras la baja, no cambia nada. En el mismo segundo, el de
    // «creada» (aún sin pagar) va siempre antes que los demás. Todo se guarda de una vez: si falla a medias, el aviso que Stripe repite vuelve a valer.
    const t = Number.isFinite(ev.created) ? ev.created : null, ult = t !== null && await db.prepare('SELECT t, fin FROM avisos_stripe WHERE ref = ?1').bind(o.id).first();
    if (ult && (ult.fin || t < ult.t || t === ult.t && ev.type.endsWith('created'))) return;
    const baja = ev.type.endsWith('deleted');
    // Ha pasado a Las dos: manda lo que paga (/ampliar o cambiado a mano en Stripe), y se apunta allí para los avisos siguientes.
    const paga = Object.keys(PRECIO).find(k => PRECIO[k] === o.items?.data?.[0]?.price?.lookup_key);
    if (paga && paga !== producto) { producto = paga; if (!baja) await stripe(env, 'subscriptions/' + o.id, { 'metadata[producto]': paga }); }
    // Se guarda desde cuándo debe, y solo la primera vez: otro mes sin pagar no da otros 14 días.
    const debe = !baja && ['past_due', 'unpaid'].includes(o.status), sql = []; let desde;
    if (debe) {
      desde = (await db.prepare('SELECT desde FROM impagos WHERE pid = ?1 AND ref = ?2').bind(pid, o.id).first())?.desde ?? (periodo(o, 'current_period_start') || ahora);
      sql.push(db.prepare('INSERT INTO impagos (pid, ref, desde) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(pid, o.id, desde));
    } else sql.push(db.prepare('DELETE FROM impagos WHERE pid = ?1 AND ref = ?2').bind(pid, o.id));
    const hasta = baja ? ahora : hastaDe(o, ahora, desde);
    for (const p of PRODUCTOS[producto]) sql.push(db.prepare(LICENCIA).bind(pid, p, hasta, o.id));
    if (t !== null) sql.push(db.prepare(VISTO).bind(o.id, pid, t, baja ? 1 : 0));
    // Carta «Espartano» (14): solo para la primera persona que pague de verdad. El 1 no se repite, así que la segunda ya no entra. Las compras de prueba y las del administrador no cuentan.
    if (ev.livemode === true && o.status === 'active' && !baja && !o.metadata.admin) sql.push(db.prepare('INSERT INTO cartas_evento (carta, pid, n, t) VALUES (14, ?1, 1, ?2) ON CONFLICT DO NOTHING').bind(pid, ahora));
    await db.batch(sql);
  }
}

// Stripe deja abierta un día cada página de pago: con dos (otra pestaña, otro móvil, volver atrás) se podía pagar dos veces y quedar una suscripción sin gestionar.
// Antes de abrir otra se cierran las anteriores; si una ya está pagada y su aviso no ha llegado, se espera. Devuelve su cliente, por si `clientes` aún no lo tiene.
async function cierraAnteriores(env, db, pid, ahora) {
  const real = /^[sr]k_live_/.test(env.STRIPE_SECRET || ''), L = (await db.prepare('SELECT sesion FROM consentimientos WHERE pid = ?1 AND t > ?2 ORDER BY t DESC LIMIT 5').bind(pid, ahora - 25 * 36e5).all()).results;
  let cliente;
  for (const { sesion } of L) {
    if (sesion.startsWith('sub_') || sesion.startsWith(real ? 'cs_test_' : 'cs_live_')) continue;   // de /ampliar, o de antes de pasar a cobrar de verdad: con esta clave no existe
    const s = await stripe(env, 'checkout/sessions/' + sesion, null, 'GET');
    if (s.status === 'open') await stripe(env, `checkout/sessions/${sesion}/expire`);
    if (s.status !== 'complete') continue;
    cliente ??= s.customer;
    const fin = await db.prepare('SELECT fin FROM avisos_stripe WHERE ref = ?1').bind(s.subscription).first();
    if (!fin?.fin && !await db.prepare('SELECT 1 AS si FROM licencias WHERE pid = ?1 AND ref = ?2 AND hasta > ?3').bind(pid, s.subscription, ahora).first())
      throw new Fallo(409, 'Tu pago está en camino: no hace falta pagar otra vez. Vuelve a abrir la web en unos minutos.');
  }
  return cliente;
}

const HOLA = 'hola@mefollolaviga.es', NOMBRE = { mazos: 'Tarjetas', test: 'Test', ambos: 'Las dos (Tarjetas y Test)' };
// El acuse que pide la ley: qué se ha desistido, quién y el día y la hora en que se presentó.
export function justificante(nombre, correo, subs, t) {
  const f = new Date(t).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'long', timeStyle: 'medium' });
  return `Hemos recibido tu desistimiento.

Presentado: ${f} (hora de Madrid)${nombre ? `\nNombre: ${nombre}` : ''}${correo ? `\nCorreo: ${correo}` : ''}
${subs.map(s => `Contrato: suscripción a ${NOMBRE[String(s.metadata?.producto).replace('bcm-', '')] || 'En plaza'}${esBcm(s.metadata?.producto) ? ', Comunidad de Madrid' : ''}\nReferencia: ${s.id}`).join('\n')}
Declaración: desisto de este contrato.

La suscripción ya está cortada y no se te vuelve a cobrar. Si todavía tienes derecho a desistir, te devolvemos el dinero en 14 días como mucho, por el mismo medio de pago.

Guarda este mensaje como justificante. Si tienes alguna duda, escribe a ${HOLA}.

En plaza · https://mefollolaviga.es
`;
}

export async function atenderPago(req, env, { ahora, responder, origenes }) {
  const db = env.DB, ruta = new URL(req.url).pathname.slice('/pago'.length);
  try {
    if (ruta === '/aviso' && req.method === 'POST') { await aviso(req, env, ahora, db); return responder({ ok: true }); }
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > (/^\/(gasto|leer|justificante)$/.test(ruta) ? FOTO_MAX + 5000 : 2000)) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const y = await quien(req, env, req.method === 'POST' ? b.yo : new URL(req.url).searchParams.get('yo'), ahora);
    const hac = await atenderHacienda(ruta, req, env, y, b, { ahora, responder }); if (hac) return hac;
    const cliente = async () => (await db.prepare('SELECT cliente FROM clientes WHERE pid = ?1').bind(y.pid).first())?.cliente;
    const origen = origenes.includes(req.headers.get('origin')) ? req.headers.get('origin') : origenes[0];
    if (ruta === '' && req.method === 'GET') {   // `hasta` va sin el margen: el día en que Stripe vuelve a cobrar
      const L = (await db.prepare('SELECT producto, hasta, ref FROM licencias WHERE pid = ?1').bind(y.pid).all()).results, debe = await impago(db, y.pid);
      const refs = debe ? (await db.prepare('SELECT ref FROM impagos WHERE pid = ?1').bind(y.pid).all()).results.map(x => x.ref) : [];
      return responder({ licencias: L.filter(l => l.hasta > ahora || refs.includes(l.ref)).map(({ producto, hasta }) => ({ producto, hasta: hasta - MARGEN })), cliente: !!await cliente(), impago: debe, reserva: (await db.prepare('SELECT producto FROM reservas WHERE pid = ?1').bind(y.pid).first())?.producto || null });   // con un cobro sin pagar, la suscripción sigue ahí aunque esté cortada
    }
    if (ruta === '/suscriptores' && req.method === 'GET') {   // Panel: quién paga, qué y hasta cuándo (sin el margen). Con un cobro fallido sigue saliendo
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      const { results } = await db.prepare('SELECT l.pid, l.producto, l.hasta, i.pid IS NOT NULL AS impago FROM licencias l LEFT JOIN impagos i ON i.pid = l.pid AND i.ref = l.ref WHERE l.hasta > ?1 OR i.pid IS NOT NULL').bind(ahora).all();
      return responder({ lista: results.map(x => ({ pid: x.pid, producto: x.producto, hasta: x.hasta - MARGEN, impago: !!x.impago })) });
    }
    if (req.method !== 'POST') throw new Fallo(404, 'no encontrado');
    if (ruta === '/reservar') {   // producto: null la quita
      if (b.producto === null) await db.prepare('DELETE FROM reservas WHERE pid = ?1').bind(y.pid).run();
      else if (!hay(PRECIO, b.producto)) throw new Fallo(400, 'Elige qué te interesa.');
      else await db.prepare('INSERT INTO reservas (pid, producto, t) VALUES (?1, ?2, ?3) ON CONFLICT (pid) DO UPDATE SET producto = ?2').bind(y.pid, b.producto, ahora).run();
      return responder({ ok: true });
    }
    if (ruta === '/empezar') {
      if (!hay(PRECIO, b.producto)) throw new Fallo(400, 'Elige qué quieres contratar.');
      // Con la clave de prueba vale una tarjeta inventada y el acceso se abre igual: hasta tener la real, solo el administrador.
      if (!/^[sr]k_live_/.test(env.STRIPE_SECRET || '') && !await esAdmin(y)) throw new Fallo(503, 'Los pagos aún no están abiertos.');
      if (esBcm(b.producto) && !bcmAbierta(env) && !await esAdmin(y)) throw new Fallo(503, 'Ese producto no está a la venta ahora.');
      if (b.acepto !== true) throw new Fallo(400, 'Marca la casilla para tener el acceso ya.');
      // Solo perfiles protegidos con Google: un PIN de 4 cifras se puede adivinar y alguien se quedaría con lo que otro ha pagado.
      if ((await doc(`duenos/${y.pid}`, y.sesion))?.uid !== y.uid) throw new Fallo(403, 'Para contratar, protege antes tu perfil con Google.');
      if (await impago(db, y.pid)) throw new Fallo(409, 'Tienes un cobro pendiente. Cambia la tarjeta en «Gestionar suscripción».');
      const ya = (await db.prepare('SELECT producto FROM licencias WHERE pid = ?1 AND hasta > ?2').bind(y.pid, ahora).all()).results.map(x => x.producto);
      if (PRODUCTOS[b.producto].some(p => ya.includes(p))) throw new Fallo(409, 'Ya tienes eso contratado.');
      const precio = (await stripe(env, 'prices', { 'lookup_keys[]': PRECIO[b.producto], active: 'true' }, 'GET')).data[0];
      if (!precio) throw new Fallo(503, 'Ese producto no está a la venta ahora.');
      const iva = (await stripe(env, 'tax_rates', { active: 'true', limit: '100' }, 'GET')).data.find(t => t.metadata?.app === 'test-bombero');
      if (!iva) throw new Fallo(503, 'Los pagos aún no están preparados.');
      const antes = await cierraAnteriores(env, db, y.pid, ahora), c = await cliente() || antes, s = await stripe(env, 'checkout/sessions', {
        mode: 'subscription', locale: 'es', 'allowed_payment_method_types[0]': 'card', 'line_items[0][price]': precio.id, 'line_items[0][quantity]': '1', 'line_items[0][tax_rates][0]': iva.id,
        client_reference_id: y.pid, 'subscription_data[metadata][pid]': y.pid, 'subscription_data[metadata][producto]': b.producto, ...(await esAdmin(y) && { 'subscription_data[metadata][admin]': '1' }),
        'custom_text[submit][message]': 'Has pedido el acceso ya: al activarse pierdes el derecho a desistir. Puedes darte de baja cuando quieras en Perfil.',
        success_url: `${origen}/?pago=ok#perfil`, cancel_url: `${origen}/#perfil`, ...(c && { customer: c }) });
      await db.prepare('INSERT INTO consentimientos (pid, t, producto, sesion) VALUES (?1, ?2, ?3, ?4)').bind(y.pid, ahora, b.producto, s.id).run();   // prueba de la casilla (art. 103 m TRLGDCU)
      return responder({ url: s.url });
    }
    const c = await cliente(); if (!c) throw new Fallo(404, 'No tienes ninguna suscripción.');
    if (ruta === '/portal') {
      const conf = (await stripe(env, 'billing_portal/configurations', { active: 'true', limit: '20' }, 'GET')).data.find(x => x.metadata?.app === 'test-bombero');
      return responder({ url: (await stripe(env, 'billing_portal/sessions', { customer: c, return_url: `${origen}/#perfil`, ...(conf && { configuration: conf.id }) })).url });
    }
    // Quien tiene Test o Tarjetas añade lo otro en la misma suscripción (Pedro, 1/1/2027): hoy paga la diferencia de lo que queda de mes. Primero se pide sin `acepto`
    // y dice cuánto es y a qué hora se ha calculado (`t`); al aceptar vuelve con esa `t`, así que se cobra justo lo que ha visto.
    if (ruta === '/ampliar') {
      const nuevo = b.opo === 'bcm' ? 'bcm-ambos' : 'ambos', seg = Math.floor(ahora / 1000), t = b.acepto === true ? b.t : seg;
      if (await impago(db, y.pid)) throw new Fallo(409, 'Tienes un cobro pendiente. Cambia la tarjeta en «Gestionar suscripción».');
      const subs = (await stripe(env, 'subscriptions', { customer: c, status: 'active' }, 'GET')).data.filter(x => x.metadata?.pid === y.pid && esBcm(x.metadata.producto) === esBcm(nuevo));
      const s = subs[0], it = s?.items.data[0]; if (!s) throw new Fallo(404, 'No tienes ninguna suscripción.');
      const precio = (await stripe(env, 'prices', { 'lookup_keys[]': PRECIO[nuevo], active: 'true' }, 'GET')).data[0]; if (!precio) throw new Fallo(503, 'Ese producto no está a la venta ahora.');
      if (subs.length > 1 || s.metadata.producto === nuevo || it.price.id === precio.id) throw new Fallo(409, 'Ya tienes las dos.');
      if (s.cancel_at_period_end || s.cancel_at) throw new Fallo(409, 'Te has dado de baja y acaba este mes. Quita antes la baja en «Gestionar suscripción».');
      if (b.acepto !== true) {
        const f = await stripe(env, 'invoices/create_preview', { customer: c, subscription: s.id, 'subscription_details[items][0][id]': it.id, 'subscription_details[items][0][price]': precio.id,
          'subscription_details[proration_behavior]': 'always_invoice', 'subscription_details[proration_date]': String(t) });
        return responder({ hoy: f.total, t, desde: it.current_period_end * 1000 });
      }
      if (!Number.isInteger(t) || t > seg || t < seg - 3600 || t < it.current_period_start) throw new Fallo(409, 'Ha pasado mucho rato. Vuelve a abrirlo para ver lo que pagas hoy.');
      await db.prepare('INSERT INTO consentimientos (pid, t, producto, sesion) VALUES (?1, ?2, ?3, ?4)').bind(y.pid, ahora, nuevo, s.id).run();   // la misma casilla que al contratar
      // Si el banco no lo deja cobrar o pide confirmarlo, la suscripción no cambia hasta que se paga en la página de Stripe; entonces llega su aviso.
      const r = await stripe(env, 'subscriptions/' + s.id, { 'items[0][id]': it.id, 'items[0][price]': precio.id, proration_behavior: 'always_invoice', proration_date: String(t), payment_behavior: 'pending_if_incomplete', 'expand[0]': 'latest_invoice' });
      if (r.pending_update) return responder({ url: r.latest_invoice.hosted_invoice_url });
      await db.batch(PRODUCTOS[nuevo].map(p => db.prepare(LICENCIA).bind(y.pid, p, hastaDe(r, ahora), r.id)));   // sin esperar al aviso: la web vuelve a mirar el acceso justo después
      return responder({ ok: true });
    }
    // Desistir, en dos pasos (RDL 44/2026, desde el 25/1/2027): primero se ve de qué se desiste y a qué correo va el justificante; «Confirmar desistimiento» lo hace.
    if (ruta === '/desistir-datos') return responder({ correo: (await stripe(env, 'customers/' + c, null, 'GET')).email || '' });
    if (ruta === '/desistir') {
      if (b.correo !== undefined && !(typeof b.correo === 'string' && b.correo.length <= 200 && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(b.correo))) throw new Fallo(400, 'Revisa el correo.');
      // Corta ya las suscripciones de esa oposición (la otra, si la tiene, sigue); si procede devolver el dinero, Pedro lo hace en Stripe (queda apuntado en `desistimientos`).
      const subs = (await stripe(env, 'subscriptions', { customer: c }, 'GET')).data.filter(s => s.status !== 'incomplete_expired' && esBcm(s.metadata?.producto) === (b.opo === 'bcm'));   // sin «status»: todas las no canceladas, también las que deben un cobro (Stripe seguiría intentando cobrarlas)
      if (!subs.length) throw new Fallo(404, 'No tienes ninguna suscripción.');
      for (const s of subs) await stripe(env, 'subscriptions/' + s.id, null, 'DELETE');
      // Sin esperar al aviso de Stripe: la web vuelve a mirar el acceso justo después.
      await db.prepare(`UPDATE licencias SET hasta = ?2 WHERE pid = ?1 AND hasta > ?2 AND producto ${b.opo === 'bcm' ? '' : 'NOT '}GLOB 'bcm-*'`).bind(y.pid, ahora).run();
      for (const s of subs) await db.batch([db.prepare('DELETE FROM impagos WHERE pid = ?1 AND ref = ?2').bind(y.pid, s.id), db.prepare(VISTO).bind(s.id, y.pid, Math.floor(ahora / 1000), 1)]);   // un aviso atrasado no la vuelve a abrir
      await db.prepare('INSERT INTO desistimientos (pid, t, subs) VALUES (?1, ?2, ?3)').bind(y.pid, ahora, JSON.stringify(subs.map(s => s.id))).run();
      // Ya está hecho: si el correo falla, no se deshace nada y la web ofrece descargar el mismo justificante. Copia a hola@, que es quien mira si hay que devolver el dinero.
      let texto = '', enviado = false;
      try {
        const cl = await stripe(env, 'customers/' + c, null, 'GET'), correo = b.correo || cl.email, nombre = cl.name || (await db.prepare('SELECT nombre FROM com_gente WHERE uid = ?1').bind(y.uid).first())?.nombre || '';
        texto = justificante(nombre, correo, subs, ahora);
        await env.CORREO.send({ to: correo, bcc: HOLA, from: { email: HOLA, name: 'En plaza' }, replyTo: HOLA, subject: 'Justificante de tu desistimiento', text: texto }); enviado = true;
      } catch (e) { console.error('Justificante de desistimiento sin enviar', e?.code || e?.message); }
      return responder({ ok: true, canceladas: subs.length, enviado, texto: texto || justificante('', '', subs, ahora) });
    }
    throw new Fallo(404, 'no encontrado');
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Los pagos no responden ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
