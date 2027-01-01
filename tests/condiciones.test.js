// Lo que prometen las condiciones de compra es lo que da el servidor: si cambia un tope, hay que cambiar el texto.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { topeDia } from '../monkey/abiertos.js';
import { SIN_ESTUDIAR } from '../servidor/src/mazos.js';
import { TOPE, NUEVAS_SEMANA } from '../servidor/src/test.js';

test('los topes de las condiciones son los del servidor', () => {
  const html = fs.readFileSync(new URL('../condiciones.html', import.meta.url), 'utf8'), m = html.match(/como mucho (\d+) tarjetas nuevas al día \((\d+) en febrero, (\d+) en marzo y (\d+) de abril a junio\)/);
  assert.ok(m, 'la frase de los topes');
  const [, base, feb, mar, abr] = m.map(Number), dice = [base, feb, mar, abr, abr, abr, base, base, base, base, base, base];
  assert.deepEqual(dice, dice.map((_, i) => topeDia(`2027-${String(i + 1).padStart(2, '0')}-15`)));
  const ficha = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(ficha.split(`de ${Math.min(...dice)} a ${Math.max(...dice)} tarjetas nuevas al día`).length, 3, 'la ficha de los dos planes con tarjetas');
  for (const t of [`${TOPE} preguntas de Test al día`, `${NUEVAS_SEMANA.toLocaleString('es-ES', { useGrouping: 'always' })} preguntas de Test nuevas por semana`, `${SIN_ESTUDIAR} tarjetas nuevas sin estudiar`]) assert.ok(html.includes(t), t);
});
