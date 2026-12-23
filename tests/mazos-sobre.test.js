import test from 'node:test';import assert from 'node:assert/strict';
import {publica,cierra,abre} from '../scripts/mazos-sobre.mjs';
test('los mazos de la Comunidad se cierran sin MAZOS_CLAVE y solo se abren con ella',()=>{
  const d=Buffer.from('mazo de prueba'),s=cierra(publica('clave-a'),d);assert.deepEqual(abre('clave-a',s),d);assert.ok(!s.includes(d));
  assert.throws(()=>abre('clave-b',s));const mal=Buffer.from(s);mal[mal.length-1]^=1;assert.throws(()=>abre('clave-a',mal));});
