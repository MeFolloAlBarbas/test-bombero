// Pestaña Test (17/12/2026): simulacros y preguntas por temas, solo para quien tiene acceso. El servidor elige las preguntas, las corrige
// y recuerda qué ha visto cada uno. Las de Hoy que aún no han salido, y la reserva para Hoy, no se dan nunca.
import { Fallo, quien, esAdmin } from './comunidad.js';
import { TEMAS, PREGUNTAS, CUANTAS, temaDe, reservada, elegir, corregir, puntua } from '../../test-reglas.js';
export const TOPE = 300;   // preguntas al día por persona: estudiar cabe de sobra; llevarse el banco entero, no
const NO_VIAJAN = ['src', 'dt', 'tq', 'ta', 'o4', 'int', 'ex', 'dib', 'ded', 'apl'];
const dias = fecha => Math.round(Date.parse(fecha + 'T00:00:00Z') / 864e5);

// Qué ids hay de cada tema (sin las `fuera`: ya no entran en el temario). Sale de la tabla `indice`, no del banco entero, y se guarda media hora en memoria.
let indice = {};
export async function porTemaDe(env, fecha, ahora) {
  const clave = `${fecha}|${Math.floor(ahora / 18e5)}`;
  if (indice.clave === clave && indice.db === env.DB) return indice;
  const [grupos, plan] = await Promise.all([env.DB.prepare('SELECT t, m, ids, esp, fuera FROM indice').all(), env.DB.prepare('SELECT fecha, ids FROM plan').all()]);
  const salida = new Set(), pendiente = new Set();
  for (const p of plan.results) for (const id of JSON.parse(p.ids)) (p.fecha < fecha ? salida : pendiente).add(id);
  const porTema = new Map(TEMAS.map(t => [t, []])), tema = new Map();
  for (const g of grupos.results) {
    const t = temaDe(g.t, g.m), esp = new Set(JSON.parse(g.esp)), fuera = new Set(JSON.parse(g.fuera));
    for (const id of JSON.parse(g.ids)) { tema.set(id, t); if (!fuera.has(id) && !pendiente.has(id) && (salida.has(id) || !reservada({ id, ex: esp.has(id) }))) porTema.get(t)?.push(id); }
  }
  return indice = { clave, db: env.DB, porTema, tema };
}

