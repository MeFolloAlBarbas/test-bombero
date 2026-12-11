// Batería de recuperación del profesor IA (sin modelo).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {trocearManual, construirIndiceTemario, empaquetarTemario, abrirPaqueteTemario} from '../profesor/temario.js';
import {evaluarRecuperacion, asociarTemas, consultaAlumno, consultaOraculo} from '../profesor/bateria.js';

const GAS = `=== Página 2 del PDF ===
1. GAS NATURAL
El gas natural está formado sobre todo por metano y es más ligero que el aire, así que en una fuga sube hacia el techo.
=== Página 3 del PDF ===
2. GLP
El propano y el butano son más pesados que el aire y se acumulan en sótanos, arquetas y zonas bajas.`;
const SVB = `=== Página 5 del PDF ===
1. COMPRESIONES TORÁCICAS
En la reanimación del adulto se dan treinta compresiones y dos ventilaciones, con una frecuencia de cien a ciento veinte por minuto.`;

function temario() {
  const fr = [...trocearManual(GAS).map(f => ({m: 0, ...f})), ...trocearManual(SVB).map(f => ({m: 1, ...f}))];
  return abrirPaqueteTemario(JSON.parse(JSON.stringify(empaquetarTemario({version: 't', manuales: ['Tema 21 - Gas', 'Tema 26 - SVB'], fragmentos: fr, indice: construirIndiceTemario(fr)}))));
}
const PREGUNTAS = [
  {id: 1, t: 'Gas', q: '¿Dónde se acumula el butano en una fuga?', o: ['En el techo.', 'En sótanos y zonas bajas.', 'Se dispersa igual.'], c: 1,
    que: 'El butano es un GLP.', porque: 'Es más pesado que el aire y se acumula en sótanos y arquetas.', ojo: '', rec: ''},
  {id: 2, t: 'Gas', q: '¿Qué componente predomina en el gas natural?', o: ['Metano.', 'Propano.', 'Butano.'], c: 0,
    que: 'Gas natural: metano.', porque: 'Formado sobre todo por metano, más ligero que el aire.', ojo: '', rec: ''},
  {id: 3, t: 'SVB', q: '¿Cuál es la relación compresiones-ventilaciones en el adulto?', o: ['15:2', '30:2', '5:1'], c: 1,
    que: 'Reanimación del adulto.', porque: 'Treinta compresiones y dos ventilaciones.', ojo: '', rec: 'Frecuencia de cien a ciento veinte.'},
];

test('la consulta del alumno solo lleva enunciado y opciones (nada de la solución ni la explicación)', () => {
  const q = consultaAlumno(PREGUNTAS[0]);
  assert.match(q, /butano/);
  assert.match(q, /sótanos y zonas bajas/);
  assert.doesNotMatch(q, /GLP|arquetas|pesado/);
  assert.match(consultaOraculo(PREGUNTAS[0]), /arquetas/);
});

test('asocia cada tema del banco con su manual', () => {
  const mapa = asociarTemas(PREGUNTAS, temario());
  assert.deepEqual(mapa.get('Gas'), [0]);
  assert.deepEqual(mapa.get('SVB'), [1]);
});

test('mide manual y página, por tema y en total', () => {
  const r = evaluarRecuperacion(PREGUNTAS, temario(), {k: 3});
  assert.equal(r.global.n, 3);
  assert.equal(r.global.manual1, 1);
  assert.equal(r.global.paginaK, 1);
  assert.deepEqual(r.temas.map(t => t.tema).sort(), ['Gas', 'SVB']);
  assert.deepEqual(r.fallos, []);
});

test('si la página no aparece, cuenta como fallo y el tema sube en la lista de trabajo', () => {
  const t = temario();
  const mala = {...PREGUNTAS[2], id: 9, t: 'SVB', q: 'Pregunta sin palabras del manual', o: ['uno', 'dos', 'tres']};
  const r = evaluarRecuperacion([...PREGUNTAS, mala], t, {k: 3});
  assert.deepEqual(r.fallos.map(f => f.id), [9]);
  assert.equal(r.temas[0].tema, 'SVB');
  assert.ok(r.temas[0].pagina1 < 1);
});

test('el resultado publicado solo lleva cifras, nombres de tema e ids', () => {
  const j = JSON.parse(readFileSync(new URL('../profesor/bateria-recuperacion.json', import.meta.url), 'utf8'));
  assert.equal(j.tipo, 'bateria-recuperacion');
  assert.ok(j.global.n > 1000);
  for (const c of ['manual1', 'manualK', 'pagina1', 'paginaK']) assert.ok(j.global[c] >= 0 && j.global[c] <= 1, c);
  assert.ok(j.fallos.every(Number.isInteger));
  const claves = new Set(j.temas.flatMap(Object.keys));
  assert.deepEqual([...claves].sort(), ['manual1', 'manualK', 'manuales', 'n', 'pagina1', 'paginaK', 'tema']);
});

test('línea base sin modelo: elige la opción que mejor se encuentra en el temario', async () => {
  const {respuestaLineaBase, evaluarLineaBase} = await import('../profesor/bateria.js');
  const t = temario();
  assert.equal(respuestaLineaBase(PREGUNTAS[0], t), 1, 'sótanos y zonas bajas');
  assert.ok([0, 1, 2].includes(respuestaLineaBase(PREGUNTAS[2], t)));
  const r = evaluarLineaBase([...PREGUNTAS, {id: 5, t: 'Gas', q: 'x', o: ['a', 'b'], c: 0}], t);
  assert.equal(r.n, 3, 'solo preguntas de 3 opciones con solución');
  assert.ok(r.aciertos >= 1 && r.precision <= 1);
});
