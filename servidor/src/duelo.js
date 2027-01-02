// El duelo (Pedro, 24/12/2026): qué se hace con los fallos de Hoy y de Test. Un día se comparan cinco (quien no paga, uno) (lo marcado y lo correcto) y al siguiente se pregunta otra cosa
// del mismo apartado del temario. Las reglas, en test-reglas.js. Se guarda uno por apartado: {id fallada: [opción marcada, veces, desde qué día sale, día en que se leyó o 0, 1 si ya la ha acertado una vez]}.
import { Fallo } from './persona.js';
import { lunes } from './comunidad.js';
import { duelo, duResponde, duTanda, duExtra, leidas, DUELO, EXTRAS, EXAMENES } from '../../test-reglas.js';

const dias = fecha => Math.round(Date.parse(fecha + 'T00:00:00Z') / 864e5);
const lee = async (db, pid, opo) => JSON.parse((await db.prepare('SELECT j FROM test_duelo WHERE pid = ?1 AND opo = ?2').bind(pid, opo).first())?.j || '{}');
// Solo lo que cambia (null lo quita): dos dispositivos a la vez no se pisan.
const escribe = (db, pid, opo, P) => Object.keys(P).length ? db.prepare("INSERT INTO test_duelo (pid, opo, j) VALUES (?1, ?2, json_patch('{}', ?3)) ON CONFLICT (pid, opo) DO UPDATE SET j = json_patch(test_duelo.j, ?3)").bind(pid, opo, JSON.stringify(P)).run() : null;
const peso = (opo, tema) => { const P = Object.assign({}, ...Object.values(EXAMENES[opo].BLOQUES)); return id => P[tema.get(+id)] || 0; };
const nombre = t => t && (t[4] ? t[0] : `${t[2]}, ${t[0].replace(/^Art\./, 'art.')}`);

