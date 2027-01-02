// Los Chulitos y mensajes que siguen llegando a Firestore desde webs sin actualizar pasan a Cloudflare (servidor/src/buzon.js). La primera vez, todos; después, los de las últimas
// horas. Lo lanza cuota.yml. Sobra cuando nadie tenga la web de antes del 2/1/2027.
// Uso: node scripts/buzon-trae.mjs → dice cuántos, sin tocar nada · node scripts/buzon-trae.mjs si → los pasa
const HORAS = 6, DIAS = 7;
export const chulito = (id, x) => [id, x.from, x.to, String(x.fromName || '').slice(0, 30), String(x.toName || '').slice(0, 30), String(x.dia || ''), +x.t || 0, x.usado ? 1 : 0, x.q == null ? null : String(x.q), x.res ?? null, x.t2 ?? null, x.visto ? 1 : 0];
export const charla = (id, x) => [id, x.de, x.para, JSON.stringify(x.m), x.t?.toMillis?.() ?? (+x.t || 0)];
export const SQL = {
  chulitos: 'INSERT INTO chulitos (id, de, para, de_n, para_n, dia, t, usado, q, res, t2, visto) SELECT json_extract(value, \'$[0]\'), json_extract(value, \'$[1]\'), json_extract(value, \'$[2]\'), json_extract(value, \'$[3]\'), json_extract(value, \'$[4]\'), json_extract(value, \'$[5]\'), json_extract(value, \'$[6]\'), json_extract(value, \'$[7]\'), json_extract(value, \'$[8]\'), json_extract(value, \'$[9]\'), json_extract(value, \'$[10]\'), json_extract(value, \'$[11]\') FROM json_each(?1) WHERE true ON CONFLICT (id) DO NOTHING',
  // Una conversación solo se cambia si la de Firestore es posterior.
  charlas: 'INSERT INTO charlas (id, de, para, m, t) SELECT json_extract(value, \'$[0]\'), json_extract(value, \'$[1]\'), json_extract(value, \'$[2]\'), json_extract(value, \'$[3]\'), json_extract(value, \'$[4]\') FROM json_each(?1) WHERE true ON CONFLICT (id) DO UPDATE SET de = excluded.de, para = excluded.para, m = excluded.m, t = excluded.t WHERE excluded.t > charlas.t',
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: cuenta, FIREBASE_SA } = process.env, D1 = `https://api.cloudflare.com/client/v4/accounts/${cuenta}/d1/database`, si = process.argv[2] === 'si', ahora = Date.now();
  const cf = async (url, body) => { const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) }), j = await r.json(); if (!j.success) throw new Error(`Cloudflare ${r.status}: ${JSON.stringify(j.errors)}`); return j.result; };
  const base = (await cf(D1 + '?name=test-bombero')).find(x => x.name === 'test-bombero').uuid, sql = async (sql, ...params) => (await cf(`${D1}/${base}/query`, { sql, params }))[0].results;
  let nuevo = true; try { nuevo = !(await sql('SELECT 1 AS si FROM chulitos LIMIT 1')).length; } catch (e) { if (si) throw e; }   // sin publicar, la tabla no existe
  const { default: admin } = await import('firebase-admin'); admin.initializeApp({ credential: admin.credential.cert(JSON.parse(FIREBASE_SA)) });
  const db = admin.firestore(), desde = nuevo ? 0 : ahora - HORAS * 36e5, T = admin.firestore.Timestamp.fromMillis;
  const C = (await db.collection('sabotajes').where('t', '>=', desde).get()).docs.map(d => chulito(d.id, d.data())).filter(x => x[1] && x[2] && (!x[7] || !x[11]));   // los ya gastados y vistos no hacen falta
  const M = (await db.collection('charlas').where('t', '>=', T(Math.max(desde, ahora - DIAS * 864e5))).get()).docs.map(d => charla(d.id, d.data()));
  const viejas = (await db.collection('charlas').where('t', '<', T(ahora - DIAS * 864e5)).get()).docs;   // las borraba la web al abrirse
  console.log(`${nuevo ? 'Primera vez' : 'Últimas horas'}: ${C.length} Chulitos (${C.filter(x => !x[7]).length} sin gastar), ${M.length} conversaciones; ${viejas.length} caducadas.`);   // solo totales: el registro es público
  if (si) { for (const [t, L] of [['chulitos', C], ['charlas', M]]) for (let i = 0; i < L.length; i += 100) await sql(SQL[t], JSON.stringify(L.slice(i, i + 100))); for (const d of viejas) await d.ref.delete(); console.log('Hecho.'); }
  process.exit(0);
}
