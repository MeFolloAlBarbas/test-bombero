// Página de evaluación del profesor IA: un solo archivo, al día con los módulos y sin datos privados.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';

const pagina = readFileSync(new URL('../profesor/evaluar.html', import.meta.url), 'utf8');

test('la página publicada está al día (se regenera con node scripts/profesor-evaluar.mjs)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'evaluar-'));
  try {
    const salida = join(dir, 'e.html');
    execFileSync('node', [new URL('../scripts/profesor-evaluar.mjs', import.meta.url).pathname], {env: {...process.env, SALIDA: salida}});
    assert.equal(readFileSync(salida, 'utf8'), pagina, 'vuelve a generar profesor/evaluar.html');
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('un solo archivo: sin imports ni exports y con el código del profesor dentro', () => {
  const codigo = pagina.split('<script type="module">')[1].split('</script>')[0];
  assert.doesNotMatch(codigo, /^\s*(import|export)\s/m);
  for (const m of ['diagnostico', 'motor', 'bm25', 'temario', 'libro', 'bateria', 'bateria-modelo', 'evaluar-app']) assert.match(codigo, new RegExp(`__m\\["${m}"\\]`), m);
});

test('no lleva la clave ni nada del temario en claro; carga el modelo sin worker', () => {
  assert.doesNotMatch(pagina, /TEMARIO_CLAVE|_6Ajd/);
  assert.match(pagina, /type="password"/);
  assert.match(pagina, /enWorker: false/);
  assert.match(pagina, /raw\.githubusercontent\.com\/MeFolloAlBarbas\/test-bombero\/profesor-ia\//);
  assert.doesNotMatch(pagina, /firebase|firestore\./i);
});
