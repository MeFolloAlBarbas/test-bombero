// «Hoy» de la Comunidad de Madrid (Pedro, 24/12/2026: «para que sean iguales las dos páginas»). Las mismas horas que el del Ayuntamiento (dia.js), con
// las preguntas de su banco y 4 respuestas. Todo aparte, en tablas bcm_…, también la tirada y los comodines (25/12). Sin Chulito: añade una cuarta opción y aquí ya hay cuatro.
import { Fallo } from './persona.js';
import { esDueno, bcmAbierta } from './acceso.js';
import { TEMA_BCM, BIENVENIDA_BCM } from './demo.js';
import { porTemaDe } from './test.js';
import { duAcaba, apuntaVista } from './duelo.js';
import { SOLUCION, tirada } from './dia.js';
import { suma, puntosDe } from './nivel.js';
import { atenderDesempateBcm } from './desempate-bcm.js';
import { EXAMENES } from '../../test-reglas.js';
export { BIENVENIDA_BCM };
const PESOS = Object.assign({}, ...Object.values(EXAMENES.bcm.BLOQUES));

// Las 12 de un día se sortean la primera vez que alguien lo abre y quedan fijas para todos: de 12 temas distintos, más a menudo los que más caen en el
// examen, y sin repetir ninguna de otro día. shortcut: alguien puede haberla visto antes en Test; si se abre a la gente, reservarlas como en Madrid.
async function planDe(env, fecha, ahora) {
  const db = env.DB, lee = async () => JSON.parse((await db.prepare('SELECT ids FROM bcm_plan WHERE fecha = ?1').bind(fecha).first())?.ids || 'null');
  if (globalThis.Dia.dow(fecha) === 0) return null;
  const ya = await lee(); if (ya) return ya;
  const { porTema } = await porTemaDe(env, fecha, ahora), usadas = new Set(BIENVENIDA_BCM.concat(...Object.values(TEMA_BCM)));
  for (const p of (await db.prepare('SELECT ids FROM bcm_plan').all()).results) for (const id of JSON.parse(p.ids)) usadas.add(id);
  // De cada tema, antes las que llevan sus palabras clave marcadas (cv), mientras queden. shortcut: recorre el banco, una vez al día.
  const cv = new Set((await db.prepare("SELECT id FROM preguntas WHERE id > 900000 AND json_extract(j, '$.cv') IS NOT NULL").all()).results.map(x => x.id)), antes = L => { const m = L.filter(id => cv.has(id)); return m.length ? m : L; };
  const ids = Object.keys(PESOS).map(t => [Math.random() ** (1 / PESOS[t]), antes(porTema.get(t).filter(id => !usadas.has(id)))]).filter(([, L]) => L.length)
    .sort((p, q) => q[0] - p[0]).slice(0, 12).map(([, L]) => L[Math.floor(Math.random() * L.length)]);
  if (ids.length < 12) return null;
  await db.prepare('INSERT INTO bcm_plan (fecha, ids) VALUES (?1, ?2) ON CONFLICT DO NOTHING').bind(fecha, JSON.stringify(ids)).run();
  return lee();   // dos personas a la vez: vale el primero
}

// Cuántos han marcado cada opción, desde 20 respuestas (Pedro, 24/12): con menos, el porcentaje no dice nada.
async function conVotos(db, Q) {
  const V = new Map((await db.prepare('SELECT * FROM bcm_dia_conteo WHERE id IN (SELECT value FROM json_each(?1)) AND o0 + o1 + o2 + o3 >= 20').bind(JSON.stringify(Q.map(q => q.id))).all()).results.map(v => [v.id, [v.o0, v.o1, v.o2, v.o3]]));
  for (const q of Q) if (V.has(q.id)) q.votos = V.get(q.id);
}
// te[2]: el texto del temario de las de bienvenida se abre siempre.
const trae = async (db, L) => (await db.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(L)).all()).results.map(x => { const q = JSON.parse(x.j); delete q.src; if (q.te && BIENVENIDA_BCM.includes(q.id)) q.te[2] = 1; return q; });

