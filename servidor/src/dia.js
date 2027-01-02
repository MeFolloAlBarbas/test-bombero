// Pregunta del día corregida en el servidor (19/12/2026). /datos ya no lleva la respuesta ni la explicación de las preguntas de hoy:
// se dan al responder, una sola vez por hora y persona. La tirada y los comodines que tocan los puntos (escudo y 50/50) también van aquí.
// El chulito no cambia puntos: sigue en Firestore.
import { Fallo, quien, esAdmin, semanasRk, sinCuenta } from './persona.js';
import { semana } from './semana.js';
import { buzon, gastaChulito } from './buzon.js';
import { atenderHoyBcm, sinCuentaBcm } from './hoy-bcm.js';
import { BIENVENIDA, GANCHO } from './demo.js';
import { apuntaAparato, apuntaDia } from './limpio.js';
import { hueco, responde, comodin } from './respuesta.js';
// Lo único que viaja de una pregunta de Hoy sin responder. Es una lista de lo permitido: un dato nuevo del repo de datos no sale hasta apuntarlo aquí (31/12/2026).
const ANTES = ['id', 't', 'd', 'q', 'o', 'o4', 'img', 'iv', 'fuera'];
export const sinResponder = q => Object.fromEntries(ANTES.filter(k => k in q).map(k => [k, q[k]]));
const SOLUCION = ['c', 'que', 'porque', 'ojo', 'rec', 'ta', 'fallo', 'te', 'oj', 'est', 'cv', 'f', 'tq'];   // lo que llega al responderla
const PREMIO = { manc: 'esc', ext: 'f50' };   // resultado de la tirada → comodín que toca los puntos
const PRIMER_DIA = '2026-11-20';
export { BIENVENIDA };
export const CORTE = '2026-12-21';   // desde este día cada respuesta se guarda aquí al darla; lo de antes llega una vez por /dia/historia

// El resultado de la tirada de cada día depende solo de la persona y la fecha (la misma fórmula que tiradaRes en index.html).
export async function tirada(pid, dia) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pid + '|' + dia + '|tirada'));
  const v = new DataView(b).getUint32(0) / 4294967296;
  return v < 0.05 ? 'manc' : v < 0.10 ? 'ext' : v < 0.15 ? 'chulito' : 'none';
}
// te[2]: el texto del temario de las de bienvenida se abre siempre, como en la demo.
const abreTexto = q => { if (q.te && (q.id === GANCHO || BIENVENIDA.includes(q.id))) q.te[2] = 1; return q; };
export const sol = q => abreTexto(q) && Object.fromEntries(SOLUCION.filter(k => k in q).map(k => [k, q[k]]));
// Cuándo se dio una respuesta de antes: la hora que diga el dispositivo, si es de ese día. No vale otra.
const cuando = (t, dia) => { const de = Date.parse(dia + 'T00:00:00Z') - 2 * 36e5; return Number.isFinite(t) && t >= de && t < de + 864e5 ? t : de + 14 * 36e5; };
const entrada = r => ({ id: r.id, a: r.a, t: r.t, ...(r.wa != null && { wa: r.wa }), ...(r.esc && { esc: 1 }), ...(r.sab && { sab: r.sab }) });

// Las de bienvenida ya abiertas, para quien aún no tiene cuenta (24/12/2026): con su solución, porque se corrigen en el navegador. Son las mismas para
// todos y no son las del día, así que verlas aquí no da ninguna respuesta de las que cuentan para los demás. Se leen una vez por hora.
let sueltas = { clave: '' };
async function sinCuentaHoy(db, fecha, hora) {
  const clave = fecha + '|' + hora; if (sueltas.clave === clave && sueltas.db === db) return sueltas.x;
  // En domingo y los dos días del Open no hay preguntas para todos, pero quien es nuevo tiene las suyas (Pedro, 27/12).
  const hay = globalThis.Dia.descanso(fecha) || await db.prepare('SELECT 1 AS si FROM plan WHERE fecha = ?1').bind(fecha).first(), ids = BIENVENIDA.map((id, i) => (globalThis.Dia.abre(globalThis.Dia.HORAS[i]) <= hora ? id : null)), ya = ids.filter(x => x != null);
  const banco = hay && ya.length ? (await db.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ya)).all()).results.map(x => abreTexto(JSON.parse(x.j))) : [];
  sueltas = { clave, db, x: { hoy: fecha, nuevo: hay ? { dia: fecha, ids, banco } : null } }; return sueltas.x;
}

