// El profesor completo: política según el modelo, antichivatazo, abstención y cifras inventadas.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Profesor, politicaPara, cifrasInventadas} from '../profesor/profesor.js';
import {MotorLibro, MODELOS} from '../profesor/motor.js';
import {trocearManual, construirIndiceTemario, empaquetarTemario, abrirPaqueteTemario} from '../profesor/temario.js';

const MANUAL = `=== Página 3 del PDF ===
1.3. DENSIDAD RELATIVA DE LOS GASES COMBUSTIBLES.
El gas natural es más ligero que el aire y en una fuga sube hacia el techo. El propano y el butano son más pesados que el aire y se acumulan en sótanos, arquetas y zonas bajas del local.`;
function temario() {
  const fr = trocearManual(MANUAL).map(f => ({m: 0, ...f}));
  return abrirPaqueteTemario(JSON.parse(JSON.stringify(empaquetarTemario({version: 't', manuales: ['Bloque II - Tema 21 - Gas natural'], fragmentos: fr, indice: construirIndiceTemario(fr)}))));
}
const FICHA = {
  id: 'gas-densidad', tema: 'Gas y GLP', concepto: 'Densidad del gas natural frente al butano y el propano', nivel: 'basico',
  porque: 'El metano pesa menos que el aire y sube; el propano y el butano pesan más y bajan a sótanos y arquetas.',
  sencillo: 'Gas natural: mira arriba y ventila por arriba. Butano o propano: mira abajo, se acumula en sótanos. La densidad relativa del butano es 2.',
  analogia: {texto: 'Como un globo de helio frente a uno lleno de agua.', limite: 'El gas se mezcla con el aire poco a poco.'},
  esquema: {tipo: 'pasos', pasos: ['Identifica el gas', 'Ventila arriba o abajo']},
  mnemotecnia: {regla: 'Natural, al cielo; butano, al suelo.', explica: 'Rima para recordar hacia dónde va cada gas.'},
  trampas: ['Confundir el butano con el gas natural.'], preguntas: [7], citas: [{manual: 'Bloque II - Tema 21', pagina: 3}],
};
const Q = {id: 7, t: 'Gas y GLP', q: '¿Hacia dónde tiende el butano en una fuga?', o: ['Hacia arriba.', 'Hacia abajo, a sótanos.', 'Igual en todo el local.'], c: 1,
  que: 'El butano es un GLP.', porque: 'Pesa más que el aire.', ojo: '', rec: ''};

function motorFalso(salida, modelo = MODELOS.mediano.f16) {
  const log = {mensajes: null};
  return {log, tipo: 'webgpu', modelo, estado: 'listo', generar: async m => { log.mensajes = m; if (salida instanceof Error) throw salida; return salida; }};
}

test('política: sin modelo → libro; 0,5B o CPU → reformular; mediano o grande → libre', () => {
  assert.equal(politicaPara(null), 'libro');
  assert.equal(politicaPara(new MotorLibro()), 'libro');
  assert.equal(politicaPara({tipo: 'webgpu', modelo: MODELOS.pequeno.f16}), 'reformular');
  assert.equal(politicaPara({tipo: 'wasm', modelo: 'x'}), 'reformular');
  assert.equal(politicaPara({tipo: 'webgpu', modelo: MODELOS.grande.f16}), 'libre');
});

test('cifras inventadas: detecta números que no están en la fuente', () => {
  assert.deepEqual(cifrasInventadas('Se coloca a 50 m y se ve a 100 m.', 'como mínimo a 50 metros, visibles desde 100 metros'), []);
  assert.deepEqual(cifrasInventadas('a 75 m', 'a 50 m'), ['75']);
  assert.deepEqual(cifrasInventadas('0,5 kN/m', 'suponer 0.5 kN/m'), []);
});

test('antes de responder no explica la pregunta, pero sí da estrategia de examen', async () => {
  const motor = motorFalso('La correcta es la B.');
  const p = new Profesor({motor, temario: temario(), fichas: [FICHA], umbral: 0.05, umbralFicha: 0.05});
  const r = await p.preguntar({modo: 'porque', pregunta: Q, respondida: false});
  assert.equal(r.origen, 'bloqueo');
  assert.equal(motor.log.mensajes, null, 'ni siquiera llama al modelo');
  const e = await p.preguntar({modo: 'examen', pregunta: Q, respondida: false});
  assert.doesNotMatch(e.texto, /Hacia abajo|correcta es/);
});

