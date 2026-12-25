// Racha compartida (Pedro, 25/12/2026): dos personas mantienen la misma. Cuenta el día en que las dos responden al menos una pregunta de Hoy, cada una de la oposición que quiera (Pedro, 25/12, 17:54); si una falla, vuelve a cero.
// Los domingos y los días sin preguntas en el Ayuntamiento no cuentan, para nadie. La racha de cada uno (todas las del día) es otra y no cambia.
// GET /racha?yo= → {rachas} · GET /racha/ver?c=CÓDIGO: quién invita, también sin cuenta · POST /racha/crear · /unirse {c} · /dejar {c} · /toque {c}
// El aviso al móvil del toque lo manda functions/index.js, por donde pasa la petición: aquí solo se dice a quién (`aviso`).
import '../../dia.js';
import { Fallo, quien } from './persona.js';
import { nuevoCodigo } from './invitar.js';
const Dia = globalThis.Dia, codigoOk = c => /^[A-Z2-9]{7}$/.test(c || '');
export const MAXIMO = 5;
const nombre = p => `COALESCE((SELECT nombre FROM com_gente WHERE pid = ${p} ORDER BY t DESC LIMIT 1), 'Sin nombre')`;
const antes = f => Dia.keyOf(Dia.parse(f) - 864e5);

