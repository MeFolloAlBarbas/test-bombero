// Persona: quién hace cada petición. Sale de su sesión de Firebase, comprobada aquí: ni el nombre ni el pid que diga la web valen por sí solos.
// La usan todas las rutas; vivía en comunidad.js hasta el 23/12/2026.
const PROYECTO = 'test-bombero-7268b';
const CLAVES = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
export const FIRESTORE = `https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/(default)/documents/`;
export const RECUERDO = 12 * 36e5;   // cada cuánto se vuelve a mirar en Firebase quién es y si está expulsado (3 h hasta el 2/1/2027). Al expulsar, proteger el perfil o cambiar de nombre o PIN, en el acto: olvida()
export const olvida = (db, pid) => db.prepare('UPDATE com_gente SET t = t - ?2 WHERE pid = ?1').bind(pid, RECUERDO).run();
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const nuevoCodigo = () => [...crypto.getRandomValues(new Uint8Array(7))].map(x => ABC[x % 32]).join('');   // el de los enlaces de equipo y de racha
export class Fallo extends Error { constructor(estado, texto) { super(texto); this.estado = estado; } }
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const objeto = s => JSON.parse(new TextDecoder().decode(b64(s)));

let claves = { hasta: 0, t: 0, m: new Map() };
async function clave(kid, ahora) {
  if (ahora > claves.hasta || !claves.m.has(kid) && ahora > claves.t + 6e4) {   // una sesión inventada, con una clave que no existe, no hace volver a pedirlas cada vez
    const r = await fetch(CLAVES); if (!r.ok) throw new Fallo(503, 'No se puede comprobar tu sesión ahora.');
    claves = { hasta: ahora + 36e5, t: ahora, m: new Map((await r.json()).keys.map(k => [k.kid, k])) };
  }
  const k = claves.m.get(kid); if (!k) throw new Fallo(401, 'Sesión no válida.');
  return crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
}
// Comprueba la firma, el proyecto y la caducidad de la sesión. Devuelve el uid del dispositivo o de la cuenta de Google.
export async function uidDe(token, ahora) {
  let cab, d, firma; const p = String(token || '').split('.');
  try { cab = objeto(p[0]); d = objeto(p[1]); firma = b64(p[2]); } catch { throw new Fallo(401, 'Sesión no válida.'); }
  const s = ahora / 1000;
  if (cab.alg !== 'RS256' || d.aud !== PROYECTO || d.iss !== `https://securetoken.google.com/${PROYECTO}` || !d.sub || !(d.exp > s) || !(d.iat <= s + 300)) throw new Fallo(401, 'Sesión caducada.');
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', await clave(cab.kid, ahora), firma, new TextEncoder().encode(`${p[0]}.${p[1]}`))) throw new Fallo(401, 'Sesión no válida.');
  return d.sub;
}
// Lee un documento con la sesión de la propia persona: mandan las reglas de Firestore, sin clave especial en el servidor.
// «sesion»: { token, check }; check es el permiso de App Check que manda la web (vacío si está apagado).
export async function doc(ruta, { token, check }) {
  const r = await fetch(FIRESTORE + ruta.split('/').map(encodeURIComponent).join('/'), { headers: { authorization: `Bearer ${token}`, ...(check ? { 'x-firebase-appcheck': check } : {}) } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Fallo(r.status === 403 ? 403 : 503, 'No se puede comprobar tu perfil ahora.');
  const f = (await r.json()).fields || {}; return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.stringValue]));
}
// El identificador lo elige el navegador al crear el perfil, y las reglas de Firestore solo miran que no exista: uno con «|bcm» abriría las tarjetas de otro
// (monkey.js), uno con «i-» sería el de alguien sin cuenta y «constructor» rompería el ranking. Solo se rechaza eso, por si algún perfil antiguo tiene otro formato.
const pidOk = p => typeof p === 'string' && /^(?!i-)[^|:;/]{1,80}$/.test(p) && !(p in {});
export async function quien(req, env, yo, ahora) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, ''), uid = await uidDe(token, ahora), sesion = { token, check: req.headers.get('x-firebase-appcheck') || '' };
  if (!pidOk(yo)) throw new Fallo(403, 'Este dispositivo no tiene abierto ese perfil.');
  const g = await env.DB.prepare('SELECT pid, nombre, t FROM com_gente WHERE uid = ?1').bind(uid).first();
  if (g && g.pid === yo && ahora - g.t < RECUERDO) return { uid, pid: g.pid, sesion };
  const dv = await doc(`devices/${uid}`, sesion);
  if (!dv || !dv.pid || dv.pid !== yo) throw new Fallo(403, 'Este dispositivo no tiene abierto ese perfil.');
  const [perfil, veto, bloqueo] = await Promise.all([doc(`perfiles/${dv.key}`, sesion), doc(`vetados/${uid}`, sesion), doc(`bloqueados/${dv.pid}`, sesion)]);
  if (veto || bloqueo) throw new Fallo(403, 'No tienes acceso.');
  if (!perfil || perfil.pid !== dv.pid || !perfil.nombre) throw new Fallo(403, 'No se encuentra tu perfil.');
  await env.DB.prepare('INSERT INTO com_gente (uid, pid, nombre, t) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (uid) DO UPDATE SET pid = ?2, nombre = ?3, t = ?4').bind(uid, dv.pid, perfil.nombre.slice(0, 30), ahora).run();
  return { uid, pid: dv.pid, sesion };
}
// Las demos también valen sin cuenta (24/12/2026): entonces no hay perfil que mirar, solo la sesión anónima del dispositivo. No tiene acceso a nada más.
export async function quienDemo(req, env, yo, ahora) {
  if (yo) return quien(req, env, yo, ahora);
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, ''), uid = await uidDe(token, ahora);
  return { uid, pid: sinCuenta(uid), invitado: true };
}
export const sinCuenta = uid => 'i-' + uid;
// Semanas en las que esta persona tiene fila en el ranking (rk/todo, que lee quien tiene perfil). Solo se pide su parte del documento.
export async function semanasRk(pid, { token, check }) {
  const r = await fetch(FIRESTORE + 'rk/todo?mask.fieldPaths=' + encodeURIComponent('p.`' + pid.replace(/[`\\]/g, '\\$&') + '`.weeks'), { headers: { authorization: `Bearer ${token}`, ...(check ? { 'x-firebase-appcheck': check } : {}) } });
  if (!r.ok) throw new Fallo(503, 'No se puede leer el ranking ahora.');
  return new Set(Object.keys((await r.json()).fields?.p?.mapValue?.fields?.[pid]?.mapValue?.fields?.weeks?.mapValue?.fields || {}));
}
export const esAdmin = async y => { const a = await doc(`admins/${y.uid}`, y.sesion); return !!a && (!a.pid || a.pid === y.pid); };
