import test from 'node:test';
import assert from 'node:assert/strict';
import {answerCard,balancedDay,balanceWindow,weekday,instantForDayStart,localDayKey,strictDay,diasDeEstudio,dayNumber,keyFromDayNumber,DAY_MS} from '../monkey/core.js';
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
  const r=answerCard(c,'good',at('2027-01-08'),{week,timezone:tz,calendarMode:'effective'});assert.equal(r.card.nominalInterval,3);assert.equal(r.card.dueDay,'2027-01-13');
});
test('la media jornada cuenta medio día y el reparto la usa a medias',()=>{
  // Viernes + 1 día: el sábado (0,5) no llega → lunes.
  const c={id:'h',phase:'review',nominalInterval:0,lastAnsweredAt:at('2027-01-07'),dueDay:'2027-01-08',dueGap:1};
  const r=answerCard({...c,phase:'learning',stepIndex:1},'good',at('2027-01-08'),{week,timezone:tz,calendarMode:'effective'});assert.equal(r.card.dueDay,'2027-01-11');
});

// ===== Calendario estricto (3/12): tope en días de calendario, nunca en descanso, nunca más tarde del tope =====
const sw={1:1,2:1,3:1,4:1,5:1,6:.5,0:0};
// Desde la versión 11 (16/12) strictDay solo la usa FSRS; Monkey cuenta en días de estudio.
test('estricto: 16 días desde un viernes caen en domingo → se adelanta al sábado',()=>{
  // 2027-01-08 es viernes; +16 = 2027-01-24 (domingo) → sábado 23
  assert.equal(strictDay('2027-01-08',16,sw,null,16),'2027-01-23');
});
test('estricto: 1 día desde el sábado (domingo de descanso) → lunes, el único hueco posible',()=>{
  assert.equal(strictDay('2027-01-09',1,sw,null,16),'2027-01-11');
});
test('estricto: con cualquier carga, nunca descanso, nunca hoy y nunca más allá del tope',()=>{
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let s0=dayNumber('2027-01-04');s0<dayNumber('2027-03-01');s0++)for(let n=1;n<=16;n++)for(let rep=0;rep<3;rep++){
    const load={};for(let d=0;d<25;d++)load[keyFromDayNumber(s0+d)]=Math.floor(rnd()*500);
    const start=keyFromDayNumber(s0),k=strictDay(start,n,sw,x=>load[x]||0,16),gap=dayNumber(k)-s0;
    assert.notEqual(weekday(k),0,`${start}+${n}`);assert.ok(gap>=1,`${start}+${n}`);assert.ok(gap<=16,`${start}+${n} → ${gap}`);
    if(n>=2)assert.ok(gap<=Math.max(n+balanceWindow(n),2)&&gap>=1);}
});
test('v11: una tarjeta acertada vuelve como mucho a los 16 días de estudio y nunca en domingo',()=>{
  let seed=3;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let trial=0;trial<40;trial++){let card={id:'p'+trial,phase:'new'},t=at(keyFromDayNumber(dayNumber('2027-01-04')+Math.floor(rnd()*6)),10);
    for(let i=0;i<40;i++){const load={};for(let d=0;d<30;d++)load[keyFromDayNumber(dayNumber(localDayKey(t,tz))+d)]=Math.floor(rnd()*300);
      const g=rnd()<.9?'good':rnd()<.5?'hard':'again';const r=answerCard(card,g,t,{week:sw,timezone:tz,dueLoad:x=>load[x]||0});card=r.card;
      if(card.dueKind==='calendar'){const gap=diasDeEstudio(localDayKey(t,tz),card.dueDay,sw);assert.equal(card.dueGap,gap);assert.ok(gap<=16,`gap ${gap}`);assert.notEqual(weekday(card.dueDay),0);
        t=instantForDayStart(card.dueDay,tz)+(9+Math.floor(rnd()*10))*3600e3;}
      else t=card.dueAt+60e3;}}
});
test('v11: los descansos no cuentan en ningún plazo, corto o largo, ni se toman por retraso',()=>{
  const cfg={week:{...sw,6:1},timezone:tz,maxInterval:16},r=(i,desde,x={})=>answerCard({id:'m',phase:'review',nominalInterval:i,...x},'good',at(desde),cfg).card;
  const g=r(16,'2027-01-08');assert.equal(g.nominalInterval,16);assert.equal(g.dueDay,'2027-01-27','viernes 8 + 16 días de estudio, con tres domingos');
  const c=r(1,'2027-01-09',{lastAnsweredAt:at('2027-01-08'),dueKind:'calendar',dueDay:'2027-01-09'});assert.equal(c.nominalInterval,2);assert.equal(c.dueDay,'2027-01-12','sábado + 2 → martes');
  const vac={...cfg,week:{...cfg.week,dates:Object.fromEntries([11,12,13,14,15,16].map(d=>['2027-01-'+d,0]))}};
  assert.equal(answerCard({id:'v',phase:'review',nominalInterval:3},'hard',at('2027-01-08'),vac).card.dueDay,'2027-01-18','una semana libre se salta entera');
  assert.equal(r(5,'2027-01-19',{lastAnsweredAt:at('2027-01-13'),dueKind:'calendar',dueDay:'2027-01-19',dueGap:6}).nominalInterval,6,'a tiempo: sin premio por el domingo');
  assert.equal(r(5,'2027-01-21',{lastAnsweredAt:at('2027-01-13'),dueKind:'calendar',dueDay:'2027-01-19',dueGap:6}).nominalInterval,8,'dos días tarde');
});
test('v11: recolocar fechas respeta el tope en días de estudio',()=>{
  const c={id:'a',phase:'review',nominalInterval:16,dueKind:'calendar',dueDay:'2027-01-27',lastAnsweredAt:at('2027-01-08')},w={...sw,6:1},o={strict:true,max:16,timezone:tz};
  assert.deepEqual(rebalanceSchedule([c],'2027-01-10',w,{...o,estudio:true}),[]);
});
test('estricto: el reparto de fechas ya programadas nunca pasa del tope ni cae en domingo',()=>{
  const cards=[];for(let i=0;i<300;i++){const last=dayNumber('2027-01-04')+(i%10),n=1+(i%16);const due=strictDay(keyFromDayNumber(last),n,sw,null,16);cards.push({id:'r'+i,phase:'review',nominalInterval:n,dueKind:'calendar',dueDay:due,lastAnsweredAt:instantForDayStart(keyFromDayNumber(last),tz)+10*3600e3});}
  const ch=rebalanceSchedule(cards,'2027-01-05',sw,{strict:true,max:16,timezone:tz}),m=new Map(ch.map(x=>[x.id,x.dueDay]));
  for(const c of cards){const d=m.get(c.id)||c.dueDay,gap=dayNumber(d)-dayNumber(localDayKey(c.lastAnsweredAt,tz));assert.ok(gap<=16,`${c.id} ${gap}`);assert.notEqual(weekday(d),0);}
});