// Sin cuenta (24/12/2026): las de bienvenida ya abiertas, con su solución, como en el Ayuntamiento (dia.js). Se leen una vez por hora.
let sueltas = { clave: '' };
export async function sinCuentaBcm(env, fecha, hora) {
  const Dia = globalThis.Dia, db = env.DB, clave = fecha + '|' + hora; if (!bcmAbierta(env) || Dia.dow(fecha) === 0) return { hoy: fecha, nuevo: null };
  if (sueltas.clave === clave && sueltas.db === db) return sueltas.x;
  const ids = BIENVENIDA_BCM.map((id, i) => (Dia.HORAS[i] <= hora ? id : null)), banco = await trae(db, ids.filter(id => id != null)); await conVotos(db, banco);
  sueltas = { clave, db, x: { hoy: fecha, nuevo: { dia: fecha, ids, banco } } }; return sueltas.x;
}

// Su tirada: otra suerte que la del Ayuntamiento. Lo que allí es Chulito, aquí es un 50/50.
const PREMIO = { manc: 'esc', ext: 'f50' }, tiradaBcm = async (pid, dia) => { const r = await tirada(pid + '|bcm', dia); return r === 'chulito' ? 'ext' : r; };
async function comodines(db, pid) {
  const [T, G] = await Promise.all([db.prepare('SELECT r, COUNT(*) AS n FROM bcm_tir WHERE pid = ?1 GROUP BY r').bind(pid).all(), db.prepare('SELECT t, COUNT(*) AS n FROM bcm_gasto WHERE pid = ?1 GROUP BY t').bind(pid).all()]), c = { f50: 0, esc: 0 };
  for (const x of T.results) if (PREMIO[x.r]) c[PREMIO[x.r]] += x.n;
  for (const x of G.results) c[x.t] -= x.n;
  return c;
}
// La nota de la semana: las netas de su Hoy sobre las preguntas ya abiertas. Días uno a uno: así la clave (dia, pid) no recorre lo de los demás.
async function notaSemana(db, pid, fecha, hora) {
  const Dia = globalThis.Dia, dias = JSON.stringify(Dia.diasSemana(Dia.lunes(fecha)).filter(d => d <= fecha));
  const [r, p] = await Promise.all([db.prepare('SELECT IFNULL(SUM(ok), 0) AS ok, IFNULL(SUM(1 - ok), 0) AS ko, COUNT(*) AS n FROM bcm_dia_resp WHERE dia IN (SELECT value FROM json_each(?1)) AND pid = ?2').bind(dias, pid).first(),
    db.prepare('SELECT fecha FROM bcm_plan WHERE fecha IN (SELECT value FROM json_each(?1))').bind(dias).all()]);
  return { neta: Math.round((r.ok - r.ko / 3) * 100) / 100, resp: r.n, max: p.results.reduce((t, x) => t + (x.fecha < fecha ? Dia.HORAS.length : Dia.HORAS.filter(h => h <= hora).length), 0) };
}
// Con escudo, un fallo se guarda en blanco y la opción que eligió va en el gasto.
const entrada = (r, g) => ({ id: r.id, a: r.a, ...(g?.t === 'esc' && { esc: 1, ...(g.x && { wa: JSON.parse(g.x) }) }) });

const guardadas = async (db, pid) => Object.fromEntries((await db.prepare('SELECT id, t FROM bcm_guard WHERE pid = ?1').bind(pid).all()).results.map(x => [x.id, x.t]));

