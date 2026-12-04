import test from 'node:test';
import assert from 'node:assert/strict';
import {orderTaskQueue,deferTask} from '../monkey/core.js';

const task=(cardId,dueAt)=>({cardId,dueAt,status:'waiting'});

test('deferTask mueve solo la tarjeta indicada y conserva el resto del orden',()=>{
  const input=[task('a',100),task('b',200),task('c',300)];
  assert.deepEqual(deferTask(input,'b').map(t=>t.cardId),['a','c','b']);
  assert.deepEqual(input.map(t=>t.cardId),['a','b','c']);
  assert.deepEqual(deferTask(input,null).map(t=>t.cardId),['a','b','c']);
});

test('la cola respeta el orden de vencimiento',()=>{
  const input=[task('c',300),task('a',100),task('b',200)];
  assert.deepEqual(orderTaskQueue(input).map(t=>t.cardId),['a','b','c']);
});

test('«Otra vez» manda la tarjeta al final aunque venza antes',()=>{
  const input=[task('a',100),task('b',200),task('c',300)];
  const queue=orderTaskQueue(input,{lastCardId:'a',lastGrade:'again'});
  assert.deepEqual(queue.map(t=>t.cardId),['b','c','a']);
});

test('si solo queda una tarjeta, «Otra vez» no la elimina ni la duplica',()=>{
  const input=[task('a',100)];
  assert.deepEqual(orderTaskQueue(input,{lastCardId:'a',lastGrade:'again'}).map(t=>t.cardId),['a']);
});

test('otras respuestas no alteran la cola y la entrada no se modifica',()=>{
  const input=[task('a',100),task('b',200),task('c',300)];
  assert.deepEqual(orderTaskQueue(input,{lastCardId:'a',lastGrade:'good'}).map(t=>t.cardId),['a','b','c']);
  assert.deepEqual(orderTaskQueue(input,{lastCardId:'a',lastGrade:'hard'}).map(t=>t.cardId),['a','b','c']);
  assert.deepEqual(input.map(t=>t.cardId),['a','b','c']);
});