export async function atenderTest(req, env, { fecha, ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/test'.length), db = env.DB;
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > 6000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const y = await quien(req, env, req.method === 'POST' ? b.yo : url.searchParams.get('yo'), ahora);
    if (ruta === '/acceso') {
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      if (req.method === 'POST') {
        if (typeof b.pid !== 'string' || !b.pid || b.pid.length > 80) throw new Fallo(400, 'Falta la persona.');
        await (b.dar ? db.prepare('INSERT INTO test_acceso (pid, t) VALUES (?1, ?2) ON CONFLICT DO NOTHING').bind(b.pid, ahora) : db.prepare('DELETE FROM test_acceso WHERE pid = ?1').bind(b.pid)).run();
      }
      return responder({ con: (await db.prepare('SELECT pid FROM test_acceso').all()).results.map(x => x.pid) });
    }
    const hay = t => db.prepare(`SELECT 1 AS si FROM ${t} WHERE pid = ?1`).bind(y.pid).first();
    // Igual que en mazos.js: a quien tiene acceso dado solo se le pregunta a Firebase si es el administrador al abrir.
    const pagado = () => db.prepare("SELECT 1 AS si FROM licencias WHERE pid = ?1 AND producto = 'test' AND hasta > ?2").bind(y.pid, ahora).first();
    let dueno = !!await hay('maz_duenos'); const dado = !dueno && (!!await hay('test_acceso') || !!await pagado());
    if (!dueno && (!dado || ruta === '') && await esAdmin(y)) { dueno = true; await db.prepare('INSERT INTO maz_duenos VALUES (?1) ON CONFLICT DO NOTHING').bind(y.pid).run(); }
    const puede = dueno || dado;
    if (req.method === 'GET' && ruta === '' && !puede) return responder({ acceso: false });
    if (!puede) throw new Fallo(403, 'No tienes acceso a Test.');
    const vistas = async () => JSON.parse((await db.prepare('SELECT j FROM test_vistas WHERE pid = ?1').bind(y.pid).first())?.j || '{}');

    if (req.method === 'GET' && ruta === '') {
      const [v, { tema }, antes] = await Promise.all([vistas(), porTemaDe(env, fecha, ahora), db.prepare("SELECT dia, n, ok, ko FROM test_tandas WHERE pid = ?1 AND tipo = 'sim' AND ok IS NOT NULL ORDER BY id DESC LIMIT 5").bind(y.pid).all()]);
      const temas = {}; for (const id in v) { const t = tema.get(+id); if (t) { const x = temas[t] ||= [0, 0]; x[0] += v[id][0]; x[1]++; } }
      return responder({ acceso: true, temas, antes: antes.results });
    }
    if (req.method !== 'POST') throw new Fallo(404, 'no encontrado');
    if (ruta === '/empezar') {
      const sim = b.tipo === 'sim', temas = sim ? [] : [...new Set(Array.isArray(b.temas) ? b.temas : [])];
      if (!sim && (b.tipo !== 'tema' || !temas.length || !temas.every(t => TEMAS.includes(t)))) throw new Fallo(400, 'Elige algún tema.');
      if (!sim && !CUANTAS(temas.length).includes(b.n)) throw new Fallo(400, 'Elige cuántas preguntas.');
      const n = sim ? PREGUNTAS : b.n, [{ porTema }, v, { results: ultimas }] = await Promise.all([porTemaDe(env, fecha, ahora), vistas(), db.prepare('SELECT dia, n, ids FROM test_tandas WHERE pid = ?1 AND (dia = ?2 OR id = (SELECT MAX(id) FROM test_tandas WHERE pid = ?1)) ORDER BY id').bind(y.pid, fecha).all()]);
      if (!dueno && ultimas.reduce((a, x) => a + (x.dia === fecha ? x.n : 0), n) > TOPE) throw new Fallo(429, 'Has llegado al máximo de preguntas de hoy. Mañana puedes seguir.');
      const ids = elegir({ tipo: b.tipo, temas, n, porTema, vistas: v, recientes: ultimas.flatMap(x => JSON.parse(x.ids)) }), r = await db.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)).all();
      const de = new Map(r.results.map(x => { const q = JSON.parse(x.j); q.t = temaDe(q.t, q.src?.m); for (const k of NO_VIAJAN) delete q[k]; return [q.id, q]; })), van = ids.filter(id => de.has(id));
      if (!van.length) throw new Fallo(404, 'Todavía no hay preguntas de esos temas.');
      const f = await db.prepare('INSERT INTO test_tandas (pid, dia, tipo, n, ids) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id').bind(y.pid, fecha, b.tipo, van.length, JSON.stringify(van)).first();
      return responder({ id: f.id, preguntas: van.map(id => de.get(id)) });
    }
    if (ruta === '/acabar') {
      const f = Number.isInteger(b.id) && await db.prepare('SELECT * FROM test_tandas WHERE id = ?1 AND pid = ?2').bind(b.id, y.pid).first();
      if (!f) throw new Fallo(404, 'Esa tanda ya no está.');
      if (f.ok != null) return responder({ dia: f.fin, puntuan: f.puntuan, respondidas: f.ok + f.ko });   // ya llegó antes: no cuenta dos veces
      const ids = JSON.parse(f.ids), a = b.a;
      if (!Array.isArray(a) || a.length !== ids.length || !a.every(x => x === null || [0, 1, 2].includes(x))) throw new Fallo(400, 'Datos no válidos.');
      const [r, v] = await Promise.all([db.prepare("SELECT id, json_extract(j, '$.c') AS c FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))").bind(f.ids).all(), vistas()]);
      const de = new Map(r.results.map(x => [x.id, x.c])), c = ids.map(id => de.get(id)), { ok, ko } = corregir(a, c), hoy = dias(fecha), nuevas = {}; let puntuan = 0;
      ids.forEach((id, i) => { if (a[i] === null) return; const bien = a[i] === c[i]; if (bien && puntua(v[id], hoy)) puntuan++; nuevas[id] = [bien ? 1 : 0, hoy, bien ? hoy : v[id]?.[2] || 0]; });
      const g = await db.prepare('UPDATE test_tandas SET ok = ?2, ko = ?3, puntuan = ?4, fin = ?5 WHERE id = ?1 AND ok IS NULL RETURNING id').bind(f.id, ok, ko, puntuan, fecha).first();
      if (g) await db.prepare('INSERT INTO test_vistas (pid, j) VALUES (?1, ?2) ON CONFLICT (pid) DO UPDATE SET j = json_patch(test_vistas.j, excluded.j)').bind(y.pid, JSON.stringify(nuevas)).run();
      return responder({ dia: fecha, puntuan, respondidas: ok + ko });
    }
    throw new Fallo(404, 'no encontrado');
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Test no responde ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
