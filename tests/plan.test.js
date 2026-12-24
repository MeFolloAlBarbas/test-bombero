// Plan de nuevas (monkey/plan.js): cupo del día, ajustes con los que se reparten las nuevas y qué plan gana al sincronizar.
import test from 'node:test';
import assert from 'node:assert/strict';
import {planFijo,cupo,ajustesDelDia,nuevasPara,planTrasSincronizar} from '../monkey/plan.js';

const semana={0:0,1:1,2:1,3:1,4:1,5:1,6:1};   // domingo de descanso
const plan={v:3,modo:'vez',orden:[],fuera:[],createdAt:100};
const LUNES='2026-12-21',DOMINGO='2026-12-20';

test('el cupo es el número del plan; sin plan o en día de descanso, no hay cupo',()=>{
  assert.equal(planFijo({loadPlan:{v:2}}),null);
  assert.equal(cupo({loadPlan:plan,globalNewLimit:30,week:semana},LUNES),30);
  assert.equal(cupo({loadPlan:plan,globalNewLimit:30,week:semana},DOMINGO),null);
  assert.equal(cupo({globalNewLimit:30,week:semana},LUNES),null);
});

test('quien empieza mañana no tiene nuevas hoy, con plan o sin él; ese día, las suyas',()=>{
  const MARTES='2026-12-22',con={loadPlan:plan,globalNewLimit:30,week:semana,empieza:MARTES},sin={globalNewLimit:null,week:semana,empieza:MARTES};
  assert.equal(cupo(con,LUNES),0);assert.equal(ajustesDelDia(con,LUNES,{esHoy:true}).globalNewLimit,0);
  assert.equal(cupo(sin,LUNES),0);assert.equal(ajustesDelDia(sin,LUNES,{esHoy:true}).globalNewLimit,0,'sin plan tampoco salen todas');
  assert.equal(cupo(con,MARTES),30);assert.equal(cupo(sin,MARTES),null);
  assert.equal(cupo(con,DOMINGO),null,'el descanso manda');
});

test('ajustes del día: con plan, su número; sin plan ni límite, el techo de hoy; si no, los mismos ajustes',()=>{
  const con={loadPlan:plan,globalNewLimit:30,week:semana};let pedido=0;
  assert.equal(ajustesDelDia(con,LUNES,{esHoy:true,techo:()=>{pedido++;return {nuevas:5};}}).globalNewLimit,30);
  assert.equal(pedido,0,'con plan no se calcula el techo (es caro)');
  assert.equal(ajustesDelDia(con,DOMINGO).globalNewLimit,30,'en descanso no hay cupo: quedan los ajustes');
  const sin={globalNewLimit:null,week:semana};
  assert.equal(ajustesDelDia(sin,LUNES,{esHoy:true,techo:()=>({nuevas:5}),hechas:()=>3}).globalNewLimit,8);
  assert.equal(ajustesDelDia(sin,LUNES,{esHoy:false,techo:()=>({nuevas:5})}),sin,'otro día: sin techo');
});

test('nuevas para acabar a tiempo cuentan las ya vistas hoy y nunca bajan de 1',()=>{
  assert.equal(nuevasPara(100,'2026-12-26',semana,{hechas:20,ayer:'2026-12-20'}),20);
  assert.equal(nuevasPara(0,'2026-12-26',semana,{ayer:'2026-12-20'}),1);
});

test('al sincronizar, el plan más reciente gana con su número aunque los demás ajustes no ganen',()=>{
  const viejo={...plan,createdAt:100},nuevo={...plan,createdAt:200};
  const local={loadPlan:viejo,globalNewLimit:20},remoto={loadPlan:nuevo,globalNewLimit:69};
  assert.deepEqual(planTrasSincronizar(local,remoto,local),{loadPlan:nuevo,globalNewLimit:69});
  assert.deepEqual(planTrasSincronizar(remoto,local,remoto),{},'el de aquí es el más reciente: nada que tocar');
  assert.deepEqual(planTrasSincronizar(remoto,local,local),{loadPlan:nuevo,globalNewLimit:69},'si los ajustes remotos ganan, el plan de aquí se queda');
});
