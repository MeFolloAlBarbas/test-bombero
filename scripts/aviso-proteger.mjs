// Aviso al móvil a quien tiene los avisos activados y aún no ha protegido su perfil con Google (Pedro, 1/1/2027). Lo lanza .github/workflows/aviso-proteger.yml.
// Uso: node scripts/aviso-proteger.mjs mira → «si» los días que toca. node … manda → lo manda. node … cuenta → solo dice a cuántos llegaría.
// Pasado el 15/1/2027 no hace nada: se pueden borrar los dos archivos.
const CUERPO = 'Entra con Google para no quedarte fuera. Conservas todo tu progreso.';
const DIAS = { '2027-01-04': 'Protege tu perfil antes del 16 de enero', '2027-01-11': 'Quedan 5 días para proteger tu perfil', '2027-01-14': 'Mañana es el último día para proteger tu perfil', '2027-01-15': 'Hoy es el último día para proteger tu perfil' };
export const aviso = hoy => DIAS[hoy] ? { title: DIAS[hoy], body: CUERPO } : null;
// tokens: [{id, pid, viejo}] · protegidos: los pid con dueño en Google.
export const aQuien = (tokens, protegidos) => { const viejos = new Set(tokens.map(t => t.viejo).filter(Boolean)); return tokens.filter(t => t.pid && !protegidos.has(t.pid) && !viejos.has(t.id)); };

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = aviso(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' })), que = process.argv[2];
  if (que === 'mira') { console.log(a ? 'si' : 'no'); process.exit(0); }
  const { default: admin } = await import('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) }); const db = admin.firestore();
  const T = (await db.collection('tokens').get()).docs.map(d => ({ id: d.id, pid: d.data().pid, viejo: d.data().viejo })), P = [...new Set(T.map(t => t.pid).filter(Boolean))];
  const D = P.length ? await db.getAll(...P.map(p => db.doc('duenos/' + p))) : [], L = aQuien(T, new Set(D.filter(d => d.exists).map(d => d.id)));
  console.log(`Con avisos activados: ${P.length} personas. Sin proteger: ${new Set(L.map(t => t.pid)).size} personas, ${L.length} dispositivos.`);
  if (que !== 'manda' || !a) process.exit(0);
  // Sin «t»: así el móvil lo enseña aunque llegue horas después, que aquí sigue sirviendo.
  let ok = 0; for (let i = 0; i < L.length; i += 500) ok += (await admin.messaging().sendEach(L.slice(i, i + 500).map(t => ({ token: t.id, data: { ...a, link: 'https://mefollolaviga.es/#protege' }, webpush: { headers: { Urgency: 'high', TTL: '21600' } } })))).successCount;
  console.log('Enviados:', ok);
}
