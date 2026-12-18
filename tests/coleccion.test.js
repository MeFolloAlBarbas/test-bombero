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
  assert.equal(m.db.get('decks:b').revision, 1, 'guardar marca el cambio: quien llama no tiene que acordarse');
  assert.equal(m.db.get('decks:b').localContentOverride, true);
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

// ----- Papelera -----
const papelera = falla => {
  const pasos = [], cache = { decks: [{ id: 'm', revision: 1 }], cards: [{ id: 'a', deckId: 'm', revision: 4 }, { id: 'b', deckId: 'm' }], tombstones: [{ id: 'card:z', entityType: 'card', entityId: 'z', deletedAt: 1 }] };
  const op = n => async L => { pasos.push([n, L]); if (falla) throw new Error('disco lleno'); };
  const col = crearColeccion({ cache, almacen: { borrar: op('borrar'), recuperar: op('recuperar') }, pintar: () => pasos.push('pintar'), sincronizar: () => pasos.push('sincronizar') });
  return { col, cache, pasos };
};

test('borrar marca la fila y la lleva a la papelera en el acto; recuperar la devuelve igual que estaba', async () => {
  const m = papelera();
  const p = m.col.borrar([{ entityType: 'card', id: 'a' }, { entityType: 'deck', id: 'm' }]);
  assert.ok(m.cache.cards[0].deletedAt && m.cache.decks[0].deletedAt && !m.cache.cards[1].deletedAt, 'sin esperar a la base de datos');
  assert.deepEqual(m.cache.tombstones.map(t => t.id), ['card:a', 'deck:m', 'card:z']);
  await p;
  assert.deepEqual(m.pasos, ['pintar', ['borrar', [{ entityType: 'card', id: 'a', revision: 4 }, { entityType: 'deck', id: 'm', revision: 1 }]], 'sincronizar']);
  await m.col.recuperar([{ entityType: 'card', id: 'a' }, { entityType: 'card', id: 'b' }]);
  assert.deepEqual(m.pasos.at(-2)[1].map(x => x.id), ['a'], 'b no estaba en la papelera');
  assert.equal('deletedAt' in m.cache.cards[0], false);
  assert.equal(m.cache.cards[0].revision, 6, 'cada cambio sube la revisión');
  assert.deepEqual(m.cache.tombstones.map(t => t.id), ['deck:m', 'card:z']);
});

test('si la papelera no se puede guardar, todo vuelve a como estaba y no se avisa a la sincronización', async () => {
  const m = papelera(true), antes = structuredClone(m.cache);
  await assert.rejects(m.col.borrar([{ entityType: 'card', id: 'a' }]), /disco lleno/);
  assert.deepEqual(m.cache, antes);
  assert.ok(!m.pasos.includes('sincronizar'));
});

test('cambiar toca solo esos campos: lo que la memoria no tenía al día no se borra', async () => {
  const { IDBFactory } = await import('fake-indexeddb');
  globalThis.indexedDB = new IDBFactory();
  const { openMonkeyDB, putOne, getOne, cambiarFilas } = await import('../monkey/storage.js');
  const db = await openMonkeyDB('cambiar'), vieja = { id: 'a', deckId: 'm', revision: 2 }, pasos = [];
  await putOne(db, 'cards', { ...vieja, revision: 5, introducedDay: '2026-12-16' });
  const col = crearColeccion({ cache: { cards: [vieja] }, almacen: { cambiar: (t, L) => cambiarFilas(db, t, L) }, pintar: () => pasos.push('pintar'), sincronizar: () => pasos.push('sincronizar') });
  const antes = Date.now();
  await col.cambiar('cards', vieja, { deckId: 'ext', movedDeckId: 'ext' });
  const { updatedAt, ...resto } = await getOne(db, 'cards', 'a');
  assert.deepEqual(resto, { id: 'a', deckId: 'ext', movedDeckId: 'ext', revision: 6, introducedDay: '2026-12-16' });
  assert.ok(updatedAt >= antes && vieja.updatedAt === updatedAt, 'lleva la hora del cambio: con la misma respuesta gana el más reciente');
  assert.equal(vieja.revision, 6);
  assert.deepEqual(pasos, ['pintar', 'sincronizar']);
  await col.cambiar('cards', { id: 'nueva', revision: 1 }, { suspended: true }, { repintar: false });
  const { updatedAt: _, ...nueva } = await getOne(db, 'cards', 'nueva');
  assert.deepEqual(nueva, { id: 'nueva', revision: 2, suspended: true });
  db.close();
});

