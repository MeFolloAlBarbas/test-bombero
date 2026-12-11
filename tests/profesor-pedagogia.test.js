// Pedagogía del profesor IA: modos, cambio de estrategia, abstención y antichivatazo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {MODOS, ESTRATEGIAS, siguienteEstrategia, contextoPregunta, evidenciaSuficiente, NO_LO_SE, esquemaTexto,
  respuestaLibro, construirMensajes, filtrarChivatazo, materialTexto} from '../profesor/pedagogia.js';

const FICHA = {
  id: 'gas-densidad', tema: 'Gas y GLP', concepto: 'Densidad del gas natural frente al GLP', nivel: 'basico',
  porque: 'El metano pesa menos que el aire y sube; el propano y el butano pesan más y bajan.',
  sencillo: 'Gas natural: mira arriba. Butano o propano: mira abajo.',
  analogia: {texto: 'Como un globo de helio frente a uno lleno de agua.', limite: 'El gas se mezcla con el aire poco a poco.'},
  esquema: {tipo: 'pasos', titulo: 'Fuga', pasos: ['Identifica el gas', 'Ventila arriba o abajo']},
  mnemotecnia: {regla: 'Natural, al cielo; GLP, al suelo.', explica: 'Rima para recordar hacia dónde va cada gas.'},
  trampas: ['Confundir el butano con el gas natural.'], preguntas: [1], citas: [{manual: 'Tema 21', pagina: 3}],
};
const Q = {id: 7, t: 'Gas y GLP', q: '¿Hacia dónde tiende el <mark>butano</mark> en una fuga?', o: ['Hacia arriba.', 'Hacia abajo.', 'Igual en todo el local.'], c: 1,
  que: 'El butano es un GLP.', porque: 'Pesa más que el aire.', ojo: '', rec: ''};

test('hay modos para explicar fácil, no lo entiendo, porqué, esquema, mnemotecnia, prueba y examen', () => {
  for (const m of ['facil', 'noEntiendo', 'porque', 'esquema', 'mnemotecnia', 'prueba', 'examen']) assert.ok(MODOS[m], m);
});

test('«no lo entiendo» cambia de estrategia: analogía → esquema → ejemplo → pregunta guiada', () => {
  assert.deepEqual(ESTRATEGIAS, ['analogia', 'esquema', 'ejemplo', 'guiada']);
  const usadas = [];
  for (const e of ESTRATEGIAS) { assert.equal(siguienteEstrategia(usadas), e); usadas.push(e); }
  assert.ok(ESTRATEGIAS.includes(siguienteEstrategia(usadas)), 'tras agotarlas vuelve a empezar');
  const r1 = respuestaLibro({modo: 'noEntiendo', ficha: FICHA});
  const r2 = respuestaLibro({modo: 'noEntiendo', ficha: FICHA, usadas: ['analogia']});
  assert.equal(r1.estrategia, 'analogia');
  assert.match(r1.texto, /globo de helio/);
  assert.match(r1.texto, /límite/);
  assert.equal(r2.estrategia, 'esquema');
  assert.match(r2.texto, /1\. Identifica el gas/);
});

test('antes de responder, el contexto de la pregunta no lleva solución ni explicación', () => {
  const c = contextoPregunta(Q);
  assert.deepEqual(Object.keys(c).sort(), ['enunciado', 'id', 'opciones', 'respondida', 'tema']);
  assert.equal(c.enunciado, '¿Hacia dónde tiende el butano en una fuga?');
  const d = contextoPregunta(Q, {respondida: true, elegida: 0});
  assert.equal(d.correcta, 1);
  assert.match(d.explicacion, /Pesa más/);
});

test('los mensajes para el modelo no llevan la solución si la pregunta no se ha respondido', () => {
  const {mensajes} = construirMensajes({modo: 'facil', consulta: '¿cuál es?', material: {fichas: [FICHA]}, pregunta: contextoPregunta(Q)});
  const todo = mensajes.map(m => m.content).join('\n');
  assert.match(todo, /AÚN NO ha respondido/);
  assert.doesNotMatch(todo, /Correcta:|Pesa más que el aire\.|Explicación del banco/);
  const tras = construirMensajes({modo: 'porque', material: {fichas: [FICHA]}, pregunta: contextoPregunta(Q, {respondida: true, elegida: 0})});
  const t2 = tras.mensajes[1].content;
  assert.match(t2, /Correcta: B\. El alumno marcó: A\./);
  assert.doesNotMatch(tras.mensajes[0].content, /AÚN NO/);
});

