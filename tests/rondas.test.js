import test from 'node:test';
import assert from 'node:assert/strict';
import { elegir, turnos } from '../monkey/rondas.js';
const HOY = '2027-02-01', hace = d => Date.parse(HOY + 'T12:00:00+01:00') - d * 864e5;
const C = new Map(), carta = id => C.get(id);
const repaso = (id, deckId, s, i) => { C.set(id, { id, deckId, sourceOrder: i, phase: 'review', nominalInterval: 5, fsrsS: s, fsrsD: 5, lastAnsweredAt: hace(5) }); return { cardId: id, kind: 'due', order: i }; };
const nueva = (id, deckId, i) => { C.set(id, { id, deckId, sourceOrder: i, phase: 'new' }); return { cardId: id, kind: 'new', order: 1000 + i }; };
// Un día entero. falla(tarea, n): si se falla.
function dia(cola, falla = () => false) { cola = [...cola]; const hechas = [], orden = [];
  while (cola.length) { const t = elegir(cola, hechas, { carta, hoy: HOY, ultima: orden.at(-1)?.cardId }); cola.splice(cola.indexOf(t), 1); orden.push(t); hechas.push({ carta: carta(t.cardId), nueva: t.kind === 'new', corta: false, mal: falla(t, orden.length) }); }
  return orden; }
const jornada = () => { C.clear(); const L = []; for (let m = 0; m < 10; m++) for (let i = 0; i < 20; i++) L.push(repaso(`m${m}-${i}`, 'm' + m, 1 + (i * 7 + m) % 20, i)); for (let i = 0; i < 24; i++) L.push(nueva('n' + i, 'x' + (i >> 1) % 2, i)); return L; };

test('salen todas una vez; las nuevas, de dos en dos como mucho y repartidas, y el día acaba con las que mejor se saben', () => {
  const L = jornada(), o = dia(L), n = o.map((t, i) => t.kind === 'new' ? i : -1).filter(i => i >= 0);
  assert.equal(new Set(o.map(t => t.cardId)).size, L.length);
  assert.ok(!o.some((t, i) => i > 1 && [t, o[i - 1], o[i - 2]].every(x => x.kind === 'new')), 'nunca tres nuevas seguidas');
  assert.ok(n[0] < 10 && n.at(-1) < o.length * .85, n.join(' '));
  assert.ok(o.slice(-2).every(t => carta(t.cardId).fsrsS >= 19));
});
test('van en grupos del mismo tema: se cambia de tema bastante menos que en la mitad de los pasos', () => {
  const o = dia(jornada()).map(t => carta(t.cardId).deckId), cambia = o.filter((d, i) => i && d !== o[i - 1]).length / o.length;
  assert.ok(cambia < .5, String(cambia));
});
test('tras dos fallos seguidos sale una que se sabe', () => {
  const o = dia(jornada(), (t, n) => n === 7 || n === 8), s = carta(o[8].cardId).fsrsS; assert.ok(s >= 12, String(s));
});
test('las falladas ya vencidas van primero, pero nunca dos seguidas; y la última respondida no se repite si queda otra', () => {
  C.clear(); const a = { ...repaso('a', 'm', 3, 0), kind: 'short', order: -1 }, b = { ...repaso('b', 'm', 3, 1), kind: 'short', order: -1 }, c = repaso('c', 'm', 3, 2), h = corta => [{ carta: carta('a'), corta }];
  assert.equal(elegir([a, b, c], h(false), { carta, hoy: HOY }), a); assert.equal(elegir([a, b, c], h(true), { carta, hoy: HOY }), c);
  assert.equal(elegir([a, b], h(true), { carta, hoy: HOY, ultima: 'a' }), b); assert.equal(elegir([a], h(true), { carta, hoy: HOY, ultima: 'a' }), a); assert.equal(elegir([], [], { carta, hoy: HOY }), null);
});
test('temas abiertos: dos de Bomberil y uno de cada otra puerta, en proporción; siguen al ir haciéndolas y al acabar uno se abre otro', () => {
  const puerta = id => ({ b: 1, l: 2, e: 3 })[id[0]], orden = ['b1', 'b2', 'b3', 'l1', 'l2', 'e1'], hay = new Map([['b1', 300], ['b2', 300], ['b3', 200], ['l1', 50], ['l2', 50], ['e1', 100]]);
  const cuenta = L => L.reduce((o, id) => (o[id] = (o[id] || 0) + 1, o), {}), x = turnos({ hay, cuantas: 80, orden, puerta });
  assert.deepEqual(cuenta(x.mazos), { b1: 32, b2: 32, l1: 8, e1: 8 }); assert.deepEqual([...x.abiertos], ['b1', 'b2', 'l1', 'e1']);
  const van = 37, hechas = new Map(Object.entries(cuenta(x.mazos.slice(0, van)))), quedan = new Map([...hay].map(([id, n]) => [id, n - (hechas.get(id) || 0)]));
  assert.deepEqual(cuenta([...x.mazos.slice(0, van), ...turnos({ hay: quedan, cuantas: 80 - van, orden, puerta, hechas }).mazos]), cuenta(x.mazos));
  assert.deepEqual([...turnos({ hay, cuantas: 8, orden, puerta, visto: new Map([['b3', .4], ['l2', .1]]) }).abiertos], ['b3', 'b1', 'l2', 'e1'], 'antes, los más empezados');
  const corto = cuenta(turnos({ hay: new Map([...hay, ['b1', 5]]), cuantas: 80, orden, puerta }).mazos); assert.equal(corto.b1, 5); assert.ok(corto.b3 > 0);
});
test('los mazos propios siguen todos a la vez, en proporción', () => {
  const L = turnos({ hay: new Map([['a', 300], ['b', 100]]), cuantas: 100, orden: ['a', 'b'], puerta: () => 0 }).mazos; assert.equal(L.filter(x => x === 'a').length, 75);
});
