// Pestaña Test (17/12/2026): simulacros y preguntas por temas, solo para quien tiene acceso. El servidor elige las preguntas, las corrige
// y recuerda qué ha visto cada uno. Las de Hoy que aún no han salido, y la reserva para Hoy, no se dan nunca.
import { jugados } from './desempate-bcm.js';
import { Fallo, quien, quienDemo } from './persona.js';
import { acceso, darAcceso, impago, apuntaDemo, bcmAbierta } from './acceso.js';
import { TEMAS, EXAMENES, DUELO, DUELO_GRATIS, CUANTAS, temaDe, reservada, CUANTAS_RAP, CUANTAS_DEMO, EXTRAS, elegir, corregir, puntua } from '../../test-reglas.js';
import { TEMA, RAP, TEMA_BCM, TEMA_PSI, BIENVENIDA, BIENVENIDA_BCM, GANCHO } from './demo.js';
import { duExtras, apuntaCerrados, duAcaba, atenderDuelo } from './duelo.js';
import { lunes } from './comunidad.js';
import { sumaTest } from './nivel.js';
import { enOpen } from './open.js';
export const TOPE_RAP = 600;   // rápidas al día por persona
export const TOPE = 300;   // preguntas al día por persona: estudiar cabe de sobra; llevarse el banco entero, no
export const NUEVAS_SEMANA = 1000;   // preguntas nunca dadas a esa persona en 7 días (Pedro, 30/12): al llegar no se bloquea, salen las que ya ha tenido
export const TOPE_TEXTOS = 300;   // textos del temario al día por persona, cuando los tiene todos
export const TEXTO_LIMITE = '2027-01-02';   // desde este día, y solo si ya se puede pagar, quien no paga abre uno al día (Pedro, 23/12); la misma fecha, en index.html
const seVende = env => /^[sr]k_live_/.test(env.STRIPE_SECRET || '');   // la clave de Stripe es la real: así el límite empieza solo al abrir los cobros
const DEMO = new Set(Object.values(TEMA).flat()), DEMO_BCM = new Set(Object.values(TEMA_BCM).flat());
const ABIERTAS = new Set([...DEMO, ...BIENVENIDA, GANCHO]), ABIERTAS_BCM = new Set([...DEMO_BCM, ...BIENVENIDA_BCM]);   // su texto del temario se abre siempre, también sin cuenta
const NO_VIAJAN = ['src', 'dt', 'tq', 'ta', 'o4', 'int', 'ex', 'dib', 'ded', 'apl', 'de'];
const limpia = q => { q.t = temaDe(q.t, q.src?.m); for (const k of NO_VIAJAN) delete q[k]; return q; };
const dias = fecha => Math.round(Date.parse(fecha + 'T00:00:00Z') / 864e5);

// Qué ids hay de cada tema (sin las `fuera`: ya no entran en el temario). Sale de la tabla `indice`, no del banco entero, y se guarda media hora en memoria.
let indice = {};
export async function porTemaDe(env, fecha, ahora) {
  const clave = `${fecha}|${Math.floor(ahora / 18e5)}`;
  if (indice.clave === clave && indice.db === env.DB) return indice;
  const [grupos, plan, apartados, niveles] = await Promise.all([env.DB.prepare('SELECT t, m, ids, esp, fuera FROM indice').all(), env.DB.prepare('SELECT fecha, ids FROM plan UNION ALL SELECT fecha, ids FROM bcm_plan').all(), env.DB.prepare('SELECT j FROM apartados').all(), env.DB.prepare('SELECT k, j FROM niveles').all()]);
  const salida = new Set(), pendiente = new Set();
  for (const p of plan.results) for (const id of JSON.parse(p.ids)) (p.fecha < fecha ? salida : pendiente).add(id);
  const porTema = new Map(TEMAS.concat(EXAMENES.bcm.TEMAS, EXAMENES.psi.TEMAS).map(t => [t, []])), bcm = new Set(EXAMENES.bcm.TEMAS.concat(EXAMENES.psi.TEMAS)), tema = new Map(), libre = new Set(), vale = new Set(), ap = new Map();   // ap: pregunta → las de su mismo apartado del temario (el duelo) · vale: entra en el temario y no está guardada para un día de Hoy (la demo) · libre: se puede estudiar en Rápidas sin adelantar Hoy ni el desempate
  for (const g of grupos.results) {
    const t = temaDe(g.t, g.m), esp = new Set(JSON.parse(g.esp)), fuera = new Set(JSON.parse(g.fuera));
    for (const id of JSON.parse(g.ids)) {
      tema.set(id, t); if (fuera.has(id)) continue;
      const r = !bcm.has(t) && reservada({ id, ex: esp.has(id) });   // la Comunidad no guarda ninguna para Hoy: solo se apartan las del día (hoy-bcm.js)
       if (!r) libre.add(id);
      if (!pendiente.has(id)) vale.add(id);
      if (!pendiente.has(id) && (salida.has(id) || !r)) porTema.get(t)?.push(id);
    }
  }
  for (const x of apartados.results) for (const L of JSON.parse(x.j)) for (const id of L) ap.set(id, L);
  const nivel = new Map(niveles.results.flatMap(x => JSON.parse(x.j).map(id => [id, x.k])));   // clave, detalle u otra (el mismo dato, preguntado de otra manera); las demás, normales
  return indice = { clave, db: env.DB, nivel, porTema, tema, libre, vale, ap, dado: new Set([...porTema.values()].flat()) };   // dado: las que Test puede dar
}

