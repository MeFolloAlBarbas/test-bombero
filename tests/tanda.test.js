// La tanda de Test (tanda.js): qué se puede marcar, qué se repasa al final y el reloj del simulacro.
import test from 'node:test';
import assert from 'node:assert/strict';
import {nueva,contestadas,responde,ve,duda,estado,repaso,vecina,crearReloj} from '../tanda.js';
const tanda=(modo='simulacro',tipo='sim')=>nueva({id:7,preguntas:[0,1,2,0].map((c,i)=>({id:i,c}))},{tipo,modo,temas:[],segundos:tipo==='sim'&&5400,baraja:()=>[2,0,1]});
const reloj=()=>{let t=1e12;const r=crearReloj(()=>t);return {...r,pasa:(s,cada=.5)=>{for(let k=0;k<s;k+=cada){t+=cada*1000;r.tic();}},salta:s=>{t+=s*1000;}};};

test('una tanda nueva está en blanco y se puede guardar tal cual',()=>{const r=tanda();assert.deepEqual([contestadas(r),r.a,r.ord.length,r.s,'demo' in r],[0,[null,null,null,null],4,5400,false]);
  assert.deepEqual(JSON.parse(JSON.stringify(r)),r);assert.equal('s' in tanda('practica','tema'),false,'por temas no hay reloj');});
test('en el simulacro se cambia y se quita lo marcado; en práctica, no',()=>{
  const r=tanda();assert.ok(responde(r,1));assert.ok(responde(r,2));assert.equal(r.a[0],2);responde(r,2);assert.equal(r.a[0],null);
  const p=tanda('practica','tema');assert.ok(responde(p,1));assert.equal(responde(p,0),false);assert.equal(p.a[0],1);});
test('no se sale de la primera ni de la última, y la duda se pone y se quita',()=>{const r=tanda();assert.deepEqual([ve(r,-1),ve(r,4),r.i,ve(r,3),r.i],[false,false,0,true,3]);duda(r);assert.deepEqual(r.dud,[3]);duda(r);assert.deepEqual(r.dud,[]);});
test('el simulacro no dice si está bien hasta entregar; en blanco solo si ya se ha visto',()=>{
  const r=tanda();r.a=[0,0,null,null];r.vis=[0,1,2];r.i=3;const L=fin=>[0,1,2,3].map(i=>estado(r,i,fin));assert.deepEqual(L(),['m','m','bl','']);assert.deepEqual(L(true),['ok','ko','bl','bl']);r.modo='practica';assert.deepEqual(L(),['ok','ko','bl','']);});
test('al acabar se repasan las falladas y en blanco; si no hay, todas',()=>{
  const r=tanda();r.a=[0,0,2,null];assert.deepEqual(repaso(r),[1,3]);r.i=1;assert.deepEqual([vecina(r,1),vecina(r,-1)],[3,undefined]);r.i=2;assert.deepEqual([vecina(r,1),vecina(r,-1)],[3,1],'también desde una acertada');r.a=[0,1,2,0];assert.deepEqual(repaso(r),[0,1,2,3]);});

test('el reloj solo corre en marcha, y solo en el simulacro',()=>{
  const c=reloj(),r=tanda();c.pasa(60);assert.equal(c.queda(r),5400);c.anda(r);c.pasa(60);assert.equal(c.queda(r),5340);assert.equal(c.para(),true);assert.equal(c.para(),false);c.pasa(60);assert.equal(c.queda(r),5340,'en pausa');
  c.anda(r);c.anda(r);c.pasa(10);assert.equal(c.queda(r),5330,'al seguir, sigue donde estaba');c.para();c.anda(tanda('practica','tema'));assert.equal(c.tic(),false);});
test('no baja de cero',()=>{const c=reloj(),r=tanda();r.s=3;c.anda(r);c.pasa(20);assert.equal(c.queda(r),0);});
test('con el aparato suspendido o la hora cambiada, ese rato no cuenta',()=>{
  const c=reloj(),r=tanda();c.anda(r);c.pasa(60);c.salta(7200);assert.equal(c.queda(r),5330,'dos horas con la tapa cerrada: 10 s como mucho');c.salta(-3600);assert.equal(c.queda(r),5330,'atrasar la hora no regala tiempo');c.pasa(30);assert.equal(c.queda(r),5300);});
