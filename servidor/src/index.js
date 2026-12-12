// Servidor de test-bombero en Cloudflare (11/12/2026).
// /profesor: el profesor IA (POST; ver profesor.js).
// /datos: el calendario y las preguntas que ya han salido. Las horas que aún no han llegado
// van como null: su pregunta no sale del servidor hasta que se abre su hora (hora de Madrid).
import { atenderProfesor, valorarRespuesta } from './profesor.js';
import '../../dia.js'; // deja globalThis.Dia: las mismas reglas de horas que la web
const Dia = globalThis.Dia;
const ORIGENES = ['https://mefolloalbarbas.github.io', 'http://localhost:8801'];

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

// El profesor también atiende a probar.html abierto como archivo (origen «null»), para que el usuario
// lo pruebe antes de publicarlo; los límites diarios acotan el uso. /datos sigue solo para la web.
const ORIGENES_PROFESOR = [...ORIGENES, 'null'];
const permitidos = req => (new URL(req.url).pathname.startsWith('/profesor') ? ORIGENES_PROFESOR : ORIGENES);

function cabeceras(req) {
  const o = req.headers.get('origin');
  const ORIGENES = permitidos(req);
  return {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...(ORIGENES.includes(o) ? { 'access-control-allow-origin': o, vary: 'origin' } : {}),
  };
}
const json = (req, obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: cabeceras(req) });

export default {
  async fetch(req, env, ctx, reloj = Date.now) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cabeceras(req), 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    if (url.pathname === '/salud') return json(req, { ok: true, servicio: 'test-bombero-api', hora: new Date().toISOString() });
    if (url.pathname === '/datos' && req.method === 'GET') {
      const ahora = madrid(reloj());
      const desde = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('desde') || '') ? url.searchParams.get('desde') : '';
      const { results } = await env.DB.prepare('SELECT fecha, ids FROM plan ORDER BY fecha').all();
      const plan = planVisible(results, ahora);
      const ids = [...new Set(Object.entries(plan).filter(([f]) => f >= desde).flatMap(([, L]) => L.filter(x => x != null)))];
      let banco = [];
      if (ids.length) {
        const r = await env.DB.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)).all();
        banco = r.results.map(x => JSON.parse(x.j));
      }
      return json(req, { hoy: ahora.fecha, hora: ahora.hora, plan, banco });
    }
    // Profesor IA: solo desde la web (CORS) y con límites diarios; ver profesor.js.
    if (url.pathname === '/profesor' && req.method === 'POST') {
      if (!ORIGENES_PROFESOR.includes(req.headers.get('origin'))) return json(req, { error: 'origen no permitido' }, 403);
      const dia = madrid(reloj()).fecha;
      if (ctx && ctx.waitUntil && Math.random() < 0.05) ctx.waitUntil(env.DB.prepare('DELETE FROM uso WHERE dia < ?1').bind(dia).run());
      try {
        return await atenderProfesor(req, env, { dia, responder: (obj, status) => json(req, obj, status) });
      } catch (e) {
        // Con cabeceras CORS, para que la página vea el motivo en vez de un «sin conexión».
        return json(req, { error: 'Error interno del profesor', detalle: String((e && e.message) || e).slice(0, 300) }, 500);
      }
    }
    if (url.pathname === '/profesor/valorar' && req.method === 'POST') {
      if (!ORIGENES_PROFESOR.includes(req.headers.get('origin'))) return json(req, { error: 'origen no permitido' }, 403);
      try { return await valorarRespuesta(req, env, { responder: (obj, status) => json(req, obj, status) }); }
      catch (e) { return json(req, { error: 'No se ha podido guardar la valoración', detalle: String((e && e.message) || e).slice(0, 300) }, 500); }
    }
    return json(req, { error: 'no encontrado' }, 404);
  },
};
