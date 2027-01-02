// Dos ventanas con el mismo Test guardado (ventanas.js): ninguna borra lo de la otra.
import test from 'node:test';
import assert from 'node:assert/strict';
import { entreVentanas } from '../ventanas.js';
import { crearCola } from '../cola.js';

const tanda = (id, a = [null, null, null]) => ({ id, tipo: 'sim', a, i: 0, s: 5400 });
function dos(inicio) {
  const caja = { t: JSON.stringify(inicio) };
  const abre = () => { const M = JSON.parse(caja.t); return { M, guarda: entreVentanas({ M, crudo: () => caja.t, escribe: x => { caja.t = JSON.stringify(x); }, listas: ['envios'] }) }; };
  return { A: abre(), B: abre(), ya: () => JSON.parse(caja.t) };
}

test('un simulacro empezado en una ventana sigue ahí cuando la otra guarda lo suyo', () => {
  const { A, B, ya } = dos({ envios: [], aj: { n: 20 } });
  A.M.sim = tanda(7, [1, null, null]); A.guarda();
  B.M.aj = { n: 40 }; B.guarda();
  assert.deepEqual([ya().sim.a, ya().aj.n], [[1, null, null], 40]);
});
test('la misma tanda en las dos: se juntan las respuestas y el objeto sigue siendo el mismo', () => {
  const { A, B, ya } = dos({ envios: [], sim: tanda(7) }), R = B.M.sim;
  A.M.sim.a[0] = 1; A.guarda(); R.a[2] = 0; R.s = 5000; B.guarda();
  assert.deepEqual(ya().sim.a, [1, null, 0]); assert.equal(B.M.sim, R);
});
test('acabada o descartada en una, la otra no la devuelve aunque pare su reloj', () => {
  const { A, B, ya } = dos({ envios: [], sim: tanda(7) });
  delete A.M.sim; A.M.envios.push({ id: 7, a: [1] }); A.guarda();
  B.M.sim.s = 5300; B.guarda();
  assert.equal(ya().sim, undefined); assert.deepEqual(ya().envios, [{ id: 7, a: [1] }]);
});
test('lo que espera sin conexión en las dos sale entero, y lo ya enviado por una no lo vuelve a poner la otra', async () => {
  const { A, B, ya } = dos({ envios: [{ id: 1 }] });
  A.M.envios.push({ id: 2 }); A.guarda(); B.M.envios.push({ id: 3 }); B.guarda();
  assert.deepEqual(ya().envios.map(x => x.id), [1, 2, 3]);
  const van = [], cola = crearCola({ ver: () => B.M.envios, guarda: B.guarda, envia: async x => { van.push(x.id); if (x.id === 1) { A.guarda(); A.M.envios.shift(); A.guarda(); B.M.aj = 1; B.guarda(); } } });
  await cola.vacia();
  assert.deepEqual([van, ya().envios], [[1, 2, 3], []], 'mientras B manda la 1, A ya la ha quitado: B no se salta ninguna');
});
