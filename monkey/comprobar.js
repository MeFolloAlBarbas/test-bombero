// Comprobar colección (19/12/2026), como «Comprobar base de datos» de Anki: busca tarjetas con menos progreso que su historial de
// respuestas (el de este dispositivo y el que llega de los demás por la nube) y dice cómo dejarlas. No escribe: la pantalla lo guarda
// por la Colección, que lo marca para sincronizar. Pruebas en tests/comprobar.test.js.
//
// Una tarjeta va atrasada si su historial tiene respuestas posteriores a su última respuesta (p. ej., volvió a «nueva» por error,
// como el 18/12). Se rehace respondiéndolas una a una desde su estado actual, como al estudiar, y se termina con lo que guardó la
// última respuesta (fase y vencimiento). Lo que el historial no guarda, como las fechas movidas por el reparto, no se recupera.
// Lo deshecho a propósito no vuelve: la tarjeta guarda cuándo (deshechaEn, como el registro «manual» de Anki al reiniciar) y no cuentan
// las respuestas de antes de ese momento («Volver a como estaba»). La demo no se comprueba: es un simulacro.
import {answerCard,instantForDayStart} from './core.js?v=1';

const FASE = { n: 'new', l: 'learning', e: 'relearning', r: 'review' };
/** Historial de una tarjeta, sin repetir: las respuestas de aquí (store reviews) y las de los demás (ajustes syncHistorial). */
export function historial(reviews = [], otros = {}) {
  const out = new Map(), pon = r => { if (!r.cardId || !r.answeredAt) return; const k = r.cardId + '|' + r.answeredAt; if (!out.has(k)) out.set(k, r); };
  for (const r of reviews) if (r.operationId && !r.source) pon(r);
  for (const L of Object.values(otros || {})) for (const x of Array.isArray(L) ? L : [])
    // Antes del 19/12 la fase iba con su inicial y «r» valía para repaso y reaprendizaje: de esas, solo se fía la «n» y la «l».
    pon({ cardId: x[0], answeredAt: parseInt(x[1], 36), grade: { a: 'again', h: 'hard', g: 'good' }[x[2]] || 'good', toPhase: x.length > 6 || x[3] !== 'r' ? FASE[x[3]] : undefined, intervalMs: parseInt(x[4] || '0', 36), dueDay: x[5] || null, fromPhase: FASE[x[6]] });
  const porTarjeta = new Map();
  for (const r of out.values()) (porTarjeta.get(r.cardId) || porTarjeta.set(r.cardId, []).get(r.cardId)).push(r);
  for (const L of porTarjeta.values()) L.sort((a, b) => a.answeredAt - b.answeredAt);
  return porTarjeta;
}

/** Las respuestas de aquí (también las traídas de Anki) y las de los demás aparatos, sin repetir: así la previsión sale igual en todos. */
export function todas(reviews = [], otros = {}) {
  const ya = new Set(reviews.map(r => r.cardId + '|' + r.answeredAt));
  return [...reviews, ...[...historial([], otros).values()].flat().filter(r => !ya.has(r.cardId + '|' + r.answeredAt))];
}

/** [[tarjeta, cambios]] de las tarjetas atrasadas respecto a su historial. config: los ajustes de Monkey (método, semana, zona). */
export function atrasadas(cards, porTarjeta, config = {}) {
  const out = [];
  for (const card of cards) {
    if (card.deletedAt) continue;
    const L = porTarjeta.get(card.id), desde = Math.max(Number(card.lastAnsweredAt) || 0, Number(card.deshechaEn) || 0), faltan = (L || []).filter(r => r.answeredAt > desde);
    if (!faltan.length) continue;
    let c = { ...card };
    for (const r of faltan) { if (r.fromPhase) c.phase = r.fromPhase; c = answerCard(c, r.grade, r.answeredAt, config).card; }
    const u = faltan.at(-1);
    if (u.toPhase) c.phase = u.toPhase;
    if (u.dueDay) { c.dueDay = u.dueDay; c.dueAt = c.dueKind === 'calendar' ? instantForDayStart(u.dueDay, config.timezone) : u.answeredAt + (Number(u.intervalMs) || 0); }
    const cambios = Object.fromEntries(Object.entries(c).filter(([k, v]) => k !== 'revision' && k !== 'updatedAt' && JSON.stringify(v) !== JSON.stringify(card[k])));
    out.push([card, cambios]);
  }
  return out;
}
