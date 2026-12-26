// Comunidad (16/12/2026): una pregunta por persona y semana; los demás la responden y después la votan.
// Quién es cada uno sale de su sesión de Firebase, comprobada aquí: ni el nombre ni el pid que diga la web valen por sí solos.
import { Fallo, quien, esAdmin } from './persona.js';
import { esDueno, bcmAbierta } from './acceso.js';
import { suma, sumaPublicar } from './nivel.js';
export const TOPES = { q: 160, o: 120, porque: 300, ojo: 200 };
export const MOTIVOS = ['Dato incorrecto', 'Copiada', 'Ofensiva', 'Otro motivo'];

// Lunes de la semana de una fecha AAAA-MM-DD (ya en hora de Madrid).
export function lunes(fecha, semanas = 0) {
  const d = new Date(fecha + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7 + 7 * semanas); return d.toISOString().slice(0, 10);
}
const limpio = v => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim();
export function validar(b, n = 3) {
  const p = { tema: limpio(b.tema), q: limpio(b.q), o: Array.isArray(b.o) ? b.o.map(limpio) : [], c: b.c, porque: limpio(b.porque), ojo: limpio(b.ojo) };
  if (p.q.length < 10) throw new Fallo(400, 'Escribe la pregunta completa.');
  // En la del Ayuntamiento valen también dos (Pedro, 25/12).
  if (!(n === 4 ? [4] : [2, 3]).includes(p.o.length) || p.o.some(x => !x)) throw new Fallo(400, `Faltan respuestas: tienen que ser ${n === 4 ? 'cuatro' : 'dos o tres'}.`);
  if (new Set(p.o.map(x => x.toLowerCase())).size !== p.o.length) throw new Fallo(400, 'Hay dos respuestas iguales.');
  if (!Number.isInteger(p.c) || p.c < 0 || p.c >= p.o.length) throw new Fallo(400, 'Marca cuál es la correcta.');
  if (p.porque.length < 10) throw new Fallo(400, 'Explica por qué es la correcta.');
  if (!p.tema || p.tema.length > 80) throw new Fallo(400, 'Elige el tema.');
  if (p.q.length > TOPES.q || p.o.some(x => x.length > TOPES.o) || p.porque.length > TOPES.porque || p.ojo.length > TOPES.ojo) throw new Fallo(400, 'Algún texto es demasiado largo.');
  return p;
}
// Cada oposición tiene su Comunidad, en sus propias tablas (bcm_…, la Comunidad de Madrid, con 4 respuestas): ni preguntas ni votos se mezclan. com_gente es la misma: son las personas.
const cols = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(', ');
const FILA = n => `SELECT p.*, (SELECT nombre FROM com_gente g WHERE g.pid = p.pid ORDER BY t DESC LIMIT 1) AS nombre, r.o AS mia, v.v AS voto, d.motivo AS denuncia, ${cols(n, i => 'n.o' + i)}
  FROM com_preguntas p LEFT JOIN com_conteo n ON n.id = p.id LEFT JOIN com_respuestas r ON r.id = p.id AND r.pid = ?1 LEFT JOIN com_votos v ON v.id = p.id AND v.pid = ?1 LEFT JOIN com_denuncias d ON d.id = p.id AND d.pid = ?1`;
// La solución, los votos y los aciertos solo viajan a quien la escribió o ya la ha respondido.
function publica(f, pid) {
  const x = { id: f.id, pid: f.pid, n: f.nombre || 'Alguien', sem: f.sem, t: f.tema, q: f.q, o: JSON.parse(f.o), suya: f.pid === pid, denunciada: f.denuncia != null };
  return x.suya || f.mia != null ? { ...x, mia: f.mia, c: f.c, porque: f.porque, ojo: f.ojo, si: f.si, resp: f.resp, bien: f.bien, elegidas: JSON.parse(f.o).map((_, i) => f['o' + i] || 0), voto: f.voto || 0 } : x;
}
// Se recuentan al cambiar: leer el muro no tiene que sumar miles de filas (límite diario de D1).
const RECUENTO = `UPDATE com_preguntas SET resp = (SELECT COUNT(*) FROM com_respuestas WHERE id = ?1), bien = (SELECT COUNT(*) FROM com_respuestas r WHERE r.id = ?1 AND r.o = com_preguntas.c),
  si = (SELECT COUNT(*) FROM com_votos WHERE id = ?1 AND v = 1) WHERE id = ?1`;
const CONTEO = n => `INSERT INTO com_conteo SELECT ?1, ${cols(n, i => `SUM(o = ${i})`)} FROM com_respuestas WHERE id = ?1
  ON CONFLICT (id) DO UPDATE SET ${cols(n, i => `o${i} = excluded.o${i}`)}`;

