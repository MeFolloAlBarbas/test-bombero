import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../texto.js';

const { escapar, esc } = globalThis.Texto;
const NB = ' ';

test('escapar: el texto nunca se convierte en HTML', () => {
  assert.equal(escapar(`<b>"Tom" & 'Jerry'</b>`), '&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
});

test('null y undefined salen vacíos, no «undefined»', () => {
  assert.equal(esc(undefined), '');
  assert.equal(esc(null), '');
  assert.equal(escapar(undefined), '');
  assert.equal(esc(0), '0');
});

test('esc: número y unidad no se separan', () => {
  assert.equal(esc('Bridas de 1 m a 0,5 m: carga'), `Bridas de 1${NB}m a 0,5${NB}m: carga`);
  assert.equal(esc('15 % y 400 V'), `15${NB}% y 400${NB}V`);
  assert.equal(esc('5 a 7 l/min'), `5 a 7${NB}l/min`);
  assert.equal(esc('20 °C'), `20${NB}°C`);
});

test('esc: no toca palabras que empiezan como una unidad', () => {
  for (const t of ['3 meses', '2 años', 'tipo 2 de', '4 lados', '1 a 3', '10 litros']) assert.equal(esc(t), t);
});

test('escapar no aplica la tipografía (contenido de las tarjetas, tal cual)', () => {
  assert.equal(escapar('0,5 m'), '0,5 m');
});

test('esc escapa igual que escapar', () => {
  assert.equal(esc('<i>5 m</i>'), `&lt;i&gt;5${NB}m&lt;/i&gt;`);
});

test('el «Ojo» que repite no sale, salvo a quien no puede abrir el temario en todas', () => {
  const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), a = s.indexOf('function explCorta('), f = s.slice(a, s.indexOf('\n// Texto del temario', a));
  const sale = (q, o, paga, key = '2027-01-02') => new Function('Dia', 'testSi', 'teIc', 'tuError', 'esc', 'madrid', 'invitado', f + ';return explCorta')({ sinSolucion: () => false }, () => paga, () => '', () => '', x => x, () => ({ key }), () => false)({ id: 1, c: 0, porque: 'p', ojo: 'o', f: 'f', ...q }, o).includes('>Ojo<');
  const te = ['Art. 1', 0];
  assert.deepEqual([sale({ te, oj: -1 }, 1, false, '2027-01-01'), sale({ te: [...te, 1], oj: -1 }, 1, false)], [false, false], 'hasta el 1 de enero y en la demo, todos lo abren siempre');
  assert.deepEqual([sale({ te }, 1, true), sale({ te, oj: -1 }, 1, true), sale({ te, oj: -1 }, 1, false), sale({ oj: -1 }, 1, false), sale({ te, oj: 1 }, 1, false), sale({ te, oj: 1 }, 2, true)], [true, false, true, false, false, true]);
});
