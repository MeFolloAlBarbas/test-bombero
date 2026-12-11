// Diagnóstico del profesor IA: qué motor y qué tamaño de modelo caben en el dispositivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {diagnosticar, decidir, probarWebGPU, leerAlmacenamiento, pedirPersistencia, esMovil, esIOS, TAMANOS} from '../profesor/diagnostico.js';

const GB = 1024 ** 3;
const UA_PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1';

function gpuFalsa({limite = 2 * GB, f16 = true, sinAdaptador = false, fallaDispositivo = false, cuelga = false, fallback = false} = {}) {
  const log = {destruido: false};
  return {log, gpu: {
    requestAdapter: () => cuelga ? new Promise(() => {}) : Promise.resolve(sinAdaptador ? null : {
      limits: {maxBufferSize: limite, maxStorageBufferBindingSize: limite, maxComputeWorkgroupStorageSize: 32768},
      features: new Set(f16 ? ['shader-f16'] : []),
      isFallbackAdapter: fallback,
      requestDevice: () => fallaDispositivo ? Promise.reject(new Error('no')) : Promise.resolve({destroy() { log.destruido = true; }}),
    }),
  }};
}
function almacen({quotaGB = 20, usageGB = 1, persisted = false} = {}) {
  const log = {persistPedido: false};
  return {log, storage: {
    estimate: async () => ({quota: quotaGB * GB, usage: usageGB * GB}),
    persisted: async () => persisted,
    persist: async () => { log.persistPedido = true; return true; },
  }};
}
const g = {isSecureContext: true, WebAssembly};

test('PC con buena GPU y 8 GB: WebGPU con modelo grande; destruye el dispositivo de prueba', async () => {
  const {gpu, log} = gpuFalsa();
  const r = await diagnosticar({nav: {userAgent: UA_PC, gpu, deviceMemory: 8, ...almacen()}, g});
  assert.equal(r.motor, 'webgpu');
  assert.equal(r.tamano, 'grande');
  assert.equal(r.descargaMB, TAMANOS.grande.descargaMB);
  assert.equal(log.destruido, true);
});

test('diagnosticar no pide persistencia por su cuenta', async () => {
  const {gpu} = gpuFalsa();
  const a = almacen();
  const r = await diagnosticar({nav: {userAgent: UA_PC, gpu, ...a}, g});
  assert.equal(a.log.persistPedido, false);
  assert.equal(r.datos.almacenamiento.persistente, false);
});

test('pedirPersistencia sí la pide, y si no existe devuelve false sin lanzar', async () => {
  const a = almacen();
  assert.equal(await pedirPersistencia({storage: a.storage}), true);
  assert.equal(a.log.persistPedido, true);
  assert.equal(await pedirPersistencia({}), false);
  assert.equal(await pedirPersistencia({storage: {persist: async () => { throw new Error('x'); }}}), false);
});

test('memoria desconocida en escritorio: tamaño prudente (mediano)', async () => {
  const {gpu} = gpuFalsa();
  const r = await diagnosticar({nav: {userAgent: UA_PC, gpu, ...almacen()}, g});
  assert.equal(r.tamano, 'mediano');
});

test('iPhone con WebGPU: como mucho modelo pequeño', async () => {
  const {gpu} = gpuFalsa();
  const nav = {userAgent: UA_IPHONE, gpu, maxTouchPoints: 5, ...almacen()};
  assert.equal(esMovil(nav), true);
  assert.equal(esIOS(nav), true);
  const r = await diagnosticar({nav, g});
  assert.deepEqual([r.motor, r.tamano], ['webgpu', 'pequeno']);
});