export async function atenderHoyBcm(ruta, metodo, b, env, y, { fecha, hora, ahora }) {
  const Dia = globalThis.Dia, db = env.DB, pid = y.pid;
  if (!bcmAbierta(env) && !await esDueno(db, y)) throw new Fallo(403, 'No tienes acceso.');
  // Hizo las de bienvenida sin cuenta otro día: ese fue su primer día y ya no le vuelven a salir. Las de hoy las manda la web con /responder.
  if (metodo === 'POST' && ruta === '/estreno') {
    if (typeof b.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.dia) && b.dia < fecha) await db.prepare('INSERT INTO bcm_dia_nuevo (pid, dia) VALUES (?1, ?2) ON CONFLICT DO NOTHING').bind(pid, '0').run();
    return { ok: true };
  }
  if (metodo === 'POST' && ruta.startsWith('/desempate')) return atenderDesempateBcm(ruta, b, env, pid, { fecha, hora, ahora });
  // Las cartas las gana el nivel; aquí, cuál se pone y cuál es la última descubierta.
  if (metodo === 'POST' && ruta === '/carta') {
    const g = globalThis.Cartas.nivel(await puntosDe(db, pid)).p, vale = x => x === undefined || Number.isInteger(x) && x >= 0 && x <= g;
    if (!vale(b.p) || !vale(b.v)) throw new Fallo(400, 'Esa carta aún no es tuya.');
    return { carta: await db.prepare('INSERT INTO bcm_carta (pid, p, v) VALUES (?1, IFNULL(?2, 0), IFNULL(?3, 0)) ON CONFLICT (pid) DO UPDATE SET p = IFNULL(?2, p), v = MAX(v, IFNULL(?3, 0)) RETURNING p, v').bind(pid, b.p ?? null, b.v ?? null).first() };
  }
  // Repaso: las que guarda. Solo las de Hoy ya respondidas, así que se devuelven con su solución.
  if (metodo === 'GET' && ruta === '/guardadas') {
    const G = (await db.prepare('SELECT id, a, t FROM bcm_guard WHERE pid = ?1 ORDER BY t DESC').bind(pid).all()).results, Q = new Map((await trae(db, G.map(g => g.id))).map(q => [q.id, q]));
    return { guardadas: G.filter(g => Q.has(g.id)).map(g => ({ q: Q.get(g.id), a: g.a, t: g.t })) };
  }
  if (metodo === 'POST' && ruta === '/guardar') {
    if (!Number.isInteger(b.id)) throw new Fallo(400, 'Datos no válidos.');
    if (b.si === false) await db.prepare('DELETE FROM bcm_guard WHERE pid = ?1 AND id = ?2').bind(pid, b.id).run();
    else {
      const r = await db.prepare("SELECT r.a, g.x FROM bcm_dia_resp r LEFT JOIN bcm_gasto g ON g.pid = r.pid AND g.dia = r.dia AND g.hora = r.hora AND g.t = 'esc' WHERE r.dia = ?1 AND r.pid = ?2 AND r.id = ?3").bind(fecha, pid, b.id).first();
      if (!r) throw new Fallo(403, 'Respóndela primero.');
      await db.prepare('INSERT INTO bcm_guard (pid, id, a, t) VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO NOTHING').bind(pid, b.id, r.x ? JSON.parse(r.x) : r.a, ahora).run();
    }
    return { guard: await guardadas(db, pid) };
  }
  let ids = await planDe(env, fecha, ahora);
  if (ids) {
    // Si su primer día pasó sin responder ninguna, vuelve a serlo el día que entre (26/12): basta mirar ese día, porque hasta que responde se va moviendo. '0': ya las hizo sin cuenta.
    const nuevo = () => db.prepare('SELECT dia, EXISTS (SELECT 1 FROM bcm_dia_resp r WHERE r.dia = n.dia AND r.pid = n.pid) AS hizo FROM bcm_dia_nuevo n WHERE pid = ?1').bind(pid).first();
    let suyo = await nuevo();
    if (!suyo || suyo.dia !== '0' && suyo.dia < fecha && !suyo.hizo) { await db.prepare('INSERT INTO bcm_dia_nuevo (pid, dia) VALUES (?1, ?2) ON CONFLICT (pid) DO UPDATE SET dia = excluded.dia WHERE dia <> \'0\'').bind(pid, fecha).run(); suyo = await nuevo(); }
    if (suyo.dia === fecha) ids = BIENVENIDA_BCM;
  }
  // Lo de hoy: las horas abiertas, lo que ha respondido y la solución solo de eso.
  if (metodo === 'GET' && ruta === '') {
    const van = (ids || []).map((id, i) => (Dia.HORAS[i] <= hora ? id : null)), e = {};
    const [R, G, com, tir, sem, guard, carta] = await Promise.all([db.prepare('SELECT hora, id, a FROM bcm_dia_resp WHERE pid = ?1 AND dia = ?2').bind(pid, fecha).all(), db.prepare('SELECT hora, t, x FROM bcm_gasto WHERE pid = ?1 AND dia = ?2').bind(pid, fecha).all(),
      comodines(db, pid), db.prepare('SELECT r FROM bcm_tir WHERE pid = ?1 AND dia = ?2').bind(pid, fecha).first(), notaSemana(db, pid, fecha, hora), guardadas(db, pid), db.prepare('SELECT p, v FROM bcm_carta WHERE pid = ?1').bind(pid).first()]), g = Object.fromEntries(G.results.map(x => [x.hora, x]));
    for (const r of R.results) e[r.hora] = entrada(r, g[r.hora]);
    const gasto = Object.fromEntries(G.results.map(x => [x.hora, { t: x.t, ...(x.t === 'f50' && { x: JSON.parse(x.x) }) }]));
    const hechas = new Set(Object.values(e).map(x => x.id)), banco = await trae(db, van.filter(id => id != null));
    for (const q of banco) if (!hechas.has(q.id)) for (const k of SOLUCION) delete q[k];
    if (hechas.size) await conVotos(db, banco.filter(q => hechas.has(q.id)));
    return { hoy: fecha, ids: van, banco, e, x: await puntosDe(db, pid), sem, com, gasto, tir: tir?.r || null, guard, carta: carta || { p: 0, v: 0 } };
  }
  if (metodo === 'POST' && ruta === '/tirada') {
    if (Dia.dow(fecha) === 0 || hora < 8) throw new Fallo(403, 'Aún no se puede tirar.');
    const t = await tiradaBcm(pid, fecha);
    await db.prepare('INSERT INTO bcm_tir (pid, dia, r) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(pid, fecha, t).run();
    return { dia: fecha, r: t, com: await comodines(db, pid) };
  }
  if (metodo !== 'POST' || ruta !== '/responder' && ruta !== '/comodin') throw new Fallo(404, 'no encontrado');
  const h = b.hora, o = b.o, i = Dia.HORAS.indexOf(h);
  if (b.dia !== fecha) throw new Fallo(409, 'Este día ya ha terminado: la pregunta solo se podía responder ese día.');
  if (!ids || i < 0) throw new Fallo(400, 'Esa hora no existe.');
  if (h > hora) throw new Fallo(403, 'Esa pregunta aún no ha salido.');
  if (ruta === '/responder' && o !== null && !(Number.isInteger(o) && o >= 0 && o < 4)) throw new Fallo(400, 'Respuesta no válida.');
  const [q] = await trae(db, [ids[i]]); if (!q) throw new Fallo(404, 'No se encuentra la pregunta.');
  if (ruta === '/responder' && b.id != null && b.id !== q.id) throw new Fallo(409, 'Esta pregunta ha cambiado. Vuelve a abrirla.');
  const mia = () => db.prepare('SELECT id, a FROM bcm_dia_resp WHERE pid = ?1 AND dia = ?2 AND hora = ?3').bind(pid, fecha, h).first(), gastado = () => db.prepare('SELECT t, x FROM bcm_gasto WHERE pid = ?1 AND dia = ?2 AND hora = ?3').bind(pid, fecha, h).first();
  // Escudo o 50/50, uno por pregunta y antes de responderla. El 50/50 tacha dos de las tres falsas.
  if (ruta === '/comodin') {
    if (!['esc', 'f50'].includes(b.t)) throw new Fallo(400, 'Datos no válidos.');
    if (await mia()) throw new Fallo(409, 'Esa pregunta ya está respondida.');
    if (!await gastado()) {
      const x = b.t === 'f50' ? JSON.stringify([0, 1, 2, 3].filter(v => v !== q.c).sort(() => Math.random() - 0.5).slice(0, 2)) : null;
      // Se cuentan y se gasta en una sola orden: a la vez en dos preguntas, uno ganado valía dos veces.
      await db.prepare(`INSERT INTO bcm_gasto (pid, dia, hora, t, x) SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM bcm_tir WHERE pid = ?1 AND r = ?6) > (SELECT COUNT(*) FROM bcm_gasto WHERE pid = ?1 AND t = ?4)
        ON CONFLICT DO NOTHING`).bind(pid, fecha, h, b.t, x, Object.keys(PREMIO).find(r => PREMIO[r] === b.t)).run();
    }
    const g = await gastado(); if (!g) throw new Fallo(403, 'No te quedan comodines de ese tipo.'); if (g.t !== b.t) throw new Fallo(409, 'En esa pregunta ya has usado un comodín.');
    return { t: g.t, ...(g.t === 'f50' && { x: JSON.parse(g.x) }), com: await comodines(db, pid) };
  }
  const g = await gastado(), salva = g?.t === 'esc' && o !== null && o !== q.c;
  const repetida = async () => { await conVotos(db, [q]); return { ya: true, e: entrada(await mia(), await gastado()), q, x: await puntosDe(db, pid), sem: await notaSemana(db, pid, fecha, hora) }; };
  if (await mia()) return repetida();
  const r = await db.prepare('INSERT INTO bcm_dia_resp (pid, dia, hora, id, a, ok, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT DO NOTHING').bind(pid, fecha, h, q.id, salva ? null : o, o === null || salva ? null : o === q.c ? 1 : 0, ahora).run();
  if (!r.meta?.changes) return repetida();   // dos dispositivos a la vez: vale la primera, y la otra no va a Test ni al duelo
  if (salva) await db.prepare('UPDATE bcm_gasto SET x = ?4 WHERE pid = ?1 AND dia = ?2 AND hora = ?3').bind(pid, fecha, h, JSON.stringify(o)).run();
  if (o !== null) await db.prepare(`INSERT INTO bcm_dia_conteo (id, o${o}) VALUES (?1, 1) ON CONFLICT (id) DO UPDATE SET o${o} = o${o} + 1`).bind(q.id).run();   // o: ya comprobado, de 0 a 3
  await conVotos(db, [q]);
  // Cuenta también en Test: acertarla allí antes de 21 días no vuelve a sumar en el ranking, y el fallo va a su duelo.
  if (o !== null) await apuntaVista(db, pid, q.id, o === q.c, Math.round(Date.parse(fecha + 'T00:00:00Z') / 864e5));
  // Los fallos y las en blanco (-1), al duelo desde mañana, como en el Ayuntamiento.
  await duAcaba(db, y, 'bcm', Dia.keyOf(Dia.parse(fecha) + 864e5), (await porTemaDe(env, fecha, ahora)).ap, [q.id], [o ?? -1], [q.c]);
  const lleno = (await db.prepare('SELECT COUNT(*) AS n FROM bcm_dia_resp WHERE dia = ?1 AND pid = ?2').bind(fecha, pid).first()).n === Dia.HORAS.length;
  return { e: entrada(await mia(), await gastado()), q, sem: await notaSemana(db, pid, fecha, hora), x: await suma(db, pid, (o === q.c ? 10 : 0) + (lleno ? 20 : 0)) };
}
