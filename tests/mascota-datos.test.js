import test from 'node:test';
import assert from 'node:assert/strict';
import {ANIMALES} from '../mascota.js';
import {datos} from '../mascota-datos.js';

const Q={1:{id:1,t:'EPI',c:0,o:['3 años','5 años','8 años'],rec:'<b>Truco</b>'},2:{id:2,t:'EPI',c:1,o:['a','b','c']},3:{id:3,t:'NRBQ',c:2,o:['10','20','30']}};
const t=k=>Date.parse(k+'T10:00:00Z');
const base=(mas={})=>({S:{stats:{1:{ok:1,ko:2},2:{ok:1,ko:0},3:{ok:0,ko:1}},fallos:[1,3],daily:{'2027-01-01':{9:{id:1,a:1,t:t('2027-01-01')},10:{id:2,a:1,t:t('2027-01-01')+1}},'2027-01-05':{9:{id:3,a:null,t:t('2027-01-05')}}}},
  byId:id=>Q[id],temas:['EPI','NRBQ','PRL'],porCazar:[Q[1],Q[3]],erratas:[{}],entrenos:[],hoy:'2027-01-08',ahora:t('2027-01-08'),azar:()=>.5,proximoOpen:()=>'2027-01-30',...mas});
const vacio=base({S:{stats:{},fallos:[],daily:{}},porCazar:[],erratas:[]});

test('las 18 fichas salen, con respuestas y sin ninguna',()=>{
  for(const c of [base(),vacio])for(const a in ANIMALES){const d=datos(a,c);assert.ok(d.vigila&&d.consejo,a);assert.equal(!d.que,d.cifra===undefined,a);assert.ok(!d.ids||d.ids.length&&d.ids.length<=5,a);assert.equal(!!d.boton,!!(d.ids||d.ir||d.entrena),a)}
});
test('cada animal mira lo suyo',()=>{
  const d=a=>datos(a,base());
  assert.deepEqual(d('mamut').ids,[1]);assert.deepEqual(d('fenix').ids,[1]);assert.deepEqual(d('cobra').ids.toSorted(),[1,3]);assert.deepEqual(d('bisonte').ids,[1]);
  assert.equal(d('sable').que,'de aciertos en EPI');assert.equal(d('oso').cifra,7);assert.equal(d('tejon').cifra,1);
  assert.equal(d('ptero').cifra,1);assert.equal(d('golem').cifra,'2 de 3');assert.equal(d('hercules').cifra,22);assert.equal(d('lobo').consejo,'Truco');
  assert.deepEqual(d('murcielago').ids,[3]);assert.equal(d('dragon').consejo,'Empieza por tus fallos.');
  assert.equal(datos('gorila',base({entrenos:['2027-01-07','2026-12-01']})).cifra,1);
});
