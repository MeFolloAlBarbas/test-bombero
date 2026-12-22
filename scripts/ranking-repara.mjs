// Del 20 al 22/12 los dispositivos sin la solución de una pregunta la apuntaban como fallada y así llegó al ranking. La web ya no lo hace
// (383d051), pero cada fila la escribe su dueño: hasta que vuelve a entrar, sigue mal. Aquí se rehace la semana en curso con lo que guarda el servidor.
// Uso: node scripts/ranking-repara.mjs     → dice qué cambiaría, sin tocar nada
//      node scripts/ranking-repara.mjs si  → lo corrige. Lo lanza a mano copia.yml (ranking = ver-fallos o corregir-fallos)
import '../dia.js';
const { Dia } = globalThis;

// w: la semana de una fila · resp: sus respuestas en el servidor [{id, a, wa}] · byId: id → {c}. Devuelve la semana corregida, o null si ya está bien.
export function repara(w, resp, byId) {
  const ans = { ...w.ans };
  for (const id in ans) { const q = byId(+id); if (q && ans[id] === 'x' + q.c) ans[id] = 'o'; }   // «fallada» con la opción buena
  for (const { id, a, wa } of resp) { const q = byId(id); if (q && !Dia.sinSolucion(q)) ans[id] = Dia.codigo({ id, a, ...(wa != null && { wa }) }, q); }
  const L = Object.values(ans), ok = L.filter(x => x === 'o').length, ko = L.filter(x => x[0] === 'x').length;
  const n = { ...w, ans, ok, neta: Math.round((ok - 0.33 * ko) * 100) / 100, resp: Math.max(w.resp || 0, L.length) };
  return n.ok === w.ok && n.neta === w.neta && n.resp === w.resp && L.length === Object.keys(w.ans || {}).length ? null : n;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: cuenta, FIREBASE_SA } = process.env, D1 = `https://api.cloudflare.com/client/v4/accounts/${cuenta}/d1/database`;
  const cf = async (url, body) => { const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) }), j = await r.json(); if (!j.success) throw new Error(`Cloudflare ${r.status}: ${JSON.stringify(j.errors)}`); return j.result; };
  const base = (await cf(D1 + '?name=test-bombero')).find(x => x.name === 'test-bombero').uuid;
  const sql = async (sql, ...params) => (await cf(`${D1}/${base}/query`, { sql, params }))[0].results;
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date()), M = Dia.lunes(hoy);
  const R = await sql('SELECT pid, id, a, wa, t FROM dia_resp WHERE dia >= ?1', M);
  const C = new Map((await sql("SELECT id, json_extract(j, '$.c') AS c FROM preguntas WHERE id IN (SELECT DISTINCT id FROM dia_resp WHERE dia >= ?1)", M)).map(x => [x.id, x]));

  const { default: admin } = await import('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(FIREBASE_SA)) });
  const F = admin.firestore, ref = F().doc('rk/todo'), todas = w => w.resp > 0 && !w.ok && w.neta < 0;
  await F().runTransaction(async t => {
    const p = (await t.get(ref)).data()?.p || {}, cambios = [], tras = [];
    for (const pid in p) { const w = p[pid].weeks?.[M]; if (!w?.resp) continue;
      const n = repara(w, R.filter(r => r.pid === pid), id => C.get(id)); tras.push(n || w);
      if (n) cambios.push([pid, w, n]); }
    // Sin nombres: el registro es público.
    console.log(`Semana ${M}: ${tras.length} filas, ${cambios.length} por corregir. Con todo fallado: ${tras.length - tras.filter(w => !todas(w)).length} después de corregir, ${Object.values(p).filter(v => v.weeks?.[M] && todas(v.weeks[M])).length} ahora.`);
    const viejas = cambios.filter(([pid, w]) => R.some(r => r.pid === pid && !(r.id in (w.ans || {})) && r.t < Date.now() - 36e5)).length;
    console.log(`Con respuestas de hace más de 1 h que su dispositivo no ha mandado: ${viejas}.`);
    if (process.argv[2] === 'si' && cambios.length) { t.update(ref, ...cambios.flatMap(([pid, , n]) => [new F.FieldPath('p', pid, 'weeks', M), n])); console.log('Corregidas.'); }
  });
  process.exit(0);
}