test('mensajes cortos: sistema breve y material recortado', () => {
  const largo = {cita: 'Tema 21, pág. 3', texto: 'x'.repeat(5000), puntos: 9};
  const {mensajes} = construirMensajes({modo: 'esquema', consulta: 'y'.repeat(2000), material: {fichas: [FICHA, FICHA, FICHA], fragmentos: [largo, largo, largo, largo]}});
  assert.equal(mensajes.length, 2);
  assert.ok(mensajes[0].content.length < 800);
  assert.ok(mensajes[1].content.length < 3400, String(mensajes[1].content.length));
  assert.ok(materialTexto({fragmentos: [largo]}).length <= 2400);
});

test('«no lo entiendo» con modelo indica la estrategia que toca', () => {
  const r = construirMensajes({modo: 'noEntiendo', material: {fichas: [FICHA]}, usadas: ['analogia', 'esquema']});
  assert.equal(r.estrategia, 'ejemplo');
  assert.match(r.mensajes[1].content, /ejemplo concreto/);
});

test('se abstiene si no hay evidencia o es débil', () => {
  assert.equal(evidenciaSuficiente({}), false);
  assert.equal(evidenciaSuficiente({fragmentos: [{puntos: 1.2}]}), false);
  assert.equal(evidenciaSuficiente({fragmentos: [{puntos: 8}]}), true);
  assert.equal(evidenciaSuficiente({fichas: [FICHA]}), true);
  assert.equal(respuestaLibro({modo: 'facil', ficha: null}).texto, NO_LO_SE);
});

test('modo libro: cada modo saca su parte de la ficha y cita la fuente', () => {
  assert.match(respuestaLibro({modo: 'facil', ficha: FICHA}).texto, /mira arriba[\s\S]*Fuente: Tema 21, pág\. 3/);
  assert.match(respuestaLibro({modo: 'porque', ficha: FICHA}).texto, /^Por qué: El metano/);
  assert.match(respuestaLibro({modo: 'mnemotecnia', ficha: FICHA}).texto, /al cielo/);
  assert.match(respuestaLibro({modo: 'esquema', ficha: FICHA}).texto, /2\. Ventila/);
});

test('«ponme a prueba» pregunta sin dar la solución', () => {
  const r = respuestaLibro({modo: 'prueba', ficha: FICHA, preguntaPrueba: contextoPregunta(Q)});
  assert.match(r.texto, /A\) Hacia arriba\./);
  assert.doesNotMatch(r.texto, /correcta|Pesa más/i);
  assert.match(respuestaLibro({modo: 'prueba', ficha: FICHA}).texto, /con tus palabras/);
});

test('esquemas en texto: pasos, tabla y árbol', () => {
  assert.equal(esquemaTexto({tipo: 'tabla', columnas: ['a', 'b'], filas: [['1', '2']]}), 'a | b\n1 | 2');
  assert.equal(esquemaTexto({tipo: 'arbol', raiz: {texto: 'R', hijos: [{texto: 'h', hijos: [{texto: 'n'}]}]}}), 'R\n  - h\n    - n');
});

test('filtro final: si el modelo chiva la opción antes de responder, se sustituye', () => {
  const pend = contextoPregunta(Q), resp = contextoPregunta(Q, {respondida: true});
  for (const t of ['La correcta es la B.', 'Respuesta correcta: B', 'la opción correcta es la b']) {
    assert.match(filtrarChivatazo(t, pend), /no darte la solución/, t);
  }
  assert.equal(filtrarChivatazo('Piensa en si el butano pesa más que el aire.', pend), 'Piensa en si el butano pesa más que el aire.');
  assert.equal(filtrarChivatazo('La correcta es la B.', resp), 'La correcta es la B.');
});

test('citas cortas y sin ambigüedad', async () => {
  const {citaCorta} = await import('../profesor/pedagogia.js');
  assert.equal(citaCorta({manual: 'Tema 23', pagina: 15}), 'Tema 23, pág. 15');
  assert.equal(citaCorta({manual: 'Bloque II - Temas 06 y 07 - Trabajos verticales (Manual ANETVA) - Cap. II', pagina: 38}), 'Trabajos verticales (ANETVA) cap. II, pág. 38');
  assert.equal(citaCorta({manual: 'Bloque II - Temas 06 y 07 - Trabajos verticales (Manual ANETVA) - Cap. III', pagina: 4}), 'Trabajos verticales (ANETVA) cap. III, pág. 4');
  assert.equal(citaCorta({manual: 'Bloque I - Tema 08', pagina: 9}), 'Tema 08 (Bloque I), pág. 9');
  assert.equal(citaCorta({manual: 'Bloque II - Tema 08', pagina: 16}), 'Tema 08 (Bloque II), pág. 16');
  assert.equal(citaCorta({manual: 'Bloque II - Tema 10 - Rescate apícola y de otras especies', pagina: 10}), 'Tema 10 (Rescate apícola y de otras especies), pág. 10');
  assert.equal(citaCorta({manual: 'Bloque II - Tema 21 - Instalaciones de la edificación. Gas natural', pagina: 3}), 'Tema 21, pág. 3');
});
