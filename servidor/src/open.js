// Open (18/12/2026): examen gratis el último sábado de cada mes para cualquiera con cuenta. 90 preguntas y 5 de reserva en 95 minutos;
// se empieza de 10:00 a 20:00 y el ranking sale a las 21:00 (reglas de fechas en dia.js, nota en test-reglas.js).
// Las preguntas no salen del servidor hasta que cada uno empieza, y la respuesta buena y la explicación, hasta el ranking.
import '../../dia.js';
import { Fallo, quien, esAdmin } from './persona.js';
import { porTemaDe } from './test.js';
import { madrid } from './index.js';
import { apuntaAparato, apuntaOpen } from './limpio.js';
import { TEMAS, RESERVA, OPEN_MIN, elegir, corregirOpen, cuentanOpen, hojaEquipo } from '../../test-reglas.js';
const Dia = globalThis.Dia, VIAJAN = ['id', 'q', 'o', 't', 'img', 'escena'], REPASO = [...VIAJAN, 'c', 'que', 'porque', 'ojo', 'rec', 'f'];
const GRACIA = 12e4;   // lo que tarda en llegar la entrega hecha en el último segundo
const fechaOk = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && Dia.esOpen(f);
// La hora h de Madrid de ese día, en ms (en invierno Madrid va una hora por delante de UTC; en verano, dos).
export const hora = (fecha, h) => { const b = Date.parse(fecha + 'T00:00:00Z'); for (const o of [1, 2]) { const t = b + (h - o) * 36e5, m = madrid(t); if (m.fecha === fecha && m.hora === h) return t; } };
export const estado = (f, ahora) => ahora < hora(f, Dia.OPEN.abre) ? 'antes' : ahora < hora(f, Dia.OPEN.cierra) ? 'abierto' : ahora < hora(f, Dia.OPEN.ranking) ? 'cerrado' : 'ranking';
const limite = (f, inicio) => Math.min(inicio + OPEN_MIN * 6e4, hora(f, Dia.OPEN.ranking));
// Las del Open de hoy mientras no ha salido el ranking (ninguna si hoy no lo hay o nadie ha empezado): Test no las enseña entretanto. Solo lee ese día.
export async function enOpen(env, fecha, ahora) {
  if (!Dia.esOpen(fecha) || estado(fecha, ahora) === 'ranking') return new Set();
  return new Set(JSON.parse((await env.DB.prepare('SELECT ids FROM open_examenes WHERE fecha = ?1').bind(fecha).first())?.ids || '[]'));
}
const solo = (q, k) => Object.fromEntries(k.filter(x => x in q).map(x => [x, q[x]]));
const respuestas = a => Array.isArray(a) && a.length === 90 + RESERVA && a.every(x => x === null || [0, 1, 2].includes(x));

