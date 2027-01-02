// El buzón de cada persona (2/1/2027): los Chulitos que le han lanzado, lo que ha pasado con los suyos y sus mensajes del ranking. Antes estaba en Firestore, donde cada vez que
// alguien abría la web se hacían cuatro búsquedas aunque no hubiera nada: eran siete de cada diez lecturas. Ahora llega con GET /dia, que ya se pide al abrir.
// GET /buzon → {chu, lan, msj} · POST /buzon/chulito {para} · /visto {id} · /mensaje {para, texto, antes} · /sesiones. El aviso al móvil lo manda functions/index.js con `aviso`.
// El Chulito se gasta al responder (dia.js): gastaChulito.
import { Fallo, quien, olvida } from './persona.js';
export const AL_DIA = 2, TOPE = 4, LARGO = 300, DIAS = 7;   // los tres últimos, también en charla.js
const idCharla = (a, b) => (a < b ? a + '_' + b : b + '_' + a), charla = r => ({ de: r.de, para: r.para, m: JSON.parse(r.m), t: r.t });
const NOMBRE = p => `(SELECT nombre FROM com_gente WHERE pid = ${p} ORDER BY t DESC LIMIT 1)`;

export async function buzon(db, pid, ahora) {
  const de = s => db.prepare(s).bind(pid).all().then(r => r.results), vivo = ahora - DIAS * 864e5;
  const [chu, lan, mios, suyos] = await Promise.all([de('SELECT id, de_n AS fromName, t FROM chulitos WHERE para = ?1 AND usado = 0 ORDER BY t'), de('SELECT id, para_n AS toName, res, t2 FROM chulitos WHERE de = ?1 AND usado = 1 AND visto = 0 ORDER BY t2'),
    de('SELECT * FROM charlas WHERE de = ?1'), de('SELECT * FROM charlas WHERE para = ?1')]), msj = [...mios, ...suyos];
  if (msj.some(r => r.t < vivo)) await db.prepare('DELETE FROM charlas WHERE id IN (SELECT value FROM json_each(?1)) AND t < ?2').bind(JSON.stringify(msj.map(r => r.id)), vivo).run();   // lo que nadie contesta en 7 días
  return { chu, lan, msj: msj.filter(r => r.t >= vivo).map(charla) };
}
// e: la entrada que se acaba de guardar; c: la buena.
export const gastaChulito = (db, pid, id, q, e, ahora) => typeof id === 'string' && db.prepare('UPDATE chulitos SET usado = 1, q = ?3, res = ?4, t2 = ?5 WHERE id = ?1 AND para = ?2 AND usado = 0')
  .bind(id, pid, q.id, e.wa != null ? 'esc' : e.a == null ? 'bl' : e.a === q.c ? 'ok' : 'ko', ahora).run();

export async function atenderBuzon(req, env, { fecha, ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/buzon'.length), db = env.DB, post = req.method === 'POST';
    let b = {}; if (post) { const t = await req.text(); if (t.length > 6000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const { pid } = await quien(req, env, post ? b.yo : url.searchParams.get('yo'), ahora);
    if (!post && ruta === '') return responder(await buzon(db, pid, ahora));
    if (!post) throw new Fallo(404, 'no encontrado');
    if (ruta === '/visto') { await db.prepare('UPDATE chulitos SET visto = 1 WHERE id = ?1 AND de = ?2').bind(String(b.id), pid).run(); return responder({ ok: true }); }
    if (ruta === '/sesiones') { await olvida(db, pid); return responder({ ok: true }); }   // ha cambiado algo de su cuenta: cada dispositivo suyo se comprueba de nuevo
    const otro = typeof b.para === 'string' && b.para !== pid && await db.prepare('SELECT pid, nombre FROM com_gente WHERE pid = ?1 ORDER BY t DESC LIMIT 1').bind(b.para).first();
    if (!otro) throw new Fallo(404, 'No se encuentra a esa persona.');
    if (ruta === '/chulito') {
      const id = /^[\w-]{20,40}$/.test(b.id || '') ? b.id : crypto.randomUUID(); if (await db.prepare('SELECT 1 AS si FROM chulitos WHERE id = ?1 AND de = ?2').bind(id, pid).first()) return responder({ ok: true });
      const { n: yo } = await db.prepare(`SELECT ${NOMBRE('?1')} AS n`).bind(pid).first();
      // Se cuenta y se lanza en una sola orden: dos a la vez no pasan del límite.
      const r = await db.prepare(`INSERT INTO chulitos (id, de, para, de_n, para_n, dia, t) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT COUNT(*) FROM chulitos WHERE para = ?3 AND dia = ?6) < ?8 ON CONFLICT (id) DO NOTHING`).bind(id, pid, otro.pid, yo, otro.nombre, fecha, ahora, AL_DIA).run();
      if (!r.meta.changes) throw new Fallo(409, 'Ya ha recibido 2 hoy.');
      return responder({ ok: true, aviso: { para: otro.pid, de: yo } });
    }
    if (ruta === '/mensaje') {
      const texto = typeof b.texto === 'string' ? b.texto.trim() : ''; if (!texto || texto.length > LARGO) throw new Fallo(400, 'Mensaje no válido.');
      const id = idCharla(pid, otro.pid), hay = await db.prepare('SELECT * FROM charlas WHERE id = ?1').bind(id).first(), c = hay && hay.t >= ahora - DIAS * 864e5 ? charla(hay) : null;
      const cambio = async () => responder({ cambio: charla(await db.prepare('SELECT * FROM charlas WHERE id = ?1').bind(id).first()) });
      if (c && (b.antes?.de !== c.de || JSON.stringify(b.antes?.m) !== JSON.stringify(c.m))) return cambio();   // el otro ha escrito justo antes: primero se lee
      const sigue = c?.de === pid; if (sigue && c.m.length >= TOPE) throw new Fallo(409, 'Espera su respuesta.');
      const n = { de: pid, para: otro.pid, m: [...(sigue ? c.m : []), texto], t: Math.max(ahora, (hay?.t || 0) + 1) };
      const r = await db.prepare('INSERT INTO charlas (id, de, para, m, t) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (id) DO UPDATE SET de = ?2, para = ?3, m = ?4, t = ?5 WHERE t = ?6').bind(id, n.de, n.para, JSON.stringify(n.m), n.t, hay?.t ?? -1).run();
      return r.meta.changes ? responder({ c: n }) : cambio();
    }
    throw new Fallo(404, 'no encontrado');
  } catch (e) {
    if (e instanceof Fallo) return responder({ error: e.message }, e.estado);
    console.error(e); return responder({ error: 'Algo ha fallado.' }, 500);
  }
}
