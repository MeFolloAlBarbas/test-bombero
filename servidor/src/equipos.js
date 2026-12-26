// Cómo juega cada uno el Open (Pedro, 25/12/2026): solo, en dúo o en trío, y su equipo. Uno por persona. La nota del equipo la pone open.js.
// GET /equipo?yo= → {modo, equipo} · POST /equipo/modo {n}: 1, 2 o 3 · GET /equipo/ver?c=CÓDIGO: quién hay en él, también sin cuenta (el enlace que se comparte) · POST /equipo/crear · /unirse {c} · /salir
// · /buscar {si, otro}: «Busco dúo» o «Nos falta 1». Junta a los que buscan; otro: el dúo hecho así que se deja para buscar a otra persona. Los avisos al móvil los manda functions/index.js: aquí solo se dice a quién (`avisos`).
import '../../dia.js';
import { Fallo, quien } from './persona.js';
import { nuevoCodigo } from './invitar.js';
const Dia = globalThis.Dia, codigoOk = c => typeof c === 'string' && /^[A-Z2-9]{7}$/.test(c);
const CUANTOS = c => `(SELECT COUNT(*) FROM open_equipos WHERE codigo = ${c})`, TOPE = c => `MAX(COALESCE((SELECT o.n FROM open_equipos e JOIN open_modo o ON o.pid = e.pid WHERE e.codigo = ${c} AND o.n > 1 ORDER BY e.t LIMIT 1), 3), ${CUANTOS(c)})`;
const NOMBRE = "COALESCE((SELECT nombre FROM com_gente WHERE pid = m.pid ORDER BY t DESC LIMIT 1), 'Sin nombre')";

