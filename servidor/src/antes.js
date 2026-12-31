// «Antes que nadie» (Pedro, 31/12/2026): las tarjetas que ya le han salido, o le pueden salir mañana, a quien va más adelantado de los que pagan, para que él las
// mire antes. Solo el dueño. GET /mazos/antes → {tarjetas: [[mazo, id, fecha del último cambio, versión]]}, en el orden en que salen. POST {sk, id, v}: vista en esa versión.
import { Fallo } from './persona.js';
import { ordenComun } from '../../monkey/rondas.js';
import { TOPE } from './mazos.js';

export async function antes(db, leer, { opo, vista, ahora }) {
  if (vista) {
    const { sk, id, v } = vista;
    if (!/^[0-9a-f]{20}$/.test(sk || '') || !/^\d{1,20}$/.test(id || '') || typeof v !== 'string' || v.length > 20) throw new Fallo(400, 'Datos no válidos.');
    await db.prepare('INSERT INTO maz_vistas (mazo, id, v, t) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (mazo, id) DO UPDATE SET v = ?3, t = ?4').bind(sk, id, v, ahora).run();
    return { ok: true };
  }
  // Las extensiones no se le ofrecen a quien compra.
  const L = (await leer('mazos.json')).filter(m => m.p && Math.floor(m.p) % 2 === 0 && (m.opo || '') === opo);
  // El más adelantado, en total y en cada mazo. A quien se los ha dado el administrador no se le pone orden: no cuenta.
  const { results } = await db.prepare(`WITH e AS (SELECT pid, mazo, SUM(json_array_length(ids)) AS n FROM maz_entregas
    WHERE mazo IN (SELECT value FROM json_each(?1)) AND pid NOT IN (SELECT pid FROM maz_duenos) AND pid NOT IN (SELECT pid FROM maz_acceso) GROUP BY pid, mazo)
    SELECT mazo, MAX(n) AS n, (SELECT MAX(t) FROM (SELECT SUM(n) AS t FROM e GROUP BY pid)) AS total FROM e GROUP BY mazo`).bind(JSON.stringify(L.map(m => m.sk))).all();
  const orden = ordenComun(L.map(m => ({ id: m.sk, nombre: m.mazo, p: m.p, nuevo: m.nuevo, quedan: m.o })), (results[0]?.total || 0) + TOPE), van = new Map();
  for (const sk of orden) van.set(sk, (van.get(sk) || 0) + 1);
  for (const r of results) for (let n = van.get(r.mazo) || 0; n < r.n; n++) { orden.push(r.mazo); van.set(r.mazo, n + 1); }   // quien se ha centrado en un solo mazo
  const de = new Map(await Promise.all([...van.keys()].map(async sk => { const [ids, cambios] = await Promise.all([leer(sk + '/orden.json'), leer(sk + '/cambiadas.json')]); return [sk, { ids, cambios, i: 0 }]; })));
  const vistas = new Map((await db.prepare('SELECT mazo, id, v FROM maz_vistas').all()).results.map(r => [r.mazo + r.id, r.v]));
  return { tarjetas: orden.flatMap(sk => { const m = de.get(sk), id = m.ids[m.i++]; if (!id) return []; const [fecha, v] = m.cambios[id] || ['', '']; return vistas.get(sk + id) === v ? [] : [[sk, id, fecha, v]]; }) };
}
