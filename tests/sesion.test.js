// La sesión de estudio entera (monkey/sesion.js) con la base de datos de verdad, en memoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import * as st from '../monkey/storage.js';
import { DEFAULT_CONFIG, localDayKey, DAY_MS } from '../monkey/core.js';
import { allocateDay, nuevasDesdeLarga } from '../monkey/planner.js';
import { crearSesion } from '../monkey/sesion.js';
import { crearHoy } from '../monkey/hoy.js';

// Reloj a mediodía de Madrid: un «Otra vez» (15 min) dado después de las 23:45 caería en el día siguiente y la prueba fallaría según la hora.
let pasa = 0;   // ms que se adelanta el reloj: una persona no responde dos veces en el mismo milisegundo, y ahí el orden sería al azar
{ const D = Date, desfase = D.parse(new D().toLocaleDateString('sv', { timeZone: 'Europe/Madrid' }) + 'T12:00:00+01:00') - D.now();
  globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + desfase + pasa])); } static now() { return D.now() + desfase + pasa; } }; }
const HOY = localDayKey(Date.now()), dia = n => localDayKey(Date.now() + n * DAY_MS);
const repaso = (id, extra = {}) => ({ id, noteId: 'n' + id, deckId: 'm1', phase: 'review', nominalInterval: 10, dueKind: 'calendar', dueDay: HOY, dueAt: Date.now() - 36e5, lastAnsweredAt: Date.now() - 10 * DAY_MS, introducedDay: '2020-01-01', revision: 1, ...extra });
const nueva = (id, extra = {}) => ({ id, noteId: 'n' + id, deckId: 'm1', phase: 'new', dueKind: 'new', revision: 1, ...extra });

async function monta(cards, ajustes = {}, cambiaReglas = {}) {
  globalThis.indexedDB = new IDBFactory();
  const db = await st.openMonkeyDB('sesion'), cache = { cards, daily: [], reviews: [], settings: { ...DEFAULT_CONFIG, week: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, globalNewLimit: null, ...ajustes } };
  for (const c of cards) await st.putOne(db, 'cards', structuredClone(c));
  await st.putOne(db, 'meta', { key: 'deviceId', value: 'movil' });
  const plan = (cartas, day, desdeLarga) => allocateDay({ cards: cartas, day, desdeLarga, config: { ...cache.settings, capacityTarget: Infinity, capacityAdaptive: Infinity } });
  const reglas = { hoy: () => HOY, azules: () => 0, descanso: () => false, vigente: f => f, empezadasHoy: () => cache.cards.filter(c => c.introducedDay === HOY && c.phase !== 'new').length, cupo: () => null, limiteFijo: () => cache.settings.globalNewLimit ?? null, cupoLleno: () => false,
    todasLasNuevas: () => cache.settings.globalNewLimit == null, mazos: () => null, espera: () => false, esperan: () => null, noEsperar() {}, traer: async () => {}, planDeHoy: d => plan(cache.cards, d), repartirNuevas: (c, d, listas) => plan(c, d, nuevasDesdeLarga(cache.cards, listas)).tasks, ...(typeof cambiaReglas === 'function' ? cambiaReglas(cache) : cambiaReglas) };
  const s = crearSesion({ cache, base: () => db, reglas });
  return { db, cache, s, reglas, tareas: () => st.getAll(db, 'tasks'), carta: id => st.getOne(db, 'cards', id) };
}
const estudia = async (s, carta, nota) => { const r = await s.responder(nota, carta); return [await s.siguiente(nota), r]; };

test('responder guarda la tarjeta y pasa a otra; «Otra vez» vuelve al final y la lista se acaba', async () => {
  const { s, db, cache, carta } = await monta([repaso('a'), repaso('b'), repaso('c')]);
  await s.abrir(new Set(['m1']));
  let c = await s.siguiente(); const primera = c.id, vistas = [];
  [c] = await estudia(s, c, 'again');
  while (c && vistas.length < 20) { vistas.push(c.id); [c] = await estudia(s, c, 'good'); }
  assert.equal(vistas.length >= 3, true);
  assert.equal(new Set(vistas.slice(0, 3)).size, 3);
  assert.equal(vistas[2], primera, 'la fallada sale la última');
  assert.equal(s.fila.status, 'completed');
  assert.equal(s.tareas.length, 0);
  assert.equal(cache.reviews.length, vistas.length + 1);
  assert.deepEqual(await carta('a'), cache.cards.find(x => x.id === 'a'), 'memoria y base de datos dicen lo mismo');
  db.close();
});

