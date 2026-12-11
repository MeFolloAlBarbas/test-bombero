// Perfil local del alumno: conceptos fallados, estrategias que funcionan, conversaciones y retención.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PerfilAlumno, almacenMemoria, almacenIndexedDB, perfilVacio, registrarResultado, registrarEstrategia,
  estrategiaPreferida, conceptosDebiles, nuevaConversacion, añadirMensaje, podarConversaciones, LIMITES} from '../profesor/perfil.js';

const DIA = 86400000;

test('conceptos débiles: más fallos que aciertos, de peor a mejor', () => {
  const p = perfilVacio();
  registrarResultado(p, 'a', false); registrarResultado(p, 'a', false); registrarResultado(p, 'a', true);
  registrarResultado(p, 'b', false); registrarResultado(p, 'b', false); registrarResultado(p, 'b', false);
  registrarResultado(p, 'c', true); registrarResultado(p, 'c', true);
  assert.deepEqual(conceptosDebiles(p).map(c => c.id), ['b', 'a']);
});

test('estrategia preferida: la que más funciona con al menos dos intentos', () => {
  const p = perfilVacio();
  assert.equal(estrategiaPreferida(p), null);
  registrarEstrategia(p, 'analogia', true);
  assert.equal(estrategiaPreferida(p), null, 'un intento no basta');
  registrarEstrategia(p, 'analogia', false);
  registrarEstrategia(p, 'esquema', true); registrarEstrategia(p, 'esquema', true);
  assert.equal(estrategiaPreferida(p), 'esquema');
});

test('conversaciones: tope de mensajes y retención por número y antigüedad', () => {
  const c = nuevaConversacion('p:1', 0);
  for (let i = 0; i < LIMITES.mensajes + 5; i++) añadirMensaje(c, 'user', `m${i}`, i);
  assert.equal(c.mensajes.length, LIMITES.mensajes);
  assert.equal(c.mensajes[0].content, 'm5');
  const ahora = 100 * DIA;
  const lista = Array.from({length: 25}, (_, i) => ({...nuevaConversacion(`t:${i}`), actualizada: ahora - i * 1000}));
  lista.push({...nuevaConversacion('vieja'), actualizada: ahora - 40 * DIA});
  const podada = podarConversaciones(lista, ahora);
  assert.equal(podada.length, LIMITES.conversaciones);
  assert.ok(!podada.some(x => x.contexto === 'vieja'));
  assert.equal(podada[0].contexto, 't:0');
});

test('contexto nuevo al cambiar de tarjeta y se recupera el anterior si se vuelve', async () => {
  const p = await new PerfilAlumno(almacenMemoria()).cargar();
  const a = p.conversacion('card:1'); añadirMensaje(a, 'user', 'hola');
  const b = p.conversacion('card:2');
  assert.notEqual(a, b);
  assert.equal(b.mensajes.length, 0);
  assert.equal(p.conversacion('card:1').mensajes.length, 1);
});

test('guarda y carga desde el almacén; olvidarTodo lo borra', async () => {
  const alm = almacenMemoria();
  const p = await new PerfilAlumno(alm).cargar();
  registrarResultado(p.perfil, 'trafico-zonificacion', false);
  añadirMensaje(p.conversacion('p:17'), 'user', '¿por qué 5 m?');
  await p.guardar();
  const q = await new PerfilAlumno(alm).cargar();
  assert.equal(q.perfil.conceptos['trafico-zonificacion'].fallos, 1);
  assert.equal(q.conversacion('p:17').mensajes[0].content, '¿por qué 5 m?');
  await q.olvidarTodo();
  const r = await new PerfilAlumno(alm).cargar();
  assert.deepEqual(r.perfil.conceptos, {});
  assert.equal(r.conversaciones.length, 0);
});

test('si el almacén falla, sigue funcionando en memoria sin lanzar', async () => {
  const roto = {leer: async () => { throw new Error('x'); }, escribir: async () => { throw new Error('x'); }, borrar: async () => { throw new Error('x'); }};
  const p = await new PerfilAlumno(roto).cargar();
  registrarResultado(p.perfil, 'a', false);
  await p.guardar();
  await p.olvidarTodo();
  assert.deepEqual(p.perfil.conceptos, {});
});

// IndexedDB mínimo para Node: lo justo para comprobar el adaptador.
function idbFalso() {
  const datos = new Map();
  const req = fn => { const r = {}; queueMicrotask(() => { try { r.result = fn(); r.onsuccess && r.onsuccess(); } catch (e) { r.error = e; r.onerror && r.onerror(); } }); return r; };
  const store = {get: k => req(() => structuredClone(datos.get(k))), put: (v, k) => req(() => { datos.set(k, structuredClone(v)); }), delete: k => req(() => { datos.delete(k); })};
  const db = {objectStoreNames: {contains: () => false}, createObjectStore() {}, transaction: () => ({objectStore: () => store})};
  return {datos, open: () => { const r = {}; queueMicrotask(() => { r.result = db; r.onupgradeneeded && r.onupgradeneeded(); r.onsuccess(); }); return r; }};
}

test('adaptador IndexedDB: escribe, lee y borra en su propia base', async () => {
  const idb = idbFalso();
  const a = almacenIndexedDB({idb});
  await a.escribir('perfil', {version: 1, conceptos: {x: {fallos: 2}}});
  assert.deepEqual(await a.leer('perfil'), {version: 1, conceptos: {x: {fallos: 2}}});
  await a.borrar('perfil');
  assert.equal(await a.leer('perfil'), undefined);
  await assert.rejects(() => almacenIndexedDB({idb: null}).leer('x'), /Sin IndexedDB/);
});

test('el perfil no toca Monkey, Firestore ni la red', () => {
  const src = readFileSync(new URL('../profesor/perfil.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /firebase|firestore\.|fetch\(|monkey\/|localStorage/i);
  assert.match(src, /nombre = 'profesor-ia'/);
});
