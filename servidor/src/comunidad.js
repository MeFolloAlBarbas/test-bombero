// Comunidad (16/12/2026): una pregunta por persona y semana; los demás la responden y después la votan.
// Quién es cada uno sale de su sesión de Firebase, comprobada aquí: ni el nombre ni el pid que diga la web valen por sí solos.
const PROYECTO = 'test-bombero-7268b';
const CLAVES = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FIRESTORE = `https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/(default)/documents/`;
const RECUERDO = 3 * 36e5;   // cada cuánto se vuelve a mirar en Firebase quién es y si está expulsado
export const TOPES = { q: 160, o: 120, porque: 300, ojo: 200 };
export const MOTIVOS = ['Dato incorrecto', 'Copiada', 'Ofensiva', 'Otro motivo'];

export class Fallo extends Error { constructor(estado, texto) { super(texto); this.estado = estado; } }
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const objeto = s => JSON.parse(new TextDecoder().decode(b64(s)));

let claves = { hasta: 0, m: new Map() };
async function clave(kid, ahora) {
  if (ahora > claves.hasta || !claves.m.has(kid)) {
    const r = await fetch(CLAVES); if (!r.ok) throw new Fallo(503, 'No se puede comprobar tu sesión ahora.');
    claves = { hasta: ahora + 36e5, m: new Map((await r.json()).keys.map(k => [k.kid, k])) };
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
export async function quien(req, env, yo, ahora) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, ''), uid = await uidDe(token, ahora), sesion = { token, check: req.headers.get('x-firebase-appcheck') || '' };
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
// Semanas en las que esta persona tiene fila en el ranking (rk/todo, que lee cualquiera). Solo se pide su parte del documento.
export async function semanasRk(pid, { token, check }) {
  const r = await fetch(FIRESTORE + 'rk/todo?mask.fieldPaths=' + encodeURIComponent('p.`' + pid.replace(/[`\\]/g, '\\$&') + '`.weeks'), { headers: { authorization: `Bearer ${token}`, ...(check ? { 'x-firebase-appcheck': check } : {}) } });
  if (!r.ok) throw new Fallo(503, 'No se puede leer el ranking ahora.');
  return new Set(Object.keys((await r.json()).fields?.p?.mapValue?.fields?.[pid]?.mapValue?.fields?.weeks?.mapValue?.fields || {}));
}
export const esAdmin = async y => { const a = await doc(`admins/${y.uid}`, y.sesion); return !!a && (!a.pid || a.pid === y.pid); };

// Lunes de la semana de una fecha AAAA-MM-DD (ya en hora de Madrid).
export function lunes(fecha, semanas = 0) {
  const d = new Date(fecha + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7 + 7 * semanas); return d.toISOString().slice(0, 10);
}
const limpio = v => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim();
export function validar(b) {
  const p = { tema: limpio(b.tema), q: limpio(b.q), o: Array.isArray(b.o) ? b.o.map(limpio) : [], c: b.c, porque: limpio(b.porque), ojo: limpio(b.ojo) };
  if (p.q.length < 10) throw new Fallo(400, 'Escribe la pregunta completa.');
  if (p.o.length !== 3 || p.o.some(x => !x)) throw new Fallo(400, 'Faltan respuestas: tienen que ser tres.');
  if (new Set(p.o.map(x => x.toLowerCase())).size !== 3) throw new Fallo(400, 'Hay dos respuestas iguales.');
  if (![0, 1, 2].includes(p.c)) throw new Fallo(400, 'Marca cuál es la correcta.');
  if (p.porque.length < 10) throw new Fallo(400, 'Explica por qué es la correcta.');
  if (!p.tema || p.tema.length > 80) throw new Fallo(400, 'Elige el tema.');
  if (p.q.length > TOPES.q || p.o.some(x => x.length > TOPES.o) || p.porque.length > TOPES.porque || p.ojo.length > TOPES.ojo) throw new Fallo(400, 'Algún texto es demasiado largo.');
  return p;
}
const FILA = `SELECT p.*, (SELECT nombre FROM com_gente g WHERE g.pid = p.pid ORDER BY t DESC LIMIT 1) AS nombre, r.o AS mia, v.v AS voto, d.motivo AS denuncia, n.o0, n.o1, n.o2
  FROM com_preguntas p LEFT JOIN com_conteo n ON n.id = p.id LEFT JOIN com_respuestas r ON r.id = p.id AND r.pid = ?1 LEFT JOIN com_votos v ON v.id = p.id AND v.pid = ?1 LEFT JOIN com_denuncias d ON d.id = p.id AND d.pid = ?1`;
// La solución, los votos y los aciertos solo viajan a quien la escribió o ya la ha respondido.
function publica(f, pid) {
  const x = { id: f.id, pid: f.pid, n: f.nombre || 'Alguien', sem: f.sem, t: f.tema, q: f.q, o: JSON.parse(f.o), suya: f.pid === pid, denunciada: f.denuncia != null };
  return x.suya || f.mia != null ? { ...x, mia: f.mia, c: f.c, porque: f.porque, ojo: f.ojo, si: f.si, resp: f.resp, bien: f.bien, elegidas: [f.o0 || 0, f.o1 || 0, f.o2 || 0], voto: f.voto || 0 } : x;
}
// Se recuentan al cambiar: leer el muro no tiene que sumar miles de filas (límite diario de D1).
const RECUENTO = `UPDATE com_preguntas SET resp = (SELECT COUNT(*) FROM com_respuestas WHERE id = ?1), bien = (SELECT COUNT(*) FROM com_respuestas r WHERE r.id = ?1 AND r.o = com_preguntas.c),
  si = (SELECT COUNT(*) FROM com_votos WHERE id = ?1 AND v = 1) WHERE id = ?1`;
const CONTEO = `INSERT INTO com_conteo SELECT ?1, SUM(o = 0), SUM(o = 1), SUM(o = 2) FROM com_respuestas WHERE id = ?1
  ON CONFLICT (id) DO UPDATE SET o0 = excluded.o0, o1 = excluded.o1, o2 = excluded.o2`;

export async function atenderComunidad(req, env, { fecha, ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/comunidad'.length), db = env.DB;
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > 6000) throw new Fallo(413, 'Demasiado texto.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const y = await quien(req, env, req.method === 'POST' ? b.yo : url.searchParams.get('yo'), ahora), sem = lunes(fecha);
    const una = async id => { const f = Number.isInteger(id) && await db.prepare(`${FILA} WHERE p.id = ?2`).bind(y.pid, id).first(); if (!f) throw new Fallo(404, 'Esa pregunta ya no está.'); return f; };
    if (req.method === 'GET' && ruta === '') {
      // Esta semana y la pasada, enteras (con su mejor), y como poco las 50 últimas. Por id, para no recorrer toda la tabla en cada visita.
      const [L, m] = await Promise.all([db.prepare(`${FILA} WHERE p.id >= MIN(IFNULL((SELECT MIN(id) FROM com_preguntas WHERE sem >= ?2), 1e15), IFNULL((SELECT id FROM com_preguntas ORDER BY id DESC LIMIT 1 OFFSET 49), 0)) ORDER BY p.id DESC`).bind(y.pid, lunes(fecha, -1)).all(),
        db.prepare('SELECT id, pid, q, tema AS t, si, (SELECT nombre FROM com_gente g WHERE g.pid = p.pid ORDER BY t DESC LIMIT 1) AS n FROM com_preguntas p WHERE sem = ?1 AND si > 0 ORDER BY si DESC, id LIMIT 1').bind(lunes(fecha, -1)).first()]);
      return responder({ sem, preguntas: L.results.map(f => publica(f, y.pid)), mejor: m || null });
    }
    if (req.method === 'GET' && ruta === '/denuncias') {
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      const r = await db.prepare('SELECT p.*, (SELECT nombre FROM com_gente g WHERE g.pid = p.pid ORDER BY t DESC LIMIT 1) AS nombre, GROUP_CONCAT(d.motivo, \'|\') AS motivos FROM com_denuncias d JOIN com_preguntas p ON p.id = d.id GROUP BY p.id ORDER BY COUNT(*) DESC, p.id DESC LIMIT 100').all();
      return responder({ denuncias: r.results.map(f => ({ id: f.id, n: f.nombre, t: f.tema, q: f.q, o: JSON.parse(f.o), c: f.c, porque: f.porque, ojo: f.ojo, motivos: f.motivos.split('|') })) });
    }
    if (req.method !== 'POST') throw new Fallo(404, 'no encontrado');
    if (ruta === '/publicar') {
      const p = validar(b);
      const r = await db.prepare('INSERT INTO com_preguntas (pid, sem, tema, q, o, c, porque, ojo, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT (pid, sem) DO NOTHING RETURNING id').bind(y.pid, sem, p.tema, p.q, JSON.stringify(p.o), p.c, p.porque, p.ojo, ahora).first();
      if (!r) throw new Fallo(409, 'Ya has publicado esta semana. La próxima, el lunes.');
      return responder({ pregunta: publica(await una(r.id), y.pid) });
    }
    const f = await una(b.id);
    if (ruta === '/responder') {
      if (f.pid === y.pid) throw new Fallo(403, 'Es tu pregunta.');
      if (![0, 1, 2].includes(b.o)) throw new Fallo(400, 'Elige una respuesta.');
      // La primera respuesta es la que vale.
      await db.batch([db.prepare('INSERT INTO com_respuestas (id, pid, o) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(f.id, y.pid, b.o), db.prepare(RECUENTO).bind(f.id), db.prepare(CONTEO).bind(f.id)]);
    } else if (ruta === '/votar') {
      if (f.pid === y.pid) throw new Fallo(403, 'No puedes votar tu pregunta.');
      if (f.mia == null) throw new Fallo(403, 'Respóndela antes de votar.');
      if (![0, 1].includes(b.v)) throw new Fallo(400, 'Voto no válido.');
      await db.batch([b.v ? db.prepare('INSERT INTO com_votos (id, pid, v) VALUES (?1, ?2, ?3) ON CONFLICT (id, pid) DO UPDATE SET v = ?3').bind(f.id, y.pid, b.v) : db.prepare('DELETE FROM com_votos WHERE id = ?1 AND pid = ?2').bind(f.id, y.pid), db.prepare(RECUENTO).bind(f.id)]);
    } else if (ruta === '/denunciar') {
      if (f.pid === y.pid) throw new Fallo(403, 'Es tu pregunta.');
      if (!MOTIVOS.includes(b.motivo)) throw new Fallo(400, 'Elige un motivo.');
      await db.prepare('INSERT INTO com_denuncias (id, pid, motivo, t) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (id, pid) DO UPDATE SET motivo = ?3').bind(f.id, y.pid, b.motivo, ahora).run();
    } else if (ruta === '/editar') {
      if (f.pid !== y.pid) throw new Fallo(403, 'Solo puede editarla quien la escribió.');
      // Solo las explicaciones: la pregunta, las respuestas y la correcta se quedan como estaban al responder los demás.
      const p = validar({ ...f, o: JSON.parse(f.o), porque: b.porque, ojo: b.ojo });
      await db.prepare('UPDATE com_preguntas SET porque = ?2, ojo = ?3 WHERE id = ?1').bind(f.id, p.porque, p.ojo).run();
    } else if (ruta === '/borrar') {
      if (f.pid !== y.pid && !await esAdmin(y)) throw new Fallo(403, 'Solo puede borrarla quien la escribió.');
      await db.batch(['com_respuestas', 'com_conteo', 'com_votos', 'com_denuncias', 'com_preguntas'].map(t => db.prepare(`DELETE FROM ${t} WHERE id = ?1`).bind(f.id)));
      return responder({ borrada: f.id });
    } else if (ruta === '/descartar') {
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      await db.prepare('DELETE FROM com_denuncias WHERE id = ?1').bind(f.id).run();
    } else throw new Fallo(404, 'no encontrado');
    return responder({ pregunta: publica(await una(f.id), y.pid) });
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'La Comunidad no responde ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