test('la tarjeta que se adelanta en pantalla es la que luego toca', async () => {
  const { s, db } = await monta([...Array.from({ length: 12 }, (_, i) => repaso('r' + i)), ...Array.from({ length: 60 }, (_, i) => nueva('n' + i, { sourceOrder: i }))]);
  await s.abrir(new Set(['m1', 'm2']));
  let c = await s.siguiente(), adelantadas = 0;
  for (let i = 0; i < 40; i++) {
    await s.mirarEsperas();
    const nota = ['good', 'again', 'hard', 'good'][i % 4], guarda = s.responder(nota, c), prev = s.prevista(c);
    await guarda;
    const sig = await s.siguiente(nota);
    if (prev) { adelantadas++; assert.equal(sig.id, prev.id, 'paso ' + i); }
    c = sig;
  }
  assert.ok(adelantadas > 25, String(adelantadas));
  db.close();
});

test('deshacer devuelve la tarjeta, su tarea, el resumen del día y quita el repaso', async () => {
  const { s, db, cache, tareas, carta } = await monta([repaso('a'), repaso('b')]);
  await s.abrir(new Set(['m1', 'm2']));
  const c = await s.siguiente(), antes = { carta: await carta(c.id), tareas: await tareas(), dia: await st.getAll(db, 'daily') };
  const [, r] = await estudia(s, c, 'again');
  assert.notDeepEqual(await carta(c.id), antes.carta);
  assert.equal((await tareas()).length, 3, 'la que vuelve dentro de un rato');
  const vuelta = await s.deshacer(r.deshacer);
  assert.equal(vuelta.id, c.id);
  assert.deepEqual(await carta(c.id), { ...antes.carta, deshechaEn: r.guardado.card.lastAnsweredAt }, 'como estaba, y con hasta dónde se ha deshecho');
  assert.deepEqual(await tareas(), antes.tareas);
  assert.deepEqual(await st.getAll(db, 'daily'), antes.dia);
  assert.equal(cache.reviews.length, 0);
  assert.equal((await estudia(s, vuelta, 'good'))[1].guardado.card.id, c.id, 'se puede volver a responder');
  db.close();
});

test('si la tarjeta se respondió en otro sitio no se responde dos veces; si solo cambió su plan, sí se guarda', async () => {
  const { s, db, tareas, carta } = await monta([repaso('a'), repaso('b')]);
  await s.abrir(new Set(['m1', 'm2']));
  const c = await s.siguiente();
  await st.putOne(db, 'cards', { ...await carta(c.id), revision: 9, lastAnsweredAt: Date.now() });
  assert.deepEqual(await s.responder('good', c), { enOtroSitio: true });
  assert.equal((await st.getAll(db, 'reviews')).length, 0);
  const d = await s.siguiente();
  assert.notEqual(d.id, c.id);
  await st.putOne(db, 'cards', { ...await carta(d.id), revision: 9 });
  assert.ok((await s.responder('good', d)).guardado);
  assert.equal((await tareas()).filter(t => t.status === 'done').length, 2);
  db.close();
});

test('con todas las nuevas se preparan de 40 en 40, y con cupo no se pasa de él', async () => {
  const mazo = () => Array.from({ length: 100 }, (_, i) => nueva('n' + i, { sourceOrder: i }));
  const uno = await monta(mazo());
  await uno.s.abrir(new Set(['m1', 'm2']));
  assert.equal((await uno.tareas()).length, 40);
  let c = await uno.s.siguiente();
  assert.equal(c.introducedDay, HOY);
  for (let i = 0; i < 32; i++) [c] = await estudia(uno.s, c, 'good');
  assert.ok((await uno.tareas()).filter(t => t.kind === 'new').length > 40);
  uno.db.close();
  const dos = await monta(mazo(), { globalNewLimit: 3 }, { cupo: () => 3 });
  dos.reglas.cupoLleno = () => dos.reglas.empezadasHoy() >= 3;
  await dos.s.abrir(new Set(['m1', 'm2']));
  c = await dos.s.siguiente(); const vistas = new Set();
  while (c && vistas.size < 10) { vistas.add(c.id); [c] = await estudia(dos.s, c, 'good'); }
  assert.equal(vistas.size, 3);
  dos.db.close();
});

test('lo respondido en otro dispositivo sale de la lista y lo que vence entra', async () => {
  const { s, db, cache, tareas } = await monta([repaso('a'), repaso('b'), repaso('c', { dueDay: dia(5), dueAt: Date.now() + 5 * DAY_MS })]);
  await s.abrir(new Set(['m1', 'm2']));
  Object.assign(cache.cards[0], { lastAnsweredAt: Date.now() + 5, dueDay: dia(9), dueAt: Date.now() + 9 * DAY_MS });
  Object.assign(cache.cards[2], { dueDay: HOY, dueAt: Date.now() - 1 });
  await s.conciliar(new Set(['a', 'c']));
  assert.deepEqual(s.tareas.map(t => t.cardId).sort(), ['b', 'c']);
  assert.equal((await tareas()).find(t => t.cardId === 'a').doneElsewhere, true);
  db.close();
});

