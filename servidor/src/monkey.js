// Sincronización de Monkey en Cloudflare (18/12/2026, Pedro: «sí a todo»). Sustituye a la de Firestore (monkey/sync.js), que gastaba la
// mayoría de las lecturas de Firebase. Mismo modelo: el estado de todo (la «foto») y, encima, los envíos de cada dispositivo
// ({clave: {s, m}}: estado compacto y su marca; en cada clave gana la marca mayor). Aquí cada envío es una fila con un número que solo
// sube (v): cada dispositivo pide «lo que haya después del v que ya tengo», sin horas ni relojes. Sin escuchas en tiempo real: como
// Anki, el dispositivo pregunta al abrir, al volver a la pestaña, cada pocos minutos estudiando y con el botón.
// El plan gratis de Workers da 10 ms de procesador por petición: nada de leer y reescribir JSON grandes aquí. La foto es una fila por
// clave (mk_estado) y los envíos se juntan en ella con una sola orden de SQLite; las respuestas se arman con el texto tal cual.
import { Fallo, quien } from './persona.js';
export const MAX_ENVIO = 900_000, JUNTAR_CON = 150, JUNTAR_TRAS = 2 * 864e5, BLOQUEO = 5 * 6e4, PAGINA = 2500;
// Topes por cuenta y día (25/12): sin ellos, una sola cuenta podía llenar la base de datos y gastar sus escrituras. Volver a mandarlo todo son unas 14.000 claves
// y 4-5 MB por dispositivo; estudiar, un envío de menos de 150 KB cada 20 s como mucho. Al llegar, el dispositivo se lo guarda y lo manda al día siguiente.
export const TOPE_ENVIOS = 4000, TOPE_CLAVES = 100_000, TOPE_LETRAS = 60_000_000;
const objeto = x => !!x && typeof x === 'object';
// Lo que SQLite no podría leer después (un texto donde va el estado) dejaría a esa cuenta sin sincronizar.
const entradaOk = ([k, x]) => k.length <= 1000 && objeto(x) && !Array.isArray(x) && (x.s == null || objeto(x.s)) && (x.m == null || Number.isFinite(x.m));
const DEV = /^[A-Za-z0-9_-]{1,64}$/;

// Mete en la foto los envíos que hay: en cada clave gana la marca mayor (a igualdad, el envío posterior).
// Lo que vuelve a «nueva» (vacío o {nv:1}) o es temporal (k:) no ocupa sitio.
async function juntar(db, pid, ahora) {
  const ult = await db.prepare('SELECT MAX(v) AS v FROM mk_envios WHERE pid = ?1').bind(pid).first();
  if (!ult?.v) return null;
  await db.batch([
    db.prepare(`INSERT INTO mk_estado (pid, k, s, m) SELECT ?1, j.key, json_extract(j.value, '$.s'), IFNULL(json_extract(j.value, '$.m'), 0)
      FROM mk_envios e, json_each(e.e) j WHERE e.pid = ?1 AND e.v <= ?2 ORDER BY e.v
      ON CONFLICT (pid, k) DO UPDATE SET s = excluded.s, m = excluded.m WHERE excluded.m >= mk_estado.m`).bind(pid, ult.v),
    // Solo entre lo que acaba de entrar: recorrer toda la foto eran 14.000 filas cada vez (22/12).
    db.prepare(`DELETE FROM mk_estado WHERE pid = ?1 AND k IN (SELECT j.key FROM mk_envios e, json_each(e.e) j WHERE e.pid = ?1 AND e.v <= ?2)
      AND (k LIKE 'k:%' OR (k LIKE 'c:%' AND (s IS NULL OR s = '{}' OR s = '{"nv":1}')))`).bind(pid, ult.v),
    db.prepare('DELETE FROM mk_envios WHERE pid = ?1 AND v <= ?2').bind(pid, ult.v),
    db.prepare('UPDATE mk_cuenta SET hasta = ?2, t = ?3, n = (SELECT COUNT(*) FROM mk_envios WHERE pid = ?1), t0 = (SELECT MIN(t) FROM mk_envios WHERE pid = ?1) WHERE pid = ?1').bind(pid, ult.v, ahora),
  ]);
  return ult.v;
}
const texto = (cabeceras, cuerpo) => new Response(cuerpo, { headers: { ...cabeceras, 'content-type': 'application/json; charset=utf-8' } });