// Lo de cada uno que no es un fallo, en su propia fila (opo 'hoy'): h, hasta qué día se han pasado ya las respuestas de Hoy (sin incluirlo); r: [día, cuántas ha respondido]; x: lo mismo, con las dos de más de la demo.
// c<lunes>: fallos cerrados esa semana, para el resumen del lunes (Pedro, 2/1/2027).
const FILA = 'hoy', FILA_BCM = 'bcm-hoy';   // en la de la Comunidad de Madrid, sin h ni x
export const apuntaCerrados = (db, pid, opo, fecha, n) => n ? db.prepare("INSERT INTO test_duelo (pid, opo, j) VALUES (?1, ?2, json_object(?3, ?4)) ON CONFLICT (pid, opo) DO UPDATE SET j = json_set(j, '$.\"' || ?3 || '\"', IFNULL(json_extract(j, '$.\"' || ?3 || '\"'), 0) + ?4)").bind(pid, opo === 'madrid' ? FILA : FILA_BCM, 'c' + lunes(fecha), n).run() : null;
// Los fallos y los blancos de Hoy pasan al duelo al día siguiente, y acertar otra del mismo apartado lo cierra (Pedro, 24/12). La primera vez entra todo lo
// anterior; solo: los que aún tenía en Fallos, que ya no existe (los que había aprendido o quitado se quedan fuera).
async function deHoy(db, y, fecha, { ap, vale }, X, solo) {
  if (X.h === fecha) return;
  const r = (await db.prepare("SELECT r.dia, r.id, IFNULL(r.wa, IFNULL(r.a, -1)) AS a, json_extract(p.j, '$.c') AS c FROM dia_resp r JOIN preguntas p ON p.id = r.id WHERE r.pid = ?1 AND r.dia >= ?2 AND r.dia < ?3 ORDER BY r.dia, r.hora").bind(y.pid, X.h || '', fecha).all()).results;
  const D = await lee(db, y.pid, 'madrid'), T = {}, de = id => ap.get(+id)?.[0] ?? +id, van = !X.h && Array.isArray(solo) && new Set(solo);
  for (const dia of new Set(r.map(x => x.dia))) {
    const L = r.filter(x => x.dia === dia && vale.has(x.id) && (x.a === x.c || !van || van.has(x.id))), { P, cerrados } = duTanda(D, L.map(x => x.id), L.map(x => x.a), L.map(x => x.c), dias(fecha), de);
    for (const k in P) { T[k] = P[k]; if (P[k]) D[k] = P[k]; else delete D[k]; }
    await apuntaCerrados(db, y.pid, 'madrid', dia, cerrados.length);
  }
  await escribe(db, y.pid, 'madrid', T); await escribe(db, y.pid, FILA, { h: fecha }); X.h = fecha;
}
// Al corregir una tanda: apunta los fallos y cierra los que se han resuelto con otra del mismo apartado. Devuelve cómo se llaman los cerrados.
export async function duAcaba(db, y, opo, fecha, ap, ids, a, c) {
  const D = await lee(db, y.pid, opo), { P, cerrados } = duTanda(D, ids, a, c, dias(fecha), id => ap.get(+id)?.[0] ?? +id);
  await escribe(db, y.pid, opo, P); await apuntaCerrados(db, y.pid, opo, fecha, cerrados.length);
  if (!cerrados.length) return {};
  const r = await db.prepare('SELECT id, j FROM textos WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(cerrados)).all(), de = new Map(r.results.map(x => [x.id, JSON.parse(x.j)]));
  return { cerrados: cerrados.map(id => nombre(de.get(+id)) || '') };
}

// Una pregunta suelta respondida fuera de una tanda de Test (el duelo, Hoy de la Comunidad): queda como vista, con el último día que la acertó.
export const apuntaVista = (db, pid, id, bien, hoy) => db.prepare("INSERT INTO test_vistas (pid, j) VALUES (?1, ?2) ON CONFLICT (pid) DO UPDATE SET j = json_patch(test_vistas.j, json_object(?3, json_array(?4, ?5, CASE WHEN ?4 THEN ?5 ELSE IFNULL(json_extract(test_vistas.j, '$.\"' || ?3 || '\"[2]'), 0) END)))")
  .bind(pid, JSON.stringify({ [id]: [bien ? 1 : 0, hoy, bien ? hoy : 0] }), String(id), bien ? 1 : 0, hoy).run();
const numeros = (L, n) => Array.isArray(L) && L.length <= n && L.every(x => Number.isInteger(x));
// n: cuántos al día. Quien no paga responde como mucho n, aunque le queden más leídos.
const quedan = (X, hoy, n) => (n === DUELO ? n : Math.max(0, n - (X.r?.[0] === hoy ? X.r[1] : 0)));
// La hermana: primero una que no haya visto; después, la que vio hace más tiempo. Si el apartado no tiene otra, la misma. sin: las que acaba de hacer; undefined si no queda ninguna.
const hermana = ({ ap, dado }, vistas, k, sin = []) => (ap.get(+k) || []).filter(id => dado.has(id) && id !== +k && !sin.includes(id)).sort((p, q) => (vistas[p]?.[1] || 0) - (vistas[q]?.[1] || 0))[0] ?? (sin.includes(+k) ? undefined : +k);
const lasVistas = async (db, pid) => JSON.parse((await db.prepare('SELECT j FROM test_vistas WHERE pid = ?1').bind(pid).first())?.j || '{}');
// Las preguntas y los textos. otra: Map fallada → la que se pregunta; leer: las que se comparan.
async function monta(db, D, otra, leer, limpia) {
  const ids = JSON.stringify([...new Set([...otra.keys(), ...otra.values(), ...leer].map(Number))]);
  const [q, t] = ids === '[]' ? [{ results: [] }, { results: [] }] : await Promise.all(['preguntas', 'textos'].map(x => db.prepare(`SELECT id, j FROM ${x} WHERE id IN (SELECT value FROM json_each(?1))`).bind(ids).all()));
  const O = new Map(), Q = new Map(q.results.map(x => { const v = JSON.parse(x.j); O.set(x.id, v.o4); return [x.id, limpia(v)]; })), T = new Map(t.results.map(x => [x.id, JSON.parse(x.j)]));
  // o4: la cuarta opción de una pregunta saboteada en Hoy, si es la que marcó. ult: si la acierta, se cierra.
  const base = k => ({ k: +k, n: nombre(T.get(+k)) || Q.get(+k).t, m: D[k][0], leida: D[k][3], ...(D[k][4] && { ult: 1 }), v: Q.get(+k), ...(!Q.get(+k).o[D[k][0]] && D[k][0] > 0 && { o4: O.get(+k) }) });
  return { preguntas: [...otra.keys()].filter(k => Q.has(+k) && Q.has(otra.get(k))).map(k => ({ ...base(k), q: Q.get(otra.get(k)) })), parejas: leer.filter(k => Q.has(+k)).map(k => ({ ...base(k), x: T.get(+k) || null })) };
}
// mas (quien paga): otras cinco, aunque ya haya hecho las del día (Pedro, 2/1/2027: «no quiero limitarles»). En la respuesta, cuántas saldrían en la siguiente tanda.
async function trae(env, y, opo, fecha, indice, limpia, n, X, mas) {
  const db = env.DB, hoy = dias(fecha), D = await lee(db, y.pid, opo), paga = n === DUELO, T = duelo(D, hoy, peso(opo, indice.tema), 1e9);
  const leer = T.leer.slice(0, mas && paga ? n : Math.max(0, n - leidas(D, hoy))), preg = T.preg.slice(0, quedan(X, hoy, n)), vistas = preg.length ? await lasVistas(db, y.pid) : {};
  return { dia: fecha, n, cerrados: (await lee(db, y.pid, opo === 'madrid' ? FILA : FILA_BCM))['c' + lunes(fecha, -1)] || 0, mas: paga ? Math.min(n, T.preg.length - preg.length + T.leer.length - leer.length) : 0, ...await monta(db, D, new Map(preg.map(k => [k, hermana(indice, vistas, k)])), leer, limpia) };
}
// Las dos de más al acabar un test. ids: las del test, que no se repiten; temas: los elegidos; mismo: valen los fallos de hoy (la demo); cuantas: las que le quedan hoy.
export async function duExtras(db, y, opo, fecha, indice, limpia, { ids, temas, vistas, mismo, cuantas = EXTRAS }) {
  if (!cuantas) return [];
  const D = await lee(db, y.pid, opo), L = duExtra(D, dias(fecha), peso(opo, indice.tema), k => (temas.includes(indice.tema.get(+k)) ? 1 : 0), mismo), otra = new Map(); if (!L.length) return [];
  vistas ||= await lasVistas(db, y.pid);
  for (const k of L) { const id = hermana(indice, vistas, k, ids); if (id !== undefined && ![...otra.values()].includes(id)) otra.set(k, id); if (otra.size === cuantas) break; }
  return (await monta(db, D, otra, [], limpia)).preguntas;
}
const quedanExtras = (X, hoy, n) => (n === DUELO ? EXTRAS : Math.max(0, EXTRAS - (X.x?.[0] === hoy ? X.x[1] : 0)));
export async function atenderDuelo(ruta, b, env, y, opo, fecha, indice, limpia, n, enDemo) {
  const db = env.DB, hoy = dias(fecha), madrid = opo === 'madrid', fila = madrid ? FILA : FILA_BCM, X = await lee(db, y.pid, fila);
  if (ruta === '/duelo') { if (madrid) await deHoy(db, y, fecha, indice, X, b.fallos); return trae(env, y, opo, fecha, indice, limpia, n, X, b.mas === true); }
  // Una tanda de la demo: se apuntan los fallos y se devuelven las dos de más. La primera vez no hay fallos de otros días: salen de los que acaba de tener, con otra pregunta (dos al día).
  if (ruta === '/duelo/demo' && enDemo) {
    if (!numeros(b.ids, 20) || !b.ids.every(id => enDemo.has(id)) || !Array.isArray(b.a) || b.a.length !== b.ids.length || !b.a.every(x => x === null || Number.isInteger(x) && x >= 0 && x < EXAMENES[opo].opciones)) throw new Fallo(400, 'Datos no válidos.');
    const r = await db.prepare("SELECT id, json_extract(j, '$.c') AS c FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(b.ids)).all(), c = new Map(r.results.map(x => [x.id, x.c]));
    await duAcaba(db, y, opo, fecha, indice.ap, b.ids, b.a.map((x, i) => (indice.vale.has(b.ids[i]) ? x : null)), b.ids.map(id => c.get(id)));
    return { ok: true, extra: await duExtras(db, y, opo, fecha, indice, limpia, { ids: b.ids, temas: b.ids.map(id => indice.tema.get(id)), mismo: true, cuantas: quedanExtras(X, hoy, n) }) };
  }
  if (ruta === '/duelo/leer') {
    if (!numeros(b.ids, DUELO)) throw new Fallo(400, 'Datos no válidos.');
    const D = await lee(db, y.pid, opo), P = {}, cabe = n === DUELO ? n : n - leidas(D, hoy);
    for (const id of b.ids.filter(id => D[id] && !D[id][3]).slice(0, Math.max(0, cabe))) P[id] = [...D[id].slice(0, 3), hoy];
    await escribe(db, y.pid, opo, P); return { ok: true };
  }
  if (ruta === '/duelo/responde') {
    const { k, id, o } = b, extra = b.extra === true; if (![k, id, o].every(Number.isInteger) || o < 0 || o >= EXAMENES[opo].opciones || id !== k && !indice.ap.get(k)?.includes(id)) throw new Fallo(400, 'Datos no válidos.');
    if (id !== k && !indice.dado.has(id)) return { ok: true };   // esa no se le ha podido dar (guardada para Hoy o del Open): apuntarla se la enseñaría mañana con su solución
    const [D, q] = await Promise.all([lee(db, y.pid, opo), db.prepare("SELECT json_extract(j, '$.c') AS c FROM preguntas WHERE id = ?1").bind(id).first()]); if (!q) throw new Fallo(404, 'Esa pregunta ya no está.');
    const P = duResponde(D, k, id, o, o === q.c, hoy, extra); if (!Object.keys(P).length) return { ok: true };   // repetida: ya estaba apuntada
    if (!(extra ? quedanExtras : quedan)(X, hoy, n)) throw new Fallo(400, 'Mañana tienes otra.');
    await escribe(db, y.pid, opo, P); await escribe(db, y.pid, fila, { [extra ? 'x' : 'r']: [hoy, (X[extra ? 'x' : 'r']?.[0] === hoy ? X[extra ? 'x' : 'r'][1] : 0) + 1] });
    if (o === q.c && P[k] === null) await apuntaCerrados(db, y.pid, opo, fecha, 1);
    await apuntaVista(db, y.pid, id, o === q.c, hoy);
    return { ok: true };
  }
  throw new Fallo(404, 'no encontrado');
}
