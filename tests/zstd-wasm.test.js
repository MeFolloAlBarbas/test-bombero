import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const fixture = readFileSync(new URL('./fixtures/zstd-hello.zst', import.meta.url));
const expected = readFileSync(new URL('./fixtures/zstd-hello.txt', import.meta.url));

test('el WASM local decodifica una trama Zstandard real sin node:zlib', () => {
  const script = String.raw`
    import './monkey/vendor/zstd/wasm_exec.js';
    import {readFileSync} from 'node:fs';
    const ready = new Promise((resolve, reject) => {
      globalThis.monkeyZstdReady = resolve;
      setTimeout(() => reject(new Error('El runtime WASM no ha iniciado')), 8000);
    });
    const go = new globalThis.Go();
    const wasm = readFileSync('./monkey/vendor/zstd/decoder.wasm');
    const {instance} = await WebAssembly.instantiate(wasm, go.importObject);
    go.run(instance).catch(error => { console.error(error); process.exitCode = 1; });
    await ready;
    const compressed = new Uint8Array(readFileSync('./tests/fixtures/zstd-hello.zst'));
    const decoded = globalThis.monkeyZstdDecode(compressed, 1024 * 1024);
    if (decoded instanceof Error) throw decoded;
    const expected = new Uint8Array(Buffer.from(readFileSync('./tests/fixtures/zstd-hello.txt', 'utf8').replace(/\r\n/g, '\n')));
    if (decoded.length !== expected.length || decoded.some((x, i) => x !== expected[i])) {
      throw new Error('El contenido descomprimido no coincide con el original.');
    }
    const limited = globalThis.monkeyZstdDecode(compressed, 8);
    if (!(limited instanceof Error)) throw new Error('No se ha aplicado el límite de descompresión.');
    process.exit(0);
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: root, encoding: 'utf8', timeout: 15000,
  });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});
