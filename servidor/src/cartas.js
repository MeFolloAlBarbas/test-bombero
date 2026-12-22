// Cartas de evento (22/12/2026): se ganan por entrar en unas fechas o por publicar en la Comunidad, no por acertar. La fecha y el número (orden de llegada) los pone el servidor.
// POST /cartas {yo}: da a quien entra las que le tocan (una vez), y devuelve quién tiene cada una y con qué número: {11: {pid: n}}.
import { Fallo, quien } from './comunidad.js';
export const EVENTOS = [{ carta: 11, desde: '2026-12-24', hasta: '2026-12-25' }];   // 11: Navidad
const GRAFITI = 12;   // por publicar una pregunta en la Comunidad; vale con las publicadas antes. Borrarla después no la quita

export async function atenderCartas(req, env, { fecha, ahora, responder }) {
  try {
    if (req.method !== 'POST') throw new Fallo(404, 'no encontrado');
    const t = await req.text(); if (t.length > 1000) throw new Fallo(413, 'Demasiados datos.');
    let b; try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); }
    const { pid } = await quien(req, env, b.yo, ahora);
    const suyas = EVENTOS.filter(e => fecha >= e.desde && fecha <= e.hasta).map(e => e.carta);
    if (await env.DB.prepare('SELECT 1 FROM com_preguntas WHERE pid = ?1 LIMIT 1').bind(pid).first()) suyas.push(GRAFITI);
    for (const carta of suyas)
      await env.DB.prepare('INSERT INTO cartas_evento (carta, pid, n, t) SELECT ?1, ?2, COALESCE(MAX(n), 0) + 1, ?3 FROM cartas_evento WHERE carta = ?1 ON CONFLICT (carta, pid) DO NOTHING').bind(carta, pid, ahora).run();
    const cartas = {};
    for (const x of (await env.DB.prepare('SELECT carta, pid, n FROM cartas_evento').all()).results) (cartas[x.carta] ||= {})[x.pid] = x.n;
    return responder({ cartas });
  } catch (e) {
    if (e instanceof Fallo) return responder({ error: e.message }, e.estado);
    console.error(e); return responder({ error: 'Algo ha fallado.' }, 500);
  }
}
