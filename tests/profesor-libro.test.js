// Libro del profesor: formato de ficha, validador, cifrado, antichivatazo y explicaciones externas.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {leerBanco} from '../scripts/banco.mjs';
import {validarFicha, validarTema, validarEsquema, validarExterno, abrirTemaCifrado, indexarFichas, fichasSeguras, fichasDePregunta} from '../profesor/libro.js';

const leer = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
// El banco es privado: con copia local (PREGUNTAS) se valida contra él; sin ella, contra un contexto mínimo.
const preguntas = leerBanco() || [{id: 1, t: 'Gas y GLP'}, {id: 2, t: 'Gas y GLP'}, {id: 3, t: 'NRBQ'}, {id: 4, t: 'Trabajos en altura'}, {id: 5, t: 'Tráfico (APRAT)'}];
const ctx = {preguntas: new Set(preguntas.map(p => p.id)), temas: new Set(preguntas.map(p => p.t)), manuales: leer('temario/indice.json').map(m => m.tema)};
const idsBanco = [...ctx.preguntas].slice(0, 3);

function ficha(cambios = {}) {
  return {
    id: 'gas-densidad', tema: 'Gas y GLP', concepto: 'Densidad del gas natural frente al GLP', nivel: 'basico',
    porque: 'El metano pesa menos que el aire y sube; el propano y el butano pesan más y bajan a sótanos y arquetas.',
    sencillo: 'Si hay fuga de gas natural, mira arriba y ventila por arriba. Si es butano o propano, mira abajo: se queda en el suelo.',
    analogia: {texto: 'Como un globo de helio frente a uno lleno de agua.', limite: 'El gas se mezcla con el aire poco a poco; no se queda en una bolsa cerrada.'},
    esquema: {tipo: 'tabla', columnas: ['Gas', 'Densidad', 'Dónde se acumula'], filas: [['Natural', '< aire', 'Arriba'], ['GLP', '> aire', 'Abajo']]},
    mnemotecnia: {regla: 'Natural, al cielo; GLP, al suelo.', explica: 'Rima para recordar hacia dónde va cada gas.'},
    trampas: ['Confundir el comportamiento del butano con el del gas natural.'],
    preguntas: idsBanco, citas: [{manual: 'Tema 21', pagina: 3}],
    ...cambios,
  };
}

test('una ficha completa es válida', () => {
  assert.deepEqual(validarFicha(ficha(), ctx), []);
});

test('el validador exige porqué, analogía con límite, mnemotecnia, trampas y citas', () => {
  const casos = [
    [{porque: 'corto'}, /porque/],
    [{analogia: {texto: 'Como un globo de helio.'}}, /analogia/],
    [{mnemotecnia: {regla: 'x'}}, /mnemotecnia/],
    [{trampas: []}, /trampas/],
    [{citas: [{manual: 'Tema 21'}]}, /citas/],
    [{citas: [{manual: 'Tema 99 inventado', pagina: 3}]}, /desconocido/],
    [{preguntas: [999999]}, /no existen/],
    [{tema: 'Tema inventado'}, /no existe en el banco/],
    [{nivel: 'medio'}, /nivel/],
    [{id: 'Con Espacios'}, /id/],
    [{sencillo: 'Esto lleva <b>HTML</b> dentro y no debería, porque el panel pinta texto plano.'}, /HTML/],
  ];
  for (const [c, re] of casos) assert.ok(validarFicha(ficha(c), ctx).some(e => re.test(e)), JSON.stringify(c));
});

test('esquemas: pasos, árbol y tabla con su forma', () => {
  assert.deepEqual(validarEsquema({tipo: 'pasos', pasos: ['uno', 'dos']}), []);
  assert.deepEqual(validarEsquema({tipo: 'arbol', raiz: {texto: 'raíz', hijos: [{texto: 'a'}, {texto: 'b', hijos: [{texto: 'c'}]}]}}), []);
  assert.ok(validarEsquema({tipo: 'pasos', pasos: ['solo uno']}).length);
  assert.ok(validarEsquema({tipo: 'tabla', columnas: ['a', 'b'], filas: [['1']]}).length);
  assert.ok(validarEsquema({tipo: 'dibujo'}).length);
  assert.ok(validarEsquema({tipo: 'arbol', raiz: {texto: 'sin hijos'}}).length);
});

test('un tema no admite ids repetidos, fichas de otro tema ni relacionadas inexistentes', () => {
  const t = {tipo: 'libro-tema', tema: 'Gas y GLP', fichas: [ficha(), ficha(), ficha({id: 'otra', tema: 'NRBQ'}), ficha({id: 'rel', relacionadas: ['no-existe']})]};
  const err = validarTema(t, ctx).join('\n');
  assert.match(err, /id repetido/);
  assert.match(err, /no de «Gas y GLP»/);
  assert.match(err, /relacionada desconocida/);
});

test('antichivatazo: con una pregunta pendiente se apartan las fichas que la citan', () => {
  const fs = [ficha({id: 'a', preguntas: [1, 2]}), ficha({id: 'b', preguntas: [3]})];
  assert.deepEqual(fichasSeguras(fs, 2).map(f => f.id), ['b']);
  assert.deepEqual(fichasSeguras(fs, null).map(f => f.id), ['a', 'b']);
  assert.deepEqual(fichasDePregunta(fs, 3).map(f => f.id), ['b']);
});