test('extras y ampliar reabren la sesión', async () => {
  const { s, db, cache } = await monta([repaso('a'), repaso('b'), repaso('x', { deckId: 'm2', dueDay: dia(3), dueAt: Date.now() + 3 * DAY_MS })]);
  await s.abrir(new Set(['m1', 'm2']));
  let c = await s.siguiente(); while (c) [c] = await estudia(s, c, 'good');
  assert.equal(s.fila.status, 'completed');
  Object.assign(cache.cards.find(y => y.id === 'x'), { dueDay: HOY, dueAt: Date.now() - 1 });
  await s.buscarExtras(cache.cards);
  assert.deepEqual(s.extras.map(y => y.id), ['x']);
  assert.equal(await s.estudiarExtras(), true);
  assert.equal(s.fila.status, 'active');
  assert.equal((await s.siguiente()).id, 'x');
  await s.ampliar([cache.cards[0]], .5);
  assert.equal((await st.getOne(db, 'sessions', s.fila.id)).extended, .5);
  db.close();
});

test('las que el techo dejó esperando no salen, y vuelven si se sube', async () => {
  let esperan = new Set(['b', 'c']);
  const { s, db } = await monta([repaso('a'), repaso('b'), repaso('c')], {}, { espera: c => !!esperan?.has(c.id), esperan: () => esperan });
  await s.abrir(new Set(['m1', 'm2']));
  let c = await s.siguiente(); assert.equal(c.id, 'a');
  [c] = await estudia(s, c, 'good'); assert.equal(c, null);
  esperan = new Set(['c']); s.cerrar(); await s.abrir(new Set(['m1', 'm2']));
  assert.equal((await s.siguiente()).id, 'b');
  assert.deepEqual(s.fila.esperan, ['c']);
  db.close();
});

test('salir mientras decide la siguiente no falla ni deja nada a medias', async () => {
  const { s, db } = await monta([repaso('a'), repaso('b')]);
  await s.abrir(new Set(['m1', 'm2']));
  const c = await s.siguiente(), guarda = s.responder('good', c); await guarda;
  const p = s.siguiente('good'); s.cerrar();
  assert.equal(await p, null);
  assert.equal(await s.siguiente(), null);
  assert.equal(await s.mirarEsperas(), null);
  await s.abrir(new Set(['m1', 'm2']));
  assert.notEqual((await s.siguiente()).id, c.id);
  db.close();
});

test('salir justo al responder no pierde la respuesta; si falla el guardado, no cambia nada', async () => {
  const { s, db, cache, tareas, carta } = await monta([repaso('a'), repaso('b')]);
  await s.abrir(new Set(['m1']));
  const c = await s.siguiente(), guarda = s.responder('good', c);
  s.cerrar();
  assert.equal((await guarda).guardado.card.id, c.id);
  assert.equal((await st.getAll(db, 'reviews')).length, 1);
  assert.equal((await tareas()).find(t => t.cardId === c.id).status, 'done');
  await s.abrir(new Set(['m1']));
  const d = await s.siguiente(), antes = [structuredClone(cache), await carta(d.id), await tareas()], abre = db.transaction;
  db.transaction = (n, modo, ...r) => { if (modo === 'readwrite') throw new Error('sin espacio'); return abre.call(db, n, modo, ...r); };
  await assert.rejects(s.responder('good', d), /sin espacio/);
  db.transaction = abre;
  assert.deepEqual([structuredClone(cache), await carta(d.id), await tareas()], antes);
  assert.ok((await s.responder('good', d)).guardado, 'y se puede volver a intentar');
  db.close();
});

test('cambiar «Nuevas al día» con el día empezado ajusta la lista de hoy', async () => {
  const mazos = ['m1', 'm2', 'm3'], todos = new Set(mazos), colec = () => mazos.flatMap(d => Array.from({ length: 200 }, (_, i) => nueva(d + i, { deckId: d })));
  for (const [antes, ahora] of [[null, 100], [40, 100], [200, 100]]) {
    const m = await monta(colec(), { globalNewLimit: antes });
    await m.s.abrir(todos);
    await estudia(m.s, await m.s.siguiente(), 'good');
    m.s.cerrar(); m.cache.settings.globalNewLimit = ahora;
    await m.s.abrir(todos);
    const n = (await m.tareas()).filter(t => t.kind === 'new').length;
    assert.ok(n >= 100 && n <= 101, `${antes} → ${ahora}: ${n}`);
    m.s.cerrar(); await m.s.abrir(todos);
    assert.equal((await m.tareas()).filter(t => t.kind === 'new').length, n, 'volver a entrar no cambia nada');
  }
});

