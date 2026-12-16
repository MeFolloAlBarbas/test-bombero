import test from 'node:test';
import assert from 'node:assert/strict';
import {planLoad,prepararReparto,diasQueCaben,semanaMasCargada,studySpan,mixByDeck,previsionCarga} from '../monkey/reparto.js';
import {keyFromDayNumber,dayNumber,effectiveFactor,answerCard,strictDay,diasDeEstudio} from '../monkey/core.js';

const week={1:1,2:1,3:1,4:1,5:1,6:.5,0:0},tz='Europe/Madrid',today='2026-12-07'; // lunes
function deck({rev=600,fresh=1000,late=0}={}){const t0=dayNumber(today),cards=[];
  for(let i=0;i<rev;i++){const I=[2,4,8,16][i%4];let off=1+(i*7)%I;while(effectiveFactor(keyFromDayNumber(t0+off),week)<=0)off--;if(off<1)off=1;
    cards.push({id:'r'+i,deckId:'a',phase:'review',nominalInterval:I,dueKind:'calendar',dueDay:keyFromDayNumber(t0+off),lastAnsweredAt:Date.parse(today+'T10:00:00Z')-(I-off)*864e5,reviewCount:4});}
  for(let i=0;i<late;i++)cards.push({id:'l'+i,deckId:'a',phase:'review',nominalInterval:8,dueKind:'calendar',dueDay:keyFromDayNumber(t0-1-(i%6)),lastAnsweredAt:Date.parse(today+'T10:00:00Z')-14*864e5,reviewCount:3});
  for(let i=0;i<fresh;i++)cards.push({id:'n'+i,deckId:'a',phase:'new'});
  return cards;}

for(const [fresh,days] of [[1000,10],[5000,20],[300,16],[40,3]]){
  test(`reparto: ${fresh} nuevas en ${days} días entran todas, nunca en descanso y dentro del plazo`,()=>{
    const r=planLoad({cards:deck({fresh}),today,days,config:{week,timezone:tz}});
    assert.ok(r.ok);const sum=Object.values(r.quota).reduce((a,b)=>a+b,0);assert.equal(sum,fresh);
    for(const [k,q] of Object.entries(r.quota)){assert.ok(k>=today&&k<=r.end);if(effectiveFactor(k,week)<=0)assert.equal(q,0);}
    assert.equal(r.end,keyFromDayNumber(dayNumber(today)+days-1));
  });
}
test('reparto: el primer día no se dispara; las nuevas van a un ritmo parecido y bajan según suben los repasos (Pedro, 16/12)',()=>{
  // Su caso: 13.332 nuevas y casi ningún repaso; antes salían 1.281 nuevas el primer día y un pico de 2.387.
  for(const costs of [{},{newPerNewCard:1.2,reviewPerCard:1.1}]){const r=planLoad({cards:deck({rev:22,fresh:13332}),today,days:105,config:{week,timezone:tz},costs});
    const full=r.series.slice(0,r.span).filter(x=>x.factor===1),media=13332/r.series.slice(0,r.span).reduce((a,x)=>a+x.factor,0);
    assert.equal(Object.values(r.quota).reduce((a,b)=>a+b,0),13332);
    assert.ok(Math.max(...full.map(x=>x.nuevas))<=media*1.25+1,'ningún día pasa del ritmo');
    assert.ok(full[0].nuevas>=full.at(-1).nuevas,'las nuevas no suben al final');
    assert.ok(r.peak<1900,`pico ${r.peak}`);}
});
test('reparto: las nuevas ya empezadas hoy cuentan en el ritmo y todas caben aunque quede un solo día',()=>{
  const o={cards:deck({fresh:300}),today,config:{week,timezone:tz}},q=i=>planLoad({...o,days:12,introducedToday:i}).quota[today];
  assert.ok(q(20)<q(0));const u=planLoad({...o,days:1,introducedToday:200});assert.equal(u.quota[today],300);
});
test('reparto: respeta los días sueltos de descanso y las atrasadas entran primero, las más urgentes antes',()=>{
  const cal={...week,dates:{'2026-12-09':0}};
  const r=planLoad({cards:deck({fresh:500,late:300}),today,days:8,config:{week:cal,timezone:tz}});
  assert.equal(r.quota['2026-12-09']??0,0);assert.equal(r.moves.length,300);
  for(const m of r.moves){assert.ok(m.day>=today&&m.day<=r.end);assert.notEqual(m.day,'2026-12-09');assert.ok(effectiveFactor(m.day,cal)>0);}
  const firstDay=r.moves[0].day;assert.equal(firstDay,today);
});
test('reparto: sin días de estudio en el plazo lo dice, y no rompe con un mazo vacío',()=>{
  const r=planLoad({cards:deck({fresh:10}),today:'2026-12-13',days:1,config:{week,timezone:tz}});assert.equal(r.ok,false);
  const e=planLoad({cards:[],today,days:10,config:{week,timezone:tz}});assert.ok(e.ok);assert.equal(Object.values(e.quota).reduce((a,b)=>a+b,0),0);
});
test('reparto: funciona igual en modo FSRS y es determinista',()=>{
  const cfg={week,timezone:tz,scheduler:'fsrs',fsrsMaxInterval:45};
  const a=planLoad({cards:deck({fresh:800}),today,days:10,config:cfg}),b=planLoad({cards:deck({fresh:800}),today,days:10,config:cfg});
  assert.deepEqual(a.quota,b.quota);assert.equal(Object.values(a.quota).reduce((x,y)=>x+y,0),800);
});
test('días sueltos: un descanso concreto manda sobre el día de la semana y ninguna tarjeta cae en él',()=>{
  const cal={...week,dates:{'2026-12-10':0,'2026-12-13':1}};
  assert.equal(effectiveFactor('2026-12-10',cal),0);assert.equal(effectiveFactor('2026-12-13',cal),1);assert.equal(effectiveFactor('2026-12-11',cal),1);
  for(let n=1;n<=16;n++)for(let s=0;s<7;s++){const start=`2026-12-0${1+s}`;const k=strictDay(start,n,cal,null,16);assert.ok(effectiveFactor(k,cal)>0,`${n} ${s} ${k}`);assert.ok(dayNumber(k)-dayNumber(start)<=16||effectiveFactor(keyFromDayNumber(dayNumber(start)+n),cal)<=0);}
  for(let s=0;s<7;s++){const start=`2026-12-0${1+s}`;const k=strictDay(start,9-s,cal,()=>0,16);if(start<'2026-12-10')assert.notEqual(k,'2026-12-10');}
});

