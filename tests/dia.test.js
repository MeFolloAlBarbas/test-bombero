import test from 'node:test';
import assert from 'node:assert/strict';
import '../dia.js';

const D = globalThis.Dia;
const q = { id: 7, c: 1 };
const byId = id => ({ 7: q, 8: { id: 8, c: 0 }, 9: { id: 9, c: 2 } })[id];

test('plan: 12 horas normales y la extra de las 20:00 si el día trae 13 ids', () => {
  assert.deepEqual(D.horas(new Array(12).fill(1)), D.HORAS);
  assert.deepEqual(D.horas(new Array(13).fill(1)).slice(-1), [D.HX]);
  assert.deepEqual(D.horas(undefined), D.HORAS);
  assert.equal(D.abre(D.HX), 20);
  assert.equal(D.abre(15), 15);
  assert.equal(D.etiquetaHora(D.HX), '20:00 · extra');
  assert.equal(D.etiquetaHora(9), '9:00');
  const ids = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 99];
  assert.equal(D.idDeHora(ids, 9), 10);
  assert.equal(D.idDeHora(ids, 20), 21);
  assert.equal(D.idDeHora(ids, D.HX), 99);
  assert.equal(D.idDeHora(undefined, 9), undefined);
});

test('resultado de una hora: acierto, fallo, en blanco, escudo y sin responder', () => {
  const casos = [
    [{ id: 7, a: 1 }, { clase: 'ok', puntos: 1, etiqueta: '+1', escudo: false, tu: 1 }],
    [{ id: 7, a: 2 }, { clase: 'ko', puntos: -0.33, etiqueta: '−0,33', escudo: false, tu: 2 }],
    [{ id: 7, a: null }, { clase: 'bl', puntos: 0, etiqueta: 'En blanco', escudo: false, tu: null }],
    [{ id: 7, a: null, wa: 2, esc: 1 }, { clase: 'bl', puntos: 0, etiqueta: 'Escudo', escudo: true, tu: 2 }],
    [undefined, { clase: 'no', puntos: 0, etiqueta: 'Sin responder', escudo: false, tu: undefined }],
  ];
  for (const [e, esperado] of casos) {
    const r = D.resultado(e, q);
    for (const k of Object.keys(esperado)) assert.equal(r[k], esperado[k], `${JSON.stringify(e)} → ${k}`);
  }
  // Una entrada cuya pregunta ya no existe no puntúa
  assert.equal(D.resultado({ id: 1234, a: 0 }, undefined).clase, 'no');
  // Sin opción guardada (undefined) cuenta como en blanco, nunca como fallo
  assert.equal(D.puntos(undefined, q), 0);
});

test('código del ranking por respuesta', () => {
  assert.equal(D.codigo({ id: 7, a: 1 }, q), 'o');
  assert.equal(D.codigo({ id: 7, a: 0 }, q), 'x0');
  assert.equal(D.codigo({ id: 7, a: null }, q), 'b');
  assert.equal(D.codigo({ id: 7, a: null, wa: 0 }, q), 'b');
});

test('resultado de un día: clases, netas, aciertos, hecho y perfecto', () => {
  const ids = [7, 8, 9, 7, 8, 9, 7, 8, 9, 7, 8, 9];
  const ent = { 9: { id: 7, a: 1 }, 10: { id: 8, a: 2 }, 11: { id: 9, a: null }, 12: { id: 7, a: null, wa: 0 } };
  const clases = D.clasesDia(ent, ids, byId);
  assert.deepEqual(clases.slice(0, 5), ['ok', 'ko', 'bl', 'bl', 'no']);
  assert.equal(clases.length, 12);
  assert.equal(Math.round(D.netasDia(ent, byId) * 100) / 100, 0.67);
  assert.equal(D.aciertosDia(ent, byId), 1);
  assert.equal(D.diaHecho(ent, ids), false);
  assert.equal(D.diaHecho(ent, undefined), false);
  const todo = {}; D.HORAS.forEach((h, i) => { todo[h] = { id: ids[i], a: byId(ids[i]).c }; });
  assert.equal(D.diaHecho(todo, ids), true);
  assert.equal(D.diaPerfecto(todo, ids, byId), true);
  assert.equal(D.diasPerfectos({ a: todo, b: ent, c: todo }, byId), 2);
  assert.equal(D.diasPerfectos({ a: todo, b: { ...todo, 9: { id: 999, a: 1 } } }, byId), null, 'sin la solución de una, no se sabe');
  assert.equal(D.diasPerfectos({ a: todo, b: { ...todo, 9: { id: 999, a: 1 }, 10: { id: 8, a: 2 } } }, byId), 1, 'con un fallo ya no lo es');
  todo[15] = { id: ids[6], a: null };
  assert.equal(D.diaPerfecto(todo, ids, byId), false);
});

