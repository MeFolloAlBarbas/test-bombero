import test from 'node:test';
import assert from 'node:assert/strict';
import { curva, estira } from '../monkey/ola.js';

test('la ola pasa por cada punto y no se sale de ellos', () => {
  assert.equal(curva([[0, 5]]), 'M0,5');
  assert.equal(curva([[0, 5], [10, 1]]), 'M0,5C5,5 5,1 10,1');
});
test('de una lista a otra más larga o más corta, con sus extremos', () => {
  assert.deepEqual(estira([0, 10], 3), [0, 5, 10]);
  assert.deepEqual(estira([1, 2, 3, 4, 5], 3), [1, 3, 5]);
  assert.deepEqual(estira([7], 3), [7, 7, 7]);
  assert.deepEqual(estira([3, 4], 1), [3]);
});