// ===== Modo FSRS (3/12): pasos de Anki, tope elegido, nunca en descanso =====
test('FSRS: paso único de 10 min (aprender y reaprender) y pasos de Anki si se configuran', () => {
  const cfg={scheduler:'fsrs',fsrsMaxInterval:60,week,timezone:tz},t=Date.parse('2027-01-04T09:00:00+01:00');
  let r=answerCard({id:'a',phase:'new'},'again',t,cfg);assert.equal(r.intervalMs,600_000);assert.equal(r.card.phase,'learning');
  r=answerCard({id:'a',phase:'new'},'hard',t,cfg);assert.equal(r.intervalMs,900_000);
  r=answerCard({id:'a',phase:'new'},'good',t,cfg);assert.equal(r.card.phase,'review','con un solo paso, Bien la primera vez ya gradúa');assert.ok(r.card.nominalInterval>=1);
  const fail=answerCard({...r.card},'again',Date.parse(r.card.dueDay+'T10:00:00+01:00'),cfg);
  assert.equal(fail.card.phase,'relearning');assert.equal(fail.intervalMs,600_000);
  const back=answerCard(fail.card,'good',Date.parse(r.card.dueDay+'T10:10:00+01:00'),cfg);assert.equal(back.card.phase,'review');assert.ok(back.card.nominalInterval>=1);
  const anki={...cfg,fsrsLearningSteps:[1,10]};
  r=answerCard({id:'b',phase:'new'},'again',t,anki);assert.equal(r.intervalMs,60_000);
  r=answerCard({id:'b',phase:'new'},'hard',t,anki);assert.equal(r.intervalMs,330_000);
  r=answerCard({id:'b',phase:'new'},'good',t,anki);assert.equal(r.intervalMs,600_000);
  r=answerCard(r.card,'good',t+600_000,anki);assert.equal(r.card.phase,'review');
});
test('FSRS: tarjetas que vienen del método Monkey a mitad de sus pasos no se rompen', () => {
  const cfg={scheduler:'fsrs',fsrsMaxInterval:60,week,timezone:tz},t=Date.parse('2027-01-05T09:00:00+01:00');
  for(const phase of ['learning','relearning'])for(const si of [0,3,7,null]){
    const r=answerCard({id:'m',phase,stepIndex:si,nominalInterval:4,lastAnsweredAt:t-4*DAY_MS},'good',t,cfg);
    assert.ok(Number.isFinite(r.intervalMs)&&r.intervalMs>0,`${phase} ${si}`);assert.ok(r.card.fsrsS>0&&r.card.fsrsD>=1);}
});
test('FSRS: el mismo día cuenta poco (memoria a corto plazo) y con el método Monkey la memoria FSRS se descarta', () => {
  const cfg={scheduler:'fsrs',fsrsMaxInterval:60,week,timezone:tz},t=Date.parse('2027-01-04T09:00:00+01:00');
  const a=answerCard({id:'s',phase:'new'},'again',t,cfg).card,b=answerCard(a,'good',t+600_000,cfg).card;
  assert.ok(b.fsrsS>=a.fsrsS&&b.fsrsS<a.fsrsS*1.5,'un repaso el mismo día sube poco la estabilidad');
  const m=answerCard({...b,phase:'review',nominalInterval:2,lastAnsweredAt:t},'good',t+2*DAY_MS,{week,timezone:tz}).card;
  assert.equal(m.fsrsS,undefined);assert.equal(m.fsrsD,undefined);
});
test('FSRS: Difícil nunca da más que Bien y nada supera el tope ni cae en descanso', () => {
  for(const MAX of [20,45,90]){const cfg={scheduler:'fsrs',fsrsMaxInterval:MAX,week,timezone:tz};
    let card={id:'b',phase:'new'},t=Date.parse('2027-01-04T09:00:00+01:00');
    for(let i=0;i<40;i++){
      const g=i%7===5?'again':i%5===3?'hard':'good';
      if(card.phase==='review'){const h=answerCard(card,'hard',t,cfg).card.nominalInterval,gd=answerCard(card,'good',t,cfg).card.nominalInterval;assert.ok(h<=gd,`hard ${h} > good ${gd}`);}
      const r=answerCard(card,g,t,cfg);card=r.card;
      if(card.dueKind==='calendar'){const gap=dayNumber(card.dueDay)-dayNumber(localDayKey(t,tz));assert.ok(gap>=1&&gap<=MAX,`gap ${gap} > ${MAX}`);assert.notEqual(weekday(card.dueDay),0);t=Date.parse(card.dueDay+'T10:00:00+01:00');}
      else t=card.dueAt+1000;
    }}
});
test('FSRS: una tarjeta que viene del método Monkey conserva su memoria', () => {
  const cfg={scheduler:'fsrs',fsrsMaxInterval:120,week,timezone:tz},last=Date.parse('2027-01-04T09:00:00+01:00');
  const card={id:'c',phase:'review',nominalInterval:16,lastAnsweredAt:last},r=answerCard(card,'good',last+16*DAY_MS,cfg);
  assert.equal(r.card.phase,'review');assert.ok(r.card.nominalInterval>16,'debería alargar');assert.ok(r.card.fsrsS>16);
});

