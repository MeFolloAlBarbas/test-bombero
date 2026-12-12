// El profesor: une buscador, temario, fichas, explicaciones externas, pedagogía y modelo local.
//
// Política según el modelo que haya cargado (lección de la batería del 11/12: el modelo de 0,5B
// responde casi al azar y peor que una simple búsqueda, así que no se le deja decidir nada):
//   'libro'      sin modelo: responde con la ficha o el fragmento del temario, tal cual.
//   'reformular' modelo pequeño: solo reescribe con otras palabras la respuesta de la ficha.
//   'libre'      modelo mediano o grande: explica a partir del material recuperado.
// En todas: antichivatazo, abstención si no hay evidencia y nunca cifras que no estén en el material.
import {buscarTemario} from './temario.js';
import {tokenizar} from './bm25.js';
import {indexarFichas, fichasSeguras} from './libro.js';
import {contextoPregunta, evidenciaSuficiente, NO_LO_SE, respuestaLibro, construirMensajes, filtrarChivatazo, siguienteEstrategia, citaCorta} from './pedagogia.js';
import {respuestaExamen, FICHA_EXAMEN} from './examen.js';
import {estrategiaPreferida} from './perfil.js';

export function politicaPara(motor) {
  if (!motor || motor.tipo === 'libro' || motor.estado === 'libro') return 'libro';
  if (motor.tipo === 'wasm' || /0\.5B|-0_5B|1B-/i.test(String(motor.modelo || ''))) return 'reformular';
  return 'libre';
}

// Cifras de la salida que no aparecen en la fuente (para no dar por buenos datos inventados).
const cifras = s => new Set((String(s || '').match(/\d+(?:[.,]\d+)?/g) || []).map(n => n.replace(',', '.').replace(/\.0+$/, '')));
export function cifrasInventadas(salida, fuente) {
  const f = cifras(fuente);
  return [...cifras(salida)].filter(n => !f.has(n));
}

const limpio = s => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// Las frases del fragmento que más tienen que ver con la consulta, en su orden original.
export function extracto(texto, consulta, max = 450) {
  // Frases: por puntuación y, en el texto de PDF, también donde una línea empieza en mayúscula
  // (fórmulas, listas y títulos suelen ir así; las líneas cortadas a mitad de frase empiezan en minúscula).
  const frases = String(texto ?? '').replace(/\n(?=[A-ZÁÉÍÓÚÑ¿¡•–])/g, '\u0001')
    .split(/\u0001|(?<=[.!?])\s+/).map(limpio).filter(f => f.length > 2);
  const q = new Set(tokenizar(consulta));
  const puntuadas = frases.map((f, i) => ({f: f.trim(), i, p: tokenizar(f).filter(t => q.has(t)).length}));
  const elegidas = [];
  let largo = 0;
  for (const x of puntuadas.filter(x => x.p > 0).sort((a, b) => b.p - a.p || a.i - b.i)) {
    if (largo + x.f.length > max && elegidas.length) break;
    elegidas.push(x); largo += x.f.length + 1;
  }
  const texto2 = (elegidas.length ? elegidas.sort((a, b) => a.i - b.i).map(x => x.f).join(' ') : limpio(texto)).slice(0, max + 50);
  return texto2;
}

// Sinónimos para buscar: el alumno pregunta con sus palabras («apagar») y el temario usa otras
// («extinción»). Solo amplían la búsqueda; no cambian lo que se responde.
const SINONIMOS = [
  'apagar apaga apagan apagado extinguir extingue extincion extintor',
  'quemar quema arder arde combustion inflamar',
  'calentar calienta caliente calor temperatura',
  'pesar pesa pesado pesada ligero densidad',
  'ahogar ahoga asfixia sofocacion',
  'respirar respiracion respiratoria',
  'chispa ignicion encendido',
  'humo humos gases',
  'electrocucion electrocutar descarga contacto electrico',
  'derrumbe colapso hundimiento ruina',
  'grieta grietas fisura fisuras',
  'herido herida victima paciente',
  'escalera autoescala',
  'cuerda cuerdas cordino',
].map(l => [...new Set(tokenizar(l))]);
export function ampliar(consulta) {
  const t = new Set(tokenizar(consulta));
  const extra = SINONIMOS.filter(g => g.some(x => t.has(x))).flat().filter(x => !t.has(x));
  return extra.length ? `${consulta} ${[...new Set(extra)].join(' ')}` : consulta;
}

