// Borrar todos los datos de una persona (derecho de supresión, 18/12/2026). Lo lanza .github/workflows/borrar.yml a mano.
// Uso: node scripts/borrar.mjs <pid>       → solo cuenta lo que borraría y deja borrar.sql para la base de datos de Cloudflare
//      node scripts/borrar.mjs <pid> si    → lo borra de verdad en Firestore y en Firebase Auth
// Se conserva: `bloqueados` y `vetados` (si alguien está expulsado, sigue estándolo); `consentimientos` y `desistimientos`, que prueban
// lo que aceptó o pidió (obligación legal); y lo que pagó, en Stripe (facturas).
import { writeFileSync } from 'node:fs';

export const PID = /^[A-Za-z0-9_-]{6,80}$/;
const norm = n => n.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');   // la de cuenta.js

// Base de datos de Cloudflare. Sus preguntas de la Comunidad se van con todo lo que cuelga de ellas; luego se recuentan las demás.
export function sqlBorrar(pid) {
  if (!PID.test(pid)) throw new Error('pid no válido');
  const p = `'${pid}'`, suyas = `(SELECT id FROM com_preguntas WHERE pid = ${p})`;
  return [
    ...['com_respuestas', 'com_votos', 'com_denuncias', 'com_conteo'].map(t => `DELETE FROM ${t} WHERE id IN ${suyas};`),
    ...['com_preguntas', 'com_respuestas', 'com_votos', 'com_denuncias', 'com_gente', 'maz_acceso', 'maz_entregas', 'maz_duenos', 'test_acceso', 'test_tandas', 'test_vistas', 'licencias', 'impagos', 'clientes', 'mk_envios', 'mk_estado', 'mk_cuenta', 'mk_bloqueo', 'reservas', 'inv_codigos', 'invitados']
      .map(t => `DELETE FROM ${t} WHERE pid = ${p};`),
    `DELETE FROM invitados WHERE de = ${p};`,
    `DELETE FROM notas WHERE id >= 's:${pid}:' AND id < 's:${pid};';`,   // sus sugerencias
    'DELETE FROM com_conteo;',
    'INSERT INTO com_conteo SELECT id, SUM(o = 0), SUM(o = 1), SUM(o = 2) FROM com_respuestas GROUP BY id;',
    `UPDATE com_preguntas SET resp = (SELECT COUNT(*) FROM com_respuestas r WHERE r.id = com_preguntas.id),
  bien = (SELECT COUNT(*) FROM com_respuestas r WHERE r.id = com_preguntas.id AND r.o = com_preguntas.c),
  si = (SELECT COUNT(*) FROM com_votos v WHERE v.id = com_preguntas.id AND v.v = 1);`,   // igual que RECUENTO en servidor/src/comunidad.js
  ].join('\n');
}

// Firestore y Firebase Auth. Devuelve lo que ha encontrado; con deVerdad, además lo borra.
export async function borrarFirestore(db, auth, F, pid, deVerdad) {
  const docs = [], uids = new Set(), nombres = new Set(), q = async (c, campo) => (await db.collection(c).where(campo, '==', pid).get()).docs;
  for (const d of await q('perfiles', 'pid')) { docs.push(d.ref); if (d.data().nombre) nombres.add(norm(d.data().nombre)); }
  for (const c of ['devices', 'cuentas']) for (const d of await q(c, 'pid')) { docs.push(d.ref); uids.add(d.id); }
  for (const [c, campo] of [['sabotajes', 'from'], ['sabotajes', 'to'], ['charlas', 'de'], ['charlas', 'para']]) docs.push(...(await q(c, campo)).map(d => d.ref));
  for (const n of nombres) if (n) docs.push(db.doc(`nombres/${n}`));
  for (const c of ['duenos', 'copias', 'ranking']) docs.push(db.doc(`${c}/${pid}`));
  for (const d of (await db.collectionGroup('quien').get()).docs) if (d.id === pid) docs.push(d.ref);
  const rk = (await db.collection('rk').get()).docs.filter(d => d.data().p && pid in d.data().p);
  const monkey = db.doc(`monkey/${pid}`);
  if (deVerdad) {
    for (let i = 0; i < docs.length; i += 400) { const b = db.batch(); for (const r of docs.slice(i, i + 400)) b.delete(r); await b.commit(); }
    for (const d of rk) await d.ref.update(new F.FieldPath('p', pid), F.FieldValue.delete());
    await db.recursiveDelete(monkey);
    for (const u of uids) await auth.deleteUser(u).catch(e => { if (e.code !== 'auth/user-not-found') throw e; });
  }
  return { documentos: docs.length, filasRanking: rk.length, dispositivosYCuentas: uids.size };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , pid, si] = process.argv;
  if (!PID.test(pid || '')) { console.error('Uso: node scripts/borrar.mjs <pid> [si]'); process.exit(1); }
  writeFileSync('borrar.sql', sqlBorrar(pid));
  const admin = (await import('firebase-admin')).default;
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
  const r = await borrarFirestore(admin.firestore(), admin.auth(), admin.firestore, pid, si === 'si');
  console.log(si === 'si' ? 'Borrado en Firestore:' : 'Se borraría en Firestore (lanza con «si» para hacerlo):', JSON.stringify(r), '+ todo monkey/' + pid);
}
