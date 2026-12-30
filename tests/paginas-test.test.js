import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {hacer,slug} from '../scripts/paginas-test.mjs';import {TEMA,TEMA_BCM} from '../servidor/src/demo.js';
test('páginas de test por tema: solo las de la demo, sin las que aún van a salir en Hoy ni las retiradas, y con el texto escapado',()=>{
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'pag-')),w=f=>fs.writeFileSync(path.join(d,f[0]),f[1]),q=(id,n)=>({id,q:`Pregunta ${id} <i>`,o:Array(n).fill('x'),c:1,que:'<mark class="k">sí</mark><script>',fallo:Array(n).fill('no'),f:'Tema'});
  const H=TEMA['Hidráulica'];
  w(['preguntas.json',JSON.stringify([...Object.values(TEMA).flat().map(i=>({...q(i,3),...(i===H[2]&&{fuera:'x'})})),q(1,3)])]);w(['comunidad.json',JSON.stringify(Object.values(TEMA_BCM).flat().map(i=>q(i,4)))]);
  w(['plan.json',JSON.stringify({'2026-12-01':[H[0]],'2027-01-05':[H[1]]})]);
  for(const f of ['test-bomberos.html','sitemap.xml'])fs.copyFileSync(new URL('../'+f,import.meta.url),path.join(d,f));
  const U=hacer(d,d,'2026-12-30'),h=fs.readFileSync(path.join(d,'test/hidraulica.html'),'utf8');
  assert.equal(new Set(U).size,U.length);assert.ok(U.length>60);assert.ok(!U.some(u=>/autolitic/.test(u)));
  assert.ok(h.includes(`Pregunta ${H[0]} &lt;i&gt;`));assert.ok(!h.includes(`Pregunta ${H[1]} `),'la que sale en Hoy el 5/1');assert.ok(!h.includes(`Pregunta ${H[2]} `),'la retirada');
  assert.ok(h.includes('<mark>sí</mark>&lt;script&gt;'));assert.match(h,/8 preguntas de Hidráulica/);
  const t=fs.readFileSync(path.join(d,'test-bomberos.html'),'utf8');for(const u of U)assert.ok(t.includes(`href="${u}"`),u);assert.equal(fs.readFileSync(path.join(d,'sitemap.xml'),'utf8').split('<loc>').length-1,4+U.length);
  assert.equal(slug('15. Hidráulica'),'hidraulica');fs.rmSync(d,{recursive:true});
});
