import test from 'node:test';
import assert from 'node:assert/strict';
import {planGuiado,CARGA_POR_NUEVA} from '../monkey/guiado.js';

const semana={1:1,2:1,3:1,4:1,5:1,6:.5,0:0},hoy=new Date(2027,0,4);
test('guiado: con poco que estudiar cabe el tope de 16 días',()=>{
  const p=planGuiado({cartas:2000,minutos:60,semana,hoy});
  assert.equal(p.cabe16,true);assert.equal(p.tope,16);assert.ok(p.alDia<=p.cap*1.05);
});
test('guiado: con 12.000 tarjetas y 1 h no cabe el 16 y propone un tope mayor',()=>{
  const p=planGuiado({cartas:12000,minutos:60,semana,hoy});
  assert.equal(p.cabe16,false);assert.ok(p.tope>16);
  assert.equal(p.nuevas,Math.floor(400/CARGA_POR_NUEVA));
  assert.ok(p.fin>'2027-06-01','las nuevas tardan meses');
});
test('guiado: con fecha de examen, las nuevas entran antes y avisa si no caben',()=>{
  const p=planGuiado({cartas:12000,minutos:60,semana,examen:'2027-06-01',hoy});
  assert.ok(p.nuevas>Math.floor(400/CARGA_POR_NUEVA));assert.equal(p.prisa,true);assert.ok(p.fin<'2027-06-01');
});
test('guiado: el domingo de descanso no lleva tarjetas en la previsión y el sábado la mitad de nuevas',()=>{
  const p=planGuiado({cartas:5000,minutos:120,semana,hoy});
  const dom=p.prevision.find(x=>x.wd===0),sab=p.prevision.find(x=>x.wd===6),lun=p.prevision.find(x=>x.wd===1);
  assert.equal(dom.nuevas+dom.repasos,0);assert.equal(sab.nuevas,Math.round(lun.nuevas/2));
});
test('guiado: el tope elegido a mano manda',()=>{
  assert.equal(planGuiado({cartas:12000,minutos:60,semana,tope:16,hoy}).tope,16);
});
