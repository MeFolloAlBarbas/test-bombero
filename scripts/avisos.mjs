// Envía el aviso de la pregunta de la hora a todos los dispositivos suscritos.
// Lo lanza GitHub Actions (.github/workflows/avisos.yml). Necesita el secreto FIREBASE_SA.
import admin from 'firebase-admin';
import '../dia.js'; // Dia.esOpen: el día del Open
import { textoPregunta } from './aviso-texto.mjs';

// Hora de la pregunta a avisar: si se ejecuta en los últimos 10 minutos de una hora
// (lo normal, a las :58), avisa de la que se abre a la hora siguiente. Si GitHub lo
// lanza con retraso (pasada la hora), avisa de la que ya está abierta, no de la siguiente.
const madrid = d => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
  .formatToParts(d).map(x => [x.type, x.value]));
const ahora = madrid(new Date());
const p = +ahora.minute >= 50 ? madrid(new Date(Date.now() + 15 * 60 * 1000)) : ahora;
const hour = +p.hour, day = `${p.year}-${p.month}-${p.day}`;
const force = process.env.FORZAR === 'si';
if (!force && (p.weekday === 'Sun' || hour < 9 || hour > 20)) { console.log('Fuera de horario:', day, hour); process.exit(0); }

// 12/12: las preguntas y el calendario ya no están en este repo (son privados); el calendario se lee del servidor de Cloudflare.
// Del día de hoy solo vienen las horas ya abiertas (las demás como null), pero la longitud de la lista es la del día entero.
const traer = () => fetch('https://test-bombero-api.pedro-ireneo.workers.dev/datos', { cache: 'no-store', signal: AbortSignal.timeout(20000) }).then(r => { if (!r.ok) throw new Error('datos ' + r.status); return r.json(); });
const plan = (await traer()).plan || {};
// Víspera y día del Open (Pedro, 30/12/2026): no hay preguntas. La víspera, un solo aviso, a las 9:00 o a las 20:00 según lo que haya elegido cada uno; el día, el de las 10:00.
const vispera = globalThis.Dia.vispera(day);
if (!force && !plan[day] && !globalThis.Dia.descanso(day)) { console.log('No hay preguntas publicadas para', day); process.exit(0); }

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
const db = admin.firestore();
const marca = `${day}-${hour}`, est = db.doc('avisos/estado');
if (!force && (await est.get()).data()?.ultimo === marca) { console.log('Ya enviado:', marca); process.exit(0); }

const snap = await db.collection('tokens').get();
// 18/12: un token que otro ha marcado como «viejo» es del mismo navegador (la dirección vieja tras la mudanza, o uno caducado): se borra.
const viejos = new Set(snap.docs.map(d => d.data().viejo).filter(v => typeof v === 'string'));
const repes = snap.docs.filter(d => viejos.has(d.id));
await Promise.all(repes.map(d => d.ref.delete()));
if (repes.length) console.log('Tokens repetidos borrados:', repes.length);
// 18/12: cada uno elige cuántos avisos (campo frec): h, cada hora; mt, a las 9:00 y a las 20:00; d, solo a las 20:00.
// Open (18/12/2026): el último sábado del mes, a las 10:00 el aviso del Open llega a todos, elijan los avisos que elijan.
const open = hour === 10 && globalThis.Dia.esOpen(day);
// 25/12/2026: quien prepara la Comunidad de Madrid (campo opo) abre su Hoy, y el día del Open, el suyo. La víspera y la extra son del Ayuntamiento.
const bcm = new Set(snap.docs.filter(d => d.data().opo === 'bcm').map(d => d.id));
const cada = f => force || (f === 'd' ? hour === 20 : f === 'mt' ? hour === 9 || hour === 20 : true);
const quiere = f => open || (force ? true : vispera ? hour === (f === 'd' ? 20 : 9) : !globalThis.Dia.esOpen(day) && cada(f));
const docs = snap.docs.filter(d => !viejos.has(d.id) && (bcm.has(d.id) && !open ? cada : quiere)(d.data().frec));
const tokens = docs.map(d => d.id);
const resumen = new Set(docs.filter(d => d.data().frec === 'd').map(d => d.id));
console.log('Dispositivos:', tokens.length);
// A las 20:00, si el día tiene la extra de deducir (13.º id), se manda UN solo aviso para las dos
const extra = hour === 20 && (plan[day] || []).length > 12;
const link = open ? 'https://mefolloalbarbas.es/#open' : 'https://mefolloalbarbas.es/#inicio';
// 11/12: si el móvil retiene el aviso (ahorro de batería, sin conexión), mejor que no llegue a que llegue tarde:
// caduca a los 15 minutos en el servicio de avisos y el móvil descarta los que lleven más de 20 minutos (campo t).
// 30/12/2026: el aviso lleva la pregunta, y el servidor no la da hasta su hora: si se llega antes, se espera. Si no se puede leer, sale el aviso de siempre.
if (!force && +ahora.minute >= 50) await new Promise(r => setTimeout(r, 36e5 - Date.now() % 36e5 + 3000));
const texto = textoPregunta(await traer().catch(e => { console.log('Sin la pregunta:', e.message); return {}; }), day, hour);
const t = String(Date.now());
// k: de qué pregunta es, para que la web quite el aviso al responderla (quitaAviso en index.html). El del Open no lleva.
const clave = token => `${day}|${resumen.has(token) ? '' : hour}|${bcm.has(token) ? 'bcm' : ''}`;
let ok = 0, borrados = 0;
for (let i = 0; i < tokens.length; i += 500) {
  const lote = tokens.slice(i, i + 500);
  const r = await admin.messaging().sendEach(lote.map(token => ({
    token,
    data: bcm.has(token) && !open
      ? { title: resumen.has(token) ? 'Las preguntas de hoy' : `Pregunta de las ${hour}:00`, body: resumen.has(token) ? 'Tienes hasta las 00:00' : 'Hasta las 00:00', link: 'https://mefolloalbarbas.es/#bcm/hoy', t, k: clave(token) }
      : open
      ? { title: 'Hoy es el Open gratis', body: 'Empieza cuando quieras, hasta las 20:00.', link: bcm.has(token) ? 'https://mefolloalbarbas.es/#bcm/open' : link, t }
      : vispera
      ? { title: 'Mañana es el Open gratis', body: 'Hoy no hay preguntas. El Open, mañana de 10:00 a 20:00.', link, t }
      : resumen.has(token)
      ? { title: 'Las preguntas de hoy', body: 'Tienes hasta las 00:00', link, t, k: clave(token) }
      : extra
      ? { title: 'Dos preguntas a las 20:00', body: 'Hasta las 00:00', link, t, k: clave(token) }
      : { ...texto, link, t, k: clave(token) },
    webpush: { headers: { Urgency: 'high', TTL: '900' } }
  })));
  ok += r.successCount;
  await Promise.all(r.responses.map((x, j) => {
    const c = x.error && x.error.code;
    if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token') { borrados++; return db.doc('tokens/' + lote[j]).delete(); }
  }));
}
await est.set({ ultimo: marca, enviados: ok, fecha: Date.now() });
console.log(`Enviados: ${ok} · tokens caducados borrados: ${borrados}`);