test('reparto: con studyDays, «días» cuenta solo días de estudio (los domingos no cuentan)',()=>{
  // Desde el jueves 3/12 con domingo de descanso: 16 días de estudio llegan hasta el lunes 21/12 (19 de calendario).
  const r=planLoad({cards:deck({fresh:500,late:100}),today:'2026-12-03',days:16,config:{week,timezone:tz},studyDays:true});
  assert.ok(r.ok);assert.equal(r.days,16);assert.equal(r.studyDays,16);assert.equal(r.span,19);assert.equal(r.end,'2026-12-21');
  assert.equal(diasDeEstudio('2026-12-02',r.end,week),16);
  assert.equal(Object.values(r.quota).reduce((a,b)=>a+b,0),500);
  for(const k of Object.keys(r.quota))assert.ok(k<=r.end);
  // Sin la opción, sigue contando días de calendario.
  const c=planLoad({cards:deck({fresh:500}),today:'2026-12-03',days:16,config:{week,timezone:tz}});assert.equal(c.end,'2026-12-18');
  // Un día de descanso suelto alarga el plazo un día más.
  const d=planLoad({cards:deck({fresh:500}),today:'2026-12-03',days:16,config:{week:{...week,dates:{'2026-12-08':0}},timezone:tz},studyDays:true});assert.equal(d.end,'2026-12-22');
  assert.equal(studySpan('2026-12-06',1,week),2);// hoy domingo: el primer día de estudio es mañana
});

test('reparto: las atrasadas de varios mazos se reparten en proporción cada día, incluidas las de aprendizaje de Anki',()=>{
  const t0=dayNumber('2026-12-03'),cards=[];
  for(let i=0;i<300;i++)cards.push({id:'i'+i,deckId:'infra',phase:'learning',stepIndex:0,nominalInterval:0,dueKind:'short',dueAt:Date.parse('2026-12-02T18:00:00Z'),lastAnsweredAt:Date.parse('2026-12-02T17:50:00Z')});
  for(let i=0;i<100;i++)cards.push({id:'a'+i,deckId:'acs',phase:'review',nominalInterval:4,dueKind:'calendar',dueDay:keyFromDayNumber(t0-1-(i%3)),lastAnsweredAt:Date.parse('2026-11-25T10:00:00Z')});
  const r=planLoad({cards,today:'2026-12-03',days:8,config:{week,timezone:tz},studyDays:true});
  assert.ok(r.ok);assert.equal(r.late,400);assert.equal(r.moves.length,400);
  const byDay={};for(const m of r.moves){const d=byDay[m.day]||(byDay[m.day]={infra:0,acs:0});d[m.id[0]==='i'?'infra':'acs']++;}
  for(const [d,v] of Object.entries(byDay)){const tot=v.infra+v.acs;if(tot<8)continue;const share=v.acs/tot;assert.ok(share>0.15&&share<0.35,`${d}: ${JSON.stringify(v)}`);}
  const mix=mixByDeck([{deckId:'a',id:1},{deckId:'a',id:2},{deckId:'a',id:3},{deckId:'b',id:4}]);assert.deepEqual(mix.map(x=>x.id),[1,2,4,3]);
});

