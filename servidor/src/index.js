// Servidor de test-bombero en Cloudflare (11/12/2026).
// /datos: el calendario y las preguntas que ya han salido. Las horas que aún no han llegado
// van como null: su pregunta no sale del servidor hasta que se abre su hora (hora de Madrid).
import { atenderComunidad } from './comunidad.js'; // /comunidad: preguntas de los usuarios
import { atenderMazos } from './mazos.js'; // /mazos: las tarjetas de la plataforma
import { atenderTest } from './test.js'; // /test: simulacros y preguntas por temas
import { atenderEquipo } from './equipos.js';
import { atenderRacha } from './rachas.js';
import { atenderOpen } from './open.js'; // /open: el examen gratis del último sábado de cada mes
import '../../dia.js'; // deja globalThis.Dia: las mismas reglas de horas que la web (antes que dia.js del servidor, que lo usa)
import { atenderMonkey } from './monkey.js'; // /monkey: la sincronización de Monkey (antes en Firestore)
import { atenderNotas, atenderSugerencia } from './notas.js'; // /notas: lo que el dueño apunta para mejorar
import { atenderFotos } from './fotos.js'; // /fotos: las miniaturas de perfil
import { atenderCartas } from './cartas.js'; // /cartas: las que se ganan por entrar en una fecha
import { atenderDia, sinResponder } from './dia.js'; // /dia: responder la pregunta del día, tirada y comodines
import { atenderCanal } from './canales.js'; // /canal: de dónde llega la gente nueva y hasta dónde sigue
import { atenderLimpio } from './limpio.js'; // /limpio: señales de trampas, para el Panel
import { atenderPago } from './pago.js'; // /pago: Stripe
import { atenderRanking } from './clasificacion.js'; // /ranking: el del Ayuntamiento, con su desempate
import { atenderBuzon } from './buzon.js'; // /buzon: Chulitos y mensajes del ranking
import { quien } from './persona.js';
import { atenderWidget } from './widget.js'; // /widget: el widget de Android
import '../../ranking.js'; // deja globalThis.Ranking: cuándo está abierto el desempate
const Dia = globalThis.Dia;
const ORIGENES = ['https://mefollolaviga.es', 'https://mefolloalbarbas.es', 'https://mefolloalbarbas.github.io', 'http://localhost:8801'];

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
let guardadas = { clave: '' };
async function datosDe(env, ahora, ms) {
  const clave = `${ahora.fecha}|${ahora.hora}|${Math.floor(ms / 12e4)}`;
  if (guardadas.clave !== clave || guardadas.db !== env.DB) guardadas = { clave, db: env.DB, texto: await leerDatos(env, ahora) };   // el texto ya leído, nunca la promesa: Cloudflare no deja esperar la de otra visita
  return guardadas.texto;
}
// Solo las preguntas de hoy (20/12, Pedro: «solo las del día»). Las pasadas que respondió cada uno le llegan por /dia/mias.
// El plan sigue entero (solo ids): con él se pintan las netas de cada día. `desde` y `c` ya no cambian nada; se aceptan para no romper la web vieja.
async function leerDatos(env, ahora) {
  const { results } = await env.DB.prepare('SELECT fecha, ids FROM plan ORDER BY fecha').all();
  const plan = planVisible(results, ahora);
  const ids = (plan[ahora.fecha] || []).filter(x => x != null);
  const ultima = (await env.DB.prepare('SELECT MAX(n) AS n FROM correcciones').all()).results[0]?.n || 0;   // la última corrección (1 fila): /dia/mias la usa
  let banco = [];
  if (ids.length) {
    const r = await env.DB.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)).all();
    // Sin la respuesta ni la explicación: se dan al responder (/dia/responder) y, desde mañana, por /dia/mias.
    banco = r.results.map(x => sinResponder(JSON.parse(x.j)));
  }
  return JSON.stringify({ hoy: ahora.fecha, hora: ahora.hora, plan, banco, c: ultima });
}

