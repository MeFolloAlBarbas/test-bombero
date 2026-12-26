// Cómo juega cada uno el Open (Pedro, 25/12/2026): solo, en dúo o en trío, y su equipo. Uno por persona. La nota del equipo la pone open.js.
// GET /equipo?yo= → {modo, equipo} · POST /equipo/modo {n}: 1, 2 o 3 · GET /equipo/ver?c=CÓDIGO: quién hay en él, también sin cuenta (el enlace que se comparte) · POST /equipo/crear · /unirse {c} · /salir
import '../../dia.js';
import { Fallo, quien } from './persona.js';
import { nuevoCodigo } from './invitar.js';
const Dia = globalThis.Dia, codigoOk = c => typeof c === 'string' && /^[A-Z2-9]{7}$/.test(c);
const NOMBRE = "COALESCE((SELECT nombre FROM com_gente WHERE pid = m.pid ORDER BY t DESC LIMIT 1), 'Sin nombre')";

export async function atenderEquipo(req, env, { fecha, ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/equipo'.length), db = env.DB, post = req.method === 'POST';
    let b = {}; if (post) { const t = await req.text(); if (t.length > 1000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const gente = async c => (await db.prepare(`SELECT m.pid, ${NOMBRE} AS nombre FROM open_equipos m WHERE codigo = ?1 ORDER BY t, pid`).bind(c).all()).results;
    const tope = async c => (await db.prepare('SELECT MAX(COALESCE((SELECT o.n FROM open_equipos e JOIN open_modo o ON o.pid = e.pid WHERE e.codigo = ?1 AND o.n > 1 ORDER BY e.t LIMIT 1), 3), (SELECT COUNT(*) FROM open_equipos WHERE codigo = ?1)) AS n').bind(c).first()).n;
    if (!post && ruta === '/ver') {
      const c = url.searchParams.get('c'), g = codigoOk(c) ? await gente(c) : [];
      if (!g.length) throw new Fallo(404, 'Ese equipo ya no existe.');
      return responder({ codigo: c, n: await tope(c), gente: g });   // el pid, para su foto: el ranking y las fotos ya los puede leer cualquiera
    }
    const y = await quien(req, env, post ? b.yo : url.searchParams.get('yo'), ahora);
    const f = Dia.proximoOpen(fecha), mio = async () => (await db.prepare('SELECT codigo FROM open_equipos WHERE pid = ?1').bind(y.pid).first())?.codigo;
    const da = async () => { const c = await mio(), m = await db.prepare('SELECT n FROM open_modo WHERE pid = ?1').bind(y.pid).first(); return responder({ modo: c ? await tope(c) : m?.n ?? null, equipo: c ? { codigo: c, n: await tope(c), gente: await gente(c) } : null }); };
    if (!post && ruta === '') return da();
    if (!post || !['/modo', '/crear', '/unirse', '/salir'].includes(ruta)) throw new Fallo(404, 'no encontrado');
    const tengo = await mio(), modo = n => db.prepare('INSERT INTO open_modo (pid, n, t) VALUES (?1, ?2, ?3) ON CONFLICT (pid) DO UPDATE SET n = ?2, t = ?3').bind(y.pid, n, ahora).run();
    const apunta = () => db.prepare('INSERT INTO open_apuntados (fecha, pid, t) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(f, y.pid, ahora).run();
    // Cuando empieza el primero, el equipo se cierra hasta que acabe ese día; y quien ya ha empezado no puede irse a otro.
    const cerrado = async c => { if (await db.prepare('SELECT 1 AS si FROM open_alineacion WHERE fecha = ?1 AND (pid = ?2 OR codigo = ?3)').bind(f, y.pid, c || '-').first()) throw new Fallo(409, 'El Open ya ha empezado para este equipo. No se puede cambiar hasta mañana.'); };
    const entra = async (c, n) => {
      // Quien está solo en el suyo pasa al del enlace; con alguien dentro, no.
      // Todo en una orden: si dos entran a la vez en el último hueco, solo cabe uno; y nadie entra si alguien acaba de empezar.
      await db.prepare('INSERT INTO open_equipos (pid, codigo, t) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM open_equipos WHERE codigo = ?2) < ?4 AND NOT EXISTS (SELECT 1 FROM open_alineacion WHERE fecha = ?5 AND codigo = ?2) ON CONFLICT (pid) DO UPDATE SET codigo = ?2, t = ?3 WHERE ?6 AND (SELECT COUNT(*) FROM open_equipos e WHERE e.codigo = open_equipos.codigo) = 1').bind(y.pid, c, ahora, n, f, ruta === '/unirse' ? 1 : 0).run();
      if (await mio() !== c) throw new Fallo(409, 'Ese equipo ya está completo.');
      await modo(n); await apunta();
    };
    if (ruta === '/modo') {   // elegir cómo se juega; en dúo o en trío, el equipo se crea a la vez
      if (![1, 2, 3].includes(b.n)) throw new Fallo(400, 'Datos no válidos.');
      if (tengo && await tope(tengo) === b.n) return da();
      await cerrado(tengo);
      if (tengo && b.n > 1) {   // de trío a dúo y al revés, para todo el equipo, mientras quepan
        await db.prepare('INSERT INTO open_modo (pid, n, t) SELECT pid, ?2, ?3 FROM open_equipos WHERE codigo = ?1 AND (SELECT COUNT(*) FROM open_equipos WHERE codigo = ?1) <= ?2 ON CONFLICT (pid) DO UPDATE SET n = ?2, t = ?3').bind(tengo, b.n, ahora).run();
        if (await tope(tengo) !== b.n) throw new Fallo(409, 'Ya sois tres. Para ir en dúo, tiene que salir alguien.');
        return da();
      }
      if (tengo && (await gente(tengo)).length > 1) throw new Fallo(409, 'Ya estás en un equipo. Para ir solo, sal antes.');
      if (b.n === 1) { await db.prepare('DELETE FROM open_equipos WHERE pid = ?1').bind(y.pid).run(); await modo(1); await apunta(); }
      else await entra(nuevoCodigo(), b.n);
      return da();
    }
    if (ruta === '/salir') { await cerrado(tengo); await db.batch(['open_equipos', 'open_modo'].map(t => db.prepare(`DELETE FROM ${t} WHERE pid = ?1`).bind(y.pid))); return responder({ modo: null, equipo: null }); }
    const c = ruta === '/crear' ? nuevoCodigo() : b.c;
    if (tengo) { if (ruta === '/crear' || tengo === c) return da(); if ((await gente(tengo)).length > 1) throw new Fallo(409, 'Ya estás en otro equipo. Para entrar en este, sal antes del tuyo.'); }
    if (ruta === '/unirse' && (!codigoOk(c) || !(await gente(c)).length)) throw new Fallo(404, 'Ese equipo ya no existe.');
    await cerrado(c); await entra(c, ruta === '/crear' ? 3 : await tope(c));
    return da();
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Los equipos no responden ahora.' }, e.estado || 500);
  }
}
