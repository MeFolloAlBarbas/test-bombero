// De qué canal llega la gente nueva y hasta dónde sigue (Pedro, 25/12/2026). Solo sumas: ni quién es ni desde dónde.
// POST /canal {de, dia, paso}: suma uno al día en que llegó · GET /canal?yo= → {lista}: el administrador, últimas 8 semanas.
import { Fallo, quien, esAdmin, uidDe } from './persona.js';
const PASOS = ['llega', 'responde', 'cuenta', 'vuelve'];
const CANAL = /^(directo|invita|(wa|tg|ig|tt|ca|ac|fi|te|go)\d{0,2})$/;   // lista cerrada: un enlace inventado no crea filas nuevas. ac3: la academia 3
const hace = (fecha, n) => new Date(Date.parse(fecha + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);

export async function atenderCanal(req, env, { fecha, ahora, responder }) {
  try {
    if (req.method === 'POST') {
      await uidDe((req.headers.get('authorization') || '').replace(/^Bearer /, ''), ahora);   // basta la sesión anónima; el uid no se guarda
      const t = await req.text(); if (t.length > 1000) throw new Fallo(413, 'Demasiados datos.');
      let b; try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); }
      if (!PASOS.includes(b.paso) || !/^\d{4}-\d{2}-\d{2}$/.test(b.dia) || b.dia > fecha || b.dia < hace(fecha, 60)) throw new Fallo(400, 'Datos no válidos.');
      await env.DB.prepare('INSERT INTO canales (dia, de, paso, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT DO UPDATE SET n = n + 1').bind(b.dia, CANAL.test(b.de) ? b.de : 'otro', b.paso).run();
      return responder({ ok: true });
    }
    const y = await quien(req, env, new URL(req.url).searchParams.get('yo'), ahora);
    if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
    const suma = (p, y = '') => `SUM(CASE WHEN paso = '${p}'${y} THEN n ELSE 0 END)`, ya = ' AND dia <= ?2';   // ya: llegaron hace 14 días o más
    const { results } = await env.DB.prepare(`SELECT de, ${suma('llega')} AS llega, ${suma('responde')} AS responde, ${suma('cuenta')} AS cuenta, ${suma('llega', ya)} AS antes, ${suma('vuelve', ya)} AS vuelve
      FROM canales WHERE dia >= ?1 GROUP BY de ORDER BY llega DESC, de`).bind(hace(fecha, 56), hace(fecha, 14)).all();
    return responder({ lista: results });
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'No responde ahora.' }, e.estado || 500);
  }
}
