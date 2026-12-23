// El duelo (Pedro, 24/12/2026): qué se hace con los fallos de Test. Un día se comparan cinco (lo marcado y lo correcto) y al siguiente se pregunta otra cosa
// del mismo apartado del temario. Las reglas, en test-reglas.js. Se guarda uno por apartado: {id fallada: [opción marcada, veces, desde qué día sale, día en que se leyó o 0]}.
import { Fallo } from './persona.js';
import { duelo, duResponde, duTanda, EXAMENES } from '../../test-reglas.js';

const dias = fecha => Math.round(Date.parse(fecha + 'T00:00:00Z') / 864e5);
const lee = async (db, pid, opo) => JSON.parse((await db.prepare('SELECT j FROM test_duelo WHERE pid = ?1 AND opo = ?2').bind(pid, opo).first())?.j || '{}');
// Solo lo que cambia (null lo quita): dos dispositivos a la vez no se pisan.
const escribe = (db, pid, opo, P) => Object.keys(P).length ? db.prepare("INSERT INTO test_duelo (pid, opo, j) VALUES (?1, ?2, json_patch('{}', ?3)) ON CONFLICT (pid, opo) DO UPDATE SET j = json_patch(test_duelo.j, ?3)").bind(pid, opo, JSON.stringify(P)).run() : null;
const peso = (opo, tema) => { const P = Object.assign({}, ...Object.values(EXAMENES[opo].BLOQUES)); return id => P[tema.get(+id)] || 0; };
const nombre = t => t && (t[4] ? t[0] : `${t[2]}, ${t[0].replace(/^Art\./, 'art.')}`);