test('modo libro: responde con la ficha y su fuente', async () => {
  const p = new Profesor({temario: temario(), fichas: [FICHA], umbral: 0.05, umbralFicha: 0.05});
  const r = await p.preguntar({modo: 'porque', texto: '¿por qué el butano se acumula abajo?'});
  assert.equal(r.origen, 'libro');
  assert.match(r.texto, /^Por qué: El metano/);
  assert.deepEqual(r.fuentes, ['Tema 21, pág. 3']);
  assert.doesNotMatch(r.texto, /Fuente:/, 'la fuente va aparte, no repetida en el texto');
});

test('sin ficha usa el fragmento del temario con su cita; sin evidencia, «no lo sé»', async () => {
  const p = new Profesor({temario: temario(), fichas: [], umbral: 0.05, umbralFicha: 0.05});
  const r = await p.preguntar({texto: '¿dónde se acumula el propano en una fuga?'});
  assert.match(r.texto, /^Según el Tema 21, pág\. 3:/);
  const n = await p.preguntar({texto: 'ornitorrinco cuántico'});
  assert.equal(n.origen, 'abstencion');
});

test('modelo pequeño: solo reformula la ficha; si mete cifras nuevas, se queda con la ficha', async () => {
  const bien = motorFalso('Si es gas natural, mira al techo. Si es butano, mira al suelo: pesa 2 veces más.', MODELOS.pequeno.f16);
  const r1 = await new Profesor({motor: bien, temario: temario(), fichas: [FICHA], umbral: 0.05, umbralFicha: 0.05}).preguntar({texto: 'butano en una fuga'});
  assert.equal(r1.origen, 'modelo');
  assert.match(bien.log.mensajes[0].content, /No añadas datos/);
  assert.match(bien.log.mensajes[1].content, /Gas natural: mira arriba/);
  const mal = motorFalso('El butano baja y se acumula a 30 cm del suelo.', MODELOS.pequeno.f16);
  const r2 = await new Profesor({motor: mal, temario: temario(), fichas: [FICHA], umbral: 0.05, umbralFicha: 0.05}).preguntar({texto: 'butano en una fuga'});
  assert.equal(r2.origen, 'libro');
  assert.equal(r2.aviso, 'cifras');
});

test('modelo mediano: explica con el material tras responder; si falla, ficha', async () => {
  const m = motorFalso('El butano pesa más que el aire, por eso baja a sótanos y arquetas [Tema 21, pág. 3].');
  const p = new Profesor({motor: m, temario: temario(), fichas: [FICHA], umbral: 0.05, umbralFicha: 0.05});
  const r = await p.preguntar({modo: 'porque', pregunta: Q, respondida: true, elegida: 0});
  assert.equal(r.origen, 'modelo');
  assert.match(m.log.mensajes[1].content, /El alumno marcó: A/);
  const roto = new Profesor({motor: motorFalso(new Error('Device lost')), temario: temario(), fichas: [FICHA], umbral: 0.05, umbralFicha: 0.05});
  const r2 = await roto.preguntar({texto: 'butano en una fuga'});
  assert.equal(r2.origen, 'libro');
  assert.match(r2.aviso, /Device lost/);
});

test('«no lo entiendo» cambia de estrategia en cada intento dentro del mismo contexto', async () => {
  const p = new Profesor({temario: temario(), fichas: [FICHA], umbral: 0.05, umbralFicha: 0.05});
  const a = await p.preguntar({modo: 'noEntiendo', texto: 'butano', contexto: 'tarjeta-1'});
  const b = await p.preguntar({modo: 'noEntiendo', texto: 'butano', contexto: 'tarjeta-1'});
  const c = await p.preguntar({modo: 'noEntiendo', texto: 'butano', contexto: 'tarjeta-2'});
  assert.deepEqual([a.estrategia, b.estrategia, c.estrategia], ['analogia', 'esquema', 'analogia']);
});

test('extracto: se queda con las frases que responden a la consulta', async () => {
  const {extracto} = await import('../profesor/profesor.js');
  const t = 'Donde ρ es la densidad. La ley de Stefan-Boltzmann dice que el calor radiado crece con la cuarta potencia de la temperatura. Otro párrafo sin relación.';
  assert.equal(extracto(t, '¿qué dice la ley de Stefan-Boltzmann?'), 'La ley de Stefan-Boltzmann dice que el calor radiado crece con la cuarta potencia de la temperatura.');
});

