// Borrar todos los datos de una persona (derecho de supresión, 18/12/2026). Lo lanza .github/workflows/borrar.yml a mano.
// Uso: node scripts/borrar.mjs <pid>       → solo cuenta lo que borraría y deja borrar.sql para la base de datos de Cloudflare
//      node scripts/borrar.mjs <pid> si    → lo borra de verdad en Firestore y en Firebase Auth
//      node scripts/borrar.mjs <pid> paga  → solo escribe la consulta de sus suscripciones vivas: con alguna, borrar.yml no sigue
// Se conserva: `bloqueados` y `vetados` (si alguien está expulsado, sigue estándolo); `consentimientos` y `desistimientos`, que prueban
// lo que aceptó o pidió (obligación legal); y lo que pagó, en Stripe (facturas).
import { writeFileSync } from 'node:fs';

export const PID = /^[A-Za-z0-9_-]{6,80}$/;
const norm = n => n.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');   // la de cuenta.js

// Base de datos de Cloudflare. Sus preguntas de la Comunidad se van con todo lo que cuelga de ellas; luego se recuentan las demás.
export function sqlBorrar(pid) {
  if (!PID.test(pid)) throw new Error('pid no válido');
  const p = `'${pid}'`;
  // La Comunidad de cada oposición tiene sus tablas: com_… y bcm_… (con n respuestas por pregunta).
  const comunidad = (T, n) => [
    ...['respuestas', 'votos', 'denuncias', 'conteo'].map(t => `DELETE FROM ${T}_${t} WHERE id IN (SELECT id FROM ${T}_preguntas WHERE pid = ${p});`),
    ...['preguntas', 'respuestas', 'votos', 'denuncias'].map(t => `DELETE FROM ${T}_${t} WHERE pid = ${p};`),
    `DELETE FROM ${T}_conteo;`,
    `INSERT INTO ${T}_conteo SELECT id, ${Array.from({ length: n }, (_, i) => `SUM(o = ${i})`).join(', ')} FROM ${T}_respuestas GROUP BY id;`,
    `UPDATE ${T}_preguntas SET resp = (SELECT COUNT(*) FROM ${T}_respuestas r WHERE r.id = ${T}_preguntas.id),
  bien = (SELECT COUNT(*) FROM ${T}_respuestas r WHERE r.id = ${T}_preguntas.id AND r.o = ${T}_preguntas.c),
  si = (SELECT COUNT(*) FROM ${T}_votos v WHERE v.id = ${T}_preguntas.id AND v.v = 1);`,   // igual que RECUENTO en servidor/src/comunidad.js
  ];
  return [
    ...comunidad('com', 3), ...comunidad('bcm', 4),
    ...['com_gente', 'maz_acceso', 'maz_entregas', 'maz_duenos', 'test_acceso', 'test_tandas', 'test_vistas', 'test_duelo', 'licencias', 'impagos', 'clientes', 'mk_envios', 'mk_estado', 'mk_cuenta', 'mk_bloqueo', 'reservas', 'demos', 'inv_codigos', 'invitados', 'open_votos', 'open_equipos', 'bcm_dia_resp', 'bcm_dia_nuevo', 'bcm_tir', 'bcm_gasto', 'bcm_des', 'bcm_carta', 'bcm_guard', 'bcm_puntos', 'bcm_exp', 'dia_pasos', 'widgets', 'mk_tope', 'avisos_stripe',
      'dia_resp', 'dia_tir', 'dia_gasto', 'dia_historia', 'dia_traspaso', 'dia_nuevo', 'rap_vistas', 'textos_vistos', 'open_apuntados', 'open_intentos', 'open_senaladas', 'open_modo', 'open_alineacion', 'cartas_evento', 'fotos', 'aparatos', 'dia_fuera', 'open_fuera', 'rk_semana', 'rk_des']
      .map(t => `DELETE FROM ${t} WHERE pid = ${p};`),
    ...['mk_envios', 'mk_estado', 'mk_cuenta', 'mk_bloqueo'].map(t => `DELETE FROM ${t} WHERE pid = '${pid}|bcm';`),   // su Monkey de la Comunidad de Madrid
    ...['chulitos', 'charlas'].map(t => `DELETE FROM ${t} WHERE de = ${p} OR para = ${p};`),
    'DELETE FROM semana_hecha;',   // lleva a todos; se rehace sola
    `DELETE FROM invitados WHERE de = ${p};`,
    ...['rachas', 'open_evita'].map(t => `DELETE FROM ${t} WHERE a = ${p} OR b = ${p};`),
    `DELETE FROM notas WHERE id >= 's:${pid}:' AND id < 's:${pid};';`,   // sus sugerencias
  ].join('\n');
}

// Suscripciones que Stripe puede volver a cobrar: borrar aquí no las cancela. Un cobro pendiente cuenta aunque el acceso ya esté cortado.
export function sqlPaga(pid, ahora) {
  if (!PID.test(pid)) throw new Error('pid no válido');
  return `SELECT COUNT(*) AS n FROM (SELECT ref FROM licencias WHERE pid = '${pid}' AND hasta > ${ahora} UNION SELECT ref FROM impagos WHERE pid = '${pid}')`;
}

// Firestore y Firebase Auth. Devuelve lo que ha encontrado; con deVerdad, además lo borra.
export async function borrarFirestore(db, auth, F, pid, deVerdad) {
  const docs = [], uids = new Set(), nombres = new Set(), q = async (c, campo) => (await db.collection(c).where(campo, '==', pid).get()).docs;
  for (const d of await q('perfiles', 'pid')) { docs.push(d.ref); if (d.data().nombre) nombres.add(norm(d.data().nombre)); }
  for (const c of ['devices', 'cuentas']) for (const d of await q(c, 'pid')) { docs.push(d.ref); uids.add(d.id); }
  docs.push(...(await q('tokens', 'pid')).map(d => d.ref));   // sus móviles con avisos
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
  if (!PID.test(pid || '')) { console.error('Uso: node scripts/borrar.mjs <pid> [si | paga]'); process.exit(1); }
  if (si === 'paga') { console.log(sqlPaga(pid, Date.now())); process.exit(0); }
  writeFileSync('borrar.sql', sqlBorrar(pid));
  const admin = (await import('firebase-admin')).default;
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
  const r = await borrarFirestore(admin.firestore(), admin.auth(), admin.firestore, pid, si === 'si');
  console.log(si === 'si' ? 'Borrado en Firestore:' : 'Se borraría en Firestore (lanza con «si» para hacerlo):', JSON.stringify(r), '+ todo monkey/' + pid);
}
