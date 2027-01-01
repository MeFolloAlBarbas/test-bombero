// La tanda de Test (24/12/2026): las preguntas que se están respondiendo, qué se ha marcado y cuánto tiempo queda. No pinta ni guarda ni envía:
// test-pantalla.js enseña lo que hay aquí y lo guarda. Así el reloj y la entrega se prueban sin navegador (tests/tanda.test.js).
//
// Una tanda es un objeto que se guarda tal cual: {id, tipo: 'sim' | 'tema', modo: 'practica' | 'simulacro', temas, qs: preguntas, ord: orden de las
// opciones de cada una, a: opción marcada o null, i: la que se ve, vis: vistas, dud: dudosas, s: segundos que quedan (solo 'sim'), demo?}
// El Open no la usa: su tiempo lo lleva el servidor y no se para.
export const nueva = (r, { tipo, modo, temas, segundos, demo, baraja }) => ({ id: r.id, tipo, modo, temas, qs: r.preguntas, ord: r.preguntas.map(() => baraja()), a: r.preguntas.map(() => null), ...(r.av && { av: r.av }), ...(r.extra && { extra: r.extra }), i: 0, vis: [], dud: [], ...(demo && { demo }), ...(segundos && { s: segundos }) });

export const contestadas = r => r.a.filter(x => x !== null).length;
/** Marca una opción; la misma otra vez la quita. En práctica ya se ha visto la buena: no se cambia. Devuelve si ha valido. */
export function responde(r, o) { if (r.modo === 'practica' && r.a[r.i] !== null) return false; r.a[r.i] = r.a[r.i] === o ? null : o; return true; }
/** Pasa a la pregunta i, si existe. */
export function ve(r, i) { if (!(i >= 0 && i < r.qs.length)) return false; r.i = i; return true; }
export function duda(r) { r.dud = r.dud.includes(r.i) ? r.dud.filter(x => x !== r.i) : [...r.dud, r.i]; }
/** Cómo va la pregunta i: 'ok', 'ko', 'm' (contestada, sin decir si bien), 'bl' (en blanco) o '' (sin ver). fin: ya entregada. */
export function estado(r, i, fin) { const a = r.a[i]; return a !== null ? r.modo === 'practica' || fin ? a === r.qs[i].c ? 'ok' : 'ko' : 'm' : fin || r.vis.includes(i) && i !== r.i ? 'bl' : ''; }
/** Al acabar se repasan las falladas y en blanco o, si no hay ninguna, todas. */
export function repaso(r) { const todas = r.qs.map((_, i) => i), m = todas.filter(i => r.a[i] !== r.qs[i].c); return m.length ? m : todas; }
/** La siguiente (k > 0) o la anterior de las de repaso; undefined si no hay. */
export const vecina = (r, k) => k > 0 ? repaso(r).find(i => i > r.i) : repaso(r).filter(i => i < r.i).pop();

// El reloj: solo corre con el simulacro a la vista y sin pausar. La pantalla lo mira cada medio segundo; si de una vez a otra ha pasado mucho más, el
// aparato estaba suspendido (o ha cambiado de hora) y ese rato no cuenta.
const SALTO = 10;
export function crearReloj(ahora = Date.now) {
  let r = null, antes = 0;
  /** Descuenta lo pasado. Devuelve si está en marcha. */
  function tic() { if (!r) return false; const t = ahora(), d = (t - antes) / 1000; antes = t; if (d > 0) r.s -= Math.min(d, SALTO); return true; }
  return {
    tic,
    anda(tanda) { if (r || tanda?.tipo !== 'sim') return; r = tanda; antes = ahora(); },
    /** Lo para. Devuelve si estaba en marcha: hay que guardar la tanda. */
    para() { const iba = tic(); r = null; return iba; },
    /** Segundos enteros que quedan. */
    queda(tanda) { if (tanda === r) tic(); return Math.max(0, Math.ceil(tanda.s)); },
  };
}
