import test from 'node:test';
import assert from 'node:assert/strict';
import {permite} from './reglas.js';
const yo={uid:'u1'},fila=(m={})=>({nombre:'Ana Prueba',weeks:{},...m});
const base=()=>new Map([['devices/u1',{key:'k',pid:'p1'}],['devices/u2',{key:'k2',pid:'p2'}],['rk/todo',{p:{p1:fila(),p2:{nombre:'Bea Prueba',weeks:{}}}}]]);
const cambia=mia=>permite(base(),yo,'update','rk/todo',{p:{p1:mia,p2:{nombre:'Bea Prueba',weeks:{}}}});
test('ranking: cada persona guarda su fila, con o sin foto y carta',()=>{
  assert.equal(cambia(fila({weeks:{a:1}})),true,'la web publicada, sin carta');assert.equal(cambia(fila({f:'x'.repeat(6000)})),true);
  assert.equal(cambia(fila({c:'10.12345.300'})),true,'con carta');});
test('ranking: no entra una carta larga o que no sea texto, otro campo ni la fila de otra persona',()=>{
  for(const m of [{c:'x'.repeat(21)},{c:5},{c:{a:1}},{c:['a']},{otro:1},{f:'x'.repeat(6001)}])assert.equal(cambia(fila(m)),false,JSON.stringify(m).slice(0,40));
  assert.equal(permite(base(),yo,'update','rk/todo',{p:{p1:fila(),p2:{nombre:'Bea Prueba',weeks:{},c:'1.1.1'}}}),false);
  const D=base();D.set('vetados/u1',{});assert.equal(permite(D,yo,'update','rk/todo',{p:{p1:fila({c:'1.1.1'}),p2:{nombre:'Bea Prueba',weeks:{}}}}),false,'vetado');});
test('administrador: el código de relleno, que es público, no sirve',()=>{
  for(const code of ['CODIGO_ADMIN','',undefined])assert.equal(permite(new Map(),yo,'create','admins/u1',{code}),false);});