test('previsión (9/12): cuenta los repasos que generan las nuevas, no solo lo ya programado', async ()=>{
  const {previsionCarga}=await import('../monkey/reparto.js');
  const cards=Array.from({length:50},(_,i)=>({id:'n'+i,deckId:'d',phase:'new'}));
  const p=previsionCarga({cards,today:'2027-01-04',days:16,config:{},nuevasDia:()=>10});
  assert.equal(p.length,16);assert.ok(Math.abs(p[0].nuevas-10)<1e-9);
  const despues=p.slice(5).reduce((a,d)=>a+d.rojas+d.verdes,0);assert.ok(despues>20,'las nuevas de los primeros días vuelven como repasos');
  assert.ok(p.reduce((a,d)=>a+d.nuevas,0)<=50+1e-9,'nunca más nuevas de las que hay');
});

test('v8: la previsión no echa al sábado todo lo del domingo (media jornada, la mitad)',()=>{
  const week={1:1,2:1,3:1,4:1,5:1,6:.5,0:0},today='2027-01-04';
  const days=['2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08','2027-01-09'];
  const cards=[];let i=0;for(const d of days)for(let k=0;k<(d==='2027-01-09'?50:100);k++)cards.push({id:'r'+(i++),deckId:'d',phase:'review',nominalInterval:7,dueKind:'calendar',dueDay:d,dueGap:7,lastAnsweredAt:Date.parse(d+'T09:00:00Z')-7*864e5});
  const p=previsionCarga({cards,today,days:16,config:{week,timezone:'Europe/Madrid',maxInterval:16},fail:{new:0,learning:0,review:0}});
  const seg=p.slice(7,14),sab=seg.find(x=>new Date(x.day+'T12:00:00Z').getUTCDay()===6),lab=seg.filter(x=>x.factor===1);
  const media=lab.reduce((a,x)=>a+x.total,0)/lab.length;
  // v11: en días de estudio, la tanda de prueba se reparte también en la semana siguiente; en régimen, el sábado se queda en la mitad.
  assert.ok(sab.total<=media*.85,`sábado ${sab.total.toFixed(0)} frente a ${media.toFixed(0)} entre semana`);
});

test('reparto: mover la fecha con prepararReparto da lo mismo que calcular cada plazo desde cero, también con días sueltos',()=>{
  for(const dates of [null,{'2026-12-25':0,'2027-01-06':0}]){
    const o={cards:deck({fresh:900,late:120}),today,config:{week:{...week,...(dates?{dates}:{})},timezone:tz}},plan=prepararReparto(o);
    plan(120);// el plazo más largo primero, como la ventana
    for(const days of [1,5,16,45,100]){const a=plan(days),b=planLoad({...o,days});
      assert.deepEqual(a.quota,b.quota);assert.deepEqual(a.moves,b.moves);assert.deepEqual(a.series.slice(0,a.span),b.series.slice(0,b.span));assert.equal(a.peak,b.peak);}}
});

test('reparto: un plazo de más de un año en días de calendario llega hasta su fecha',()=>{
  const r=planLoad({cards:deck({fresh:800}),today,days:1095,config:{week,timezone:tz}});
  assert.equal(r.span,1095);assert.equal(Object.values(r.quota).reduce((a,b)=>a+b,0),800);
});

test('cargas al día: más tarjetas, antes se acaba; y lo que no cabe se dice (Pedro, 16/12)',()=>{
  const plan=prepararReparto({cards:deck({rev:0,fresh:6000}),today,config:{week,timezone:tz,maxInterval:30}}),m=new Map(diasQueCaben(plan,[100,500,800],600));
  assert.equal(m.get(100),null);assert.ok(m.get(800)<m.get(500));
  for(const n of [500,800])assert.ok(semanaMasCargada(plan(m.get(n)))<=n*1.03,`${n} al día no se pasa`);
});

test('techo en el reparto: ningún día lo pasa, entran todas las nuevas y, si no caben, lo dice',()=>{
  const plan=prepararReparto({cards:deck({rev:200,fresh:6000}),today,config:{week,timezone:tz,maxInterval:16}}),sin=plan(150),con=plan(150,false,500);
  assert.ok(sin.peak>500);assert.ok(con.peak<=500);assert.ok(con.exceso>1);
  for(const x of con.series)assert.ok(x.nuevas+x.repasos<=Math.max(1,500*x.factor)+.5,x.day);
  assert.equal(Object.values(con.quota).reduce((a,b)=>a+b,0),6000);
  assert.equal(plan(20,false,200).reason,'techo');
  const p=previsionCarga({cards:deck({rev:3000,fresh:0}),today,days:16,config:{week,timezone:tz,techoDia:120}});for(const x of p)assert.ok(x.total<=120*x.factor+.01);
});
