// Libro del profesor: valida, cifra y descifra los temas (las fichas salen del temario y van cifradas).
// Uso:
//   node scripts/profesor-libro.mjs validar /tmp/libro/trafico.json
//   TEMARIO_CLAVE='…' node scripts/profesor-libro.mjs cifrar /tmp/libro/trafico.json
//   TEMARIO_CLAVE='…' node scripts/profesor-libro.mjs descifrar trafico /tmp/libro   (para editarlo)
// El JSON en claro vive siempre fuera del repositorio.
import {readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validarTema} from '../profesor/libro.js';
import {leerBanco} from './banco.mjs';

const repo = resolve(fileURLToPath(new URL('../', import.meta.url)));
const leer = f => JSON.parse(readFileSync(join(repo, f), 'utf8'));
const dentro = p => (resolve(p) + '/').startsWith(repo + '/');
const [orden, a1, a2] = process.argv.slice(2);
const OPENSSL = ['-aes-256-cbc', '-pbkdf2', '-iter', '200000'];

function contexto() {
  const preguntas = leerBanco({obligatorio: true});
  const externo = existsSync(join(repo, 'profesor/externo.json')) ? leer('profesor/externo.json').entradas.map(e => e.id) : [];
  return {
    preguntas: new Set(preguntas.map(p => p.id)),
    temas: new Set(preguntas.map(p => p.t)),
    manuales: leer('temario/indice.json').map(m => m.tema),
    externo: new Set(externo),
  };
}

function validar(ruta) {
  const libro = JSON.parse(readFileSync(ruta, 'utf8'));
  const err = validarTema(libro, contexto());
  if (!/^[a-z0-9-]+$/.test(libro.slug || '')) err.push('slug: minúsculas, números y guiones');
  if (err.length) { console.error(`${err.length} errores:\n- ` + err.join('\n- ')); process.exit(1); }
  return libro;
}

if (orden === 'validar') {
  const l = validar(a1); console.log(`OK: ${l.tema}, ${l.fichas.length} fichas`);
} else if (orden === 'cifrar') {
  if (!process.env.TEMARIO_CLAVE) { console.error('Falta TEMARIO_CLAVE'); process.exit(1); }
  if (dentro(a1)) { console.error('El JSON en claro no puede estar dentro del repo'); process.exit(1); }
  const libro = validar(a1);
  mkdirSync(join(repo, 'profesor/libro'), {recursive: true});
  const tmp = mkdtempSync(join(tmpdir(), 'libro-'));
  try {
    writeFileSync(join(tmp, 'l.json'), JSON.stringify(libro));
    execFileSync('openssl', ['enc', ...OPENSSL, '-salt', '-pass', 'env:TEMARIO_CLAVE', '-in', join(tmp, 'l.json'), '-out', join(repo, `profesor/libro/${libro.slug}.json.enc`)]);
  } finally { rmSync(tmp, {recursive: true, force: true}); }
  // Índice público: solo el nombre del tema, el archivo y cuántas fichas tiene.
  const ruta = join(repo, 'profesor/libro/indice.json');
  const indice = existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : {tipo: 'libro-indice', temas: []};
  indice.temas = indice.temas.filter(t => t.slug !== libro.slug).concat({slug: libro.slug, tema: libro.tema, fichas: libro.fichas.length})
    .sort((x, y) => x.tema.localeCompare(y.tema, 'es'));
  writeFileSync(ruta, JSON.stringify(indice, null, 1) + '\n');
  console.log(`Cifrado: profesor/libro/${libro.slug}.json.enc (${libro.fichas.length} fichas)`);
} else if (orden === 'descifrar') {
  if (!process.env.TEMARIO_CLAVE) { console.error('Falta TEMARIO_CLAVE'); process.exit(1); }
  if (!a2 || dentro(a2)) { console.error('Indica un destino fuera del repo'); process.exit(1); }
  mkdirSync(a2, {recursive: true});
  const plano = execFileSync('openssl', ['enc', '-d', ...OPENSSL, '-pass', 'env:TEMARIO_CLAVE', '-in', join(repo, `profesor/libro/${a1}.json.enc`)]);
  writeFileSync(join(a2, `${a1}.json`), JSON.stringify(JSON.parse(plano), null, 1) + '\n');
  console.log(`Descifrado en ${join(a2, a1 + '.json')}`);
} else {
  console.error('Uso: profesor-libro.mjs validar|cifrar <json> · descifrar <slug> <destino>'); process.exit(1);
}