// La pregunta suelta de quien llega desde el Temario: entera, con su solución, a cualquier hora. Se lee una vez por hora.
let gancho = {};
async function preguntaGancho(db, clave) {
  if (gancho.clave !== clave || gancho.db !== db) { const j = (await db.prepare('SELECT j FROM preguntas WHERE id = ?1').bind(GANCHO).first())?.j; if (!j) throw new Fallo(404, 'No se encuentra la pregunta.'); gancho = { clave, db, x: { q: abreTexto(JSON.parse(j)) } }; }
  return gancho.x;
}

// Intervención de las 20:00 (24/12/2026): cuatro decisiones con dibujos en vez de una pregunta (q.iv). Solo cuenta como acierto si las cuatro están bien. Se guardan
// una a una: la solución y el dibujo de cada una salen de aquí después de contestarla. `escenas`: n 0-15, los dibujos (cada cuatro, el del enunciado y los de las
// tres opciones), y n 16, los textos; todo en gzip y base64. Los carga el repo de datos, solo los de los días del calendario.
async function escenas(db, id, ns) {
  const r = (await db.prepare('SELECT n, j FROM escenas WHERE id = ?1 AND n IN (SELECT value FROM json_each(?2))').bind(id, JSON.stringify(ns)).all()).results;
  if (r.length !== ns.length) throw new Fallo(404, 'No se encuentra la intervención.');
  const abre = j => new Response(new Blob([Uint8Array.from(atob(j), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  return new Map(await Promise.all(r.map(async x => [x.n, await abre(x.j)])));
}

// Lo que se manda tras cada decisión. A: las tomadas; n: la que se acaba de contestar, si hay.
async function decision(db, id, T, A, n) {
  const s = A.length, r = {}, E = await escenas(db, id, [...(n != null ? [4 * n + 1 + A[n]] : []), ...(s < 4 ? [4 * s] : [])]);
  if (n != null) { const { c, x, y, f } = T[n]; r.hecha = { o: A[n], c, x, y, f, dib: E.get(4 * n + 1 + A[n]) }; }
  if (s < 4) r.sig = { n: s, a: T[s].a, o: T[s].o, dib: E.get(4 * s) };
  return { ...r, bien: A.map((a, i) => a === T[i].c) };
}

// persona: solo la pone widget.js, que ya ha comprobado su llave; las demás peticiones pasan siempre por quien().
export async function atenderDia(req, env, { fecha, hora, ahora, responder, persona }) {
  const Dia = globalThis.Dia;   // dia.js de la web, que carga index.js
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/dia'.length), db = env.DB;
    if (req.method === 'GET' && ruta === '/invitado') return responder(await (url.searchParams.get('opo') === 'bcm' ? sinCuentaBcm(env, fecha, hora) : sinCuentaHoy(db, fecha, hora)));
    if (req.method === 'GET' && ruta === '/gancho') return responder(await preguntaGancho(db, fecha + '|' + hora));
    // Sin cuenta: los cinco primeros de la semana, solo netas y respuestas.
    if (req.method === 'GET' && ruta === '/asoma') {
      const m = Dia.lunes(fecha), L = (await semana(db, m, fecha, ahora, fetch, 50)).docs.map(d => d.w[m]).sort((x, y) => y.neta - x.neta || y.resp - x.resp).slice(0, 5);
      return responder({ filas: L.map(({ neta, resp }) => ({ neta, resp })) });
    }
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > (ruta === '/historia' ? 300000 : 20000)) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    // La intervención de bienvenida, sin cuenta: no se guarda nada; el navegador manda las decisiones tomadas hasta ahora, y la última es la nueva.
    if (req.method === 'POST' && ruta === '/suelta') {
      const A = b.a;
      if (!Array.isArray(A) || A.length > 4 || !A.every(o => [0, 1, 2].includes(o))) throw new Fallo(400, 'Datos no válidos.');
      const q = (await sinCuentaHoy(db, fecha, hora)).nuevo?.banco.find(q => q.id === b.id);
      if (b.dia !== fecha || !q?.iv) throw new Fallo(409, 'Esta pregunta ha cambiado. Vuelve a abrirla.');
      const r = await decision(db, q.id, (await escenas(db, q.id, [16])).get(16), A, b.nueva && A.length ? A.length - 1 : null);
      return responder({ ...r, ...(A.length === 4 && { e: { id: q.id, a: r.bien.every(Boolean) ? 0 : 1, t: ahora }, sol: sol(q) }) });
    }
    const y = persona || await quien(req, env, req.method === 'POST' ? b.yo : url.searchParams.get('yo'), ahora), pid = y.pid;
    if ((req.method === 'POST' ? b.opo : url.searchParams.get('opo')) === 'bcm') return responder(await atenderHoyBcm(ruta, req.method, b, env, y, { fecha, hora, ahora }));
    // Cuántos aciertan y fallan cada pregunta de una semana, sin decir quién. Las de hoy, solo al administrador: dirían cuál es la buena.
    if (req.method === 'GET' && ruta === '/resumen') {
      const m = url.searchParams.get('m') || ''; if (!/^20\d\d-\d\d-\d\d$/.test(m) || Dia.lunes(m) !== m) throw new Fallo(400, 'Semana no válida.');
      const hasta = url.searchParams.get('hoy') && await esAdmin(y) ? fecha : Dia.keyOf(Dia.parse(fecha) - 864e5), dom = Dia.keyOf(Dia.parse(m) + 6 * 864e5);   // el domingo solo responde quien es nuevo, y cuenta en esa semana (Pedro, 27/12)
      return responder({ st: (await semana(db, m, hasta < dom ? hasta : dom, ahora, fetch, -1, hasta === fecha ? 6e4 : 36e5)).st });   // el Panel, al momento
    }
    const pregunta = async id => JSON.parse((await db.prepare('SELECT j FROM preguntas WHERE id = ?1').bind(id).first())?.j || 'null');
    const conteo = async id => { const x = await db.prepare('SELECT o0, o1, o2, o3 FROM dia_conteo WHERE id = ?1').bind(id).first(); return x ? [x.o0, x.o1, x.o2, x.o3] : [0, 0, 0, 0]; };
    const estreno = async () => (await db.prepare('SELECT dia FROM dia_nuevo WHERE pid = ?1').bind(pid).first())?.dia;
    // Las de bienvenida, como /datos: solo las horas abiertas y sin solución. Antes de su día, todas cerradas. Pasado, null.
    async function bienvenida(dia) {
      if (!dia || dia < fecha) return null;
      const ids = BIENVENIDA.map((id, i) => (dia === fecha && Dia.abre(Dia.HORAS[i]) <= hora ? id : null)), ya = ids.filter(x => x != null);
      const banco = ya.length ? (await db.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ya)).all()).results.map(x => sinResponder(JSON.parse(x.j))) : [];
      return { dia, ids, banco };
    }
    const k = h => `${fecha}-${h}`;
    const mia = h => db.prepare('SELECT * FROM dia_resp WHERE pid = ?1 AND dia = ?2 AND hora = ?3').bind(pid, fecha, h).first();
    const OPO = {   // lo propio del Ayuntamiento al responder (respuesta.js)
      ids: async () => { const fila = await db.prepare('SELECT ids FROM plan WHERE fecha = ?1').bind(fecha).first(); return await estreno() === fecha ? BIENVENIDA : fila && JSON.parse(fila.ids); },
      pregunta, conteo: 'dia_conteo',
      mia: async h => { const r = await mia(h); return r && entrada(r); },
      gasto: async h => { const g = await db.prepare('SELECT t, x FROM dia_gasto WHERE pid = ?1 AND k = ?2').bind(pid, k(h)).first(); return g && { t: g.t, x: g.x && JSON.parse(g.x) }; },
      guarda: async (h, q, e) => !!(await db.prepare('INSERT INTO dia_resp (pid, dia, hora, id, a, wa, esc, sab, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT DO NOTHING')
        .bind(pid, fecha, h, q.id, e.a, e.wa ?? null, e.esc ? 1 : 0, e.sab ?? null, e.t).run()).meta?.changes,
      // Se cuentan y se gasta en una sola orden: a la vez en dos preguntas, uno ganado valía dos veces.
      gasta: (h, t, x) => db.prepare(`INSERT INTO dia_gasto (pid, k, t, x) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT COUNT(*) FROM dia_tir WHERE pid = ?1 AND r = ?5) > (SELECT COUNT(*) FROM dia_gasto WHERE pid = ?1 AND t = ?3)
        ON CONFLICT DO NOTHING`).bind(pid, k(h), t, x && JSON.stringify(x), Object.keys(PREMIO).find(r => PREMIO[r] === t)).run(),
      async permite(que, h, q, o) {
        if (!q.iv) return;
        if (que === '/comodin') throw new Fallo(409, 'En la intervención no valen comodines.');
        if (o !== null || await db.prepare('SELECT 1 AS si FROM dia_pasos WHERE pid = ?1 AND dia = ?2 AND hora = ?3 LIMIT 1').bind(pid, fecha, h).first()) throw new Fallo(409, o === null ? 'Ya la has empezado: no se puede dejar en blanco.' : 'Recarga la página para ver la intervención.');   // la web de antes la enseñaría como una pregunta normal
      },
    };

    // Lo de hoy de esta persona: sus respuestas con su solución (para sus otros dispositivos) y los 50/50 gastados.
    if (req.method === 'GET' && ruta === '') {
      const [r, g, dn] = await Promise.all([db.prepare('SELECT * FROM dia_resp WHERE pid = ?1 AND dia = ?2').bind(pid, fecha).all(), db.prepare("SELECT k, x FROM dia_gasto WHERE pid = ?1 AND k LIKE ?2 AND t = 'f50'").bind(pid, fecha + '-%').all(), estreno()]), [nuevo, buz] = await Promise.all([bienvenida(dn), buzon(db, pid, ahora)]);
      const e = {}, s = {};
      for (const x of r.results) { e[x.hora] = entrada(x); const q = await pregunta(x.id); if (q) s[x.id] = sol(q); }
      return responder({ hoy: fecha, e, sol: s, tach: Object.fromEntries(g.results.map(x => [x.k, JSON.parse(x.x)])), ...(nuevo && { nuevo }), buz });
    }
    // Las preguntas pasadas que respondió esta persona, enteras (20/12: /datos ya solo lleva las de hoy). `desde`: el día que ya tiene el
    // dispositivo, para no repetir; `c`: la última corrección que conoce: vuelven las suyas corregidas después.
    if (req.method === 'GET' && ruta === '/mias') {
      const desde = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('desde') || '') ? url.searchParams.get('desde') : '';
      const c = /^\d{1,9}$/.test(url.searchParams.get('c') || '') ? +url.searchParams.get('c') : null;
      const ultima = await db.prepare('SELECT MAX(n) AS n FROM correcciones').first();
      const [nuevas, corregidas] = await Promise.all([
        db.prepare('SELECT DISTINCT id FROM dia_resp WHERE pid = ?1 AND dia >= ?2 AND dia < ?3').bind(pid, desde, fecha).all(),
        // Por cada respuesta suya se mira en el índice si se ha corregido: lee el doble de sus respuestas, aunque se corrijan miles. Con un JOIN (22/12) eran 604.000 filas por dispositivo y D1 cortó el servidor.
        c == null || c >= (ultima?.n || 0) ? { results: [] } : db.prepare('SELECT DISTINCT id FROM dia_resp WHERE pid = ?1 AND dia < ?2 AND EXISTS (SELECT 1 FROM correcciones c WHERE c.id = dia_resp.id AND c.n > ?3)').bind(pid, fecha, c).all()]);
      const ids = [...new Set([...nuevas.results, ...corregidas.results].map(x => x.id))];
      const banco = ids.length ? (await db.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)).all()).results.map(x => JSON.parse(x.j)) : [];
      return responder({ hasta: fecha, c: ultima?.n || 0, banco });
    }
    // Cuántos han marcado cada opción: solo de una ya respondida o de un día pasado.
    if (req.method === 'GET' && ruta === '/votos') {
      const id = +url.searchParams.get('id'); if (!Number.isInteger(id)) throw new Fallo(400, 'Datos no válidos.');
      if (!await db.prepare('SELECT 1 AS si FROM dia_resp WHERE pid = ?1 AND id = ?2 LIMIT 1').bind(pid, id).first()) {
        const van = (await db.prepare('SELECT ids FROM plan WHERE fecha >= ?1').bind(fecha).all()).results.flatMap(x => JSON.parse(x.ids));
        if (BIENVENIDA.includes(id) || van.includes(id) || !await db.prepare('SELECT 1 AS si FROM plan p, json_each(p.ids) i WHERE i.value = ?1 LIMIT 1').bind(id).first()) throw new Fallo(403, 'Respóndela primero.');
      }
      return responder({ v: await conteo(id) });
    }
    if (req.method !== 'POST') throw new Fallo(404, 'no encontrado');

    // Cuenta que aún no ha respondido ninguna: su primer día es hoy o, si hoy no hay preguntas, el siguiente que tenga. Si lo deja pasar en blanco, vuelve a
    // serlo el día que entre (26/12). Quien ya ha respondido alguna no es nuevo. '0': ya las hizo sin cuenta otro día.
    if (ruta === '/estreno') {
      const suyo = await estreno();
      if (suyo !== '0' && !(suyo >= fecha) && !await db.prepare('SELECT 1 AS si FROM dia_resp WHERE pid = ?1 LIMIT 1').bind(pid).first()) {
        // b.dia y b.resp ({hora: opción o null}): lo que respondió sin cuenta (24/12). De hoy, cuenta como si la tuviera. De otro día no cuenta, y ya no le
        // vuelven a salir las de bienvenida: las conoce.
        const d = await db.prepare('SELECT MIN(fecha) AS f FROM plan WHERE fecha >= ?1').bind(fecha).first(), antes = typeof b.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.dia) && b.dia < fecha;
        const primero = Dia.descanso(fecha) ? fecha : d?.f;   // en domingo y los dos días del Open, también hoy
        const R = b.dia === fecha && primero === fecha && b.resp && typeof b.resp === 'object' ? b.resp : {}, ops = [];
        if (antes || primero) ops.push(db.prepare('INSERT INTO dia_nuevo (pid, dia) VALUES (?1, ?2) ON CONFLICT (pid) DO UPDATE SET dia = excluded.dia').bind(pid, antes ? '0' : primero));
        Dia.HORAS.forEach((h, i) => { const o = R[h]; if (Object.hasOwn(R, h) && Dia.abre(h) <= hora && (o === null || [0, 1, 2].includes(o))) ops.push(db.prepare('INSERT INTO dia_resp (pid, dia, hora, id, a, esc, t) VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6) ON CONFLICT DO NOTHING').bind(pid, fecha, h, BIENVENIDA[i], o, ahora)); });
        for (const t of ['demos', 'test_duelo']) ops.push(db.prepare(`UPDATE OR IGNORE ${t} SET pid = ?1 WHERE pid = ?2`).bind(pid, sinCuenta(y.uid)));   // las demos que probó sin cuenta (en el Panel, la misma persona) y sus fallos, para el duelo
        await db.batch(ops);
      }
      return responder({ nuevo: await bienvenida(await estreno()) });
    }

    if (ruta === '/tirada') {
      if (Dia.descanso(fecha) || hora < 8) throw new Fallo(403, 'Aún no se puede tirar.');
      const r = await tirada(pid, fecha);
      await db.prepare('INSERT INTO dia_tir (pid, dia, r) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(pid, fecha, r).run();
      return responder({ dia: fecha, r });
    }

    if (ruta === '/responder') {
      const { ya, e, q } = await responde(OPO, b, { db, fecha, hora, ahora });
      if (ya) return responder({ ya, e, sol: sol(q) });
      await Promise.all([gastaChulito(db, pid, b.chu, q, e, ahora), apuntaAparato(db, pid, b.ap, ahora), apuntaDia(db, pid, fecha, b.hora, b.f)]);
      return responder({ e, sol: sol(q), v: await conteo(q.id) });
    }

    // Una decisión de la intervención: sin `o`, por dónde va. Con el primer fallo ya queda respondida (fallada), para que dejarla a medias no la salve; se puede acabar igual.
    if (ruta === '/paso') {
      const h = b.hora, o = b.o ?? null;
      if (!Number.isInteger(h) || !(o === null || [0, 1, 2].includes(o))) throw new Fallo(400, 'Datos no válidos.');
      if (b.dia !== fecha) throw new Fallo(409, 'Este día ya ha terminado: la pregunta solo se podía responder ese día.');
      const q = await hueco(OPO, h, hora); if (!q.iv || b.id !== q.id) throw new Fallo(409, 'Esta pregunta ha cambiado. Vuelve a abrirla.');
      const dados = async () => (await db.prepare('SELECT n, a FROM dia_pasos WHERE pid = ?1 AND dia = ?2 AND hora = ?3 ORDER BY n').bind(pid, fecha, h).all()).results.map(x => x.a);
      const ya = await mia(h); let A = await dados();
      if (ya && (ya.a === null || A.length === 4)) return responder({ ya: true, e: entrada(ya), sol: sol(q) });
      const T = (await escenas(db, q.id, [16])).get(16), n = A.length, r = {};
      if (o !== null) {
        if (!Number.isInteger(b.n) || b.n < 0 || b.n > n) throw new Fallo(409, 'Esta pregunta ha cambiado. Vuelve a abrirla.');
        // Ya tomada (25/12: se guardó, pero la respuesta no llegó al móvil, o se tomó en otro dispositivo): no cambia, y se enseña la que vale.
        if (b.n === n) await db.prepare('INSERT INTO dia_pasos (pid, dia, hora, n, a) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO NOTHING').bind(pid, fecha, h, n, o).run();
        A = await dados();
        const mal = A.some((a, i) => a !== T[i].c);
        if (mal || A.length === 4) {
          await db.prepare('INSERT INTO dia_resp (pid, dia, hora, id, a, esc, t) VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6) ON CONFLICT DO NOTHING').bind(pid, fecha, h, q.id, mal ? 1 : 0, ahora).run();
          r.e = entrada(await mia(h)); r.sol = sol(q);
        }
      }
      return responder({ ...r, ...await decision(db, q.id, T, A, o !== null ? b.n : null) });
    }

    // Quedan los ganados en la tirada menos los gastados. n: 4 si es la pregunta saboteada, que tiene cuatro opciones.
    if (ruta === '/comodin') return responder(await comodin(OPO, b, { fecha, hora, opciones: b.n === 4 ? 4 : 3 }));

    // Una sola vez por persona (19/12): lo que su dispositivo tenía de antes de que el servidor llevara esto. Las tiradas se comprueban con su
    // fórmula; los gastos y las respuestas de esta semana se aceptan como vienen (antes no se podían comprobar en ningún sitio).
    if (ruta === '/traspaso') {
      if (await db.prepare('SELECT 1 AS si FROM dia_traspaso WHERE pid = ?1').bind(pid).first()) return responder({ ok: true, ya: true });
      const tir = b.tir && typeof b.tir === 'object' ? b.tir : {}, gasto = b.gasto && typeof b.gasto === 'object' ? b.gasto : {}, daily = b.daily && typeof b.daily === 'object' ? b.daily : {};
      const fechaOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= PRIMER_DIA && d < CORTE && d <= fecha;   // desde CORTE ya está todo aquí: aceptarlo dejaba apuntarse días y comodines no jugados
      const ops = [];
      for (const d of Object.keys(tir).slice(0, 400)) if (fechaOk(d) && tir[d] === await tirada(pid, d)) ops.push(db.prepare('INSERT INTO dia_tir (pid, dia, r) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(pid, d, tir[d]));
      for (const g of Object.keys(gasto).slice(0, 400)) { const m = /^(esc|f50)-(\d{4}-\d{2}-\d{2})-(\d{1,2})$/.exec(g); if (m && fechaOk(m[2])) ops.push(db.prepare('INSERT INTO dia_gasto (pid, k, t, x) VALUES (?1, ?2, ?3, NULL) ON CONFLICT DO NOTHING').bind(pid, `${m[2]}-${m[3]}`, m[1])); }
      const lun = Dia.lunes(fecha), planes = new Map((await db.prepare('SELECT fecha, ids FROM plan WHERE fecha >= ?1 AND fecha <= ?2').bind(lun, fecha).all()).results.map(r => [r.fecha, JSON.parse(r.ids)]));
      for (const d of Object.keys(daily)) {
        const ids = planes.get(d); if (!ids || d >= CORTE || !daily[d] || typeof daily[d] !== 'object') continue;
        for (const hs of Object.keys(daily[d])) {
          const h = +hs, e = daily[d][hs];
          if (!Dia.horas(ids).includes(h) || (d === fecha && Dia.abre(h) > hora) || !e || String(e.id) !== String(Dia.idDeHora(ids, h))) continue;
          const opc = v => (v === null || v === undefined ? null : Number.isInteger(v) && v >= 0 && v <= 3 ? v : undefined), a = opc(e.a), wa = opc(e.wa);
          if (a === undefined || wa === undefined) continue;
          ops.push(db.prepare('INSERT INTO dia_resp (pid, dia, hora, id, a, wa, esc, sab, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT DO NOTHING')
            .bind(pid, d, h, Dia.idDeHora(ids, h), a, wa, e.esc ? 1 : 0, typeof e.sab === 'string' ? e.sab.slice(0, 30) : null, cuando(e.t, d)));
        }
      }
      ops.push(db.prepare('INSERT INTO dia_traspaso (pid, t) VALUES (?1, ?2) ON CONFLICT DO NOTHING').bind(pid, ahora));
      await db.batch(ops);
      return responder({ ok: true });
    }
    // Una sola vez por persona (20/12): sus respuestas de antes de CORTE, para que /dia/mias tenga sus preguntas pasadas (Fallos en otro dispositivo).
    // Solo de las semanas en las que ya está en el ranking: un perfil recién hecho no puede pedir preguntas que nunca vio.
    if (ruta === '/historia') {
      if (await db.prepare('SELECT 1 AS si FROM dia_historia WHERE pid = ?1').bind(pid).first()) return responder({ ok: true, ya: true });
      const daily = b.daily && typeof b.daily === 'object' ? b.daily : {}, semanas = await semanasRk(pid, y.sesion);
      const dias = Object.keys(daily).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= PRIMER_DIA && d < CORTE && d < fecha && semanas.has(Dia.lunes(d))).slice(0, 400);
      const planes = new Map(dias.length ? (await db.prepare('SELECT fecha, ids FROM plan WHERE fecha IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(dias)).all()).results.map(r => [r.fecha, JSON.parse(r.ids)]) : []);
      const ops = [], opc = v => (v === null || v === undefined ? null : Number.isInteger(v) && v >= 0 && v <= 3 ? v : undefined);
      for (const d of dias) {
        const ids = planes.get(d); if (!ids || !daily[d] || typeof daily[d] !== 'object') continue;
        for (const hs of Object.keys(daily[d])) {
          const h = +hs, e = daily[d][hs], a = opc(e?.a), wa = opc(e?.wa);
          if (!Dia.horas(ids).includes(h) || !e || String(e.id) !== String(Dia.idDeHora(ids, h)) || a === undefined || wa === undefined) continue;
          ops.push(db.prepare('INSERT INTO dia_resp (pid, dia, hora, id, a, wa, esc, sab, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT DO NOTHING')
            .bind(pid, d, h, Dia.idDeHora(ids, h), a, wa, e.esc ? 1 : 0, typeof e.sab === 'string' ? e.sab.slice(0, 30) : null, cuando(e.t, d)));
        }
      }
      ops.push(db.prepare('INSERT INTO dia_historia (pid, t) VALUES (?1, ?2) ON CONFLICT DO NOTHING').bind(pid, ahora));
      await db.batch(ops);
      return responder({ ok: true });
    }
    throw new Fallo(404, 'no encontrado');
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'El servidor no responde ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
