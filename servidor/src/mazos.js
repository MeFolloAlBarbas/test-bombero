// Mazos de la plataforma: mismo contenido para todos, sin archivos que descargar. La lista de tarjetas (sin texto) la ve quien
// tiene acceso; el texto se pide por tandas y cada cuenta recibe como mucho topeDia(fecha) tarjetas nunca vistas al día. Con SIN_ESTUDIAR recibidas en los
// últimos 7 días y sin responder, no llegan más nuevas hasta que las estudie (Pedro, 25/12). Pasados 7 días dejan de contar: así nadie se queda
// atascado por los mazos que ha dejado de estudiar.
import { Fallo, quien, quienDemo, esAdmin } from './persona.js';
import { acceso, esDueno, darAcceso, apuntaDemo, bcmAbierta } from './acceso.js';
import { TOPE as TOPE_TEST } from './test.js';
import { marca, marcaDe, marcasEn } from './marca.js';
import { abiertos, topeDia } from '../../monkey/abiertos.js';
import { antes as antesQueNadie } from './antes.js';
export const SIN_ESTUDIAR = 400, TANDA = 60, POR_PAQUETE = 40, VENTANA = 150;   // VENTANA: de las que faltan de un mazo, cuántas se pueden pedir, desde la primera (Pedro, 30/12: el mismo orden para todos)
const MARCA_TODOS = '2027-01-08';   // hasta entonces, solo a quien ya tiene la web que entiende la marca: con la anterior abierta, la tarjeta parecería incompleta
const VIDA = 15 * 6e4;   // lo que dura el permiso de un paquete de imágenes
const SK = /^[0-9a-f]{20}$/, SHA = /^[0-9a-f]{64}$/;

