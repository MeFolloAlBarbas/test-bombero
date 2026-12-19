// Servidor de test-bombero en Cloudflare (11/12/2026).
// /datos: el calendario y las preguntas que ya han salido. Las horas que aún no han llegado
// van como null: su pregunta no sale del servidor hasta que se abre su hora (hora de Madrid).
import { atenderComunidad } from './comunidad.js'; // /comunidad: preguntas de los usuarios
import { atenderMazos } from './mazos.js'; // /mazos: las tarjetas de la plataforma
import { atenderTest } from './test.js'; // /test: simulacros y preguntas por temas
import { atenderOpen } from './open.js'; // /open: el examen gratis del último sábado de cada mes
import '../../dia.js'; // deja globalThis.Dia: las mismas reglas de horas que la web (antes que dia.js del servidor, que lo usa)
import { atenderMonkey } from './monkey.js'; // /monkey: la sincronización de Monkey (antes en Firestore)
import { atenderDia, SOLUCION } from './dia.js'; // /dia: responder la pregunta del día, tirada y comodines
import '../../ranking.js'; // deja globalThis.Ranking: cuándo está abierto el desempate
const Dia = globalThis.Dia;
const ORIGENES = ['https://mefolloalbarbas.es', 'https://mefolloalbarbas.github.io', 'http://localhost:8801'];

const FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
export function madrid(ms = Date.now()) {
  const p = {}; for (const x of FMT.formatToParts(new Date(ms))) p[x.type] = x.value;
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: +p.hour };
}

// Qué ids de cada día se pueden enseñar ya. Días pasados: todos. Hoy: las horas abiertas. Futuros: ninguno.
export function planVisible(filas, ahora) {
  const plan = {};
  for (const { fecha, ids } of filas) {
    const L = JSON.parse(ids);
    if (fecha < ahora.fecha) plan[fecha] = L;
    else if (fecha > ahora.fecha) plan[fecha] = L.map(() => null);
    else plan[fecha] = L.map((id, i) => (Dia.abre(Dia.horas(L)[i]) <= ahora.hora ? id : null));
  }
  return plan;
}

function cabeceras(req) {
  const o = req.headers.get('origin');
  return {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...(ORIGENES.includes(o) ? { 'access-control-allow-origin': o, vary: 'origin' } : {}),
  };
}
const json = (req, obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: cabeceras(req) });

// La respuesta de /datos es la misma para todos durante la hora: se guarda 2 minutos en memoria y no se lee la base de datos en cada visita.
let guardadas = { clave: '', m: new Map() };
async function datosDe(env, ahora, desde, c, ms) {
  const clave = `${ahora.fecha}|${ahora.hora}|${Math.floor(ms / 12e4)}`;
  if (guardadas.clave !== clave || guardadas.m.size > 60 || guardadas.db !== env.DB) guardadas = { clave, db: env.DB, m: new Map() };
  const { m } = guardadas, k = `${desde}|${c}`;
  if (!m.has(k)) m.set(k, await leerDatos(env, ahora, desde, c));   // el texto ya leído, nunca la promesa: Cloudflare no deja esperar la de otra visita
  return m.get(k);
}
// `c`: la última corrección que conoce el dispositivo. Además de lo nuevo, lleva las corregidas después, siempre que ya hayan salido.
async function leerDatos(env, ahora, desde, c) {
  const { results } = await env.DB.prepare('SELECT fecha, ids FROM plan ORDER BY fecha').all();
  const plan = planVisible(results, ahora);
  const ids = [...new Set(Object.entries(plan).filter(([f]) => f >= desde).flatMap(([, L]) => L.filter(x => x != null)))];
  // 18/12: antes se agrupaba la tabla entera en cada lectura (6.000 filas × cientos de visitas = el 84 % de las filas leídas de D1).
  // Ahora solo las correcciones posteriores a la que ya conoce el dispositivo, y la última por la clave (1 fila).
  const salidas = new Set(Object.values(plan).flat());
  const [hechas, ultima] = await Promise.all([c == null ? [] : env.DB.prepare('SELECT id, MAX(n) AS n FROM correcciones WHERE n > ?1 GROUP BY id').bind(c).all().then(r => r.results),
    env.DB.prepare('SELECT MAX(n) AS n FROM correcciones').all().then(r => r.results[0]?.n || 0)]);
  for (const x of hechas) if (salidas.has(x.id) && !ids.includes(x.id)) ids.push(x.id);
  let banco = [];
  if (ids.length) {
    const r = await env.DB.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)).all();
    banco = r.results.map(x => JSON.parse(x.j));
    // Las de hoy van sin la respuesta ni la explicación: se dan al responder (/dia/responder). Mañana llegan enteras.
    const hoy = new Set(plan[ahora.fecha] || []);
    for (const q of banco) if (hoy.has(q.id)) for (const k of SOLUCION) delete q[k];
  }
  return JSON.stringify({ hoy: ahora.fecha, hora: ahora.hora, plan, banco, c: ultima });
}

export default {
  async fetch(req, env, ctx, reloj = Date.now) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cabeceras(req), 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type, authorization, x-firebase-appcheck', 'access-control-max-age': '86400' } });
    if (url.pathname === '/salud') return json(req, { ok: true, servicio: 'test-bombero-api', hora: new Date().toISOString() });
    if (url.pathname === '/datos' && req.method === 'GET') {
      const ahora = madrid(reloj());
      const desde = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('desde') || '') ? url.searchParams.get('desde') : '';
      const c = /^\d{1,9}$/.test(url.searchParams.get('c') || '') ? +url.searchParams.get('c') : null;
      return new Response(await datosDe(env, ahora, desde, c, reloj()), { headers: cabeceras(req) });
    }
    // Preguntas del desempate: las de la semana, solo con el desempate abierto. ?practica=1: las de la última semana ya cerrada.
    // Si a una semana le faltan las suyas, valen las últimas que haya: así el desempate siempre se puede jugar.
    if (url.pathname === '/desempate' && req.method === 'GET') {
      const a = madrid(reloj()), R = globalThis.Ranking.crear({ ahora: () => ({ key: a.fecha, hour: a.hora }) }), abierta = R.abierto();
      const practica = url.searchParams.has('practica');
      if (!practica && !abierta) return json(req, { preguntas: [] });
      const r = await env.DB.prepare(`SELECT j FROM desempate WHERE semana ${practica ? '<' : '<='} ?1 ORDER BY semana DESC LIMIT 1`).bind(abierta || R.actual()).all();
      return json(req, { preguntas: r.results.length ? JSON.parse(r.results[0].j) : [] });
    }
    if (/^\/comunidad(\/|$)/.test(url.pathname)) return atenderComunidad(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/test(\/|$)/.test(url.pathname)) return atenderTest(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/open(\/|$)/.test(url.pathname)) return atenderOpen(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/dia(\/|$)/.test(url.pathname)) { const m = madrid(reloj()); return atenderDia(req, env, { fecha: m.fecha, hora: m.hora, ahora: reloj(), responder: (obj, status) => json(req, obj, status) }); }
    if (/^\/monkey(\/|$)/.test(url.pathname)) return atenderMonkey(req, env, { ahora: reloj(), responder: (obj, status) => json(req, obj, status), cabeceras: cabeceras(req) });
    if (/^\/mazos(\/|$)/.test(url.pathname)) return atenderMazos(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status), cabeceras: cabeceras(req) });
    return json(req, { error: 'no encontrado' }, 404);
  },
};
