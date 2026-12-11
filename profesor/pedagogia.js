// Pedagogía del profesor IA: modos de explicación, cambio de estrategia cuando el alumno no
// entiende, abstención si la evidencia es débil, antichivatazo y mensajes cortos para un modelo
// pequeño. Funciona igual con modelo (construye los mensajes) que sin él (responde con la ficha).

export const MODOS = {
  facil:       {nombre: 'Explícamelo fácil', pide: 'Explícalo con palabras sencillas, como a alguien que parte de cero.'},
  noEntiendo:  {nombre: 'No lo entiendo', pide: 'El alumno no lo ha entendido: cambia de estrategia.'},
  porque:      {nombre: '¿Por qué?', pide: 'Explica la causa (física, química, legal u operativa), no solo el dato.'},
  esquema:     {nombre: 'Esquema', pide: 'Responde con un esquema breve: pasos numerados, árbol o tabla.'},
  mnemotecnia: {nombre: 'Regla mnemotécnica', pide: 'Da una regla mnemotécnica que no deforme el contenido y explica cómo se usa.'},
  prueba:      {nombre: 'Ponme a prueba', pide: 'Hazle al alumno 1 o 2 preguntas cortas para que razone él. No des la respuesta.'},
  examen:      {nombre: 'Estrategia de examen', pide: 'Aplica la estrategia de examen tipo test: cuándo contestar, descartar o dejar en blanco.'},
};

// Orden de estrategias del modo «no lo entiendo». Cada vez que el alumno repite, se pasa a la siguiente.
export const ESTRATEGIAS = ['analogia', 'esquema', 'ejemplo', 'guiada'];
const PIDE_ESTRATEGIA = {
  analogia: 'Usa una analogía cotidiana y di dónde deja de valer.',
  esquema: 'Usa un esquema muy corto (3–5 líneas).',
  ejemplo: 'Pon un ejemplo concreto de intervención, paso a paso.',
  guiada: 'Guíale con una pregunta sencilla que le lleve a la idea, sin darle la respuesta.',
};

export function siguienteEstrategia(usadas = []) {
  return ESTRATEGIAS.find(e => !usadas.includes(e)) || ESTRATEGIAS[usadas.length % ESTRATEGIAS.length];
}

// Cita corta y legible: «Tema 23, pág. 15», «Trabajos verticales (ANETVA) cap. II, pág. 38».
// Los números repetidos (dos «Tema 08», «Tema 10», «Tema 24», «Tema 29») llevan el título detrás.
export function citaCorta({manual = '', pagina = null} = {}) {
  const m = String(manual).replace(/^Bloque [IV]+ - /, '');
  let nombre;
  const cap = m.match(/ANETVA\)? - (Cap\. [IV]+)/);
  if (cap) nombre = `Trabajos verticales (ANETVA) ${cap[1].replace('Cap.', 'cap.')}`;
  else {
    const t = m.match(/^(Temas? [\d y]+?)(?: - (.*))?$/);
    if (!t) nombre = m;
    else if (/^Tema (08|10|24|29)$/.test(t[1]) && t[2]) nombre = `${t[1]} (${t[2].split(/[.(]/)[0].trim().slice(0, 40)})`;
    else if (/^Tema (08|10|24|29)$/.test(t[1]) && /^Bloque I - /.test(manual)) nombre = `${t[1]} (Bloque I)`;
    else if (/^Tema (08|10|24|29)$/.test(t[1])) nombre = `${t[1]} (Bloque II)`;
    else nombre = t[1];
  }
  return pagina ? `${nombre}, pág. ${pagina}` : nombre;
}

// ---------- Antichivatazo ----------
const limpio = s => String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const LETRAS = 'ABCD';

// Lo que el profesor puede saber de una pregunta tipo test. Antes de responder: solo enunciado y opciones.
export function contextoPregunta(q, {respondida = false, elegida = null} = {}) {
  if (!q) return null;
  const opciones = [...(q.o || []), ...(q.o4 ? [q.o4] : [])].map(limpio);
  const base = {id: q.id, tema: q.t, enunciado: limpio(q.q), opciones, respondida: !!respondida};
  if (!respondida) return base;
  return {...base, correcta: Number.isInteger(q.c) ? q.c : null, elegida,
    explicacion: [q.que, q.porque, q.ojo, q.rec].map(limpio).filter(Boolean).join(' ')};
}