test('al sacar un mazo del plan con el día empezado, sus nuevas preparadas salen de hoy', async () => {
  let dentro = new Set(['m1', 'm2']);
  const m = await monta(['m1', 'm2'].flatMap(d => Array.from({ length: 30 }, (_, i) => nueva(d + i, { deckId: d }))), { globalNewLimit: 20 }, { cupo: () => 20, limiteFijo: () => null, mazos: () => dentro });
  await m.s.abrir(new Set(['m1', 'm2'])); m.s.cerrar();
  dentro = new Set(['m1']);
  await m.s.abrir(new Set(['m1', 'm2']));
  const t = (await m.tareas()).filter(x => x.kind === 'new');
  assert.equal(t.length, 20); assert.ok(t.every(x => x.deckId === 'm1'));
});

test('el historial por tandas trae todas las respuestas una vez, y al abrir solo las del último día', async () => {
  const { db } = await monta([]);
  globalThis.IDBKeyRange = (await import('fake-indexeddb')).IDBKeyRange;
  for (let i = 0; i < 25; i++) await st.putOne(db, 'reviews', { id: 'r' + i, cardId: 'a', answeredAt: 1000 + i });
  for (const n of [1, 5, 10, 25, 30]) assert.deepEqual((await st.getAllPorTandas(db, 'reviews', n)).map(x => x.id), (await st.getAll(db, 'reviews')).map(x => x.id), 'de ' + n + ' en ' + n);
  assert.deepEqual((await st.repasosDesde(db, 1023)).map(x => x.id).sort(), ['r23', 'r24']);
  db.close();
});

test('deshacer no pisa lo que se contestó después en otro dispositivo', async () => {
  const { s, db, cache, tareas, carta } = await monta([repaso('a'), repaso('b')]);
  await s.abrir(new Set(['m1']));
  const c = await s.siguiente(), [, r] = await estudia(s, c, 'again');
  const otra = { ...await carta(c.id), lastAnsweredAt: Date.now() + 6e4, lastGrade: 'good', revision: 9 };
  await st.putOne(db, 'cards', otra);
  const antes = [await tareas(), await st.getAll(db, 'daily'), await st.getAll(db, 'reviews')];
  assert.equal(await s.deshacer(r.deshacer), null);
  assert.deepEqual(await carta(c.id), otra);
  assert.deepEqual([await tareas(), await st.getAll(db, 'daily'), await st.getAll(db, 'reviews')], antes);
  assert.equal(cache.reviews.length, 1);
  db.close();
});

test('dos respuestas seguidas de la misma tarjeta se deshacen las dos', async () => {
  const { s, db, carta } = await monta([repaso('a')]);
  await s.abrir(new Set(['m1']));
  const c = await s.siguiente(), antes = await carta('a'), [dos, r1] = await estudia(s, c, 'again');
  pasa += 1000;
  const [, r2] = await estudia(s, dos, 'good');
  assert.ok(await s.deshacer(r2.deshacer)); assert.ok(await s.deshacer(r1.deshacer));
  assert.equal((await carta('a')).lastAnsweredAt, antes.lastAnsweredAt);
  db.close();
});

test('pasar la tarjeta a la extensión trae la siguiente; deshacer la devuelve la primera', async () => {
  for (const enchufada of [false, true]) {
    const { s, db, cache } = await monta([repaso('a'), repaso('b'), repaso('c')]);
    await s.abrir(new Set(enchufada ? ['m1', 'ext'] : ['m1']));
    const c = await s.siguiente(), mueve = async (deckId, op) => { const x = cache.cards.find(y => y.id === c.id); x.deckId = deckId; await st.putOne(db, 'cards', structuredClone(x)); await s.mudar(x, op); return s.siguiente(); };
    let sig = await mueve('ext');
    assert.notEqual(sig.id, c.id);
    assert.equal((await mueve('m1', { primera: true })).id, c.id, 'deshacer');
    sig = await mueve('ext');
    const vistas = [];
    while (sig && vistas.length < 10) { vistas.push(sig.id); [sig] = await estudia(s, sig, 'good'); }
    assert.equal(vistas.length, enchufada ? 3 : 2);
    if (enchufada) assert.equal(vistas[2], c.id, 'enchufada, sale la última');
    else { await s.abrir(new Set(['ext'])); assert.equal((await s.siguiente()).id, c.id, 'sigue tocando hoy en la extensión'); }
    db.close();
  }
});

