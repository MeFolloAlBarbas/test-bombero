// Aviso de proteger el perfil: solo esos cuatro días, nunca pasado el plazo, y solo a quien le hace falta.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { aviso, aQuien } from '../scripts/aviso-proteger.mjs';

test('cuatro días, el último el de antes del cierre, y los mismos en el horario de GitHub', () => {
  const dias = Array.from({ length: 31 }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`).filter(aviso), lee = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.deepEqual(dias, ['2027-01-04', '2027-01-11', '2027-01-14', '2027-01-15']); assert.equal(aviso('2028-01-15'), null);
  const cierre = /PROT_HASTA='([\d-]+)'/.exec(lee('index.html'))[1]; assert.equal(Date.parse(cierre) - Date.parse(dias.at(-1)), 864e5); assert.match(aviso(dias.at(-1)).title, /Hoy es el último día/);
  assert.deepEqual(/cron: '23 17 ([\d,]+) 1 \*'/.exec(lee('.github/workflows/aviso-proteger.yml'))[1].split(',').map(Number), dias.map(d => +d.slice(-2)));
});
test('llega a todos los dispositivos de quien no lo ha protegido; no a los protegidos, sin perfil ni repetidos', () => {
  const T = [{ id: 'a', pid: 'p1' }, { id: 'b', pid: 'p1', viejo: 'c' }, { id: 'c', pid: 'p1' }, { id: 'd', pid: 'p2' }, { id: 'e', pid: '' }, { id: 'f' }];
  assert.deepEqual(aQuien(T, new Set(['p2'])).map(t => t.id), ['a', 'b']);
});
