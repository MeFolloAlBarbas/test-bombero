// La explicación de Monkey a quien compra los mazos (30/12/2026): lo que enseña es lo que hace el algoritmo.
import test from 'node:test';import assert from 'node:assert/strict';
import {pasos,plazo,sitio} from '../monkey/guia.js';import {answerCard} from '../monkey/core.js';
test('guía: la línea lleva los pasos de verdad y cada plazo cae en su sitio',()=>{
  const L=pasos(16);assert.deepEqual(L,[1,2,3,5,8,12,16]);assert.equal(pasos(7).at(-1),7);
  let c={phase:'new'},t=Date.UTC(2027,0,4,10);const D=[];for(let i=0;i<6;i++){const r=answerCard(c,'good',t);c=r.card;t=r.due.dueAt+36e5;D.push(r.intervalMs/864e5);}assert.deepEqual(D,L.slice(1),'siempre «Bien» recorre la línea, desde los 2 días (1 es el «Difícil» de una nueva)');
  assert.equal(sitio(0,L),0);assert.equal(sitio(16,L),1);assert.equal(sitio(99,L),1);assert.equal(sitio(1,L),1/7);assert.equal(sitio(4,L),3.5/7);
  let a=-1;for(let d=0;d<=16;d+=.5){assert.ok(sitio(d,L)>=a);a=sitio(d,L);}
});
test('guía: los plazos, dichos enteros',()=>{assert.deepEqual([9e5,432e5,864e5,3*864e5].map(plazo),['15 minutos','12 horas','1 día','3 días']);});