test('una tarjeta que ya estaba en la extensión sin enchufar no sale al estudiar el mazo', async () => {
  const { s, db, cache } = await monta([repaso('a'), repaso('b')]);
  await s.abrir(new Set(['m1']));
  const c = await s.siguiente(), x = cache.cards.find(y => y.id === c.id);
  x.deckId = 'ext'; await st.putOne(db, 'cards', structuredClone(x));   // sin mudar(): su tarea de hoy sigue apuntando al mazo
  await s.abrir(new Set(['m1']));
  const otra = await s.siguiente();
  assert.notEqual(otra.id, c.id);
  assert.equal((await estudia(s, otra, 'good'))[0], null);
  await s.abrir(new Set(['ext']));
  assert.equal((await s.siguiente()).id, c.id);
  db.close();
});

test('una tarjeta que vuelve a ser nueva después de darse por hecha hoy vuelve a salir', async () => {
  const { s, db, cache } = await monta([nueva('a')]);
  await s.abrir(new Set(['m1']));
  // Se responde en otro dispositivo y allí se deshace: aquí la tarea ya constaba como hecha.
  cache.cards = [{ ...nueva('a'), phase: 'learning', lastAnsweredAt: Date.now() + 1000, dueKind: 'calendar', dueDay: dia(1) }];
  await s.conciliar(new Set(['a']));
  assert.equal(await s.siguiente(), null);
  cache.cards = [nueva('a')];
  await s.conciliar(new Set(['a']));
  assert.equal((await s.siguiente())?.id, 'a');
  db.close();
});

test('repitiendo «Otra vez» en las rojas, la azul sale igual aunque ya hayan vencido', async () => {
  const roja = id => repaso(id, { phase: 'learning', nominalInterval: 1, stepIndex: 2 }), { s, db } = await monta([roja('r1'), roja('r2'), roja('r3'), nueva('azul')]), real = Date.now;
  let mas = 0; Date.now = () => real() + mas;
  try {
    await s.abrir(new Set(['m1']));
    let c = await s.siguiente(); const vistas = [];
    while (vistas.length < 8 && c.id !== 'azul') { vistas.push(c.id); mas += 8 * 60e3; await s.mirarEsperas(); await s.responder('again', c); c = await s.siguiente('again'); }
    assert.equal(c.id, 'azul', vistas.join(' '));
  } finally { Date.now = real; db.close(); }
});

test('tras una vuelta a las rojas sale la azul que marca el contador, aunque no esté en la lista de hoy; luego siguen las rojas', async () => {
  const roja = id => repaso(id, { phase: 'learning', nominalInterval: 1, stepIndex: 2 }), azules = { azules: () => cache.cards.filter(c => c.phase === 'new' && !c.deletedAt).length };
  let cache;
  // Con límite fijo (la lista no se rellena sola) y con cupo cuyo último hueco lo ocupa una nueva eliminada después de prepararla.
  for (const cambia of [{ todasLasNuevas: () => false }, { todasLasNuevas: () => false, cupo: () => 1 }]) {
    const m = await monta([roja('r1'), roja('r2'), roja('r3'), nueva('vieja', { sourceOrder: 0 })], { globalNewLimit: 1 }, { ...azules, ...cambia }), { s, db } = m; cache = m.cache;
    await s.abrir(new Set(['m1']));
    cache.cards = [...cache.cards.map(c => c.id === 'vieja' ? { ...c, deletedAt: 1 } : c), nueva('azul', { sourceOrder: 1 })];
    let c = await s.siguiente(); const vistas = [];
    while (vistas.length < 8) { vistas.push(c.id); pasa += 5000; await s.mirarEsperas(); c = (await estudia(s, c, 'again'))[0]; }
    assert.ok(vistas.includes('azul') && vistas.indexOf('azul') <= 3, vistas.join(' '));   // con cupo se prepara sola y entra en su ronda
    assert.equal(vistas.filter(x => x === 'azul').length <= 2, true); assert.equal(new Set(vistas).size, 4);
    db.close();
  }
});

test('cambiar la demo por otra versión el mismo día: las preparadas de la vieja, ya en la papelera, no quitan el sitio a las nuevas', async () => {
  const { s, db, cache } = await monta(Array.from({ length: 80 }, (_, i) => nueva('v' + i, { sourceOrder: i })), {}, {
    azules: () => cache.cards.filter(c => c.phase === 'new' && !c.deletedAt).length,
    traer: async (tareas, porId) => { for (const t of tareas) delete porId.get(t.cardId)?.sinTexto; } });   // el texto se pide para lo que está en la lista
  await s.abrir(new Set(['m1'])); assert.ok(await s.siguiente());
  for (const c of cache.cards) c.deletedAt = Date.now();
  for (let i = 0; i < 80; i++) cache.cards.push(nueva('w' + i, { sourceOrder: i, sinTexto: true }));
  await s.abrir(new Set(['m1']));
  const c = await s.siguiente(); assert.match(c?.id || 'ninguna', /^w/);
  db.close();
});

