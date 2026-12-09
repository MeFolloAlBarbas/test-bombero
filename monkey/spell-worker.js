// Worker de ortografía de Monkey.
//
// Analiza los campos de una tarjeta fuera del hilo principal: cargar el diccionario
// (unos 680 KB) y calcular sugerencias puede tardar, y estudiar no debe esperar.
// No envía nada a ningún servidor: usa el diccionario local de la web.
import { analyzeHtml, loadSpell } from './spell.js?v=1796815965';

let dictionary = null;
function spell() {
  if (!dictionary) dictionary = loadSpell();
  return dictionary;
}

self.onmessage = async event => {
  const message = event.data || {};
  if (message.type !== 'analyze') return;
  try {
    const engine = await spell();
    const whitelist = new Set(Array.isArray(message.whitelist) ? message.whitelist : []);
    const ignored = message.ignored || {};
    const issues = {};
    for (const [field, value] of Object.entries(message.fields || {})) {
      issues[field] = analyzeHtml(String(value ?? ''), {
        spell: engine,
        whitelist,
        ignoredWords: new Set(ignored[field] || [])
      }).issues;
    }
    self.postMessage({ type: 'result', id: message.id, issues });
  } catch (error) {
    self.postMessage({
      type: 'error',
      id: message.id,
      message: String((error && error.message) || error)
    });
  }
};
