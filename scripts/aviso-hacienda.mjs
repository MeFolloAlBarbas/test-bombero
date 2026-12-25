// Avisa al móvil de Pedro de los plazos de Hacienda (.github/workflows/aviso-hacienda.yml, cada mañana). Qué y cuándo: aviso() en hacienda-reglas.js.
// Uso: node scripts/aviso-hacienda.mjs mira → dice si hoy puede tocar algo (sin leer nada). node … manda <archivo.json> → lo manda, con lo ya hecho leído de D1.
// El repo es público: aquí no se escribe en el registro qué hay presentado ni qué falta.
import fs from 'node:fs';
import { aviso } from '../hacienda-reglas.js';
const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
if (process.argv[2] === 'mira') console.log(aviso(hoy, {}) ? 'si' : 'no');
else {
  const [H, U] = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).map(x => x.results);
  const a = aviso(hoy, Object.fromEntries(H.map(x => [x.clave, x.valor])), { hay349: U.map(x => x.t) });
  if (!a) { console.log('Nada que avisar.'); process.exit(0); }
  const { default: admin } = await import('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) }); const db = admin.firestore();
  const pids = new Set(); for (const d of (await db.collection('admins').get()).docs) { const p = d.data().pid || (await db.doc('devices/' + d.id).get()).data()?.pid; if (p) pids.add(p); }
  const tokens = []; for (const p of pids) tokens.push(...(await db.collection('tokens').where('pid', '==', p).get()).docs.map(d => d.id));
  if (!tokens.length) { console.log('Sin dispositivos con avisos.'); process.exit(0); }
  // Sin «t»: así el móvil lo enseña aunque llegue horas después, que aquí sigue sirviendo.
  const r = await admin.messaging().sendEach(tokens.map(token => ({ token, data: { ...a, link: 'https://mefollolaviga.es/#hacienda' }, webpush: { headers: { Urgency: 'high', TTL: '43200' } } })));
  console.log('Enviados:', r.successCount);
}
