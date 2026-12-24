// La demo es un teatrillo (Pedro, 24/12/2026): se estudia como un mazo de verdad, pero no se guarda ninguna respuesta. Lleva la lista en memoria y
// ofrece a main.js lo mismo que la sesión de verdad (sesion.js); al salir se olvida y la próxima vez empieza de nuevo. No recibe la base de datos: no puede escribir.
import { CARD_PROGRESS_FIELDS } from './backup.js?v=1';
import { faltaTexto } from './plataforma.js?v=1';

const NO = new Set(['movedDeckId', 'deletedAt', 'conflict', 'orphan', 'revision']);
const CERO = ['sourceReviewCount', 'monkeyReviewCount', 'monkeyAgain', 'monkeyHard', 'monkeyGood', 'monkeyLapses', 'monkeyScoreSum', 'reviewCount', 'lapses', 'reviewFailures', 'totalResponses', 'totalAgain', 'totalHard', 'totalGood', 'scoreSum'];
// Como recién salida del mazo, aunque en este dispositivo tenga progreso de cuando la demo lo guardaba.
const NUEVA = { ...Object.fromEntries(CARD_PROGRESS_FIELDS.filter(k => !NO.has(k)).map(k => [k, null])), ...Object.fromEntries(CERO.map(k => [k, 0])), phase: 'new', nominalInterval: 0, dueAt: 0, dueKind: 'new', recentHistory: [], monkeyHistory: [] };

// cartas(ambito) → las de la demo, en su orden · hoy() → el día · traer(tareas, porId): el mismo que usa la sesión para pedir los textos que faltan
export function crearTeatro({ cartas, hoy, traer }) {
  let fila = null, ambito = new Set(), cola = [], roja = new Set(), hechas = { new: 0, learning: 0, review: 0 };
  const nada = async () => null;
  const cara = c => ({ ...c, ...NUEVA, suspended: false, ...(roja.has(c.id) && { phase: 'learning', dueKind: 'short', dueAt: Date.now(), dueDay: hoy() }) });
  const tareas = () => cola.map(c => ({ id: 'demo:' + c.id, cardId: c.id, deckId: c.deckId, status: 'pending' }));
  return {
    async abrir(mazos) { ambito = mazos; fila = { id: 'demo', day: hoy(), status: 'active' }; cola = cartas(mazos); roja = new Set(); hechas = { new: 0, learning: 0, review: 0 }; },
    async siguiente() {
      const f = fila; if (!f || !cola.length) return null;
      await traer(tareas(), new Map(cola.map(c => [c.id, c])));
      if (fila !== f) return null;
      while (cola.length && faltaTexto(cola[0])) cola.shift();   // sin conexión: se sigue con las que ya tienen texto
      return cola[0] ? cara(cola[0]) : null;
    },
    prevista: actual => (cola[0] && cola[0].id !== actual.id && !faltaTexto(cola[0]) ? cara(cola[0]) : null),   // se pregunta con la respuesta ya dada
    // «Otra vez» la manda al final y vuelve en rojo; con cualquier otra nota ya no sale.
    async responder(nota) {
      const c = cola.shift(), otra = nota === 'again';
      if (otra) { roja.add(c.id); cola.push(c); } else hechas[roja.delete(c.id) ? 'learning' : 'new']++;
      return { teatro: true };
    },
    cuentas: () => ({ new: cola.length - roja.size, learning: roja.size, review: 0 }),
    hechas: () => ({ ...hechas }),
    cerrar() { fila = null; cola = []; roja = new Set(); ambito = new Set(); },
    // Lo que la sesión de verdad hace con lo guardado, aquí no tiene nada que hacer.
    deshacer: nada, ampliar: nada, buscarExtras: nada, estudiarExtras: nada, mirarEsperas: nada, activar: nada, completarNuevas: nada, conciliar: nada, mudar: nada,
    get fila() { return fila; }, get ambito() { return ambito; }, get tareas() { return tareas(); }, extras: [], proxima: null,
  };
}