// Lo que ve quien aún no tiene cuenta (26/12/2026): una pregunta de un opositor, la de Campanilla (Pedro: no la más votada). Sin quién la
// escribió ni la solución. Si tiene varias, la que más corazones lleve de las publicadas hasta el 26/12; si se borra, nada. Se lee una vez por hora.
let asoma = { clave: null };
async function muestra(db, ahora) {
  const clave = Math.floor(ahora / 36e5); if (asoma.clave === clave && asoma.db === db) return asoma.x;
  const f = await db.prepare("SELECT tema, q, o FROM com_preguntas p WHERE t < ?1 AND EXISTS (SELECT 1 FROM com_gente g WHERE g.pid = p.pid AND TRIM(g.nombre) LIKE 'campanilla%') ORDER BY si DESC, id DESC LIMIT 1").bind(Date.UTC(2026, 11, 27)).first();
  asoma = { clave, db, x: { pregunta: f ? { t: f.tema, q: f.q, o: JSON.parse(f.o) } : null } }; return asoma.x;
}

export async function atenderComunidad(req, env, { fecha, ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/comunidad'.length);
    if (req.method === 'GET' && ruta === '/asoma') return responder(await muestra(env.DB, ahora));
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > 6000) throw new Fallo(413, 'Demasiado texto.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const y = await quien(req, env, req.method === 'POST' ? b.yo : url.searchParams.get('yo'), ahora), sem = lunes(fecha);
    const bcm = (req.method === 'POST' ? b.opo : url.searchParams.get('opo')) === 'bcm', N = bcm ? 4 : 3, fila = FILA(N);
    if (bcm && !bcmAbierta(env) && !await esDueno(env.DB, y)) throw new Fallo(403, 'No tienes acceso.');
    const db = { batch: L => env.DB.batch(L), prepare: s => env.DB.prepare(bcm ? s.replace(/\bcom_(?!gente)/g, 'bcm_') : s) };
    const una = async id => { const f = Number.isInteger(id) && await db.prepare(`${fila} WHERE p.id = ?2`).bind(y.pid, id).first(); if (!f) throw new Fallo(404, 'Esa pregunta ya no está.'); return f; };
    if (req.method === 'GET' && ruta === '') {
      // Esta semana y la pasada, enteras (con su mejor), y como poco las 50 últimas. Por id, para no recorrer toda la tabla en cada visita.
      const [L, m] = await Promise.all([db.prepare(`${fila} WHERE p.id >= MIN(IFNULL((SELECT MIN(id) FROM com_preguntas WHERE sem >= ?2), 1e15), IFNULL((SELECT id FROM com_preguntas ORDER BY id DESC LIMIT 1 OFFSET 49), 0)) ORDER BY p.id DESC`).bind(y.pid, lunes(fecha, -1)).all(),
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
      const p = validar(b, N);
      const r = await db.prepare('INSERT INTO com_preguntas (pid, sem, tema, q, o, c, porque, ojo, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT (pid, sem) DO NOTHING RETURNING id').bind(y.pid, sem, p.tema, p.q, JSON.stringify(p.o), p.c, p.porque, p.ojo, ahora).first();
      if (!r) throw new Fallo(409, 'Ya has publicado esta semana. La próxima, el lunes.');
      return responder({ pregunta: publica(await una(r.id), y.pid), ...(bcm && { x: await sumaPublicar(env.DB, y.pid, sem) }) });
    }
    const f = await una(b.id); let x;   // x: sus puntos, si han cambiado
    if (ruta === '/responder') {
      if (f.pid === y.pid) throw new Fallo(403, 'Es tu pregunta.');
      if (!Number.isInteger(b.o) || b.o < 0 || b.o >= JSON.parse(f.o).length) throw new Fallo(400, 'Elige una respuesta.');
      // La primera respuesta es la que vale; repetida, no hay nada que volver a contar.
      const [r] = f.mia != null ? [{}] : await db.batch([db.prepare('INSERT INTO com_respuestas (id, pid, o) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(f.id, y.pid, b.o), db.prepare(RECUENTO).bind(f.id), db.prepare(CONTEO(N)).bind(f.id)]);
      if (bcm && b.o === f.c && r.meta?.changes) x = await suma(env.DB, y.pid, 10);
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
      const p = validar({ ...f, o: JSON.parse(f.o), porque: b.porque, ojo: b.ojo }, N);
      await db.prepare('UPDATE com_preguntas SET porque = ?2, ojo = ?3 WHERE id = ?1').bind(f.id, p.porque, p.ojo).run();
    } else if (ruta === '/borrar') {
      if (f.pid !== y.pid && !await esAdmin(y)) throw new Fallo(403, 'Solo puede borrarla quien la escribió.');
      await db.batch(['com_respuestas', 'com_conteo', 'com_votos', 'com_denuncias', 'com_preguntas'].map(t => db.prepare(`DELETE FROM ${t} WHERE id = ?1`).bind(f.id)));
      return responder({ borrada: f.id });
    } else if (ruta === '/descartar') {
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      await db.prepare('DELETE FROM com_denuncias WHERE id = ?1').bind(f.id).run();
    } else throw new Fallo(404, 'no encontrado');
    return responder({ pregunta: publica(await una(f.id), y.pid), ...(x && { x }) });
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'La Comunidad no responde ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
