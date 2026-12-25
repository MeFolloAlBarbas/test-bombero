// Invitaciones (Pedro, 23/12/2026): quien traiga a más gente antes del primer Open gana un mes de Test y Tarjetas. Un solo ganador, sin azar y gratis.
// Cuenta quien entra con el enlace de alguien (/open?i=CÓDIGO), crea su cuenta con Google y responde al menos una pregunta del día antes del Open.
// GET /invitar?yo= → {fin, codigo, n, esperan, puesto} · POST /invitar {yo, codigo}: quién le invitó, al estrenar la cuenta · GET /invitar/lista: el administrador.
import '../../dia.js';
import { Fallo, quien, doc } from './persona.js';
import { esDueno } from './acceso.js';
import { hora } from './open.js';
const Dia = globalThis.Dia, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const fin = () => hora(Dia.PRIMER_OPEN, Dia.OPEN.abre);   // función: open.js e index.js se cargan en círculo
export const nuevoCodigo = () => [...crypto.getRandomValues(new Uint8Array(7))].map(x => ABC[x % 32]).join('');

// Apunta en ok cuándo respondió por primera vez cada invitado que faltaba. Los ya apuntados no se vuelven a leer. Solo desde el día antes de la invitación, como al
// apuntarla: lo de antes puede venir del dispositivo (/dia/historia), con la fecha que quiera.
const alDia = db => { const suya = 'FROM dia_resp WHERE pid = invitados.pid AND t >= invitados.t - 864e5'; return db.prepare(`UPDATE invitados SET ok = (SELECT MIN(t) ${suya}) WHERE ok IS NULL AND EXISTS (SELECT 1 ${suya})`).run(); };
// De más a menos; a igualdad, quien llegó antes a esa cifra. El dueño no compite. Se guarda un minuto en memoria.
let guardada = {};
async function tabla(db, ahora) {
  if (guardada.db !== db || !(ahora - guardada.t < 6e4)) {
    await alDia(db);
    guardada = { db, t: ahora, L: (await db.prepare('SELECT de, COUNT(*) AS n, MAX(ok) AS ult FROM invitados WHERE ok < ?1 AND de NOT IN (SELECT pid FROM maz_duenos) GROUP BY de ORDER BY n DESC, ult').bind(fin()).all()).results };
  }
  return guardada.L;
}

export async function atenderInvitar(req, env, { ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/invitar'.length), db = env.DB;
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > 1000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const y = await quien(req, env, req.method === 'POST' ? b.yo : url.searchParams.get('yo'), ahora);

    if (req.method === 'POST' && ruta === '') {
      if (ahora >= fin()) throw new Fallo(409, 'Las invitaciones ya se han cerrado.');
      const de = typeof b.codigo === 'string' && /^[A-Z2-9]{7}$/.test(b.codigo) && (await db.prepare('SELECT pid FROM inv_codigos WHERE codigo = ?1').bind(b.codigo).first())?.pid;
      if (!de || de === y.pid) throw new Fallo(400, 'Esa invitación no vale.');
      if ((await doc(`duenos/${y.pid}`, y.sesion))?.uid !== y.uid) throw new Fallo(403, 'Solo cuentan las cuentas de Google.');
      // Cuenta nueva: nada respondido hace más de un día (si el registro no llegó a la primera, se reintenta al volver a abrir la web).
      if (await db.prepare('SELECT 1 AS si FROM dia_resp WHERE pid = ?1 AND t < ?2 LIMIT 1').bind(y.pid, ahora - 864e5).first()) throw new Fallo(409, 'Esa cuenta ya existía.');
      await db.prepare('INSERT INTO invitados (pid, de, t) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(y.pid, de, ahora).run();
      return responder({ ok: true });
    }
    if (req.method !== 'GET') throw new Fallo(404, 'no encontrado');
    // Para revisarlo antes de dar el premio: a quién ha traído cada uno y cuánto ha respondido cada invitado.
    if (ruta === '/lista') {
      if (!await esDueno(db, y)) throw new Fallo(403, 'Solo para el administrador.');
      await alDia(db);
      const r = (await db.prepare(`SELECT i.de, i.t, i.ok, (SELECT COUNT(*) FROM dia_resp WHERE pid = i.pid) AS resp, (SELECT nombre FROM com_gente WHERE pid = i.pid ORDER BY t DESC LIMIT 1) AS nombre,
        (SELECT nombre FROM com_gente WHERE pid = i.de ORDER BY t DESC LIMIT 1) AS quien FROM invitados i ORDER BY i.t`).all()).results, orden = (await tabla(db, ahora)).map(x => x.de), G = new Map();
      for (const x of r) { if (!G.has(x.de)) G.set(x.de, { nombre: x.quien || 'Sin nombre', n: 0, gente: [] }); const g = G.get(x.de), cuenta = x.ok != null && x.ok < fin(); g.n += cuenta; g.gente.push({ nombre: x.nombre || 'Sin nombre', t: x.t, resp: x.resp, cuenta }); }
      const lugar = de => (orden.indexOf(de) + 1) || 1e9;
      return responder({ lista: [...G].sort((a, b) => lugar(a[0]) - lugar(b[0]) || b[1].n - a[1].n).map(x => x[1]) });
    }
    if (ruta !== '') throw new Fallo(404, 'no encontrado');
    const mio = async () => (await db.prepare('SELECT codigo FROM inv_codigos WHERE pid = ?1').bind(y.pid).first())?.codigo;
    let codigo = await mio();
    if (!codigo) { await db.prepare('INSERT INTO inv_codigos (pid, codigo) VALUES (?1, ?2) ON CONFLICT DO NOTHING').bind(y.pid, nuevoCodigo()).run(); codigo = await mio(); }
    const L = await tabla(db, ahora), k = L.findIndex(x => x.de === y.pid);
    const { esperan } = await db.prepare('SELECT COUNT(*) AS esperan FROM invitados WHERE de = ?1 AND ok IS NULL').bind(y.pid).first();
    return responder({ fin: fin(), codigo, n: k < 0 ? 0 : L[k].n, esperan, puesto: k < 0 ? null : k + 1 });
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Las invitaciones no responden ahora.' }, e.estado || 500);
  }
}
