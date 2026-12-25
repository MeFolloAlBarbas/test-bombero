// /widget (25/12/2026): el widget de Android de Pedro. Enseña la cuenta atrás de Hoy, la pregunta que toque y su sitio en el ranking, y deja responder.
// Sin sesión de Firebase: el widget se inventa una llave en el móvil y la manda en X-Widget. Aquí solo se guarda su huella. Para unirla a un perfil,
// el widget enseña un código (el principio de esa huella) y su dueño lo escribe en Perfil, con su sesión. Solo pueden unirlo los de maz_duenos.
import { atenderDia, BIENVENIDA } from './dia.js';
import { Fallo, quien, FIRESTORE } from './persona.js';
import '../../ranking.js';
import '../../cartas.js';
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // sin I, L, O, 0 ni 1: se confunden al copiarlas
const PLAZO = 15 * 6e4;   // el widget tiene que presentarse antes de 15 min desde que se escribe el código
const LLAVE = /^[A-Za-z0-9_-]{32,80}$/;

export async function huella(llave) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(llave)));
  return { h: [...b].map(x => x.toString(16).padStart(2, '0')).join(''), cod: [...b.slice(0, 8)].map(x => LETRAS[x % LETRAS.length]).join('') };
}
const limpio = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const texto = s => String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
// El mismo orden de opciones que ve en la web (barajaFija en index.html, con la clave de start()).
const baraja = (a, s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); a = a.slice(); for (let i = a.length - 1; i > 0; i--) { h = Math.imul(h ^ h >>> 15, 2246822507) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// El ranking, que lee cualquiera (rk/todo). Un minuto en memoria. Si no llega, el widget sigue sin él.
let rk = { t: 0, docs: [] };
const valor = v => !v ? undefined : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, valor(x)])) : 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? v.doubleValue : v.stringValue;
async function ranking(m, ahora, trae) {
  if (rk.m !== m || Math.abs(ahora - rk.t) > 6e4) {
    const r = await trae(FIRESTORE + 'rk/todo'); if (!r.ok) throw new Error('rk ' + r.status);
    const P = (await r.json()).fields?.p?.mapValue?.fields || {};
    rk = { m, t: ahora, docs: Object.entries(P).map(([id, v]) => { const f = v.mapValue?.fields || {}, { ans, ...s } = valor(f.weeks?.mapValue?.fields?.[m]) || {}; return { id, n: valor(f.nombre) || 'Participante', c: valor(f.c) || '', w: s.resp ? { [m]: s } : {} }; }) };
  }
  return rk.docs;
}