test('enfocar: una duda concreta recibe solo las frases de la ficha que tratan de ella', async () => {
  const {enfocar} = await import('../profesor/profesor.js');
  const varias = {...FICHA, id: 'agua-propiedades', concepto: 'Propiedades del agua: viscosidad, Arquímedes y Pascal',
    porque: 'Todo sale de unas pocas propiedades.',
    sencillo: '**Densidad relativa:** se compara con el agua a 4 ºC. **Viscosidad:** al calentar baja en los líquidos. **Arquímedes:** empuje igual al peso desalojado.',
    trampas: ['La densidad relativa no tiene unidades: es un cociente de dos densidades y las unidades se anulan.']};
  const e = enfocar(varias, '¿por qué la densidad relativa no tiene unidades?');
  assert.match(e, /no tiene unidades/);
  assert.doesNotMatch(e, /Viscosidad|Arquímedes/);
  assert.equal(enfocar(FICHA, 'densidad del gas natural frente al butano'), null, 'si el título ya lo nombra, ficha entera');
  const p = new Profesor({temario: temario(), fichas: [varias], umbral: 0.05, umbralFicha: 0.05});
  const r = await p.preguntar({modo: 'facil', texto: '¿por qué la densidad relativa no tiene unidades?'});
  assert.match(r.texto, /cociente/);
  assert.doesNotMatch(r.texto, /Viscosidad/);
});

test('enfocar: «no entiendo X» con X en el título da la ficha entera; una diferencia concreta, solo sus frases', async () => {
  const {enfocar} = await import('../profesor/profesor.js');
  const lista = {...FICHA, concepto: 'Tetraedro del fuego, puntos de inflamación/ignición y límites LII-LSI',
    sencillo: 'El tetraedro une combustible, comburente, calor y reacción en cadena. El punto de inflamación es cuando los vapores prenden pero se apagan; el de ignición, cuando siguen ardiendo. La mezcla solo arde entre el LII y el LSI.'};
  assert.equal(enfocar(lista, 'no entiendo el tetraedro del fuego'), null);
  const e = enfocar(lista, '¿qué diferencia hay entre punto de inflamación y de ignición?');
  assert.match(e, /punto de inflamación/);
  assert.doesNotMatch(e, /tetraedro|LII/);
});

test('sinónimos: «apagar» también busca «extinción»; dudas frecuentes de la ficha responden directo', async () => {
  const {ampliar, enfocar} = await import('../profesor/profesor.js');
  assert.match(ampliar('por qué el agua apaga el fuego'), /extincion/);
  assert.equal(ampliar('plano neutro'), 'plano neutro');
  const conDuda = {...FICHA, concepto: 'Propiedades del agua: viscosidad y Pascal',
    dudas: [{p: '¿Por qué la viscosidad de un gas sube al calentarlo?', r: 'En un gas las moléculas están separadas y la viscosidad viene de los choques entre capas; con más temperatura chocan más y frenan más.'}]};
  assert.match(enfocar(conDuda, 'por qué sube la viscosidad de los gases si los calientas'), /choques entre capas/);
  assert.equal(enfocar(conDuda, 'no entiendo la viscosidad y Pascal'), null, 'duda general: ficha entera');
});

test('una ficha con la duda frecuente del alumno va primero aunque el buscador prefiera otra', async () => {
  const otra = {...FICHA, id: 'caudal', concepto: 'Caudal crítico del agua en el fuego', sencillo: 'El agua en el fuego: el caudal del agua en el fuego cuenta más que el agua total en el fuego.', dudas: undefined};
  const extincion = {...FICHA, id: 'extincion', concepto: 'Mecanismos de extinción', sencillo: 'Enfriamiento, sofocación, desalimentación e inhibición.',
    dudas: [{p: '¿Por qué el agua apaga el fuego?', r: 'Sobre todo porque roba calor al evaporarse y enfría el combustible.'}]};
  const p = new Profesor({temario: temario(), fichas: [otra, extincion], umbral: 0.05, umbralFicha: 0.05});
  const r = await p.preguntar({modo: 'porque', texto: 'por qué el agua apaga el fuego'});
  assert.match(r.texto, /roba calor/);
});
