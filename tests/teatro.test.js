// La demo de Monkey no guarda nada (24/12/2026): la lista vive en memoria y cada vez empieza de nuevo.
import test from 'node:test';import assert from 'node:assert/strict';
import {crearTeatro} from '../monkey/teatro.js';
test('teatrillo: todas nuevas, «Otra vez» vuelve al final, y al reabrir empieza de cero sin tocar las tarjetas',async()=>{
  const C=['a','b','c'].map(id=>({id,deckId:'d',phase:'review',monkeyReviewCount:7,frontHtml:id,...(id==='b'&&{sinTexto:true})})),antes=structuredClone(C);
  const t=crearTeatro({cartas:()=>[...C],hoy:()=>'2026-12-24',traer:async()=>{delete C[1].sinTexto}});await t.abrir(new Set(['d']));
  let c=await t.siguiente();assert.deepEqual([c.id,c.phase,c.monkeyReviewCount,c.frontHtml],['a','new',0,'a']);assert.deepEqual(t.cuentas(),{new:3,learning:0,review:0});
  await t.responder('again');assert.deepEqual(t.cuentas(),{new:2,learning:1,review:0});assert.equal(t.prevista(c).id,'b');
  c=await t.siguiente();assert.equal(c.id,'b');await t.responder('good');c=await t.siguiente();assert.equal(c.id,'c');await t.responder('easy');
  c=await t.siguiente();assert.deepEqual([c.id,c.phase],['a','learning']);await t.responder('again');assert.equal(t.prevista(c),null,'ella misma: se espera');
  c=await t.siguiente();await t.responder('hard');assert.equal(await t.siguiente(),null);assert.deepEqual(t.hechas(),{new:2,learning:1,review:0});
  await t.abrir(new Set(['d']));assert.deepEqual(t.cuentas(),{new:3,learning:0,review:0});assert.equal((await t.siguiente()).phase,'new');
  delete antes[1].sinTexto;assert.deepEqual(C,antes,'las de verdad no cambian');
  t.cerrar();assert.equal(t.fila,null);assert.equal(await t.siguiente(),null);
});
test('teatrillo: sin conexión sigue con las que ya tienen texto',async()=>{
  const t=crearTeatro({cartas:()=>[{id:'a',sinTexto:true},{id:'b'}],hoy:()=>'2026-12-24',traer:async()=>{}});await t.abrir(new Set());assert.equal((await t.siguiente()).id,'b');});
