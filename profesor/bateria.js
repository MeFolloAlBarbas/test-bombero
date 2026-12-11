// Batería de evaluación del profesor IA (primera versión, sin modelo): mide si la recuperación
// encuentra en el temario el fragmento que justifica cada pregunta del banco.
//
// Método:
//  1. Referencia («oráculo»): con la explicación de la pregunta (qué es, por qué, ojo, para recordar)
//     se busca el fragmento que mejor la respalda. Cada tema del banco se asocia a los manuales que
//     salen como referencia en al menos un 15 % de sus preguntas (Edificaciones I, II y III, p. ej.),
//     y la referencia de la pregunta se busca dentro de esos manuales.
//  2. Prueba: con lo que vería el alumno ANTES de responder (enunciado y opciones, sin solución ni
//     explicación) se buscan los k mejores fragmentos en todo el temario.
//  3. Aciertos: manual correcto en el primero (manual@1), manual correcto entre los k (manual@k)
//     y página de la referencia (±1) en el primero (página@1) y entre los k (página@k).
//  Ojo: la referencia sale de la explicación, que comparte palabras con el enunciado; las cifras son
//  un techo optimista. Sirven para comparar temas y versiones, no como nota absoluta.
import {buscarTemario} from './temario.js';

const limpio = s => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
export const consultaAlumno = p => [p.q, ...(p.o || [])].map(limpio).join(' ');
export const consultaOraculo = p => [p.que, p.porque, p.ojo, p.rec].map(limpio).join(' ');

export function asociarTemas(preguntas, temario, {minimo = 0.15} = {}) {
  const votos = new Map();
  for (const p of preguntas) {
    const [r] = buscarTemario(temario, consultaOraculo(p), {k: 1});
    if (!r) continue;
    let v = votos.get(p.t); if (!v) votos.set(p.t, v = new Map());
    v.set(r.manual, (v.get(r.manual) || 0) + 1);
  }
  const mapa = new Map();
  for (const [t, v] of votos) {
    const n = [...v.values()].reduce((s, x) => s + x, 0);
    const orden = [...v].sort((a, b) => b[1] - a[1]);
    mapa.set(t, orden.filter(([, x], i) => i === 0 || x / n >= minimo).map(([m]) => m));
  }
  return mapa;
}

export function evaluarRecuperacion(preguntas, temario, {k = 5, mapa = asociarTemas(preguntas, temario)} = {}) {
  const porTema = new Map();
  const total = {n: 0, manual1: 0, manualK: 0, pagina1: 0, paginaK: 0};
  const fallos = [];
  for (const p of preguntas) {
    const ms = mapa.get(p.t);
    if (!ms || !ms.length) continue;
    const [ref] = buscarTemario(temario, consultaOraculo(p), {k: 1, manual: ms});
    if (!ref) continue;
    const res = buscarTemario(temario, consultaAlumno(p), {k});
    const manual1 = res.length > 0 && ms.includes(res[0].manual);
    const manualK = res.some(r => ms.includes(r.manual));
    const cerca = r => r.manual === ref.manual && Math.abs(r.pagina - ref.pagina) <= 1;
    const pagina1 = res.length > 0 && cerca(res[0]);
    const paginaK = res.some(cerca);
    let e = porTema.get(p.t); if (!e) porTema.set(p.t, e = {tema: p.t, manuales: ms, n: 0, manual1: 0, manualK: 0, pagina1: 0, paginaK: 0});
    for (const o of [e, total]) { o.n++; o.manual1 += manual1; o.manualK += manualK; o.pagina1 += pagina1; o.paginaK += paginaK; }
    if (!paginaK) fallos.push({id: p.id, tema: p.t, manual: ref.manual, pagina: ref.pagina});
  }
  const pct = o => ({...o, ...Object.fromEntries(['manual1', 'manualK', 'pagina1', 'paginaK'].map(c => [c, o.n ? o[c] / o.n : 0]))});
  // Orden de trabajo para las fichas: primero los temas con peor página@1 y más preguntas.
  const temas = [...porTema.values()].map(pct).sort((a, b) => a.pagina1 - b.pagina1 || b.n - a.n);
  return {k, global: pct(total), temas, fallos};
}

// ---------- Línea base sin modelo ----------
// Para cada opción se busca en el temario «enunciado + opción» y se elige la que mejor puntúa.
// Es la vara de medir: si el profesor (con o sin modelo) no la supera, no está aportando.
// Solo para evaluar: nunca se usa delante del alumno (sería adivinar la respuesta por él).
export function respuestaLineaBase(q, temario) {
  const opciones = (q.o || []).map(o => String(o).replace(/<[^>]+>/g, ' '));
  const enunciado = String(q.q || '').replace(/<[^>]+>/g, ' ');
  const puntos = opciones.map(o => { const [r] = buscarTemario(temario, `${enunciado} ${o}`, {k: 1}); return r ? r.puntos : 0; });
  return puntos.indexOf(Math.max(...puntos));
}

export function evaluarLineaBase(preguntas, temario) {
  const porTema = new Map(); let n = 0, ok = 0;
  for (const q of preguntas) {
    if (!Number.isInteger(q.c) || !Array.isArray(q.o) || q.o.length !== 3) continue;
    const acierto = respuestaLineaBase(q, temario) === q.c;
    n++; ok += acierto;
    const e = porTema.get(q.t) || porTema.set(q.t, {tema: q.t, n: 0, aciertos: 0}).get(q.t);
    e.n++; e.aciertos += acierto;
  }
  const temas = [...porTema.values()].map(e => ({...e, precision: e.aciertos / e.n})).sort((a, b) => a.precision - b.precision || b.n - a.n);
  return {n, aciertos: ok, precision: n ? ok / n : 0, temas};
}
