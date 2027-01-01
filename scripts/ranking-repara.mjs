// El ranking lo escribe el dispositivo de cada uno, y a veces se queda atrás o mal: del 20 al 22/12, sin la solución de una pregunta, la apuntaba
// como fallada (383d051), y si se cierra la web antes de enviar no llega nada. Aquí la semana en curso se rehace con las respuestas que guarda el servidor.
// Lo lanza cuota.yml (cada hora y tras cada aviso). Sobra cuando el ranking salga entero del servidor.
// Uso: node scripts/ranking-repara.mjs     → dice qué cambiaría, sin tocar nada
//      node scripts/ranking-repara.mjs si  → lo corrige
import '../dia.js';
const { Dia } = globalThis;

// w: la semana de una fila · resp: sus respuestas en el servidor [{id, a, wa}] · byId: id → {c} · fin: ya ha respondido la última del sábado. Devuelve la semana
// corregida, o null si ya está bien. Siempre sin ans (26/12): lo lee todo el que tiene perfil y decía cuál es la buena de hoy. Las webs sin actualizar aún lo mandan.
export function repara(w, resp, byId, fin = false) {
  const { ans: suyas, ...r } = w, ans = { ...suyas };
  for (const id in ans) { const q = byId(+id); if (q && ans[id] === 'x' + q.c) ans[id] = 'o'; }   // «fallada» con la opción buena
  for (const { id, a, wa } of resp) { const q = byId(id); if (q && !Dia.sinSolucion(q)) ans[id] = Dia.codigo({ id, a, ...(wa != null && { wa }) }, q); }
  const L = Object.values(ans), ok = L.filter(x => x === 'o').length, ko = L.filter(x => x[0] === 'x').length;
  // Si el servidor tiene menos respuestas que la fila y ya no se sabe cuáles son las demás, los puntos no se tocan.
  const n = { ...r, ...((suyas || L.length >= (w.resp || 0)) && { ok, neta: Math.round((ok - 0.33 * ko) * 100) / 100, resp: Math.max(w.resp || 0, L.length) }), ...((fin || w.fin) && { fin: true }) };
  return !suyas && n.ok === w.ok && n.neta === w.neta && n.resp === w.resp && n.fin === w.fin ? null : n;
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

  const sab = Dia.keyOf(Dia.parse(M) + 5 * 864e5), plan = JSON.parse((await sql('SELECT ids FROM plan WHERE fecha = ?1', sab))[0]?.ids || 'null'), ult = plan && Dia.horas(plan).at(-1);

  // El ranking del servidor, que aún no se enseña. Solo totales: el registro es público. Si falla, el de siempre se corrige igual.
  try {
    const bien = cuentas(R, id => C.get(id), sab), hay = new Map((await sql('SELECT pid, resp, ok, ko, sab FROM rk_semana WHERE sem = ?1', M)).map(x => [x.pid, [x.resp, x.ok, x.ko, x.sab]]));
    const mal = [...bien].filter(([pid, s]) => String(s) !== String(hay.get(pid)) && !((hay.get(pid)?.[0] || 0) > s[0]));   // con más respuestas que aquí, ha contestado mientras se miraba
    console.log(`Ranking del servidor: ${bien.size} personas, ${mal.length} no cuadran, ${[...hay.keys()].filter(p => !bien.has(p)).length} de más.`);
    if (process.argv[2] === 'si') for (const [pid, s] of mal) await sql('INSERT INTO rk_semana VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (sem, pid) DO UPDATE SET resp = ?3, ok = ?4, ko = ?5, sab = ?6 WHERE resp <= ?3', M, pid, ...s);
  } catch (e) { console.log('Ranking del servidor, sin comparar:', e.message); }

  const { default: admin } = await import('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(FIREBASE_SA)) });
  const F = admin.firestore, ref = F().doc('rk/todo'), todas = w => w.resp > 0 && !w.ok && w.neta < 0;
  await F().runTransaction(async t => {
    const p = (await t.get(ref)).data()?.p || {}, cambios = [], tras = [];
    for (const pid in p) { const w = p[pid].weeks?.[M]; if (!w?.resp) continue;
      const n = repara(w, R.filter(r => r.pid === pid), id => C.get(id), R.some(r => r.pid === pid && r.dia === sab && r.hora === ult)); tras.push(n || w);
      if (n) cambios.push([pid, w, n]); }
    // Sin nombres: el registro es público.
    console.log(`Semana ${M}: ${tras.length} filas, ${cambios.length} por corregir. Con todo fallado: ${tras.length - tras.filter(w => !todas(w)).length} después de corregir, ${Object.values(p).filter(v => v.weeks?.[M] && todas(v.weeks[M])).length} ahora.`);
    const viejas = cambios.filter(([pid, w]) => R.some(r => r.pid === pid && w.ans && !(r.id in w.ans) && r.t < Date.now() - 36e5)).length;
    console.log(`Con respuestas de hace más de 1 h que su dispositivo no ha mandado: ${viejas}.`);
    // Las de semanas anteriores, también sin ans.
    const viejos = Object.entries(p).flatMap(([pid, v]) => Object.keys(v.weeks || {}).filter(k => k !== M && v.weeks[k]?.ans).map(k => [new F.FieldPath('p', pid, 'weeks', k, 'ans'), F.FieldValue.delete()])).flat();
    // Antes de que mande el servidor: a quién le bajaría o subiría la nota, y quién tiene más respuestas en su fila que en el servidor. Solo totales.
    const S = cuentas(R, id => C.get(id), sab), dif = Object.entries(p).filter(([pid, v]) => { const w = v.weeks?.[M], s = S.get(pid); return (w?.resp || 0) !== (s?.[0] || 0) || w?.resp && w.neta !== Math.round((s[1] - 0.33 * s[2]) * 100) / 100; });
    console.log(`Distintas entre la fila y el servidor: ${dif.length}; con más respuestas en la fila: ${dif.filter(([pid, v]) => (v.weeks?.[M]?.resp || 0) > (S.get(pid)?.[0] || 0)).length}; en el servidor y sin fila: ${[...S.keys()].filter(k => !p[k]).length}.`);
    if (process.argv[2] !== 'si') return;
    if (cambios.length || viejos.length) { t.update(ref, ...cambios.flatMap(([pid, , n]) => [new F.FieldPath('p', pid, 'weeks', M), n]), ...viejos); console.log('Corregidas.'); }
    // Lo único que se lee sin perfil: quién sigue en el ranking y su carta, sin nombres. Lo usa servidor/src/semana.js.
    t.set(F().doc('rk/publico'), { p: Object.fromEntries(Object.entries(p).map(([pid, v]) => [pid, { c: v.c || '' }])) });
  });
  process.exit(0);
}
