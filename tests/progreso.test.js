import test from 'node:test';
import assert from 'node:assert/strict';
import '../progreso.js';

const { fusionar, ESPERA_NUBE } = globalThis.Progreso;

test('no pierde nada: horas, días, fallos y estadísticas de los dos lados', () => {
  const L = { stats: { 1: { ok: 2, ko: 0 }, 2: { ok: 0, ko: 1 } }, fallos: [2, 5], daily: { '2026-12-10': { 9: { id: 1, a: 0 } } } };
  const R = { stats: { 1: { ok: 1, ko: 3 }, 3: { ok: 1, ko: 0 } }, fallos: [5, 7], daily: { '2026-12-10': { 10: { id: 4, a: 1 } }, '2026-12-09': { 9: { id: 3, a: null } } } };
  const F = fusionar(L, R);
  assert.deepEqual(F.stats, { 1: { ok: 2, ko: 3 }, 2: { ok: 0, ko: 1 }, 3: { ok: 1, ko: 0 } });
  assert.deepEqual(new Set(F.fallos), new Set([2, 5, 7]));
  assert.deepEqual(Object.keys(F.daily['2026-12-10']).sort(), ['10', '9']);
  assert.ok(F.daily['2026-12-09'][9]);
});

test('si una hora está en los dos lados, gana la de este dispositivo', () => {
  const F = fusionar({ daily: { d: { 9: { id: 1, a: 2 } } } }, { daily: { d: { 9: { id: 1, a: 0 } } } });
  assert.equal(F.daily.d[9].a, 2);
});

test('si una hora se respondió en dos dispositivos, gana la primera respuesta (12/12, caso del escudo)', () => {
  const escudo = { id: 1, a: null, wa: 0, esc: 1, t: 1000 }, segunda = { id: 1, a: 1, t: 5000 };
  assert.deepEqual(fusionar({ daily: { d: { 18: segunda } } }, { daily: { d: { 18: escudo } } }).daily.d[18], escudo);
  assert.deepEqual(fusionar({ daily: { d: { 18: escudo } } }, { daily: { d: { 18: segunda } } }).daily.d[18], escudo);
  // Una respuesta sin hora es de antes del cambio: es la más antigua.
  const vieja = { id: 1, a: 0 };
  assert.deepEqual(fusionar({ daily: { d: { 18: segunda } } }, { daily: { d: { 18: vieja } } }).daily.d[18], vieja);
});

test('no modifica lo que recibe', () => {
  const L = { stats: { 1: { ok: 0, ko: 0 } }, daily: { d: {} }, guard: {} };
  const R = { stats: { 1: { ok: 5, ko: 5 } }, daily: { d: { 9: { id: 1, a: 1 } } }, guard: { 3: 100 } };
  const copia = JSON.stringify([L, R]);
  fusionar(L, R);
  assert.equal(JSON.stringify([L, R]), copia);
});

test('primer día: el más antiguo', () => {
  assert.equal(fusionar({ start: '2026-11-25' }, { start: '2026-11-20' }).start, '2026-11-20');
  assert.equal(fusionar({ start: '2026-11-20' }, { start: '2026-11-25' }).start, '2026-11-20');
  assert.equal(fusionar({}, { start: '2026-11-25' }).start, '2026-11-25');
});

test('guardadas: gana la marca más reciente, también si es «quitada» (negativa)', () => {
  const F = fusionar({ guard: { 1: 100, 2: -300 } }, { guard: { 1: -200, 2: 250, 3: 50 } });
  assert.deepEqual(F.guard, { 1: -200, 2: -300, 3: 50 });
});

test('desempates: gana el terminado; si ninguno, el que empezó antes', () => {
  const F = fusionar(
    { des: { a: { ini: 5 }, b: { ini: 1, fin: 1 }, c: { ini: 3 } } },
    { des: { a: { ini: 9, fin: 1 }, b: { ini: 0 }, c: { ini: 2 }, d: { ini: 7 } } });
  assert.deepEqual(F.des, { a: { ini: 9, fin: 1 }, b: { ini: 0 }, c: { ini: 2 }, d: { ini: 7 } });
});

test('tirada, gastos y tachones: unión con prioridad local', () => {
  const F = fusionar({ tir: { x: 1 }, gasto: { e: 1 }, tach: { t: 1 } }, { tir: { x: 2, y: 3 }, gasto: { f: 1 }, tach: {} });
  assert.deepEqual(F.tir, { x: 1, y: 3 });
  assert.deepEqual(F.gasto, { e: 1, f: 1 });
  assert.deepEqual(F.tach, { t: 1 });
});

test('resúmenes semanales vistos: la unión de los dos dispositivos', () => {
  assert.deepEqual(fusionar({ rs: { '2026-11-30': 1 } }, { rs: { '2026-12-07': 1 } }).rs, { '2026-11-30': 1, '2026-12-07': 1 });
});

test('aguanta lados vacíos y la espera de la nube es de 2 minutos', () => {
  const F = fusionar(undefined, undefined);
  assert.deepEqual(F.fallos, []);
  assert.deepEqual(F.daily, {});
  assert.equal(ESPERA_NUBE, 120000);
});

test('Fallos que vuelven: a los 3 días, a los 10 y fuera; un fallo empieza de nuevo',()=>{
  const {vence,repasada,aprendida,fusionar}=globalThis.Progreso,D=864e5,f=100*D;
  assert.ok(vence(undefined,f)>f+2*D&&vence(undefined,f)<=f+3*D);
  const uno=repasada(undefined,f,true,f+3*D);assert.ok(vence(uno,f)>f+12*D&&vence(uno,f)<=f+13*D);
  const dos=repasada(uno,f,true,f+13*D);assert.ok(aprendida(dos,f));assert.equal(vence(dos,f),Infinity);
  assert.deepEqual(repasada(uno,f,false,f+13*D),{n:0,t:f+13*D});
  assert.ok(!aprendida(dos,f+20*D),'fallada otra vez después: vuelve a Fallos');
  assert.deepEqual(fusionar({rep:{1:uno}},{rep:{1:dos,2:uno}}).rep,{1:dos,2:uno});
  assert.deepEqual(fusionar({rep:{1:dos}},{rep:{1:uno}}).rep,{1:dos});assert.deepEqual(fusionar({},{}).rep,{});
});

test('mensajes leídos: por persona, hasta el más reciente visto en cualquier dispositivo',()=>{
  assert.deepEqual(fusionar({msj:{a:5,b:1}},{msj:{a:3,b:4,c:2}}).msj,{a:5,b:4,c:2});assert.deepEqual(fusionar({},{msj:{a:1}}).msj,{a:1});assert.ok(!('msj' in fusionar({},{})));
});
