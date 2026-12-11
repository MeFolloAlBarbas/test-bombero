// Estrategia de examen tipo test del profesor IA.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REGLAS, esperanza, consejo, planTiempo, detectarTrampas, FICHA_EXAMEN, respuestaExamen} from '../profesor/examen.js';
import {validarFicha} from '../profesor/libro.js';
import {leerBanco} from '../scripts/banco.mjs';

// El banco es privado: las pruebas con preguntas reales usan una copia local (PREGUNTAS) y se saltan sin ella.
const banco = leerBanco();
const porId = new Map((banco || []).map(p => [p.id, p]));
const conBanco = {skip: !banco && 'sin copia local del banco (es privado)'};
const cerca = (a, b) => Math.abs(a - b) < 1e-12;

test('reglas del examen: 90 + 5 de reserva, 3 opciones, 95 minutos, error = −1/3', () => {
  assert.deepEqual(REGLAS, {preguntas: 90, reserva: 5, opciones: 3, minutos: 95, penalizacion: 1 / 3});
});

test('valor medio: al azar entre 3 es +1/9; descartando una, +1/3; sabiéndola, +1', () => {
  assert.ok(cerca(esperanza(3), 1 / 9));
  assert.ok(cerca(esperanza(2), 1 / 3));
  assert.ok(cerca(esperanza(1), 1));
  assert.throws(() => esperanza(0));
});

test('consejo: contestar si se descarta alguna; sin descartes, dejarla para la segunda vuelta', () => {
  assert.equal(consejo(1).accion, 'contestar');
  assert.match(consejo(1).texto, /\+1\/3/);
  assert.equal(consejo(2).accion, 'contestar');
  assert.equal(consejo(0).accion, 'decidir');
  assert.match(consejo(0).texto, /\+1\/9/);
  assert.match(consejo(0).texto, /tres fallos borran un acierto/);
});

test('plan de tiempo: un minuto escaso por pregunta y 10 minutos de revisión', () => {
  const p = planTiempo();
  assert.equal(p.segundosPorPregunta, 53);
  assert.equal(p.revision, 10);
  assert.deepEqual(p.controles.at(-1), {minuto: 85, pregunta: 95});
  assert.equal(p.vueltas.length, 3);
});

test('detecta preguntas en negativo, absolutos, cifras y opciones casi iguales (con preguntas del banco)', conBanco, () => {
  const tipos = id => detectarTrampas(porId.get(id)).map(a => a.tipo);
  assert.ok(tipos(919).includes('negativa'));
  assert.ok(tipos(932).includes('negativa'));
  assert.ok(tipos(920).includes('absolutos'));
  assert.ok(tipos(2378).includes('cifras'));
  assert.ok(detectarTrampas({q: '¿Qué se hace?', o: ['Cortar el cable rojo y el negro.', 'Cortar el cable rojo o el negro.', 'Nada.']}).some(a => a.tipo === 'casi-iguales'));
  assert.deepEqual(detectarTrampas({q: '¿Qué color tiene?', o: ['Rojo.', 'Verde.', 'Azul.']}), []);
});

test('los avisos son genéricos: no dicen qué opción es la correcta', conBanco, () => {
  for (const id of [919, 920, 2378, 18]) {
    const txt = respuestaExamen(porId.get(id), {descartadas: 1});
    assert.doesNotMatch(txt, /\b(?:la\s+)?correcta\s+es\b|\b[ABC]\)/i, String(id));
    for (const o of porId.get(id).o) assert.ok(!txt.includes(o), 'no repite opciones');
  }
});

test('la ficha especial de examen cumple el formato del libro y cita preguntas que existen', conBanco, () => {
  const err = validarFicha(FICHA_EXAMEN, {preguntas: new Set(porId.keys())});
  assert.deepEqual(err, []);
});
