// Cobertura del libro del profesor: para cada pregunta ya respondida (enunciado, opciones y
// explicación, como la vería el profesor tras responder), ¿encuentra una ficha de su tema?
// Uso: TEMARIO_CLAVE='…' PREGUNTAS=/ruta/preguntas.json node scripts/profesor-cobertura.mjs
// Solo imprime cifras (no escribe nada en el repositorio).
import {readFileSync} from 'node:fs';
import {abrirTemaCifrado} from '../profesor/libro.js';
import {Profesor} from '../profesor/profesor.js';
import {leerBanco} from './banco.mjs';

if (!process.env.TEMARIO_CLAVE) { console.error('Falta TEMARIO_CLAVE'); process.exit(1); }
const raiz = new URL('../', import.meta.url);
const indice = JSON.parse(readFileSync(new URL('profesor/libro/indice.json', raiz), 'utf8'));
const fichas = [];
for (const t of indice.temas) fichas.push(...(await abrirTemaCifrado(readFileSync(new URL(`profesor/libro/${t.slug}.json.enc`, raiz)), process.env.TEMARIO_CLAVE)).fichas);
const banco = leerBanco({obligatorio: true});
const profesor = new Profesor({fichas});
const limpio = s => String(s ?? '').replace(/<[^>]+>/g, ' ');
const temas = new Set(indice.temas.map(t => t.tema));
const citadas = new Map(); for (const f of fichas) for (const id of f.preguntas) citadas.set(id, f);

const porTema = new Map();
for (const q of banco) {
  if (!temas.has(q.t)) continue;
  const r = profesor.buscar([q.q, ...(q.o || []), q.que, q.porque, q.ojo, q.rec].map(limpio).join(' '));
  const e = porTema.get(q.t) || porTema.set(q.t, {n: 0, conFicha: 0, citadas: 0, citadaPrimero: 0}).get(q.t);
  e.n++;
  if (r.fichas.length && r.fichas[0].tema === q.t) e.conFicha++;
  if (citadas.has(q.id)) { e.citadas++; if (r.fichas.length && r.fichas[0].preguntas.includes(q.id)) e.citadaPrimero++; }
}
const pct = (a, b) => b ? `${Math.round(a / b * 100)} %` : '—';
console.log('tema · preguntas · con ficha de su tema · citadas por una ficha · la ficha que la cita sale primero');
for (const [t, e] of porTema) console.log(`${t} · ${e.n} · ${pct(e.conFicha, e.n)} · ${e.citadas} · ${pct(e.citadaPrimero, e.citadas)}`);
