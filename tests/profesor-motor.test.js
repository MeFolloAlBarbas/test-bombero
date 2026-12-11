// Motor del profesor IA: elección de modelo, carga perezosa, Detener y respaldo a modo libro.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {elegirModelo, modelosAlternativos, crearMotor, cargarConRespaldo, MotorWebLLM, MotorLibro, MotorCPU, MODELOS, WEBLLM_VERSION} from '../profesor/motor.js';

function webllmFalso({fallan = [], trozos = ['Hola', ', ', 'alumno', '.'], log = {}} = {}) {
  log.cargados = []; log.interrumpido = false; log.liberado = false; log.peticiones = [];
  return {
    log,
    importar: async () => ({
      CreateWebWorkerMLCEngine: async (worker, id, {initProgressCallback}) => {
        log.cargados.push(id);
        initProgressCallback({progress: 0.5, text: 'mitad'});
        if (fallan.includes(id)) throw new Error('sin memoria');
        let parar = false;
        return {
          chat: {completions: {create: async req => {
            log.peticiones.push(req);
            return (async function* () { for (const t of trozos) { if (parar) return; yield {choices: [{delta: {content: t}}]}; } })();
          }}},
          interruptGenerate: async () => { log.interrumpido = true; parar = true; },
          unload: async () => { log.liberado = true; },
        };
      },
    }),
    crearWorker: () => ({terminate() { log.workers = (log.workers || 0) + 1; }}),
  };
}

test('elige el modelo según tamaño y shader-f16', () => {
  assert.equal(elegirModelo({motor: 'webgpu', tamano: 'grande', f16: true}), MODELOS.grande.f16);
  assert.equal(elegirModelo({motor: 'webgpu', tamano: 'pequeno', f16: false}), MODELOS.pequeno.f32);
  assert.equal(elegirModelo({motor: 'wasm', tamano: 'mini'}), null);
  assert.equal(elegirModelo(null), null);
  assert.deepEqual(modelosAlternativos({motor: 'webgpu', tamano: 'mediano', f16: true}), [MODELOS.mediano.f16, MODELOS.pequeno.f16]);
});

test('crearMotor: webgpu → WebLLM, wasm → CPU, lo demás → libro; no carga nada al crearse', () => {
  let importado = false;
  const m = crearMotor({motor: 'webgpu', tamano: 'grande', f16: true}, {importar: async () => { importado = true; }});
  assert.ok(m instanceof MotorWebLLM);
  assert.equal(m.estado, 'sin-cargar');
  assert.equal(importado, false);
  assert.ok(crearMotor({motor: 'wasm', tamano: 'mini'}) instanceof MotorCPU);
  assert.ok(crearMotor({motor: 'libro', motivos: ['x']}) instanceof MotorLibro);
  assert.ok(crearMotor(undefined) instanceof MotorLibro);
});

test('carga, informa del progreso y genera en streaming', async () => {
  const f = webllmFalso();
  const m = new MotorWebLLM([MODELOS.mediano.f16], f);
  const progreso = [];
  await m.cargar(p => progreso.push(p));
  assert.equal(m.estado, 'listo');
  assert.deepEqual(progreso, [{fraccion: 0.5, texto: 'mitad'}]);
  const tokens = [];
  const texto = await m.generar([{role: 'user', content: '¿Qué es el LII?'}], {onToken: t => tokens.push(t), maxTokens: 50});
  assert.equal(texto, 'Hola, alumno.');
  assert.equal(tokens.length, 4);
  assert.equal(f.log.peticiones[0].max_tokens, 50);
  assert.equal(f.log.peticiones[0].stream, true);
  assert.equal(m.estado, 'listo');
});

test('cargar dos veces reutiliza la misma carga', async () => {
  const f = webllmFalso();
  const m = new MotorWebLLM([MODELOS.pequeno.f16], f);
  await Promise.all([m.cargar(), m.cargar()]);
  assert.equal(f.log.cargados.length, 1);
});

test('si el modelo grande no cabe, prueba el siguiente más pequeño', async () => {
  const f = webllmFalso({fallan: [MODELOS.grande.f16]});
  const m = crearMotor({motor: 'webgpu', tamano: 'grande', f16: true}, f);
  await m.cargar();
  assert.equal(m.modelo, MODELOS.mediano.f16);
  assert.deepEqual(f.log.cargados, [MODELOS.grande.f16, MODELOS.mediano.f16]);
  assert.equal(f.log.workers, 1, 'el worker del intento fallido se termina');
});

test('Detener corta la generación y devuelve lo que llevaba', async () => {
  const f = webllmFalso({trozos: ['uno ', 'dos ', 'tres ', 'cuatro']});
  const m = new MotorWebLLM([MODELOS.pequeno.f16], f);
  await m.cargar();
  const texto = await m.generar([], {onToken: (t, todo) => { if (todo === 'uno dos ') m.detener(); }});
  assert.equal(f.log.interrumpido, true);
  assert.ok(texto.startsWith('uno dos'));
  assert.ok(!texto.includes('cuatro'));
});

