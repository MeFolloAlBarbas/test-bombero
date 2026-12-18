// Copia de seguridad de Firestore (18/12/2026). La lanza .github/workflows/copia.yml cada semana; necesita el secreto FIREBASE_SA.
// Uso: node scripts/copia.mjs exportar copia.json      → todos los documentos, con sus subcolecciones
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

export async function exportar(db, F) {
  const docs = {}; let lecturas = 0;
  async function recorre(colecciones) {
    for (const c of colecciones) {
      // listDocuments también da los documentos que no existen pero tienen subcolecciones debajo (p. ej. monkey/{pid}/…).
      const refs = await c.listDocuments(); lecturas += 2 * refs.length + 1;
      if (lecturas > TOPE) throw new Error(`Más de ${TOPE} lecturas: copia parada para no gastar la cuota del día.`);
      for (const s of refs.length ? await db.getAll(...refs) : []) if (s.exists) docs[s.ref.path] = aJson(s.data(), F);
      for (const r of refs) await recorre(await r.listCollections());
    }
  }
  await recorre(await db.listCollections());
  return { fecha: new Date().toISOString(), lecturas, docs };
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
  if (orden === 'exportar') {
    const c = await exportar(db, F);
    writeFileSync(archivo, JSON.stringify(c));
    console.log(`${Object.keys(c.docs).length} documentos, ${c.lecturas} lecturas.`);
  } else if (orden === 'restaurar') {
    const n = await restaurar(db, F, JSON.parse(readFileSync(archivo, 'utf8')), si === 'si');
    console.log(si === 'si' ? `${n} documentos escritos.` : `Escribiría ${n} documentos. Añade «si» al final para hacerlo.`);
  } else console.log('Uso: node scripts/copia.mjs exportar|restaurar archivo.json [si]');
}