// La que está mal a propósito (Pedro, 30/12): {i, porque}. No cuenta para nadie y entra la primera de reserva. Cuál es no sale de aquí hasta el ranking.
const impugnable = async (env, f) => JSON.parse((await env.DB.prepare('SELECT j FROM open_preguntas WHERE fecha = ?1 AND n = 0').bind(f).first())?.j || 'null');
// Las 95 del Open son las de su lista propia. Si ese mes no se ha cargado, se eligen la primera vez que alguien empieza, con el reparto
// del examen y del mismo montón que Test. Si dos empiezan a la vez, vale la que se guardó primero.
async function examen(env, f, ahora) {
  const lee = () => env.DB.prepare('SELECT ids, anuladas FROM open_examenes WHERE fecha = ?1').bind(f).first();
  const x = await lee(); if (x) return x;
  const pone = (ids, an) => env.DB.prepare('INSERT INTO open_examenes (fecha, ids, anuladas) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(f, JSON.stringify(ids), JSON.stringify(an)).run(), mal = await impugnable(env, f);
  if (mal) { await pone((await env.DB.prepare('SELECT j FROM open_preguntas WHERE fecha = ?1 AND n > 0 ORDER BY n').bind(f).all()).results.map(x => JSON.parse(x.j).id), [mal.i]); return lee(); }
  const { porTema, nivel } = await porTemaDe(env, f, ahora), ids = elegir({ tipo: 'sim', porTema, nivel }), usadas = new Set(ids);
  const resto = TEMAS.flatMap(t => porTema.get(t) || []).filter(i => !usadas.has(i) && nivel.get(i) !== 'otra').sort(() => Math.random() - 0.5).slice(0, RESERVA);
  if (ids.length + resto.length < 90 + RESERVA) throw new Fallo(503, 'No hay preguntas suficientes para el Open.');
  await pone(ids.concat(resto), []);
  return lee();
}
const preguntas = async (env, f, ids) => { const r = await env.DB.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1)) UNION ALL SELECT j FROM open_preguntas WHERE fecha = ?2 AND n > 0').bind(ids, f).all(), de = new Map(r.results.map(x => { const q = JSON.parse(x.j); return [q.id, q]; })); return JSON.parse(ids).map(id => de.get(id)); };
// Corrige intentos (al entregarlo o, si nunca se entregó, al salir el ranking: lo que tenga guardado). Todos en un solo lote:
// el plan gratis de Cloudflare solo deja 50 consultas por petición, y un lote cuenta como una.
async function corrige(env, f, lista) {
  const x = await env.DB.prepare('SELECT ids, anuladas FROM open_examenes WHERE fecha = ?1').bind(f).first(), qs = await preguntas(env, f, x.ids), c = qs.map(q => q?.c), an = JSON.parse(x.anuladas);
  await env.DB.batch(lista.map(({ pid, a, fin }) => { const { ok, ko, bl, nota } = corregirOpen(a, c, an);
    return env.DB.prepare('UPDATE open_intentos SET a = ?3, fin = ?4, ok = ?5, ko = ?6, bl = ?7, nota = ?8 WHERE fecha = ?1 AND pid = ?2 AND ok IS NULL').bind(f, pid, JSON.stringify(a), fin, ok, ko, bl, nota); }));
}
// Los dúos y los tríos que se presentaron. Con tres apuntados y dos presentados es un dúo; con uno, solo cuenta el suyo.
// En empate, menos tiempo de media. mismos: los fallos calcados (la misma opción) de los dos que más se parecen, para el administrador.
async function porEquipos(env, f, L) {
  const de = Map.groupBy(L.filter(x => x.codigo), x => x.codigo), E = { 2: [], 3: [] }; if (![...de.values()].some(g => g.length > 1)) return E;
  const x = await env.DB.prepare('SELECT ids, anuladas FROM open_examenes WHERE fecha = ?1').bind(f).first(), c = (await preguntas(env, f, x.ids)).map(q => q?.c), an = JSON.parse(x.anuladas), van = cuentanOpen(an);
  const y = new Intl.ListFormat('es');
  for (const g of de.values()) { if (g.length < 2) continue;
    g.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));   // no por nota: diría a todos quién va peor
    const as = g.map(x => JSON.parse(x.a)), hoja = hojaEquipo(as, c), n = p => van.filter(p).length, pares = as.flatMap((a, i) => as.slice(i + 1).map(b => n(k => a[k] !== null && a[k] === b[k] && a[k] !== c[k])));
    const voto = as.map((a, j) => g.length === 2 ? [n(k => a[k] === c[k] && hoja[k] === c[k]), n(k => a[k] === c[k] && hoja[k] !== c[k]), n(k => a[k] !== c[k] && as[1 - j][k] === c[k])]
      : [n(k => a[k] !== c[k] && hoja[k] === c[k]), n(k => a[k] === c[k] && as.filter(b => b[k] === c[k]).length === 2), n(k => a[k] === c[k] && hoja[k] !== c[k])]);
    E[g.length].push({ ...corregirOpen(hoja, c, an), nombre: y.format(g.map(x => x.nombre)), pids: g.map(x => x.pid), ms: g.reduce((s, x) => s + x.ms, 0) / g.length, voto, mismos: Math.max(...pares), hoja, as }); }
  for (const k in E) E[k].sort((a, b) => b.nota - a.nota || a.ms - b.ms);
  return E;
}
// El ranking ya no cambia después de las 21:00: se guarda 2 minutos en memoria y no se lee entero en cada visita.
let tabla = {};

