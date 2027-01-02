// 20/12: segunda ruta al servidor. Los días de fútbol las operadoras españolas bloquean IPs de Cloudflare (claude/incidente-laliga-19-12.md):
// la web pide /api/… a sí misma (Firebase Hosting, Google) y esta función se lo pasa al Worker desde fuera de España, tal cual.
const { onRequest } = require('firebase-functions/v2/https');
const DESTINO = process.env.API_DESTINO || 'https://test-bombero-api.pedro-ireneo.workers.dev';   // la variable, solo para la prueba
const NO_PASAN = new Set(['host', 'connection', 'content-length', 'transfer-encoding', 'content-encoding', 'keep-alive', 'upgrade']);
const pasa = k => !NO_PASAN.has(k) && !k.startsWith('x-forwarded') && !k.startsWith('x-cloud') && !k.startsWith('x-appengine') && k !== 'forwarded' && k !== 'traceparent';

// 25/12: el toque de la racha compartida; 26/12: quién entra o sale de tu equipo del Open. A quién se avisa lo decide el servidor (servidor/src/rachas.js y equipos.js); esto solo lo manda a sus móviles.
function base() {
  const { getApps, initializeApp } = require('firebase-admin/app'), { getFirestore } = require('firebase-admin/firestore');
  if (!getApps().length) initializeApp();
  return getFirestore();
}
async function manda(para, data, TTL) {
  const { getMessaging } = require('firebase-admin/messaging');
  const s = await base().collection('tokens').where('pid', '==', para).get(), viejos = new Set(s.docs.map(d => d.data().viejo)), L = s.docs.map(d => d.id).filter(t => !viejos.has(t)).slice(0, 10);
  if (!L.length) return 0;
  const r = await getMessaging().sendEach(L.map(token => ({ token, data: { ...data, t: String(Date.now()) }, webpush: { headers: { Urgency: 'high', TTL } } })));
  return r.successCount;
}
const toque = ({ para, de }) => manda(para, { title: `${de} te da un toque`, body: 'Responde una pregunta y salváis la racha', link: 'https://mefollolaviga.es/#racha', tag: 'racha' }, '900');

// 26/12: «Javi te ha lanzado un Chulito». El navegador de quien lo lanza solo dice cuál es: a quién y de quién lo pone el propio Chulito, que ya ha pasado
// las reglas (2 al día por persona). Una vez por Chulito, recién lanzado, y de 9:00 a 21:00; a otra hora se ve al entrar.
const avisoChulito = de => ({ title: `${de} te ha lanzado un Chulito`, body: 'Tu próxima pregunta tendrá 4 opciones', link: 'https://mefollolaviga.es/#inicio', tag: 'chulito' });
// Solo para las webs sin actualizar (antes del 2/1/2027): ahora se lanzan por /api/buzon/chulito, más abajo.
async function chulito(id, ahora = Date.now()) {
  const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(ahora);
  if (typeof id !== 'string' || !/^[A-Za-z0-9]{20}$/.test(id) || h < 9 || h >= 21) return 0;
  const db = base(), ref = db.collection('sabotajes').doc(id);
  const d = await db.runTransaction(async tr => { const x = (await tr.get(ref)).data(); if (!x || x.usado || x.avisado || Math.abs(ahora - x.t) > 3e5) return null; tr.update(ref, { avisado: true }); return x; });
  return d ? manda(d.to, avisoChulito(d.fromName), '900') : 0;
}

exports.api = onRequest({ region: 'europe-west1', memory: '256MiB', timeoutSeconds: 60, maxInstances: 20, concurrency: 80 }, async (req, res) => {
  if (req.method === 'POST' && req.originalUrl === '/api/chulito') {   // este no va al Worker: los de las webs de antes están en Firestore
    try { return res.json({ avisados: await chulito(JSON.parse(req.rawBody).id) }); } catch (e) { console.error(e); return res.status(500).json({ avisados: 0 }); }
  }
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
  if (r.ok && req.method === 'POST' && req.originalUrl === '/api/buzon/chulito') {   // el servidor ya ha mirado el límite de 2 al día (servidor/src/buzon.js); de noche se ve al entrar
    const { aviso, ...j } = JSON.parse(cuerpo), h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(Date.now());
    if (aviso && h >= 9 && h < 21) try { await manda(aviso.para, avisoChulito(aviso.de), '900'); } catch (e) { console.error(e); }
    cuerpo = Buffer.from(JSON.stringify(j));
  }
  if (r.ok && req.method === 'POST' && /^\/api\/equipo\//.test(req.originalUrl)) {
    const { avisos = [], ...j } = JSON.parse(cuerpo);
    await Promise.all(avisos.flatMap(({ para, title, body }) => para.map(p => manda(p, { title, body, link: 'https://mefollolaviga.es/#equipo', tag: 'equipo' }, '86400').catch(e => console.error(e)))));
    cuerpo = Buffer.from(JSON.stringify(j));
  }
  res.send(cuerpo);
});