export async function atenderMonkey(req, env, { ahora, responder, cabeceras = {} }) {
  try {
    const url = new URL(req.url), bcm = url.pathname.startsWith('/monkey/bcm/'), ruta = url.pathname.slice((bcm ? '/monkey/bcm' : '/monkey').length), db = env.DB;
    let b = {};
    if (req.method === 'POST') { const t = await req.text(); if (t.length > MAX_ENVIO + 2000) throw new Fallo(413, 'Demasiados datos de una vez.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    const y = await quien(req, env, req.method === 'POST' ? b.yo : url.searchParams.get('yo'), ahora), pid = y.pid + (bcm ? '|bcm' : '');   // la Comunidad de Madrid, en su propio espacio (24/12). Va en la ruta: un servidor sin esto contesta 404 en vez de mezclarla

    // Lo que hay después de «v». Si el dispositivo se quedó antes de la foto (o empieza de cero), «foto: true»: que la pida por páginas.
    if (ruta === '/cambios' && req.method === 'GET') {
      const v = Math.max(0, Number(url.searchParams.get('v')) || 0);
      // Cada pocos minutos pregunta cada dispositivo: aquí se lee 1 fila (la cuenta de la persona) más los envíos nuevos.
      let base = await db.prepare('SELECT hasta, n, t0 FROM mk_cuenta WHERE pid = ?1').bind(pid).first();
      if (url.searchParams.has('mira')) return responder({ hay: !!base });   // ¿esta cuenta ya está en la nube? (para que todos sus dispositivos se pasen)
      if (base?.n && (base.n >= JUNTAR_CON || ahora - base.t0 > JUNTAR_TRAS)) base = { hasta: await juntar(db, pid, ahora), n: 0 };
      const foto = !!base && v < base.hasta, desde = foto ? base.hasta : v;
      const { results } = await db.prepare('SELECT v, dev, e FROM mk_envios WHERE pid = ?1 AND v > ?2 ORDER BY v').bind(pid, desde).all();
      const ultimo = results.length ? results.at(-1).v : Math.max(desde, base?.hasta || 0);
      return texto(cabeceras, `{"v":${ultimo},"hay":${!!base},"foto":${foto},"hasta":${base?.hasta || 0},"envios":[${results.map(r => `{"v":${r.v},"dev":${JSON.stringify(r.dev)},"e":${r.e}}`).join(',')}]}`);
    }
    // La foto, por páginas de claves (las que van después de «tras»). La arma SQLite, sin pasar por el procesador del servidor.
    if (ruta === '/foto' && req.method === 'GET') {
      const tras = String(url.searchParams.get('tras') || '');
      const r = await db.prepare(`SELECT json_group_object(k, json_object('s', json(s), 'm', m)) AS j, COUNT(*) AS n, MAX(k) AS ult
        FROM (SELECT k, s, m FROM mk_estado WHERE pid = ?1 AND k > ?2 ORDER BY k LIMIT ?3)`).bind(pid, tras, PAGINA).first();
      return texto(cabeceras, `{"e":${r?.n ? r.j : '{}'},"sigue":${(r?.n || 0) >= PAGINA},"tras":${JSON.stringify(r?.ult || tras)}}`);
    }
    // Un envío del dispositivo: lo que ha cambiado desde el anterior. La primera vez de todas (o al pasar desde Firebase), todo lo
    // suyo en varios envíos: se juntan igual que los demás y, si dos dispositivos lo hacen a la vez, en cada tarjeta gana lo más reciente.
    if (ruta === '/envio' && req.method === 'POST') {
      if (typeof b.dev !== 'string' || !DEV.test(b.dev)) throw new Fallo(400, 'Falta el dispositivo.');
      if (!b.e || typeof b.e !== 'object' || Array.isArray(b.e) || !Object.keys(b.e).length) throw new Fallo(400, 'No hay nada que guardar.');
      const E = Object.entries(b.e), e = JSON.stringify(b.e); if (!E.every(entradaOk)) throw new Fallo(400, 'Datos no válidos.');
      const cabe = await db.prepare(`INSERT INTO mk_tope (pid, dia, n, claves, letras) VALUES (?1, ?2, 1, ?3, ?4) ON CONFLICT (pid) DO UPDATE SET dia = excluded.dia, n = CASE WHEN dia = excluded.dia THEN n ELSE 0 END + 1,
        claves = CASE WHEN dia = excluded.dia THEN claves ELSE 0 END + excluded.claves, letras = CASE WHEN dia = excluded.dia THEN letras ELSE 0 END + excluded.letras
        WHERE dia <> excluded.dia OR n < ?5 AND claves + excluded.claves <= ?6 AND letras + excluded.letras <= ?7 RETURNING n`).bind(y.pid, Math.floor(ahora / 864e5), E.length, e.length, TOPE_ENVIOS, TOPE_CLAVES, TOPE_LETRAS).first();
      if (!cabe) throw new Fallo(429, 'Has guardado demasiado hoy. Mañana sigue solo.');
      const [r] = await db.batch([db.prepare('INSERT INTO mk_envios (pid, dev, t, e) VALUES (?1, ?2, ?3, ?4) RETURNING v').bind(pid, b.dev, ahora, e),
        db.prepare('INSERT INTO mk_cuenta (pid, hasta, t, n, t0) VALUES (?1, 0, ?2, 1, ?2) ON CONFLICT (pid) DO UPDATE SET n = n + 1, t0 = IFNULL(t0, ?2)').bind(pid, ahora)]);
      return responder({ v: r.results[0].v });
    }
    // Un solo dispositivo estudiando a la vez (como el bloqueo de Firestore). que: coger, renovar o soltar.
    if (ruta === '/bloqueo' && req.method === 'POST') {
      if (typeof b.dev !== 'string' || !DEV.test(b.dev)) throw new Fallo(400, 'Falta el dispositivo.');
      if (b.que === 'soltar') { await db.prepare('DELETE FROM mk_bloqueo WHERE pid = ?1 AND dev = ?2').bind(pid, b.dev).run(); return responder({ ok: true }); }
      const r = await db.prepare(`INSERT INTO mk_bloqueo (pid, dev, hasta) VALUES (?1, ?2, ?3) ON CONFLICT (pid) DO UPDATE SET dev = ?2, hasta = ?3
        WHERE mk_bloqueo.dev = ?2 OR mk_bloqueo.hasta < ?4 RETURNING dev`).bind(pid, b.dev, ahora + BLOQUEO, ahora).first();
      return responder({ ok: !!r });
    }
    throw new Fallo(404, 'No encontrado.');
  } catch (e) {
    if (e instanceof Fallo) return responder({ error: e.message }, e.estado);
    console.error('[monkey]', e); return responder({ error: 'Error del servidor.' }, 500);
  }
}
