// Batería con el modelo (paso 12): el profesor responde preguntas del banco SIN ver la solución
// ni la explicación, con el material que encuentra (temario y fichas que no citan esa pregunta),
// y se mide aciertos, fallos, blancos, nota neta y si cita bien la página.
import {consultaAlumno, consultaOraculo} from './bateria.js';
import {buscarTemario} from './temario.js';
import {fichasSeguras} from './libro.js';
import {esquemaTexto} from './pedagogia.js';

const LETRAS = 'ABCD';
const limpio = s => String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const recorta = (s, n) => (s = String(s || '')).length > n ? s.slice(0, n - 1) + '…' : s;

// Material para una pregunta: k fragmentos del temario y, si hay, 1 ficha que NO cite esa pregunta.
export function materialPara(q, {temario, fichas = [], indiceFichas = null, k = 3, minFicha = 4}) {
  const consulta = consultaAlumno(q);
  const fragmentos = temario ? buscarTemario(temario, consulta, {k}) : [];
  let ficha = null;
  if (indiceFichas) {
    const seguras = new Set(fichasSeguras(fichas, q.id).map(f => f.id));
    const r = indiceFichas.buscar(consulta, {k: 3, filtro: d => seguras.has(d.id)});
    if (r.length && r[0].puntos >= minFicha) ficha = fichas.find(f => f.id === r[0].id) || null;
  }
  return {fragmentos, ficha};
}

export function mensajesExamen(q, {fragmentos = [], ficha = null} = {}, {maxFragmento = 900} = {}) {
  // Solo las 3 opciones del examen: la 4.ª («o4») es el sabotaje de la pregunta del día, siempre falsa.
  const opciones = (q.o || []).map(limpio);
  const letras = LETRAS.slice(0, opciones.length).split('');
  const partes = [];
  if (ficha) partes.push(`FICHA: ${ficha.concepto}\n${ficha.sencillo}\nEsquema:\n${esquemaTexto(ficha.esquema)}\nFuente: ${(ficha.citas || []).map(c => `${c.manual}, pág. ${c.pagina}`).join('; ')}`);
  for (const f of fragmentos) partes.push(`[${f.cita}]\n${recorta(f.texto, maxFragmento)}`);
  const sistema = [
    'Eres un opositor experto a Bombero Especialista del Ayuntamiento de Madrid y respondes un examen tipo test.',
    'Usa solo el MATERIAL. Cada error resta un tercio; si el material no te permite decidir, deja la pregunta en blanco.',
    `Contesta en dos líneas. Primera línea: «RESPUESTA:» seguido de UNA sola letra (${letras.join(', ')}) o de la palabra BLANCO. Segunda línea: «FUENTE:» y el tema y la página del material que lo justifica, como «Tema 21, pág. 3».`,
  ].join('\n');
  const usuario = `MATERIAL:\n${partes.join('\n\n') || '(sin material)'}\n\nPREGUNTA:\n${limpio(q.q)}\n${opciones.map((o, i) => `${letras[i]}) ${o}`).join('\n')}`;
  return [{role: 'system', content: sistema}, {role: 'user', content: usuario}];
}

// Lee la respuesta del modelo: {letra: 0..3 | null (blanco), cita: {tema, pagina} | null, valida}
export function leerRespuesta(texto, nOpciones = 3) {
  const t = String(texto || '');
  const max = LETRAS[nOpciones - 1];
  const re = new RegExp(`RESPUESTA\\s*:\\s*\\**\\s*(EN\\s+BLANCO|BLANCO|[A-${max}])\\b`, 'i');
  let m = t.match(re), letra = null, valida = false;
  if (m) { valida = true; letra = /BLANCO/i.test(m[1]) ? null : LETRAS.indexOf(m[1].toUpperCase()); }
  else {
    const s = t.trim().match(new RegExp(`^\\(?([A-${max}])[).:\\s]`, 'i')) || t.trim().match(new RegExp(`^([A-${max}])$`, 'i'));
    if (s) { valida = true; letra = LETRAS.indexOf(s[1].toUpperCase()); }
    else if (/en\s+blanco/i.test(t)) valida = true;
  }
  const c = t.match(/Temas?\s*(\d{1,2})[^\n]{0,40}?p[aá]g(?:ina)?\.?\s*(\d{1,3})/i);
  return {letra, valida, cita: c ? {tema: Number(c[1]), pagina: Number(c[2])} : null};
}

