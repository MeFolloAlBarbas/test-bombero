import test from 'node:test';import assert from 'node:assert/strict';
import {repartirTecho,allocateDay,countPending,updateAdaptiveCapacity,estimateObservedCosts} from '../monkey/planner.js';
import {keyFromDayNumber,dayNumber,effectiveFactor,answerCard} from '../monkey/core.js';
const today='2026-12-02';
test('asigna primero tarjetas vencidas y no excede capacidad',()=>{const cards=Array.from({length:10},(_,i)=>({id:`c${i}`,deckId:'d',phase:'review',dueDay:'2026-12-01',nominalInterval:4,dueKind:'calendar'}));const r=allocateDay({cards,day:today,capacityTarget:5,capacityAdaptive:5,observedCosts:{reviewPerCard:1}});assert.equal(r.tasks.length,5);assert.equal(r.deferred.length,5);});
test('excluye tarjetas suspendidas, huérfanas y conflictos',()=>{const cards=[{id:'a',phase:'review',dueDay:today},{id:'b',phase:'review',dueDay:today,suspended:true},{id:'c',phase:'review',dueDay:today,orphan:true},{id:'d',phase:'review',dueDay:today,conflict:true}];const r=allocateDay({cards,day:today,capacityTarget:10,capacityAdaptive:10});assert.deepEqual(r.tasks.map(x=>x.cardId),['a']);});
test('distribuye tarjetas nuevas por rotación de mazos',()=>{const cards=['a1','a2','b1','b2'].map(id=>({id,deckId:id[0],phase:'new'}));const r=allocateDay({cards,day:today,capacityTarget:100,capacityAdaptive:100,config:{globalNewLimit:4},deckPriority:['a','b'],observedCosts:{newPerNewCard:1}});assert.deepEqual(r.tasks.map(x=>x.cardId),['a1','b1','a2','b2']);});
test('contadores de sesión usan la categoría de origen',()=>{assert.deepEqual(countPending([{originCategory:'new'},{originCategory:'learning'},{originCategory:'review'}]),{new:1,learning:1,review:1});});
test('capacidad adaptativa conserva valor con menos de cinco jornadas válidas',()=>{assert.equal(updateAdaptiveCapacity({current:100,target:200,dailyRecords:[]}),100);});
test('reserva mínimo de nuevas antes de asignar revisiones vencidas',()=>{const cards=[...Array.from({length:5},(_,i)=>({id:`r${i}`,deckId:'r',phase:'review',dueDay:'2026-12-01',nominalInterval:7})),{id:'n1',deckId:'n',phase:'new'}];const r=allocateDay({cards,day:today,capacityTarget:5,capacityAdaptive:5,config:{globalNewLimit:10,minimumNewWithBacklog:1},observedCosts:{reviewPerCard:1.15,newPerNewCard:3}});assert.equal(r.newIntroduced,1);assert.equal(r.tasks.filter(t=>t.kind==='overdue').length,1);assert.equal(r.deferred.length,4);});
test('respeta el límite de nuevas de cada mazo',()=>{const cards=[{id:'a1',deckId:'a',phase:'new'},{id:'a2',deckId:'a',phase:'new'},{id:'b1',deckId:'b',phase:'new'},{id:'b2',deckId:'b',phase:'new'}];const r=allocateDay({cards,day:today,capacityTarget:100,capacityAdaptive:100,config:{globalNewLimit:4},deckLimits:{a:1,b:2},deckPriority:['a','b'],observedCosts:{newPerNewCard:1}});assert.deepEqual(r.tasks.map(t=>t.cardId),['a1','b1','b2']);});
test('solo adelanta cuando un día futuro está sobrecargado y no excede capacidad',()=>{const cards=[{id:'today',deckId:'d',phase:'review',dueDay:today,nominalInterval:7},{id:'f1',deckId:'d',phase:'review',dueDay:'2026-12-03',nominalInterval:10},{id:'f2',deckId:'d',phase:'review',dueDay:'2026-12-03',nominalInterval:10},{id:'f3',deckId:'d',phase:'review',dueDay:'2026-12-03',nominalInterval:10},{id:'f4',deckId:'d',phase:'review',dueDay:'2026-12-03',nominalInterval:10}];const r=allocateDay({cards,day:today,capacityTarget:3,capacityAdaptive:3,observedCosts:{reviewPerCard:1.15}});assert.equal(r.tasks.filter(t=>t.kind==='advanced').length,1);assert.ok(r.reserved<=3);});
test('los pasos cortos que vencen más tarde hoy reservan coste y quedan planificados',()=>{const now0=Date.parse('2026-12-02T10:00:00+01:00');const cards=[{id:'s',deckId:'d',phase:'learning',dueKind:'short',dueAt:now0+3600000,dueDay:today}];const r=allocateDay({cards,day:today,now:now0,capacityTarget:2,capacityAdaptive:2});assert.equal(r.tasks.length,1);assert.equal(r.tasks[0].kind,'short');});
test('asignación de vencidas usa fecha teórica y orden estable de ID',()=>{const cards=[{id:'b',phase:'review',dueDay:'2026-12-01'},{id:'a',phase:'review',dueDay:'2026-12-01'},{id:'old',phase:'review',dueDay:'2026-11-30'}];const r=allocateDay({cards,day:today,capacityTarget:3,capacityAdaptive:3,observedCosts:{reviewPerCard:1.15}});assert.deepEqual(new Set(r.tasks.map(t=>t.cardId)),new Set(['old','a']));});
test('estimación de coste móvil usa respuestas y tarjetas distintas',()=>{const costs=estimateObservedCosts([{day:'2026-12-01',longResponses:23,longDistinctCards:['a','b'],newResponses:6,newIntroduced:2}]);assert.equal(costs.reviewPerCard,11.5);assert.equal(costs.newPerNewCard,3);});

