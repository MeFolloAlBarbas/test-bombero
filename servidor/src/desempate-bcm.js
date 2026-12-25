// Desempate de la Comunidad de Madrid (Pedro, 25/12/2026: «con el psicotécnico», «de 1 minuto», «sencillos»). Se juega cuando el del Ayuntamiento (ranking.js: del
// sábado a las 20:00 al lunes a las 9:00), entre quienes tienen las mismas netas. Las preguntas (psico-facil.js) se inventan la primera vez que alguien empieza
// y son las mismas para todos esa semana. Van con su solución, como en el del Ayuntamiento, para que la pantalla conteste al toque; los puntos y el tiempo los pone
// el servidor con lo que se ha marcado, que llega tras cada respuesta: salirse a mitad no borra lo hecho.
import { Fallo } from './persona.js';
import { rankingBcm } from './test.js';
import { SEGUNDOS, generar, puntua } from '../../psico-facil.js';
const DURA = SEGUNDOS * 1000, GRACIA = 8000;   // lo que puede tardar en llegar la última

export async function atenderDesempateBcm(ruta, b, env, pid, { fecha, hora, ahora }) {
  const db = env.DB, min = new Date(ahora).getUTCMinutes(), sem = globalThis.Ranking.crear({ ahora: () => ({ key: fecha, hour: hora, min }) }).abierto();
  if (!sem) throw new Fallo(403, 'Ahora mismo no hay ningún desempate abierto.');
  const mio = () => db.prepare('SELECT * FROM bcm_des WHERE pid = ?1 AND sem = ?2').bind(pid, sem).first();
  const preguntas = async () => JSON.parse((await db.prepare('SELECT j FROM bcm_desempate WHERE sem = ?1').bind(sem).first())?.j || 'null');
  const estado = r => ({ a: JSON.parse(r.a), pts: r.pts, mejor: r.mejor, aciertos: r.aciertos, fallos: r.fallos, fin: !!r.fin || ahora > r.ini + DURA, queda: Math.max(0, r.ini + DURA - ahora) });
  let r = await mio();
  if (ruta === '/desempate/empezar') {
    if (!r) {
      if (globalThis.Dia.dow(fecha) === 1 && hora === 8 && min >= 58) throw new Fallo(409, 'Ya no da tiempo: el desempate tenía que estar terminado antes de las 9:00.');
      if (!globalThis.Ranking.empatados((await rankingBcm(db, fecha, ahora)).filas, sem, pid)) throw new Fallo(403, 'No tienes ningún desempate pendiente.');
      if (!await preguntas()) await db.prepare('INSERT INTO bcm_desempate (sem, j) VALUES (?1, ?2) ON CONFLICT DO NOTHING').bind(sem, JSON.stringify(generar())).run();   // dos a la vez: valen las primeras
      await db.prepare('INSERT INTO bcm_des (pid, sem, ini) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(pid, sem, ahora).run(); r = await mio();
    }
    const e = estado(r); return { ...e, ...(!e.fin && { qs: await preguntas() }) };
  }
  if (ruta !== '/desempate/va') throw new Fallo(404, 'no encontrado');
  if (!r) throw new Fallo(409, 'Aún no has empezado.');
  const ya = JSON.parse(r.a), qs = await preguntas(), a = b.a;
  if (!Array.isArray(a) || a.length > qs.length || a.some(o => !Number.isInteger(o) || o < 0 || o > 3)) throw new Fallo(400, 'Datos no válidos.');
  // Solo se añade: lo ya respondido no se cambia, y lo que llega fuera de tiempo o desordenado se ignora.
  if (!r.fin && ahora <= r.ini + DURA + GRACIA && a.length >= ya.length && ya.every((o, i) => o === a[i])) {
    const p = puntua(qs, a);
    await db.prepare('UPDATE bcm_des SET a = ?3, pts = ?4, mejor = ?5, aciertos = ?6, fallos = ?7, fin = ?8 WHERE pid = ?1 AND sem = ?2 AND fin = 0 AND json_array_length(a) <= ?9')
      .bind(pid, sem, JSON.stringify(a), p.pts, p.mejor, p.aciertos, p.fallos, b.fin || a.length === qs.length ? 1 : 0, a.length).run();
    r = await mio();
  }
  return estado(r);
}
// Los de estas semanas, para el ranking. Con el tiempo agotado cuenta como jugado aunque se saliera a mitad.
export const jugados = async (db, semanas, ahora) => (await db.prepare('SELECT * FROM bcm_des WHERE sem IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(semanas)).all()).results
  .map(r => ({ pid: r.pid, sem: r.sem, des: { pts: r.pts, mejor: r.mejor, fallos: r.fallos, aciertos: r.aciertos, ini: r.ini, fin: !!r.fin || ahora > r.ini + DURA } }));