export async function atenderWidget(req, env, { fecha, hora, ahora, madrid, responder, trae = fetch }) {
  const { Dia, Ranking, Cartas } = globalThis, db = env.DB;
  try {
    const ruta = new URL(req.url).pathname.slice('/widget'.length);
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > 2000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }

    // Desde Perfil, con la sesión de su dueño.
    if (req.method === 'POST' && (ruta === '/vincular' || ruta === '/quitar' || ruta === '/mios')) {
      const { pid } = await quien(req, env, b.yo, ahora);
      if (!await db.prepare('SELECT 1 AS si FROM maz_duenos WHERE pid = ?1').bind(pid).first()) throw new Fallo(403, 'El widget no está disponible en tu cuenta.');
      if (ruta === '/quitar') await db.prepare('DELETE FROM widgets WHERE pid = ?1').bind(pid).run();
      if (ruta === '/vincular') {
        const cod = limpio(b.cod); if (cod.length !== 8) throw new Fallo(400, 'El código tiene 8 letras y números.');
        const ya = await db.prepare('SELECT pid FROM widgets WHERE cod = ?1').bind(cod).first();
        if (ya && ya.pid !== pid) throw new Fallo(409, 'Ese código ya está en uso.');
        if (!ya) await db.batch([db.prepare('DELETE FROM widgets WHERE pid = ?1 AND h IS NULL').bind(pid), db.prepare('INSERT INTO widgets (cod, pid, h, t) VALUES (?1, ?2, NULL, ?3)').bind(cod, pid, ahora)]);
      }
      return responder({ n: (await db.prepare('SELECT COUNT(*) AS n FROM widgets WHERE pid = ?1').bind(pid).first()).n });
    }

    // Desde el widget, con su llave.
    const llave = req.headers.get('x-widget') || ''; if (!LLAVE.test(llave)) throw new Fallo(401, 'Falta la llave del widget.');
    const { h, cod } = await huella(llave), w = await db.prepare('SELECT * FROM widgets WHERE cod = ?1').bind(cod).first();
    if (!w || (w.h ? w.h !== h : ahora - w.t > PLAZO)) { if (req.method === 'GET') return responder({ cod: cod.slice(0, 4) + '-' + cod.slice(4) }); throw new Fallo(401, 'Este widget no está unido a ninguna cuenta.'); }
    if (!w.h) await db.prepare('UPDATE widgets SET h = ?2 WHERE cod = ?1 AND h IS NULL').bind(cod, h).run();
    const pid = w.pid;
    if (req.method === 'POST') {
      if (ruta !== '/responder') throw new Fallo(404, 'no encontrado');
      if (![0, 1, 2].includes(b.o)) throw new Fallo(400, 'Respuesta no válida.');
      // La misma puerta que la web: hora abierta, una sola vez, escudo… (dia.js)
      let mal; const r = await atenderDia(new Request('https://dia/dia/responder', { method: 'POST', body: JSON.stringify({ dia: b.dia, hora: b.hora, id: b.id, o: b.o }) }), env, { fecha, hora, ahora, persona: { pid }, responder: (x, s) => { if (s && s !== 200) mal = s; return x; } });
      if (mal) throw new Fallo(mal, r.error);
    } else if (req.method !== 'GET' || ruta !== '') throw new Fallo(404, 'no encontrado');

    // Cómo está Hoy para esta persona.
    const lunes = Dia.lunes(fecha);
    const [plan, sig, nuevo, sem] = await Promise.all([
      db.prepare('SELECT ids FROM plan WHERE fecha = ?1').bind(fecha).first(),
      db.prepare('SELECT fecha AS f, ids FROM plan WHERE fecha > ?1 ORDER BY fecha LIMIT 1').bind(fecha).first(),
      db.prepare('SELECT dia FROM dia_nuevo WHERE pid = ?1').bind(pid).first(),
      db.prepare('SELECT * FROM dia_resp WHERE pid = ?1 AND dia >= ?2 AND dia <= ?3').bind(pid, lunes, fecha).all()]);
    const ids = plan ? (nuevo?.dia === fecha ? BIENVENIDA : JSON.parse(plan.ids)) : [], H = plan ? Dia.horas(ids) : [], daily = {};
    for (const r of sem.results) (daily[r.dia] ||= {})[r.hora] = { id: r.id, a: r.a, t: r.t, ...(r.wa != null && { wa: r.wa }) };
    const hoy = daily[fecha] || {}, toca = H.find(x => Dia.abre(x) <= hora && !hoy[x]), luego = H.find(x => Dia.abre(x) > hora);
    // La siguiente, sin su respuesta, para que el widget la enseñe sola al llegar a cero (Android no le deja conectarse a su hora). Solo a su dueño, que ya tiene
    // el banco entero; /datos sigue sin darla a nadie antes de tiempo, y /responder no la acepta hasta que abre.
    const deMan = !luego && sig ? (nuevo?.dia === sig.f ? BIENVENIDA : JSON.parse(sig.ids)) : null;
    const prox = luego ? { dia: fecha, hora: luego, id: Dia.idDeHora(ids, luego) } : deMan ? { dia: sig.f, hora: Dia.horas(deMan)[0], id: Dia.idDeHora(deMan, Dia.horas(deMan)[0]) } : null;
    const quiero = [...new Set([...sem.results.map(r => r.id), ...(toca ? [Dia.idDeHora(ids, toca)] : []), ...(prox ? [prox.id] : [])])];
    const Q = new Map(quiero.length ? (await db.prepare('SELECT j FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(quiero)).all()).results.map(x => JSON.parse(x.j)).map(q => [q.id, q]) : []), byId = id => Q.get(id);
    const opciones = (q, d = fecha) => baraja([0, 1, 2], q.id + '|' + pid + '|' + d).map(i => [i, texto(q.o[i])]);
    const sale = { dia: fecha, horas: H.map(x => [Dia.abre(x), hoy[x] ? Dia.resultado(hoy[x], byId(hoy[x].id)).clase : '']) };

    // Cuándo sale la siguiente: hoy, a su hora en punto; si no queda ninguna, a las 9:00 del próximo día con preguntas.
    if (luego) sale.sig = ahora - ahora % 36e5 + (Dia.abre(luego) - hora) * 36e5;
    else if (sig?.f) { const base = Dia.parse(sig.f) + 9 * 36e5; sale.sig = [base - 36e5, base - 2 * 36e5].find(t => madrid(t).hora === 9); }

    const ficha = (d, x, q) => q && { dia: d, hora: x, abre: Dia.abre(x), id: q.id, q: texto(q.q), ...(q.iv || q.img ? { web: 1 } : { o: opciones(q, d) }) };
    if (toca) sale.preg = ficha(fecha, toca, byId(Dia.idDeHora(ids, toca)));
    if (prox) sale.prox = ficha(prox.dia, prox.hora, byId(prox.id));

    // La última respondida, con su porqué corto y cuántos han elegido cada opción (hoy, entre quienes ya la tienen).
    const ult = H.filter(x => hoy[x]).sort((x, y) => hoy[y].t - hoy[x].t || y - x)[0], uq = ult && byId(hoy[ult].id);
    if (uq && !uq.iv) {
      const n = [0, 0, 0]; for (const r of (await db.prepare('SELECT COALESCE(a, wa) AS a, COUNT(*) AS n FROM dia_resp WHERE dia = ?1 AND id = ?2 GROUP BY 1').bind(fecha, uq.id).all()).results) if (r.a in n) n[r.a] += r.n;
      const tot = n[0] + n[1] + n[2];
      sale.ult = { hora: ult, a: hoy[ult].a ?? hoy[ult].wa ?? null, c: uq.c, o: opciones(uq), pc: tot ? n.map(x => Math.round(x * 100 / tot)) : null, por: texto(uq.rec || uq.porque) };
    }

    // Su sitio en el ranking y los que tiene al lado. Su fila sale de aquí, para que cuente lo que acaba de responder.
    try {
      const R = Ranking.crear({ ahora: () => ({ key: fecha, hour: hora }), ids: () => undefined }), docs = await ranking(lunes, ahora, trae);
      const F = R.filas(R.conMiFila(docs, lunes, { id: pid, n: docs.find(d => d.id === pid)?.n || 'Tú', semana: Ranking.semanas({ daily }, byId)[lunes] }), lunes), i = F.findIndex(r => r.id === pid);
      if (i >= 0) { const de = Math.max(0, Math.min(i - 1, F.length - 3)), C = new Map(docs.map(d => [d.id, d.c])); sale.pos = F[i].pos; sale.rk = F.slice(de, de + 3).map(r => ({ p: r.pos, n: String(r.n).slice(0, 30), d: Math.round((r.id === pid ? r.neta : r.neta - F[i].neta) * 100) / 100, ...(r.id === pid && { yo: 1 }), k: Cartas.leer(C.get(r.id))?.p || 0 })); }
    } catch (e) { console.error(e); }
    return responder(sale);
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'El servidor no responde ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
