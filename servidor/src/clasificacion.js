// El ranking del Ayuntamiento (2/1/2027). GET /ranking → {p: {pid: {nombre, f, c, weeks}}}, como el documento rk/todo de Firestore, pero con los puntos contados aquí
// (rk_semana, schema.sql): lo que mande cada móvil en `weeks` ya no cuenta. De rk/todo siguen saliendo el nombre, la carta, la marca de la foto, el desempate, las semanas
// de antes y quién está: a quien se expulsa se le quita de allí. Se lee con la sesión de quien pide, como mucho una vez por minuto.
import { Fallo, FIRESTORE, quien } from './persona.js';
export const DESDE = '2026-12-28';   // la primera semana contada aquí
const { Dia } = globalThis;
const valor = v => v.mapValue ? campos(v.mapValue.fields) : v.stringValue ?? v.booleanValue ?? Number(v.integerValue ?? v.doubleValue ?? 0), campos = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, valor(v)]));
let guardado = {};
async function gente(y, db, ahora) {
  if (guardado.db === db && Math.abs(ahora - guardado.t) < 6e4) return guardado.p;
  try {
    const { token, check } = y.sesion, r = await fetch(FIRESTORE + 'rk/todo', { headers: { authorization: `Bearer ${token}`, ...(check ? { 'x-firebase-appcheck': check } : {}) } });
    if (!r.ok) throw new Error('rk/todo ' + r.status);
    const p = campos((await r.json()).fields).p || {}; if (!Object.keys(p).length) throw new Error('rk/todo vacío');
    guardado = { db, t: ahora, p };
  } catch (e) { console.error(e); if (guardado.db !== db) throw new Fallo(503, 'El ranking no responde ahora.'); }   // vale lo último que llegó
  return guardado.p;
}

// p: lo de rk/todo · F: filas de rk_semana · ult: la última hora del sábado de una semana, si tiene preguntas
export function junta(p, F, ult) {
  const S = {}; for (const { sem, pid, resp, ok, ko, sab } of F) (S[pid] ||= {})[sem] = { neta: Math.round((ok - 0.33 * ko) * 100) / 100, resp, ok, ...(sab != null && sab >= ult(sem) && { fin: true }) };
  return Object.fromEntries(Object.entries(p).map(([pid, v]) => {
    const weeks = Object.fromEntries(Object.entries(v.weeks || {}).filter(([k]) => k < DESDE)), suyas = S[pid] || {};
    for (const k in suyas) { const des = v.weeks?.[k]?.des; weeks[k] = { ...suyas[k], ...(des && { des }) }; }
    return [pid, { ...v, weeks }];
  }));
}

export async function atenderRanking(req, env, { fecha, ahora, responder }) {
  try {
    const db = env.DB, y = await quien(req, env, new URL(req.url).searchParams.get('yo'), ahora), sem = Dia.lunes(fecha), sabado = m => Dia.keyOf(Dia.parse(m) + 5 * 864e5), ant = Dia.keyOf(Dia.parse(sem) - 7 * 864e5);
    // Esta semana y la pasada, enteras; de las demás, quien ganó, que es lo que hace falta para las rayas (en empate, todos: lo decide su desempate).
    const [p, F, V, P] = await Promise.all([gente(y, db, ahora), db.prepare('SELECT * FROM rk_semana WHERE sem IN (?1, ?2) AND sem >= ?3').bind(sem, ant, DESDE).all(), antiguas(db, ant),
      db.prepare('SELECT fecha, ids FROM plan WHERE fecha IN (?1, ?2)').bind(sabado(sem), sabado(ant)).all()]);
    const H = new Map(P.results.map(x => [x.fecha, Dia.horas(JSON.parse(x.ids)).at(-1)]));
    return responder({ p: junta(p, [...F.results, ...V], m => H.get(sabado(m)) ?? 99) });
  } catch (e) {
    if (e instanceof Fallo) return responder({ error: e.message }, e.estado);
    console.error(e); return responder({ error: 'Algo ha fallado.' }, 500);
  }
}
// Las semanas de antes de la pasada no cambian: se leen una vez por semana y servidor.
let viejas = {};
async function antiguas(db, ant) {
  if (ant <= DESDE) return [];
  if (viejas.db !== db || viejas.ant !== ant) {
    const { results: R } = await db.prepare('SELECT * FROM rk_semana WHERE sem >= ?1 AND sem < ?2').bind(DESDE, ant).all(), n = r => r.ok * 100 - r.ko * 33, max = {};
    for (const r of R) max[r.sem] = Math.max(max[r.sem] ?? -Infinity, n(r));
    viejas = { db, ant, F: R.filter(r => n(r) === max[r.sem]) };
  }
  return viejas.F;
}
