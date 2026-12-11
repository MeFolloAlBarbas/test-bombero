// Batería con el modelo: prompt sin solución, lectura de la respuesta, puntuación y muestra.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mensajesExamen, leerRespuesta, coincideCita, puntuar, resumen, muestra, materialPara} from '../profesor/bateria-modelo.js';
import {trocearManual, construirIndiceTemario, empaquetarTemario, abrirPaqueteTemario} from '../profesor/temario.js';
import {indexarFichas} from '../profesor/libro.js';

const Q = {id: 7, t: 'Gas y GLP', q: '¿Hacia dónde tiende el <mark>butano</mark> en una fuga?', o: ['Hacia arriba.', 'Hacia abajo.', 'Igual en todo el local.'], c: 1,
  que: 'SECRETO-QUE', porque: 'SECRETO-PORQUE', ojo: 'SECRETO-OJO', rec: 'SECRETO-REC'};

test('el prompt lleva enunciado y opciones, nunca la solución ni la explicación', () => {
  const m = mensajesExamen(Q, {fragmentos: [{cita: 'Tema 21 · Gas natural, pág. 3 del PDF', texto: 'El butano pesa más que el aire.'}]});
  const todo = m.map(x => x.content).join('\n');
  assert.match(todo, /butano en una fuga/);
  assert.match(todo, /B\) Hacia abajo\./);
  assert.match(todo, /UNA sola letra \(A, B, C\) o de la palabra BLANCO/);
  assert.doesNotMatch(todo, /SECRETO|Correcta/);
  const con4 = mensajesExamen({...Q, o4: 'Hacia el techo.'}).map(x => x.content).join('\n');
  assert.doesNotMatch(con4, /D\)|Hacia el techo/, 'la 4.ª opción (sabotaje) no entra en la batería');
});

test('lee la respuesta del modelo en varios formatos', () => {
  assert.deepEqual(leerRespuesta('RESPUESTA: B\nFUENTE: Tema 21, pág. 3'), {letra: 1, valida: true, cita: {tema: 21, pagina: 3}});
  assert.equal(leerRespuesta('Respuesta: en blanco').letra, null);
  assert.equal(leerRespuesta('Respuesta: en blanco').valida, true);
  assert.equal(leerRespuesta('RESPUESTA: BLANCO').letra, null);
  assert.equal(leerRespuesta('RESPUESTA: **C**').letra, 2);
  assert.equal(leerRespuesta('C) Igual en todo el local').letra, 2);
  assert.equal(leerRespuesta('B').letra, 1);
  assert.equal(leerRespuesta('RESPUESTA: D').valida, false, 'D no existe con 3 opciones');
  assert.equal(leerRespuesta('RESPUESTA: D', 4).letra, 3);
  assert.equal(leerRespuesta('No sé qué decir').valida, false);
  assert.deepEqual(leerRespuesta('RESPUESTA: A\nFUENTE: Temas 06 y 07, página 12').cita, {tema: 6, pagina: 12});
});

test('cita correcta: mismo número de tema y página ±1', () => {
  const m = 'Bloque II - Tema 21 - Instalaciones de la edificación. Gas natural';
  assert.equal(coincideCita({tema: 21, pagina: 4}, m, 3), true);
  assert.equal(coincideCita({tema: 21, pagina: 6}, m, 3), false);
  assert.equal(coincideCita({tema: 22, pagina: 3}, m, 3), false);
  assert.equal(coincideCita({tema: 7, pagina: 10}, 'Bloque II - Temas 06 y 07 - Trabajos verticales', 10), true);
  assert.equal(coincideCita(null, m, 3), false);
});

test('puntuación: +1 acierto, −1/3 fallo, 0 en blanco; resumen con nota sobre 10', () => {
  const d = [
    puntuar(Q, {letra: 1, valida: true, cita: {tema: 21, pagina: 3}}, {manual: 'Tema 21 - Gas', pagina: 3}),
    puntuar(Q, {letra: 0, valida: true, cita: null}, {manual: 'Tema 21 - Gas', pagina: 3}),
    puntuar(Q, {letra: null, valida: true, cita: null}),
    puntuar({...Q, t: 'NRBQ'}, {letra: 1, valida: false, cita: null}),
  ];
  assert.deepEqual(d.map(x => x.puntos), [1, -1 / 3, 0, 1]);
  const r = resumen(d);
  assert.equal(r.global.aciertos, 2);
  assert.equal(r.global.fallos, 1);
  assert.equal(r.global.blancos, 1);
  assert.equal(r.global.neta, 1.67);
  assert.equal(r.global.notaSobre10, 4.17);
  assert.equal(r.global.citasOk, 0.5);
  assert.equal(r.global.formatoMal, 1);
  assert.deepEqual(r.temas.map(t => t.tema), ['Gas y GLP', 'NRBQ']);
});

test('muestra estratificada, reproducible y sin preguntas incompletas', () => {
  const ps = Array.from({length: 40}, (_, i) => ({id: i + 1, t: i % 2 ? 'A' : 'B', q: 'x', o: ['a', 'b', 'c'], c: 0}));
  ps.push({id: 99, t: 'A', q: 'sin solución', o: ['a', 'b', 'c']});
  const m1 = muestra(ps, {porTema: 5}), m2 = muestra(ps, {porTema: 5});
  assert.equal(m1.length, 10);
  assert.deepEqual(m1.map(p => p.id), m2.map(p => p.id));
  assert.ok(!m1.some(p => p.id === 99));
  assert.notDeepEqual(muestra(ps, {porTema: 5, semilla: 2}).map(p => p.id), m1.map(p => p.id));
  assert.deepEqual([...new Set(muestra(ps, {temas: ['A']}).map(p => p.t))], ['A']);
});

test('el material no usa fichas que citen la pregunta evaluada', () => {
  const fr = trocearManual('=== Página 3 del PDF ===\nEl butano y el propano pesan más que el aire y se acumulan en sótanos, arquetas y zonas bajas del local; por eso se ventila por abajo y se mide cerca del suelo.').map(f => ({m: 0, ...f}));
  const temario = abrirPaqueteTemario(JSON.parse(JSON.stringify(empaquetarTemario({version: 't', manuales: ['Tema 21 - Gas'], fragmentos: fr, indice: construirIndiceTemario(fr)}))));
  const ficha = id => ({id, concepto: 'Butano en una fuga', sencillo: 'El butano baja.', porque: 'pesa más', analogia: {texto: 'x', limite: 'y'}, trampas: ['butano'],
    esquema: {tipo: 'pasos', pasos: ['uno', 'dos']}, citas: [{manual: 'Tema 21', pagina: 3}]});
  const fichas = [{...ficha('cita-la-7'), preguntas: [7]}, {...ficha('otra'), preguntas: [8]}];
  const r = materialPara(Q, {temario, fichas, indiceFichas: indexarFichas(fichas), minFicha: 0});
  assert.equal(r.fragmentos[0].pagina, 3);
  assert.equal(r.ficha && r.ficha.id, 'otra');
  const solo = materialPara(Q, {temario, fichas: [fichas[0]], indiceFichas: indexarFichas([fichas[0]]), minFicha: 0});
  assert.equal(solo.ficha, null);
});
