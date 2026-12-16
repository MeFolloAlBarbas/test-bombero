import test from 'node:test';
import assert from 'node:assert/strict';
import { crearColeccion, marcarCambio } from '../monkey/coleccion.js';

function montaje() {
  const pasos = [], db = new Map();
  const cache = { decks: [{ id: 'a', name: 'Tema 18' }, { id: 'b', name: 'Extensión de Tema 18' }] };
  const col = crearColeccion({
    cache,
    almacen: { guardar: async (t, f) => { pasos.push('guardar ' + t + ':' + f.id); db.set(t + ':' + f.id, structuredClone(f)); } },
    derivar: t => pasos.push('derivar ' + t),
    pintar: () => pasos.push('pintar'),
    sincronizar: () => pasos.push('sincronizar'),
  });
  return { col, cache, pasos, db };
}

test('orden: derivar → pintar → guardar → sincronizar', async () => {
  const m = montaje();
  const ext = m.cache.decks[1]; ext.extOf = 'a'; ext.extOn = true;
  await m.col.guardar('decks', ext);
  assert.deepEqual(m.pasos, ['derivar decks', 'pintar', 'guardar decks:b', 'sincronizar']);
  assert.equal(m.db.get('decks:b').extOn, true);
});

test('se pinta antes de esperar a la base de datos (sin tirón)', async () => {
  const pasos = [];
  let soltar;
  const col = crearColeccion({
    cache: { decks: [{ id: 'a' }] },
    almacen: { guardar: () => new Promise(r => { soltar = r; }) },
    pintar: () => pasos.push('pintar'),
    sincronizar: () => pasos.push('sincronizar'),
  });
  const p = col.guardar('decks', { id: 'a', x: 1 });
  await Promise.resolve();
  assert.deepEqual(pasos, ['pintar'], 'ya pintado mientras la base de datos aún trabaja');
  soltar(); await p;
  assert.deepEqual(pasos, ['pintar', 'sincronizar']);
});

test('siempre avisa a la sincronización (el aviso que se perdió al quitar la relectura)', async () => {
  const m = montaje();
  await m.col.guardar('decks', m.cache.decks[0], { repintar: false });
  assert.ok(m.pasos.includes('sincronizar'));
  assert.ok(!m.pasos.includes('pintar'));
});

test('una fila nueva se añade a la memoria; una con el mismo id sustituye a la vieja', async () => {
  const m = montaje();
  await m.col.guardar('decks', [{ id: 'c', name: 'Nuevo' }, { id: 'a', name: 'Tema 18 bis' }]);
  assert.deepEqual(m.cache.decks.map(d => d.id + ':' + d.name), ['a:Tema 18 bis', 'b:Extensión de Tema 18', 'c:Nuevo']);
});

test('sin filas no hace nada', async () => {
  const m = montaje();
  await m.col.guardar('decks', []);
  await m.col.guardar('decks', null);
  assert.deepEqual(m.pasos, []);
});

test('si falla el guardado no avisa a la sincronización y el error llega a quien llama', async () => {
  const pasos = [];
  const col = crearColeccion({ cache: { decks: [] }, almacen: { guardar: async () => { throw new Error('disco lleno'); } }, sincronizar: () => pasos.push('sincronizar') });
  await assert.rejects(col.guardar('decks', { id: 'a' }), /disco lleno/);
  assert.deepEqual(pasos, []);
});

test('marcarCambio sube la revisión y marca el cambio como propio', () => {
  const d = marcarCambio({ id: 'a', revision: 3 });
  assert.equal(d.revision, 4);
  assert.equal(d.localContentOverride, true);
  assert.equal(marcarCambio({ id: 'b' }).revision, 1);
});

// ----- Ajustes -----
const ajustes = (guardar) => {
  const pasos = [], cache = { settings: { maxInterval: 16, globalNewLimit: null, week: { 0: 0 } } }, disco = {};
  const col = crearColeccion({ cache, almacen: { guardar: guardar || (async (t, f) => { await new Promise(r => setTimeout(r, 2)); disco[f.key] = structuredClone(f.value); }) }, derivar: t => pasos.push('derivar ' + t), pintar: () => pasos.push('pintar'), sincronizar: () => pasos.push('sincronizar') });
  return { col, cache, pasos, disco };
};

test('ajustar guarda solo lo que cambia sobre lo que había, sin repintar, y avisa a la sincronización', async () => {
  const m = ajustes();
  await m.col.ajustar({ maxInterval: 30 });
  assert.deepEqual(m.disco.config, { maxInterval: 30, globalNewLimit: null, week: { 0: 0 } });
  assert.deepEqual(m.pasos, ['derivar settings', 'sincronizar']);
});

test('dos ajustes a la vez no se pisan', async () => {
  const m = ajustes();
  await Promise.all([m.col.ajustar({ globalNewLimit: 20 }), m.col.ajustar({ loadPlan: { end: '2027-01-01' } })]);
  for (const s of [m.cache.settings, m.disco.config]) { assert.equal(s.globalNewLimit, 20); assert.equal(s.loadPlan.end, '2027-01-01'); }
});

test('si un ajuste no se puede guardar, vuelve a lo de antes, sin tocar otros cambios ni avisar', async () => {
  const m = ajustes(async () => { await null; throw new Error('disco lleno'); });
  const p = m.col.ajustar({ maxInterval: 30 });
  m.cache.settings = { ...m.cache.settings, globalNewLimit: 5 };
  await assert.rejects(p, /disco lleno/);
  assert.equal(m.cache.settings.maxInterval, 16);
  assert.equal(m.cache.settings.globalNewLimit, 5);
  assert.ok(!m.pasos.includes('sincronizar'));
});