test('iPad que se presenta como Mac también cuenta como iOS', () => {
  const nav = {userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari/605.1.15', maxTouchPoints: 5};
  assert.equal(esIOS(nav), true);
  assert.equal(esIOS({...nav, maxTouchPoints: 0}), false);
});

test('límites de GPU pequeños: solo modelo pequeño aunque sobre memoria', async () => {
  const {gpu} = gpuFalsa({limite: 256 * 1024 * 1024});
  const r = await diagnosticar({nav: {userAgent: UA_PC, gpu, deviceMemory: 8, ...almacen()}, g});
  assert.equal(r.tamano, 'pequeno');
  assert.ok(r.motivos.some(m => /límites/.test(m)));
});

test('sin shader-f16 lo indica', async () => {
  const {gpu} = gpuFalsa({f16: false});
  const r = await diagnosticar({nav: {userAgent: UA_PC, gpu, deviceMemory: 8, ...almacen()}, g});
  assert.equal(r.f16, false);
  assert.ok(r.motivos.some(m => /shader-f16/.test(m)));
});

test('poco disco: baja de tamaño hasta que cabe', async () => {
  const {gpu} = gpuFalsa();
  const r = await diagnosticar({nav: {userAgent: UA_PC, gpu, deviceMemory: 8, ...almacen({quotaGB: 2, usageGB: 0.5})}, g});
  assert.equal(r.tamano, 'mediano');
});

test('sin WebGPU: respaldo por CPU con WebAssembly', async () => {
  const r = await diagnosticar({nav: {userAgent: UA_PC, ...almacen()}, g});
  assert.deepEqual([r.motor, r.tamano], ['wasm', 'mini']);
  assert.ok(r.motivos.some(m => /no tiene WebGPU/.test(m)));
});

test('adaptador por software, sin adaptador o sin dispositivo: no cuenta como WebGPU', async () => {
  for (const op of [{fallback: true}, {sinAdaptador: true}, {fallaDispositivo: true}]) {
    const {gpu} = gpuFalsa(op);
    const r = await probarWebGPU({gpu});
    assert.equal(r.disponible, false, JSON.stringify(op));
    assert.ok(r.motivo);
  }
});

test('si WebGPU se cuelga, se corta por tiempo y sigue', async () => {
  const {gpu} = gpuFalsa({cuelga: true});
  const r = await diagnosticar({nav: {userAgent: UA_PC, gpu, ...almacen()}, g, ms: 20});
  assert.equal(r.motor, 'wasm');
  assert.ok(r.motivos.some(m => /no responde/.test(m)));
});

test('sin nada (ni WebGPU ni WebAssembly) o sin HTTPS: modo libro', async () => {
  const r1 = await diagnosticar({nav: {userAgent: UA_PC}, g: {isSecureContext: true}});
  assert.deepEqual([r1.motor, r1.tamano, r1.descargaMB], ['libro', null, 0]);
  const {gpu} = gpuFalsa();
  const r2 = await diagnosticar({nav: {userAgent: UA_PC, gpu, ...almacen()}, g: {isSecureContext: false, WebAssembly}});
  assert.equal(r2.motor, 'libro');
  assert.ok(r2.motivos.some(m => /HTTPS/.test(m)));
});

test('sin espacio para nada: modo libro', () => {
  const r = decidir({gpu: {disponible: true, f16: true, limites: {maxBufferSize: 2 * GB, maxStorageBufferBindingSize: 2 * GB}},
    almacenamiento: {libreMB: 100}, memoriaGB: 8, wasm: true});
  assert.equal(r.motor, 'libro');
});

test('almacenamiento sin API: datos nulos y sin errores', async () => {
  assert.deepEqual(await leerAlmacenamiento({}), {cuotaMB: null, usoMB: null, libreMB: null, persistente: null});
  const r = await leerAlmacenamiento({storage: {estimate: async () => { throw new Error('x'); }}});
  assert.equal(r.libreMB, null);
});

test('el diagnóstico no usa red, Firestore ni claves', () => {
  const src = readFileSync(new URL('../profesor/diagnostico.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /fetch\(|firestore|firebase|XMLHttpRequest|apiKey/i);
});

test('gráfica integrada Intel antigua (gen-9): solo el modelo pequeño; Intel Xe integrada: como mucho mediano', async () => {
  const conInfo = arquitectura => {
    const {gpu} = gpuFalsa();
    const req = gpu.requestAdapter;
    gpu.requestAdapter = async () => ({...(await req()), info: {vendor: 'intel', architecture: arquitectura}});
    return gpu;
  };
  const r9 = await diagnosticar({nav: {userAgent: UA_PC, gpu: conInfo('gen-9'), deviceMemory: 8, ...almacen()}, g});
  assert.equal(r9.tamano, 'pequeno');
  assert.ok(r9.motivos.some(m => /integrada antigua/.test(m)));
  const r12 = await diagnosticar({nav: {userAgent: UA_PC, gpu: conInfo('gen-12lp'), deviceMemory: 8, ...almacen()}, g});
  assert.equal(r12.tamano, 'mediano');
  const arc = await diagnosticar({nav: {userAgent: UA_PC, gpu: conInfo('xe-hpg'), deviceMemory: 8, ...almacen()}, g});
  assert.equal(arc.tamano, 'grande');
});