export async function atenderRacha(req, env, { fecha, ahora, responder }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/racha'.length), db = env.DB, post = req.method === 'POST';
    let b = {}; if (post) { const t = await req.text(); if (t.length > 1000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    if (!post && ruta === '/ver') {
      const c = url.searchParams.get('c'), r = codigoOk(c) && await db.prepare(`SELECT a AS pid, b, ${nombre('a')} AS nombre FROM rachas WHERE codigo = ?1`).bind(c).first();
      if (!r) throw new Fallo(404, 'Esa racha ya no existe.');
      if (r.b) throw new Fallo(409, 'Esa racha ya la tienen dos personas.');
      return responder({ codigo: c, de: { pid: r.pid, nombre: r.nombre } });
    }
    const { pid } = await quien(req, env, post ? b.yo : url.searchParams.get('yo'), ahora);
    const mias = async () => (await db.prepare(`SELECT codigo, a, b, n, dia, ta, tb, ${nombre('a')} AS na, ${nombre('b')} AS nb FROM rachas WHERE a = ?1 OR b = ?1 ORDER BY t, codigo`).bind(pid).all()).results;
    // n y dia: los días seguidos hasta `dia`, ya cerrado. Se ponen al día al mirarlos, leyendo solo lo que ha pasado desde entonces.
    let descansa = false;   // hoy no cuenta
    async function lista() {
      const L = await mias(), P = L.filter(r => r.b), hecho = new Set(), desde = P.reduce((m, r) => r.dia < m ? r.dia : m, antes(fecha));
      const planes = new Set((await db.prepare('SELECT fecha FROM plan WHERE fecha > ?1 AND fecha <= ?2').bind(desde, fecha).all()).results.map(x => x.fecha).filter(d => Dia.dow(d) !== 0));
      if (P.length) {
        const quienes = JSON.stringify([...new Set(P.flatMap(r => [r.a, r.b]))]);
        const [r, c] = await Promise.all([db.prepare('SELECT DISTINCT pid, dia FROM dia_resp WHERE pid IN (SELECT value FROM json_each(?1)) AND dia > ?2').bind(quienes, desde).all(),
          db.prepare('SELECT DISTINCT pid, dia FROM bcm_dia_resp WHERE dia IN (SELECT value FROM json_each(?1)) AND pid IN (SELECT value FROM json_each(?2))').bind(JSON.stringify([...planes]), quienes).all()]);
        for (const x of [...r.results, ...c.results]) hecho.add(x.pid + ' ' + x.dia);
      }
      descansa = !planes.has(fecha);
      const ayer = antes(fecha), dias = [...planes].filter(d => d < fecha).sort(), sql = [];
      for (const r of P) {
        if (r.dia >= ayer) continue;
        const viejo = r.dia;
        for (const d of dias) if (d > viejo) r.n = hecho.has(r.a + ' ' + d) && hecho.has(r.b + ' ' + d) ? r.n + 1 : 0;
        r.dia = ayer; sql.push(db.prepare('UPDATE rachas SET n = ?2, dia = ?3 WHERE codigo = ?1 AND dia = ?4').bind(r.codigo, r.n, ayer, viejo));
      }
      if (sql.length) await db.batch(sql);
      return L.map(r => {
        const soyA = r.a === pid; if (!r.b) return { codigo: r.codigo, otro: null, n: 0 };
        const otro = soyA ? r.b : r.a, yo = hecho.has(pid + ' ' + fecha), el = hecho.has(otro + ' ' + fecha);
        return { codigo: r.codigo, otro: { pid: otro, nombre: soyA ? r.nb : r.na }, n: r.n + (yo && el ? 1 : 0), yo, el, toque: (soyA ? r.ta : r.tb) === fecha, me: (soyA ? r.tb : r.ta) === fecha };
      });
    }
    const da = async mas => { const rachas = await lista(); return responder({ hoy: fecha, descansa, rachas, ...mas }); };
    if (!post && ruta === '') return da();
    const lleno = `(SELECT COUNT(*) FROM rachas WHERE a = ?2) + (SELECT COUNT(*) FROM rachas WHERE b = ?2) < ${MAXIMO}`;
    if (post && ruta === '/crear') {
      const espera = (await mias()).find(r => !r.b); if (espera) return da({ codigo: espera.codigo });   // una invitación sin usar vale para la siguiente
      const c = nuevoCodigo(), r = await db.prepare(`INSERT INTO rachas (codigo, a, n, dia, t) SELECT ?1, ?2, 0, ?3, ?4 WHERE ${lleno}`).bind(c, pid, antes(fecha), ahora).run();
      if (!(r.meta?.changes ?? r.changes)) throw new Fallo(409, `Ya tienes ${MAXIMO} rachas. Deja una para empezar otra.`);
      return da({ codigo: c });
    }
    if (post && ['/unirse', '/dejar', '/toque'].includes(ruta)) {
      const r = codigoOk(b.c) && await db.prepare('SELECT codigo, a, b FROM rachas WHERE codigo = ?1').bind(b.c).first(), mia = r && (r.a === pid || r.b === pid);
      if (!r || ruta !== '/unirse' && !mia) throw new Fallo(404, 'Esa racha ya no existe.');
      if (ruta === '/unirse') {
        if (r.b === pid) return da({ codigo: r.codigo });
        if (r.a === pid) throw new Fallo(409, 'Es tu propia invitación: mándasela a otra persona.');
        const ya = (await mias()).find(x => x.b && (x.a === r.a || x.b === r.a)); if (ya) throw new Fallo(409, 'Ya tenéis una racha los dos.');
        // Empieza hoy: `dia`, ayer. En una sola orden, por si dos abren el enlace a la vez.
        const u = await db.prepare(`UPDATE rachas SET b = ?2, n = 0, dia = ?3, t = ?4 WHERE codigo = ?1 AND b IS NULL AND ${lleno}`).bind(r.codigo, pid, antes(fecha), ahora).run();
        if (!(u.meta?.changes ?? u.changes)) throw new Fallo(409, r.b || (await mias()).length < MAXIMO ? 'Esa racha ya la tienen dos personas.' : `Ya tienes ${MAXIMO} rachas. Deja una para entrar en esta.`);
        return da({ codigo: r.codigo });
      }
      if (ruta === '/dejar') { await db.prepare('DELETE FROM rachas WHERE codigo = ?1').bind(r.codigo).run(); return da(); }
      const x = (await lista()).find(y => y.codigo === r.codigo);
      if (!x.otro) throw new Fallo(409, 'Aún no ha entrado nadie.');
      if (x.el || x.toque) return da();   // ya ha respondido, o ya se le avisó hoy: nada que mandar
      if (descansa) throw new Fallo(409, 'Hoy no hay preguntas.');
      const k = r.a === pid ? 'ta' : 'tb', u = await db.prepare(`UPDATE rachas SET ${k} = ?2 WHERE codigo = ?1 AND ${k} IS NOT ?2`).bind(r.codigo, fecha).run();
      const de = await db.prepare(`SELECT ${nombre('?1')} AS n`).bind(pid).first();
      return da((u.meta?.changes ?? u.changes) ? { aviso: { para: x.otro.pid, de: de.n } } : {});
    }
    throw new Fallo(404, 'no encontrado');
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Las rachas no responden ahora.' }, e.estado || 500);
  }
}
