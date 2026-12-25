// Desempate de la Comunidad de Madrid (Pedro, 25/12/2026: «el desempate es con el psicotécnico»). Se juega cuando el del Ayuntamiento (ranking.js: del sábado a
// las 20:00 al lunes a las 9:00), entre quienes tienen las mismas netas. 15 preguntas, las mismas para todos esa semana: cubos, series y piezas en 3D por
// turno (Cuadros y Texto van de cinco en cinco con mucho que leer). Aquí manda el servidor: da cada pregunta sin su solución, corrige y lleva el tiempo.
// shortcut: alguien puede haber visto alguna practicando en Test; si se nota, guardar una reserva como la del Ayuntamiento.
import { Fallo } from './persona.js';
import { porTemaDe, rankingBcm } from './test.js';
export const MINUTOS = 5, CUANTAS = 15, TIPOS = ['Cubos', 'Series', 'Piezas en 3D'];
const DURA = MINUTOS * 6e4, GRACIA = 2000, VIAJAN = ['id', 't', 'q', 'o', 'img', 'intro'];

async function idsDe(env, sem, fecha, ahora) {
  const lee = async () => JSON.parse((await env.DB.prepare('SELECT ids FROM bcm_desempate WHERE sem = ?1').bind(sem).first())?.ids || 'null');
  const ya = await lee(); if (ya) return ya;
  const { porTema } = await porTemaDe(env, fecha, ahora), G = TIPOS.map(t => (porTema.get(t) || []).slice().sort(() => Math.random() - 0.5).slice(0, CUANTAS / TIPOS.length));
  if (G.some(g => g.length < CUANTAS / TIPOS.length)) throw new Fallo(503, 'No hay preguntas suficientes para el desempate.');
  await env.DB.prepare('INSERT INTO bcm_desempate (sem, ids) VALUES (?1, ?2) ON CONFLICT DO NOTHING').bind(sem, JSON.stringify(G[0].flatMap((_, i) => G.map(g => g[i])))).run();
  return lee();   // dos personas a la vez: vale el primero
}

export async function atenderDesempateBcm(ruta, b, env, pid, { fecha, hora, ahora }) {
  const db = env.DB, min = new Date(ahora).getUTCMinutes(), sem = globalThis.Ranking.crear({ ahora: () => ({ key: fecha, hour: hora, min }) }).abierto();
  if (!sem) throw new Fallo(403, 'Ahora mismo no hay ningún desempate abierto.');
  const mio = () => db.prepare('SELECT * FROM bcm_des WHERE pid = ?1 AND sem = ?2').bind(pid, sem).first();
  const pregunta = async id => { const q = JSON.parse((await db.prepare('SELECT j FROM preguntas WHERE id = ?1').bind(id).first())?.j || 'null'); if (!q) throw new Fallo(404, 'No se encuentra la pregunta.'); return q; };
  const estado = async (r, ids, mas) => { const fin = !!r.fin || ahora > r.ini + DURA + GRACIA, q = fin ? null : await pregunta(ids[r.n]);
    return { n: r.n, total: ids.length, pts: r.pts, racha: r.racha, mejor: r.mejor, aciertos: r.aciertos, fallos: r.fallos, fin, queda: Math.max(0, r.ini + DURA - ahora), sig: q && Object.fromEntries(VIAJAN.filter(k => k in q).map(k => [k, q[k]])), ...mas }; };
  let r = await mio();
  if (ruta === '/desempate/empezar') {
    if (!r) {
      if (globalThis.Dia.dow(fecha) === 1 && hora === 8 && min >= 60 - MINUTOS - 1) throw new Fallo(409, 'Ya no da tiempo: el desempate tenía que estar terminado antes de las 9:00.');
      if (!globalThis.Ranking.empatados((await rankingBcm(db, fecha, ahora)).filas, sem, pid)) throw new Fallo(403, 'No tienes ningún desempate pendiente.');
      await idsDe(env, sem, fecha, ahora);   // antes de gastar el intento
      await db.prepare('INSERT INTO bcm_des (pid, sem, ini) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(pid, sem, ahora).run(); r = await mio();
    }
    return estado(r, await idsDe(env, sem, fecha, ahora));   // si se salió, sigue por donde iba con el tiempo que quede
  }
  if (ruta !== '/desempate/responder') throw new Fallo(404, 'no encontrado');
  if (!r) throw new Fallo(409, 'Aún no has empezado.');
  const ids = await idsDe(env, sem, fecha, ahora);
  if (r.fin || ahora > r.ini + DURA + GRACIA) return estado(r, ids);
  if (!Number.isInteger(b.o) || b.o < 0 || b.o > 3) throw new Fallo(400, 'Respuesta no válida.');
  if (b.n !== r.n) throw new Fallo(409, 'Esa pregunta ya está respondida.');
  // Los puntos, como los del Ayuntamiento: 10 por acierto, y cada tres seguidos suben hasta ×5.
  const { c } = await pregunta(ids[r.n]), ok = b.o === c, racha = ok ? r.racha + 1 : 0, n = r.n + 1;
  const x = await db.prepare('UPDATE bcm_des SET n = ?3, racha = ?4, mejor = MAX(mejor, ?4), pts = pts + ?5, aciertos = aciertos + ?6, fallos = fallos + ?7, fin = ?8 WHERE pid = ?1 AND sem = ?2 AND n = ?3 - 1')
    .bind(pid, sem, n, racha, ok ? 10 * Math.min(5, 1 + Math.floor(racha / 3)) : 0, ok ? 1 : 0, ok ? 0 : 1, n >= ids.length ? 1 : 0).run();
  if (!x.meta?.changes && x.changes !== 1) throw new Fallo(409, 'Esa pregunta ya está respondida.');
  return estado(await mio(), ids, { ok, c });
}
// Los de estas semanas, para el ranking. Con el tiempo agotado cuenta como jugado aunque se saliera a mitad.
export const jugados = async (db, semanas, ahora) => (await db.prepare('SELECT * FROM bcm_des WHERE sem IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(semanas)).all()).results
  .map(r => ({ pid: r.pid, sem: r.sem, des: { pts: r.pts, mejor: r.mejor, fallos: r.fallos, aciertos: r.aciertos, ini: r.ini, fin: !!r.fin || ahora > r.ini + DURA + GRACIA } }));