export async function atenderEquipo(req, env, { fecha, ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/equipo'.length), db = env.DB, post = req.method === 'POST';
    let b = {}; if (post) { const t = await req.text(); if (t.length > 1000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const gente = async c => (await db.prepare(`SELECT m.pid, ${NOMBRE} AS nombre FROM open_equipos m WHERE codigo = ?1 ORDER BY t, pid`).bind(c).all()).results;
    const tope = async c => (await db.prepare(`SELECT ${TOPE('?1')} AS n`).bind(c).first()).n;
    if (!post && ruta === '/ver') {
      const c = url.searchParams.get('c'), g = codigoOk(c) ? await gente(c) : [];
      if (!g.length) throw new Fallo(404, 'Ese equipo ya no existe.');
      return responder({ codigo: c, n: await tope(c), gente: g });   // el pid, para su foto: el ranking y las fotos ya los puede leer cualquiera
    }
    const y = await quien(req, env, post ? b.yo : url.searchParams.get('yo'), ahora);
    const f = Dia.proximoOpen(fecha), mio = async () => (await db.prepare('SELECT codigo FROM open_equipos WHERE pid = ?1').bind(y.pid).first())?.codigo;
    const avisos = [], busca = async c => (await db.prepare('SELECT activa FROM open_busca WHERE codigo = ?1').bind(c).first())?.activa ?? null, une = L => new Intl.ListFormat('es').format(L.map(x => x.nombre));
    const avisa = (L, title, body) => { const para = L.map(x => x.pid).filter(p => p !== y.pid); if (para.length) avisos.push({ para, title, body }); };
    const da = async () => { const c = await mio(), m = await db.prepare('SELECT n FROM open_modo WHERE pid = ?1').bind(y.pid).first(); return responder({ modo: c ? await tope(c) : m?.n ?? null, equipo: c ? { codigo: c, n: await tope(c), gente: await gente(c), busca: await busca(c) } : null, ...(avisos.length && { avisos }) }); };
    if (!post && ruta === '') return da();
    if (!post || !['/modo', '/crear', '/unirse', '/salir', '/buscar'].includes(ruta)) throw new Fallo(404, 'no encontrado');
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
    // Si el equipo c busca, lo junta con el que más tiempo lleve buscando, del mismo modo y en el que quepan todos. En un trío, hasta completarlo.
    const junta = async c => {
      const n = await tope(c);
      if (await busca(c) !== 1) return;
      const mios = await gente(c);
      if (mios.length >= n) return void await db.prepare('UPDATE open_busca SET activa = 0 WHERE codigo = ?1').bind(c).run();
      const d = (await db.prepare(`SELECT b.codigo FROM open_busca b WHERE b.activa = 1 AND b.codigo <> ?1 AND ${CUANTOS('b.codigo')} BETWEEN 1 AND ?2 - ${CUANTOS('?1')} AND ${TOPE('b.codigo')} = ?2
        AND NOT EXISTS (SELECT 1 FROM open_alineacion a WHERE a.fecha = ?3 AND (a.codigo = b.codigo OR a.pid IN (SELECT pid FROM open_equipos WHERE codigo = b.codigo)))
        AND NOT EXISTS (SELECT 1 FROM open_evita v WHERE v.a IN (SELECT pid FROM open_equipos WHERE codigo = ?1) AND v.b IN (SELECT pid FROM open_equipos WHERE codigo = b.codigo)) ORDER BY b.t, b.codigo LIMIT 1`).bind(c, n, f).first())?.codigo;
      if (!d) return;
      const suyos = await gente(d);
      // Las tres órdenes van juntas y vuelven a mirar que los dos sigan buscando: si alguien se adelanta, no se mueve nadie.
      await db.batch([
        db.prepare(`UPDATE open_equipos SET codigo = ?2, t = ?3 WHERE codigo = ?1 AND ${CUANTOS('?2')} BETWEEN 1 AND ?4 - ${CUANTOS('?1')} AND (SELECT COUNT(*) FROM open_busca WHERE codigo IN (?1, ?2) AND activa = 1) = 2 AND NOT EXISTS (SELECT 1 FROM open_alineacion WHERE fecha = ?5 AND codigo IN (?1, ?2))`).bind(c, d, ahora, n, f),
        db.prepare(`DELETE FROM open_busca WHERE codigo = ?1 AND ${CUANTOS('?1')} = 0`).bind(c),
        db.prepare(`UPDATE open_busca SET activa = 0 WHERE codigo = ?1 AND ${CUANTOS('?1')} >= ?2`).bind(d, n)]);
      if ((await gente(c)).length) return;   // shortcut: si justo se ha adelantado otro, sigue buscando hasta que alguien más pulse
      const q = n === 2 ? 'dúo' : 'trío', falta = n - mios.length - suyos.length, body = falta ? 'Seguimos buscando a uno más.' : `${n === 2 ? 'Dúo' : 'Trío'} completo para el Open.`, van = L => `${une(L)} ${L.length > 1 ? 'van' : 'va'} contigo en ${q}`;
      avisa(suyos, van(mios), body); avisa(mios, van(suyos), body);
      if (falta) await junta(d);
    };
    const yaNo = c => db.prepare('DELETE FROM open_busca WHERE codigo = ?1').bind(c).run();
    // Al irse alguien de un equipo hecho buscando, los que quedan vuelven a buscar, pero no con él.
    const deja = async (c, eran) => {
      const otros = eran.filter(x => x.pid !== y.pid), yo = eran.find(x => x.pid === y.pid);
      if (!otros.length) return void await yaNo(c);
      const seguia = await busca(c) !== null, n = await tope(c);
      avisa(otros, `${yo.nombre} ha dejado el ${n === 2 ? 'dúo' : 'trío'}`, seguia ? 'Ya te estamos buscando a otro.' : 'Queda un hueco para el Open.');
      if (!seguia) return;
      await db.batch([...otros.flatMap(o => [[y.pid, o.pid], [o.pid, y.pid]]).map(x => db.prepare('INSERT INTO open_evita (a, b) VALUES (?1, ?2) ON CONFLICT DO NOTHING').bind(...x)), db.prepare('UPDATE open_busca SET activa = 1 WHERE codigo = ?1').bind(c)]);
      await junta(c);
    };
    if (ruta === '/buscar') {
      if (!tengo) throw new Fallo(409, 'Elige antes Dúos o Tríos.');
      await cerrado(tengo);
      if (!b.si) { await db.prepare('DELETE FROM open_busca WHERE codigo = ?1 AND activa = 1').bind(tengo).run(); return da(); }
      const n = await tope(tengo), eran = await gente(tengo); let c = tengo;
      if (eran.length >= n) {
        if (n !== 2 || b.otro !== tengo || await busca(tengo) !== 0) return da();   // con el código que se deja: si la petición llega dos veces, no se deja también al nuevo
        await db.prepare('DELETE FROM open_equipos WHERE pid = ?1').bind(y.pid).run(); await entra(c = nuevoCodigo(), 2);
      }
      await db.prepare('INSERT INTO open_busca (codigo, activa, t) VALUES (?1, 1, ?2) ON CONFLICT (codigo) DO UPDATE SET t = CASE activa WHEN 1 THEN t ELSE ?2 END, activa = 1').bind(c, ahora).run();
      if (c !== tengo) await deja(tengo, eran);
      await junta(await mio()); return da();
    }
    if (ruta === '/modo') {   // elegir cómo se juega; en dúo o en trío, el equipo se crea a la vez
      if (![1, 2, 3].includes(b.n)) throw new Fallo(400, 'Datos no válidos.');
      if (tengo && await tope(tengo) === b.n) return da();
      await cerrado(tengo);
      if (tengo && b.n > 1) {   // de trío a dúo y al revés, para todo el equipo, mientras quepan
        await db.prepare('INSERT INTO open_modo (pid, n, t) SELECT pid, ?2, ?3 FROM open_equipos WHERE codigo = ?1 AND (SELECT COUNT(*) FROM open_equipos WHERE codigo = ?1) <= ?2 ON CONFLICT (pid) DO UPDATE SET n = ?2, t = ?3').bind(tengo, b.n, ahora).run();
        if (await tope(tengo) !== b.n) throw new Fallo(409, 'Ya sois tres. Para ir en dúo, tiene que salir alguien.');
        await junta(tengo); return da();
      }
      if (tengo && (await gente(tengo)).length > 1) throw new Fallo(409, 'Ya estás en un equipo. Para ir solo, sal antes.');
      if (b.n === 1) { if (tengo) await yaNo(tengo); await db.prepare('DELETE FROM open_equipos WHERE pid = ?1').bind(y.pid).run(); await modo(1); await apunta(); }
      else await entra(nuevoCodigo(), b.n);
      return da();
    }
    if (ruta === '/salir') { await cerrado(tengo); const eran = tengo ? await gente(tengo) : []; await db.batch(['open_equipos', 'open_modo'].map(t => db.prepare(`DELETE FROM ${t} WHERE pid = ?1`).bind(y.pid))); if (tengo) await deja(tengo, eran); return da(); }
    const c = ruta === '/crear' ? nuevoCodigo() : b.c;
    if (tengo) { if (ruta === '/crear' || tengo === c) return da(); if ((await gente(tengo)).length > 1) throw new Fallo(409, 'Ya estás en otro equipo. Para entrar en este, sal antes del tuyo.'); }
    if (ruta === '/unirse' && (!codigoOk(c) || !(await gente(c)).length)) throw new Fallo(404, 'Ese equipo ya no existe.');
    await cerrado(c); const estaban = await gente(c); await entra(c, ruta === '/crear' ? 3 : await tope(c)); if (tengo) await yaNo(tengo);
    if (estaban.length) {   // con el enlace: se avisa, y si ya están todos, se deja de buscar
      const L = await gente(c), n = await tope(c), falta = n - L.length; if (!falta) await yaNo(c);
      avisa(L, `${une(L.filter(x => x.pid === y.pid))} se une a tu ${n === 2 ? 'dúo' : 'trío'}`, falta ? 'Os falta uno.' : 'Ya estáis todos para el Open.');
    }
    return da();
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Los equipos no responden ahora.' }, e.estado || 500);
  }
}
