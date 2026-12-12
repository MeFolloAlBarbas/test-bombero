// Libro del profesor: fichas por concepto con el porqué, la explicación sencilla, la analogía,
// el esquema, la regla mnemotécnica y las trampas del examen, con cita de manual y página.
// Las fichas salen del temario, así que se publican cifradas (profesor/libro/<tema>.json.enc)
// con la clave del temario. Aquí están el formato, el validador y la búsqueda.
import {IndiceBM25} from './bm25.js';
import {descifrar} from './temario.js';

export const NIVELES = ['basico', 'examen'];
export const TIPOS_ESQUEMA = ['pasos', 'arbol', 'tabla'];
const MAX = {concepto: 90, porque: 700, sencillo: 700, analogia: 400, limite: 300, regla: 160, explica: 400, trampa: 300, paso: 220, duda: 160, respuesta: 600};

const esTexto = (v, min = 1, max = Infinity) => typeof v === 'string' && v.trim().length >= min && v.length <= max;
const conHtml = v => /<[a-z/][^>]*>/i.test(v);

function validarArbol(n, ruta, err, prof = 0) {
  if (!n || !esTexto(n.texto, 1, MAX.paso)) err.push(`${ruta}: cada nodo necesita «texto» (≤ ${MAX.paso})`);
  if (prof > 4) err.push(`${ruta}: el árbol es demasiado profundo (máx. 4 niveles)`);
  if (n && n.hijos !== undefined) {
    if (!Array.isArray(n.hijos) || !n.hijos.length) err.push(`${ruta}: «hijos» debe ser una lista no vacía`);
    else n.hijos.forEach((h, i) => validarArbol(h, `${ruta}.hijos[${i}]`, err, prof + 1));
  }
}

export function validarEsquema(e, err = []) {
  if (!e || !TIPOS_ESQUEMA.includes(e.tipo)) { err.push(`esquema: tipo debe ser ${TIPOS_ESQUEMA.join(', ')}`); return err; }
  if (e.titulo !== undefined && !esTexto(e.titulo, 1, MAX.concepto)) err.push('esquema: título demasiado largo');
  if (e.tipo === 'pasos') {
    if (!Array.isArray(e.pasos) || e.pasos.length < 2 || e.pasos.length > 10) err.push('esquema.pasos: entre 2 y 10 pasos');
    else e.pasos.forEach((p, i) => { if (!esTexto(p, 1, MAX.paso)) err.push(`esquema.pasos[${i}]: texto vacío o largo`); });
  } else if (e.tipo === 'arbol') {
    validarArbol(e.raiz, 'esquema.raiz', err);
    if (!e.raiz || !Array.isArray(e.raiz.hijos)) err.push('esquema.raiz: necesita hijos');
  } else {
    const c = e.columnas;
    if (!Array.isArray(c) || c.length < 2 || c.length > 5 || !c.every(x => esTexto(x, 1, 60))) err.push('esquema.columnas: entre 2 y 5 columnas con texto');
    if (!Array.isArray(e.filas) || e.filas.length < 1 || e.filas.length > 12) err.push('esquema.filas: entre 1 y 12 filas');
    else e.filas.forEach((f, i) => {
      if (!Array.isArray(f) || !Array.isArray(c) || f.length !== c.length) err.push(`esquema.filas[${i}]: debe tener ${Array.isArray(c) ? c.length : '?'} celdas`);
      else if (!f.every(x => esTexto(x, 1, 160))) err.push(`esquema.filas[${i}]: celdas vacías o largas`);
    });
  }
  return err;
}

