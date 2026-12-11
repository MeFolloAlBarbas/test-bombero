// Genera profesor/corpus-publico.json: índice BM25 de preguntas.json, glosario.json y laboratorio.json.
// Uso: node scripts/profesor-corpus.mjs
import {readFileSync, writeFileSync} from 'node:fs';
import {documentosPublicos, construirIndice, empaquetar, huella} from '../profesor/corpus.js';

const raiz = new URL('../', import.meta.url);
const leer = f => readFileSync(new URL(f, raiz), 'utf8');
const textos = ['preguntas.json', 'glosario.json', 'laboratorio.json'].map(leer);
const [preguntas, glosario, laboratorio] = textos.map(t => JSON.parse(t));

const docs = documentosPublicos({preguntas, glosario, laboratorio});
const ix = construirIndice(docs);
const version = await huella(textos);
const paquete = empaquetar(ix, {version, fuentes: {preguntas: preguntas.length, glosario: glosario.length,
  laboratorio: Object.values(laboratorio).reduce((s, l) => s + l.length, 0)}});
const salida = JSON.stringify(paquete);
writeFileSync(new URL('profesor/corpus-publico.json', raiz), salida + '\n');
console.log(`Corpus ${version}: ${docs.length} documentos, ${ix.post.size} términos, ${(salida.length / 1024).toFixed(0)} KB`);
