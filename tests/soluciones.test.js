// Soluciones de la pregunta del día (soluciones.js), con el banco de verdad y un servidor simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../dia.js';
import '../banco.js';
import '../soluciones.js';
const HOY = '2026-12-23', AYER = '2026-12-22', nada = { hoy: HOY, e: {}, sol: {}, tach: {} };

async function montaje({ hoy = HOY, banco = [], daily = {}, stats = {}, fallos = [], marca = '', caja = '', api = async () => nada, c = 0 } = {}) {
  const d = { hoy, S: { daily, stats, fallos }, caja, marca, pid: 'p1', t: 1e12, pedidas: [], guardados: 0, avisos: 0, api };
  const B = globalThis.Banco.crear({ servidor: { traer: async () => ({ hoy: d.hoy, plan: {}, banco: structuredClone(banco), c }) }, copia: { leer: async () => null, guardar: async () => {} },
    ahora: () => ({ dia: d.hoy, hora: 12 }), avisar: () => { d.s?.poner(); if (d.enlaza) d.s.traer(); } });
  d.q = id => B.estado().datos?.d.find(q => q.id === id);
  d.s = globalThis.Soluciones.crear({ banco: B, pregunta: d.q, progreso: () => d.S, persona: () => d.pid, hoy: () => d.hoy, ahora: () => d.t,
    caja: { leer: () => d.caja, guardar: t => { d.caja = t; } }, marca: { leer: () => d.marca, guardar: t => { d.marca = t; } },
    api: async r => { d.pedidas.push(r); return d.api(r); }, guardar: () => { d.guardados++; }, avisar: () => { d.avisos++; } });
  await B.arrancar(); return d;
}

test('al responder, la solución se queda aunque el banco se recargue; al día siguiente no se usa la caja de ayer', async () => {
  const d = await montaje({ banco: [{ id: 1, q: 'a' }], daily: { [HOY]: { 9: { id: 1, a: 2 } } } });
  assert.deepEqual(d.s.faltan(), [HOY]); d.s.poner({ 1: { c: 2, que: 'x' } }); assert.equal(d.q(1).c, 2); assert.deepEqual(d.s.faltan(), []);
  const otra = await montaje({ banco: [{ id: 1, q: 'a' }], caja: d.caja }); assert.equal(otra.q(1).c, 2, 'al volver a abrir');
  const manana = await montaje({ hoy: '2026-12-24', banco: [{ id: 1, q: 'a' }], caja: d.caja }); manana.s.poner(); assert.equal(manana.q(1).c, undefined);
  const rota = await montaje({ banco: [{ id: 1 }], caja: '{mal' }); rota.s.poner({ 1: { c: 0 } }); assert.equal(rota.q(1).c, 0, 'una caja ilegible no estorba');
});

test('segundo dispositivo: llegan las respuestas del primero sin tocar las de aquí', async () => {
  const d = await montaje({ banco: [{ id: 1 }, { id: 2 }], daily: { [HOY]: { 9: { id: 1, a: 0 } } }, api: async () => ({ hoy: HOY, e: { 9: { id: 1, a: 1 }, 10: { id: 2, a: 1 } }, sol: { 1: { c: 0 }, 2: { c: 1 } }, tach: { x: [2] } }) });
  await d.s.traerHoy(); assert.deepEqual(d.S.daily[HOY], { 9: { id: 1, a: 0 }, 10: { id: 2, a: 1 } }); assert.deepEqual(d.S.tach, { x: [2] }); assert.deepEqual([d.guardados, d.avisos], [1, 1]);
  await d.s.traerHoy(); assert.deepEqual([d.guardados, d.avisos], [1, 1], 'sin nada nuevo, ni guarda ni repinta');
  d.api = async () => ({ ...nada, hoy: AYER, e: { 11: { id: 3, a: 1 } } }); await d.s.traerHoy(); assert.equal(d.S.daily[AYER], undefined, 'si el servidor va por otro día, nada');
});

