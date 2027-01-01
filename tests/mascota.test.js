import test from 'node:test';
import assert from 'node:assert/strict';
import {ANIMALES,RAREZA,RAREZAS,etapa,entra} from '../mascota.js';
import {existsSync} from 'node:fs';

test('toca uno al azar, cuenta un día por día y faltar no quita nada',()=>{
  let {m,come}=entra(null,'2027-01-01',()=>0);
  assert.deepEqual([m.a,m.d,come],[Object.keys(ANIMALES)[0],1,true]);
  assert.equal(entra(m,'2027-01-01').come,false);
  m=entra(m,'2027-03-01').m;assert.deepEqual([m.a,m.d],[Object.keys(ANIMALES)[0],2]);
  assert.deepEqual([etapa(14),etapa(15),etapa(59),etapa(60)],[0,1,1,2]);
  for(const a in ANIMALES){assert.ok(RAREZAS[RAREZA[a]],a);assert.ok(existsSync(new URL(`../img/mascota/${a}.webp`,import.meta.url)),a);}
});
