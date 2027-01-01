import test from 'node:test';
import assert from 'node:assert/strict';
import {ANIMALES} from '../mascota.js';
import {datos,nota,PRUEBAS,OFICIALES,claveErrata} from '../mascota-datos.js';
import {TEMAS,temaDe} from '../test-reglas.js';

const Q={1:{id:1,t:'EPI',c:0,o:['3 años','5 años','8 años'],rec:'<b>Truco</b>'},2:{id:2,t:'EPI',c:1,o:['a','b','c']},3:{id:3,t:'NRBQ',c:2,o:['10','20','30']}};
const t=k=>Date.parse(k+'T10:00:00Z');
const base=(mas={})=>({S:{stats:{1:{ok:1,ko:2},2:{ok:1,ko:0},3:{ok:0,ko:1}},fallos:[1,3],daily:{'2027-01-01':{9:{id:1,a:1,t:t('2027-01-01')},10:{id:2,a:1,t:t('2027-01-01')+1}},'2027-01-05':{9:{id:3,a:null,t:t('2027-01-05')}}}},
  byId:id=>Q[id],temas:['EPI','NRBQ','PRL'],porCazar:[Q[1],Q[3]],erratas:[{}],entrenos:[],hoy:'2027-01-08',ahora:t('2027-01-08'),azar:()=>.5,...mas});
const vacio=base({S:{stats:{},fallos:[],daily:{}},porCazar:[],erratas:[]});

test('las 18 fichas salen, con respuestas y sin ninguna',()=>{
  for(const c of [base(),vacio,base({cartas:[],test:{PRL:[1,4]},marcas:{sexo:'m',t:{4:99}}})])for(const a in ANIMALES){const d=datos(a,c);assert.ok(d.vigila&&d.consejo,a);assert.equal(!d.que,d.cifra===undefined,a);assert.ok(!d.ids||d.ids.length&&d.ids.length<=5,a);assert.ok(!d.cartas||d.cartas.length&&d.cartas.length<=10,a);assert.equal(!!d.boton,!!(d.ids||d.ir||d.cartas||d.marcas),a)}
});
test('cada animal mira lo suyo',()=>{
  const d=a=>datos(a,base());
  assert.deepEqual(d('mamut').ids,[1]);assert.deepEqual(d('fenix').ids,[1]);assert.deepEqual(d('cobra').ids.toSorted(),[1,3]);assert.deepEqual(d('bisonte').ids,[1]);
  assert.equal(d('sable').que,'de aciertos en EPI');assert.equal(d('oso').cifra,7);assert.equal(d('tejon').cifra,1);
  assert.equal(d('golem').cifra,'2 de 3');assert.equal(d('lobo').consejo,'Truco');
  assert.deepEqual(d('murcielago').ids,[3]);assert.equal(d('dragon').consejo,'Empieza por tus fallos.');
});
test('lo de Test también cuenta',()=>{
  const d=a=>datos(a,base({test:{PRL:[1,10]},fechasTest:{PRL:'2026-12-01'}}));
  assert.equal(d('sable').que,'de aciertos en PRL');assert.equal(d('sable').ir,'test');assert.equal(d('oso').cifra,38);assert.equal(d('tejon').cifra,0);assert.equal(d('golem').cifra,'3 de 3');
});
test('los temas de Hoy se cuentan con el nombre del examen',()=>{
  const q={id:9,t:'Sanitario (SVB)',c:0,o:['a','b','c']};
  const d=datos('tejon',base({S:{stats:{9:{ok:1,ko:0}},fallos:[],daily:{'2027-01-05':{9:{id:9,a:0,t:t('2027-01-05')}}}},byId:()=>q,temas:TEMAS,nombre:temaDe}));
  assert.equal(d.cifra,TEMAS.length-1);
});
test('Hércules saca las tarjetas que cayeron y cocodrilo las más olvidadas',()=>{
  const ofi=[...OFICIALES][0],cartas=[{id:'a',s:ofi,l:0},{id:'b',s:'1',l:2},{id:'c',s:'2',l:7}];
  assert.deepEqual(datos('hercules',base({cartas})).cartas,['a']);
  const c=datos('cocodrilo',base({cartas}));assert.deepEqual(c.cartas,['c','b']);assert.equal(c.cifra,7);
  assert.equal(datos('cocodrilo',base()).ir,'tarjetas');
});
test('el baremo de las bases',()=>{
  const p=n=>PRUEBAS.find(x=>x[0]===n);assert.equal(PRUEBAS.length,10);
  assert.equal(nota(p(4),'h',10),5);assert.equal(nota(p(4),'h',6),10);assert.equal(nota(p(4),'h',5),10);assert.equal(nota(p(4),'h',10.1),0);
  assert.equal(nota(p(1),'m',30.38),5);assert.ok(Math.abs(nota(p(2),'h',285)-5.5)<1e-9);assert.equal(nota(p(12),'m',104),10);
});
test('gorila dice la prueba más floja y lo que falta',()=>{
  const g=datos('gorila',base({marcas:{sexo:'h',t:{2:250,4:9.6}}}));
  assert.equal(g.cifra,'5,5');assert.match(g.que,/^Cuerda/);assert.match(g.consejo,/Baja 0,4 s y tienes un 6\./);assert.match(g.consejo,/Media de 2 pruebas: 7,3/);
  assert.equal(datos('gorila',base({marcas:{sexo:'h',t:{4:12}}})).cifra,'No apto');
  assert.equal(datos('gorila',base()).boton,'Apuntar mis marcas');
});
test('búho solo cuenta las erratas nuevas, pterodáctilo los puntos y velocirraptor la mejora',()=>{
  const erratas=[{tema:'EPI',dice:'x'},{tema:'EPI',dice:'y'}];
  assert.equal(datos('buho',base({erratas,vistasErr:[claveErrata(erratas[0])]})).cifra,1);
  assert.equal(datos('ptero',base()).cifra,'0,1');
  const r=datos('raptor',base({ritmo:{mejor:30,ultimo:35,previo:40}}));assert.equal(r.cifra,30);assert.match(r.consejo,/5 s más rápido/);
});
