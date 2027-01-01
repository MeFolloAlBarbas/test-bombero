// Mazos al día (monkey/aldia.js): cuándo se pregunta al servidor, qué pasa si falla y qué tarjetas se guardan para estudiar sin conexión. Cómo se pone un mazo, en mazos.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import * as st from '../monkey/storage.js';
import { crearMazosAlDia } from '../monkey/aldia.js';

const HOY = '2026-12-16', MIN = 6e4;
async function monta(t, { cards = [], decks = [], mazos = async () => ({ acceso: true, mazos: [] }), hoy = {}, sueltas = [], tarjetas } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.UTC(2026, 11, 16, 11) }); t.mock.method(console, 'warn', () => {});
  globalThis.indexedDB = new IDBFactory();
  const db = await st.openMonkeyDB('aldia'), x = { veces: 0, estados: [], hecho: [], dichos: [], libre: true, abierta: {}, no: null, fuera: false, dueno: { id: 'p1', puede: true, lista: true } };
  x.cache = { cards, decks, notes: [], settings: { timezone: 'Europe/Madrid' }, plataforma: new Set(['m']) };
  x.m = crearMazosAlDia({ cache: x.cache, base: () => db, todas: () => x.cache.cards, persona: () => x.dueno, fuera: () => x.fuera, turno: (d, f) => f(),
    deHoy: { hoy: () => HOY, mazosDelPlan: () => null, permite: () => () => true, cupo: () => null, porElegir: () => false, ...hoy }, arbol: { sinEnchufar: () => new Set(sueltas) },
    servidor: () => ({ mazos: () => { x.veces++; return mazos(x); }, lista: async () => { throw new Error('sin red'); }, tarjetas }), marca: () => ({ leer: () => x.no, poner: v => { x.no = v; } }),
    pantalla: { abierta: () => x.abierta, libre: () => x.libre, estado: s => x.estados.push(s), paso() {}, acaba: () => x.hecho.push('acaba'), dice: s => x.dichos.push(s), tope() {}, fotos() {}, textos() {} },
    antes: async () => { x.hecho.push('antes'); }, asienta: { acceso: async () => { x.hecho.push('acceso'); }, mazos: async () => { x.hecho.push('mazos'); } }, enteros: si => x.hecho.push(si) });
  t.after(() => db.close());
  return x;
}

