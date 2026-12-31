// Responder una hora de Hoy y gastar en ella un comodín: la misma regla para las dos oposiciones (31/12/2026). Estaba escrita dos veces y se habían separado.
// T es lo de cada oposición: ids (las de hoy de esta persona, o nada) · pregunta(id) · mia(h): su entrada, si ya respondió · gasto(h): {t, x} · guarda(h, q, e) y
// gasta(h, t, x): ¿ha entrado? · conteo: la tabla de los porcentajes · permite(ruta, h, q, o): para poner pegas propias.
import { Fallo } from './persona.js';

// La pregunta de una hora: tiene que ser de hoy, estar abierta y existir.
export async function hueco(T, h, hora) {
  const Dia = globalThis.Dia, ids = await T.ids();
  if (!ids || !Dia.horas(ids).includes(h)) throw new Fallo(400, 'Esa hora no existe.');
  if (Dia.abre(h) > hora) throw new Fallo(403, 'Esa pregunta aún no ha salido.');
  const q = await T.pregunta(Dia.idDeHora(ids, h)); if (!q) throw new Fallo(404, 'No se encuentra la pregunta.');
  return q;
}
const deHoy = (b, fecha) => {
  if (!Number.isInteger(b.hora)) throw new Fallo(400, 'Falta la hora.');
  if (b.dia !== fecha) throw new Fallo(409, 'Este día ya ha terminado: la pregunta solo se podía responder ese día.');
};

// { e, q }, o { ya: true, e, q } si ya estaba respondida: entonces no hay que apuntar nada más en ningún sitio.
export async function responde(T, b, { db, fecha, hora, ahora }) {
  deHoy(b, fecha); const h = b.hora, o = b.o, q = await hueco(T, h, hora);
  await T.permite?.('/responder', h, q, o);
  if (!(o === null || Number.isInteger(o) && o >= 0 && o < (q.o4 ? 4 : q.o.length))) throw new Fallo(400, 'Respuesta no válida.');
  if (b.id != null && b.id !== q.id) throw new Fallo(409, 'Esta pregunta ha cambiado. Vuelve a abrirla.');   // otro dispositivo de una cuenta nueva, aún con las de todos
  const ya = await T.mia(h); if (ya) return { ya: true, e: ya, q };
  const e = globalThis.Dia.responder({}, fecha, h, { id: q.id, opcion: o, correcta: q.c, escudo: (await T.gasto(h))?.t === 'esc', sab: typeof b.sab === 'string' ? b.sab.slice(0, 30) : null, ahora });
  if (!await T.guarda(h, q, e)) return { ya: true, e: await T.mia(h), q };   // dos dispositivos a la vez: vale la primera
  if (o !== null) await db.prepare(`INSERT INTO ${T.conteo} (id, o${o}) VALUES (?1, 1) ON CONFLICT (id) DO UPDATE SET o${o} = o${o} + 1`).bind(q.id).run();   // o: ya comprobado, de 0 a 3
  return { e: await T.mia(h), q };
}

// Escudo o 50/50 en una hora aún sin responder, uno por hora. El 50/50 deja la buena y una falsa. Siempre se contesta lo guardado: dos tachadas distintas dirían cuál es la buena.
export async function comodin(T, b, { fecha, hora, opciones }) {
  if (!['esc', 'f50'].includes(b.t)) throw new Fallo(400, 'Datos no válidos.');
  deHoy(b, fecha); const h = b.hora, t = b.t, q = await hueco(T, h, hora);
  await T.permite?.('/comodin', h, q);
  if (await T.mia(h)) throw new Fallo(409, 'Esa pregunta ya está respondida.');
  let g = await T.gasto(h);
  if (!g) {
    await T.gasta(h, t, t === 'f50' ? [...Array(opciones).keys()].filter(v => v !== q.c).sort(() => Math.random() - 0.5).slice(0, opciones - 2) : null);
    g = await T.gasto(h); if (!g) throw new Fallo(403, 'No te quedan comodines de ese tipo.');
  }
  if (g.t !== t) throw new Fallo(409, 'En esa pregunta ya has usado un comodín.');
  return { t, ...(t === 'f50' && g.x && { x: g.x }) };
}