// ¿La cita del modelo apunta al manual y la página (±1) de la referencia?
export function coincideCita(cita, nombreManual, pagina) {
  if (!cita || !nombreManual) return false;
  const nums = (String(nombreManual).match(/Temas?\s+([\d\s,y]+)/i) || [, ''])[1].match(/\d+/g) || [];
  return nums.map(Number).includes(cita.tema) && Math.abs(cita.pagina - pagina) <= 1;
}

// Referencia de la pregunta (para medir la cita), igual que en la batería sin modelo.
export function referencia(q, temario, mapa) {
  const ms = mapa && mapa.get(q.t);
  if (!ms || !ms.length) return null;
  const [r] = buscarTemario(temario, consultaOraculo(q), {k: 1, manual: ms});
  return r ? {manual: temario.manuales[r.manual], pagina: r.pagina} : null;
}

export function puntuar(q, resp, ref = null) {
  const blanco = resp.letra == null;
  const acierto = !blanco && resp.letra === q.c;
  return {id: q.id, tema: q.t, letra: blanco ? null : LETRAS[resp.letra], correcta: LETRAS[q.c], acierto, blanco,
    valida: resp.valida, citaOk: ref ? coincideCita(resp.cita, ref.manual, ref.pagina) : null,
    puntos: blanco ? 0 : acierto ? 1 : -1 / 3};
}

export function resumen(detalle) {
  const agrega = lista => {
    const n = lista.length, aciertos = lista.filter(d => d.acierto).length, blancos = lista.filter(d => d.blanco).length;
    const fallos = n - aciertos - blancos, conCita = lista.filter(d => d.citaOk != null && !d.blanco);
    return {n, aciertos, fallos, blancos, neta: Math.round((aciertos - fallos / 3) * 100) / 100,
      notaSobre10: n ? Math.round((aciertos - fallos / 3) / n * 1000) / 100 : 0,
      precision: aciertos + fallos ? Math.round(aciertos / (aciertos + fallos) * 1000) / 1000 : 0,
      citasOk: conCita.length ? Math.round(conCita.filter(d => d.citaOk).length / conCita.length * 1000) / 1000 : null,
      formatoMal: lista.filter(d => !d.valida).length};
  };
  const temas = [...new Set(detalle.map(d => d.tema))].map(t => ({tema: t, ...agrega(detalle.filter(d => d.tema === t))}))
    .sort((a, b) => a.notaSobre10 - b.notaSobre10 || b.n - a.n);
  return {global: agrega(detalle), temas};
}

// Muestra estratificada y reproducible: hasta porTema preguntas de cada tema, con una semilla fija.
export function muestra(preguntas, {porTema = 5, semilla = 1, temas = null} = {}) {
  let s = semilla >>> 0 || 1;
  const azar = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const grupos = new Map();
  for (const p of preguntas) {
    if (temas && !temas.includes(p.t)) continue;
    if (!Number.isInteger(p.c) || !Array.isArray(p.o)) continue;
    (grupos.get(p.t) || grupos.set(p.t, []).get(p.t)).push(p);
  }
  const out = [];
  for (const t of [...grupos.keys()].sort()) {
    const g = grupos.get(t).slice().sort((a, b) => a.id - b.id);
    for (let i = g.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [g[i], g[j]] = [g[j], g[i]]; }
    out.push(...g.slice(0, porTema));
  }
  return out;
}
