// SQL para cargar en D1 (tabla FTS5 «temario» del servidor) los manuales de Madrid y las fichas del
// profesor, descifrados con la clave del temario. El resultado contiene el temario en claro: escríbelo
// SIEMPRE fuera del repositorio (lo hace el despliegue en el runner de GitHub y lo borra al acabar).
//   TEMARIO_CLAVE=… node scripts/profesor-servidor-temario.mjs /tmp/temario.sql
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {abrirTemarioCifrado} from '../profesor/temario.js';
import {abrirTemaCifrado} from '../profesor/libro.js';
import {citaCorta} from '../profesor/pedagogia.js';

export function filasTemario(temario, fichas) {
  const filas = [];
  for (const f of fichas) {
    const fuente = `Ficha del profesor: ${f.concepto} · ${(f.citas || []).map(citaCorta).join('; ')}`;
    const dudas = (f.dudas || []).map(d => `Duda: ${d.p} Respuesta: ${d.r}`).join('\n');
    filas.push({fuente, texto: [`${f.concepto}.`, `Por qué: ${f.porque}`, f.sencillo, `Trampas: ${f.trampas.join(' ')}`, dudas].filter(Boolean).join('\n').replace(/\*\*/g, '')});
  }
  for (const fr of temario.fragmentos) {
    filas.push({fuente: citaCorta({manual: temario.manuales[fr.m], pagina: fr.p}), texto: [fr.s, fr.x].filter(Boolean).join('\n')});
  }
  return filas;
}

const sql = s => `'${String(s).replace(/'/g, "''")}'`;
export function sqlTemario(filas, lote = 40) {
  const partes = ['DELETE FROM temario;'];
  for (let i = 0; i < filas.length; i += lote) {
    partes.push(`INSERT INTO temario (texto, fuente) VALUES ${filas.slice(i, i + lote).map(f => `(${sql(f.texto)}, ${sql(f.fuente)})`).join(', ')};`);
  }
  return partes.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const salida = process.argv[2];
  const clave = (process.env.TEMARIO_CLAVE || '').trim(); // un secreto pegado con espacio o salto de línea
  if (!salida || !clave) { console.error('Uso: TEMARIO_CLAVE=… node scripts/profesor-servidor-temario.mjs <salida.sql fuera del repo>'); process.exit(1); }
  const raiz = new URL('../', import.meta.url);
  if (resolve(salida).startsWith(resolve(new URL('.', raiz).pathname))) { console.error('La salida lleva el temario en claro: escríbela fuera del repositorio.'); process.exit(1); }
  const temario = await abrirTemarioCifrado(readFileSync(new URL('profesor/temario-indice.json.enc', raiz)), clave);
  const indice = JSON.parse(readFileSync(new URL('profesor/libro/indice.json', raiz)));
  const fichas = [];
  for (const t of indice.temas) fichas.push(...(await abrirTemaCifrado(readFileSync(new URL(`profesor/libro/${t.slug}.json.enc`, raiz)), clave)).fichas);
  const filas = filasTemario(temario, fichas);
  writeFileSync(salida, sqlTemario(filas));
  console.log(`${salida}: ${filas.length} filas (${fichas.length} fichas y ${temario.fragmentos.length} fragmentos del temario)`);
}
