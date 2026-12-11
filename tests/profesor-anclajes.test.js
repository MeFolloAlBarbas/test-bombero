// Puntos de anclaje que usará el profesor IA. Si alguno cambia de nombre o desaparece,
// esta prueba avisa antes de que el panel se rompa en silencio.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {leerBanco} from '../scripts/banco.mjs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const monkey = readFileSync(new URL('../monkey/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../monkey/monkey.css', import.meta.url), 'utf8');

test('preguntas tipo test: show, answer, next y finish siguen existiendo', () => {
  for (const f of ['show', 'answer', 'next', 'finish']) {
    assert.match(html, new RegExp(`\\nfunction ${f}\\(`), `falta function ${f}()`);
  }
});

test('preguntas tipo test: la explicación va en #after y las opciones llevan data-o', () => {
  assert.match(html, /<div id="after"><\/div>/);
  assert.match(html, /class="op" data-o="\$\{o\}"/);
  assert.match(html, /getElementById\('after'\)\.innerHTML=/);
});

test('simulacro: no se corrige pregunta a pregunta (el asistente solo va en la revisión final)', () => {
  assert.match(html, /if\(run\.mode==='simulacro'\)\{run\.ans\.push\(o\);next\(\);return\}/);
  assert.match(html, /const wrong=run\.qs\.map/);
});

test('Monkey: renderView, shownBack, isFs y la raíz de pantalla completa', () => {
  assert.match(monkey, /\nfunction renderView\(\)\{/);
  assert.match(monkey, /\nfunction shownBack\(c\)\{/);
  assert.match(monkey, /\nfunction isFs\(\)\{return !!root&&\(document\.fullscreenElement===root/);
  assert.match(monkey, /<div class="mk-view" id="mk-view"><\/div>/);
  assert.match(monkey, /let [^;]*currentCard=null,revealed=false/);
});

test('Monkey: el ancho del contenido en pantalla completa sigue limitado a 980 px', () => {
  assert.match(css, /#monkey-root:fullscreen,#monkey-root\[data-fs="1"\]\{[^}]*calc\(\(100vw - 980px\)\/2\)/);
});

// El banco es privado desde el 11/12: esta prueba usa una copia local (PREGUNTAS) y se salta si no la hay.
const banco = leerBanco();
test('las preguntas del banco tienen los campos que leerá el asistente', {skip: !banco && 'sin copia local del banco (es privado)'}, () => {
  const qs = banco;
  assert.ok(Array.isArray(qs) && qs.length > 0);
  for (const q of qs.slice(0, 50)) {
    assert.equal(typeof q.id, 'number');
    assert.equal(typeof q.q, 'string');
    assert.ok(Array.isArray(q.o) && q.o.length >= 3);
    assert.equal(typeof q.c, 'number');
  }
});
