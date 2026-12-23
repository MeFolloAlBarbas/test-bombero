// De una sola vez (Pedro, 23/12: «actualiza los niveles de todos»): el nivel del ranking lo escribe el dispositivo de cada uno, así que al endurecerlo
// (cbeb400, en la web a las 15:12) quien no ha vuelto a entrar seguía saliendo con el de antes. Aquí se pasa al nuevo. Se compara con el ranking de
// las 15:11, que Firestore guarda una hora; pasada la hora no hace nada y este archivo sobra.
// Uso: node scripts/niveles-al-dia.mjs     → dice qué cambiaría, sin tocar nada
//      node scripts/niveles-al-dia.mjs si  → lo cambia
import '../cartas.js';
const { Cartas } = globalThis, ANTES = Date.parse('2026-12-23T15:11:00+01:00');
const desdeViejo = n => Math.round(6 * (n - 1) + (n - 1) ** 3 / 15.5);   // la curva de 502f13a

// c: el campo de la fila ahora · c0: el de las 15:11. Devuelve el campo con el nivel nuevo, o null si no hay que tocarlo.
// La curva nueva siempre da menos: si el nivel ha bajado desde las 15:11, esa persona ya ha entrado y está bien.
export function alDia(c, c0) {
  const n = Cartas.nivelDe(c), n0 = Cartas.nivelDe(c0);
  if (!n || !n0 || n < n0) return null;
  const nuevo = Cartas.nivel(desdeViejo(n)).n;   // con los puntos mínimos del nivel antiguo: al entrar puede subir uno o dos, nunca bajar
  return nuevo < n ? c.replace(/\d+$/, nuevo) : null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (Date.now() - ANTES > 58 * 6e4) { console.log('Ha pasado la hora: no se toca nada.'); process.exit(0); }
  const { default: admin } = await import('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
  const F = admin.firestore, ref = F().doc('rk/todo'), filas = d => d.data()?.p || {};
  const p0 = await F().runTransaction(async t => filas(await t.get(ref)), { readOnly: true, readTime: F.Timestamp.fromMillis(ANTES) });
  await F().runTransaction(async t => {
    const p = filas(await t.get(ref)), cambios = Object.keys(p).map(pid => [pid, alDia(p[pid].c, p0[pid]?.c)]).filter(x => x[1]);
    // Sin nombres: el registro es público.
    const max = f => Math.max(0, ...cambios.map(f)), con = Object.values(p).filter(v => Cartas.nivelDe(v.c)).length;
    console.log(`${Object.keys(p).length} filas, ${con} con nivel, ${cambios.length} por poner al día. El más alto de esas: ${max(([pid]) => Cartas.nivelDe(p[pid].c))} ahora, ${max(([, c]) => Cartas.nivelDe(c))} después.`);
    if (process.argv[2] === 'si' && cambios.length) { t.update(ref, ...cambios.flatMap(([pid, c]) => [new F.FieldPath('p', pid, 'c'), c])); console.log('Puestas al día.'); }
  });
  process.exit(0);
}
