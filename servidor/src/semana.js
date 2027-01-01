// La semana del Ayuntamiento a partir de las respuestas que guarda el servidor (26/12/2026). rk/todo ya no lleva qué ha respondido cada uno, porque con los fallos
// de los demás se sacaba la buena de hoy, y sin perfil no se puede leer. De aquí salen el resumen por preguntas, los cinco primeros que ve quien no tiene cuenta y el widget.
import { FIRESTORE } from './persona.js';
let guardada = {};
// m: el lunes · hasta: último día que cuenta · trae: fetch · tope: solo los que van delante. Devuelve { docs, st }: docs, como los de ranking.js; st: {pregunta: {o, x, b, w: {opción: fallos}}}.
// Hecha una vez, vale para todos durante `dura` (1/1/2027): cada cuenta lee tres o cuatro veces las respuestas de la semana, y el widget, cada 15 minutos, gastaba él solo el 40 % de las lecturas del día.
// Suma la base de datos (30/12): traer aquí cada respuesta de la semana pasaba de la memoria y del segundo de procesador del servidor con unos miles de personas.
export async function semana(db, m, hasta, ahora, trae = fetch, tope = -1, dura = 36e5) {
  const clave = m + '|' + hasta + '|' + tope; if (guardada.clave === clave && guardada.db === db && Math.abs(ahora - guardada.t) < 6e4) return guardada.x;
  const ya = await db.prepare('SELECT t, j FROM semana_hecha WHERE k = ?1').bind(clave).first();
  if (ya && Math.abs(ahora - ya.t) < dura) { guardada = { clave, db, t: ahora, x: JSON.parse(ya.j) }; return guardada.x; }
  const { Dia } = globalThis, R = (await db.prepare('SELECT id, a, wa, COUNT(*) AS n FROM dia_resp WHERE dia >= ?1 AND dia <= ?2 GROUP BY id, a, wa').bind(m, hasta).all()).results;
  const C = new Map((await db.prepare("SELECT id, json_extract(j, '$.c') AS c FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify([...new Set(R.map(r => r.id))])).all()).results.filter(q => q.c != null).map(q => [q.id, q])), st = {};
  for (const { id, a, wa, n } of R) {
    const q = C.get(id); if (!q) continue;
    const v = Dia.codigo({ id, a, ...(wa != null && { wa }) }, q), s = st[id] ||= { o: 0, x: 0, b: 0, w: {} };
    if (v === 'o') s.o += n; else if (v === 'b') s.b += n; else { s.x += n; s.w[v.slice(1)] = (s.w[v.slice(1)] || 0) + n; }
  }
  // Cada persona. Las buenas van como «pregunta × 10 + opción»; con escudo (wa) o en blanco no hay fallo, como en Dia.codigo.
  const F = Object.fromEntries((await db.prepare(`SELECT pid, resp, ok, dadas - ok AS ko FROM (SELECT pid, COUNT(*) AS resp, SUM(a IS NOT NULL AND wa IS NULL) AS dadas, SUM(wa IS NULL AND a IS NOT NULL AND id * 10 + a IN (SELECT value FROM json_each(?3))) AS ok
      FROM dia_resp WHERE dia >= ?1 AND dia <= ?2 AND id IN (SELECT value FROM json_each(?4)) GROUP BY pid) ORDER BY ok - 0.33 * (dadas - ok) DESC, resp DESC LIMIT ?5`)
    .bind(m, hasta, JSON.stringify([...C].map(([id, q]) => id * 10 + q.c)), JSON.stringify([...C.keys()]), tope).all()).results.map(({ pid, ...f }) => [pid, f]));
  const N = new Map((await db.prepare('SELECT pid, nombre FROM com_gente WHERE pid IN (SELECT value FROM json_each(?1)) ORDER BY t').bind(JSON.stringify(Object.keys(F))).all()).results.map(g => [g.pid, g.nombre]));
  // Quién sigue en el ranking (a quien se expulsa sale) y su carta: rk/publico, sin nombres. Lo deja scripts/ranking-repara.mjs. Si no llega, están todos y sin carta.
  let P = null; try { const r = await trae(FIRESTORE + 'rk/publico'); if (r.ok) P = (await r.json()).fields?.p?.mapValue?.fields; } catch (e) { console.error(e); }
  const docs = Object.entries(F).filter(([id]) => !P || id in P).map(([id, f]) => ({ id, n: N.get(id) || 'Participante', c: P?.[id]?.mapValue?.fields?.c?.stringValue || '', w: { [m]: { neta: Math.round((f.ok - 0.33 * f.ko) * 100) / 100, resp: f.resp, ok: f.ok } } }));
  guardada = { clave, db, t: ahora, x: { docs, st } };
  if (P) await db.batch([db.prepare('INSERT INTO semana_hecha (k, t, j) VALUES (?1, ?2, ?3) ON CONFLICT (k) DO UPDATE SET t = ?2, j = ?3').bind(clave, ahora, JSON.stringify(guardada.x)), db.prepare('DELETE FROM semana_hecha WHERE t < ?1').bind(ahora - 864e5)]).catch(e => console.error(e));
  return guardada.x;
}
