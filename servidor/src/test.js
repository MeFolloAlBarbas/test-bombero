// Pestaña Test (17/12/2026): simulacros y preguntas por temas, solo para quien tiene acceso. El servidor elige las preguntas, las corrige
// y recuerda qué ha visto cada uno. Las de Hoy que aún no han salido, y la reserva para Hoy, no se dan nunca.
import { Fallo, quien, esAdmin } from './comunidad.js';
import { TEMAS, PREGUNTAS, CUANTAS, temaDe, reservada, CUANTAS_RAP, elegir, corregir, puntua } from '../../test-reglas.js';
export const TOPE_RAP = 600;   // rápidas al día por persona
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
  const porTema = new Map(TEMAS.map(t => [t, []])), tema = new Map(), libre = new Set();   // libre: se puede estudiar en Rápidas sin adelantar Hoy ni el desempate
  for (const g of grupos.results) {
    const t = temaDe(g.t, g.m), esp = new Set(JSON.parse(g.esp)), fuera = new Set(JSON.parse(g.fuera));
    for (const id of JSON.parse(g.ids)) {
      tema.set(id, t); if (fuera.has(id)) continue;
      const r = reservada({ id, ex: esp.has(id) }); if (!r) libre.add(id);
      if (!pendiente.has(id) && (salida.has(id) || !r)) porTema.get(t)?.push(id);
    }
  }
  return indice = { clave, db: env.DB, porTema, tema, libre };
}

