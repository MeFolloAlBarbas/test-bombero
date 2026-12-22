// El ranking es un solo documento (rk/todo, 1 MB como mucho) y guardaba todas las semanas de todos. Las de antes de la pasada solo hacen
// falta para las rayas de quien ganó (Pedro, 22/12: «me da igual el resultado de semanas pasadas, solo quien ganó»), así que de esas queda la
// fila del ganador, sin sus respuestas. Lo lanza copia.yml cada domingo, después de la copia.
// Uso: node scripts/ranking-limpia.mjs     → mide y dice qué quitaría, sin tocar nada
//      node scripts/ranking-limpia.mjs si  → lo quita
import '../dia.js';import '../ranking.js';
const { Dia, Ranking } = globalThis, CORTE = '2026-12-21';   // servidor/src/dia.js, /dia/historia: mira qué semanas de antes tuvo cada uno

// p: {pid: {nombre, weeks}} → [[ruta dentro de p], valor o undefined si se borra]
export function limpia(p, R) {
  const docs = Object.entries(p).map(([id, v]) => ({ id, n: v.nombre || '', w: v.weeks || {} })), desde = Dia.keyOf(Dia.parse(R.actual()) - 7 * 864e5), cambios = [];
  for (const m of [...new Set(docs.flatMap(d => Object.keys(d.w)))].filter(m => m < desde).sort()) {
    const ganan = new Set(R.filas(docs, m).filter(r => r.pos === 1).map(r => r.id));
    for (const d of docs) { const v = d.w[m]; if (!v) continue; const ruta = [d.id, 'weeks', m];
      if (ganan.has(d.id)) { if (v.ans) cambios.push([[...ruta, 'ans'], undefined]); }
      else if (m < CORTE) { if (Object.keys(v).length) cambios.push([ruta, {}]); }   // vacía: el servidor solo mira que estuvo
      else cambios.push([ruta, undefined]); }
  }
  return cambios;
}
// Tamaño como lo cuenta Firestore, y cuántos valores sueltos lleva.
export function medida(v) {
  if (typeof v === 'string') return [Buffer.byteLength(v) + 1, 1];
  if (v && typeof v === 'object') return Object.entries(v).reduce(([b, n], [k, x]) => { const [c, m] = medida(x); return [b + Buffer.byteLength(k) + 1 + c, n + m]; }, [0, 0]);
  return [typeof v === 'number' ? 8 : 1, 1];
}
export function aplica(p, cambios) { const q = structuredClone(p); for (const [r, v] of cambios) { let o = q; for (const k of r.slice(0, -1)) o = o[k]; if (v === undefined) delete o[r.at(-1)]; else o[r.at(-1)] = v; } return q; }
const rayas = (p, R) => { const { corona, rayas } = R.victorias(Object.entries(p).map(([id, v]) => ({ id, n: '', w: v.weeks || {} }))); return JSON.stringify([[...corona].sort(), [...rayas].sort()]); };

if (import.meta.url === `file://${process.argv[1]}`) {
  const { default: admin } = await import('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
  const F = admin.firestore, ref = F().doc('rk/todo'), p = (await ref.get()).data()?.p || {};
  const h = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const R = Ranking.crear({ ahora: () => ({ key: `${h.year}-${h.month}-${h.day}`, hour: +h.hour, min: +h.minute }), ids: () => undefined });
  const cambios = limpia(p, R), q = aplica(p, cambios), di = (t, x) => { const [b, n] = medida(x), g = Object.keys(x).length; console.log(`${t}: ${g} personas, ${(b / 1024).toFixed(1)} KB (${(b / 10485.76).toFixed(1)} % de 1 MB), ${n} valores, ${Math.round(b / (g || 1))} bytes por persona`); };
  di('Ahora', p); di('Limpio', q);   // solo totales: el registro es público
  if (rayas(p, R) !== rayas(q, R)) { console.error('Cambiarían las rayas: no se toca nada.'); process.exit(1); }
  console.log(`${cambios.length} cambios; las rayas quedan igual.`);
  if (process.argv[2] === 'si' && cambios.length) { await ref.update(...cambios.flatMap(([r, v]) => [new F.FieldPath('p', ...r), v === undefined ? F.FieldValue.delete() : v])); console.log('Hecho.'); }
  process.exit(0);
}
