import test from 'node:test';import assert from 'node:assert/strict';import {textoPregunta} from '../scripts/aviso-texto.mjs';
const D='2026-12-30',plan={[D]:[1,2,3,null,null,null,null,null,null,null,null,null]};
test('el aviso lleva el tema y la pregunta de su hora',()=>{
  const x={plan,banco:[{id:2,t:'Tema A',q:'¿Pregunta de ejemplo?'},{id:3,q:'x'.repeat(5000)}]};
  assert.deepEqual(textoPregunta(x,D,10),{title:'10:00 · Tema A',body:'¿Pregunta de ejemplo?'});
  assert.equal(textoPregunta(x,D,11).body.length,300);
});
test('sin la pregunta (aún cerrada, sin servidor u otra hora) sale el aviso de siempre',()=>{
  for(const [x,h] of [[{plan,banco:[]},12],[{},15],[{plan,banco:[{id:2,q:'a'}]},8]])assert.deepEqual(textoPregunta(x,D,h),{title:`Pregunta de las ${h}:00`,body:'Hasta las 00:00'});
});
