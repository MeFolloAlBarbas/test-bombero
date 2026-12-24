// Cola de envíos (cola.js): nada se pierde sin conexión, nada se queda atrás y solo se olvida lo que el servidor rechaza de verdad.
import test from 'node:test';
import assert from 'node:assert/strict';
import {crearCola} from '../cola.js';
const falla=estado=>Object.assign(new Error('no'),{estado});
function monta(contesta,L=[]){const n={L,guardado:'',enviados:[],hechos:[]};
  n.cola=crearCola({ver:()=>n.L,guarda:()=>{n.guardado=JSON.stringify(n.L);},envia:async x=>{n.enviados.push(x);return contesta(x);},hecho:(x,r)=>n.hechos.push([x,r])});return n;}

test('manda en orden, de uno en uno, y quita cada uno al llegar',async()=>{
  let a=0,max=0;const n=monta(async x=>{max=Math.max(max,++a);await null;a--;return x*2;},[1,2]);await n.cola.mete(3);
  assert.deepEqual([n.enviados,n.hechos,n.L,n.guardado,max],[[1,2,3],[[1,2],[2,4],[3,6]],[],'[]',1]);await n.cola.vacia();assert.equal(n.enviados.length,3,'vacía, no pide nada');});
test('lo que se mete mientras se envía otro sale en la misma pasada (24/12: se quedaba hasta volver a abrir Test)',async()=>{
  let suelta;const n=monta(x=>x===1?new Promise(r=>{suelta=r;}):x,[1]),p=n.cola.vacia(),q=n.cola.mete(2);assert.equal(n.guardado,'[1,2]','guardado antes de enviarlo');suelta();await Promise.all([p,q]);assert.deepEqual([n.enviados,n.L],[[1,2],[]]);});
test('sin red, con la sesión caducada, con el tope del día o con el servidor caído, espera; no se salta el orden',async()=>{
  for(const e of [undefined,401,403,429,500,503]){let mal=true;const n=monta(()=>{if(mal)throw falla(e);},['a','b']);await n.cola.vacia();assert.deepEqual([n.enviados,n.L],[['a'],['a','b']],String(e));mal=false;await n.cola.vacia();assert.deepEqual(n.L,[]);}});
test('si el servidor dice que no vale, se olvida ese y siguen los demás',async()=>{
  for(const e of [400,404,409,413]){const n=monta(x=>{if(x==='a')throw falla(e);},['a','b']);await n.cola.vacia();assert.deepEqual([n.L,n.hechos.map(h=>h[0])],[[],['b']],String(e));}});
