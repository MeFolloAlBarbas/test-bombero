// Cliente del profesor IA del servidor (POST /profesor en el servidor de Cloudflare).
// Responde con un modelo grande a partir del temario; tiene un límite diario de dudas por dispositivo.
// Si no hay conexión o se acaba el cupo, quien llama lo dice con claridad (decisión del usuario, 12/12:
// las respuestas armadas con las fichas no sirven como sustituto del profesor).
import {API_URL} from './banco-web.js';

// Identificador anónimo y aleatorio del dispositivo, solo para contar las dudas del día.
export function idDispositivo(almacen = globalThis.localStorage) {
  try {
    let id = almacen.getItem('profesorDispositivo');
    if (!/^[a-zA-Z0-9-]{8,64}$/.test(id || '')) { id = crypto.randomUUID(); almacen.setItem('profesorDispositivo', id); }
    return id;
  } catch { return 'sin-almacen-' + Math.random().toString(36).slice(2, 12); }
}

// → {ok: true, id, texto, fuentes, quedan, modelo, guardada} o {ok: false, error, detalle?, quedan?, limite?}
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
  return {ok: true, id: d.id || null, texto: String(d.texto || ''), fuentes: d.fuentes || [], quedan: d.quedan, modelo: d.modelo || null, guardada: !!d.guardada};
}

// Valoración de una respuesta (👍 = 1, 👎 = -1). → true si se ha guardado.
export async function valorarServidor({id, voto, fetchFn = globalThis.fetch, url = API_URL, dispositivo = idDispositivo()} = {}) {
  try {
    const r = await fetchFn(`${url}/profesor/valorar`, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({id, voto, dispositivo})});
    return r.ok;
  } catch { return false; }
}