test('liberar descarga el modelo y termina el worker', async () => {
  const f = webllmFalso();
  const m = new MotorWebLLM([MODELOS.pequeno.f16], f);
  await m.cargar();
  await m.liberar();
  assert.equal(f.log.liberado, true);
  assert.equal(f.log.workers, 1);
  assert.equal(m.estado, 'sin-cargar');
});

test('si nada carga, cargarConRespaldo devuelve el modo libro', async () => {
  const f = webllmFalso({fallan: Object.values(MODELOS).map(x => x.f16)});
  const m = crearMotor({motor: 'webgpu', tamano: 'grande', f16: true}, f);
  const r = await cargarConRespaldo(m);
  assert.ok(r instanceof MotorLibro);
  assert.match(r.motivo, /sin memoria/);
  assert.equal(await r.generar([]), null);
  const sinRed = crearMotor({motor: 'webgpu', tamano: 'pequeno', f16: true}, {importar: async () => { throw new Error('sin red'); }});
  assert.ok(await cargarConRespaldo(sinRed) instanceof MotorLibro);
  assert.ok(await cargarConRespaldo(new MotorCPU()) instanceof MotorLibro, 'CPU aún sin adaptador → libro');
});

test('el respaldo por CPU usa el adaptador que se le dé', async () => {
  const m = new MotorCPU({cargarAdaptador: async () => ({modelo: 'mini', generar: async msgs => `eco ${msgs.length}`})});
  await m.cargar();
  assert.equal(await m.generar([{}, {}]), 'eco 2');
});

test('el motor fija la versión de WebLLM, usa worker y no toca Firestore ni claves', () => {
  const src = readFileSync(new URL('../profesor/motor.js', import.meta.url), 'utf8');
  const worker = readFileSync(new URL('../profesor/motor-worker.js', import.meta.url), 'utf8');
  assert.equal(WEBLLM_VERSION, '0.2.89');
  assert.match(worker, /web-llm@0\.2\.89/);
  assert.match(worker, /WebWorkerMLCEngineHandler/);
  for (const s of [src, worker]) assert.doesNotMatch(s, /firestore|firebase|apiKey|fetch\(/i);
  assert.doesNotMatch(src, /^import /m, 'sin imports estáticos: la carga es perezosa');
});

test('sin worker: carga en la propia página y puede usar la caché de IndexedDB', async () => {
  const log = {};
  const importar = async () => ({
    prebuiltAppConfig: {model_list: [], cacheBackend: 'cache'},
    CreateWebWorkerMLCEngine: async () => { throw new Error('no debería usar worker'); },
    CreateMLCEngine: async (id, op) => { log.id = id; log.cache = op.appConfig && op.appConfig.cacheBackend; return {chat: {completions: {create: async () => (async function* () { yield {choices: [{delta: {content: 'B'}}]}; })()}}}; },
  });
  const m = new MotorWebLLM([MODELOS.pequeno.f16], {importar, enWorker: false, cacheBackend: 'indexeddb', crearWorker: () => { throw new Error('sin worker'); }});
  await m.cargar();
  assert.equal(log.id, MODELOS.pequeno.f16);
  assert.equal(log.cache, 'indexeddb');
  assert.equal(await m.generar([]), 'B');
});

test('GPU perdida: se reconoce y no se siguen probando modelos en la misma pestaña', async () => {
  const {esGPUPerdida} = await import('../profesor/motor.js');
  assert.ok(esGPUPerdida(new Error("Failed to execute 'requestDevice' on 'GPUAdapter': D3D12 create command queue failed with DXGI_ERROR_DEVICE_REMOVED (0x887A0005)")));
  assert.ok(esGPUPerdida(new Error('Object has already been disposed')));
  assert.ok(!esGPUPerdida(new Error('sin red')));
  const intentos = [];
  const importar = async () => ({CreateMLCEngine: async id => { intentos.push(id); throw new Error('DXGI_ERROR_DEVICE_REMOVED'); }});
  const m = new MotorWebLLM([MODELOS.grande.f16, MODELOS.mediano.f16, MODELOS.pequeno.f16], {importar, enWorker: false});
  await assert.rejects(() => m.cargar(), /DEVICE_REMOVED/);
  assert.deepEqual(intentos, [MODELOS.grande.f16]);
});

test('pide una ventana de contexto corta para gastar menos memoria de GPU', async () => {
  let opciones;
  const importar = async () => ({CreateMLCEngine: async (id, op, chat) => { opciones = chat; return {}; }});
  await new MotorWebLLM([MODELOS.pequeno.f16], {importar, enWorker: false}).cargar();
  assert.deepEqual(opciones, {context_window_size: 2048});
});