// Devuelve la lista de errores (vacía si la ficha es válida).
// contexto: {preguntas: Set de ids del banco, temas: Set de temas del banco, manuales: lista de nombres de manual, externo: Set de ids}
export function validarFicha(f, contexto = {}) {
  const err = [];
  if (!f || typeof f !== 'object') return ['la ficha no es un objeto'];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.id || '')) err.push('id: solo minúsculas, números y guiones');
  const p = `[${f.id || '?'}] `;
  if (!esTexto(f.tema)) err.push(p + 'tema obligatorio');
  else if (contexto.temas && !contexto.temas.has(f.tema)) err.push(p + `tema «${f.tema}» no existe en el banco`);
  if (!esTexto(f.concepto, 3, MAX.concepto)) err.push(p + `concepto obligatorio (≤ ${MAX.concepto})`);
  if (!NIVELES.includes(f.nivel)) err.push(p + `nivel debe ser ${NIVELES.join(' o ')}`);
  if (!esTexto(f.porque, 40, MAX.porque)) err.push(p + `porque: la causa, entre 40 y ${MAX.porque} caracteres`);
  if (!esTexto(f.sencillo, 40, MAX.sencillo)) err.push(p + `sencillo: entre 40 y ${MAX.sencillo} caracteres`);
  if (!f.analogia || !esTexto(f.analogia.texto, 15, MAX.analogia) || !esTexto(f.analogia.limite, 15, MAX.limite)) err.push(p + 'analogia: necesita texto y límite (dónde deja de valer)');
  err.push(...validarEsquema(f.esquema).map(e => p + e));
  if (!f.mnemotecnia || !esTexto(f.mnemotecnia.regla, 3, MAX.regla) || !esTexto(f.mnemotecnia.explica, 10, MAX.explica)) err.push(p + 'mnemotecnia: necesita regla y explicación');
  if (!Array.isArray(f.trampas) || !f.trampas.length || !f.trampas.every(t => esTexto(t, 10, MAX.trampa))) err.push(p + 'trampas: al menos una, con texto');
  // Dudas frecuentes (opcional): {p: la duda como la diría el alumno, r: la respuesta, con el porqué}.
  if (f.dudas !== undefined && (!Array.isArray(f.dudas) || !f.dudas.every(d => d && esTexto(d.p, 8, MAX.duda) && esTexto(d.r, 30, MAX.respuesta)))) err.push(p + `dudas: lista de {p ≤ ${MAX.duda}, r entre 30 y ${MAX.respuesta}}`);
  if (!Array.isArray(f.preguntas) || !f.preguntas.length || !f.preguntas.every(Number.isInteger)) err.push(p + 'preguntas: lista de ids del banco');
  else if (contexto.preguntas) {
    const faltan = f.preguntas.filter(id => !contexto.preguntas.has(id));
    if (faltan.length) err.push(p + `preguntas que no existen: ${faltan.join(', ')}`);
  }
  if (!Array.isArray(f.citas) || !f.citas.length) err.push(p + 'citas: al menos una (manual y página)');
  else f.citas.forEach((c, i) => {
    if (!c || !esTexto(c.manual) || !Number.isInteger(c.pagina) || c.pagina < 1) err.push(p + `citas[${i}]: manual y página (entero ≥ 1)`);
    else if (contexto.manuales) {
      // El manual debe identificarse sin duda: nombre exacto o un trozo que solo esté en un manual
      // (hay dos «Tema 08», dos «Tema 10», dos «Tema 24», dos «Tema 29» y dos capítulos de ANETVA).
      const n = contexto.manuales.includes(c.manual) ? 1 : contexto.manuales.filter(m => m.includes(c.manual)).length;
      if (n === 0) err.push(p + `citas[${i}]: manual «${c.manual}» desconocido`);
      else if (n > 1) err.push(p + `citas[${i}]: «${c.manual}» es ambiguo (coincide con ${n} manuales); precísalo`);
    }
  });
  if (f.externo !== undefined) {
    if (!Array.isArray(f.externo) || !f.externo.every(x => esTexto(x))) err.push(p + 'externo: lista de ids');
    else if (contexto.externo) { const faltan = f.externo.filter(x => !contexto.externo.has(x)); if (faltan.length) err.push(p + `externo desconocido: ${faltan.join(', ')}`); }
  }
  if (f.diferencia !== undefined && (!esTexto(f.diferencia.temario, 10) || !esTexto(f.diferencia.realidad, 10))) err.push(p + 'diferencia: temario y realidad');
  // Texto plano: el panel lo pinta sin HTML (las negritas se marcan con **…**).
  const textos = [f.concepto, f.porque, f.sencillo, f.analogia && f.analogia.texto, f.analogia && f.analogia.limite,
    f.mnemotecnia && f.mnemotecnia.regla, f.mnemotecnia && f.mnemotecnia.explica, ...(f.trampas || []), ...(f.dudas || []).flatMap(d => [d && d.p, d && d.r])].filter(x => typeof x === 'string');
  if (textos.some(conHtml)) err.push(p + 'sin HTML: usa texto plano');
  return err;
}

