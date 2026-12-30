import test from 'node:test';
import assert from 'node:assert/strict';
import {prepararReparto,metaJulio,previsionCarga,fallosReales} from '../monkey/reparto.js';
import {keyFromDayNumber,dayNumber,effectiveFactor,estudioDay,diasDeEstudio} from '../monkey/core.js';

const week={1:1,2:1,3:1,4:1,5:1,6:.5,0:0},tz='Europe/Madrid',today='2026-12-07'; // lunes
function deck({rev=600,fresh=1000,late=0}={}){const t0=dayNumber(today),cards=[];
  for(let i=0;i<rev;i++){const I=[2,4,8,16][i%4];let off=1+(i*7)%I;while(effectiveFactor(keyFromDayNumber(t0+off),week)<=0)off--;if(off<1)off=1;
    cards.push({id:'r'+i,deckId:'a',phase:'review',nominalInterval:I,dueKind:'calendar',dueDay:keyFromDayNumber(t0+off),lastAnsweredAt:Date.parse(today+'T10:00:00Z')-(I-off)*864e5,reviewCount:4});}
  for(let i=0;i<late;i++)cards.push({id:'l'+i,deckId:'a',phase:'review',nominalInterval:8,dueKind:'calendar',dueDay:keyFromDayNumber(t0-1-(i%6)),lastAnsweredAt:Date.parse(today+'T10:00:00Z')-14*864e5,reviewCount:3});
  for(let i=0;i<fresh;i++)cards.push({id:'n'+i,deckId:'a',phase:'new'});
  return cards;}

const plan=(o={},extra={})=>prepararReparto({cards:deck(o),today,config:{week,timezone:tz},...extra});
test('plan: entran las mismas nuevas cada día de estudio, ninguna en descanso, y la fecha es la de la última',()=>{
  const r=plan({rev:22,fresh:12000})(100),con=r.series.filter(x=>x.nuevas>0);
  assert.equal(con.length,120);assert.ok(con.every(x=>x.nuevas===100&&x.factor===1));assert.equal(con.at(-1).day,r.fin);
  assert.equal(r.fin,'2027-04-24','120 días de estudio librando los domingos');
});
test('plan: al acabar las nuevas la carga baja y se estabiliza en tarjetas / 16, más lo que vuelven las falladas',()=>{
  const r=plan({rev:0,fresh:12000})(100);
  assert.ok(r.semana>1150&&r.semana<1450,`pico ${r.semana}`);assert.ok(r.estable>800&&r.estable<980,`estable ${r.estable}`);
});
test('plan: coincide con la previsión de las estadísticas',()=>{
  const cards=deck({fresh:900}),r=prepararReparto({cards,today,config:{week,timezone:tz}})(30),p=previsionCarga({cards,today,days:40,config:{week,timezone:tz},nuevasDia:()=>30});
  for(let i=0;i<40;i++)assert.ok(Math.abs(p[i].total-r.series[i].nuevas-r.series[i].repasos)<=1.5,`${p[i].day}: ${p[i].total.toFixed(1)} y ${r.series[i].nuevas+r.series[i].repasos}`);
});
test('plan: las ya empezadas hoy ocupan su sitio; los días sueltos de descanso retrasan la fecha',()=>{
  const r=plan({fresh:100},{introducedToday:15})(20);assert.equal(r.series[0].nuevas,20);assert.equal(r.series[1].nuevas,20);
  const a=plan({fresh:200})(20).fin,b=plan({fresh:200},{config:{week:{...week,dates:{'2026-12-09':0}},timezone:tz}})(20).fin;assert.ok(b>a);
});
test('plan: solo entran nuevas de sus mazos, pero los repasos cuentan todos; sin nuevas o sin tiempo no se rompe',()=>{
  const cards=[...deck({fresh:50}),...deck({rev:0,fresh:70}).map(c=>({...c,id:'b'+c.id,deckId:'b'}))],r=prepararReparto({cards,today,config:{week,timezone:tz},deckIds:new Set(['b'])})(10);
  assert.equal(r.fresh,70);assert.ok(r.series[1].repasos>0);
  const v=prepararReparto({cards:[],today,config:{week,timezone:tz}})(10);assert.equal(v.fresh,0);assert.equal(v.estable,0);assert.equal(v.fin,today);
  assert.equal(plan({fresh:5000})(1).fin,null);
});
test('plan: también con el máximo de quien usaba FSRS, y probar otro número no cambia el resultado de uno ya probado',()=>{
  const f=plan({fresh:800},{config:{week,timezone:tz,scheduler:'fsrs',fsrsMaxInterval:45}}),a=f(40);f(2);assert.deepEqual(f(40),a);
});
test('días sueltos: un descanso concreto manda sobre el día de la semana y ninguna tarjeta cae en él',()=>{
  const cal={...week,dates:{'2026-12-10':0,'2026-12-13':1}};
  assert.equal(effectiveFactor('2026-12-10',cal),0);assert.equal(effectiveFactor('2026-12-13',cal),1);assert.equal(effectiveFactor('2026-12-11',cal),1);
  for(let n=1;n<=16;n++)for(let s=0;s<7;s++){const start=`2026-12-0${1+s}`;const k=estudioDay(start,n,cal,null,16);assert.ok(effectiveFactor(k,cal)>0,`${n} ${s} ${k}`);assert.equal(diasDeEstudio(start,k,cal),n);}
  for(let s=0;s<7;s++){const start=`2026-12-0${1+s}`;const k=estudioDay(start,9-s,cal,()=>0,16);if(start<'2026-12-10')assert.notEqual(k,'2026-12-10');}
});