export default {
  async fetch(req, env, ctx, reloj = Date.now) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cabeceras(req), 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type, authorization, x-firebase-appcheck', 'access-control-max-age': '86400' } });
    if (+req.headers.get('content-length') > 4e6) return json(req, { error: 'Demasiados datos.' }, 413);   // antes de leerlo: lo mayor que manda la web es una factura de 1,9 MB
    if (url.pathname === '/salud') return json(req, { ok: true, servicio: 'test-bombero-api', hora: new Date().toISOString() });
    // Freno: 600 peticiones por minuto y sesión (sin sesión, por conexión), para que un programa no gaste la base de datos de todos. /mazos, aparte:
    // el primer día baja muchas imágenes seguidas y ya tiene su tope diario. Si Cloudflare no lo da, se sigue sin él.
    if (env.FRENO && !/^\/mazos(\/|$)/.test(url.pathname) && !(await env.FRENO.limit({ key: (req.headers.get('authorization') || req.headers.get('cf-connecting-ip') || '').slice(-64) })).success) return json(req, { error: 'Demasiadas peticiones seguidas. Prueba dentro de un minuto.' }, 429);
    if (url.pathname === '/datos' && req.method === 'GET') {
      return new Response(await datosDe(env, madrid(reloj()), reloj()), { headers: cabeceras(req) });
    }
    // Para practicar el desempate: las preguntas de la última semana ya cerrada. Las de la que se juega solo salen al empezar (POST /desempate/empezar): hasta el
    // 2/1/2027 se daban aquí, con su solución; a una web sin actualizar se le dice que no, y al recargar juega con la nueva.
    if (url.pathname === '/desempate' && req.method === 'GET') {
      const a = madrid(reloj()), R = globalThis.Ranking.crear({ ahora: () => ({ key: a.fecha, hour: a.hora }) }), abierta = R.abierto();
      if (!url.searchParams.has('practica')) return json(req, abierta ? { error: 'Recarga la página para jugar el desempate.' } : { preguntas: [] }, abierta ? 409 : 200);
      try { await quien(req, env, url.searchParams.get('yo'), reloj()); } catch (e) { return json(req, { error: e.estado ? e.message : 'No se ha podido comprobar tu sesión.' }, e.estado || 500); }   // solo con perfil
      const r = await env.DB.prepare('SELECT j FROM desempate WHERE semana < ?1 ORDER BY semana DESC LIMIT 1').bind(abierta || R.actual()).all();
      return json(req, { preguntas: r.results.length ? JSON.parse(r.results[0].j) : [] });
    }
    if (/^\/comunidad(\/|$)/.test(url.pathname)) return atenderComunidad(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/test(\/|$)/.test(url.pathname)) return atenderTest(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/equipo(\/|$)/.test(url.pathname)) return atenderEquipo(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/racha(\/|$)/.test(url.pathname)) return atenderRacha(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/open(\/|$)/.test(url.pathname)) return atenderOpen(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/dia(\/|$)/.test(url.pathname)) { const m = madrid(reloj()); return atenderDia(req, env, { fecha: m.fecha, hora: m.hora, ahora: reloj(), responder: (obj, status) => json(req, obj, status) }); }
    if (url.pathname === '/ranking' && req.method === 'GET' || url.pathname.startsWith('/desempate/') && req.method === 'POST') return atenderRanking(req, env, { ...madrid(reloj()), ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/buzon(\/|$)/.test(url.pathname)) return atenderBuzon(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/widget(\/|$)/.test(url.pathname)) { const m = madrid(reloj()); return atenderWidget(req, env, { fecha: m.fecha, hora: m.hora, ahora: reloj(), madrid, responder: (obj, status) => json(req, obj, status) }); }
    if (url.pathname === '/notas') return atenderNotas(req, env, { ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (url.pathname === '/sugerencia' && req.method === 'POST') return atenderSugerencia(req, env, { ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (url.pathname === '/fotos' && req.method === 'POST') return atenderFotos(req, env, { ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (url.pathname === '/cartas') return atenderCartas(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/monkey(\/|$)/.test(url.pathname)) return atenderMonkey(req, env, { ahora: reloj(), responder: (obj, status) => json(req, obj, status), cabeceras: cabeceras(req) });
    if (url.pathname === '/limpio' && req.method === 'GET') return atenderLimpio(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (url.pathname === '/canal') return atenderCanal(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status) });
    if (/^\/pago(\/|$)/.test(url.pathname)) return atenderPago(req, env, { ahora: reloj(), responder: (obj, status) => json(req, obj, status), origenes: ORIGENES });
    if (/^\/mazos(\/|$)/.test(url.pathname)) return atenderMazos(req, env, { fecha: madrid(reloj()).fecha, ahora: reloj(), responder: (obj, status) => json(req, obj, status), cabeceras: cabeceras(req) });
    return json(req, { error: 'no encontrado' }, 404);
  },
};
