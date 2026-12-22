import test from 'node:test';
import assert from 'node:assert/strict';
import '../dia.js';
import '../banco.js';

const { crear, fusionar, cubre, REINTENTO } = globalThis.Banco;

// Plan de un día: 12 horas (9 a 20), una pregunta por hora.
const DIA = '2026-12-12';
const ids = Array.from({ length: 12 }, (_, i) => 'q' + i);
const preg = n => ids.slice(0, n).map(id => ({ id, q: 'Pregunta ' + id }));
// Lo que manda el servidor a una hora dada: las horas abiertas con su pregunta, las demás a null.
const respuesta = (hora, desde) => ({
  hoy: DIA,
  plan: { [DIA]: ids.map((id, i) => (9 + i <= hora ? id : null)) },
  banco: preg(hora - 8).filter((q, i) => !desde || 9 + i === hora),
  c: 0,
});

function montaje({ copiaInicial = null, servidorCae = false, hora = 12 } = {}) {
  const avisos = [], guardadas = [], esperas = [];
  const st = { cae: servidorCae, hora, llamadas: [] };
  const banco = crear({
    servidor: { traer: async desde => { st.llamadas.push(desde); if (st.cae) throw new Error('sin red'); return respuesta(st.hora, desde); } },
    copia: { leer: async () => copiaInicial, guardar: async c => { guardadas.push(c); } },
    ahora: () => ({ dia: DIA, hora: st.hora }),
    avisar: (datos, motivo) => avisos.push({ motivo, n: datos ? datos.d.length : null }),
    reloj: { esperar: (fn, ms) => { esperas.push({ fn, ms }); return esperas.length; }, cancelar: () => {} },
  });
  return { banco, avisos, guardadas, esperas, st };
}
const copiaHasta = hora => fusionar(null, respuesta(hora));

test('sin copia y con servidor: pinta lo del servidor y lo guarda', async () => {
  const m = montaje();
  await m.banco.arrancar();
  assert.deepEqual(m.avisos, [{ motivo: 'inicio', n: 4 }]);
  assert.equal(m.guardadas.length, 1);
  assert.equal(m.banco.estado().origen, 'servidor');
  assert.equal(m.st.llamadas[0], null);
});

test('copia que cubre las horas abiertas: pinta enseguida y no repite el aviso si el servidor trae lo mismo', async () => {
  const m = montaje({ copiaInicial: copiaHasta(12) });
  await m.banco.arrancar();
  assert.deepEqual(m.avisos, [{ motivo: 'inicio', n: 4 }]);
  assert.equal(m.guardadas.length, 0, 'sin cambios no se reescribe la copia');
  assert.equal(m.st.llamadas[0], DIA, 'pide solo lo nuevo desde la copia');
});

test('copia de la hora anterior (su plan aún no tenía la nueva): pinta la copia y repinta al llegar el servidor', async () => {
  const m = montaje({ copiaInicial: copiaHasta(11), hora: 12 });
  await m.banco.arrancar();
  assert.deepEqual(m.avisos, [{ motivo: 'inicio', n: 3 }, { motivo: 'actualizado', n: 4 }]);
});

test('copia con el plan de una hora abierta pero sin su pregunta: espera al servidor antes de pintar', async () => {
  const c = copiaHasta(12); c.d = c.d.filter(q => q.id !== 'q3');
  const m = montaje({ copiaInicial: c, hora: 12 });
  await m.banco.arrancar();
  assert.deepEqual(m.avisos, [{ motivo: 'inicio', n: 4 }]);
});

test('servidor caído con copia (aunque incompleta): arranca con la copia y reintenta cada minuto', async () => {
  const m = montaje({ copiaInicial: copiaHasta(11), hora: 12, servidorCae: true });
  await m.banco.arrancar();
  assert.deepEqual(m.avisos, [{ motivo: 'inicio', n: 3 }]);
  assert.equal(m.banco.estado().origen, 'copia');
  assert.equal(m.esperas.length, 1);
  assert.equal(m.esperas[0].ms, REINTENTO);
});

test('vuelve el servidor tras un fallo: avisa «actualizado» para repintar y deja de reintentar', async () => {
  const m = montaje({ copiaInicial: copiaHasta(11), hora: 12, servidorCae: true });
  await m.banco.arrancar();
  m.st.cae = false;
  await m.esperas[0].fn();
  assert.deepEqual(m.avisos.at(-1), { motivo: 'actualizado', n: 4 });
  assert.equal(m.banco.estado().origen, 'servidor');
  assert.equal(m.banco.estado().reintentando, false);
});

test('sigue caído al reintentar: vuelve a programar el reintento sin avisar', async () => {
  const m = montaje({ copiaInicial: copiaHasta(11), hora: 12, servidorCae: true });
  await m.banco.arrancar();
  await m.esperas[0].fn();
  assert.equal(m.esperas.length, 2);
  assert.equal(m.avisos.length, 1);
});

test('ni servidor ni copia: avisa «error»', async () => {
  const m = montaje({ servidorCae: true });
  await m.banco.arrancar();
  assert.deepEqual(m.avisos, [{ motivo: 'error', n: null }]);
});

test('una copia rota cuenta como si no hubiera copia', async () => {
  const m = montaje({ copiaInicial: { hoy: DIA, d: 'roto' }, servidorCae: true });
  await m.banco.arrancar();
  assert.deepEqual(m.avisos, [{ motivo: 'error', n: null }]);
});

