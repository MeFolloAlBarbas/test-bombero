// Cliente del profesor IA del servidor (POST /profesor en el servidor de Cloudflare).
// Responde con un modelo grande a partir del temario; tiene un límite diario de dudas por dispositivo.
// Si no hay conexión, se acaba el cupo o la página no es la web publicada (CORS), quien llama usa
// el profesor local (fichas y temario).
import {API_URL} from './banco-web.js';

// Identificador anónimo y aleatorio del dispositivo, solo para contar las dudas del día.
export function idDispositivo(almacen = globalThis.localStorage) {
  try {
    let id = almacen.getItem('profesorDispositivo');
    if (!/^[a-zA-Z0-9-]{8,64}$/.test(id || '')) { id = crypto.randomUUID(); almacen.setItem('profesorDispositivo', id); }
    return id;
  } catch { return 'sin-almacen-' + Math.random().toString(36).slice(2, 12); }
}

// → {ok: true, texto, fuentes, quedan} o {ok: false, error, quedan?, limite?}
export async function preguntarServidor({duda, historial = [], fetchFn = globalThis.fetch, url = API_URL, dispositivo = idDispositivo()} = {}) {
  let r;
  try {
    r = await fetchFn(`${url}/profesor`, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({duda, dispositivo, historial})});
  } catch (e) {
    return {ok: false, error: 'No hay conexión con el profesor del servidor', detalle: String(e && e.message || e)};
  }
  let d = {};
  try { d = await r.json(); } catch { /* respuesta sin JSON */ }
  if (!r.ok) return {ok: false, error: d.error || 'El profesor del servidor no ha respondido', detalle: [`HTTP ${r.status}`, d.detalle].filter(Boolean).join(': '), quedan: d.quedan, limite: !!d.limite};
  return {ok: true, texto: String(d.texto || ''), fuentes: d.fuentes || [], quedan: d.quedan};
}
