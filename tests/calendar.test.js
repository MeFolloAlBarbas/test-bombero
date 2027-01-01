import test from 'node:test';
import assert from 'node:assert/strict';
import {answerCard,balanceWindow,weekday,instantForDayStart,localDayKey,estudioDay,effectiveFactor,diasDeEstudio,dayNumber,keyFromDayNumber,DAY_MS} from '../monkey/core.js';
import {allocateDay,atrasada,correrDias,rebalanceSchedule,safeAdvanceCandidates} from '../monkey/planner.js';
const week={1:1,2:1,3:1,4:1,5:1,6:.5,0:0},tz='Europe/Madrid';
const at=(day,h=18)=>instantForDayStart(day,tz)+h*3600e3;

test('margen de reparto como el de Anki',()=>{assert.equal(balanceWindow(2),0);assert.equal(balanceWindow(3),1);assert.equal(balanceWindow(10),1);assert.equal(balanceWindow(11),2);assert.equal(balanceWindow(16),2);});
test('sin tope de repasos: un día normal planifica todo lo que vence; el domingo de descanso nada',()=>{
  const cards=Array.from({length:3000},(_,i)=>({id:'c'+i,deckId:'d',phase:'review',nominalInterval:5,dueDay:'2027-01-11',dueKind:'calendar',dueAt:instantForDayStart('2027-01-11',tz)}));
  const mon=allocateDay({cards,day:'2027-01-11',config:{week,timezone:tz},now:at('2027-01-11')});assert.equal(mon.tasks.length,3000);
  const sun=allocateDay({cards,day:'2027-01-17',config:{week,timezone:tz},now:at('2027-01-17')});assert.equal(sun.tasks.length,0);
});
test('reequilibrar saca las tarjetas del domingo y respeta el margen',()=>{
  const cards=Array.from({length:40},(_,i)=>({id:'s'+i,phase:'review',nominalInterval:8,dueKind:'calendar',dueDay:'2027-01-17'}));
  const ch=rebalanceSchedule(cards,'2027-01-10',week);assert.equal(ch.length,40);for(const x of ch){assert.notEqual(weekday(x.dueDay),0);assert.ok(['2027-01-15','2027-01-16','2027-01-18','2027-01-19'].includes(x.dueDay),x.dueDay);}
});
test('ampliar jornada solo adelanta tarjetas casi maduras',()=>{
  const cards=[{id:'a',phase:'review',nominalInterval:10,dueKind:'calendar',dueDay:'2027-01-18',lastAnsweredAt:at('2027-01-08')},{id:'b',phase:'review',nominalInterval:10,dueKind:'calendar',dueDay:'2027-01-25',lastAnsweredAt:at('2027-01-15')}];
  assert.deepEqual(safeAdvanceCandidates(cards,'2027-01-17',{timezone:tz}).map(c=>c.id),['a']);
});

// ===== Tope en días de estudio, nunca en descanso, nunca más tarde del tope =====
const sw={1:1,2:1,3:1,4:1,5:1,6:.5,0:0};
test('estricto: con cualquier carga, nunca descanso, nunca hoy y nunca más allá del tope',()=>{
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let s0=dayNumber('2027-01-04');s0<dayNumber('2027-03-01');s0++)for(let n=1;n<=16;n++)for(let rep=0;rep<3;rep++){
    const load={};for(let d=0;d<25;d++)load[keyFromDayNumber(s0+d)]=Math.floor(rnd()*500);
    const start=keyFromDayNumber(s0),k=estudioDay(start,n,sw,x=>load[x]||0,16),gap=diasDeEstudio(start,k,sw);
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
  assert.equal(answerCard({id:'v',phase:'review',nominalInterval:3},'hard',at('2027-01-08'),vac).card.dueDay,'2027-01-19','3 días de estudio: una semana libre se salta entera');
  assert.equal(r(5,'2027-01-19',{lastAnsweredAt:at('2027-01-13'),dueKind:'calendar',dueDay:'2027-01-19',dueGap:6}).nominalInterval,8,'a tiempo: un paso, sin premio por el domingo');
  assert.equal(r(5,'2027-01-21',{lastAnsweredAt:at('2027-01-13'),dueKind:'calendar',dueDay:'2027-01-19',dueGap:6}).nominalInterval,8,'dos días tarde: el mismo paso');
});
test('v11: recolocar fechas respeta el tope en días de estudio',()=>{
  const c={id:'a',phase:'review',nominalInterval:16,dueKind:'calendar',dueDay:'2027-01-27',lastAnsweredAt:at('2027-01-08')},w={...sw,6:1},o={strict:true,max:16,timezone:tz};
  assert.deepEqual(rebalanceSchedule([c],'2027-01-10',w,{...o,estudio:true}),[]);
});
test('estricto: el reparto de fechas ya programadas nunca pasa del tope ni cae en domingo',()=>{
  const cards=[];for(let i=0;i<300;i++){const last=dayNumber('2027-01-04')+(i%10),n=1+(i%16);const due=estudioDay(keyFromDayNumber(last),n,sw,null,16);cards.push({id:'r'+i,phase:'review',nominalInterval:n,dueKind:'calendar',dueDay:due,lastAnsweredAt:instantForDayStart(keyFromDayNumber(last),tz)+10*3600e3});}
  const ch=rebalanceSchedule(cards,'2027-01-05',sw,{strict:true,estudio:true,max:16,timezone:tz}),m=new Map(ch.map(x=>[x.id,x.dueDay]));
  for(const c of cards){const d=m.get(c.id)||c.dueDay,gap=diasDeEstudio(localDayKey(c.lastAnsweredAt,tz),d,sw);assert.ok(gap<=16,`${c.id} ${gap}`);assert.notEqual(weekday(d),0);}
});