// Demo (22/12/2026): 20 preguntas fijas, iguales para todos, para quien aún no tiene Test. Van con la solución (se corrigen en el
// navegador y no cuentan para nada). Se eligen la primera vez con el reparto del simulacro (una de cada 4,5 del orden por temas) y se guardan.
async function demo(env, fecha, ahora) {
  const lee = async () => JSON.parse((await env.DB.prepare('SELECT ids FROM test_demo WHERE id = 1').first())?.ids || 'null');
  let ids = await lee();
  if (!ids) {
    const sim = elegir({ tipo: 'sim', temas: [], n: PREGUNTAS, porTema: (await porTemaDe(env, fecha, ahora)).porTema });
    await env.DB.prepare('INSERT INTO test_demo (id, ids) VALUES (1, ?1) ON CONFLICT DO NOTHING').bind(JSON.stringify(Array.from({ length: Math.min(20, sim.length) }, (_, i) => sim[Math.floor(i * sim.length / 20)]))).run();
    ids = await lee();
  }
  const r = await env.DB.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)).all(), de = new Map();
  for (const x of r.results) { const q = JSON.parse(x.j); q.t = temaDe(q.t, q.src?.m); for (const k of NO_VIAJAN) delete q[k]; de.set(q.id, q); }
  return ids.filter(id => de.has(id)).map(id => de.get(id));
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
    if (req.method === 'GET' && ruta === '/demo') return responder({ preguntas: await demo(env, fecha, ahora) });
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
      const [v, { tema }, g, antes] = await Promise.all([vistas(), porTemaDe(env, fecha, ahora), db.prepare('SELECT j FROM rap_vistas WHERE pid = ?1').bind(y.pid).first(), db.prepare("SELECT dia, n, ok, ko FROM test_tandas WHERE pid = ?1 AND tipo = 'sim' AND ok IS NOT NULL ORDER BY id DESC LIMIT 5").bind(y.pid).all()]);
      const suma = (v, ok) => { const r = {}; for (const id in v) { const t = tema.get(+id); if (t) { const x = r[t] ||= [0, 0]; x[0] += ok(v[id]); x[1]++; } } return r; };
      return responder({ acceso: true, temas: suma(v, x => x[0]), rap: suma(JSON.parse(g?.j || '{}'), x => x), antes: antes.results });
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
    // Rápidas: primero las nuevas, después las falladas y al final las acertadas; con peor («Lo que peor llevas»), las falladas delante. Las guardadas para Hoy son del desempate hasta que se juega su semana.
    if (ruta === '/rapidas') {
      const temas = [...new Set(Array.isArray(b.temas) ? b.temas : [])];
      if (!temas.every(t => TEMAS.includes(t))) throw new Fallo(400, 'Elige algún tema.');
      if (!CUANTAS_RAP.includes(b.n)) throw new Fallo(400, 'Elige cuántas preguntas.');
      const lunes = new Date(Date.parse(fecha + 'T00:00:00Z') - (new Date(fecha + 'T00:00:00Z').getUTCDay() + 6) % 7 * 864e5).toISOString().slice(0, 10);
      const [{ tema, libre }, g, todas, jugadas] = await Promise.all([porTemaDe(env, fecha, ahora), db.prepare('SELECT j, dia, n FROM rap_vistas WHERE pid = ?1').bind(y.pid).first(), db.prepare('SELECT ids FROM indice_rap').all(),
        db.prepare("SELECT json_extract(p.value, '$.de') AS id FROM desempate, json_each(desempate.j) p WHERE semana < ?1").bind(lunes).all()]);
      const hoy = g?.dia === fecha ? g.n : 0;
      if (!dueno && hoy + b.n > TOPE_RAP) throw new Fallo(429, 'Has llegado al máximo de rápidas de hoy. Mañana puedes seguir.');
      const v = JSON.parse(g?.j || '{}'), pasadas = new Set(jugadas.results.map(x => x.id)), quiere = new Set(temas.length ? temas : TEMAS), porTema = new Map(), azar = Math.random;
      for (const id of todas.results.flatMap(x => JSON.parse(x.ids))) { const t = tema.get(id); if (quiere.has(t) && (libre.has(id) || pasadas.has(id))) { if (!porTema.has(t)) porTema.set(t, []); porTema.get(t).push([id in v ? (v[id] ? 2 : b.peor === true ? -1 : 1) : 0, azar(), id]); } }
      const colas = [...porTema.values()].map(L => L.sort((p, q) => p[0] - q[0] || p[1] - q[1])), ids = [];
      // Una de cada tema por vuelta; dentro de cada vuelta, los temas en orden distinto.
      while (ids.length < b.n && colas.some(L => L.length)) for (const L of colas.sort(() => azar() - .5)) if (L.length && ids.length < b.n) ids.push(L.shift()[2]);
      if (!ids.length) throw new Fallo(404, 'Todavía no hay rápidas de esos temas.');
      const r = await db.prepare('SELECT id, j FROM rapidas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)).all(), de = new Map(r.results.map(x => [x.id, x.j]));
      await db.prepare("INSERT INTO rap_vistas (pid, j, dia, n) VALUES (?1, '{}', ?2, ?3) ON CONFLICT (pid) DO UPDATE SET n = CASE WHEN dia = excluded.dia THEN n ELSE 0 END + excluded.n, dia = excluded.dia").bind(y.pid, fecha, ids.length).run();
      return responder({ preguntas: ids.map(id => { const { q, o, c } = JSON.parse(de.get(id)); return { id, t: tema.get(id), q, o, c }; }) });
    }
    if (ruta === '/rapidas/vistas') {
      const v = b.v && typeof b.v === 'object' && !Array.isArray(b.v) ? Object.entries(b.v) : [];
      if (!v.length || v.length > 500 || !v.every(([id, x]) => /^\d{1,6}$/.test(id) && (x === 0 || x === 1))) throw new Fallo(400, 'Datos no válidos.');
      await db.prepare("INSERT INTO rap_vistas (pid, j, dia, n) VALUES (?1, ?2, ?3, 0) ON CONFLICT (pid) DO UPDATE SET j = json_patch(rap_vistas.j, excluded.j)").bind(y.pid, JSON.stringify(Object.fromEntries(v)), fecha).run();
      return responder({ ok: true });
    }
    throw new Fallo(404, 'no encontrado');
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Test no responde ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
