import {readFileSync, mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
  .filter(([, attrs, body]) => !/\bsrc\s*=|ld\+json/i.test(attrs) && body.trim());
if (!scripts.length) throw new Error('No se han encontrado bloques JavaScript inline en index.html.');
const dir = mkdtempSync(join(tmpdir(), 'tbm-inline-check-'));
try {
  for (let i = 0; i < scripts.length; i++) {
    const [, attrs, body] = scripts[i];
    const isModule = /type\s*=\s*["']module["']/i.test(attrs);
    const file = join(dir, `inline-${i + 1}.${isModule ? 'mjs' : 'cjs'}`);
    writeFileSync(file, body);
    const result = spawnSync(process.execPath, ['--check', file], {encoding: 'utf8'});
    if (result.status !== 0) {
      process.stderr.write(`Error de sintaxis en el bloque inline ${i + 1}:\n${result.stderr || result.stdout}`);
      process.exitCode = 1;
      break;
    }
  }
  if (!process.exitCode) console.log(`${scripts.length} bloques JavaScript inline de index.html: sintaxis correcta.`);
} finally {
  rmSync(dir, {recursive: true, force: true});
}
