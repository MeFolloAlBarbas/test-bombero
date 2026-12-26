// La semana del Ayuntamiento a partir de las respuestas que guarda el servidor (26/12/2026). rk/todo ya no lleva qué ha respondido cada uno, porque con los fallos
// de los demás se sacaba la buena de hoy, y sin perfil no se puede leer. De aquí salen el resumen por preguntas, los cinco primeros que ve quien no tiene cuenta y el widget.
import { FIRESTORE } from './persona.js';
let guardada = {};
// m: el lunes · hasta: último día que cuenta · trae: fetch. Devuelve { docs, st }: docs, como los de ranking.js; st: {pregunta: {o, x, b, w: {opción: fallos}}}.
export async function semana(db, m, hasta, ahora, trae = fetch) {
  const clave = m + '|' + hasta; if (guardada.clave === clave && guardada.db === db && Math.abs(ahora - guardada.t) < 6e4) return guardada.x;
  const { Dia } = globalThis, R = (await db.prepare('SELECT pid, id, a, wa FROM dia_resp WHERE dia >= ?1 AND dia <= ?2').bind(m, hasta).all()).results;
  const C = new Map((await db.prepare("SELECT id, json_extract(j, '$.c') AS c FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify([...new Set(R.map(r => r.id))])).all()).results.map(q => [q.id, q]));
  const F = {}, st = {};
  for (const { pid, id, a, wa } of R) {
    const q = C.get(id); if (!q || q.c == null) continue;
    const v = Dia.codigo({ id, a, ...(wa != null && { wa }) }, q), f = F[pid] ||= { ok: 0, ko: 0, resp: 0 }, s = st[id] ||= { o: 0, x: 0, b: 0, w: {} };
    f.resp++; if (v === 'o') { f.ok++; s.o++; } else if (v === 'b') s.b++; else { f.ko++; s.x++; s.w[v.slice(1)] = (s.w[v.slice(1)] || 0) + 1; }
  }
  const N = new Map((await db.prepare('SELECT pid, nombre FROM com_gente WHERE pid IN (SELECT value FROM json_each(?1)) ORDER BY t').bind(JSON.stringify(Object.keys(F))).all()).results.map(g => [g.pid, g.nombre]));
  // Quién sigue en el ranking (a quien se expulsa sale) y su carta: rk/publico, sin nombres. Lo deja scripts/ranking-repara.mjs. Si no llega, están todos y sin carta.
  let P = null; try { const r = await trae(FIRESTORE + 'rk/publico'); if (r.ok) P = (await r.json()).fields?.p?.mapValue?.fields; } catch (e) { console.error(e); }
  const docs = Object.entries(F).filter(([id]) => !P || id in P).map(([id, f]) => ({ id, n: N.get(id) || 'Participante', c: P?.[id]?.mapValue?.fields?.c?.stringValue || '', w: { [m]: { neta: Math.round((f.ok - 0.33 * f.ko) * 100) / 100, resp: f.resp, ok: f.ok } } }));
  guardada = { clave, db, t: ahora, x: { docs, st } }; return guardada.x;
}
