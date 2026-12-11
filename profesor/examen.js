// Estrategia de examen tipo test para el profesor IA.
// Reglas del primer ejercicio de Bombero Especialista (152 plazas, 2026): 90 preguntas más 5 de
// reserva, 3 opciones (una correcta), 95 minutos; cada error resta un tercio de un acierto y la
// pregunta en blanco no puntúa.

export const REGLAS = {preguntas: 90, reserva: 5, opciones: 3, minutos: 95, penalizacion: 1 / 3};

// Valor esperado de contestar al azar entre las opciones que quedan vivas.
export function esperanza(vivas, {penalizacion = REGLAS.penalizacion} = {}) {
  if (!Number.isInteger(vivas) || vivas < 1) throw new Error('opciones vivas: entero ≥ 1');
  return 1 / vivas - (1 - 1 / vivas) * penalizacion;
}

const fraccion = x => {
  for (const d of [1, 2, 3, 6, 9, 18]) { const n = Math.round(x * d); if (Math.abs(n / d - x) < 1e-9) return d === 1 ? `${n}` : `${n}/${d}`; }
  return x.toFixed(2);
};

// Consejo según cuántas opciones se han podido descartar con seguridad (0, 1 o 2).
export function consejo(descartadas = 0, {opciones = REGLAS.opciones} = {}) {
  const vivas = opciones - descartadas;
  const e = esperanza(vivas);
  if (vivas <= 1) return {accion: 'contestar', esperanza: e, texto: 'La sabes: contéstala.'};
  if (descartadas >= 1) return {accion: 'contestar', esperanza: e,
    texto: `Has descartado ${descartadas}: entre las ${vivas} que quedan, contestar vale de media +${fraccion(e)} de punto. Contesta.`};
  return {accion: 'decidir', esperanza: e,
    texto: `Sin descartar ninguna, contestar al azar vale de media +${fraccion(e)} de punto: poco y con mucho riesgo. Si no puedes descartar ninguna, déjala para la segunda vuelta; si al final sigues igual, la decisión es tuya, pero piensa que tres fallos borran un acierto.`};
}

// Ritmo: 95 minutos para 95 preguntas (90 + 5 de reserva), unos 60 s por pregunta.
// Tres vueltas: primero las seguras, luego las dudosas y, al final, revisión de la hoja.
export function planTiempo({preguntas = REGLAS.preguntas, reserva = REGLAS.reserva, minutos = REGLAS.minutos, revision = 10} = {}) {
  const total = preguntas + reserva;
  const util = minutos - revision;
  const segundos = Math.floor(util * 60 / total);
  const controles = [1 / 3, 2 / 3, 1].map(f => ({minuto: Math.round(util * f), pregunta: Math.round(total * f)}));
  return {
    segundosPorPregunta: segundos, controles, revision,
    vueltas: [
      'Primera vuelta: contesta las que sabes seguro y marca las dudosas; no te atasques más de un minuto.',
      'Segunda vuelta: vuelve a las dudosas y contesta las que puedas descartar al menos una opción.',
      `Últimos ${revision} minutos: pasa a la hoja lo que falte y revisa que cada número coincide.`,
    ],
  };
}

