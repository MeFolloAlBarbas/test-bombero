import test from 'node:test';
import assert from 'node:assert/strict';
import {novedad,nombres,toque} from '../mascota-habla.js';
import {ANIMALES} from '../mascota.js';
const q={id:1,t:'PRL',c:0},base=(x={})=>({S:{daily:{}},byId:()=>q,n:'Tizón',d:{cifra:3,que:'fallos',boton:'Ir',consejo:''},visto:null,...x});
const dia=(a,t)=>({daily:{'2027-01-02':{9:{id:1,a,t}}}});
test('cada animal tiene nombres y un gesto',()=>{for(const a in ANIMALES){assert.equal(nombres(a).length,3,a);assert.ok(toque(a)>0&&toque(a)<8,a);assert.match(novedad(a,base()).texto,/^Soy Tizón\. /)}});
test('comenta lo contestado, una sola vez',()=>{
  const v={t:10,f:'3|fallos'};
  const mal=novedad('dragon',base({visto:v,S:dia(1,20)}));assert.match(mal.texto,/^1 fallo en PRL\./);assert.equal(mal.visto.t,20);
  assert.match(novedad('dragon',base({visto:v,S:dia(0,20)})).texto,/^Esa, bien\./);
  assert.equal(novedad('dragon',base({visto:mal.visto,S:dia(1,20)})),null);
});
test('sin respuestas nuevas, solo habla si cambia lo que vigila',()=>{
  const v={t:10,f:'3|fallos'};assert.equal(novedad('rana',base({visto:v})),null);
  assert.equal(novedad('rana',base({visto:v,d:{cifra:4,que:'fallos'}})).texto,'4 fallos.');
  assert.equal(novedad('rana',base({visto:v,d:{cifra:0,que:'fallos'}})),null);
});
