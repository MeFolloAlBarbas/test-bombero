// El nivel de cada persona en la Comunidad de Madrid (Pedro, 24/12/2026), aparte del del Ayuntamiento y con sus mismas reglas (cartas.js): 10 por acierto, 20
// por el día completo, lo de Test por día y 30 por publicar una pregunta a la semana. En el Ayuntamiento sale del progreso guardado (S); aquí lo suma el
// servidor, en una fila por persona, para no recorrer sus respuestas en cada visita. Los corazones no puntúan: habría que guardar a quién se ha dado cada uno.
import '../../cartas.js';
export const puntosDe = async (db, pid) => (await db.prepare('SELECT x FROM bcm_puntos WHERE pid = ?1').bind(pid).first())?.x || 0;
export const suma = async (db, pid, n) => (n > 0 ? (await db.prepare('INSERT INTO bcm_puntos (pid, x) VALUES (?1, ?2) ON CONFLICT (pid) DO UPDATE SET x = x + excluded.x RETURNING x').bind(pid, n).first()).x : puntosDe(db, pid));
// Una vez por semana, aunque se borre la pregunta y se publique otra.
export async function sumaPublicar(db, pid, sem) {
  await db.prepare('INSERT INTO bcm_puntos (pid, x, sem) VALUES (?1, 30, ?2) ON CONFLICT (pid) DO UPDATE SET x = x + 30, sem = excluded.sem WHERE sem < excluded.sem').bind(pid, sem).run();
  return puntosDe(db, pid);
}
// Lo que añade una tanda de Test o de Psicotécnico recién acabada: lo del día con ella menos lo del día sin ella.
export async function sumaTest(db, pid, fecha, id, puntuan, resp) {
  const r = await db.prepare("SELECT IFNULL(SUM(puntuan), 0) AS ok, IFNULL(SUM(ok + ko), 0) AS n FROM test_tandas INDEXED BY test_tandas_pid WHERE pid = ?1 AND dia >= date(?2, '-7 days') AND fin = ?2 AND id <> ?3 AND (tipo GLOB 'bcm-*' OR tipo GLOB 'psi-*')").bind(pid, fecha, id).first(), T = globalThis.Cartas.deTest;
  return suma(db, pid, T(r.ok + puntuan, r.n + resp) - T(r.ok, r.n));
}