// ---------- Evidencia y abstención ----------
// Se abstiene si no hay ninguna ficha ni fragmento, o si lo mejor encontrado puntúa poco.
export function evidenciaSuficiente({fichas = [], fragmentos = []} = {}, {umbral = 4} = {}) {
  const mejor = Math.max(0, ...fichas.map(f => f.puntos ?? umbral), ...fragmentos.map(f => f.puntos ?? 0));
  return (fichas.length > 0 || fragmentos.length > 0) && mejor >= umbral;
}

export const NO_LO_SE = 'No lo encuentro en el temario ni en el libro del profesor, así que prefiero no inventármelo. Prueba a preguntarlo con otras palabras o mira el manual del tema.';

// ---------- Esquemas en texto ----------
export function esquemaTexto(e) {
  if (!e) return '';
  const t = e.titulo ? `${e.titulo}\n` : '';
  if (e.tipo === 'pasos') return t + e.pasos.map((p, i) => `${i + 1}. ${p}`).join('\n');
  if (e.tipo === 'tabla') return t + [e.columnas, ...e.filas].map(f => f.join(' | ')).join('\n');
  if (e.tipo === 'arbol') {
    const lineas = [];
    const rec = (n, nivel) => { lineas.push(`${'  '.repeat(nivel)}${nivel ? '- ' : ''}${n.texto}`); (n.hijos || []).forEach(h => rec(h, nivel + 1)); };
    rec(e.raiz, 0);
    return t + lineas.join('\n');
  }
  return '';
}

// ---------- Sin modelo: respuesta a partir de la ficha (modo libro) ----------
// preguntaPrueba: una pregunta del banco relacionada (contexto sin solución) para «ponme a prueba».
export function respuestaLibro({modo, ficha, usadas = [], preguntaPrueba = null, conFuente = true}) {
  if (!ficha) return {texto: NO_LO_SE, estrategia: null};
  const cita = (ficha.citas || []).map(citaCorta).join('; ');
  const pie = cita && conFuente ? `\n\nFuente: ${cita}.` : '';
  switch (modo) {
    case 'porque': return {texto: `Por qué: ${ficha.porque}${pie}`};
    case 'esquema': return {texto: esquemaTexto(ficha.esquema) + pie};
    case 'mnemotecnia': return {texto: `${ficha.mnemotecnia.regla}\n${ficha.mnemotecnia.explica}${pie}`};
    case 'noEntiendo': {
      const e = siguienteEstrategia(usadas);
      if (e === 'analogia') return {estrategia: e, texto: `Piénsalo así: ${ficha.analogia.texto}\nOjo, la comparación tiene un límite: ${ficha.analogia.limite}${pie}`};
      if (e === 'esquema') return {estrategia: e, texto: `Míralo en esquema:\n${esquemaTexto(ficha.esquema)}${pie}`};
      if (e === 'ejemplo') return {estrategia: e, texto: `En una intervención real, lo que más se confunde es esto: ${ficha.trampas[0]}${pie}`};
      return {estrategia: e, texto: `Vamos paso a paso. Antes de leer la explicación, piensa: ¿por qué crees que se hace así? Pista: ${ficha.mnemotecnia.regla}`};
    }
    case 'prueba': {
      if (preguntaPrueba) {
        const ops = preguntaPrueba.opciones.map((o, i) => `${LETRAS[i]}) ${o}`).join('\n');
        return {texto: `A ver si lo has pillado:\n${preguntaPrueba.enunciado}\n${ops}\n\nRazona por qué descartas las otras.`};
      }
      return {texto: `Explícame con tus palabras: ${ficha.concepto.toLowerCase()}. ¿Por qué crees que es así?`};
    }
    default: return {texto: `${ficha.sencillo}${pie}`};
  }
}

