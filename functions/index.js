// 20/12: segunda ruta al servidor. Los días de fútbol las operadoras españolas bloquean IPs de Cloudflare (claude/incidente-laliga-19-12.md):
// la web pide /api/… a sí misma (Firebase Hosting, Google) y esta función se lo pasa al Worker desde fuera de España, tal cual.
const { onRequest } = require('firebase-functions/v2/https');
const DESTINO = process.env.API_DESTINO || 'https://test-bombero-api.pedro-ireneo.workers.dev';   // la variable, solo para la prueba
const NO_PASAN = new Set(['host', 'connection', 'content-length', 'transfer-encoding', 'content-encoding', 'keep-alive', 'upgrade']);
const pasa = k => !NO_PASAN.has(k) && !k.startsWith('x-forwarded') && !k.startsWith('x-cloud') && !k.startsWith('x-appengine') && k !== 'forwarded' && k !== 'traceparent';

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
  res.send(Buffer.from(await r.arrayBuffer()));
});
