import test from 'node:test';
import assert from 'node:assert/strict';
import {answerCard,balancedDay,balanceWindow,weekday,instantForDayStart,localDayKey} from '../monkey/core.js';
import {allocateDay,rebalanceSchedule,safeAdvanceCandidates,typicalDayLoad} from '../monkey/planner.js';
const week={1:1,2:1,3:1,4:1,5:1,6:.5,0:0},tz='Europe/Madrid';
const at=(day,h=18)=>instantForDayStart(day,tz)+h*3600e3;

test('margen de reparto como el de Anki',()=>{assert.equal(balanceWindow(2),0);assert.equal(balanceWindow(3),1);assert.equal(balanceWindow(10),1);assert.equal(balanceWindow(11),2);assert.equal(balanceWindow(16),2);});
test('el reparto nunca cae en día de descanso y elige el día menos cargado',()=>{
  const load={'2027-01-11':50,'2027-01-12':5,'2027-01-13':50};
  assert.equal(balancedDay('2027-01-04',8,week,k=>load[k]||0,true),'2027-01-12');
  for(let n=1;n<=16;n++)for(const start of ['2027-01-08','2027-01-09','2027-01-06']){const d=balancedDay(start,n,week,()=>0,true);assert.notEqual(weekday(d),0,`${start}+${n}`);}
});
test('media jornada: el sábado recibe la mitad de repasos',()=>{
  const load={};for(let i=0;i<600;i++){const start=['2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08'][i%5];const d=balancedDay(start,6+(i%9),week,k=>load[k]||0,true);load[d]=(load[d]||0)+1;}
  const sat=load['2027-01-16'],fri=load['2027-01-15'],mon=load['2027-01-18'];assert.ok(!load['2027-01-17']);assert.ok(sat<fri*.7&&sat>fri*.3,`sábado ${sat}, viernes ${fri}`);assert.ok(mon<fri*1.4,`lunes ${mon}`);
});
test('sin tope de repasos: un día normal planifica todo lo que vence; el domingo de descanso nada',()=>{
  const cards=Array.from({length:3000},(_,i)=>({id:'c'+i,deckId:'d',phase:'review',nominalInterval:5,dueDay:'2027-01-11',dueKind:'calendar',dueAt:instantForDayStart('2027-01-11',tz)}));
  const mon=allocateDay({cards,day:'2027-01-11',config:{week,timezone:tz},now:at('2027-01-11')});assert.equal(mon.tasks.length,3000);
  const sun=allocateDay({cards,day:'2027-01-17',config:{week,timezone:tz},now:at('2027-01-17')});assert.equal(sun.tasks.length,0);
});
test('un acierto a tiempo en un día repartido no infla el intervalo',()=>{
  const c={id:'x',phase:'review',nominalInterval:8,lastAnsweredAt:at('2027-01-04'),dueDay:'2027-01-14',dueGap:10};
  const r=answerCard(c,'good',at('2027-01-14'),{week,timezone:tz,calendarMode:'natural'});assert.equal(r.card.nominalInterval,9);
  const late=answerCard(c,'good',at('2027-01-16'),{week,timezone:tz,calendarMode:'natural'});assert.equal(late.card.nominalInterval,11);
});
test('reequilibrar saca las tarjetas del domingo y respeta el margen',()=>{
  const cards=Array.from({length:40},(_,i)=>({id:'s'+i,phase:'review',nominalInterval:8,dueKind:'calendar',dueDay:'2027-01-17'}));
  const ch=rebalanceSchedule(cards,'2027-01-10',week);assert.equal(ch.length,40);for(const x of ch){assert.notEqual(weekday(x.dueDay),0);assert.ok(['2027-01-15','2027-01-16','2027-01-18','2027-01-19'].includes(x.dueDay),x.dueDay);}
});
test('ampliar jornada solo adelanta tarjetas casi maduras',()=>{
  const cards=[{id:'a',phase:'review',nominalInterval:10,dueKind:'calendar',dueDay:'2027-01-18',lastAnsweredAt:at('2027-01-08')},{id:'b',phase:'review',nominalInterval:10,dueKind:'calendar',dueDay:'2027-01-25',lastAnsweredAt:at('2027-01-15')}];
  assert.deepEqual(safeAdvanceCandidates(cards,'2027-01-17',{timezone:tz}).map(c=>c.id),['a']);
  assert.ok(typicalDayLoad(cards,'2027-01-17',week)>0);
});
test('por defecto los días de descanso no cuentan en el intervalo',()=>{
  // Respondida el viernes con un intervalo de 3 días: sábado (media, 0,5), lunes (1,5), martes (2,5), miércoles (3,5) → vence el miércoles (el domingo no cuenta).
  const c={id:'y',phase:'review',nominalInterval:2,lastAnsweredAt:at('2027-01-06'),dueDay:'2027-01-08',dueGap:2};
  const r=answerCard(c,'good',at('2027-01-08'),{week,timezone:tz});assert.equal(r.card.nominalInterval,3);assert.equal(r.card.dueDay,'2027-01-13');
});
test('la media jornada cuenta medio día y el reparto la usa a medias',()=>{
  // Viernes + 1 día: el sábado (0,5) no llega → lunes.
  const c={id:'h',phase:'review',nominalInterval:0,lastAnsweredAt:at('2027-01-07'),dueDay:'2027-01-08',dueGap:1};
  const r=answerCard({...c,phase:'learning',stepIndex:1},'good',at('2027-01-08'),{week,timezone:tz});assert.equal(r.card.dueDay,'2027-01-11');
});