test('v7: al repartir, la media jornada pesa más que la mitad de un día entero',()=>{
  const week={1:1,2:1,3:1,4:1,5:1,6:.5,0:0};
  const carga={'2027-01-13':30,'2027-01-14':30,'2027-01-15':10,'2027-01-16':4};
  // 11 días desde el lunes 4/1 → viernes 15/1. Con la regla de v6, el sábado (4 tarjetas en media jornada) ganaba al viernes (10).
  assert.equal(strictDay('2027-01-04',11,week,k=>carga[k]||0,16),'2027-01-15');
  // Si el sábado está claramente más libre, sigue pudiendo elegirse.
  assert.equal(strictDay('2027-01-04',11,week,k=>({...carga,'2027-01-16':1})[k]||0,16),'2027-01-16');
});

test('v8: una tarjeta que va al tope puede adelantarse varios días para llenar un día flojo',()=>{
  const week={1:1,2:1,3:1,4:1,5:1,6:.5,0:0};
  // Respondida el miércoles 6/1 con 16 días → viernes 22/1. El lunes 18/1 está casi vacío.
  const carga={'2027-01-14':60,'2027-01-15':60,'2027-01-16':30,'2027-01-18':5,'2027-01-19':60,'2027-01-20':60,'2027-01-21':60,'2027-01-22':60,'2027-01-23':30};
  assert.equal(strictDay('2027-01-06',16,week,k=>carga[k]||0,16),'2027-01-18');
  // Una tarjeta que no va al tope no se adelanta tanto.
  assert.notEqual(strictDay('2027-01-06',10,week,k=>({...carga,'2027-01-12':5,'2027-01-14':60,'2027-01-15':60,'2027-01-16':30})[k]||0,16),'2027-01-12');
});