test('las fichas se encuentran por concepto', () => {
  const ix = indexarFichas([ficha(), ficha({id: 'otra', concepto: 'Escala de Glasgow', porque: 'Mide el nivel de conciencia con ojos, voz y movimiento para seguir la evolución del herido.'})]);
  assert.equal(ix.buscar('¿dónde se acumula el butano?')[0].id, 'gas-densidad');
  assert.equal(ix.buscar('Glasgow')[0].id, 'otra');
});

test('un tema cifrado con openssl se abre con la clave y no con otra', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'libro-test-'));
  try {
    writeFileSync(join(dir, 'l.json'), JSON.stringify({tipo: 'libro-tema', tema: 'Gas y GLP', fichas: [ficha()]}));
    execFileSync('openssl', ['enc', '-aes-256-cbc', '-pbkdf2', '-iter', '200000', '-salt', '-pass', 'pass:prueba', '-in', join(dir, 'l.json'), '-out', join(dir, 'l.enc')]);
    const buf = readFileSync(join(dir, 'l.enc'));
    const t = await abrirTemaCifrado(buf, 'prueba');
    assert.equal(t.fichas[0].id, 'gas-densidad');
    await assert.rejects(() => abrirTemaCifrado(buf, 'otra'), /clave/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('los temas publicados están cifrados y el índice público solo dice tema y número de fichas', () => {
  const ix = leer('profesor/libro/indice.json');
  assert.equal(ix.tipo, 'libro-indice');
  assert.ok(ix.temas.length >= 1);
  for (const t of ix.temas) {
    assert.deepEqual(Object.keys(t).sort(), ['fichas', 'slug', 'tema']);
    assert.ok(ctx.temas.has(t.tema), t.tema);
    const buf = readFileSync(new URL(`../profesor/libro/${t.slug}.json.enc`, import.meta.url));
    assert.equal(buf.subarray(0, 8).toString('latin1'), 'Salted__');
    for (const s of ['libro-tema', 'porque', 'mnemotecnia']) assert.ok(!buf.toString('latin1').includes(s), s);
  }
});

test('explicaciones externas: formato, fuentes con fecha y citas de menos de 15 palabras', () => {
  const ext = leer('profesor/externo.json');
  assert.deepEqual(validarExterno(ext), []);
  const malo = {tipo: 'externo', entradas: [{...ext.entradas[0], fuentes: [{url: 'http://x', consultado: 'ayer', cita: 'una cita con muchas palabras que pasa claramente del límite de quince palabras permitido aquí'}]}]};
  const err = validarExterno(malo).join('\n');
  assert.match(err, /https/);
  assert.match(err, /fecha/);
  assert.match(err, /15 palabras/);
});

test('el script del libro no guarda JSON en claro en el repo ni lleva la clave', () => {
  const src = readFileSync(new URL('../scripts/profesor-libro.mjs', import.meta.url), 'utf8');
  assert.match(src, /env:TEMARIO_CLAVE/);
  assert.match(src, /no puede estar dentro del repo/);
  assert.doesNotMatch(src, /pass:/);
});

test('una cita ambigua (p. ej. «Tema 08», que hay dos) no vale; el nombre exacto o un trozo único sí', () => {
  assert.ok(validarFicha(ficha({citas: [{manual: 'Tema 08', pagina: 3}]}), ctx).some(e => /ambiguo/.test(e)));
  assert.deepEqual(validarFicha(ficha({citas: [{manual: 'Bloque II - Tema 08', pagina: 3}]}), ctx), []);
  const capII = ctx.manuales.find(m => m.endsWith('Cap. II'));
  assert.deepEqual(validarFicha(ficha({citas: [{manual: capII, pagina: 3}]}), ctx), []);
});

test('validador: dudas frecuentes opcionales con pregunta y respuesta', async () => {
  const {validarFicha} = await import('../profesor/libro.js');
  const base = {id: 'x-y', tema: 'T', concepto: 'Concepto de prueba', nivel: 'basico', porque: 'Una causa suficientemente larga para pasar el mínimo.',
    sencillo: 'Una explicación sencilla suficientemente larga para pasar.', analogia: {texto: 'Como una cosa cualquiera', limite: 'Hasta cierto punto nada más'},
    esquema: {tipo: 'pasos', pasos: ['a', 'b']}, mnemotecnia: {regla: 'Regla', explica: 'Explicación de la regla'}, trampas: ['Una trampa típica'], preguntas: [1], citas: [{manual: 'Tema 04', pagina: 1}]};
  assert.ok(!validarFicha(base).some(e => /dudas/.test(e)));
  assert.ok(!validarFicha({...base, dudas: [{p: '¿Por qué pasa esto?', r: 'Porque sí, y aquí va una respuesta con el porqué.'}]}).some(e => /dudas/.test(e)));
  assert.ok(validarFicha({...base, dudas: [{p: 'x', r: 'corta'}]}).some(e => /dudas/.test(e)));
});
