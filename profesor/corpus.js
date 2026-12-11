// Corpus del profesor IA: preguntas, glosario y laboratorio convertidos en documentos para el
// buscador BM25. Desde el 11/12/2026 las preguntas son privadas y la web solo recibe las que ya han
// salido, así que el índice NO se publica: se construye en el navegador con lo que la web ya tiene
// (construirIndice(documentosPublicos(...))). Así nunca aparece nada de una pregunta futura.
import {IndiceBM25} from './bm25.js';

export const CAMPOS = {titulo: 3, texto: 1};
const limpio = s => String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// Cada documento: {id, titulo, texto, meta: {tipo, tema, ref}}.
// Ojo: el texto de una pregunta incluye su explicación (y por tanto su solución). Quien use el
// corpus durante un test debe excluir la pregunta en curso (filtro por meta.ref) hasta que se responda.
export function documentosPublicos({preguntas = [], glosario = [], laboratorio = {}} = {}) {
  const docs = [];
  for (const p of preguntas) {
    docs.push({id: `p:${p.id}`, titulo: limpio(p.q), texto: [p.que, p.porque, p.ojo, p.rec].map(limpio).join(' '),
      meta: {tipo: 'pregunta', tema: p.t, ref: p.id}});
  }
  for (const g of glosario) {
    docs.push({id: `g:${limpio(g.t)}`, titulo: [g.t, ...(g.a || [])].map(limpio).join(' · '), texto: limpio(g.d),
      meta: {tipo: 'glosario', tema: g.tema || '', ref: limpio(g.t)}});
  }
  (laboratorio.par || []).forEach((x, i) => docs.push({id: `lp:${i}`, titulo: `${limpio(x.a)} / ${limpio(x.b)}`,
    texto: [x.ad, x.bd, x.clave].map(limpio).join(' '), meta: {tipo: 'par', tema: x.tema || '', ref: i}}));
  (laboratorio.err || []).forEach((x, i) => docs.push({id: `le:${i}`, titulo: limpio(x.t),
    texto: [x.dice, x.real].map(limpio).join(' '), meta: {tipo: 'errata', tema: x.tema || '', ref: i}}));
  (laboratorio.nor || []).forEach((x, i) => docs.push({id: `ln:${i}`, titulo: limpio(x.k),
    texto: limpio(x.d), meta: {tipo: 'norma', tema: '', ref: i}}));
  // Ids únicos (dos términos de glosario podrían coincidir).
  const vistos = new Map();
  for (const d of docs) { const n = vistos.get(d.id) || 0; vistos.set(d.id, n + 1); if (n) d.id += `~${n}`; }
  return docs;
}

export function construirIndice(docs) {
  const ix = new IndiceBM25({campos: CAMPOS});
  for (const d of docs) ix.añadir(d.id, d, d.meta);
  return ix;
}

// Huella de las fuentes, para saber si el índice guardado está al día.
export async function huella(textos) {
  const datos = new TextEncoder().encode(textos.join('\u0000'));
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', datos));
  return [...h.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function empaquetar(ix, {version, fuentes}) {
  return {tipo: 'corpus-publico', version, fuentes, indice: ix.serializar()};
}

export function abrirCorpus(json) {
  if (!json || json.tipo !== 'corpus-publico') throw new Error('Corpus no válido');
  return {version: json.version, fuentes: json.fuentes, indice: IndiceBM25.cargar(json.indice)};
}

// Búsqueda que nunca devuelve la pregunta indicada (para no chivar su solución).
export function buscarSinPregunta(ix, consulta, idPregunta, op = {}) {
  return ix.buscar(consulta, {...op, filtro: d => !(d.meta && d.meta.tipo === 'pregunta' && d.meta.ref === idPregunta)});
}