// Lo mismo sin las preguntas del Open de hoy, hasta que sale su ranking: con su número se podía pedir la solución aquí en mitad del examen.
async function indiceDe(env, fecha, ahora) {
  const x = await porTemaDe(env, fecha, ahora), op = await enOpen(env, fecha, ahora); if (!op.size) return x;
  const sin = S => new Set([...S].filter(id => !op.has(id)));
  return { ...x, porTema: new Map([...x.porTema].map(([t, L]) => [t, L.filter(id => !op.has(id))])), libre: sin(x.libre), vale: sin(x.vale), dado: sin(x.dado) };
}

// Demo, para quien aún no tiene Test: preguntas fijas (demo.js) de los temas que elija. Van con la solución: se corrigen en el navegador y no se apunta
// nada, ni cuenta para los puntos. Si una pasa a estar fuera de temario o en el calendario de Hoy, deja de salir.
// Siempre las mismas y en el mismo orden para los mismos temas, a cualquiera y las veces que la repita (Pedro, 23/12): una de cada tema por turno, en el
// orden de demo.js. Con más temas que preguntas, temas salteados, para que haya de todos los bloques.
function fijas(L, n) {
  if (L.length > n) L = Array.from({ length: n }, (_, i) => L[Math.floor(i * L.length / n)]);
  const r = []; for (let k = 0; r.length < n && L.some(x => k < x.length); k++) for (const x of L) if (k < x.length && r.length < n) r.push(x[k]);
  return r;
}
// Los temas con manual nuevo son lo que más llama la atención (Pedro, 26/12/2026): con muchos temas elegidos, la demo empieza por ellos, dos de cada uno
// alternadas con las demás.
const DE_2026 = ['Buceo en humos', 'Himenópteros', 'Ascensores', 'Consolidación de estructuras', 'Protección respiratoria'];
function conNuevos(temas, F, n) {
  const A = temas.filter(t => DE_2026.includes(t)), B = temas.filter(t => !DE_2026.includes(t));
  if (temas.length <= n / 2 || !A.length || !B.length) return fijas(temas.map(F), n);
  const a = fijas(A.map(F), A.length * 2), b = fijas(B.map(F), n - a.length);
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(x => x !== undefined);
}
// El porqué de cada rápida es el de su pregunta del banco, que tiene el mismo id (Pedro, 1/1/2027). Solo viaja con la rápida, que ya lleva la respuesta.
async function conPorque(db, L) {
  const r = await db.prepare("SELECT id, json_extract(j, '$.rec') AS rec, json_extract(j, '$.porque') AS porque FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(L.map(q => q.id))).all();
  const de = new Map(r.results.map(({ id, ...x }) => [id, x]));
  return L.map(q => ({ ...q, ...de.get(q.id) }));
}
async function demo(env, b, fecha, ahora) {
  const temas = [...new Set(Array.isArray(b.temas) ? b.temas : [])], suya = b.opo === 'bcm' ? TEMA_BCM : b.opo === 'psi' ? TEMA_PSI : null, rap = b.tipo === 'rap' && !suya, F = suya || (rap ? RAP : TEMA), suyos = suya ? EXAMENES[b.opo].TEMAS : TEMAS;
  if (!rap && b.tipo !== 'tema' || !temas.length || !temas.every(t => suyos.includes(t))) throw new Fallo(400, 'Elige algún tema.');
  const { tema, vale } = await indiceDe(env, fecha, ahora);
  const ids = conNuevos(suyos.filter(t => temas.includes(t)), t => F[t].filter(id => vale.has(id)), suya === TEMA_PSI && temas.length > 1 ? 10 : CUANTAS_DEMO(temas.length, rap));   // psicotécnico con todos sus tipos: 10, dos de cada uno (Pedro, 30/12)
  if (suya === TEMA_PSI) ids.sort((a, b) => suyos.findIndex(t => F[t].includes(a)) - suyos.findIndex(t => F[t].includes(b)));   // los del mismo tipo, seguidos: los de Cuadros y los de Texto comparten enunciado
  const r = await env.DB.prepare(`SELECT id, j FROM ${rap ? 'rapidas' : 'preguntas'} WHERE id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(ids)).all(), de = new Map(r.results.map(x => [x.id, JSON.parse(x.j)]));
  const L = ids.filter(id => de.has(id)).map(id => { const q = de.get(id), t = tema.get(id); if (rap) return { id, t, q: q.q, o: q.o, c: q.c }; for (const k of NO_VIAJAN) delete q[k]; if (q.te) q.te[2] = 1; return { ...q, t }; });   // te[2]: su texto se abre siempre
  if (!L.length) throw new Fallo(404, 'Todavía no hay preguntas de esos temas.');
  return rap ? conPorque(env.DB, L) : L;
}

// «Ver en el temario»: quien paga (Test o Tarjetas), en todas. Las de la demo y las 12 de bienvenida, siempre y a cualquiera. Quien no paga, en todas hasta TEXTO_LIMITE y luego
// una al día (Pedro, 23/12). La misma se puede volver a abrir. Gastada, solo viaja la frase subrayada: el resto del párrafo no sale del servidor.
async function texto(env, y, id, fecha, ahora) {
  const db = env.DB; if (!Number.isInteger(id)) throw new Fallo(400, 'Falta la pregunta.');
  const com = id >= 900000 && id < 1e6, T = com ? 'bcm_' : '';   // de un millón en adelante, el de una tarjeta de Monkey; si es de la Comunidad, el texto acaba en «bcm»
  const suyo = de => acceso(db, y, [de + 'test', de + 'mazos'], ahora), libre = ABIERTAS.has(id);
  // A la vez, que cada consulta es un viaje. Nada sale hasta que están todas.
  const [sale, hecha, open, r, antes] = await Promise.all([
    db.prepare(`SELECT 1 AS si FROM ${T}plan p, json_each(p.ids) e WHERE p.fecha >= ?1 AND e.value = ?2`).bind(fecha, id).first(),
    db.prepare(`SELECT 1 AS si FROM ${T}dia_resp WHERE pid = ?1 AND dia = ?3 AND id = ?2`).bind(y.pid, id, fecha).first(),
    enOpen(env, fecha, ahora), db.prepare('SELECT j FROM textos WHERE id = ?1').bind(id).first(), libre ? null : suyo(com ? 'bcm-' : '')]);
  // El texto lleva la respuesta: el de una pregunta de Hoy, solo tras responderla; el de una que aún no ha salido, nunca.
  if (sale && !hecha) throw new Fallo(403, 'Primero hay que responder la pregunta.');
  if (open.has(id)) throw new Fallo(403, 'Es una pregunta del Open de hoy: se puede ver a las 21:00.');
  if (!r) throw new Fallo(404, 'Esta pregunta aún no tiene texto.');
  const x = JSON.parse(r.j); if (libre) return { texto: x };
  const bcm = com || x[5] === 'bcm', { dueno, puede } = bcm && !com ? await suyo('bcm-') : antes;
  if (bcm && !dueno && !bcmAbierta(env)) throw new Fallo(404, 'Esta pregunta aún no tiene texto.');
  if (dueno || ABIERTAS_BCM.has(id)) return { texto: x.slice(0, 5) };   // al dueño no se le cuentan
  const todas = fecha < TEXTO_LIMITE || !seVende(env) || puede;
  // Una sola orden: dos toques a la vez no abren dos.
  const ok = await db.prepare(`INSERT INTO textos_vistos (pid, dia, id, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (pid) DO UPDATE SET n = CASE WHEN dia = excluded.dia THEN n ELSE 0 END + (dia <> excluded.dia OR id <> excluded.id), dia = excluded.dia, id = excluded.id
    WHERE dia <> excluded.dia OR id = excluded.id OR n < ?4 RETURNING n`).bind(y.pid, fecha, id, todas ? TOPE_TEXTOS : 1).first();
  if (!ok && todas) throw new Fallo(429, 'Has llegado al máximo de hoy. Mañana puedes seguir.');
  if (ok) return { texto: x.slice(0, 5) };
  return { gastado: [x[0], x[1], x[2], (x[3].match(/\{[^}]*\}/g) || []).join(' […] ').replace(/~/g, '')] };
}

// La clasificación de la Comunidad de Madrid: la usan el ranking y su desempate.
export async function rankingBcm(db, fecha, ahora) {
  const sem = lunes(fecha), nombre = '(SELECT nombre FROM com_gente g WHERE g.pid = x.pid ORDER BY t DESC LIMIT 1) AS n', L = {};
  const [test, dia] = await Promise.all([`SELECT pid, fin >= ?2 AS esta, SUM(puntuan) AS p, SUM(ok) AS ok, SUM(ko) AS ko, ${nombre} FROM test_tandas x WHERE tipo GLOB 'bcm-*' AND fin >= ?1 GROUP BY pid, esta`,
    `SELECT pid, dia >= ?2 AS esta, SUM(ok) AS p, SUM(ok) AS ok, SUM(1 - ok) AS ko, ${nombre} FROM bcm_dia_resp x WHERE dia >= ?1 AND ok IS NOT NULL GROUP BY pid, esta`].map(s => db.prepare(s).bind(lunes(fecha, -1), sem).all()));
  for (const x of [...test.results, ...dia.results]) if (x.ok + x.ko) { const w = (L[x.pid] ||= { id: x.pid, n: x.n || 'Participante', w: {} }).w, s = w[x.esta ? sem : lunes(fecha, -1)] ||= { neta: 0, resp: 0, ok: 0 }; s.neta += x.p - x.ko / 3; s.resp += x.ok + x.ko; s.ok += x.ok; }
  for (const f of Object.values(L)) for (const s of Object.values(f.w)) s.neta = Math.round(s.neta * 100) / 100;
  const pt = await db.prepare('SELECT pid, x FROM bcm_exp WHERE pid IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(Object.keys(L))).all(); for (const p of pt.results) L[p.pid].x = p.x;
  // El desempate de cada semana y la carta puesta.
  const [des, cartas] = await Promise.all([jugados(db, [sem, lunes(fecha, -1)], ahora), db.prepare('SELECT pid, p FROM bcm_carta WHERE p > 0 AND pid IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(Object.keys(L))).all()]);
  for (const d of des) if (L[d.pid]?.w[d.sem]) L[d.pid].w[d.sem].des = d.des;
  for (const c of cartas.results) L[c.pid].c = c.p;
  return { sem, filas: Object.values(L) };
}

export async function atenderTest(req, env, { fecha, ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/test'.length), db = env.DB;
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > 6000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const bcmSi = bcmAbierta(env), esDemo = req.method === 'POST' && ((ruta === '/demo' || ruta.startsWith('/duelo')) && (!b.opo || bcmSi) || ruta === '/texto' && (ABIERTAS.has(b.id) || bcmSi && ABIERTAS_BCM.has(b.id)));   // sin cuenta también valen: el duelo solo lleva los fallos de la demo
    const y = await (esDemo ? quienDemo : quien)(req, env, req.method === 'POST' ? b.yo : url.searchParams.get('yo'), ahora);
    if (ruta === '/acceso') return responder(await darAcceso(db, y, 'test', ahora, req.method === 'POST' && b));
    // La Comunidad de Madrid (opo: 'bcm') y su psicotécnico ('psi') se pagan aparte. Hasta que se abra (acceso.js), solo entra el dueño.
    const pide = req.method === 'POST' ? b.opo : url.searchParams.get('opo'), opo = pide === 'bcm' || pide === 'psi' ? pide : 'madrid', de = opo === 'madrid' ? '' : 'bcm-', examen = EXAMENES[opo], cual = t => (opo === 'madrid' ? t : opo + '-' + t);
    const suyo = ruta === '/texto' || ruta === '/demo' && !de ? {} : await acceso(db, y, de + 'test', ahora, ruta === ''), { dueno, puede } = suyo, cerrada = !!de && !dueno && !bcmAbierta(env);
    if (cerrada && ruta !== '/texto' && !(req.method === 'GET' && ruta === '')) throw new Fallo(403, 'No tienes acceso a Test.');
    if (req.method === 'POST' && ruta === '/demo') {
      const preguntas = await demo(env, b, fecha, ahora);
      await apuntaDemo(db, y.pid, opo === 'psi' ? 'bcm-psi' : de + 'test', fecha);
      return responder({ preguntas });
    }
    if (req.method === 'POST' && ruta === '/texto') return responder(await texto(env, y, b.id, fecha, ahora));
    // El duelo es para todos: sale también en Hoy. Quien no paga (ni Test ni Tarjetas), uno al día. alumno: el dueño, viéndolo como quien no paga.
    if (req.method === 'POST' && ruta.startsWith('/duelo') && opo !== 'psi') return responder(await atenderDuelo(ruta, b, env, y, opo, fecha, await indiceDe(env, fecha, ahora), limpia, !b.alumno && (puede || (await acceso(db, y, de + 'mazos', ahora)).puede) ? DUELO : DUELO_GRATIS, de ? DEMO_BCM : DEMO));
    // Ranking de la Comunidad de Madrid: su Hoy (24/12) y su Test, juntos. Cada fallo resta un tercio, como en el examen, y repetir una acertada hace
    // menos de 21 días no suma (puntuan). Va con la forma de ranking.js: esta semana y la pasada, para la corona.
    if (req.method === 'GET' && ruta === '/ranking' && opo === 'bcm') {
      return responder(await rankingBcm(db, fecha, ahora));
    }
    const sinPagar = req.method === 'GET' && ruta === '' ? { impago: await impago(db, y.pid) } : {};   // la web lo mira aquí una vez al día, tenga o no Test
    if (req.method === 'GET' && ruta === '' && (!puede || cerrada)) return responder({ acceso: false, ...sinPagar });
    if (!puede) throw new Fallo(403, 'No tienes acceso a Test.');
    const vistas = async () => JSON.parse((await db.prepare('SELECT j FROM test_vistas WHERE pid = ?1').bind(y.pid).first())?.j || '{}');

    if (req.method === 'GET' && ruta === '') {
      const [v, { tema, porTema }, g, antes] = await Promise.all([vistas(), porTemaDe(env, fecha, ahora), db.prepare('SELECT j FROM rap_vistas WHERE pid = ?1').bind(y.pid).first(), db.prepare("SELECT dia, n, ok, ko FROM test_tandas WHERE pid = ?1 AND tipo = ?2 AND ok IS NOT NULL ORDER BY id DESC LIMIT 5").bind(y.pid, cual('sim')).all()]);
      const suma = (v, ok) => { const r = {}; for (const id in v) { const t = tema.get(+id); if (t) { const x = r[t] ||= [0, 0]; x[0] += ok(v[id]); x[1]++; } } return r; };
      // banco: por tema, [cuántas ha respondido, hace cuántos días fue la última (null si ninguna)].
      const hoy = dias(fecha), banco = Object.fromEntries(examen.TEMAS.map(t => { const L = (porTema.get(t) || []).filter(id => id in v); return [t, [L.length, L.length ? hoy - Math.max(...L.map(id => v[id][1])) : null]]; }));
      const mes = Object.fromEntries(Object.entries(v).filter(x => x[1][1] >= hoy - 30));
      return responder({ acceso: true, banco, mes: suma(mes, x => x[0]), temas: suma(v, x => x[0]), rap: suma(JSON.parse(g?.j || '{}'), x => x), antes: antes.results, ...sinPagar });
    }
    if (req.method !== 'POST') throw new Fallo(404, 'no encontrado');
    if (ruta === '/empezar') {
      const sim = b.tipo === 'sim', temas = sim ? [] : [...new Set(Array.isArray(b.temas) ? b.temas : [])];
      if (!sim && (b.tipo !== 'tema' || !temas.length || !temas.every(t => examen.TEMAS.includes(t)))) throw new Fallo(400, 'Elige algún tema.');
      if (!sim && !CUANTAS(temas.length).includes(b.n)) throw new Fallo(400, 'Elige cuántas preguntas.');
      const semana = new Date(Date.parse(fecha) - 6 * 864e5).toISOString().slice(0, 10);
      const n = sim ? examen.PREGUNTAS : b.n, [indice, v, { results: ultimas }] = await Promise.all([indiceDe(env, fecha, ahora), vistas(), db.prepare('SELECT dia, n, ids FROM test_tandas WHERE pid = ?1 AND (dia >= ?2 OR id = (SELECT MAX(id) FROM test_tandas WHERE pid = ?1)) ORDER BY id').bind(y.pid, semana).all()]);
      if (!dueno && ultimas.reduce((a, x) => a + (x.dia === fecha ? x.n : 0), n) > TOPE) throw new Fallo(429, 'Has llegado al máximo de preguntas de hoy. Mañana puedes seguir.');
      // Las dadas en 7 días se cuentan ya en lo leído; las de antes solo se leen si puede faltar sitio.
      const dadas = new Set(ultimas.filter(x => x.dia >= semana).flatMap(x => JSON.parse(x.ids))); let { porTema } = indice, repasa = false;
      if (!dueno && dadas.size + n > NUEVAS_SEMANA) {
        const { results } = await db.prepare('SELECT ids FROM test_tandas WHERE pid = ?1 AND dia < ?2').bind(y.pid, semana).all(), antes = new Set(results.flatMap(x => JSON.parse(x.ids)));
        if ([...dadas].filter(id => !antes.has(id)).length + n > NUEVAS_SEMANA) { repasa = true; porTema = new Map([...porTema].map(([t, L]) => [t, L.filter(id => dadas.has(id) || antes.has(id) || id in v)])); }
      }
      const ids = elegir({ tipo: b.tipo, temas, n, porTema, vistas: v, recientes: ultimas.filter((x, i) => x.dia === fecha || i === ultimas.length - 1).flatMap(x => JSON.parse(x.ids)), examen, nivel: indice.nivel }), [r, conteo] = await Promise.all(['SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))', 'SELECT * FROM test_conteo WHERE id IN (SELECT value FROM json_each(?1)) AND o0 + o1 + o2 + o3 >= 20'].map(s => db.prepare(s).bind(JSON.stringify(ids)).all()));
      const de = new Map(r.results.map(x => { const q = limpia(JSON.parse(x.j)); return [q.id, q]; })), van = ids.filter(id => de.has(id));
      if (!van.length) throw repasa ? new Fallo(429, `Esta semana ya has visto ${NUEVAS_SEMANA.toLocaleString('es-ES', { useGrouping: 'always' })} preguntas nuevas y de estos temas no tienes ninguna para repasar. Elige otros o espera unos días.`) : new Fallo(404, 'Todavía no hay preguntas de esos temas.');
      // El tope se vuelve a mirar en la misma orden que apunta la tanda: con muchas peticiones a la vez, todas habían leído la misma suma y pasaban.
      const f = await db.prepare('INSERT INTO test_tandas (pid, dia, tipo, n, ids) SELECT ?1, ?2, ?3, ?4, ?5 WHERE ?6 OR (SELECT IFNULL(SUM(n), 0) FROM test_tandas WHERE pid = ?1 AND dia = ?2) + ?4 <= ?7 RETURNING id').bind(y.pid, fecha, cual(b.tipo), van.length, JSON.stringify(van), dueno ? 1 : 0, TOPE).first();
      if (!f) throw new Fallo(429, 'Has llegado al máximo de preguntas de hoy. Mañana puedes seguir.');
      // av: por tema, cuántas claves ha acertado alguna vez y cuántas hay · cl: clave que aún no ha acertado · votos: cuántos marcaron cada opción, desde 20 respuestas.
      for (const x of conteo.results) if (de.has(x.id)) { const q = de.get(x.id); q.votos = [x.o0, x.o1, x.o2, x.o3].slice(0, q.o.length); }
      const av = {}, sabe = id => !!v[id]?.[2]; for (const id of van) { const q = de.get(id); if (indice.nivel.get(id) === 'clave' && !sabe(id)) q.cl = 1; if (!(q.t in av)) { const C = (indice.porTema.get(q.t) || []).filter(x => indice.nivel.get(x) === 'clave'); av[q.t] = [C.filter(sabe).length, C.length]; } }
      const extra = sim || opo === 'psi' ? [] : await duExtras(db, y, opo, fecha, indice, limpia, { ids: van, temas, vistas: v });   // dos fallos de otros días, para el final
      return responder({ id: f.id, av, ...(extra.length && { extra }), preguntas: van.map(id => de.get(id)), ...(repasa && { repasa }) });
    }
    if (ruta === '/acabar') {
      const f = Number.isInteger(b.id) && await db.prepare('SELECT * FROM test_tandas WHERE id = ?1 AND pid = ?2').bind(b.id, y.pid).first();
      if (!f) throw new Fallo(404, 'Esa tanda ya no está.');
      if (f.ok != null) return responder({ dia: f.fin, puntuan: f.puntuan, respondidas: f.ok + f.ko });   // ya llegó antes: no cuenta dos veces
      const ids = JSON.parse(f.ids), a = b.a;
      if (!Array.isArray(a) || a.length !== ids.length || !a.every(x => x === null || Number.isInteger(x) && x >= 0 && x < (EXAMENES[f.tipo.slice(0, 3)] || EXAMENES.madrid).opciones)) throw new Fallo(400, 'Datos no válidos.');
      const bl = new Set(Array.isArray(b.bl) ? b.bl : []);   // las que ha visto y ha dejado en blanco: también son fallos por aclarar (Pedro, 2/1/2027). Las que no llegó a ver, no
      const [r, v] = await Promise.all([db.prepare("SELECT id, json_extract(j, '$.c') AS c FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))").bind(f.ids).all(), vistas()]);
      const de = new Map(r.results.map(x => [x.id, x.c])), c = ids.map(id => de.get(id)), { ok, ko } = corregir(a, c), hoy = dias(fecha), nuevas = {}; let puntuan = 0;
      ids.forEach((id, i) => { if (a[i] === null) return; const bien = a[i] === c[i]; if (bien && puntua(v[id], hoy)) puntuan++; nuevas[id] = [bien ? 1 : 0, hoy, bien ? hoy : v[id]?.[2] || 0]; }); let du = {};
      const g = await db.prepare('UPDATE test_tandas SET ok = ?2, ko = ?3, puntuan = ?4, fin = ?5 WHERE id = ?1 AND ok IS NULL RETURNING id').bind(f.id, ok, ko, puntuan, fecha).first();
      // Para los porcentajes cuenta solo la primera vez que cada uno responde cada pregunta. Sin saber quién.
      const primeras = ids.flatMap((id, i) => a[i] === null || v[id] ? [] : [[id, a[i]]]);
      if (g && primeras.length) await db.prepare("INSERT INTO test_conteo (id, o0, o1, o2, o3) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') = 0, json_extract(value, '$[1]') = 1, json_extract(value, '$[1]') = 2, json_extract(value, '$[1]') = 3 FROM json_each(?1) WHERE 1 ON CONFLICT (id) DO UPDATE SET o0 = o0 + excluded.o0, o1 = o1 + excluded.o1, o2 = o2 + excluded.o2, o3 = o3 + excluded.o3").bind(JSON.stringify(primeras)).run();
      if (g) [, du] = await Promise.all([db.prepare('INSERT INTO test_vistas (pid, j) VALUES (?1, ?2) ON CONFLICT (pid) DO UPDATE SET j = json_patch(test_vistas.j, excluded.j)').bind(y.pid, JSON.stringify(nuevas)).run(), f.tipo.startsWith('psi-') ? {} : duAcaba(db, y, f.tipo.startsWith('bcm-') ? 'bcm' : 'madrid', fecha, (await porTemaDe(env, fecha, ahora)).ap, ids, a.map((x, i) => x ?? (bl.has(i) ? -1 : null)), c)]);   // el psicotécnico no tiene temario que leer
      return responder({ dia: fecha, puntuan, respondidas: ok + ko, ...du, ...(g && f.tipo.startsWith('bcm-') && { x: await sumaTest(db, y.pid, fecha, f.id, puntuan, ok + ko) }) });
    }
    // Rápidas: primero las nuevas, después las falladas y al final las acertadas; con peor («Lo que peor llevas»), las falladas delante. Las guardadas para Hoy son del desempate hasta que se juega su semana.
    if (de) throw new Fallo(404, 'no encontrado');   // las Rápidas son del Ayuntamiento
    if (ruta === '/rapidas') {
      const temas = [...new Set(Array.isArray(b.temas) ? b.temas : [])];
      if (!temas.every(t => TEMAS.includes(t))) throw new Fallo(400, 'Elige algún tema.');
      if (!CUANTAS_RAP.includes(b.n)) throw new Fallo(400, 'Elige cuántas preguntas.');
      const [{ tema, libre }, g, todas, jugadas] = await Promise.all([indiceDe(env, fecha, ahora), db.prepare('SELECT j, dia, n FROM rap_vistas WHERE pid = ?1').bind(y.pid).first(), db.prepare('SELECT ids FROM indice_rap').all(),
        db.prepare("SELECT json_extract(p.value, '$.de') AS id FROM desempate, json_each(desempate.j) p WHERE semana < ?1").bind(lunes(fecha)).all()]);
      const hoy = g?.dia === fecha ? g.n : 0;
      if (!dueno && hoy + b.n > TOPE_RAP) throw new Fallo(429, 'Has llegado al máximo de rápidas de hoy. Mañana puedes seguir.');
      const v = JSON.parse(g?.j || '{}'), pasadas = new Set(jugadas.results.map(x => x.id)), quiere = new Set(temas.length ? temas : TEMAS), porTema = new Map(), azar = Math.random, mal = [];
      for (const id of todas.results.flatMap(x => JSON.parse(x.ids))) { const t = tema.get(id); if (!libre.has(id) && !pasadas.has(id)) continue; if (v[id] === 0) mal.push([quiere.has(t) ? 0 : 1, azar(), id]); if (quiere.has(t)) { if (!porTema.has(t)) porTema.set(t, []); porTema.get(t).push([id in v ? (v[id] ? 2 : b.peor === true ? -1 : 1) : 0, azar(), id]); } }
      const colas = [...porTema.values()].map(L => L.sort((p, q) => p[0] - q[0] || p[1] - q[1])), ids = [];
      // Una de cada tema por vuelta; dentro de cada vuelta, los temas en orden distinto.
      while (ids.length < b.n && colas.some(L => L.length)) for (const L of colas.sort(() => azar() - .5)) if (L.length && ids.length < b.n) ids.push(L.shift()[2]);
      if (!ids.length) throw new Fallo(404, 'Todavía no hay rápidas de esos temas.');
      const extra = mal.filter(x => !ids.includes(x[2])).sort((p, q) => p[0] - q[0] || p[1] - q[1]).slice(0, EXTRAS).map(x => x[2]);   // dos falladas antes, para el final; no cuentan en el resultado
      const r = await db.prepare('SELECT id, j FROM rapidas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids.concat(extra))).all(), de = new Map(r.results.map(x => [x.id, x.j]));
      if (!await db.prepare(`INSERT INTO rap_vistas (pid, j, dia, n) VALUES (?1, '{}', ?2, ?3) ON CONFLICT (pid) DO UPDATE SET n = CASE WHEN dia = excluded.dia THEN n ELSE 0 END + excluded.n, dia = excluded.dia
        WHERE ?4 OR CASE WHEN dia = excluded.dia THEN n ELSE 0 END + excluded.n <= ?5 RETURNING n`).bind(y.pid, fecha, ids.length, dueno ? 1 : 0, TOPE_RAP).first()) throw new Fallo(429, 'Has llegado al máximo de rápidas de hoy. Mañana puedes seguir.');
      return responder({ preguntas: await conPorque(db, ids.concat(extra).map(id => { const { q, o, c } = JSON.parse(de.get(id)); return { id, t: tema.get(id), q, o, c, ...(extra.includes(id) && { ex: 1 }) }; })) });
    }
    if (ruta === '/rapidas/vistas') {
      const v = b.v && typeof b.v === 'object' && !Array.isArray(b.v) ? Object.entries(b.v) : [];
      if (!v.length || v.length > 500 || !v.every(([id, x]) => /^\d{1,6}$/.test(id) && (x === 0 || x === 1))) throw new Fallo(400, 'Datos no válidos.');
      const bien = JSON.stringify(v.filter(x => x[1]).map(x => x[0])), ce = await db.prepare("SELECT COUNT(*) AS n FROM rap_vistas, json_each(rap_vistas.j) e WHERE pid = ?1 AND e.value = 0 AND e.key IN (SELECT value FROM json_each(?2))").bind(y.pid, bien).first();   // las que tenía falladas
      await apuntaCerrados(db, y.pid, 'madrid', fecha, ce.n);
      await db.prepare("INSERT INTO rap_vistas (pid, j, dia, n) VALUES (?1, ?2, ?3, 0) ON CONFLICT (pid) DO UPDATE SET j = json_patch(rap_vistas.j, excluded.j)").bind(y.pid, JSON.stringify(Object.fromEntries(v)), fecha).run();
      return responder({ ok: true });
    }
    throw new Fallo(404, 'no encontrado');
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Test no responde ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
