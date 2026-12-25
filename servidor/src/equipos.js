// Equipos de 3 para el Open (Pedro, 25/12/2026): se crean desde ya, mientras se vota en Hoy si el Open será así. Uno por persona. La nota de equipo aún no existe.
// GET /equipo?yo= → {equipo} · GET /equipo/ver?c=CÓDIGO: quién hay en él, también sin cuenta (el enlace que se comparte) · POST /equipo/crear · /unirse {c} · /salir
import '../../dia.js';
import { Fallo, quien } from './persona.js';
import { nuevoCodigo } from './invitar.js';
const Dia = globalThis.Dia, codigoOk = c => typeof c === 'string' && /^[A-Z2-9]{7}$/.test(c);
export const TAMANO = 3;
const NOMBRE = "COALESCE((SELECT nombre FROM com_gente WHERE pid = m.pid ORDER BY t DESC LIMIT 1), 'Sin nombre')";

export async function atenderEquipo(req, env, { fecha, ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/equipo'.length), db = env.DB, post = req.method === 'POST';
    let b = {}; if (post) { const t = await req.text(); if (t.length > 1000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const gente = async c => (await db.prepare(`SELECT m.pid, ${NOMBRE} AS nombre FROM open_equipos m WHERE codigo = ?1 ORDER BY t, pid`).bind(c).all()).results;
    if (!post && ruta === '/ver') {
      const c = url.searchParams.get('c'), g = codigoOk(c) ? await gente(c) : [];
      if (!g.length) throw new Fallo(404, 'Ese equipo ya no existe.');
      return responder({ codigo: c, gente: g });   // el pid, para su foto: el ranking y las fotos ya los puede leer cualquiera
    }
    const y = await quien(req, env, post ? b.yo : url.searchParams.get('yo'), ahora);
    const mio = async () => (await db.prepare('SELECT codigo FROM open_equipos WHERE pid = ?1').bind(y.pid).first())?.codigo;
    const da = async () => { const c = await mio(); return responder({ equipo: c ? { codigo: c, gente: await gente(c) } : null }); };
    if (!post && ruta === '') return da();
    if (post && (ruta === '/crear' || ruta === '/unirse')) {
      const c = ruta === '/crear' ? nuevoCodigo() : b.c, tengo = await mio();
      if (tengo) { if (ruta === '/crear' || tengo === c) return da(); throw new Fallo(409, 'Ya estás en otro equipo. Para entrar en este, sal antes del tuyo.'); }
      if (ruta === '/unirse') { if (!codigoOk(c) || !(await gente(c)).length) throw new Fallo(404, 'Ese equipo ya no existe.'); }
      // Todo en una orden: si dos entran a la vez en el último hueco, solo cabe uno.
      await db.prepare(`INSERT INTO open_equipos (pid, codigo, t) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM open_equipos WHERE codigo = ?2) < ${TAMANO} ON CONFLICT DO NOTHING`).bind(y.pid, c, ahora).run();
      if (await mio() !== c) throw new Fallo(409, 'Ese equipo ya está completo.');
      await db.prepare('INSERT INTO open_apuntados (fecha, pid, t) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(Dia.proximoOpen(fecha), y.pid, ahora).run();
      return da();
    }
    if (post && ruta === '/salir') { await db.prepare('DELETE FROM open_equipos WHERE pid = ?1').bind(y.pid).run(); return responder({ equipo: null }); }
    throw new Fallo(404, 'no encontrado');
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Los equipos no responden ahora.' }, e.estado || 500);
  }
}