export async function atenderOpen(req, env, { fecha, ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/open'.length), db = env.DB;
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > 4000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    // Sin sesión también se puede mirar cuándo es y cuánta gente va (quien llega desde el cartel aún no ha entrado).
    const y = req.headers.get('authorization') ? await quien(req, env, req.method === 'POST' ? b.yo : url.searchParams.get('yo'), ahora) : null;
    const f = Dia.proximoOpen(fecha), e = estado(f, ahora), mio = (g = f) => y && db.prepare('SELECT * FROM open_intentos WHERE fecha = ?1 AND pid = ?2').bind(g, y.pid).first();
    const cuantos = async () => (await db.prepare('SELECT COUNT(*) AS n FROM open_apuntados WHERE fecha = ?1').bind(f).first()).n;

    if (req.method === 'GET' && ruta === '') {
      const s = Dia.sabadoOpen(fecha), antes = s < fecha ? s : Dia.sabadoOpen(Dia.keyOf(Dia.parse(fecha.slice(0, 8) + '01') - 864e5));
      const senalo = y && db.prepare('SELECT i FROM open_senaladas WHERE fecha = ?1 AND pid = ?2').bind(f, y.pid).first();
      const [n, ap, i, hubo, mal, se] = await Promise.all([cuantos(), y && db.prepare('SELECT 1 AS si FROM open_apuntados WHERE fecha = ?1 AND pid = ?2').bind(f, y.pid).first(), mio(), db.prepare('SELECT 1 AS si FROM open_intentos WHERE fecha = ?1 LIMIT 1').bind(antes).first(), impugnable(env, f), senalo]);
      return responder({ fecha: f, estado: e, abre: hora(f, Dia.OPEN.abre), cierra: hora(f, Dia.OPEN.cierra), ranking: hora(f, Dia.OPEN.ranking), minutos: OPEN_MIN, apuntados: n, apuntado: !!ap,
        intento: i ? { inicio: i.inicio, limite: limite(f, i.inicio), entregado: i.fin != null, senalada: se?.i ?? null } : null, anterior: hubo ? antes : null, impugnable: !!mal });
    }
    if (!y) throw new Fallo(401, 'Entra con tu cuenta para el Open.');
    // Votación (Pedro, 25/12): todos contra todos (0) o en equipos de 3 (1). Un voto por persona, que se puede cambiar; el recuento, solo a quien ya ha votado.
    if (ruta === '/voto') {
      if (req.method === 'POST') {
        if (fecha > Dia.VOTO_FIN) throw new Fallo(409, 'La votación ya se ha cerrado.');
        if (b.v !== 0 && b.v !== 1) throw new Fallo(400, 'Datos no válidos.');
        await db.prepare('INSERT INTO open_votos (pid, v, t) VALUES (?1, ?2, ?3) ON CONFLICT (pid) DO UPDATE SET v = ?2, t = ?3').bind(y.pid, b.v, ahora).run();
      }
      const v = (await db.prepare('SELECT v FROM open_votos WHERE pid = ?1').bind(y.pid).first())?.v ?? null;
      if (v === null) return responder({ v });
      const { a, e } = await db.prepare('SELECT SUM(v = 0) AS a, SUM(v = 1) AS e FROM open_votos').first();
      return responder({ v, n: [a, e] });
    }
    // La que está mal: cada uno señala una, una sola vez, con el examen ya terminado y hasta las 21:00. Con GET vuelven las 90, para quien lo deja para luego.
    if (ruta === '/senalar') {
      const i = await mio(); if (!i || !await impugnable(env, f)) throw new Fallo(404, 'No has hecho este Open.');
      if (e === 'ranking') throw new Fallo(409, 'Ya ha salido cuál era.');
      if (i.fin == null && ahora <= limite(f, i.inicio)) throw new Fallo(409, 'Primero entrega el Open.');
      if (req.method === 'GET') return responder({ preguntas: (await preguntas(env, f, (await examen(env, f, ahora)).ids)).slice(0, 90).map(q => solo(q || {}, VIAJAN)) });
      if (!Number.isInteger(b.i) || b.i < 0 || b.i > 89 || typeof b.por !== 'string') throw new Fallo(400, 'Datos no válidos.');
      await db.prepare('INSERT INTO open_senaladas (fecha, pid, i, por, t) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO NOTHING').bind(f, y.pid, b.i, b.por.trim().slice(0, 140), ahora).run();
      return responder({ i: (await db.prepare('SELECT i FROM open_senaladas WHERE fecha = ?1 AND pid = ?2').bind(f, y.pid).first()).i });
    }
    // Quién ha votado qué, para el Panel (solo el administrador; Pedro, 25/12).
    if (req.method === 'GET' && ruta === '/votos') {
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      const r = await db.prepare("SELECT v, COALESCE((SELECT nombre FROM com_gente WHERE pid = o.pid ORDER BY t DESC LIMIT 1), 'Sin nombre') AS nombre FROM open_votos o ORDER BY t").all();
      return responder({ lista: r.results.map(x => ({ v: x.v, nombre: x.nombre })) });
    }
    // Quién se ha apuntado (solo el administrador; Pedro, 18/12): nombre, cuándo, y si ya empezó o entregó.
    if (req.method === 'GET' && ruta === '/apuntados') {
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      const g = fechaOk(url.searchParams.get('fecha')) ? url.searchParams.get('fecha') : f;
      const r = await db.prepare(`SELECT a.t, COALESCE(i.nombre, (SELECT nombre FROM com_gente WHERE pid = a.pid ORDER BY t DESC LIMIT 1), 'Sin nombre') AS nombre,
        i.inicio IS NOT NULL AS empezo, i.fin IS NOT NULL AS entrego FROM open_apuntados a LEFT JOIN open_intentos i ON i.fecha = a.fecha AND i.pid = a.pid WHERE a.fecha = ?1 ORDER BY a.t`).bind(g).all();
      return responder({ fecha: g, lista: r.results.map(x => ({ nombre: x.nombre, t: x.t, empezo: !!x.empezo, entrego: !!x.entrego })) });
    }
    if (req.method === 'GET' && ruta === '/ranking') {
      const g = url.searchParams.get('fecha');
      if (!fechaOk(g)) throw new Fallo(400, 'Ese Open no existe.');
      if (ahora < hora(g, Dia.OPEN.ranking)) throw new Fallo(403, 'El ranking sale a las 21:00.');
      if (tabla.g !== g || tabla.db !== db || ahora - tabla.t > 12e4) {
        const sin = (await db.prepare('SELECT pid, a FROM open_intentos WHERE fecha = ?1 AND ok IS NULL').bind(g).all()).results;
        if (sin.length) await corrige(env, g, sin.map(x => ({ pid: x.pid, a: JSON.parse(x.a || 'null') || Array(90 + RESERVA).fill(null), fin: null })));
        tabla = { g, db, t: ahora, L: (await db.prepare("SELECT i.pid, nombre, nota, ok, ko, bl, COALESCE(fin, inicio + ?2) - inicio AS ms, codigo, CASE WHEN codigo > '' THEN a END AS a FROM open_intentos i LEFT JOIN open_alineacion e ON e.fecha = i.fecha AND e.pid = i.pid WHERE i.fecha = ?1 ORDER BY nota DESC, ms ASC").bind(g, OPEN_MIN * 6e4).all()).results }; tabla.E = await porEquipos(env, g, tabla.L); tabla.I = await impugnable(env, g);
        if (tabla.I) { const x = await db.prepare('SELECT ids FROM open_examenes WHERE fecha = ?1').bind(g).first(), q = x && (await preguntas(env, g, x.ids))[tabla.I.i]; tabla.I = q && { ...tabla.I, q: q.q, o: q.o };
          tabla.S = new Map((await db.prepare('SELECT pid, i, por FROM open_senaladas WHERE fecha = ?1 ORDER BY t').bind(g).all()).results.map(s => [s.pid, s])); }
      }
      const { L, I, S } = tabla;
      const fila = (x, i) => ({ p: i + 1, nombre: x.nombre, nota: x.nota, ok: x.ok, ko: x.ko, bl: x.bl, min: Math.round(x.ms / 6e4), ...(I && S.get(x.pid)?.i === I.i && { caza: true }) }), k = L.findIndex(x => x.pid === y.pid);
      const r = { fecha: g, total: L.length, lista: L.slice(0, 10).map(fila), yo: k < 0 ? null : fila(L[k], k), equipos: {} }, jefe = url.searchParams.has('jefe') && await esAdmin(y); let mi = null;
      if (I) r.impugnable = { ...I, n: [...S.values()].filter(s => s.i === I.i).length, yo: S.get(y.pid)?.i ?? null, ...(jefe && { dicen: L.filter(x => S.has(x.pid)).map(x => ({ nombre: x.nombre, i: S.get(x.pid).i, por: S.get(x.pid).por })) }) };
      for (const n of [2, 3]) { const T = tabla.E[n], m = T.findIndex(e => e.pids.includes(y.pid)); if (m >= 0) mi = T[m];
        r.equipos[n] = { total: T.length, lista: T.slice(0, 10).map((e, i) => ({ ...fila(e, i), ...(jefe && { mismos: e.mismos }) })), yo: m < 0 ? null : { ...fila(T[m], m), voto: T[m].voto[T[m].pids.indexOf(y.pid)] } }; }
      if (k >= 0 && url.searchParams.has('repaso')) { const x = await db.prepare('SELECT ids FROM open_examenes WHERE fecha = ?1').bind(g).first(); r.preguntas = (await preguntas(env, g, x.ids)).map(q => solo(q || {}, REPASO)); r.a = JSON.parse((await mio(g)).a || '[]');
        if (mi) r.equipo = { hoja: mi.hoja, gente: mi.pids.map((p, i) => ({ nombre: p === y.pid ? 'Tú' : L.find(x => x.pid === p).nombre, a: mi.as[i] })) }; }
      return responder(r);
    }
    if (req.method !== 'POST') throw new Fallo(404, 'no encontrado');
    if (ruta === '/apuntar') {
      if (e !== 'antes' && e !== 'abierto') throw new Fallo(409, 'Este Open ya se ha cerrado.');
      await db.prepare('INSERT INTO open_apuntados (fecha, pid, t) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(f, y.pid, ahora).run();
      return responder({ apuntados: await cuantos(), apuntado: true });
    }
    if (ruta === '/empezar') {
      let i = await mio();
      if (!i) {
        if (e !== 'abierto') throw new Fallo(409, e === 'antes' ? 'El Open aún no ha empezado.' : 'El Open ya se ha cerrado.');
        const nombre = (await db.prepare('SELECT nombre FROM com_gente WHERE pid = ?1 ORDER BY t DESC LIMIT 1').bind(y.pid).first())?.nombre || 'Sin nombre';
        await examen(env, f, ahora);
        await db.batch([   // a la vez, para que nadie entre en el equipo ni salga de él entre una cosa y otra
          db.prepare('INSERT INTO open_intentos (fecha, pid, nombre, inicio) VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO NOTHING').bind(f, y.pid, nombre, ahora),
          db.prepare('INSERT INTO open_alineacion (fecha, pid, codigo) SELECT ?1, pid, codigo FROM open_equipos WHERE codigo = (SELECT codigo FROM open_equipos WHERE pid = ?2) ON CONFLICT DO NOTHING').bind(f, y.pid),
          db.prepare("INSERT INTO open_alineacion (fecha, pid, codigo) VALUES (?1, ?2, '') ON CONFLICT DO NOTHING").bind(f, y.pid)]);
        await db.prepare('INSERT INTO open_apuntados (fecha, pid, t) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(f, y.pid, ahora).run();
        i = await mio();
      }
      if (i.fin != null) throw new Fallo(409, 'Ya lo has entregado. El ranking sale a las 21:00.');
      const fin = limite(f, i.inicio); if (ahora > fin) throw new Fallo(409, 'Se ha acabado tu tiempo.');
      await apuntaAparato(db, y.pid, b.ap, ahora);
      const x = await examen(env, f, ahora);
      return responder({ fecha: f, inicio: i.inicio, limite: fin, a: JSON.parse(i.a || 'null'), preguntas: (await preguntas(env, f, x.ids)).map(q => solo(q || {}, VIAJAN)) });
    }
    if (ruta === '/guardar') {
      const i = await mio(); if (!i) throw new Fallo(404, 'No has empezado este Open.');
      if (i.fin != null) return responder({ entregado: true });   // ya llegó antes: no cuenta dos veces
      if (!respuestas(b.a)) throw new Fallo(400, 'Datos no válidos.');
      if (ahora > limite(f, i.inicio) + GRACIA) throw new Fallo(409, 'Se ha acabado tu tiempo.');
      await apuntaOpen(db, f, y.pid, b.f);
      if (b.entregar) await corrige(env, f, [{ pid: y.pid, a: b.a, fin: ahora }]);
      else await db.prepare('UPDATE open_intentos SET a = ?3 WHERE fecha = ?1 AND pid = ?2 AND fin IS NULL').bind(f, y.pid, JSON.stringify(b.a)).run();
      return responder({ entregado: !!b.entregar });
    }
    throw new Fallo(404, 'no encontrado');
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'El Open no responde ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
