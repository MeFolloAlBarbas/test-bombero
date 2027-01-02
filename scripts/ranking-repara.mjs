// Los puntos del ranking los cuenta el servidor (rk_semana y rk_des, servidor/schema.sql). Aquí, cada hora: se comprueban contra las respuestas guardadas y se copian a rk/todo de
// Firestore, que es lo que enseña la web si el servidor no contesta. Hasta el 2/1/2027 los escribía el móvil de cada uno. Lo lanza cuota.yml.
// Uso: node scripts/ranking-repara.mjs     → dice qué cambiaría, sin tocar nada
//      node scripts/ranking-repara.mjs si  → lo corrige
import '../dia.js';
const { Dia } = globalThis;

// Qué hay que cambiar en rk/todo para que diga lo del servidor: [[pid, semana, valor, o undefined si sobra]]. p: lo que hay · F: filas de rk_semana · D: de rk_des · ult(sem): la última
// hora de su sábado. Una semana sin ninguna fila en el servidor no se toca: antes que borrarla entera, algo va mal.
export function copia(p, F, D, ult, ahora) {
  const S = {}, sems = new Set(F.map(f => f.sem)), L = [], igual = (a, b) => JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b).sort());
  for (const { sem, pid, resp, ok, ko, sab } of F) (S[pid] ||= {})[sem] = { neta: Math.round((ok - 0.33 * ko) * 100) / 100, resp, ok, ...(sab != null && sab >= ult(sem) && { fin: true }) };
  for (const d of D) if (S[d.pid]?.[d.sem]) S[d.pid][d.sem].des = { pts: d.pts, mejor: d.mejor, fallos: d.fallos, aciertos: d.aciertos, ini: d.ini, fin: !!d.fin || ahora > d.ini + 6e4 };
  const des = w => w?.des ? { ...w, des: JSON.stringify(Object.entries(w.des).sort()) } : w;
  for (const pid in p) for (const sem of sems) { const w = p[pid].weeks?.[sem], n = S[pid]?.[sem]; if (n ? !igual(des(w), des(n)) : w) L.push([pid, sem, n]); }
  return L;
}

// Lo que debe decir rk_semana (servidor/schema.sql) de cada persona, contado desde cero. R: las respuestas de la semana · sab: su sábado. → Map pid → [resp, ok, ko, sab]
export function cuentas(R, byId, sab) {
  const M = new Map();
  for (const r of R) {
    const s = M.get(r.pid) || [0, 0, 0, null], q = byId(r.id), v = q ? Dia.codigo({ id: r.id, a: r.a, ...(r.wa != null && { wa: r.wa }) }, q) : 'b';
    s[0]++; if (v === 'o') s[1]++; else if (v !== 'b') s[2]++; if (r.dia === sab) s[3] = Math.max(s[3] ?? 0, r.hora);
    M.set(r.pid, s);
  }
  return M;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: cuenta, FIREBASE_SA } = process.env, D1 = `https://api.cloudflare.com/client/v4/accounts/${cuenta}/d1/database`;
  const cf = async (url, body) => { const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) }), j = await r.json(); if (!j.success) throw new Error(`Cloudflare ${r.status}: ${JSON.stringify(j.errors)}`); return j.result; };
  const base = (await cf(D1 + '?name=test-bombero')).find(x => x.name === 'test-bombero').uuid;
  const sql = async (sql, ...params) => (await cf(`${D1}/${base}/query`, { sql, params }))[0].results;
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date()), M = Dia.lunes(hoy);
  const R = await sql('SELECT pid, dia, hora, id, a, wa, t FROM dia_resp WHERE dia >= ?1', M);
  const C = new Map((await sql("SELECT id, json_extract(j, '$.c') AS c FROM preguntas WHERE id IN (SELECT value FROM json_each(?1))", JSON.stringify([...new Set(R.map(r => r.id))]))).map(x => [x.id, x]));

  const sabado = m => Dia.keyOf(Dia.parse(m) + 5 * 864e5), sab = sabado(M), ant = Dia.keyOf(Dia.parse(M) - 7 * 864e5), DESDE = '2026-12-28';   // la primera semana que cuenta el servidor

  // Solo totales: el registro es público.
  {
    const bien = cuentas(R, id => C.get(id), sab), hay = new Map((await sql('SELECT pid, resp, ok, ko, sab FROM rk_semana WHERE sem = ?1', M)).map(x => [x.pid, [x.resp, x.ok, x.ko, x.sab]]));
    const mal = [...bien].filter(([pid, s]) => String(s) !== String(hay.get(pid)) && !((hay.get(pid)?.[0] || 0) > s[0]));   // con más respuestas que aquí, ha contestado mientras se miraba
    console.log(`Ranking del servidor: ${bien.size} personas, ${mal.length} no cuadran, ${[...hay.keys()].filter(p => !bien.has(p)).length} de más.`);
    if (process.argv[2] === 'si') for (const [pid, s] of mal) await sql('INSERT INTO rk_semana VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (sem, pid) DO UPDATE SET resp = ?3, ok = ?4, ko = ?5, sab = ?6 WHERE resp <= ?3', M, pid, ...s);
  }

  const { default: admin } = await import('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(FIREBASE_SA)) });
  const F = admin.firestore, ref = F().doc('rk/todo'), sems = [ant, M].filter(m => m >= DESDE), en = JSON.stringify(sems);
  const filas = await sql('SELECT * FROM rk_semana WHERE sem IN (SELECT value FROM json_each(?1))', en), des = await sql('SELECT * FROM rk_des WHERE sem IN (SELECT value FROM json_each(?1))', en);
  const H = new Map((await sql('SELECT fecha, ids FROM plan WHERE fecha IN (SELECT value FROM json_each(?1))', JSON.stringify(sems.map(sabado)))).map(x => [x.fecha, Dia.horas(JSON.parse(x.ids)).at(-1)]));
  await F().runTransaction(async t => {
    const p = (await t.get(ref)).data()?.p || {}, L = copia(p, filas, des, m => H.get(sabado(m)) ?? 99, Date.now());
    console.log(`Copia en Firestore: ${Object.keys(p).length} personas, ${L.length} filas que cambiar, ${L.filter(x => !x[2]).length} que sobran, ${new Set(filas.filter(f => !p[f.pid]).map(f => f.pid)).size} con puntos y sin nombre allí.`);
    if (process.argv[2] !== 'si') return;
    if (L.length) { t.update(ref, ...L.flatMap(([pid, m, n]) => [new F.FieldPath('p', pid, 'weeks', m), n || F.FieldValue.delete()])); console.log('Copiadas.'); }
    // Lo único que se lee sin perfil: quién sigue en el ranking y su carta, sin nombres. Lo usa servidor/src/semana.js.
    t.set(F().doc('rk/publico'), { p: Object.fromEntries(Object.entries(p).map(([pid, v]) => [pid, { c: v.c || '' }])) });
  });
  process.exit(0);
}
