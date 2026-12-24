import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('cada dibujo de norma tiene su archivo y ninguno sobra',()=>{
  const T=JSON.parse(fs.readFileSync(new URL('../monkey/trucos.json',import.meta.url))),hay=fs.readdirSync(new URL('../img/normas/',import.meta.url)).map(f=>f.replace('.webp',''));
  assert.deepEqual([...new Set(Object.values(T))].sort(),hay.sort());assert.ok(Object.keys(T).every(k=>/^\d+$/.test(k)));
});