// ---------- Con modelo: mensajes cortos para un modelo pequeño ----------
const SISTEMA = [
  'Eres el profesor de un opositor a Bombero Especialista del Ayuntamiento de Madrid.',
  'Responde en español, claro y breve (máximo 120 palabras), con frases cortas.',
  'Usa SOLO el material que se te da. Si no basta, dilo y no inventes.',
  'Cita al final la fuente entre corchetes, p. ej. [Tema 21, pág. 3].',
  'Si una fuente externa contradice al temario, di qué pone el temario (lo que cae en el examen) y cómo es en la realidad.',
].join('\n');
const SIN_SOLUCION = 'El alumno AÚN NO ha respondido esta pregunta: no digas cuál es la opción correcta ni des pistas que la delaten.';

function recortar(s, max) { s = String(s || ''); return s.length > max ? s.slice(0, max - 1) + '…' : s; }

export function materialTexto({fichas = [], fragmentos = [], externo = []} = {}, {max = 2400} = {}) {
  const partes = [];
  for (const f of fichas.slice(0, 2)) {
    partes.push(`FICHA: ${f.concepto}\nPor qué: ${f.porque}\nSencillo: ${f.sencillo}\nAnalogía: ${f.analogia.texto} (límite: ${f.analogia.limite})\nEsquema:\n${esquemaTexto(f.esquema)}\nMnemotecnia: ${f.mnemotecnia.regla}\nTrampas: ${f.trampas.join(' / ')}\nFuente: ${(f.citas || []).map(citaCorta).join('; ')}`);
  }
  for (const fr of fragmentos.slice(0, 3)) partes.push(`TEMARIO [${fr.cita}]: ${recortar(fr.texto, 700)}`);
  for (const e of externo.slice(0, 1)) partes.push(`EXTERNO (${e.titulo}): ${e.resumen}${e.contradice ? `\nTemario: ${e.temario}\nRealidad: ${e.realidad}` : ''}`);
  return recortar(partes.join('\n\n'), max);
}

export function construirMensajes({modo = 'facil', consulta = '', material = {}, pregunta = null, usadas = [], perfil = null}) {
  const m = MODOS[modo] || MODOS.facil;
  let instruccion = m.pide;
  let estrategia = null;
  if (modo === 'noEntiendo') { estrategia = siguienteEstrategia(usadas); instruccion += ' ' + PIDE_ESTRATEGIA[estrategia]; }
  if (perfil && perfil.estrategiaPreferida && modo === 'facil') instruccion += ` Al alumno le suele funcionar: ${PIDE_ESTRATEGIA[perfil.estrategiaPreferida] || ''}`;
  const sistema = pregunta && !pregunta.respondida ? `${SISTEMA}\n${SIN_SOLUCION}` : SISTEMA;
  const bloques = [`MATERIAL:\n${materialTexto(material)}`];
  if (pregunta) {
    const ops = pregunta.opciones.map((o, i) => `${LETRAS[i]}) ${o}`).join('\n');
    let txt = `PREGUNTA DEL TEST:\n${pregunta.enunciado}\n${ops}`;
    if (pregunta.respondida && pregunta.correcta != null) {
      txt += `\nCorrecta: ${LETRAS[pregunta.correcta]}.` + (pregunta.elegida != null ? ` El alumno marcó: ${LETRAS[pregunta.elegida]}.` : ' El alumno la dejó en blanco.');
      if (pregunta.explicacion) txt += `\nExplicación del banco: ${recortar(pregunta.explicacion, 600)}`;
    }
    bloques.push(txt);
  }
  bloques.push(`TAREA: ${instruccion}\nALUMNO: ${recortar(consulta, 400) || '(sin texto)'}`);
  return {estrategia, mensajes: [{role: 'system', content: sistema}, {role: 'user', content: bloques.join('\n\n')}]};
}

// Última barrera: si la pregunta no se ha respondido y el texto generado nombra la opción correcta
// («la correcta es la B», «respuesta: B»), se sustituye por un aviso.
export function filtrarChivatazo(texto, pregunta) {
  if (!pregunta || pregunta.respondida || texto == null) return texto;
  if (/\b(?:la\s+)?(?:respuesta|opci[oó]n)\s+(?:correcta|buena|v[aá]lida)?\s*(?:es\s+(?:la\s+)?|:\s*)[A-D]\b/i.test(texto) ||
      /\b(?:la\s+)?correcta\s+es\s+(?:la\s+)?[A-D]\b/i.test(texto)) {
    return 'Prefiero no darte la solución antes de que respondas. Responde primero y luego lo vemos juntos.';
  }
  return texto;
}