test('previsión (9/12): cuenta los repasos que generan las nuevas, no solo lo ya programado', async ()=>{
  const {previsionCarga}=await import('../monkey/reparto.js');
  const cards=Array.from({length:50},(_,i)=>({id:'n'+i,deckId:'d',phase:'new'}));
  const p=previsionCarga({cards,today:'2027-01-04',days:16,config:{},nuevasDia:()=>10});
  assert.equal(p.length,16);assert.ok(Math.abs(p[0].nuevas-10)<1e-9);
  const despues=p.slice(5).reduce((a,d)=>a+d.rojas+d.verdes,0);assert.ok(despues>20,'las nuevas de los primeros días vuelven como repasos');
  assert.ok(p.reduce((a,d)=>a+d.nuevas,0)<=50+1e-9,'nunca más nuevas de las que hay');
});

test('v8: la previsión no echa al sábado todo lo del domingo (un sábado a 0,5 cuenta entero)',()=>{
  const week={1:1,2:1,3:1,4:1,5:1,6:.5,0:0},today='2027-01-04';
  const days=['2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08','2027-01-09'];
  const cards=[];let i=0;for(const d of days)for(let k=0;k<(d==='2027-01-09'?50:100);k++)cards.push({id:'r'+(i++),deckId:'d',phase:'review',nominalInterval:7,dueKind:'calendar',dueDay:d,dueGap:7,lastAnsweredAt:Date.parse(d+'T09:00:00Z')-7*864e5});
  const p=previsionCarga({cards,today,days:16,config:{week,timezone:'Europe/Madrid',maxInterval:16},fail:{new:0,learning:0,review:0}});
  const seg=p.slice(7,14),sab=seg.find(x=>new Date(x.day+'T12:00:00Z').getUTCDay()===6),vie=seg.find(x=>new Date(x.day+'T12:00:00Z').getUTCDay()===5);
  // v11: en días de estudio, la tanda de prueba se reparte también en la semana siguiente.
  assert.ok(sab.total>vie.total*.7&&sab.total<vie.total*1.3,`sábado ${sab.total.toFixed(0)} frente a ${vie.total.toFixed(0)} el viernes`);
});

test('la meta es el 1 de julio siguiente',()=>{
  assert.equal(metaJulio(new Date(2026,11,17)),'2027-07-01');assert.equal(metaJulio(new Date(2027,5,30)),'2027-07-01');assert.equal(metaJulio(new Date(2027,6,1)),'2028-07-01');
});
test('el índice de mazos lista los temas principales con sus tarjetas',async()=>{
  const fs=await import('node:fs');const idx=JSON.parse(fs.readFileSync(new URL('../temario/mazos/indice.json',import.meta.url)));
  const p=idx.filter(m=>m.tipo==='principal');assert.ok(p.length>5);assert.ok(p.every(m=>m.mazo&&Number(m.tarjetas)>0));
});
test('techo en el plan: ningún día lo pasa y las nuevas ocupan como mucho la mitad',()=>{
  const p=plan({rev:200,fresh:6000}),sin=p(100),con=p(100,500);assert.ok(sin.semana>500);assert.ok(con.demora.pico>1);
  for(const x of con.series)assert.ok(x.nuevas+x.repasos<=500*x.factor+.5,x.day);assert.ok(p(100,120).series.every(x=>x.nuevas<=60));
  const q=previsionCarga({cards:deck({rev:3000,fresh:0}),today,days:16,config:{week,timezone:tz,techoDia:120}});for(const x of q)assert.ok(x.total<=120*x.factor+.01);
});
test('fallos reales: repetir una tarjeta con «Otra vez» hasta sabérsela es un solo fallo',()=>{
  const t0=Date.parse('2026-12-20T09:00:00Z'),R=[],r=(cardId,grade,min,fromPhase,dias=0)=>R.push({cardId,grade,fromPhase,answeredAt:t0+dias*864e5+min*60e3});
  for(let i=0;i<200;i++){const c='c'+i;if(i%10)r(c,'good',i,'review');else{r(c,'again',i,'review');for(let k=1;k<=5;k++)r(c,'again',i+k*16,'relearning');r(c,'good',i+100,'relearning');}}
  assert.equal(fallosReales(R).review,.1);
  for(let i=0;i<200;i++)r('c'+i,'good',i,'review',3);assert.equal(fallosReales(R).review,20/400,'otro día es otra visita');
  assert.deepEqual(fallosReales([]),{new:.3,learning:.1,review:.06});
});
test('techo: lo que espera no se cuenta dos veces; nunca pasa del techo ni sale después más alto que sin él',()=>{
  const p=prepararReparto({cards:deck({rev:1500,fresh:11400}),today,config:{week,timezone:tz},fail:{review:.1}}),libre=p(79,0),con=p(79,1300);
  assert.ok(libre.semana>1300);assert.ok(con.series.every(x=>x.nuevas+x.repasos<=1301));assert.ok(con.demora.pico<10&&con.demora.fin<1,'al acabar las nuevas se recupera');assert.ok(p(79,400).demora.fin>10);
  assert.ok(con.estable<=libre.estable*1.03,`${con.estable} con techo y ${libre.estable} sin él`);
  assert.deepEqual(p(79,5000).series,libre.series,'un techo que no se alcanza no cambia nada');
});
