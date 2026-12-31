// Juego limpio (31/12/2026): señales de trampas en Hoy y en el Open, para que las mire el administrador en el Panel. No expulsa, no quita puntos ni avisa a nadie:
// una señal no es una prueba. La web manda dos cosas: cuánto se sale de la página con una pregunta delante y un número al azar de cada navegador.
import { Fallo, quien, esAdmin } from './persona.js';
import { cuentanOpen } from '../../test-reglas.js';
const DIAS = 28, SEG = 5;   // días de Hoy que se miran; por debajo de estos segundos, salir no cuenta (una notificación)
const parOk = x => Array.isArray(x) && x.length === 2 && x.every(n => Number.isInteger(n) && n > 0) && x[1] >= SEG;
const tope = ([n, s]) => [Math.min(n, 999), Math.min(s, 86400)];

// Nada de esto puede impedir que alguien responda: si falla, se apunta en el registro y se sigue.
const suave = async p => { try { await p; } catch (e) { console.error(e); } };
export const apuntaAparato = (db, pid, ap, ahora) => typeof ap === 'string' && /^[\w-]{16,40}$/.test(ap) && suave(db.prepare('INSERT INTO aparatos (ap, pid, t) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(ap, pid, ahora).run());
export const apuntaDia = (db, pid, dia, hora, f) => parOk(f) && suave(db.prepare('INSERT INTO dia_fuera (dia, pid, hora, n, s) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO NOTHING').bind(dia, pid, hora, ...tope(f)).run());
// f: {posición: [veces, segundos]}. Si se sigue en otro dispositivo, vale lo de cada uno en sus preguntas.
export async function apuntaOpen(db, fecha, pid, f, n) {   // n: preguntas de ese Open
  if (!f || typeof f !== 'object' || Array.isArray(f)) return;
  const L = Object.entries(f).filter(([i, x]) => /^\d{1,3}$/.test(i) && +i < n && parOk(x)).map(([i, x]) => [+i, tope(x)]);
  if (L.length) await suave(db.prepare('INSERT INTO open_fuera (fecha, pid, j) VALUES (?1, ?2, ?3) ON CONFLICT (fecha, pid) DO UPDATE SET j = json_patch(j, excluded.j)').bind(fecha, pid, JSON.stringify(Object.fromEntries(L))).run());
}

const pct = (a, b) => `${Math.round(100 * a / b)} %`, min = s => (s < 60 ? `${s} s` : `${Math.round(s / 60)} min`);
// ¿Acierta mucho más cuando sale? a de n saliendo, b de m sin salir. Con pocas sin salir, solo si acierta casi todas.
export function aciertaFuera(a, n, b, m) {
  if (m < 10) return n >= 10 && a / n >= 0.9;
  const p = (a + b) / (n + m), z = (a / n - b / m) / Math.sqrt(p * (1 - p) * (1 / n + 1 / m) || 1);
  return a / n - b / m >= 0.2 && z >= 2.3;
}
// Parejas con demasiados fallos iguales. Lo esperado sale de cuánto se marca cada opción mala y de cuánto falla cada uno, sin contar a la pareja. Solo salen las que por
// azar no se verían ni en uno de cada mil Open: compartir los fallos típicos no basta. A: [respuestas de cada uno]; c: las buenas; van: las que cuentan.
export function calcados(A, c, van) {
  const N = A.length, out = []; if (N < 10) return out;
  const cuenta = van.map(i => { const w = [0, 0, 0]; for (const a of A) if (a[i] != null && a[i] !== c[i]) w[a[i]]++; return w; });
  const M = A.map(a => Int8Array.from(van, i => (a[i] != null && a[i] !== c[i] ? a[i] : -1))), ko = M.map(m => m.reduce((s, x) => s + (x >= 0), 0)), media = ko.reduce((s, x) => s + x, 0) / N || 1, pares = N * (N - 1) / 2;
  // Contar en bits y descartar enseguida a quien no pasa de lo normal: con 1.000 personas son medio millón de parejas y el servidor corta al segundo.
  const B = M.map(m => { const u = new Int32Array(9); m.forEach((o, i) => { if (o >= 0) u[o * 3 + (i >> 5)] |= 1 << (i & 31); }); return u; }), unos = v => { v -= v >>> 1 & 0x55555555; v = (v & 0x33333333) + (v >>> 2 & 0x33333333); return Math.imul(v + (v >>> 4) & 0x0f0f0f0f, 0x01010101) >>> 24; };
  const base = N > 200 ? cuenta.flat().reduce((s, w) => s + (w / N / media) ** 2, 0) : 0;
  for (let x = 0; x < N; x++) for (let y = x + 1; y < N; y++) {
    const a = M[x], b = M[y], aprox = base * ko[x] * ko[y]; let k = 0; for (let j = 0; j < 9; j++) k += unos(B[x][j] & B[y][j]);
    if (k < 4 || k < aprox + 2 * Math.sqrt(aprox)) continue;
    let esp = 0; for (let i = 0; i < a.length; i++) for (let o = 0; o < 3; o++) { if (o === c[van[i]]) continue;
      const w = (cuenta[i][o] - (a[i] === o) - (b[i] === o) + 0.5) / (N - 1); esp += Math.min(0.95, w * ko[x] / media) * Math.min(0.95, w * ko[y] / media); }
    if (k <= esp) continue;
    let t = Math.exp(-esp), cola = 1; for (let j = 0; j < k; j++) { cola -= t; t *= esp / (j + 1); }   // Poisson: tener k o más
    if (cola < 1e-9) { cola = 0; for (let j = k; j < k + 60; j++) { cola += t; t *= esp / (j + 1); } }   // tan pequeña que la resta ya no vale
    if (cola * pares < 0.001) out.push({ x, y, k });
  }
  return out;
}

async function mirar(db, fecha) {
  const Dia = globalThis.Dia, desde = Dia.keyOf(Dia.parse(fecha) - DIAS * 864e5), jotas = JSON.stringify, todo = async (s, ...a) => (await db.prepare(s).bind(...a).all()).results;
  const duenos = new Set((await todo('SELECT pid FROM maz_duenos')).map(x => x.pid)), hoy = new Map(), open = new Map(), pon = (M, pid, t) => M.set(pid, [...(M.get(pid) || []), t]);
  // Navegadores con más de una cuenta. Las del dueño, que prueba con varias, no cuentan.
  const ap = Map.groupBy(await todo('SELECT ap, pid FROM aparatos WHERE ap IN (SELECT ap FROM aparatos GROUP BY ap HAVING COUNT(*) > 1)'), x => x.ap), juntos = new Map();
  for (const g of ap.values()) { const P = g.map(x => x.pid).sort(); if (P.some(p => duenos.has(p))) continue; P.forEach((p, i) => P.slice(i + 1).forEach(q => juntos.set(p + '|' + q, [p, q]))); }

  // ----- Hoy
  const F = await todo('SELECT dia, pid, hora FROM dia_fuera WHERE dia >= ?1', desde), veces = new Map(), salio = new Set(F.map(f => `${f.pid}|${f.dia}|${f.hora}`)); for (const f of F) veces.set(f.pid, (veces.get(f.pid) || 0) + 1);
  const salen = [...veces].filter(([p, n]) => n >= 6 && !duenos.has(p)).sort((a, b) => b[1] - a[1]).slice(0, 60).map(x => x[0]), miro = [...new Set([...salen, ...[...juntos.values()].flat().slice(0, 60)])];   // shortcut: 120 personas como mucho; más no caben en un segundo de procesador
  const R = miro.length ? await todo('SELECT pid, dia, hora, id, a, t FROM dia_resp WHERE pid IN (SELECT value FROM json_each(?1)) AND dia >= ?2', jotas(miro), desde) : [];
  const buenas = new Map(R.length ? (await todo("SELECT id, json_extract(j, '$.c') AS c FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))", jotas([...new Set(R.map(r => r.id))]))).map(q => [q.id, q.c]) : []);
  const de = Map.groupBy(R, r => r.pid), bien = r => r.a != null && r.a === buenas.get(r.id);
  for (const p of salen) { let a = 0, n = 0, b = 0, m = 0; for (const r of de.get(p) || []) if (salio.has(`${p}|${r.dia}|${r.hora}`)) { n++; a += bien(r); } else { m++; b += bien(r); }
    if (n && aciertaFuera(a, n, b, m)) pon(hoy, p, `Sale de la página y acierta: ${a} de ${n} cuando sale${m ? `, ${pct(b, m)} cuando no` : ''}`); }
  const nombres = new Map(), nom = p => nombres.get(p) || 'Sin nombre';
  const llena = async P => { for (const x of await todo('SELECT pid, nombre FROM com_gente WHERE pid IN (SELECT value FROM json_each(?1)) ORDER BY t', jotas(P))) nombres.set(x.pid, x.nombre); };
  await llena([...new Set([...miro, ...[...juntos.values()].flat()])]);
  for (const [p, q] of juntos.values()) { const suyas = new Map((de.get(p) || []).map(r => [`${r.dia}|${r.hora}|${r.id}`, r])), S = { [p]: [0, 0], [q]: [0, 0] };   // de quien va segundo: cuántas y cuántas acierta
    for (const r of de.get(q) || []) { const o = suyas.get(`${r.dia}|${r.hora}|${r.id}`); if (!o) continue; const s = r.t >= o.t ? r : o; S[s.pid][0]++; S[s.pid][1] += bien(s); }
    const [yo, otro] = S[p][0] > S[q][0] ? [p, q] : [q, p]; if (S[yo][0] >= 3) pon(hoy, yo, `Comparte aparato con ${nom(otro)} y responde después: ${S[yo][0]} preguntas, acierta ${S[yo][1]}`); }

  // ----- El último Open con el ranking ya fuera
  const ult = (await todo('SELECT fecha FROM open_intentos WHERE ok IS NOT NULL AND fecha <= ?1 ORDER BY fecha DESC LIMIT 1', fecha))[0]?.fecha;
  if (!ult) return { hoy: lista(hoy, nom), open: [], fecha: null };
  return { hoy: lista(hoy, nom), open: await mirarOpen(), fecha: ult };

  async function mirarOpen() {
    const [I, x, fu, al] = await Promise.all([todo("SELECT pid, nombre, inicio, fin, a, nota FROM open_intentos WHERE fecha = ?1 AND ok IS NOT NULL ORDER BY nota DESC", ult), todo('SELECT ids, anuladas FROM open_examenes WHERE fecha = ?1', ult), todo('SELECT pid, j FROM open_fuera WHERE fecha = ?1', ult), todo("SELECT pid, codigo FROM open_alineacion WHERE fecha = ?1 AND codigo > ''", ult)]);
    const ids = JSON.parse(x[0].ids), van = cuentanOpen(JSON.parse(x[0].anuladas)), Q = new Map((await todo("SELECT json_extract(j, '$.id') AS id, json_extract(j, '$.c') AS c FROM preguntas WHERE id IN (SELECT value FROM json_each(?1)) UNION ALL SELECT json_extract(j, '$.id'), json_extract(j, '$.c') FROM open_preguntas WHERE fecha = ?2 AND n > 0", jotas(ids), ult)).map(q => [q.id, q.c]));
    const c = ids.map(i => Q.get(i)), A = I.map(i => JSON.parse(i.a)), k = new Map(I.map((i, n) => [i.pid, n])), eq = new Map(al.map(e => [e.pid, e.codigo]));
    for (const i of I) nombres.set(i.pid, i.nombre);
    for (const f of fu) { const n = k.get(f.pid); if (n === undefined) continue; const j = JSON.parse(f.j), P = Object.keys(j), S = P.reduce((s, i) => s + j[i][1], 0); if (P.length < 3) continue;
      const m = van.filter(i => !(i in j)), v = van.filter(i => i in j), ok = L => L.filter(i => A[n][i] === c[i]).length;
      pon(open, f.pid, `Salió de la página en ${P.length} preguntas, ${min(S)} en total${v.length ? `. Acertó ${ok(v)} de ${v.length}${m.length ? `; en las demás, ${pct(ok(m), m.length)}` : ''}` : ''}`); }
    for (const { x, y, k: n } of calcados(A, c, van)) { const a = I[x].pid, b = I[y].pid, e = eq.has(a) && eq.get(a) === eq.get(b) ? ' (van en el mismo equipo)' : ''; pon(open, a, `${n} fallos calcados con ${nom(b)}${e}`); pon(open, b, `${n} fallos calcados con ${nom(a)}${e}`); }
    for (const [p, q] of juntos.values()) if (k.has(p) && k.has(q)) { const [a, b] = I[k.get(p)].inicio <= I[k.get(q)].inicio ? [p, q] : [q, p]; pon(open, b, `Comparte aparato con ${nom(a)}, que lo empezó antes`); }
    for (const i of I) if (i.fin && i.fin - i.inicio < 25 * 6e4 && i.nota >= 7) pon(open, i.pid, `Un ${i.nota.toFixed(2).replace('.', ',')} en ${Math.round((i.fin - i.inicio) / 6e4)} minutos`);
    // Los 30 primeros: mucho mejor que en Hoy, descontando lo que ha cambiado a los demás (un Open puede salir más fácil o más difícil).
    const T = I.slice(0, 30), H = T.length ? await todo("SELECT r.pid, COUNT(*) AS n, SUM(r.a IS NOT NULL AND r.a = json_extract(q.j, '$.c')) AS ok, SUM(r.a IS NOT NULL) AS dadas FROM dia_resp r JOIN preguntas q ON q.id = r.id WHERE r.pid IN (SELECT value FROM json_each(?1)) AND r.dia >= ?2 AND r.dia < ?3 GROUP BY r.pid", jotas(T.map(i => i.pid)), Dia.keyOf(Dia.parse(ult) - 60 * 864e5), ult) : [];
    const D = H.filter(h => h.n >= 40).map(h => { const suya = Math.max(0, (h.ok - (h.dadas - h.ok) / 3) / h.n * 10); return { pid: h.pid, suya, d: I[k.get(h.pid)].nota - suya }; }).sort((a, b) => a.d - b.d), medio = D[D.length >> 1]?.d;
    if (D.length >= 8) for (const { pid, suya, d } of D) if (d - medio >= 2.5 && I[k.get(pid)].nota >= 7) pon(open, pid, `Un ${I[k.get(pid)].nota.toFixed(2).replace('.', ',')}, y en Hoy lleva un ${suya.toFixed(2).replace('.', ',')}`);
    return lista(open, nom);
  }
}
const lista = (M, nom) => [...M].map(([pid, por]) => ({ pid, nombre: nom(pid), por })).sort((a, b) => b.por.length - a.por.length || a.nombre.localeCompare(b.nombre, 'es'));

export async function atenderLimpio(req, env, { fecha, ahora, responder }) {
  try {
    const y = await quien(req, env, new URL(req.url).searchParams.get('yo'), ahora);
    if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
    return responder(await mirar(env.DB, fecha));
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'No se ha podido mirar ahora.' }, e.estado || 500);
  }
}