async function archivo(env, ruta) {
  const r = await env.ASSETS.fetch('https://mazos.local/' + ruta);
  if (!r.ok) throw new Fallo(404, 'Ese mazo no está disponible.');
  return r;
}
const leer = async (env, ruta) => (await archivo(env, ruta)).json();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
let llave;
async function firmaDe(env) {
  llave ??= await crypto.subtle.importKey('raw', new TextEncoder().encode((await env.DB.prepare('SELECT k FROM maz_firma').first()).k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  return llave;
}

// A quien se los ha dado el administrador no se le pone orden.
const enOrden = async (db, pid) => !await db.prepare('SELECT 1 AS si FROM maz_acceso WHERE pid = ?1').bind(pid).first();

// ¿Se puede empezar este mazo? Las reglas, en monkey/abiertos.js; aquí, «quedan» son las que no se le han entregado.
async function abierto(db, pid, m, lista, temas) {
  if (!m?.p) return true;
  const { results } = await db.prepare('SELECT mazo, SUM(json_array_length(ids)) AS n FROM maz_entregas WHERE pid = ?1 GROUP BY mazo').bind(pid).all(), n = new Map(results.map(r => [r.mazo, r.n]));
  return abiertos(lista.filter(x => x.p && (x.opo || '') === (m.opo || '')).map(x => ({ id: x.sk, nombre: x.mazo, p: x.p, nuevo: x.nuevo, quedan: x.o - (n.get(x.sk) || 0), total: x.o })), !!m.opo, temas).has(m.sk);
}

// Cuántas de estas tarjetas constan estudiadas en Monkey (monkey.js): en la foto o en los envíos que aún no se han juntado, de cualquiera de las dos oposiciones.
async function estudiadas(db, pid, claves) {
  return (await db.prepare(`WITH d AS (SELECT value AS k FROM json_each(?3))
    SELECT COUNT(*) AS n FROM (SELECT d.k FROM d CROSS JOIN mk_estado s ON s.pid IN (?1, ?2) AND s.k = d.k
      UNION SELECT j.key FROM mk_envios e, json_each(e.e) j WHERE e.pid IN (?1, ?2) AND j.key IN (SELECT k FROM d))`).bind(pid, pid + '|bcm', JSON.stringify(claves)).first()).n;
}

export async function atenderMazos(req, env, { fecha, ahora, responder, cabeceras }) {
  try {
    const url = new URL(req.url), ruta = url.pathname.slice('/mazos'.length), db = env.DB;
    let b = {}; if (req.method === 'POST') { const t = await req.text(); if (t.length > 6000) throw new Fallo(413, 'Demasiados datos.'); try { b = JSON.parse(t) || {}; } catch { throw new Fallo(400, 'Datos no válidos.'); } }
    // Imágenes de una tanda, seguidas en una sola respuesta: de una en una eran el 95 % de las peticiones. La firma demuestra que esta lista
    // la dio /tarjetas; `faltan` dice cuáles de ella no tiene aún el dispositivo, que separa los trozos por su tamaño.
    if (ruta === '/paquete' && req.method === 'POST') {
      const l = Array.isArray(b.l) ? b.l : [], faltan = Array.isArray(b.faltan) ? b.faltan : [];
      if (!l.length || l.length > POR_PAQUETE || !l.every(s => SHA.test(s)) || !SHA.test(b.f || '') || !(b.e > ahora)) throw new Fallo(403, 'Permiso caducado.');
      if (!faltan.length || new Set(faltan).size !== faltan.length || !faltan.every(i => Number.isInteger(i) && i >= 0 && i < l.length)) throw new Fallo(400, 'Datos no válidos.');
      if (!await crypto.subtle.verify('HMAC', await firmaDe(env), Uint8Array.from(b.f.match(/../g), x => parseInt(x, 16)), new TextEncoder().encode(`${l}|${b.e}`))) throw new Fallo(403, 'Permiso no válido.');
      const { readable, writable } = new TransformStream();
      (async () => { for (const i of faltan) await (await archivo(env, 'm/' + l[i])).body.pipeTo(writable, { preventClose: true }); await writable.close(); })().catch(e => { console.error(e); writable.abort(e).catch(() => {}); });
      return new Response(readable, { headers: { ...cabeceras, 'content-type': 'application/octet-stream' } });
    }
    const y = await (['', '/lista', '/tarjetas'].includes(ruta) ? quienDemo : quien)(req, env, req.method === 'POST' ? b.yo : url.searchParams.get('yo'), ahora);
    if (ruta === '/acceso') return responder(await darAcceso(db, y, 'mazos', ahora, req.method === 'POST' && b));
    if (req.method === 'GET' && ruta === '/demos') {   // Panel: cuántas personas han probado cada demo y cuántas de ellas por primera vez hoy
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      const { results } = await db.prepare('SELECT que, COUNT(*) AS n, COUNT(CASE WHEN dia = ?1 THEN 1 END) AS hoy FROM demos GROUP BY que').bind(fecha).all(), de = q => { const x = results.find(x => x.que === q); return { n: x?.n || 0, hoy: x?.hoy || 0 }; };
      return responder({ test: de('test'), monkey: de('monkey') });
    }
    if (req.method === 'GET' && ruta === '/descargas') {   // Panel: quién ha llegado cerca del tope diario, y cuántos días de los últimos 14. Solo informa: también le pasa a quien estudia mucho
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      const con = 'WITH con_acceso AS (SELECT pid FROM maz_acceso UNION SELECT pid FROM test_acceso UNION SELECT pid FROM licencias)', desde = new Date(Date.parse(fecha) - 13 * 864e5).toISOString().slice(0, 10), P = {};
      const [t, p] = await Promise.all([db.prepare(`${con} SELECT g.pid, e.dia, SUM(json_array_length(e.ids)) AS n FROM con_acceso g CROSS JOIN maz_entregas e ON e.pid = g.pid AND e.dia >= ?1 WHERE NOT EXISTS (SELECT 1 FROM maz_duenos d WHERE d.pid = g.pid) GROUP BY 1, 2 HAVING n >= ?2`).bind(desde, topeDia(fecha) * 0.8).all(),
        db.prepare(`${con} SELECT g.pid, e.dia, SUM(e.n) AS n FROM con_acceso g CROSS JOIN test_tandas e ON e.pid = g.pid AND e.dia >= ?1 WHERE NOT EXISTS (SELECT 1 FROM maz_duenos d WHERE d.pid = g.pid) GROUP BY 1, 2 HAVING SUM(e.n) >= ?2`).bind(desde, TOPE_TEST * 0.8).all()]);
      for (const [q, k] of [[t, 'mazos'], [p, 'test']]) for (const x of q.results) (P[x.pid] ||= { pid: x.pid, mazos: 0, test: 0 })[k]++;
      return responder({ lista: Object.values(P).sort((a, b) => b.mazos + b.test - a.mazos - a.test) });
    }
    if (req.method === 'POST' && ruta === '/marca') {   // Panel: de qué cuentas es un texto copiado
      if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
      const M = marcasEn(b.t || ''), k = await firmaDe(env), { results } = await db.prepare('SELECT pid FROM maz_acceso UNION SELECT pid FROM licencias').all(), pids = [];
      if (M.length) for (const { pid } of results) if (M.includes(await marcaDe(k, pid))) pids.push(pid);
      return responder({ marcas: M.length, pids });
    }
    if (ruta === '/antes') {   // Monkey de Pedro: lo que les sale a los demás y aún no ha mirado
      if (!await esDueno(db, y)) throw new Fallo(403, 'Solo para el administrador.');
      return responder(await antesQueNadie(db, r => leer(env, r), { opo: url.searchParams.get('opo') === 'bcm' ? 'bcm' : '', vista: req.method === 'POST' ? b : null, ahora }));
    }
    if (req.method === 'GET' && ruta === '/oficiales') return new Response((await archivo(env, 'oficiales.json')).body, { headers: cabeceras });   // solo ids: vale también para quien importa los archivos a mano
    // Los de la Comunidad de Madrid ('bcm') se pagan aparte y tienen su demo. Al pedir un mazo, manda de quién es, no lo que diga la web.
    const sk = req.method === 'POST' ? b.sk : url.searchParams.get('sk'), lista = await leer(env, 'mazos.json'), demoBcm = await archivo(env, 'demo-bcm.json').then(r => r.json(), () => null);
    const bcm = ruta === '' ? url.searchParams.get('opo') === 'bcm' : !!sk && (sk === demoBcm?.sk || lista.some(m => m.sk === sk && m.opo)), opo = bcm ? 'bcm' : '';
    const { dueno, puede: tiene } = await acceso(db, y, bcm ? 'bcm-mazos' : 'mazos', ahora, ruta === ''), cerrada = bcm && !dueno && !bcmAbierta(env), puede = tiene && !cerrada;
    // La demo la puede probar cualquiera, también sin cuenta (24/12); quien ya tiene los mazos no la necesita.
    const demo = cerrada ? null : bcm ? demoBcm : await archivo(env, 'demo.json').then(r => r.json(), () => null);
    if (req.method === 'GET' && ruta === '') return responder({ acceso: puede, ...(dueno && { todo: true }), ...(puede && !dueno && await enOrden(db, y.pid) && { enOrden: true }), mazos: puede ? lista.filter(m => (m.opo || '') === opo) : [], ...(demo && { demo }) });   // también a quien la tiene: el administrador la prueba con «Ver como alumno»
    if (req.method === 'GET' && ruta === '/tablas') {   // las tablas del temario: solo con acceso, nunca en la demo
      if (!puede || bcm) throw new Fallo(403, 'No tienes acceso a las tablas.');
      return new Response((await archivo(env, 'tablas.json')).body, { headers: cabeceras });
    }
    if (!puede && (!demo || sk !== demo.sk)) throw new Fallo(403, 'No tienes acceso a este mazo.');
    if (!SK.test(sk || '')) throw new Fallo(400, 'Falta el mazo.');
    if (req.method === 'GET' && ruta === '/lista') return new Response((await archivo(env, sk + '/lista.json')).body, { headers: cabeceras });
    if (req.method !== 'POST' || ruta !== '/tarjetas') throw new Fallo(404, 'no encontrado');

    if (!Array.isArray(b.ids) || !b.ids.length || b.ids.length > TANDA) throw new Fallo(400, `Pide entre 1 y ${TANDA} tarjetas.`);
    const donde = await leer(env, sk + '/bloques.json'), pedidas = [...new Set(b.ids.map(String))].filter(id => Object.hasOwn(donde, id));
    // La demo es igual para todos y no cuenta para el tope: sin cuenta no se apunta qué tarjetas ha recibido.
    const semana = new Date(Date.parse(fecha) - 6 * 864e5).toISOString().slice(0, 10);
    const { results } = y.invitado ? { results: [] } : await db.prepare('SELECT mazo, dia, ids FROM maz_entregas WHERE pid = ?1 AND (mazo = ?2 OR dia >= ?3)').bind(y.pid, sk, semana).all();
    const dadas = new Set(), recientes = []; let hoy = 0;
    for (const r of results) { const L = JSON.parse(r.ids); if (r.mazo === sk) L.forEach(x => dadas.add(x)); if (r.dia === fecha) hoy += L.length; if (r.dia >= semana && r.mazo !== demo?.sk) for (const x of L) recientes.push(`c:anki-card:${r.mazo}:${x}`); }
    // Volver a pedir una ya entregada (otro dispositivo, una corrección) no cuenta.
    let pide = pedidas.filter(id => !dadas.has(id)), antes = [], cerrado = false;
    // En orden: así un grupo no puede repartirse un mazo. A quien se lo ha dado el administrador, no: tiene tarjetas importadas a mano que aquí no constan.
    if (pide.length && !dueno && sk !== demo?.sk && await enOrden(db, y.pid)) {
      // Un tema ya empezado sigue abierto: las cuentas solo se hacen con el primero que se pide de cada uno.
      cerrado = !dadas.size && !await abierto(db, y.pid, lista.find(m => m.sk === sk), lista, b.temas);
      const orden = await leer(env, sk + '/orden.json'), mira = () => { const faltan = orden.filter(id => !dadas.has(id)), si = new Set(faltan.slice(0, VENTANA)); antes = pide.every(id => si.has(id)) ? [] : faltan.slice(0, TANDA); return si; };
      let si = mira();
      if (antes.length || cerrado) {   // una tarjeta que ha cambiado de mazo consta en el otro
        const otras = await db.prepare('SELECT ids FROM maz_entregas WHERE pid = ?1').bind(y.pid).all();
        const suyas = new Set(otras.results.flatMap(r => JSON.parse(r.ids))); for (const id of orden) if (suyas.has(id)) dadas.add(id);
        si = mira();
      }
      pide = pide.filter(id => dadas.has(id) || si.has(id) && !cerrado); if (cerrado) antes = [];
    }
    let caben = dueno ? TANDA : Math.max(0, topeDia(fecha) - hoy), porque = 'dia', max = SIN_ESTUDIAR;   // max: cuántas puede haber recibido en la semana, contando las estudiadas
    // Lo estudiado solo se mira si puede faltar sitio: son unas dos filas leídas por tarjeta.
    if (!dueno && Math.min(pide.length, caben) > SIN_ESTUDIAR - recientes.length) {
      max = SIN_ESTUDIAR + await estudiadas(db, y.pid, recientes); const sitio = Math.max(0, max - recientes.length);
      if (sitio < caben) { caben = sitio; porque = 'estudiar'; }
    }
    const nuevas = pide.slice(0, caben), van = [...new Set(pedidas.filter(id => dadas.has(id)).concat(nuevas))];
    const bloques = await Promise.all([...new Set(van.map(id => donde[id]))].map(n => leer(env, `${sk}/b${n}.json`))), todo = Object.assign({}, ...bloques);
    // El tope se vuelve a mirar en la misma orden que apunta la entrega: con muchas peticiones a la vez, todas habían leído el mismo «hoy» y pasaban.
    if (nuevas.length && !dueno && !y.invitado && !await db.prepare(`INSERT INTO maz_entregas (pid, dia, mazo, ids) SELECT ?1, ?2, ?3, ?4
      WHERE (SELECT IFNULL(SUM(json_array_length(ids)), 0) FROM maz_entregas WHERE pid = ?1 AND dia = ?2) + ?5 <= ?6
      AND (?3 = ?7 OR (SELECT IFNULL(SUM(json_array_length(ids)), 0) FROM maz_entregas WHERE pid = ?1 AND dia >= ?8 AND mazo <> ?7) + ?5 <= ?9) ON CONFLICT (pid, dia, mazo) DO UPDATE SET
      ids = (SELECT json_group_array(value) FROM (SELECT value FROM json_each(maz_entregas.ids) UNION SELECT value FROM json_each(excluded.ids))) RETURNING 1 AS si`).bind(y.pid, fecha, sk, JSON.stringify(nuevas), nuevas.length, topeDia(fecha), demo?.sk || '', semana, max).first()) throw new Fallo(429, 'Demasiadas peticiones a la vez. Prueba dentro de un momento.');
    if (nuevas.length && sk === demo?.sk) await apuntaDemo(db, y.pid, bcm ? 'bcm-monkey' : 'monkey', fecha);
    const mia = !dueno && !y.invitado && sk !== demo?.sk && (b.v === 2 || fecha >= MARCA_TODOS) && await marcaDe(await firmaDe(env), y.pid);
    const k = await firmaDe(env), e = ahora + VIDA, fotos = [...new Set(van.flatMap(id => (todo[id].m || []).map(m => m.s)))], paquetes = [];
    for (let i = 0; i < fotos.length; i += POR_PAQUETE) { const l = fotos.slice(i, i + POR_PAQUETE); paquetes.push({ l, e, f: hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${l}|${e}`))) }); }
    return responder({ tarjetas: Object.fromEntries(van.map(id => [id, mia ? marca(todo[id], mia) : todo[id]])), paquetes, tope: pedidas.length > van.length && (nuevas.length < pide.length ? porque : cerrado ? 'tema' : antes.length ? 'orden' : porque), ...(antes.length && { antes }) });
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Los mazos no responden ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
