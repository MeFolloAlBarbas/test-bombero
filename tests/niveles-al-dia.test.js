import test from 'node:test';
import assert from 'node:assert/strict';
import { alDia } from '../scripts/niveles-al-dia.mjs';
const { Cartas } = globalThis;
test('los niveles del ranking pasan a la curva nueva una sola vez, sin tocar lo demás de la fila', () => {
  assert.equal(alDia('3.210.4.3.38', '3.210.4.3.38'), '3.210.4.3.18');
  assert.equal(alDia('0.5.1.0.39', '0.5.1.0.38'), '0.5.1.0.19', 'siguió con la web antigua y subió uno');
  assert.equal(alDia('3.210.4.3.18', '3.210.4.3.38'), null, 'ya ha entrado, o ya se ha corregido');
  for (const c of [undefined, '', '3.210.4', '3.210.4.3', '3.210.4.3.1']) assert.equal(alDia(c, c), null);
  assert.equal(alDia('3.210.4.3.12', '3.210.4.3'), null, 'sin nivel a las 15:11 no se sabe con qué curva se escribió');
  const viejo = x => { let n = 1; while (x >= Math.round(6 * n + n ** 3 / 15.5)) n++; return n; };
  for (let x = 0; x < 30000; x += 7) { const c = '1.1.1.1.' + viejo(x), n = Cartas.nivelDe(alDia(c, c) || c), real = Cartas.nivel(x).n;
    assert.ok(n <= real || real === 1, `${x}: ${n} > ${real}`); assert.ok(real - n <= 2, `${x}: ${n} y ${real}`);
    if (viejo(x) > 1) assert.ok(real < viejo(x), `${x}: la nueva no da menos`); }
});
