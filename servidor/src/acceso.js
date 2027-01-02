// Acceso: qué puede usar cada persona. La única regla para Tarjetas («mazos») y Test, y quién es el dueño.
// Entra el dueño (el administrador, recordado en maz_duenos), quien lo tiene dado a mano (no caduca) y quien lo ha pagado, hasta su fecha.
import { Fallo, esAdmin } from './persona.js';
// Los productos de la Comunidad de Madrid llevan «bcm-» delante y se pagan aparte (Pedro, 24/12/2026). Hasta el 1/1/2027 está oculta: solo la ve el dueño.
// Se abre a la vez en dos sitios: BCM_ABIERTA en wrangler.toml y en index.html.
export const bcmAbierta = env => env.BCM_ABIERTA === 'si';
const A_MANO = { mazos: 'maz_acceso', test: 'test_acceso' };
export const GRACIA = 14 * 864e5;   // si falla el cobro de la renovación, cuánto se mantiene el acceso: lo que Stripe pasa reintentando

const hay = (db, tabla, pid) => db.prepare(`SELECT 1 AS si FROM ${tabla} WHERE pid = ?1`).bind(pid).first();
// Quien no es administrador se recuerda una hora: se preguntaba a Firebase en cada petición de quien no paga, unas 900 lecturas al día (2/1/2027).
let no = { db: null, m: new Map() };
async function admin(db, y, ahora = Date.now()) {
  if (no.db !== db || no.m.size > 5000) no = { db, m: new Map() };
  if (Math.abs(ahora - (no.m.get(y.uid) ?? -Infinity)) < 36e5) return false;
  if (!await esAdmin(y)) { no.m.set(y.uid, ahora); return false; }
  await db.prepare('INSERT INTO maz_duenos VALUES (?1) ON CONFLICT DO NOTHING').bind(y.pid).run(); return true;
}
export const esDueno = async (db, y) => !!await hay(db, 'maz_duenos', y.pid) || admin(db, y);

// abrir: al abrir la pantalla se mira también si es el administrador; en lo demás no, que es una petición a Firebase y quien tiene acceso casi nunca lo es. producto: uno, o varios si vale con tener cualquiera.
export async function acceso(db, y, producto, ahora, abrir) {
  if (y.invitado) return { dueno: false, puede: false };   // sin cuenta (quienDemo): solo las demos
  // Todo a la vez: cada consulta es un viaje a la base de datos, y de una en una se notaba al abrir el texto del temario (1/1/2027).
  const [jefe, ...suyos] = await Promise.all([hay(db, 'maz_duenos', y.pid), ...[producto].flat().flatMap(p => [A_MANO[p] && hay(db, A_MANO[p], y.pid),
    db.prepare('SELECT 1 AS si FROM licencias WHERE pid = ?1 AND producto = ?2 AND hasta > ?3').bind(y.pid, p, ahora).first()])]);
  if (jefe) return { dueno: true, puede: true };
  const dado = suyos.some(Boolean);
  const dueno = (!dado || abrir) && await admin(db, y, ahora);
  return { dueno, puede: dueno || dado };
}

// Si tiene un cobro sin pagar, hasta cuándo conserva el acceso (ms). Puede ser una fecha ya pasada: entonces está cortado.
export async function impago(db, pid) {
  const r = await db.prepare('SELECT MIN(desde) AS d FROM impagos WHERE pid = ?1').bind(pid).first();
  return r?.d == null ? undefined : r.d + GRACIA;
}

// «/acceso» de /mazos y de /test: el administrador lo da o lo quita a mano.
export async function darAcceso(db, y, producto, ahora, b) {
  if (!await esAdmin(y)) throw new Fallo(403, 'Solo para el administrador.');
  const tabla = A_MANO[producto];
  if (b) {
    if (typeof b.pid !== 'string' || !b.pid || b.pid.length > 80) throw new Fallo(400, 'Falta la persona.');
    await (b.dar ? db.prepare(`INSERT INTO ${tabla} (pid, t) VALUES (?1, ?2) ON CONFLICT DO NOTHING`).bind(b.pid, ahora) : db.prepare(`DELETE FROM ${tabla} WHERE pid = ?1`).bind(b.pid)).run();
  }
  return { con: (await db.prepare(`SELECT pid FROM ${tabla}`).all()).results.map(x => x.pid) };
}

// Panel: quién ha probado cada demo, una vez por persona y sin el dueño. Si no se puede apuntar, la demo sale igual.
export const apuntaDemo = (db, pid, que, fecha) => db.prepare('INSERT INTO demos (pid, que, dia) SELECT ?1, ?2, ?3 WHERE NOT EXISTS (SELECT 1 FROM maz_duenos WHERE pid = ?1) ON CONFLICT DO NOTHING').bind(pid, que, fecha).run().catch(e => console.error(e));