test('nuevas con reparto activo: cada mazo entra en proporción a las que le quedan',async()=>{
  const {allocateDay}=await import('../monkey/planner.js');
  const cards=[];for(let i=0;i<300;i++)cards.push({id:'i'+i,deckId:'infra',phase:'new',sourceOrder:i});for(let i=0;i<100;i++)cards.push({id:'a'+i,deckId:'acs',phase:'new',sourceOrder:i});
  const r=allocateDay({cards,day:'2026-12-03',config:{globalNewLimit:40},deckPriority:['acs','infra'],proportionalNew:true});
  const n=r.tasks.filter(t=>t.kind==='new'),acs=n.filter(t=>t.deckId==='acs').length;
  assert.equal(n.length,40);assert.ok(acs>=9&&acs<=11,`acs=${acs}`);
});

test('reparto «uno detrás de otro»: las nuevas salen del primer mazo hasta acabarlo',()=>{
  const cards=[...Array(6)].map((_,i)=>({id:'a'+i,deckId:'A',phase:'new',sourceOrder:i})).concat([...Array(6)].map((_,i)=>({id:'b'+i,deckId:'B',phase:'new',sourceOrder:i})));
  const r=allocateDay({cards,day:'2027-01-04',config:{globalNewLimit:8},deckPriority:['B','A'],proportionalNew:'seq'});
  const nuevas=r.tasks.filter(t=>t.kind==='new').map(t=>t.deckId).join('');
  assert.equal(nuevas,'BBBBBBAA');
});

test('hermanas: dos tarjetas de la misma nota no salen el mismo día',()=>{
  const day='2027-01-04',hoy9=Date.parse('2027-01-04T08:00:00Z');
  const cards=[
    {id:'a1',noteId:'n1',ordinal:0,deckId:'A',phase:'new',sourceOrder:0},{id:'a2',noteId:'n1',ordinal:1,deckId:'A',phase:'new',sourceOrder:1},
    {id:'b1',noteId:'n2',ordinal:0,deckId:'A',phase:'review',dueKind:'calendar',dueDay:'2027-01-02',nominalInterval:5},
    {id:'b2',noteId:'n2',ordinal:1,deckId:'A',phase:'review',dueKind:'calendar',dueDay:'2027-01-03',nominalInterval:5},
    {id:'c1',noteId:'n3',ordinal:0,deckId:'A',phase:'review',dueKind:'calendar',dueDay:'2027-01-04',nominalInterval:5,lastAnsweredAt:hoy9},
    {id:'c2',noteId:'n3',ordinal:1,deckId:'A',phase:'review',dueKind:'calendar',dueDay:'2027-01-04',nominalInterval:5},
    {id:'d1',deckId:'A',phase:'new',sourceOrder:2}];
  const r=allocateDay({cards,day,now:Date.parse('2027-01-04T10:00:00Z'),config:{timezone:'Europe/Madrid'}});
  const ids=r.tasks.map(t=>t.cardId||t.id).sort();
  assert.ok(ids.includes('a1')&&!ids.includes('a2'),'una nueva por nota');
  assert.ok(ids.includes('b1')&&!ids.includes('b2'),'se queda la más antigua');
  assert.ok(!ids.includes('c2'),'si ya respondiste una hoy, su hermana espera');
  assert.ok(ids.includes('d1'),'las tarjetas sin nota no cambian');
});

test('ponerse al día: las atrasadas salen por riesgo de olvido',()=>{
  const day='2027-01-20',d=k=>Date.parse(k+'T09:00:00Z');
  const cards=[
    {id:'larga',deckId:'A',phase:'review',dueKind:'calendar',dueDay:'2027-01-10',nominalInterval:16,lastAnsweredAt:d('2026-12-25')},  // 26/16 = 1,6
    {id:'corta',deckId:'A',phase:'review',dueKind:'calendar',dueDay:'2027-01-14',nominalInterval:2,lastAnsweredAt:d('2027-01-12')}];  // 8/2 = 4
  const r=allocateDay({cards,day,now:d(day),config:{timezone:'Europe/Madrid'}});
  assert.deepEqual(r.tasks.map(t=>t.cardId),['corta','larga']);
});

