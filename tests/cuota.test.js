// Avisos de cuota (scripts/cuota.mjs): el día de Firebase empieza a medianoche de California y el aviso salta al 60 %.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inicioCalifornia, informe, LIMITES } from '../scripts/cuota.mjs';

test('el día de Firebase empieza a medianoche de California (9:00 de Madrid en invierno, también con horario de verano)', () => {
  assert.equal(new Date(inicioCalifornia(Date.UTC(2026, 11, 18, 11, 30, 5, 250))).toISOString(), '2026-12-18T08:00:00.000Z');
  assert.equal(new Date(inicioCalifornia(Date.UTC(2026, 11, 18, 7, 59))).toISOString(), '2026-12-17T08:00:00.000Z', 'antes de las 9:00 de Madrid sigue siendo el día anterior');
  assert.equal(new Date(inicioCalifornia(Date.UTC(2026, 6, 1, 12))).toISOString(), '2026-07-01T07:00:00.000Z');
});

test('avisa al 60 % y cuando falta un dato', () => {
  const todo = Object.fromEntries(Object.keys(LIMITES).map(k => [k, 0]));
  assert.deepEqual(informe(todo).altos, []);
  assert.deepEqual(informe({ ...todo, 'Firestore lecturas': 30000 }).altos, ['Firestore lecturas']);
  assert.deepEqual(informe({ ...todo, 'Firestore lecturas': 29999 }).altos, []);
  const { sinDatos, texto } = informe({ ...todo, 'D1 filas escritas': undefined });
  assert.deepEqual(sinDatos, ['D1 filas escritas']); assert.match(texto, /D1 filas escritas\s+sin datos/);
});

test('lo que gasta cada persona: avisa si sube, no porque entre más gente', async () => {
  const { porPersona } = await import('../scripts/cuota.mjs'), T = { 'Firestore lecturas': 300 };
  assert.deepEqual(porPersona({ 'Firestore lecturas': 300000 }, 1000, T).altos, []); assert.deepEqual(porPersona({ 'Firestore lecturas': 15050 }, 50, T).altos, ['Firestore lecturas: 301 por persona']);
  for (const n of [19, undefined]) assert.deepEqual(porPersona({ 'Firestore lecturas': 1e6 }, n, T).altos, []);
});