// Con los límites de verdad (monkey/hoy.js): lo que anuncian los contadores al empezar es justo lo que se estudia, y al acabar quedan a cero.
for (const [caso, ajustes] of Object.entries({ 'sin límite': {}, 'límite fijo': { globalNewLimit: 12 }, plan: { globalNewLimit: 12, loadPlan: { v: 3, modo: 'vez', orden: [], fuera: ['m3'] } }, techo: { techoDia: 20 }, 'plan y techo': { globalNewLimit: 12, techoDia: 20, loadPlan: { v: 3, modo: 'seguido', orden: ['m2'], fuera: [] } } }))
  test(`lo que anuncian los números es lo que se estudia (${caso})`, async () => {
    const cards = ['m1', 'm2', 'm3'].flatMap(m => [...Array.from({ length: 8 }, (_, i) => repaso(m + 'r' + i, { deckId: m })), ...Array.from({ length: 15 }, (_, i) => nueva(m + 'n' + i, { deckId: m, sourceOrder: i }))]);
    const decks = ['m1', 'm2', 'm3'], arbol = { enOrden: () => decks, sinEnchufar: () => new Set(), extDe: () => null, esDemo: () => false, enPuerta: () => false, bloqueDe: () => 0 };
    let hoy; const { s, db } = await monta(cards, ajustes, cache => { cache.decks = decks.map(id => ({ id })); return hoy = crearHoy({ cache, arbol, hoy: () => HOY }); });
    const cuentas = () => hoy.cuentas(new Set(decks)), dicho = cuentas(), hecho = { new: 0, learning: 0, review: 0 };
    await s.abrir(new Set(decks));
    for (let c = await s.siguiente(), n = 0; c && n < 200; n++) { hecho[c.phase === 'new' ? 'new' : 'review']++; [c] = await estudia(s, c, 'good'); }
    assert.deepEqual([hecho.new, hecho.review], [dicho.new, dicho.learning + dicho.review]);
    assert.deepEqual(cuentas(), { new: 0, learning: 0, review: 0 });
    assert.ok(hecho.new + hecho.review > 15);
    db.close();
  });

test('con hermanas, el contador llega a cero al acabar; las que esperan se ofrecen como extra y, pedidas, vuelven a contar, también tras recargar', async () => {
  const cards = Array.from({ length: 24 }, (_, i) => repaso('r' + String(i).padStart(2, '0'), { noteId: 'n' + (i >> 1) })), arbol = { enOrden: () => ['m1'], sinEnchufar: () => new Set(), extDe: () => null, esDemo: () => false, enPuerta: () => false, bloqueDe: () => 0 };
  let hoy; const { s, db, cache, reglas } = await monta(cards, {}, cache => { cache.decks = [{ id: 'm1' }]; return hoy = crearHoy({ cache, arbol, hoy: () => HOY }); });
  const quedan = h => { const c = h.cuentas(new Set(['m1'])); return c.learning + c.review; };
  assert.equal(quedan(hoy), 12);
  await s.abrir(new Set(['m1']));
  let n = 0; for (let c = await s.siguiente(); c; n++) [c] = await estudia(s, c, 'good');
  assert.deepEqual([n, quedan(hoy)], [12, 0]);
  await s.buscarExtras(cache.cards); assert.equal(s.extras.length, 12);
  await s.estudiarExtras(); assert.equal(quedan(hoy), 12);
  await estudia(s, await s.siguiente(), 'good'); assert.equal(quedan(hoy), 11);
  const otra = crearHoy({ cache, arbol, hoy: () => HOY }), s2 = crearSesion({ cache, base: () => db, reglas: { ...reglas, ...otra } });
  assert.equal(quedan(otra), 0); await s2.abrir(new Set(['m1'])); assert.equal(quedan(otra), 11);
  db.close();
});

test('al salir tras una repetida y volver a entrar, sale otra que no lo sea (Pedro, 24/12)', async () => {
  const { s, db, tareas } = await monta([repaso('a'), repaso('b'), repaso('c'), repaso('d')]), mazos = new Set(['m1']), pausa = () => new Promise(r => setTimeout(r, 5));   // dos respuestas no caen en el mismo milisegundo
  await s.abrir(mazos); let c = await s.siguiente();
  [c] = await estudia(s, c, 'again'); await estudia(s, c, 'again');   // dos falladas que ya han vencido
  for (const t of await tareas()) if (t.status === 'waiting') await st.putOne(db, 'tasks', { ...t, dueAt: Date.now() - 1000 });
  await pausa(); s.cerrar(); await s.abrir(mazos); c = await s.siguiente();
  const cortas = async () => new Set((await tareas()).filter(t => t.kind === 'short').map(t => t.cardId));
  const rojas = await cortas(); assert.equal(rojas.size, 2); assert.ok(rojas.has(c.id), 'la vencida va primero');
  await s.responder('good', c); await pausa(); s.cerrar(); await s.abrir(mazos); c = await s.siguiente();
  assert.ok(!rojas.has(c.id), 'tras una repetida, otra');
  await s.responder('good', c); await pausa(); s.cerrar(); await s.abrir(mazos); c = await s.siguiente();
  assert.ok(rojas.has(c.id), 'y después, la vencida que quedaba');
});