test('un acierto apuntado como fallo por faltar la solución se corrige al llegar; un fallo de verdad, no', async () => {
  const d = await montaje({ banco: [{ id: 1 }, { id: 2 }], daily: { [HOY]: { 9: { id: 1, a: 0 }, 10: { id: 2, a: 0 } } }, stats: { 1: { ok: 0, ko: 1 }, 2: { ok: 0, ko: 1 } }, fallos: [1, 2] });
  d.s.poner({ 1: { c: 0 }, 2: { c: 1 } }); assert.deepEqual(d.S.stats, { 1: { ok: 1, ko: 0 }, 2: { ok: 0, ko: 1 } }); assert.deepEqual(d.S.fallos, [2]);
});

test('las pasadas se piden una vez al día; si falta una, desde su día y como mucho cada 10 minutos', async () => {
  const d = await montaje({ daily: { [AYER]: { 9: { id: 7, a: 0 } } }, marca: `p1|${HOY}|0`, api: async () => ({ hasta: HOY, c: 0, banco: [] }) });
  await d.s.traerPasadas(); assert.deepEqual(d.pedidas, [`/mias?desde=${AYER}&c=0`]); await d.s.traerPasadas(); assert.equal(d.pedidas.length, 1);
  d.t += globalThis.Soluciones.ESPERA; d.api = async () => ({ hasta: HOY, c: 0, banco: [{ id: 7, c: 0 }] }); await d.s.traerPasadas(); assert.equal(d.avisos, 1, 'ha llegado: se pinta'); assert.deepEqual(d.s.faltan(), []);
  d.t += 1e9; await d.s.traerPasadas(); assert.equal(d.pedidas.length, 2, 'hoy ya no falta nada');
  const nuevo = await montaje({ marca: `p2|${HOY}|0`, api: async () => ({ hasta: HOY, c: 0, banco: [] }) }); await nuevo.s.traerPasadas(); assert.deepEqual(nuevo.pedidas, ['/mias?desde='], 'otra persona en el mismo dispositivo: todo lo suyo');
});

test('con la fecha del móvil distinta de la del servidor no se queda pidiendo sin fin', async () => {
  const d = await montaje({ daily: { [AYER]: { 9: { id: 7, a: 0 } } }, api: async r => r ? { hasta: AYER, c: 0, banco: [{ id: 8, c: 0 }] } : { ...nada, hoy: AYER } });
  d.enlaza = true; d.s.traer(); await new Promise(r => setTimeout(r, 50)); assert.equal(d.pedidas.filter(r => r).length, 1);
});

test('si falla la conexión se puede volver a pedir enseguida; sin haber entrado no se pide nada', async () => {
  const d = await montaje({ api: async () => { throw new Error('sin red'); } }); await d.s.traerHoy(); await d.s.traerPasadas(); await d.s.traerPasadas(); assert.equal(d.pedidas.length, 3);
  d.pid = ''; await d.s.traerHoy(); await d.s.traerPasadas(); assert.equal(d.pedidas.length, 3);
});

test('cuenta nueva: las 12 de su primer día pasan a la pantalla y se repinta una vez', async () => {
  const d = await montaje(), dado = []; let cambia = true;
  const s = globalThis.Soluciones.crear({ banco: { estado: () => ({}), resolver() {} }, pregunta: () => null, progreso: () => d.S, persona: () => 'p1', hoy: () => HOY, caja: { leer: () => '', guardar() {} }, marca: { leer: () => '', guardar() {} },
    api: async () => ({ ...nada, nuevo: { dia: HOY } }), guardar() {}, avisar: () => { d.avisos++; }, nuevo: x => { dado.push(x); return cambia; } });
  await s.traerHoy(); assert.equal(d.avisos, 1); cambia = false; await s.traerHoy(); assert.equal(d.avisos, 1); assert.deepEqual(dado, [{ dia: HOY }, { dia: HOY }]);
});
