// De usar y tirar: manda UN correo con el justificante de verdad y se borra. No va a main.
import { justificante } from '../servidor/src/pago.js';
export default { async fetch(req, env) {
  if (req.method !== 'POST' || !env.LLAVE || req.headers.get('x-llave') !== env.LLAVE) return new Response('no', { status: 404 });
  const H = 'hola@mefollolaviga.es', para = (await req.text()).trim();
  const text = 'ESTO ES UNA PRUEBA: no se ha cortado ninguna suscripción.\n\n' + justificante('Pedro (prueba)', para, [{ id: 'sub_PRUEBA', metadata: { producto: 'test' } }], Date.now());
  try { const r = await env.CORREO.send({ to: para, bcc: H, from: { email: H, name: 'En plaza' }, replyTo: H, subject: 'PRUEBA · Justificante de tu desistimiento', text }); return Response.json({ bien: !!r.messageId }); }
  catch (e) { return Response.json({ bien: false, codigo: e.code || 'sin código' }, { status: 500 }); } } };
