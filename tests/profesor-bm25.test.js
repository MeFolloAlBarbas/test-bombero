// Buscador BM25 del profesor IA: normalización en español, campos y serialización.
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizar, tokenizar, raiz, IndiceBM25} from '../profesor/bm25.js';

test('normaliza tildes y mayúsculas, conserva la ñ y arregla ligaduras', () => {
  assert.equal(normalizar('Presión ÁCIDA'), 'presion acida');
  assert.equal(normalizar('Señalización'), 'señalizacion');
  assert.equal(normalizar('ﬁltro'), 'filtro');
});

test('plurales: misma raíz en singular y plural', () => {
  for (const [a, b] of [['presión', 'presiones'], ['red', 'redes'], ['luz', 'luces'], ['tubería', 'tuberías'], ['ley', 'leyes'], ['mujer', 'mujeres'], ['padre', 'padres'], ['llave', 'llaves']]) {
    assert.deepEqual(tokenizar(a), tokenizar(b), `${a} / ${b}`);
  }
  assert.equal(raiz('epi'), 'epi');
  assert.equal(raiz('1995'), '1995');
});

test('siglas: con puntos y con plural', () => {
  assert.deepEqual(tokenizar('N.R.B.Q.'), ['nrbq']);
  assert.deepEqual(tokenizar('los EPIs'), ['epi']);
  assert.deepEqual(tokenizar('EPI'), ['epi']);
});

test('quita palabras vacías y HTML, conserva números de leyes', () => {
  assert.deepEqual(tokenizar('La <mark>Ley 31/1995</mark> de prevención'), ['ley', '31/1995', 'prevencion']);
  assert.deepEqual(tokenizar('el de la que'), []);
});

function indice() {
  const ix = new IndiceBM25({campos: {titulo: 3, texto: 1}});
  ix.añadir('lii', {titulo: 'Límite inferior de inflamabilidad', texto: 'Concentración mínima de gas en aire para que la mezcla arda.'}, {tema: 'NRBQ'});
  ix.añadir('gn', {titulo: 'Gas natural', texto: 'Formado sobre todo por metano, más ligero que el aire.'}, {tema: 'Gas'});
  ix.añadir('glp', {titulo: 'GLP', texto: 'Propano y butano, más pesados que el aire: se acumulan en sótanos.'}, {tema: 'Gas'});
  ix.añadir('epi', {titulo: 'Equipos de protección individual', texto: 'Los EPIs protegen al trabajador frente a riesgos.'}, {tema: 'EPI'});
  return ix;
}

test('encuentra el documento correcto y el título pesa más', () => {
  const ix = indice();
  assert.equal(ix.buscar('límites de inflamabilidad')[0].id, 'lii');
  assert.equal(ix.buscar('¿qué gas se acumula en los sótanos?')[0].id, 'glp');
  assert.equal(ix.buscar('metano')[0].id, 'gn');
  assert.equal(ix.buscar('EPI')[0].id, 'epi');
  assert.equal(ix.buscar('gas natural')[0].id, 'gn');
  assert.deepEqual(ix.buscar('ornitorrinco'), []);
});

test('filtro y k', () => {
  const ix = indice();
  const r = ix.buscar('gas aire', {k: 2, filtro: d => d.id !== 'gn'});
  assert.equal(r.length, 2);
  assert.ok(r.every(d => d.id !== 'gn'));
  assert.equal(r[0].meta !== undefined, true);
});

test('serializa y carga sin cambiar los resultados', () => {
  const ix = indice();
  const json = JSON.parse(JSON.stringify(ix.serializar()));
  const ix2 = IndiceBM25.cargar(json);
  for (const q of ['gas', 'inflamabilidad', 'protección trabajador', 'sótanos propano']) {
    assert.deepEqual(ix2.buscar(q), ix.buscar(q), q);
  }
  assert.throws(() => IndiceBM25.cargar({formato: 'otro'}));
});