// ----- Editar notas (tests con la base de verdad, en memoria) -----
const base = async nombre => {
  const { IDBFactory } = await import('fake-indexeddb');
  globalThis.indexedDB = new IDBFactory();
  const st = await import('../monkey/storage.js'), db = await st.openMonkeyDB(nombre), pasos = [];
  const cache = { cards: [{ id: 'a', noteId: 'n', frontHtml: 'viejo', backHtml: 'reverso', phase: 'new', revision: 2 }, { id: 'z', noteId: 'y', frontHtml: 'otra' }], notes: [{ id: 'n', fields: { Front: 'viejo' }, revision: 1 }, { id: 'y' }], templates: [] };
  await st.putOne(db, 'cards', { ...cache.cards[0], backHtml: 'reverso de la versión anterior', phase: 'learning', introducedDay: '2026-12-16', revision: 5 });
  await st.putOne(db, 'meta', { key: 'deviceId', value: 'movil' });
  const col = crearColeccion({ cache, almacen: { editar: e => st.guardarEdicion(db, e) }, derivar: t => pasos.push('derivar ' + t), pintar: () => pasos.push('pintar'), sincronizar: () => pasos.push('sincronizar') });
  return { st, db, cache, col, pasos };
};

test('editar una nota cambia el texto y nunca el progreso, aunque la memoria vaya por detrás', async () => {
  const { st, db, cache, col, pasos } = await base('editar');
  await col.editar({ cartas: [{ ...cache.cards[0], frontHtml: 'nuevo', revision: 3 }], notas: [{ id: 'n', fields: { Front: 'nuevo' }, revision: 2 }], registros: [{ type: 'edit-note', entityType: 'note', entityId: 'n', revision: 2 }, { type: 'edit-note', entityType: 'note', entityId: 'y' }] });
  assert.deepEqual(await st.getOne(db, 'cards', 'a'), { id: 'a', noteId: 'n', frontHtml: 'nuevo', backHtml: 'reverso', phase: 'learning', introducedDay: '2026-12-16', revision: 6 });
  assert.deepEqual([cache.cards[0].frontHtml, cache.cards[0].revision, cache.cards[1].frontHtml], ['nuevo', 6, 'otra']);
  assert.deepEqual(cache.notes.map(n => n.id), ['n', 'y']);
  assert.equal(cache.notes[0].fields.Front, 'nuevo');
  assert.deepEqual(pasos, ['derivar cards', 'sincronizar']);
  const ops = await st.getAll(db, 'operations');
  assert.deepEqual(ops.map(o => [o.sequence, o.deviceId, o.entityId]).sort(), [[1, 'movil', 'n'], [2, 'movil', 'y']]);
  db.close();
});

test('una tarjeta nueva se guarda entera; si algo falla, no se guarda nada ni cambia la memoria', async () => {
  const { st, db, cache, col, pasos } = await base('nueva');
  await col.editar({ cartas: [{ id: 'b', noteId: 'm', frontHtml: 'b', phase: 'new', revision: 1 }], notas: [{ id: 'm' }], medios: [{ id: 'foto', name: 'f.png' }] });
  assert.deepEqual(cache.cards.map(c => c.id), ['a', 'z', 'b']);
  assert.equal((await st.getOne(db, 'cards', 'b')).frontHtml, 'b');
  assert.ok(await st.getOne(db, 'media', 'foto'));
  const antes = structuredClone(cache), n = pasos.length;
  await assert.rejects(col.editar({ cartas: [{ ...cache.cards[0], frontHtml: 'roto' }], notas: [{ id: 'n', f: () => {} }] }));
  assert.deepEqual(cache, antes);
  assert.equal(pasos.length, n);
  assert.equal((await st.getOne(db, 'cards', 'a')).frontHtml, 'viejo');
  db.close();
});

test('cambiarVarias: muchas tarjetas en una sola escritura, con la hora del cambio y un solo aviso', async () => {
  const { IDBFactory } = await import('fake-indexeddb');
  globalThis.indexedDB = new IDBFactory();
  const { openMonkeyDB, putOne, getOne, cambiarFilas } = await import('../monkey/storage.js');
  const db = await openMonkeyDB('varias'), a = { id: 'a', dueDay: '2026-12-30' }, b = { id: 'b', dueDay: '2026-12-31' }, pasos = [];
  await putOne(db, 'cards', { ...a, revision: 3, lastAnsweredAt: 7 });
  const col = crearColeccion({ cache: { cards: [a, b] }, almacen: { cambiar: (t, L) => { pasos.push('guardar'); return cambiarFilas(db, t, L); } }, sincronizar: () => pasos.push('sincronizar') });
  await col.cambiarVarias('cards', [[a, { dueDay: '2026-12-21' }], [b, { dueDay: '2026-12-22' }]], { repintar: false });
  assert.equal((await getOne(db, 'cards', 'a')).dueDay, '2026-12-21');
  assert.equal((await getOne(db, 'cards', 'a')).lastAnsweredAt, 7, 'lo que no cambia se queda');
  assert.equal((await getOne(db, 'cards', 'b')).dueDay, '2026-12-22');
  assert.ok(a.updatedAt && a.updatedAt === b.updatedAt);
  assert.equal(a.revision, 4);
  assert.deepEqual(pasos, ['guardar', 'sincronizar']);
  db.close();
});