const larga = (id, extra) => repaso(id, { nominalInterval: 1, backHtml: '<!--larga {}-->', ...extra }), corta = (id, extra) => repaso(id, { nominalInterval: 2, ...extra });
// Estudia hasta acabar y devuelve el orden. nota(id, vez): qué se responde.
async function vuelta({ s }, nota = () => 'good', tope = 200) {
  const orden = [], veces = {}; let c = await s.siguiente();
  while (c && orden.length < tope) { orden.push(c.id); veces[c.id] = (veces[c.id] || 0) + 1; await espera2(); await s.mirarEsperas(); const n = nota(c.id, veces[c.id]), adelantada = s.prevista(c), [x] = await estudia(s, c, n); if (adelantada) assert.equal(adelantada.id, x?.id, 'la que se adelanta es la que toca'); c = x; }
  return orden;
}
const espera2 = () => new Promise(si => setTimeout(si, 2));   // dos respuestas no caen en el mismo milisegundo
const huecos = orden => orden.map((id, i) => (id[0] === 'L' ? i : -1)).filter(i => i >= 0).map((x, i, a) => (i ? x - a[i - 1] - 1 : x));

test('las largas se reparten entre todas las rojas de hoy, no salen juntas (Pedro, 24/12)', async () => {
  const cartas = () => [...Array.from({ length: 5 }, (_, i) => larga('L' + i)), ...Array.from({ length: 30 }, (_, i) => corta('c' + i))];
  const m = await monta(cartas()); await m.s.abrir(new Set(['m1']));
  const orden = await vuelta(m); assert.equal(new Set(orden).size, 35, 'salen todas, una vez'); assert.deepEqual(huecos(orden), [6, 6, 6, 6, 6]); m.db.close();
  // También si las largas son las que mejor se saben (antes, todas al final).
  const n = await monta(cartas().map(c => ({ ...c, nominalInterval: c.id[0] === 'L' ? 3 : 1 }))); await n.s.abrir(new Set(['m1']));
  assert.deepEqual(huecos(await vuelta(n)), [6, 6, 6, 6, 6]); n.db.close();
});

test('las largas: pocas rojas, nunca dos seguidas si queda otra; al salir y volver sigue el reparto; las falladas no se amontonan', async () => {
  const m = await monta([...Array.from({ length: 4 }, (_, i) => larga('L' + i)), corta('c0'), corta('c1'), ...Array.from({ length: 6 }, (_, i) => nueva('n' + i, { sourceOrder: i }))], { globalNewLimit: 6 });
  await m.s.abrir(new Set(['m1'])); const o = await vuelta(m); assert.equal(o.length, 12); assert.ok(huecos(o).every(h => h >= 1), o.join(' ')); m.db.close();
  const r = await monta([...Array.from({ length: 3 }, (_, i) => larga('L' + i)), ...Array.from({ length: 12 }, (_, i) => corta('c' + i))]);
  await r.s.abrir(new Set(['m1'])); const van = []; let c = await r.s.siguiente();
  while (c && van.length < 40) { van.push(c.id); await espera2(); await r.s.responder('good', c); r.s.cerrar(); await r.s.abrir(new Set(['m1'])); c = await r.s.siguiente(); }
  assert.deepEqual(huecos(van), [4, 4, 4], van.join(' ')); r.db.close();
  // Las tres, falladas la primera vez y ya vencidas: vuelven repartidas entre las que quedan.
  const f = await monta([...Array.from({ length: 3 }, (_, i) => larga('L' + i)), ...Array.from({ length: 24 }, (_, i) => corta('c' + i))]), fila = [];
  await f.s.abrir(new Set(['m1'])); c = await f.s.siguiente(); const veces = {};
  while (c && fila.length < 80) { fila.push(c.id); veces[c.id] = (veces[c.id] || 0) + 1; await espera2(); await f.s.responder(c.id[0] === 'L' && veces[c.id] === 1 ? 'again' : 'good', c);
    for (const t of await f.tareas()) if (t.status === 'waiting') { t.dueAt = Date.now() - 1; await st.putOne(f.db, 'tasks', t); } c = await f.s.siguiente('good'); }
  assert.equal(fila.length, 30); assert.ok(huecos(fila).slice(0, 5).every(h => h >= 2), fila.join(' ')); f.db.close();
});

