// Ensayo (23/12/2026): una suscripción de prueba con el reloj simulado de Stripe. Se cobra, falla la renovación, se cambia la tarjeta, vuelve a fallar
// y se dejan pasar los reintentos. Tras cada paso se mira qué ha apuntado el servidor. Solo con la clave de prueba; al acabar lo borra todo.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const clave = process.env.STRIPE_SECRET || '', PID = 'ensayo-cobro', D = 86400;
if (!clave.startsWith('sk_test_')) { console.error('Solo con la clave de prueba.'); process.exit(1); }
const stripe = async (ruta, datos, metodo = 'POST') => {
  const r = await fetch('https://api.stripe.com/v1/' + ruta + (metodo === 'GET' && datos ? '?' + new URLSearchParams(datos) : ''), { method: metodo, headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/x-www-form-urlencoded' }, ...(metodo !== 'GET' && datos ? { body: new URLSearchParams(datos) } : {}) });
  const j = await r.json(); if (!r.ok) throw new Error(`Stripe ${ruta}: ${j.error?.message}`); return j; };
const sql = q => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'test-bombero', '--remote', '-y', '--json', '--config', 'servidor/wrangler.toml', '--command', q], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }))[0].results;
const duerme = s => new Promise(r => setTimeout(r, s * 1000)), dia = ms => ms == null ? '—' : new Date(ms).toISOString().slice(0, 16);
const limpia = () => { for (const t of ['licencias', 'impagos', 'clientes']) sql(`DELETE FROM ${t} WHERE pid = '${PID}'`); };
const per = (s, k) => (s.items.data[0][k] ?? s[k]) * 1000;
// El aviso tarda unos segundos: se mira hasta que cuadra.
async function espera(que, hasta, debe) {
  let L, I; for (let i = 0; i < 20; i++) { L = sql(`SELECT producto, hasta FROM licencias WHERE pid = '${PID}' ORDER BY producto`); I = sql(`SELECT desde FROM impagos WHERE pid = '${PID}'`);
    if (L.length === 2 && L.every(l => hasta(l.hasta)) && (debe == null ? !I.length : I[0]?.desde === debe)) { console.log(`BIEN  ${que}: acceso hasta ${dia(L[0].hasta)}, debe desde ${dia(I[0]?.desde)}`); return; } await duerme(4); }
  throw new Error(`MAL  ${que}: ${JSON.stringify({ L, I })}`); }
let reloj;
async function avanza(t) { await stripe(`test_helpers/test_clocks/${reloj}/advance`, { frozen_time: String(Math.round(t)) });
  for (let i = 0; i < 60; i++) { await duerme(3); const c = await stripe('test_helpers/test_clocks/' + reloj, null, 'GET'); if (c.status === 'ready') return; if (c.status !== 'advancing') throw new Error('Reloj: ' + c.status); } throw new Error('El reloj no acaba'); }
const estado = async id => { const s = await stripe('subscriptions/' + id, null, 'GET'), f = s.latest_invoice && await stripe('invoices/' + s.latest_invoice, null, 'GET'); return { s, f }; };
try {
  limpia();
  const ahora = Math.floor(Date.now() / 1000); reloj = (await stripe('test_helpers/test_clocks', { frozen_time: String(ahora), name: PID })).id;
  const c = (await stripe('customers', { test_clock: reloj, name: 'Ensayo de cobro', payment_method: 'pm_card_visa', 'invoice_settings[default_payment_method]': 'pm_card_visa' })).id;
  const buena = (await stripe('payment_methods', { customer: c, type: 'card' }, 'GET')).data[0].id;
  const precio = (await stripe('prices', { 'lookup_keys[]': 'ambos_mes', active: 'true' }, 'GET')).data[0].id;
  let s = await stripe('subscriptions', { customer: c, 'items[0][price]': precio, 'metadata[pid]': PID, 'metadata[producto]': 'ambos' });
  await espera('1. contrata y se cobra', h => h === per(s, 'current_period_end') + 2 * D * 1000, null);
  const mala = (await stripe('payment_methods/pm_card_chargeCustomerFail/attach', { customer: c })).id;
  await stripe('subscriptions/' + s.id, { default_payment_method: mala });
  await avanza(per(s, 'current_period_end') / 1000 + 3 * 3600);
  let r = await estado(s.id); console.log(`      Stripe: ${r.s.status}, siguiente intento ${dia(r.f.next_payment_attempt && r.f.next_payment_attempt * 1000)}`); assert.equal(r.s.status, 'past_due');
  let de = per(r.s, 'current_period_start'); await espera('2. falla la renovación', h => h === de + 14 * D * 1000, de);
  await stripe('subscriptions/' + s.id, { default_payment_method: buena }); await stripe(`invoices/${r.f.id}/pay`, { payment_method: buena });
  r = await estado(s.id); assert.equal(r.s.status, 'active'); await espera('3. cambia la tarjeta y paga', h => h === per(r.s, 'current_period_end') + 2 * D * 1000, null);
  await stripe('subscriptions/' + s.id, { default_payment_method: mala }); const fin = per(r.s, 'current_period_end') / 1000;
  await avanza(fin + 3 * 3600); r = await estado(s.id); assert.equal(r.s.status, 'past_due'); de = per(r.s, 'current_period_start'); await espera('4. vuelve a fallar', h => h === de + 14 * D * 1000, de);
  let ultimo = '';
  for (let d = 1; d <= 29; d++) { await avanza(fin + d * D + 3 * 3600); r = await estado(s.id); const t = `${r.s.status}, ${r.f.attempt_count} intentos, siguiente ${dia(r.f.next_payment_attempt && r.f.next_payment_attempt * 1000)}`; if (t !== ultimo) console.log(`      día ${d}: ${t}`); ultimo = t; if (['canceled', 'unpaid'].includes(r.s.status)) break; }
  if (r.s.status === 'canceled') await espera('5. acaban los reintentos: cancelada', h => h <= Date.now() + 6e4, null);
  else if (r.s.status === 'unpaid') await espera('5. acaban los reintentos: sin pagar', h => h <= Date.now() + 6e4, de);
  else { await espera('5. sigue debiendo a los 29 días: el acceso no se alarga', h => h === de + 14 * D * 1000, de); console.log('AJUSTE PENDIENTE  Stripe no cancela la suscripción al acabar los reintentos.'); }
} catch (e) { console.error(e.message); process.exitCode = 1; }
finally { if (reloj) await stripe('test_helpers/test_clocks/' + reloj, null, 'DELETE').catch(e => console.error(e.message)); await duerme(15); limpia(); console.log('Limpio.'); }
