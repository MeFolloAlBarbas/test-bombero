// Worker de ortografía de Monkey.
//
// Analiza fuera del hilo principal: cargar el diccionario (unos 680 KB) y calcular sugerencias puede tardar, y estudiar
// o navegar no debe esperar. No envía nada a ningún servidor: usa el diccionario local de la web.
// - 'analyze': los campos de una tarjeta.
// - 'analyzeMany' (9/12): toda la colección de una vez, con avisos de progreso; cada palabra se mira una sola vez.
import { analyzeHtml, loadSpell, setVocabulario } from './spell.js?v=1796900446';

let dictionary = null, vocabFirma = '';
function spell() {
  if (!dictionary) dictionary = loadSpell();
  return dictionary;
}
function vocabulario(message) {
  if (!message.vocab || message.vocabFirma === vocabFirma) return;
  vocabFirma = message.vocabFirma || '';
  setVocabulario(message.vocab);
}
function analizar(engine, fields, ignored, whitelist) {
  const issues = {};
  for (const [field, value] of Object.entries(fields || {})) {
    issues[field] = analyzeHtml(String(value ?? ''), { spell: engine, whitelist, ignoredWords: new Set((ignored || {})[field] || []) }).issues;
  }
  return issues;
}

self.onmessage = async event => {
  const message = event.data || {};
  if (message.type !== 'analyze' && message.type !== 'analyzeMany') return;
  try {
    const engine = await spell();
    vocabulario(message);
    const whitelist = new Set(Array.isArray(message.whitelist) ? message.whitelist : []);
    if (message.type === 'analyze') {
      self.postMessage({ type: 'result', id: message.id, issues: analizar(engine, message.fields, message.ignored, whitelist) });
      return;
    }
    const cards = message.cards || [], out = {};
    let last = Date.now();
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      out[c.id] = analizar(engine, c.fields, c.ignored, whitelist);
      if (Date.now() - last > 120) { last = Date.now(); self.postMessage({ type: 'progress', id: message.id, done: i + 1, total: cards.length }); }
    }
    self.postMessage({ type: 'result', id: message.id, issues: out });
  } catch (error) {
    self.postMessage({ type: 'error', id: message.id, message: String((error && error.message) || error) });
  }
};