test('nuevas: como mucho una larga de cada 20, aunque en el mazo vayan juntas, y al final salen todas (Pedro, 25/12)', async () => {
  const mazo = () => [...Array.from({ length: 6 }, (_, i) => nueva('L' + i, { sourceOrder: i, backHtml: '<!--larga {}-->' })), ...Array.from({ length: 120 }, (_, i) => nueva('n' + i, { sourceOrder: 10 + i }))];
  const m = await monta(mazo()); await m.s.abrir(new Set(['m1']));
  const o = await vuelta(m); assert.equal(new Set(o).size, 126, 'salen todas'); assert.ok(huecos(o).every(h => h >= 19), o.join(' ')); m.db.close();
  // Con 40 al día entran dos, no las seis primeras del mazo.
  for (const proportionalNew of [false, true, 'seq']) assert.equal(allocateDay({ cards: mazo(), day: HOY, config: { ...DEFAULT_CONFIG, week: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, globalNewLimit: 40 }, proportionalNew }).tasks.filter(t => t.cardId[0] === 'L').length, 2, String(proportionalNew));
  // Con 5 al día la cuenta sigue de un día a otro: en 80 nuevas salen 4, no se quedan todas para el final.
  const cs = mazo(); let t = 1, largas = 0;
  for (let d = 0; d < 16; d++) for (const x of allocateDay({ cards: cs, day: HOY, config: { ...DEFAULT_CONFIG, week: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, globalNewLimit: 5 } }).tasks.filter(x => x.kind === 'new')) { const c = cs.find(c => c.id === x.cardId); Object.assign(c, { phase: 'learning', dueKind: 'calendar', dueDay: dia(9), firstAnsweredAt: t++ }); largas += c.id[0] === 'L'; }
  assert.equal(largas, 4);
  // Un mazo cargado (6 de 66): por igual, sin montón al final.
  const g = await monta(mazo().slice(0, 66)); await g.s.abrir(new Set(['m1']));
  const og = await vuelta(g); assert.equal(new Set(og).size, 66); assert.ok(huecos(og).every(h => h >= 7 && h <= 13), huecos(og).join(' ')); g.db.close();
  const solo = await monta(mazo().slice(0, 6)); await solo.s.abrir(new Set(['m1'])); assert.equal((await vuelta(solo)).length, 6, 'si solo quedan largas, salen'); solo.db.close();
});

test('ampliar: lo que ya tocaba se responde como repaso normal, no como adelanto', async () => {
  const { s, db, cache, tareas } = await monta([repaso('a'), repaso('b', { dueDay: '2999-01-01' }), nueva('c')]);
  await s.abrir(new Set(['m1']));
  await s.ampliar(cache.cards, 1);
  const T = Object.fromEntries((await tareas()).filter(t => t.id.includes('extend:')).map(t => [t.cardId, t.kind]));
  assert.equal(T.b, 'advanced'); assert.equal(T.c, 'new'); assert.notEqual(T.a, 'advanced');
  db.close();
});

test('los adelantos que el descanso metía sin pedirlos salen; los pedidos después se quedan', async () => {
  const { s, db, cache, tareas } = await monta([repaso('a', { dueDay: '2999-01-01' }), repaso('b', { dueDay: '2999-01-01' })]);
  await s.abrir(new Set(['m1']));
  await s.ampliar(cache.cards, 1);
  for (const t of await tareas()) await st.putOne(db, 'tasks', { ...t, createdAt: Date.UTC(2026, 11, 27, t.cardId === 'a' ? 12 : 13) });
  await s.abrir(new Set(['m1']));
  assert.deepEqual((await tareas()).map(t => t.cardId), ['b']);
  db.close();
});

test('la tarjeta que ya se ve mientras se guarda no se cambia por otra: se perdía la respuesta de quien contesta deprisa', async () => {
  const { s, db } = await monta(['a', 'b', 'c', 'd'].map(id => repaso(id)));
  await s.abrir(new Set(['m1']));
  const c = await s.siguiente(); await s.mirarEsperas(); await s.responder('good', c);
  const otra = ['a', 'b', 'c', 'd'].filter(x => x !== c.id).at(-1);
  assert.equal((await s.siguiente('good', otra)).id, otra);
  await s.responder('good', { ...(await st.getOne(db, 'cards', otra)) });
  assert.notEqual((await s.siguiente('good', otra)).id, otra, 'ya respondida, no vuelve');
  db.close();
});
