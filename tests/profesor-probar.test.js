// Página para probar el profesor: un solo archivo, al día y sin datos privados.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';

const pagina = readFileSync(new URL('../profesor/probar.html', import.meta.url), 'utf8');

test('la página publicada está al día (se regenera con node scripts/profesor-probar.mjs)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'probar-'));
  try {
    const salida = join(dir, 'p.html');
    execFileSync('node', [new URL('../scripts/profesor-probar.mjs', import.meta.url).pathname], {env: {...process.env, SALIDA: salida}});
    assert.equal(readFileSync(salida, 'utf8'), pagina);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('un solo archivo con el profesor dentro, sin la clave ni Firestore', () => {
  const codigo = pagina.split('<script type="module">')[1].split('</script>')[0];
  assert.doesNotMatch(codigo, /^\s*(import|export)\s/m);
  for (const m of ['profesor', 'perfil', 'pedagogia', 'examen', 'probar-app']) assert.match(codigo, new RegExp(`__m\\["${m}"\\]`), m);
  assert.match(codigo, /return \{[^}]*añadirMensaje/, 'nombres con ñ bien exportados');
  assert.doesNotMatch(pagina, /TEMARIO_CLAVE|_6Ajd|firebase|firestore\./i);
  assert.match(pagina, /type="password"/);
});