// Techo de tarjetas al día (Pedro, 16/12)
const semanaT={1:1,2:1,3:1,4:1,5:1,6:1,0:0},hoyT='2027-01-12',cfgT={week:semanaT,timezone:'Europe/Madrid',maxInterval:16,techoDia:100};
const repaso=(id,intervalo,van,x={})=>({id,deckId:'a',phase:'review',nominalInterval:intervalo,dueKind:'calendar',dueDay:keyFromDayNumber(dayNumber(hoyT)-van+intervalo),lastAnsweredAt:Date.parse(hoyT+'T09:00:00Z')-van*864e5,...x});
test('techo: salen las de más riesgo, esperan las que mejor se saben y nunca se pasa',()=>{
  const cards=[...Array.from({length:90},(_,i)=>repaso('largo'+i,16,16)),...Array.from({length:60},(_,i)=>repaso('corto'+i,2,3)),repaso('fallada',16,16,{lapses:3}),repaso('pasada',16,30)];
  const r=repartirTecho({cards,day:hoyT,config:cfgT,nuevas:20});
  assert.equal(cards.length-r.esperan.size,80,'80 repasos + 20 nuevas = 100');
  for(let i=0;i<60;i++)assert.ok(!r.esperan.has('corto'+i));assert.ok(!r.esperan.has('fallada'));assert.ok(!r.esperan.has('pasada'));
  assert.equal(repartirTecho({cards,day:hoyT,config:{...cfgT,techoDia:500},nuevas:20}).esperan.size,0,'si caben todas, no espera ninguna');
});
test('techo: lo respondido hoy ocupa su sitio y la lista no cambia mientras se estudia',()=>{
  const cards=Array.from({length:200},(_,i)=>repaso('c'+String(i).padStart(3,'0'),3+i%12,3+i%12+i%5)),a=repartirTecho({cards,day:hoyT,config:cfgT,nuevas:0}).esperan;
  const hechas=new Set(cards.filter(c=>!a.has(c.id)).slice(0,40).map(c=>c.id));
  const luego=cards.map(c=>hechas.has(c.id)?{...c,lastAnsweredAt:Date.parse(hoyT+'T10:00:00Z'),dueDay:'2027-01-20'}:c);
  assert.deepEqual([...repartirTecho({cards:luego,day:hoyT,config:cfgT,nuevas:0}).esperan].sort(),[...a].sort());
});
test('techo: un 0,5 guardado cuenta entero; y sin límite de nuevas entran las que quepan',()=>{
  const cards=Array.from({length:30},(_,i)=>repaso('c'+i,5,5)),cfg={...cfgT,week:{...semanaT,2:.5}};
  assert.equal(repartirTecho({cards,day:hoyT,config:cfg}).nuevas,70);assert.equal(repartirTecho({cards,day:hoyT,config:cfgT}).nuevas,70);
});
test('techo: en meses de estudio ningún día pasa del techo y casi ninguna tarjeta espera más de un mes',()=>{
  let s=5;const R=()=>(s=s*16807%2147483647)/2147483647,cfg={...cfgT,techoDia:120},N=1800;let cards=Array.from({length:N},(_,i)=>({id:'n'+i,deckId:'a',phase:'new'})),nx=0,peor=0,largas=0,vistas=0;
  for(let d=0;d<240;d++){const day=keyFromDayNumber(dayNumber(hoyT)+d);if(effectiveFactor(day,cfg.week)<=0)continue;const q=Math.min(11,N-nx),e=repartirTecho({cards,day,config:cfg,nuevas:q}).esperan,t=Date.parse(day+'T09:00:00Z');let hoy=0;
    cards=cards.map((c,i)=>{const nueva=c.phase==='new'&&i<nx+q;if(!nueva&&(c.phase==='new'||c.dueDay>day||e.has(c.id)))return c;hoy++;vistas++;if(c.lastAnsweredAt&&t-c.lastAnsweredAt>31.5*864e5)largas++;
      let x=answerCard(c,R()<(nueva?.3:.07)?'again':'good',t,cfg).card,k=0;while(x.dueKind==='short')x=answerCard(x,'good',t+(++k)*6e4,cfg).card;return nueva?{...x,introducedDay:day}:x;});
    nx+=q;peor=Math.max(peor,hoy);}
  assert.ok(peor<=120,`pico ${peor}`);assert.ok(largas/vistas<.01,`${largas} de ${vistas}`);
});

test('las que tocan hoy salen de la que peor te sabes a la que mejor (18/12)',()=>{
  const day='2026-12-18',hist=g=>Array.from({length:10},()=>({grade:g}));
  const card=(id,g)=>({id,deckId:'d',phase:'review',dueDay:day,nominalInterval:5,lastAnsweredAt:Date.parse('2026-12-13T10:00:00Z'),totalResponses:10,scoreSum:g==='good'?10:g==='hard'?5:0,recentHistory:hist(g)});
  const r=allocateDay({cards:[card('bien','good'),card('mal','again'),card('regular','hard')],day,config:{timezone:'Europe/Madrid'},now:Date.parse('2026-12-18T09:00:00Z')});
  assert.deepEqual(r.tasks.filter(t=>t.kind==='due').map(t=>t.cardId),['mal','regular','bien']);
});
