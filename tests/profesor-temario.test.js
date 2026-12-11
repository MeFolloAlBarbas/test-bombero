// Índice del temario de Madrid para el profesor IA: troceado, ligaduras, cifrado y búsqueda.
// Las pruebas no usan la clave real: ciframos un paquete de prueba con openssl y una clave de prueba.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {trocearManual, repararLigaduras, vocabulario, construirIndiceTemario, empaquetarTemario,
  abrirTemarioCifrado, abrirPaqueteTemario, buscarTemario, descifrar, limpiarPagina} from '../profesor/temario.js';

const MANUAL = `
=== Página 1 del PDF ===
TEMA 21
INSTALACIONES DE LA EDIFICACIÓN. GAS NATURAL

=== Página 2 del PDF ===
1.1. CARACTERÍSTICAS DEL GAS NATURAL.
El Gas Natural es un combustible formado sobre todo por metano, más ligero que el aire, de modo que en una fuga tiende a subir.

1.3. DENSIDAD RELATIVA DE LOS GASES COMBUSTIBLES.
El propano y el butano son más pesados que el aire y se acumulan en sótanos y zonas bajas.
Última modificación 09/2025
cc
CC BY-NC-SA 4.0 ©2025
2
Manual de Bomberos del Ayuntamiento de Madrid

=== Página 3 del PDF ===
5. OPERATIVA EN INTERVENCIONES.
Ante una fuga se corta el suministro en la llave de acometida y se ventila sin accionar interruptores eléctricos.
`;

test('limpia los pies de página repetidos', () => {
  const t = limpiarPagina('Texto útil del manual.\nÚltima modificación 09/2025\ncc\n12\nManual de Bomberos del Ayuntamiento de Madrid');
  assert.equal(t, 'Texto útil del manual.');
});

test('trocea por página, guarda la sección y salta portadas', () => {
  const fr = trocearManual(MANUAL);
  assert.ok(fr.every(f => f.p >= 2), 'la portada (pág. 1) no tiene texto útil');
  const sotano = fr.find(f => /sótanos/.test(f.x));
  assert.equal(sotano.p, 2);
  const fuga = fr.find(f => /acometida/.test(f.x));
  assert.equal(fuga.p, 3);
  assert.match(fuga.s, /OPERATIVA/);
  assert.ok(fr.every(f => !/Manual de Bomberos|CC BY/.test(f.x)));
});

test('los fragmentos no pasan de ~1.100 caracteres aunque el párrafo sea enorme', () => {
  const largo = '=== Página 4 del PDF ===\n' + 'El agua caliente sanitaria se acumula en depósitos. '.repeat(80);
  const fr = trocearManual(largo);
  assert.ok(fr.length > 2);
  assert.ok(fr.every(f => f.x.length <= 1200));
});

test('repara las ligaduras perdidas solo cuando la palabra completa existe', () => {
  const vocab = vocabulario(['características relativa combustibles identificación '.repeat(5), 'de la '.repeat(50)]);
  const r = repararLigaduras('Las caracterís cas de la densidad rela va de los gases combus bles', vocab);
  assert.equal(r.texto, 'Las características de la densidad relativa de los gases combustibles');
  assert.equal(r.cambios, 3);
  assert.equal(repararLigaduras('de la casa', vocab).cambios, 0);
});

function paquete() {
  const fragmentos = trocearManual(MANUAL).map(f => ({m: 0, ...f}));
  return empaquetarTemario({version: 'prueba', manuales: ['Bloque II - Tema 21 - Instalaciones de la edificación. Gas natural'],
    fragmentos, indice: construirIndiceTemario(fragmentos)});
}

test('busca y cita con manual y página', () => {
  const t = abrirPaqueteTemario(JSON.parse(JSON.stringify(paquete())));
  const [r] = buscarTemario(t, '¿dónde se acumula el butano?', {k: 1});
  assert.equal(r.pagina, 2);
  assert.equal(r.cita, 'Tema 21 · Instalaciones de la edificación. Gas natural, pág. 2 del PDF');
  assert.equal(buscarTemario(t, 'fuga acometida', {k: 1})[0].pagina, 3);
  assert.deepEqual(buscarTemario(t, 'fuga', {manual: 7}), []);
  assert.throws(() => abrirPaqueteTemario({tipo: 'temario-indice', oposicion: 'toledo', fragmentos: []}));
});

test('abre un paquete cifrado con openssl (mismo formato que los manuales) y rechaza otra clave', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'profesor-test-'));
  try {
    writeFileSync(join(dir, 'p.json'), JSON.stringify(paquete()));
    execFileSync('openssl', ['enc', '-aes-256-cbc', '-pbkdf2', '-iter', '200000', '-salt', '-pass', 'pass:clave-de-prueba',
      '-in', join(dir, 'p.json'), '-out', join(dir, 'p.enc')]);
    const buf = readFileSync(join(dir, 'p.enc'));
    const t = await abrirTemarioCifrado(buf, 'clave-de-prueba');
    assert.equal(t.version, 'prueba');
    assert.equal(buscarTemario(t, 'metano', {k: 1})[0].pagina, 2);
    await assert.rejects(() => abrirTemarioCifrado(buf, 'otra'), /clave/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
  await assert.rejects(() => descifrar(new TextEncoder().encode('no cifrado'), 'x'), /formato/);
});

test('el índice publicado está cifrado: cabecera Salted__ y nada legible', () => {
  const buf = readFileSync(new URL('../profesor/temario-indice.json.enc', import.meta.url));
  assert.equal(buf.subarray(0, 8).toString('latin1'), 'Salted__');
  const texto = buf.toString('latin1');
  for (const s of ['temario-indice', 'Página', 'fragmentos', 'bm25', 'Gas Natural']) assert.ok(!texto.includes(s), s);
  assert.ok(buf.length > 1024 * 1024, 'contiene el temario completo');
});

test('el script no escribe en claro dentro del repo y no lleva la clave', () => {
  const src = readFileSync(new URL('../scripts/profesor-temario.mjs', import.meta.url), 'utf8');
  assert.match(src, /env:TEMARIO_CLAVE/);
  assert.match(src, /no puede estar dentro del repo/);
  assert.match(src, /mkdtempSync\(join\(tmpdir\(\)/);
  assert.doesNotMatch(src, /pass:/);
});
