// Deja Stripe listo para la web (18/12/2026). Lo lanza .github/workflows/stripe.yml a mano; se puede repetir sin duplicar nada.
// Crea los precios (IVA incluido), la página de «Gestionar suscripción» y el aviso firmado hacia el servidor.
// El secreto del aviso solo se escribe en el archivo de AVISO_SECRETO_EN (el workflow lo pasa al Worker y lo borra): nunca sale en el registro.
import { writeFileSync } from 'node:fs';

const API = 'https://test-bombero-api.pedro-ireneo.workers.dev';
export const PRECIOS = [['mazos_mes', 'Tarjetas', 990], ['test_mes', 'Test', 790], ['ambos_mes', 'Tarjetas y Test', 1490],
  ['bcm_mazos_mes', 'Tarjetas · Comunidad de Madrid', 990], ['bcm_test_mes', 'Test · Comunidad de Madrid', 790], ['bcm_ambos_mes', 'Tarjetas y Test · Comunidad de Madrid', 1490]];
export const EVENTOS = ['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted'];

export async function preparar(stripe, escribirSecreto) {
  for (const [clave, nombre, centimos] of PRECIOS) {
    const ya = (await stripe('prices', { 'lookup_keys[]': clave, active: 'true' }, 'GET')).data[0];   // si el importe cambia, se crea otro y pasa a llamarse así: quien ya paga sigue con el suyo
    if (ya?.unit_amount === centimos) { console.log(`Precio ${clave}: ya estaba`); continue; }
    await stripe('prices', { currency: 'eur', unit_amount: String(centimos), 'recurring[interval]': 'month', lookup_key: clave, ...(ya && { transfer_lookup_key: 'true' }), tax_behavior: 'inclusive', 'product_data[name]': nombre });
    console.log(`Precio ${clave}: creado (${centimos / 100} € al mes)`);
  }
  // IVA 21 % incluido en el precio: así los recibos separan base e IVA (factura simplificada; el cliente es un particular).
  if (!(await stripe('tax_rates', { active: 'true', limit: '100' }, 'GET')).data.some(t => t.metadata?.app === 'test-bombero')) {
    await stripe('tax_rates', { display_name: 'IVA', percentage: '21', inclusive: 'true', country: 'ES', jurisdiction: 'ES', description: 'IVA general', 'metadata[app]': 'test-bombero' });
    console.log('IVA 21 % incluido: creado');
  }
  if (!(await stripe('billing_portal/configurations', { limit: '20' }, 'GET')).data.some(c => c.metadata?.app === 'test-bombero')) {
    await stripe('billing_portal/configurations', { 'metadata[app]': 'test-bombero', 'business_profile[headline]': 'En plaza',
      'features[subscription_cancel][enabled]': 'true', 'features[subscription_cancel][mode]': 'at_period_end',
      'features[payment_method_update][enabled]': 'true', 'features[invoice_history][enabled]': 'true' });
    console.log('Página de «Gestionar suscripción»: creada');
  }
  // El secreto de un aviso solo se puede leer al crearlo: se rehace siempre, así el del Worker es el bueno.
  for (const w of (await stripe('webhook_endpoints', { limit: '100' }, 'GET')).data) if (w.url === `${API}/pago/aviso`) await stripe('webhook_endpoints/' + w.id, null, 'DELETE');
  const w = await stripe('webhook_endpoints', { url: `${API}/pago/aviso`, ...Object.fromEntries(EVENTOS.map((e, i) => [`enabled_events[${i}]`, e])) });
  escribirSecreto(w.secret);
  console.log('Aviso de pagos hacia el servidor: listo');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const clave = process.env.STRIPE_SECRET || '';
  const modo = process.env.MODO_REAL === 'si' ? 'live' : 'test';   // sin STRIPE_SECRET_REAL, «real» recibiría la de prueba: se para aquí
  if (!new RegExp(`^[sr]k_${modo}_`).test(clave)) { console.error(`La clave de Stripe tiene que empezar por sk_${modo}_ o rk_${modo}_`); process.exit(1); }   // rk_: con permisos limitados
  const stripe = async (ruta, datos, metodo = 'POST') => {
    const r = await fetch('https://api.stripe.com/v1/' + ruta + (metodo === 'GET' && datos ? '?' + new URLSearchParams(datos) : ''), {
      method: metodo, headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/x-www-form-urlencoded' }, ...(metodo !== 'GET' && datos ? { body: new URLSearchParams(datos) } : {}) });
    const j = await r.json(); if (!r.ok) throw new Error(`Stripe ${ruta}: ${j.error?.message}`); return j;
  };
  await preparar(stripe, s => writeFileSync(process.env.AVISO_SECRETO_EN, s, { mode: 0o600 }));
}
