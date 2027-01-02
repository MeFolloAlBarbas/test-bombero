// Fotos de perfil en miniatura (30/12/2026). Antes, todas en un documento de Firestore, donde caben unas 170.
// POST /fotos {yo, f} → guarda la suya ('' la quita; el administrador, con «de», la de otro). POST /fotos {yo, pids} → {fotos: {pid: f}} de las que haya, '' si la quitó.
import { Fallo, quien, esAdmin, olvida } from './persona.js';
const FOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, TOPE = 6000, VECES = 200;

export async function atenderFotos(req, env, { ahora, responder }) {
  try {
    let b; const t = await req.text(); if (t.length > 40000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); }
    const db = env.DB, y = await quien(req, env, b.yo, ahora);
    if (typeof b.f === 'string') {
      const pid = b.de ?? y.pid; if (typeof pid !== 'string' || pid !== y.pid && (b.f || !await esAdmin(y))) throw new Fallo(403, 'No puedes cambiar esa foto.');
      if (b.f && (b.f.length > TOPE || !FOTO.test(b.f))) throw new Fallo(400, 'Foto no válida.');
      await db.prepare('INSERT INTO fotos (pid, f) VALUES (?1, ?2) ON CONFLICT (pid) DO UPDATE SET f = ?2').bind(pid, b.f).run();
      if (pid !== y.pid) await olvida(db, pid);   // la web solo quita la foto de otro al expulsarlo: que deje de entrar ya
      return responder({ ok: true });
    }
    if (!Array.isArray(b.pids) || b.pids.length > VECES || b.pids.some(p => typeof p !== 'string' || p.length > 80)) throw new Fallo(400, 'Datos no válidos.');
    const { results } = await db.prepare('SELECT pid, f FROM fotos WHERE pid IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(b.pids)).all();
    return responder({ fotos: Object.fromEntries(results.map(r => [r.pid, r.f])) });
  } catch (e) {
    if (e instanceof Fallo) return responder({ error: e.message }, e.estado);
    console.error(e); return responder({ error: 'Algo ha fallado.' }, 500);
  }
}
