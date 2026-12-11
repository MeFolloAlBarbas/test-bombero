// Corpus del profesor IA: documentos, índice construido en el navegador y búsqueda sin chivatazo.
// Datos de prueba propios: el banco real es privado y no se publica (ni su índice).
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {documentosPublicos, construirIndice, empaquetar, abrirCorpus, buscarSinPregunta, huella} from '../profesor/corpus.js';

const datos = {
  preguntas: [
    {id: 1, t: 'Constitución', q: 'Según el art. 18.2 CE, ninguna entrada en un domicilio podrá hacerse sin consentimiento, salvo:', o: ['Flagrante delito.', 'Estado de alarma.', 'Orden gubernativa.'], c: 0,
      que: 'La <mark>inviolabilidad del domicilio</mark> es un derecho fundamental.', porque: 'Consentimiento, resolución judicial o flagrante delito.', ojo: '', rec: ''},
    {id: 2, t: 'Gas y GLP', q: '¿Hacia dónde tiende el butano en una fuga?', o: ['Arriba.', 'Abajo.', 'Igual.'], c: 1,
      que: 'El butano es un GLP.', porque: 'Pesa más que el aire: se acumula en sótanos.', ojo: '', rec: ''},
  ],
  glosario: [{t: 'Rango de inflamabilidad', a: ['rango inflamable'], d: 'Concentraciones entre el LII y el LSI en las que la mezcla puede arder.', tema: 'NRBQ'}],
  laboratorio: {par: [{tema: 'Protección civil', a: 'Peligro', ad: 'Potencial de ocasionar daño.', b: 'Amenaza', bd: 'Exposición a un peligro.', clave: 'Puede dañar frente a estar expuesto.'}], err: [], nor: [{k: '355', d: 'Absorbedores de energía (anticaídas)'}]},
};
const docs = documentosPublicos(datos);
const ix = construirIndice(docs);

test('un documento por pregunta, término y entrada del laboratorio, con ids únicos y sin HTML', () => {
  assert.equal(docs.length, 2 + 1 + 2);
  assert.equal(new Set(docs.map(d => d.id)).size, docs.length);
  assert.ok(docs.every(d => !/<[a-z]/i.test(d.titulo + d.texto)));
});

test('recupera lo esperado', () => {
  assert.equal(ix.buscar('inviolabilidad del domicilio', {k: 1})[0].id, 'p:1');
  assert.equal(ix.buscar('rango de inflamabilidad', {k: 1})[0].id, 'g:Rango de inflamabilidad');
  assert.equal(ix.buscar('peligro y amenaza', {k: 1})[0].meta.tipo, 'par');
  assert.equal(ix.buscar('absorbedor de energía', {k: 1})[0].meta.tipo, 'norma');
});

test('buscarSinPregunta nunca devuelve la pregunta en curso', () => {
  const r = buscarSinPregunta(ix, datos.preguntas[1].q, 2, {k: 10});
  assert.ok(r.every(d => d.id !== 'p:2'));
});

test('empaquetar y abrir conserva la búsqueda; la huella cambia con las fuentes', async () => {
  const c = abrirCorpus(JSON.parse(JSON.stringify(empaquetar(ix, {version: 'v', fuentes: {}}))));
  assert.deepEqual(c.indice.buscar('butano'), ix.buscar('butano'));
  assert.notEqual(await huella(['a']), await huella(['b']));
});

test('el índice de preguntas ya no se publica (el banco es privado)', () => {
  assert.equal(existsSync(new URL('../profesor/corpus-publico.json', import.meta.url)), false);
  assert.equal(existsSync(new URL('../scripts/profesor-corpus.mjs', import.meta.url)), false);
});
