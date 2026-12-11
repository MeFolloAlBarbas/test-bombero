// Batería de recuperación del profesor IA (sin modelo).
// Uso: TEMARIO_CLAVE='…' node scripts/profesor-bateria.mjs
// Escribe profesor/bateria-recuperacion.json (solo cifras y nombres de tema; nada del texto del temario).
import {readFileSync, writeFileSync} from 'node:fs';
import {abrirTemarioCifrado} from '../profesor/temario.js';
import {leerBanco} from './banco.mjs';
import {evaluarRecuperacion, asociarTemas, evaluarLineaBase} from '../profesor/bateria.js';

if (!process.env.TEMARIO_CLAVE) { console.error('Falta TEMARIO_CLAVE'); process.exit(1); }
const raiz = new URL('../', import.meta.url);
const preguntas = leerBanco({obligatorio: true});
const temario = await abrirTemarioCifrado(readFileSync(new URL('profesor/temario-indice.json.enc', raiz)), process.env.TEMARIO_CLAVE);
const k = Number(process.env.K || 5);
const mapa = asociarTemas(preguntas, temario);
const r = evaluarRecuperacion(preguntas, temario, {k, mapa});

const nombre = m => String(temario.manuales[m]).replace(/^Bloque [IV]+ - /, '');
const redondea = x => Math.round(x * 1000) / 1000;
const cifras = o => ({n: o.n, manual1: redondea(o.manual1), manualK: redondea(o.manualK), pagina1: redondea(o.pagina1), paginaK: redondea(o.paginaK)});
const salida = {
  tipo: 'bateria-recuperacion', fecha: new Date().toISOString().slice(0, 10), temario: temario.version,
  preguntas: preguntas.length, k,
  global: cifras(r.global),
  temas: r.temas.map(t => ({tema: t.tema, manuales: t.manuales.map(nombre), ...cifras(t)})),
  fallos: r.fallos.map(f => f.id),
  lineaBase: (() => { const b = evaluarLineaBase(preguntas, temario); return {n: b.n, aciertos: b.aciertos, precision: redondea(b.precision), temas: b.temas.map(t => ({tema: t.tema, n: t.n, precision: redondea(t.precision)}))}; })(),
};
writeFileSync(new URL('profesor/bateria-recuperacion.json', raiz), JSON.stringify(salida, null, 1) + '\n');

const p = x => `${(x * 100).toFixed(0)} %`;
console.log(`Preguntas evaluadas: ${r.global.n}. manual@1 ${p(r.global.manual1)} · manual@${k} ${p(r.global.manualK)} · página@1 ${p(r.global.pagina1)} · página@${k} ${p(r.global.paginaK)}`);
console.log('pág@1  pág@k  manual@1  n  tema');
for (const t of salida.temas) console.log(`${p(t.pagina1).padStart(5)}  ${p(t.paginaK).padStart(5)}  ${p(t.manual1).padStart(5)}  ${String(t.n).padStart(3)}  ${t.tema} → ${t.manuales.join(' + ')}`);
console.log(`Línea base sin modelo (elige la opción que mejor se encuentra en el temario): ${p(salida.lineaBase.precision)} de ${salida.lineaBase.n} preguntas`);