test('racha: salta domingos y días sin plan, y hoy sin acabar no la rompe', () => {
  // 2026-12-10 es jueves; el 6 es domingo
  const hechos = new Set(['2026-12-10', '2026-12-09', '2026-12-08', '2026-12-07', '2026-12-05', '2026-12-04']);
  const sinPlan = new Set(['2026-12-08']);
  const cuenta = k => !sinPlan.has(k) && k >= '2026-11-20';
  const hecho = k => hechos.has(k);
  // 10, 9, (8 sin plan), 7, (6 domingo), 5, 4 → 5; el 3 no está hecho
  assert.equal(D.racha('2026-12-10', { cuenta, hecho }), 5);
  // Hoy aún sin hacer: cuenta lo anterior
  assert.equal(D.racha('2026-12-11', { cuenta, hecho }), 5);
  // Un día con plan sin hacer la corta
  hechos.delete('2026-12-07');
  assert.equal(D.racha('2026-12-10', { cuenta, hecho }), 2);
  assert.equal(D.racha('2026-12-10', { cuenta: () => true, hecho: () => false }), 0);
});

test('responder una hora: la entrada que se guarda, con escudo y sin segunda respuesta', () => {
  const r = (daily, x) => Dia.responder(daily, '2026-12-18', 10, { id: 'q1', correcta: 2, ahora: 5, ...x });
  assert.deepEqual(r({}, { opcion: 2 }), { id: 'q1', a: 2, t: 5 });
  assert.deepEqual(r({}, { opcion: null }), { id: 'q1', a: null, t: 5 }, 'en blanco');
  assert.deepEqual(r({}, { opcion: 1, escudo: true }), { id: 'q1', a: null, t: 5, wa: 1, esc: 1 }, 'el escudo salva el fallo');
  assert.deepEqual(r({}, { opcion: 2, escudo: true }), { id: 'q1', a: 2, t: 5, esc: 1 }, 'con escudo y acierto, cuenta el acierto');
  assert.deepEqual(r({}, { opcion: 0, sab: 'Ana' }), { id: 'q1', a: 0, t: 5, sab: 'Ana' });
  assert.equal(r({ '2026-12-18': { 10: { id: 'q1', a: 1 } } }, { opcion: 2 }), null, 'ya respondida (aquí o en otro dispositivo)');
  assert.equal(Dia.resultado(r({}, { opcion: 1, escudo: true }), { c: 2 }).clase, 'bl');
});

test('respondida sin la solución en el dispositivo: ni acierto ni fallo (22/12: salía todo en rojo)', () => {
  const q = { id: 7 }, e = { id: 7, a: 1 };
  assert.deepEqual([D.resultado(e, q).clase, D.resultado(e, q).puntos, D.resultado(e, q).etiqueta], ['pe', 0, 'Respondida']);
  assert.equal(D.netasDia({ 9: e }, () => q), 0);
  assert.equal(D.resultado({ id: 7, a: null }, q).clase, 'bl');
  assert.equal(D.resultado(e, { id: 7, c: 1 }).clase, 'ok');
});

test('víspera y día del Open: se descansa como en domingo, solo desde el primer Open', () => {
  assert.deepEqual(['2026-12-25', '2027-01-28', '2027-01-29', '2027-01-30', '2027-02-19', '2027-02-26', '2027-04-23'].map(Dia.vispera), [false, false, true, false, false, true, true]);
  assert.deepEqual(['2027-01-28', '2027-01-29', '2027-01-30', '2027-01-31', '2027-02-01', '2026-12-26'].map(Dia.descanso), [false, true, true, true, false, false]);
});