// Lo que toca hoy, solo con sus números: va con el resto de Test al abrir la pestaña.
export async function duHoy(db, y, opo, fecha, tema) {
  const { preg, leer } = duelo(await lee(db, y.pid, opo), dias(fecha), peso(opo, tema));
  return preg.length || leer.length ? { duelo: { dia: fecha, preg, leer } } : {};
}
// Para una tanda por temas: de cada fallo de hace dos días o más que aún no se ha leído, una nueva de su apartado.
export async function duRepaso(db, y, opo, fecha, { ap, dado }, vistas) {
  const D = await lee(db, y.pid, opo), hoy = dias(fecha), r = [];
  for (const k in D) if (!D[k][3] && hoy - D[k][2] >= 2) { const x = (ap.get(+k) || []).find(id => dado.has(id) && !(id in vistas)); if (x) r.push(x); }
  return r;
}
// Al corregir una tanda: apunta los fallos y cierra los que se han resuelto con otra del mismo apartado. Devuelve cómo se llaman los cerrados.
export async function duAcaba(db, y, opo, fecha, ap, ids, a, c) {
  const D = await lee(db, y.pid, opo), { P, cerrados } = duTanda(D, ids, a, c, dias(fecha), id => ap.get(+id)?.[0] ?? +id);
  await escribe(db, y.pid, opo, P);
  if (!cerrados.length) return {};
  const r = await db.prepare('SELECT id, j FROM textos WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(cerrados)).all(), de = new Map(r.results.map(x => [x.id, JSON.parse(x.j)]));
  return { cerrados: cerrados.map(id => nombre(de.get(+id)) || '') };
}

const numeros = L => Array.isArray(L) && L.length <= 5 && L.every(x => Number.isInteger(x));
// Las preguntas y los textos de lo que toca. demo: { preg, leer } con fallos de la demo, que se guardan en el navegador; si no, los de la persona.
async function trae(env, y, opo, fecha, { ap, dado, tema }, limpia, demo, enDemo) {
  const db = env.DB, D = demo ? null : await lee(db, y.pid, opo), { preg, leer } = demo || duelo(D, dias(fecha), peso(opo, tema));
  if (demo && !(numeros(preg) && numeros(leer) && [...preg, ...leer].every(id => enDemo.has(id)))) throw new Fallo(400, 'Datos no válidos.');
  const vistas = demo || !preg.length ? {} : JSON.parse((await db.prepare('SELECT j FROM test_vistas WHERE pid = ?1').bind(y.pid).first())?.j || '{}');
  // La hermana: primero una que no haya visto; después, la que vio hace más tiempo. Si el apartado no tiene otra, la misma.
  const otra = new Map(preg.map(k => [+k, (ap.get(+k) || []).filter(id => dado.has(id) && id !== +k).sort((p, q) => (vistas[p]?.[1] || 0) - (vistas[q]?.[1] || 0))[0] ?? +k]));
  const ids = JSON.stringify([...new Set([...preg, ...leer].map(Number).concat([...otra.values()]))]);
  const [q, t] = await Promise.all(['preguntas', 'textos'].map(x => db.prepare(`SELECT id, j FROM ${x} WHERE id IN (SELECT value FROM json_each(?1))`).bind(ids).all()));
  const Q = new Map(q.results.map(x => [x.id, limpia(JSON.parse(x.j))])), T = new Map(t.results.map(x => [x.id, JSON.parse(x.j)]));
  const base = k => ({ k: +k, n: nombre(T.get(+k)) || Q.get(+k).t, ...(D && { m: D[k][0], leida: D[k][3] }), v: Q.get(+k) });
  return { dia: fecha, preguntas: preg.filter(k => Q.has(+k) && Q.has(otra.get(+k))).map(k => ({ ...base(k), q: Q.get(otra.get(+k)) })), parejas: leer.filter(k => Q.has(+k)).map(k => ({ ...base(k), x: T.get(+k) || null })) };
}
export async function atenderDuelo(ruta, b, env, y, opo, fecha, indice, limpia, enDemo) {
  const db = env.DB, hoy = dias(fecha);
  if (ruta === '/duelo') return trae(env, y, opo, fecha, indice, limpia, enDemo && { preg: b.preg, leer: b.leer }, enDemo);
  if (ruta === '/duelo/leer') {
    if (!numeros(b.ids)) throw new Fallo(400, 'Datos no válidos.');
    const D = await lee(db, y.pid, opo), P = {};
    for (const id of b.ids) if (D[id] && !D[id][3]) P[id] = [...D[id].slice(0, 3), hoy];
    await escribe(db, y.pid, opo, P); return { ok: true };
  }
  if (ruta === '/duelo/responde') {
    const { k, id, o } = b; if (![k, id, o].every(Number.isInteger) || o < 0 || o >= EXAMENES[opo].opciones || id !== k && !indice.ap.get(k)?.includes(id)) throw new Fallo(400, 'Datos no válidos.');
    const [D, q] = await Promise.all([lee(db, y.pid, opo), db.prepare("SELECT json_extract(j, '$.c') AS c FROM preguntas WHERE id = ?1").bind(id).first()]); if (!q) throw new Fallo(404, 'Esa pregunta ya no está.');
    const P = duResponde(D, k, id, o, o === q.c, hoy); if (!Object.keys(P).length) return { ok: true };   // repetida: ya estaba apuntada
    await escribe(db, y.pid, opo, P);
    await db.prepare("INSERT INTO test_vistas (pid, j) VALUES (?1, ?2) ON CONFLICT (pid) DO UPDATE SET j = json_patch(test_vistas.j, json_object(?3, json_array(?4, ?5, CASE WHEN ?4 THEN ?5 ELSE IFNULL(json_extract(test_vistas.j, '$.\"' || ?3 || '\"[2]'), 0) END)))")
      .bind(y.pid, JSON.stringify({ [id]: [o === q.c ? 1 : 0, hoy, o === q.c ? hoy : 0] }), String(id), o === q.c ? 1 : 0, hoy).run();
    return { ok: true };
  }
  throw new Fallo(404, 'no encontrado');
}
