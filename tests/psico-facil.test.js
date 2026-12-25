// Psicotécnico fácil del desempate de la Comunidad de Madrid (psico-facil.js).
import test from 'node:test';import assert from 'node:assert/strict';import {generar,puntua,CUANTAS} from '../psico-facil.js';
test('mil rondas: cuatro opciones distintas (salvo en «la distinta», tres iguales y una no), una sola buena y de todos los tipos',()=>{
  for(let r=0;r<200;r++){const Q=generar();assert.equal(Q.length,CUANTAS);for(const q of Q){assert.equal(q.o.length,4);assert.ok(q.c>=0&&q.c<4);
    if(q.t==='La distinta'){const otras=q.o.filter((_,i)=>i!==q.c);assert.equal(new Set(otras).size,1);assert.notEqual(q.o[q.c],otras[0]);}else assert.equal(new Set(q.o).size,4,q.t);
    if(q.t==='Iguales')assert.equal(q.o[q.c],q.img);}
    for(let i=0;i<CUANTAS;i+=6)assert.equal(new Set(Q.slice(i,i+6).map(q=>q.t)).size,4);}
  const pos=[0,0,0,0];for(let r=0;r<50;r++)for(const q of generar())pos[q.c]++;for(const n of pos)assert.ok(n>600&&n<900,'la buena, en cualquier sitio: '+pos);});
test('puntos: 10 por acierto y la racha multiplica cada tres; un fallo la corta',()=>{const Q=Array.from({length:8},()=>({c:1}));
  assert.deepEqual(puntua(Q,[1,1,1,0,1]),{pts:50,racha:1,mejor:3,aciertos:4,fallos:1});assert.deepEqual(puntua(Q,[]),{pts:0,racha:0,mejor:0,aciertos:0,fallos:0});});