test('cambio de hora: refrescar trae la pregunta nueva, la junta con las de antes y avisa «refresco»', async () => {
  const m = montaje({ hora: 12 });
  await m.banco.arrancar();
  m.st.hora = 13;
  await m.banco.refrescar();
  assert.deepEqual(m.avisos.at(-1), { motivo: 'refresco', n: 5 });
  assert.equal(m.st.llamadas.at(-1), DIA);
  assert.equal(m.guardadas.length, 2);
});

test('cambio de hora sin novedades: ni aviso ni guardado', async () => {
  const m = montaje({ hora: 12 });
  await m.banco.arrancar();
  await m.banco.refrescar();
  assert.equal(m.avisos.length, 1);
  assert.equal(m.guardadas.length, 1);
});

test('cubre: la hora extra de las 20:00 solo se exige a partir de las 20', () => {
  const c = { hoy: DIA, d: ids.map(id => ({ id })), p: { [DIA]: [...ids, 'qx'] } };
  assert.equal(cubre(c, { dia: DIA, hora: 19 }), true);
  assert.equal(cubre(c, { dia: DIA, hora: 20 }), false);
});

test('cubre: un día sin plan en la copia no se da por cubierto', () => {
  assert.equal(cubre(copiaHasta(12), { dia: '2026-12-13', hora: 10 }), false);
});

test('sin reloj propio usa el del sistema sin romperse (en el navegador, setTimeout suelto daba «Illegal invocation»)', async () => {
  const real = globalThis.setTimeout, realC = globalThis.clearTimeout;
  let programado = 0;
  // Como en el navegador: falla si se llama con un «this» que no es la ventana.
  globalThis.setTimeout = function () { if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation'); programado++; return 1; };
  globalThis.clearTimeout = function () { if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation'); };
  try {
    const banco = crear({
      servidor: { traer: async () => { throw new Error('sin red'); } },
      copia: { leer: async () => copiaHasta(12), guardar: async () => {} },
      ahora: () => ({ dia: DIA, hora: 12 }),
      avisar: () => {},
    });
    await banco.arrancar();
    assert.equal(programado, 1);
    assert.equal(banco.estado().reintentando, true);
  } finally { globalThis.setTimeout = real; globalThis.clearTimeout = realC; }
});

test('una pregunta corregida sustituye a la guardada, se guarda y avisa, aunque no haya ninguna nueva', async () => {
  const avisos = [], guardadas = [], pedidos = [], vieja = copiaHasta(12);
  const b = crear({ servidor: { traer: async (desde, c) => { pedidos.push([desde, c]); return { ...respuesta(12, DIA), banco: [{ id: 'q0', q: 'CORREGIDA' }], c: 7 }; } },
    copia: { leer: async () => vieja, guardar: async c => { guardadas.push(c); } }, ahora: () => ({ dia: DIA, hora: 12 }), avisar: (d, m) => avisos.push([m, d.d.find(q => q.id === 'q0').q]) });
  await b.arrancar(); await b.refrescar();
  assert.deepEqual(pedidos, [[DIA, 0], [DIA, 7]]);
  assert.deepEqual(avisos, [['inicio', 'Pregunta q0'], ['actualizado', 'CORREGIDA']]);
  assert.deepEqual([guardadas.length, guardadas[0].d.length, guardadas[0].c], [1, 4, 7]);
});

test('una copia de antes de apuntar las correcciones se pide entera una vez', async () => {
  const pedidos = [], vieja = copiaHasta(12); delete vieja.c;
  const b = crear({ servidor: { traer: async (...a) => { pedidos.push(a); return respuesta(12, a[0]); } }, copia: { leer: async () => vieja, guardar: async () => {} }, ahora: () => ({ dia: DIA, hora: 12 }), avisar: () => {} });
  await b.arrancar(); await b.refrescar();
  assert.deepEqual(pedidos, [[null], [DIA, 0]]);
});

test('la solución ya recibida no se pierde al recargar /datos, que la manda sin ella, y se guarda en la copia (22/12)', async () => {
  const m = montaje(); await m.banco.arrancar();
  m.banco.resolver({ q0: { c: 2, que: 'Qué' } });
  await Promise.resolve(); await Promise.resolve();
  assert.equal(m.guardadas.at(-1).d.find(q => q.id === 'q0').c, 2);
  m.st.hora = 13; await m.banco.refrescar();
  const q = m.banco.estado().datos.d.find(x => x.id === 'q0');
  assert.deepEqual([q.c, q.que, q.q], [2, 'Qué', 'Pregunta q0']);
});

test('añadir antes de tener datos dice que no, para volver a pedirlo', async () => {
  const m = montaje(); assert.equal(m.banco.anadir([{ id: 'x', c: 0 }]), false);
  await m.banco.arrancar(); assert.equal(m.banco.anadir([{ id: 'x', c: 0 }]), true);
});

test('lo que llega mientras se recarga /datos no se pierde (22/12: sin las soluciones de ayer, la semana no se mandaba al ranking)', async () => {
  let suelta;
  const b = crear({ servidor: { traer: (() => { let n = 0; return async d => { if (n++) await new Promise(r => { suelta = r; }); return respuesta(12, d); }; })() }, copia: { leer: async () => null, guardar: async () => {} }, ahora: () => ({ dia: DIA, hora: 12 }), avisar: () => {} });
  await b.arrancar(); const r = b.refrescar(); await Promise.resolve();
  b.anadir([{ id: 'ayer', c: 1 }]); suelta(); await r;
  assert.equal(b.estado().datos.d.find(q => q.id === 'ayer')?.c, 1);
});