// Palabras que no dicen de qué va la duda («no entiendo», «explícame», «qué es»…).
const GENERICAS = new Set(tokenizar('entiendo entender entiende explica explícame explicame explicar significa significado sirve funciona hace pasa cosa duda dudas bien'));

// Misma palabra con distinta terminación que el normalizador no une («gas»/«gase», «viga»/«vigas»).
const parecidas = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && Math.abs(a.length - b.length) <= 2 && (a.startsWith(b) || b.startsWith(a)));

// Frases de un texto de ficha (las negritas **…** pueden abrir frase).
const frasesDe = s => String(s ?? '').split(/(?<=[.!?])\s+(?=[¿¡*«(\dA-ZÁÉÍÓÚÑ])/).map(x => x.trim()).filter(x => x.length > 2);

// Una ficha suele juntar varios conceptos («Propiedades del agua: densidad, viscosidad…»). Si la duda
// pregunta por algo concreto que el título de la ficha no nombra, se responde solo con las frases de
// la ficha que hablan de eso, no con la ficha entera (duda real del 12/12: «¿por qué la densidad
// relativa no tiene unidades?» recibía también viscosidad, Arquímedes y Pascal).
// Devuelve null si la ficha entera ya es la respuesta o si ninguna frase encaja mejor que el título.
// La duda frecuente de la ficha que más se parece a la del alumno, si se parece lo bastante.
export function mejorDuda(ficha, texto) {
  const q = [...new Set(tokenizar(texto))].filter(t => !GENERICAS.has(t));
  if (!ficha || !ficha.dudas || !q.length) return null;
  const cubre = s => { const t = tokenizar(s); return q.filter(x => t.some(y => parecidas(x, y))).length; };
  const [d] = ficha.dudas.map(d => ({...d, puntos: cubre(d.p)})).sort((a, b) => b.puntos - a.puntos);
  return d && d.puntos >= Math.max(2, Math.ceil(q.length * 0.6)) ? d : null;
}

export function enfocar(ficha, texto, {modo = 'facil', max = 3} = {}) {
  const q = [...new Set(tokenizar(texto))].filter(t => !GENERICAS.has(t));
  if (!ficha || !q.length) return null;
  const cubre = s => { const t = tokenizar(s); return q.filter(x => t.some(y => parecidas(x, y))).length; };
  const titulo = cubre(ficha.concepto);
  if (titulo === q.length) return null; // duda general sobre lo que la ficha nombra: la ficha entera
  // Una duda frecuente de la ficha que coincide con la del alumno es la mejor respuesta.
  const duda = mejorDuda(ficha, texto);
  if (duda && duda.puntos > titulo) return duda.r;
  if (modo === 'porque' && cubre(ficha.porque) >= Math.max(1, titulo)) return null; // el porqué ya responde
  const candidatas = [ficha.sencillo, ficha.porque, ...(ficha.trampas || [])]
    .flatMap(frasesDe).map((f, i) => ({f, i, p: cubre(f)}))
    .filter((x, i, a) => a.findIndex(y => y.f === x.f) === i);
  const mejor = Math.max(0, ...candidatas.map(x => x.p));
  if (mejor < Math.min(2, q.length) || mejor < titulo) return null;
  const elegidas = candidatas.filter(x => x.p === mejor);
  for (const x of candidatas.filter(x => x.p === mejor - 1 && x.p >= 2)) elegidas.push(x);
  return elegidas.slice(0, max).sort((a, b) => a.i - b.i).map(x => x.f).join(' ');
}

export class Profesor {
  // temario: abrirTemarioCifrado(); fichas: lista de fichas del libro; externo: entradas de externo.json;
  // perfil: PerfilAlumno (opcional); motor: de motor.js (opcional; sin él, modo libro).
  // umbral: puntos BM25 mínimos de un fragmento del temario; umbralFicha: de una ficha (el índice de
  // fichas es pequeño y puntúa más bajo; medido el 11/12: aciertos ≥ 2,7, ruido ≤ 1,8).
  constructor({motor = null, temario = null, fichas = [], externo = [], perfil = null, umbral = 4, umbralFicha = 2.5} = {}) {
    this.motor = motor; this.temario = temario; this.externo = externo; this.perfil = perfil; this.umbral = umbral; this.umbralFicha = umbralFicha;
    this.fichas = fichas;
    this.indiceFichas = fichas.length ? indexarFichas(fichas) : null;
    this.usadas = new Map(); // estrategias de «no lo entiendo» usadas en cada contexto
  }

  get politica() { return politicaPara(this.motor); }

  // Material para una consulta. Con una pregunta sin responder se apartan las fichas que la citan.
  buscar(consulta, {pendiente = null, k = 3} = {}) {
    let fichas = [];
    if (this.indiceFichas) {
      const seguras = new Set(fichasSeguras(this.fichas, pendiente).map(f => f.id));
      fichas = this.indiceFichas.buscar(ampliar(consulta), {k: 2, filtro: d => seguras.has(d.id)})
        .filter(r => r.puntos >= this.umbralFicha)
        .map(r => ({...this.fichas.find(f => f.id === r.id), puntos: r.puntos}));
    }
    const fragmentos = this.temario ? buscarTemario(this.temario, ampliar(consulta), {k}) : [];
    const ids = new Set(fichas.flatMap(f => f.externo || []));
    const externo = this.externo.filter(e => ids.has(e.id));
    return {fichas, fragmentos, externo};
  }

  // Responde. pregunta: objeto del banco (q) si la consulta va sobre una pregunta tipo test.
  async preguntar({modo = 'facil', texto = '', pregunta = null, respondida = false, elegida = null, contexto = null, onToken = () => {}} = {}) {
    const ctx = pregunta ? contextoPregunta(pregunta, {respondida, elegida}) : null;
    const clave = String(contexto || (pregunta ? `p:${pregunta.id}` : 'libre'));
    const pendiente = ctx && !ctx.respondida ? ctx.id : null;

    // Estrategia de examen: avisos genéricos, válidos incluso antes de responder.
    if (modo === 'examen') {
      return {texto: pregunta ? respuestaExamen(pregunta) : FICHA_EXAMEN.sencillo, origen: 'libro', fuentes: FICHA_EXAMEN.citas.map(citaCorta), estrategia: null};
    }
    // Antes de responder no se explica la pregunta: solo estrategia (lo anterior) o nada.
    if (pendiente != null) {
      return {texto: 'Responde primero; después te lo explico. Si quieres, te doy la estrategia para afrontarla (modo examen).', origen: 'bloqueo', fuentes: [], estrategia: null};
    }

    const consulta = [texto, ctx && ctx.enunciado, ctx && ctx.opciones.join(' '), ctx && ctx.explicacion].filter(Boolean).join(' ');
    const material = this.buscar(consulta, {pendiente});
    const hayEvidencia = material.fichas.length > 0 || evidenciaSuficiente({fragmentos: material.fragmentos}, {umbral: this.umbral});
    if (!hayEvidencia) return {texto: NO_LO_SE, origen: 'abstencion', fuentes: [], estrategia: null};

    // Si alguna ficha tiene como duda frecuente justo la del alumno, esa va primero aunque el buscador
    // haya puntuado más otra (p. ej. «¿por qué el agua apaga el fuego?» → mecanismos de extinción).
    if (texto && (modo === 'facil' || modo === 'porque')) {
      const seguras = fichasSeguras(this.fichas, pendiente);
      const [mejor] = seguras.map(f => ({f, d: mejorDuda(f, texto)})).filter(x => x.d).sort((a, b) => b.d.puntos - a.d.puntos);
      if (mejor) material.fichas = [mejor.f, ...material.fichas.filter(f => f.id !== mejor.f.id)];
    }
    const ficha = material.fichas[0] || null;
    // Fuentes como texto corto y sin repetir (la del fragmento solo si no hay ficha, que ya cita su página).
    const fuentes = [...new Set([
      ...(ficha ? ficha.citas.map(citaCorta) : material.fragmentos.slice(0, 2).map(f => citaCorta({manual: this.temario.manuales[f.manual], pagina: f.pagina}))),
    ])];
    const enfocada = ficha && (modo === 'facil' || modo === 'porque') ? enfocar(ficha, texto, {modo}) : null;
    // Con una respuesta parcial, solo las páginas de la ficha que el temario también da para la duda.
    if (enfocada && ficha.citas.length > 1 && this.temario) {
      const tema = s => (String(s).match(/Temas? [\d y]+/) || [''])[0];
      const paginas = new Set(material.fragmentos.map(f => `${tema(this.temario.manuales[f.manual])}|${f.pagina}`));
      const propias = ficha.citas.filter(c => paginas.has(`${tema(c.manual)}|${c.pagina}`));
      fuentes.splice(0, fuentes.length, ...new Set((propias.length ? propias : ficha.citas.slice(0, 1)).map(citaCorta)));
    }
    const usadas = this.usadas.get(clave) || [];
    const estrategia = modo === 'noEntiendo' ? siguienteEstrategia(usadas) : null;
    if (estrategia) this.usadas.set(clave, [...usadas, estrategia]);

    // Respuesta base, sin modelo: la ficha o, si no hay, el fragmento del temario.
    const base = enfocada
      ? `${enfocada}\n\n(De la ficha «${ficha.concepto}».)`
      : ficha
      ? respuestaLibro({modo, ficha, usadas, conFuente: false}).texto
      : `Según el ${citaCorta({manual: this.temario.manuales[material.fragmentos[0].manual], pagina: material.fragmentos[0].pagina})}: ${extracto(material.fragmentos[0].texto, consulta)}`;
    const politica = this.politica;
    if (politica === 'libro') return {texto: base, origen: 'libro', fuentes, estrategia};

    try {
      if (politica === 'reformular') {
        const mensajes = [
          {role: 'system', content: 'Reescribe el TEXTO en español sencillo, en 80 palabras como máximo. No añadas datos, cifras ni nombres que no estén en el TEXTO. Conserva las cifras exactas.'},
          {role: 'user', content: `TEXTO:\n${base}`},
        ];
        const salida = await this.motor.generar(mensajes, {onToken, maxTokens: 160, temperatura: 0.2});
        if (!salida || cifrasInventadas(salida, base).length) return {texto: base, origen: 'libro', fuentes, estrategia, aviso: salida ? 'cifras' : null};
        return {texto: filtrarChivatazo(salida, ctx), origen: 'modelo', fuentes, estrategia};
      }
      // Libre: explica con el material; si inventa cifras, se vuelve a la ficha.
      const perfil = this.perfil && this.perfil.perfil ? {estrategiaPreferida: estrategiaPreferida(this.perfil.perfil)} : null;
      const {mensajes} = construirMensajes({modo, consulta: texto, material, pregunta: ctx, usadas, perfil});
      const salida = await this.motor.generar(mensajes, {onToken, maxTokens: 300, temperatura: 0.3});
      const fuenteTexto = [base, ...material.fragmentos.map(f => f.texto), ...material.fichas.map(f => JSON.stringify(f)), ctx && ctx.explicacion].join(' ');
      if (!salida || cifrasInventadas(salida, fuenteTexto).length) return {texto: base, origen: 'libro', fuentes, estrategia, aviso: salida ? 'cifras' : null};
      return {texto: filtrarChivatazo(salida, ctx), origen: 'modelo', fuentes, estrategia};
    } catch (e) {
      // Si el modelo falla (GPU perdida, etc.), el alumno recibe igualmente la ficha.
      return {texto: base, origen: 'libro', fuentes, estrategia, aviso: String((e && e.message) || e)};
    }
  }
}
