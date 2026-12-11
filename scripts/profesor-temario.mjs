// Genera profesor/temario-indice.json.enc: los manuales de Madrid troceados por página y sección,
// con su índice BM25, cifrado con la clave del temario (mismo formato que temario/texto/*.enc).
// Uso: TEMARIO_CLAVE='…' node scripts/profesor-temario.mjs [/tmp/temario]
//   (antes: TEMARIO_CLAVE='…' sh scripts/temario.sh texto /tmp/temario)
// No escribe nada en claro dentro del repositorio.
import {readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {trocearManual, repararLigaduras, vocabulario, construirIndiceTemario, empaquetarTemario} from '../profesor/temario.js';
import {huella} from '../profesor/corpus.js';
import {leerBanco} from './banco.mjs';

const repo = resolve(fileURLToPath(new URL('../', import.meta.url)));
const origen = resolve(process.argv[2] || '/tmp/temario');
if (!process.env.TEMARIO_CLAVE) { console.error('Falta TEMARIO_CLAVE'); process.exit(1); }
if ((origen + '/').startsWith(repo + '/')) { console.error('El temario descifrado no puede estar dentro del repo'); process.exit(1); }

const nombres = readdirSync(origen).filter(f => f.endsWith('.txt') && !f.startsWith('Extra')).sort();
if (!nombres.length) { console.error(`No hay manuales en ${origen}`); process.exit(1); }
const textos = nombres.map(f => readFileSync(join(origen, f), 'utf8'));

// Vocabulario para reparar las ligaduras perdidas por pdftotext («Caracterís cas» → «Características»).
const banco = leerBanco();
const publico = [readFileSync(join(repo, 'glosario.json'), 'utf8'), ...(banco ? [JSON.stringify(banco)] : [])];
const vocab = vocabulario([...textos, ...publico]);
let reparadas = 0;
const manuales = nombres.map((f, i) => {
  const r = repararLigaduras(textos[i], vocab); reparadas += r.cambios;
  return {tema: f.replace(/\.txt$/, ''), texto: r.texto};
});

const fragmentos = manuales.flatMap((m, i) => trocearManual(m.texto).map(fr => ({m: i, ...fr})));
const ix = construirIndiceTemario(fragmentos);
const version = await huella(textos);
const paquete = empaquetarTemario({version, manuales: manuales.map(m => m.tema), fragmentos, indice: ix});
const json = JSON.stringify(paquete);

const tmp = mkdtempSync(join(tmpdir(), 'profesor-'));
try {
  const plano = join(tmp, 'temario-indice.json');
  writeFileSync(plano, json);
  execFileSync('openssl', ['enc', '-aes-256-cbc', '-pbkdf2', '-iter', '200000', '-salt', '-pass', 'env:TEMARIO_CLAVE',
    '-in', plano, '-out', join(repo, 'profesor/temario-indice.json.enc')]);
} finally { rmSync(tmp, {recursive: true, force: true}); }
console.log(`Temario ${version}: ${manuales.length} manuales, ${fragmentos.length} fragmentos, ${reparadas} ligaduras reparadas, ${(json.length / 1048576).toFixed(1)} MB sin cifrar`);