export function validarTema(libro, contexto = {}) {
  const err = [];
  if (!libro || libro.tipo !== 'libro-tema' || !esTexto(libro.tema) || !Array.isArray(libro.fichas)) return ['no es un tema del libro ({tipo: "libro-tema", tema, fichas})'];
  const ids = new Set();
  for (const f of libro.fichas) {
    if (ids.has(f.id)) err.push(`id repetido: ${f.id}`);
    ids.add(f.id);
    if (f.tema !== libro.tema) err.push(`[${f.id}] la ficha es de «${f.tema}», no de «${libro.tema}»`);
    err.push(...validarFicha(f, contexto));
  }
  for (const f of libro.fichas) for (const r of f.relacionadas || []) if (!ids.has(r) && !(contexto.fichas && contexto.fichas.has(r))) err.push(`[${f.id}] relacionada desconocida: ${r}`);
  return err;
}

// ---------- Uso en la web ----------
export async function abrirTemaCifrado(buf, clave, sutil) {
  let json;
  try { json = JSON.parse(new TextDecoder().decode(await descifrar(buf, clave, sutil))); } catch { throw new Error('clave'); }
  if (!json || json.tipo !== 'libro-tema' || !Array.isArray(json.fichas)) throw new Error('paquete');
  return json;
}

const textoBusqueda = f => [f.porque, f.sencillo, f.analogia && f.analogia.texto, ...(f.trampas || []), ...(f.dudas || []).flatMap(d => [d.p, d.r]),
  f.esquema && JSON.stringify(f.esquema).replace(/"[a-z]+":|[{}[\]",]/g, ' ')].filter(Boolean).join(' ');

export function indexarFichas(fichas) {
  const ix = new IndiceBM25({campos: {concepto: 3, texto: 1}});
  for (const f of fichas) ix.añadir(f.id, {concepto: f.concepto, texto: textoBusqueda(f)}, {tema: f.tema});
  return ix;
}

// Antichivatazo: si hay una pregunta sin responder, se apartan las fichas que la citan
// (su explicación lleva la solución). Tras responder, se pueden usar todas.
export function fichasSeguras(fichas, idPendiente = null) {
  return idPendiente == null ? fichas : fichas.filter(f => !(f.preguntas || []).includes(idPendiente));
}

// Fichas que tratan una pregunta ya respondida (por id), para «explícamelo».
export function fichasDePregunta(fichas, id) {
  return fichas.filter(f => (f.preguntas || []).includes(id));
}

// ---------- Explicaciones externas (profesor/externo.json, público) ----------
const palabras = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
export function validarExterno(doc) {
  const err = [];
  if (!doc || doc.tipo !== 'externo' || !Array.isArray(doc.entradas)) return ['no es un documento externo ({tipo: "externo", entradas})'];
  const ids = new Set();
  for (const e of doc.entradas) {
    const p = `[${e && e.id || '?'}] `;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.id || '')) err.push(p + 'id: minúsculas, números y guiones');
    if (ids.has(e.id)) err.push(p + 'id repetido'); ids.add(e.id);
    for (const c of ['tema', 'titulo']) if (!esTexto(e[c], 3, 140)) err.push(p + `${c} obligatorio`);
    if (!esTexto(e.resumen, 80, 900)) err.push(p + 'resumen con palabras propias (80–900 caracteres)');
    if (!esTexto(e.temario, 20, 600) || !esTexto(e.realidad, 20, 600)) err.push(p + 'temario y realidad: cómo lo pone el temario y cómo es en la realidad');
    if (typeof e.contradice !== 'boolean') err.push(p + 'contradice: true o false');
    if (!Array.isArray(e.fuentes) || !e.fuentes.length) err.push(p + 'al menos una fuente');
    else e.fuentes.forEach((f, i) => {
      if (!f || !/^https:\/\/\S+$/.test(f.url || '')) err.push(p + `fuentes[${i}]: url https`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f && f.consultado || '')) err.push(p + `fuentes[${i}]: fecha de consulta AAAA-MM-DD`);
      if (f && f.cita !== undefined && palabras(f.cita) >= 15) err.push(p + `fuentes[${i}]: la cita debe tener menos de 15 palabras`);
    });
  }
  return err;
}
