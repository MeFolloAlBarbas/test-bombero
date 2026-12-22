// Notas de Pedro mientras estudia (22/12/2026): qué mejorar de una pregunta, una tarjeta o la web. Solo el dueño.
// GET /notas?yo= → las pendientes. POST /notas {yo, notas:[{id, t, ref, ctx, texto}]} → guarda (texto vacío: se quita).
// Las lee Claude desde el repo privado: .github/workflows/notas.yml de test-bombero-datos.
import { Fallo, quien, esAdmin } from './comunidad.js';
const cadena = (x, max) => typeof x === 'string' ? x.slice(0, max) : '';

export async function atenderNotas(req, env, { ahora, responder }) {
  try {
    const url = new URL(req.url), db = env.DB; let b = {};
    if (req.method === 'POST') { const t = await req.text(); if (t.length > 200000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const y = await quien(req, env, req.method === 'POST' ? b.yo : url.searchParams.get('yo'), ahora);
    if (!await db.prepare('SELECT 1 AS si FROM maz_duenos WHERE pid = ?1').bind(y.pid).first() && !await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
    if (req.method === 'POST') {
      if (!Array.isArray(b.notas) || b.notas.length > 200) throw new Fallo(400, 'Datos no válidos.');
      const sql = [];
      for (const n of b.notas) {
        const id = cadena(n?.id, 300), texto = cadena(n?.texto, 2000).trim(), t = Number(n?.t) || ahora; if (!id) throw new Fallo(400, 'Falta de qué es la nota.');
        // Si se escribió en dos dispositivos, queda la última. Una nota nueva sobre algo ya hecho vuelve a estar pendiente.
        sql.push(texto ? db.prepare(`INSERT INTO notas (id, t, ref, ctx, texto) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (id) DO UPDATE SET t = ?2, ref = ?3, ctx = ?4, texto = ?5, hecha = 0 WHERE notas.t < ?2`).bind(id, t, cadena(n.ref, 300), cadena(n.ctx, 3000), texto)
          : db.prepare('DELETE FROM notas WHERE id = ?1 AND t < ?2').bind(id, t));
      }
      if (sql.length) await db.batch(sql);
      return responder({ ok: true });
    }
    return responder({ notas: (await db.prepare('SELECT id, t, ref, ctx, texto FROM notas WHERE hecha = 0 ORDER BY t').all()).results });
  } catch (e) {
    if (e instanceof Fallo) return responder({ error: e.message }, e.estado);
    console.error(e); return responder({ error: 'Algo ha fallado.' }, 500);
  }
}