test('quien no tiene los mazos: se le pregunta una vez al día', async t => {
  const x = await monta(t, { mazos: async () => ({ acceso: false, mazos: [] }) });
  await x.m.alDia(); await x.m.alDia();
  assert.equal(x.veces, 1); assert.equal(x.no, HOY + '|p1'); assert.equal(x.m.estado, ''); assert.deepEqual(x.hecho.slice(0, 4), ['acceso', 'mazos', false, 'acaba']);
});
test('una sola a la vez, y al volver a la biblioteca, como mucho cada 10 minutos', async t => {
  const x = await monta(t);
  x.m.tocaMazos(); assert.equal(x.veces, 0, 'si nunca se ha preguntado, no');
  const a = x.m.alDia(); assert.equal(x.m.alDia(), a); await a;
  assert.equal(x.veces, 1); assert.equal(x.m.va, null); assert.equal(x.m.estado, 'Mazos al día');
  t.mock.timers.setTime(Date.now() + 9 * MIN); x.m.tocaMazos(); assert.equal(x.m.va, null);
  t.mock.timers.setTime(Date.now() + 2 * MIN); x.m.tocaMazos(); await x.m.va; assert.equal(x.veces, 2);
  x.m.tocaMazos(); assert.equal(x.m.va, null); x.m.pronto(); x.m.tocaMazos(); await x.m.va; assert.equal(x.veces, 3, 'tras «Sincronizar ahora», enseguida');
});
test('si el servidor falla se espera cada vez más, se dice y no se pierde nada', async t => {
  const x = await monta(t, { mazos: async y => { if (y.cae) throw new Error('caído'); return { acceso: true, mazos: [] }; } }); x.cae = true;
  await assert.rejects(x.m.alDia(), /caído/); assert.match(x.m.estado, /no responde/); assert.deepEqual(x.hecho, ['acaba'], 'nada cambia en memoria');
  await x.m.alDia(); assert.equal(x.veces, 1, 'en pausa no insiste');
  t.mock.timers.setTime(Date.now() + MIN + 1); await assert.rejects(x.m.alDia()); assert.equal(x.veces, 2);
  t.mock.timers.setTime(Date.now() + MIN + 1); await x.m.alDia(); assert.equal(x.veces, 2, 'la segunda espera es de dos minutos');
  x.cae = false; x.m.sinPausa(); await x.m.alDia(); assert.equal(x.veces, 3, 'al volver la red, ya'); assert.equal(x.m.estado, 'Mazos al día');
});
test('un mazo que no llega no para lo demás: queda por actualizar y no se da por completo', async t => {
  const x = await monta(t, { mazos: async () => ({ acceso: true, mazos: [{ sk: 'm', huella: 'h', n: 1, nombre: 'M' }] }) });
  await x.m.alDia(); assert.match(x.m.estado, /^Queda 1 mazo por actualizar: sin red/); assert.ok(x.hecho.includes(false) && !x.hecho.includes(true));
});
test('estudiando no se toca nada; se vuelve a intentar al minuto', async t => {
  const x = await monta(t); x.libre = false; await x.m.alDia(); assert.equal(x.veces, 0);
  x.libre = true; t.mock.timers.tick(MIN); await x.m.va; assert.equal(x.veces, 1);
});
test('sin Monkey abierto, antes de cambiar un mazo se trae lo estudiado en otros dispositivos', async t => {
  const nada = await monta(t); nada.abierta = null; const p = nada.m.alDia(); assert.equal(nada.m.fondo, p); await p; assert.deepEqual(nada.hecho, ['acceso', 'mazos', true], 'si no hay nada que cambiar, no');
  t.mock.timers.reset();
  const x = await monta(t, { mazos: async () => ({ acceso: true, mazos: [{ sk: 'm', huella: 'h', n: 1, nombre: 'M' }] }) }); x.abierta = null;
  await x.m.alDia(); assert.equal(x.hecho[0], 'antes'); assert.equal(x.veces, 1, 'la lista se pide una vez');
  x.dueno.puede = false; x.m.sinPausa(); await x.m.alDia(); assert.equal(x.veces, 1, 'con ahorro de datos o sin cuenta, no');
});
test('la reserva: repasos de la semana y unas 30 nuevas repartidas, sin las extensiones desenchufadas; el dueño, todo', async t => {
  const c = (id, deckId, x = {}) => ({ id, deckId, collectionId: 'm', phase: 'new', sinTexto: true, sourceOrder: +id.slice(1), ...x }), muchas = d => Array.from({ length: 80 }, (_, i) => c(d + i, d));
  const cards = [...muchas('a'), ...muchas('b'), ...muchas('e'), c('r1', 'a', { phase: 'review', dueDay: '2026-12-20' }), c('r2', 'a', { phase: 'review', dueDay: '2026-12-17' }), c('r3', 'a', { phase: 'review', dueDay: '2027-02-01' }), c('s1', 'a', { suspended: true }), c('x1', 'a', { collectionId: 'mio' })];
  const L = (await monta(t, { cards, sueltas: ['e'] })).m.porBajar(false), n = d => L.filter(x => x.deckId === d && x.phase === 'new').length;
  assert.deepEqual(L.slice(0, 2).map(x => x.id), ['r2', 'r1']); assert.deepEqual([n('a'), n('b'), n('e'), L.length], [15, 15, 0, 32]);
  t.mock.timers.reset(); assert.equal((await monta(t, { cards })).m.porBajar(true).length, 244);
});
test('al estudiar se espera solo si falta el texto de la que toca', async t => {
  const c = i => ({ id: 'c' + i, deckId: 'a', collectionId: 'm', sourceCardId: 's' + i, phase: 'new' }), pedidas = [], cards = Array.from({ length: 40 }, (_, i) => c(i)), por = new Map(cards.map(x => [x.id, x])), T = cards.map(x => ({ status: 'pending', cardId: x.id }));
  const x = await monta(t, { cards, tarjetas: async (sk, ids) => { pedidas.push(ids.length); throw new Error('sin red'); } });
  await x.m.traerTexto(T, por); assert.deepEqual(pedidas, []);
  cards[30].sinTexto = true; await x.m.traerTexto(T, por); assert.deepEqual(pedidas, [], 'aún queda lejos');
  cards[0].sinTexto = true; await x.m.traerTexto(T, por); assert.equal(pedidas[0], 2); assert.deepEqual(x.dichos, ['sin red']);
});