test('al repartir, un sábado guardado a 0,5 pesa como un día entero',()=>{
  const week={1:1,2:1,3:1,4:1,5:1,6:.5,0:0};
  const carga={'2027-01-13':30,'2027-01-14':30,'2027-01-15':10,'2027-01-16':4};
  // 10 días de estudio desde el lunes 4/1 → viernes 15/1. El sábado (4 tarjetas) gana al viernes (10).
  assert.equal(estudioDay('2027-01-04',10,week,k=>carga[k]||0,16),'2027-01-16');
  // Si el sábado está claramente más libre, sigue pudiendo elegirse.
  assert.equal(estudioDay('2027-01-04',10,week,k=>({...carga,'2027-01-16':1})[k]||0,16),'2027-01-16');
});


test('«Hoy no estudio»: cada día toca lo que iba a tocar, los plazos no cambian y al quitarlo vuelve a como estaba',()=>{
  const hoy='2026-12-31',S={...week,6:1},P={...S,dates:{[hoy]:-1}},dias=['2026-12-30',hoy,'2027-01-01','2027-01-02','2027-01-04','2027-01-05'],o={today:hoy,timezone:tz};
  const cards=dias.flatMap((d,i)=>Array.from({length:i+2},(_,j)=>({id:d+j,phase:'review',nominalInterval:5,dueKind:'calendar',dueDay:d,lastAnsweredAt:at('2026-12-26')})));
  cards.push({id:'hecha',phase:'learning',nominalInterval:1,dueKind:'calendar',dueDay:'2027-01-01',lastAnsweredAt:at(hoy)},{id:'nueva',phase:'new'},{id:'corta',phase:'learning',dueKind:'short',dueDay:hoy});
  assert.equal(effectiveFactor(hoy,P),0);
  const aplica=(L,x)=>{const M=new Map(x.map(([c,y])=>[c.id,y]));return L.map(c=>({...c,...M.get(c.id)}));},va=correrDias(cards,hoy,P,1,o),tras=aplica(cards,va),dia=id=>tras.find(c=>c.id===id).dueDay;
  assert.deepEqual(['2027-01-010','2027-01-020','2027-01-040','2027-01-050','hecha',hoy+'0'].map(dia),['2027-01-02','2027-01-04','2027-01-05','2027-01-06','2027-01-01',hoy]);
  for(const [c,x] of va){assert.equal(diasDeEstudio('2026-12-26',x.dueDay,P),diasDeEstudio('2026-12-26',c.dueDay,S));assert.equal(x.dueAt,instantForDayStart(x.dueDay,tz));}
  assert.deepEqual(aplica(tras,correrDias(tras,hoy,S,-1,o)).map(c=>c.dueDay),cards.map(c=>c.dueDay));
  // Un día que aún no ha llegado: las de ese día también se corren, y las de antes no.
  const F='2027-01-02',Q={...S,dates:{[F]:-1}},fut=aplica(cards,correrDias(cards,F,Q,1,o));
  assert.deepEqual(['2027-01-010','2027-01-020','2027-01-040'].map(id=>fut.find(c=>c.id===id).dueDay),['2027-01-01','2027-01-04','2027-01-05']);
  assert.deepEqual(aplica(fut,correrDias(fut,F,S,-1,o)).map(c=>c.dueDay),cards.map(c=>c.dueDay));
});
test('lo que tocaba en un día en pausa es lo de hoy, no atrasado',()=>{
  const S={0:0,1:1,2:1,3:1,4:1,5:1,6:1},P={...S,dates:{'2026-12-31':-1}};
  assert.equal(atrasada('2026-12-31','2027-01-01',P),false);assert.equal(atrasada('2026-12-31','2027-01-01',S),true);
  assert.equal(atrasada('2026-12-30','2027-01-01',P),true);assert.equal(atrasada('2027-01-01','2027-01-01',P),false);assert.equal(atrasada('2027-01-03','2027-01-04',S),false,'domingo de descanso');});
