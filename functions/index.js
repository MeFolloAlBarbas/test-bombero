// 20/12: segunda ruta al servidor. Los días de fútbol las operadoras españolas bloquean IPs de Cloudflare (claude/incidente-laliga-19-12.md):
// la web pide /api/… a sí misma (Firebase Hosting, Google) y esta función se lo pasa al Worker desde fuera de España, tal cual.
const { onRequest } = require('firebase-functions/v2/https');
const DESTINO = process.env.API_DESTINO || 'https://test-bombero-api.pedro-ireneo.workers.dev';   // la variable, solo para la prueba
const NO_PASAN = new Set(['host', 'connection', 'content-length', 'transfer-encoding', 'content-encoding', 'keep-alive', 'upgrade']);
const pasa = k => !NO_PASAN.has(k) && !k.startsWith('x-forwarded') && !k.startsWith('x-cloud') && !k.startsWith('x-appengine') && k !== 'forwarded' && k !== 'traceparent';

// 25/12: el toque de la racha compartida; 26/12: quién entra o sale de tu equipo del Open. A quién se avisa lo decide el servidor (servidor/src/rachas.js y equipos.js); esto solo lo manda a sus móviles.
async function manda(para, data, TTL) {
  const { getApps, initializeApp } = require('firebase-admin/app'), { getFirestore } = require('firebase-admin/firestore'), { getMessaging } = require('firebase-admin/messaging');
  if (!getApps().length) initializeApp();
  const s = await getFirestore().collection('tokens').where('pid', '==', para).get(), viejos = new Set(s.docs.map(d => d.data().viejo)), L = s.docs.map(d => d.id).filter(t => !viejos.has(t)).slice(0, 10);
  if (!L.length) return 0;
  const r = await getMessaging().sendEach(L.map(token => ({ token, data: { ...data, t: String(Date.now()) }, webpush: { headers: { Urgency: 'high', TTL } } })));
  return r.successCount;
}
const toque = ({ para, de }) => manda(para, { title: `${de} te da un toque`, body: 'Responde una pregunta y salváis la racha', link: 'https://mefollolaviga.es/#racha', tag: 'racha' }, '900');

exports.api = onRequest({ region: 'europe-west1', memory: '256MiB', timeoutSeconds: 60, maxInstances: 20, concurrency: 80 }, async (req, res) => {
  const cab = {};
  for (const [k, v] of Object.entries(req.headers)) if (pasa(k) && typeof v === 'string') cab[k] = v;
  let r;
  try {
    r = await fetch(DESTINO + req.originalUrl.replace(/^\/api(?=\/|$)/, ''), {
      method: req.method, headers: cab, redirect: 'manual', signal: AbortSignal.timeout(55000),
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req.rawBody,
    });
  } catch (e) {
    return res.status(502).json({ error: 'El servidor no responde.' });
  }
  res.status(r.status);
  r.headers.forEach((v, k) => { if (!NO_PASAN.has(k)) res.set(k, v); });
  res.set('cache-control', r.headers.get('cache-control') || 'no-store');   // Hosting no guarda respuestas del servidor
  let cuerpo = Buffer.from(await r.arrayBuffer());
  if (r.ok && req.method === 'POST' && /^\/api\/racha\/toque$/.test(req.originalUrl)) {
    const { aviso, ...j } = JSON.parse(cuerpo); let avisados = 0;
    if (aviso) try { avisados = await toque(aviso); } catch (e) { console.error(e); }   // sin aviso, el toque se ve igual al abrir la web
    cuerpo = Buffer.from(JSON.stringify({ ...j, avisados }));
  }
  if (r.ok && req.method === 'POST' && /^\/api\/equipo\//.test(req.originalUrl)) {
    const { avisos = [], ...j } = JSON.parse(cuerpo);
    await Promise.all(avisos.flatMap(({ para, title, body }) => para.map(p => manda(p, { title, body, link: 'https://mefollolaviga.es/#equipo', tag: 'equipo' }, '86400').catch(e => console.error(e)))));
    cuerpo = Buffer.from(JSON.stringify(j));
  }
  res.send(cuerpo);
});
