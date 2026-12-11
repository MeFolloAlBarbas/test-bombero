// Corpus público del profesor IA: documentos, índice guardado y recuperación.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {documentosPublicos, construirIndice, abrirCorpus, buscarSinPregunta} from '../profesor/corpus.js';

const leer = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const datos = {preguntas: leer('preguntas.json'), glosario: leer('glosario.json'), laboratorio: leer('laboratorio.json')};
const docs = documentosPublicos(datos);
const ix = construirIndice(docs);

test('un documento por pregunta, término y entrada del laboratorio, con ids únicos y sin HTML', () => {
  const lab = Object.values(datos.laboratorio).reduce((s, l) => s + l.length, 0);
  assert.equal(docs.length, datos.preguntas.length + datos.glosario.length + lab);
  assert.equal(new Set(docs.map(d => d.id)).size, docs.length);
  assert.ok(docs.every(d => !/<[a-z]/i.test(d.titulo + d.texto)));
});

test('recupera lo esperado en consultas típicas', () => {
  const casos = [
    ['inviolabilidad del domicilio', d => d.id === 'g:Inviolabilidad del domicilio' || d.id === 'p:1'],
    ['rango de inflamabilidad', d => d.id === 'g:Rango de inflamabilidad'],
    ['diferencia entre peligro y amenaza', d => d.meta.tipo === 'par' || /Amenaza|Peligro/.test(d.id)],
    ['absorbedor de energía anticaídas', d => d.meta.tipo === 'norma' || /Absorbedor/.test(d.id)],
  ];
  for (const [q, ok] of casos) assert.ok(ix.buscar(q, {k: 3}).some(ok), q);
});

test('cada pregunta se encuentra a sí misma por su enunciado (sanidad del índice)', () => {
  const muestra = datos.preguntas.filter((_, i) => i % 25 === 0);
  const aciertos = muestra.filter(p => ix.buscar(p.q, {k: 3}).some(d => d.id === `p:${p.id}`)).length;
  assert.ok(aciertos / muestra.length > 0.9, `${aciertos}/${muestra.length}`);
});

test('buscarSinPregunta nunca devuelve la pregunta en curso', () => {
  const p = datos.preguntas[0];
  const r = buscarSinPregunta(ix, p.q, p.id, {k: 20});
  assert.ok(r.length > 0);
  assert.ok(r.every(d => d.id !== `p:${p.id}`));
});

test('el índice guardado se abre y casi todos sus documentos siguen en las fuentes', () => {
  const c = abrirCorpus(leer('profesor/corpus-publico.json'));
  assert.match(c.version, /^[0-9a-f]{16}$/);
  const actuales = new Set(docs.map(d => d.id));
  const guardados = c.indice.docs.map(d => d.id);
  const siguen = guardados.filter(id => actuales.has(id)).length;
  assert.ok(siguen / guardados.length > 0.95, `${siguen}/${guardados.length}`);
  assert.ok(c.indice.buscar('gas natural', {k: 1}).length === 1);
});

test('el índice guardado no lleva el texto ni la letra correcta de las preguntas', () => {
  const raw = readFileSync(new URL('../profesor/corpus-publico.json', import.meta.url), 'utf8');
  const j = JSON.parse(raw);
  const claves = new Set(j.indice.docs.flatMap(d => [...Object.keys(d), ...Object.keys(d.meta)]));
  assert.deepEqual([...claves].sort(), ['id', 'meta', 'ref', 'tema', 'tipo']);
  assert.ok(raw.length < 3 * 1024 * 1024);
});
