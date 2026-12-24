// Mazos de la plataforma: mismo contenido para todos, sin archivos que descargar. La lista de tarjetas (sin texto) la ve quien
// tiene acceso; el texto se pide por tandas y cada cuenta recibe como mucho TOPE tarjetas nunca vistas al día.
import { Fallo, quien, quienDemo, esAdmin } from './persona.js';
import { acceso, darAcceso, apuntaDemo, bcmAbierta } from './acceso.js';
export const TOPE = 700, TANDA = 60, POR_PAQUETE = 40;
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
    if (req.method === 'GET' && ruta === '/oficiales') return new Response((await archivo(env, 'oficiales.json')).body, { headers: cabeceras });   // solo ids: vale también para quien importa los archivos a mano
    // Los de la Comunidad de Madrid ('bcm') se pagan aparte y tienen su demo. Al pedir un mazo, manda de quién es, no lo que diga la web.
    const sk = req.method === 'POST' ? b.sk : url.searchParams.get('sk'), lista = await leer(env, 'mazos.json'), demoBcm = await archivo(env, 'demo-bcm.json').then(r => r.json(), () => null);
    const bcm = ruta === '' ? url.searchParams.get('opo') === 'bcm' : !!sk && (sk === demoBcm?.sk || lista.some(m => m.sk === sk && m.opo)), opo = bcm ? 'bcm' : '';
    const { dueno, puede: tiene } = await acceso(db, y, bcm ? 'bcm-mazos' : 'mazos', ahora, ruta === ''), cerrada = bcm && !dueno && !bcmAbierta(env), puede = tiene && !cerrada;
    // La demo la puede probar cualquiera, también sin cuenta (24/12); quien ya tiene los mazos no la necesita.
    const demo = cerrada ? null : bcm ? demoBcm : await archivo(env, 'demo.json').then(r => r.json(), () => null);
    if (req.method === 'GET' && ruta === '') return responder({ acceso: puede, ...(dueno && { todo: true }), mazos: puede ? lista.filter(m => (m.opo || '') === opo) : [], ...(demo && { demo }) });   // también a quien la tiene: el administrador la prueba con «Ver como alumno»
    if (!puede && (!demo || sk !== demo.sk)) throw new Fallo(403, 'No tienes acceso a este mazo.');
    if (!SK.test(sk || '')) throw new Fallo(400, 'Falta el mazo.');
    if (req.method === 'GET' && ruta === '/lista') return new Response((await archivo(env, sk + '/lista.json')).body, { headers: cabeceras });
    if (req.method !== 'POST' || ruta !== '/tarjetas') throw new Fallo(404, 'no encontrado');

    if (!Array.isArray(b.ids) || !b.ids.length || b.ids.length > TANDA) throw new Fallo(400, `Pide entre 1 y ${TANDA} tarjetas.`);
    const donde = await leer(env, sk + '/bloques.json'), pedidas = [...new Set(b.ids.map(String))].filter(id => Object.hasOwn(donde, id));
    // La demo es igual para todos y no cuenta para el tope: sin cuenta no se apunta qué tarjetas ha recibido.
    const { results } = y.invitado ? { results: [] } : await db.prepare('SELECT mazo, dia, ids FROM maz_entregas WHERE pid = ?1 AND (mazo = ?2 OR dia = ?3)').bind(y.pid, sk, fecha).all();
    const dadas = new Set(); let hoy = 0;
    for (const r of results) { const L = JSON.parse(r.ids); if (r.mazo === sk) L.forEach(x => dadas.add(x)); if (r.dia === fecha) hoy += L.length; }
    // Volver a pedir una ya entregada (otro dispositivo, una corrección) no cuenta.
    const nuevas = pedidas.filter(id => !dadas.has(id)).slice(0, dueno ? TANDA : Math.max(0, TOPE - hoy)), van = pedidas.filter(id => dadas.has(id)).concat(nuevas);
    const bloques = await Promise.all([...new Set(van.map(id => donde[id]))].map(n => leer(env, `${sk}/b${n}.json`))), todo = Object.assign({}, ...bloques);
    if (nuevas.length && !dueno && !y.invitado) await db.prepare(`INSERT INTO maz_entregas (pid, dia, mazo, ids) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (pid, dia, mazo) DO UPDATE SET
      ids = (SELECT json_group_array(value) FROM (SELECT value FROM json_each(maz_entregas.ids) UNION SELECT value FROM json_each(excluded.ids)))`).bind(y.pid, fecha, sk, JSON.stringify(nuevas)).run();
    if (nuevas.length && sk === demo?.sk) await apuntaDemo(db, y.pid, bcm ? 'bcm-monkey' : 'monkey', fecha);
    const k = await firmaDe(env), e = ahora + VIDA, fotos = [...new Set(van.flatMap(id => (todo[id].m || []).map(m => m.s)))], paquetes = [];
    for (let i = 0; i < fotos.length; i += POR_PAQUETE) { const l = fotos.slice(i, i + POR_PAQUETE); paquetes.push({ l, e, f: hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${l}|${e}`))) }); }
    return responder({ tarjetas: Object.fromEntries(van.map(id => [id, todo[id]])), paquetes, tope: pedidas.length > van.length });
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(e);
    return responder({ error: e instanceof Fallo ? e.message : 'Los mazos no responden ahora. Prueba dentro de un rato.' }, e.estado || 500);
  }
}
