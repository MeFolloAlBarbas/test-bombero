// Copia de seguridad de Firestore (18/12/2026). La lanza .github/workflows/copia.yml cada semana; necesita el secreto FIREBASE_SA.
// Uso: node scripts/copia.mjs contar                 → solo cuántos documentos hay (casi no gasta)
//      node scripts/copia.mjs exportar copia.json      → todos los documentos, con sus subcolecciones
//      node scripts/copia.mjs restaurar copia.json      → solo cuenta lo que escribiría
//      node scripts/copia.mjs restaurar copia.json si   → lo escribe de verdad (pisa lo que haya con el mismo nombre; no borra nada)
import { readFileSync, writeFileSync } from 'node:fs';

export const TOPE = 30000;   // lecturas como mucho: el plan gratis da 50.000 al día y la web tiene que seguir funcionando

// Firestore guarda fechas, referencias y bytes como objetos propios: se marcan para poder rehacerlos al restaurar.
export function aJson(v, F) {
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof F.Timestamp) return { __t: [v.seconds, v.nanoseconds] };
  if (v instanceof F.DocumentReference) return { __r: v.path };
  if (v instanceof F.GeoPoint) return { __g: [v.latitude, v.longitude] };
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) return { __b: Buffer.from(v).toString('base64') };
  if (Array.isArray(v)) return v.map(x => aJson(x, F));
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aJson(x, F)]));
}
export function deJson(v, F, db) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(x => deJson(x, F, db));
  if ('__t' in v) return new F.Timestamp(...v.__t);
  if ('__r' in v) return db.doc(v.__r);
  if ('__g' in v) return new F.GeoPoint(...v.__g);
  if ('__b' in v) return Buffer.from(v.__b, 'base64');
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deJson(x, F, db)]));
}

// Subcolecciones, por su nombre, estén donde estén (firestore.rules: votos/{q}/quien y monkey/{pid}/**, también monkey/{pid}/opos/{x}/…).
// shortcut: una subcolección nueva no se copia hasta añadirla aquí; recorrer documento por documento gastaba 3 lecturas por documento.
export const SUB = ['quien', 'log', 'snap', 'sync', 'opos', 'territorio'];

// Contar cuesta 1 lectura por cada 1.000 documentos: se hace antes de leer nada.
export async function contar(db) {
  const cols = await db.listCollections(), consultas = [...cols, ...SUB.map(n => db.collectionGroup(n))], nombres = [...cols.map(c => c.id), ...SUB.map(n => '…/' + n)], cuantos = {};
  let total = 0; for (const [i, q] of consultas.entries()) total += cuantos[nombres[i]] = (await q.count().get()).data().count;
  return { consultas, total, cuantos };
}

export async function exportar(db, F) {
  const { consultas, total } = await contar(db);
  if (total > TOPE) throw new Error(`Hay ${total} documentos y el tope es ${TOPE}: copia no hecha para no gastar la cuota del día.`);
  const docs = {};
  for (const q of consultas) for (const d of (await q.get()).docs) docs[d.ref.path] = aJson(d.data(), F);
  return { fecha: new Date().toISOString(), lecturas: total, docs };
}

export async function restaurar(db, F, copia, deVerdad) {
  const rutas = Object.keys(copia.docs);
  if (deVerdad) for (let i = 0; i < rutas.length; i += 400) {
    const b = db.batch();
    for (const r of rutas.slice(i, i + 400)) b.set(db.doc(r), deJson(copia.docs[r], F, db));
    await b.commit();
  }
  return rutas.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , orden, archivo, si] = process.argv;
  const admin = (await import('firebase-admin')).default, F = admin.firestore;
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
  const db = admin.firestore();
  if (orden === 'contar') {
    const { total, cuantos } = await contar(db);
    console.log(`${total} documentos (tope ${TOPE}):`, JSON.stringify(cuantos));
  } else if (orden === 'exportar') {
    const c = await exportar(db, F);
    writeFileSync(archivo, JSON.stringify(c));
    console.log(`${Object.keys(c.docs).length} documentos, ${c.lecturas} lecturas.`);
  } else if (orden === 'restaurar') {
    const n = await restaurar(db, F, JSON.parse(readFileSync(archivo, 'utf8')), si === 'si');
    console.log(si === 'si' ? `${n} documentos escritos.` : `Escribiría ${n} documentos. Añade «si» al final para hacerlo.`);
  } else console.log('Uso: node scripts/copia.mjs exportar|restaurar archivo.json [si]');
}
