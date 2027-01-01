// Comprobar colección (monkey/comprobar.js): tarjetas con menos progreso que su historial.
import test from 'node:test';
import assert from 'node:assert/strict';
import {historial,atrasadas,todas} from '../monkey/comprobar.js';
import {answerCard} from '../monkey/core.js';

const T = Date.UTC(2026, 11, 14, 9), DIA = 864e5, cfg = { timezone: 'Europe/Madrid' };
// Lo que deja estudiar una tarjeta: la tarjeta y su historial (como el store reviews).
function estudia(card, notas) {
  let c = { ...card }; const reviews = [];
  notas.forEach((g, i) => { const t = T + i * DIA, r = answerCard(c, g, t, cfg);
    reviews.push({ id: 'r' + i, operationId: 'A:' + i, cardId: c.id, grade: g, fromPhase: r.fromPhase, toPhase: r.toPhase, answeredAt: t, intervalMs: r.intervalMs, dueDay: r.card.dueDay, dueAt: r.card.dueAt });
    c = r.card; });
  return { c, reviews };
}

test('una tarjeta que volvió a «nueva» por error se rehace con su historial; la que está al día no se toca', () => {
  const { c, reviews } = estudia({ id: 'a', phase: 'new' }, ['good', 'good', 'again', 'good']);
  const rota = { id: 'a', phase: 'new', dueKind: 'new', totalResponses: 0 }, bien = { ...c, id: 'b' };
  const L = atrasadas([rota, bien], historial(reviews.concat(reviews.map(r => ({ ...r, cardId: 'b' })))), cfg);
  assert.equal(L.length, 1); const [[tarjeta, cambios]] = L;
  assert.equal(tarjeta, rota);
  assert.equal(cambios.phase, c.phase); assert.equal(cambios.dueDay, c.dueDay); assert.equal(cambios.totalResponses, 4);
  assert.equal(cambios.lastAnsweredAt, c.lastAnsweredAt);
});

test('el historial que llega de otro dispositivo cuenta igual, sin repetir respuestas', () => {
  const { c, reviews } = estudia({ id: 'a', phase: 'new' }, ['good', 'good']);
  const F = { new: 'n', learning: 'l', relearning: 'e', review: 'r' };
  const empaquetado = reviews.map(r => [r.cardId, r.answeredAt.toString(36), r.grade[0], F[r.toPhase], Math.round(r.intervalMs).toString(36), r.dueDay, F[r.fromPhase]]);
  const h = historial([reviews[0]], { '2026-12-14|B': empaquetado });
  assert.equal(h.get('a').length, 2, 'la de aquí y la del otro son la misma: una vez');
  const [[, cambios]] = atrasadas([{ id: 'a', phase: 'new' }], h, cfg);
  assert.equal(cambios.phase, c.phase); assert.equal(cambios.totalResponses, 2); assert.equal(cambios.dueDay, c.dueDay);
});

test('las respuestas traídas de Anki y las tarjetas borradas no cuentan', () => {
  const h = historial([{ id: 'x', source: 'anki', cardId: 'a', answeredAt: T, grade: 'good' }]);
  assert.equal(atrasadas([{ id: 'a', phase: 'new' }], h, cfg).length, 0);
  const { reviews } = estudia({ id: 'a', phase: 'new' }, ['good']);
  assert.equal(atrasadas([{ id: 'a', phase: 'new', deletedAt: 5 }], historial(reviews), cfg).length, 0);
});

test('lo deshecho a propósito («Volver a como estaba», «Repetir demo») no vuelve', () => {
  const { reviews } = estudia({ id: 'a', phase: 'new' }, ['good', 'good']);
  assert.equal(atrasadas([{ id: 'a', phase: 'new', deshechaEn: T + 5 * DIA }], historial(reviews), cfg).length, 0);
  const despues = { ...reviews[1], id: 'z', operationId: 'B:z', answeredAt: T + 6 * DIA };
  assert.equal(atrasadas([{ id: 'a', phase: 'new', deshechaEn: T + 5 * DIA }], historial([...reviews, despues]), cfg).length, 1, 'lo respondido después sí');
});
test('la previsión cuenta las respuestas de todos los aparatos y sale igual en cada uno', () => {
  const r = (cardId, t, grade = 'good') => ({ cardId, answeredAt: t, grade, toPhase: 'review', fromPhase: 'learning', intervalMs: 864e5, dueDay: '2027-01-02', operationId: cardId + t });
  const fila = x => [x.cardId, x.answeredAt.toString(36), x.grade[0], 'r', x.intervalMs.toString(36), x.dueDay, 'l'];
  const A = [r('a', 1798000000000), r('b', 1798000060000, 'again')], B = [r('a', 1798100000000, 'hard')], deAnki = { cardId: 'z', answeredAt: 1790000000000, grade: 'good', source: 'anki' };
  const clave = L => L.map(x => [x.cardId, x.answeredAt, x.grade, x.fromPhase, x.intervalMs].join()).sort();
  const enA = todas(A, { '2026-12-23|B': B.map(fila) }), enB = todas(B, { '2026-12-22|A': A.map(fila), '2026-12-22|A2': A.map(fila) });
  assert.deepEqual(clave(enA), clave(enB)); assert.equal(enA.length, 3);
  assert.equal(todas([...A, deAnki], {}).length, 3, 'las traídas de Anki siguen contando');
});