// ---------- Palabras y patrones trampa (avisos genéricos: no dicen cuál es la correcta) ----------
const quita = s => String(s ?? '').replace(/<[^>]+>/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ABSOLUTOS = /\b(siempre|nunca|jamas|solo|solamente|unicamente|todos?|todas?|ninguno|ninguna|en ningun caso|en todo caso|exclusivamente|totalmente)\b/;
const EXCEPCION = /\b(salvo|excepto|a excepcion de|menos)\b/;

function palabras(s) { return new Set(quita(s).match(/[a-z0-9ñ]+/g) || []); }
function parecido(a, b) {
  const A = palabras(a), B = palabras(b);
  const inter = [...A].filter(x => B.has(x)).length;
  return inter / Math.max(1, new Set([...A, ...B]).size);
}

export function detectarTrampas(q) {
  const avisos = [];
  const enunciado = String(q && q.q || '');
  const opciones = (q && q.o) || [];
  if (/\bNO\b/.test(enunciado.replace(/<[^>]+>/g, '')) || /\bincorrect[ao]\b|\bfals[ao]\b/i.test(quita(enunciado))) {
    avisos.push({tipo: 'negativa', texto: 'Pregunta en negativo («NO», «incorrecta», «falsa»): buscas la opción que NO se cumple. Repasa cada una y pregúntate «¿esto sí lo dice el manual?».'});
  }
  if (EXCEPCION.test(quita(enunciado))) avisos.push({tipo: 'excepcion', texto: 'El enunciado tiene una excepción («salvo», «excepto»): la respuesta es lo que queda fuera de la regla.'});
  const absolutas = opciones.filter(o => ABSOLUTOS.test(quita(o))).length;
  if (absolutas) avisos.push({tipo: 'absolutos', texto: 'Hay absolutos («siempre», «nunca», «solo»…). Suelen ser falsos, pero no siempre: si el manual da una regla cerrada, el absoluto es justo la correcta. No descartes solo por la palabra.'});
  const numeros = opciones.map(o => (quita(o).match(/\d+(?:[.,]\d+)?/g) || []));
  if (numeros.filter(n => n.length).length >= 2) avisos.push({tipo: 'cifras', texto: 'Cifras parecidas: recuerda el dato exacto y su unidad; el examen cambia un número o el orden de un intervalo.'});
  let casiIguales = false;
  for (let i = 0; i < opciones.length; i++) for (let j = i + 1; j < opciones.length; j++) if (parecido(opciones[i], opciones[j]) >= 0.6) casiIguales = true;
  if (casiIguales) avisos.push({tipo: 'casi-iguales', texto: 'Dos opciones casi iguales: lee palabra a palabra; la diferencia (un «y», un «o», un complemento) decide.'});
  return avisos;
}

// Ficha especial del libro: pública (son las bases del examen y técnica de test, no el temario).
export const FICHA_EXAMEN = {
  id: 'examen-tipo-test', tema: 'Estrategia de examen', concepto: 'Cómo afrontar el test: penalización, blancos, descartes y tiempo', nivel: 'examen',
  porque: 'Cada error resta un tercio de un acierto. Por eso contestar al azar entre tres opciones vale de media muy poco (+1/9 de punto), pero en cuanto descartas una con seguridad el valor sube a +1/3. La nota la decide más cuándo contestas que cuánto sabes de más.',
  sencillo: 'Contesta lo que sabes. Si puedes descartar una opción con seguridad, contesta: compensa. Si no puedes descartar ninguna, déjala para el final. Lee el enunciado entero (ojo con el «NO» y el «salvo»), desconfía de las cifras parecidas y de las opciones casi iguales. Tienes 95 minutos para 95 preguntas (90 y 5 de reserva): un minuto por pregunta y diez minutos para revisar.',
  analogia: {texto: 'Es como apostar con una moneda trucada a tu favor: si quitas una opción, la apuesta te sale a cuenta; a ciegas, casi te quedas igual y arriesgas.', limite: 'La media solo se cumple con muchas preguntas; en una sola puedes perder. Y si tu «descarte» está equivocado, la cuenta deja de valer.'},
  esquema: {tipo: 'tabla', titulo: 'Valor medio de contestar (error = −1/3)', columnas: ['Opciones descartadas', 'Quedan', 'Valor medio'], filas: [['0', '3', '+1/9'], ['1', '2', '+1/3'], ['2', '1', '+1 (la sabes)']]},
  mnemotecnia: {regla: 'Quita una y dispara; con tres, espera.', explica: 'Si descartas una con seguridad, contesta. Si siguen vivas las tres, déjala para la segunda vuelta.'},
  trampas: [
    'Preguntas en negativo («¿cuál NO…?»): se buscan las que sí cumplen y queda la que sobra.',
    'Absolutos («solo», «siempre»): suelen ser falsos, pero a veces el manual da una regla cerrada y el absoluto es la correcta.',
    'Cifras e intervalos parecidos: el examen cambia un número o la unidad.',
    'Opciones casi iguales: la diferencia está en una palabra.',
    'Tres errores anulan un acierto: no rellenes por rellenar.',
  ],
  preguntas: [919, 932, 920, 2378, 18],
  citas: [{manual: 'Examen teórico 152 plazas', pagina: 1}],
};

export function respuestaExamen(q, {descartadas = 0} = {}) {
  const c = consejo(descartadas);
  const t = detectarTrampas(q).map(a => `- ${a.texto}`);
  return [c.texto, ...(t.length ? ['Ojo con esta pregunta:', ...t] : [])].join('\n');
}
