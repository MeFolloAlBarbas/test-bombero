// Lo que toca hoy en Monkey (monkey/hoy.js): los límites del día y los números azul, rojo y verde, que son los mismos con los que se hace la lista.
import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyCard,answerCard} from '../monkey/core.js';
import {allocateDay} from '../monkey/planner.js';
import {crearHoy} from '../monkey/hoy.js';
const HOY='2026-12-16',MANANA='2026-12-17';
const cargar=(cache,otro={})=>{cache.observedCosts={};const h=crearHoy({cache,arbol:{enOrden:()=>cache.decks.map(d=>d.id),sinEnchufar:()=>new Set(),extDe:()=>null,esDemo:()=>false,enPuerta:()=>false,bloqueDe:()=>0},hoy:()=>HOY,...otro});return {...h,contar:(ids=['d'])=>h.cuentas(new Set(ids))};};
const ajustes={timezone:'Europe/Madrid',week:{0:1,1:1,2:1,3:1,4:1,5:1,6:1}},plan={v:3,modo:'vez',orden:[],fuera:[]};
const nuevas=(...mazos)=>mazos.flatMap(([d,n])=>Array.from({length:n},(_,i)=>({id:d+i,deckId:d,phase:'new',sourceOrder:i})));
const repasos=n=>Array.from({length:n},(_,i)=>({id:'r'+i,deckId:'d',phase:'review',dueDay:HOY,nominalInterval:16}));

for(const [nombre,extra] of [['límite fijo',{globalNewLimit:10}],['plan',{globalNewLimit:10,loadPlan:{v:3,modo:'vez',orden:[],fuera:[]}}]])
  test(`deshacer la primera respuesta devuelve el contador azul (${nombre})`,()=>{
    const cards=Array.from({length:40},(_,i)=>({id:'k'+i,deckId:'d',phase:'new'})),{contar}=cargar({cards,decks:[{id:'d'}],settings:{...ajustes,...extra}}),vista={...cards[0],introducedDay:HOY};
    assert.equal(contar().new,10);cards[0]={...answerCard(vista,'again').card,dueDay:HOY,dueAt:Date.parse(HOY+'T12:00:00Z')};assert.deepEqual(contar(),{new:9,learning:1,review:0});
    cards[0]=vista;assert.deepEqual(contar(),{new:10,learning:0,review:0});});
test('con límite fijo, el total se reparte entre los mazos igual que al estudiar',()=>{
  const decks=[{id:'a'},{id:'b',newLimitUser:true,newLimit:10},{id:'c'},{id:'e'}],cards=[['a',300],['b',300],['c',300],['e',5]].flatMap(([d,n])=>Array.from({length:n},(_,i)=>({id:d+i,deckId:d,phase:'new'})));
  const settings={...ajustes,globalNewLimit:100},{contar}=cargar({cards,decks,settings}),ids=decks.map(d=>d.id);
  const lista=allocateDay({cards,day:HOY,config:settings,deckPriority:ids,deckLimits:{b:10}}).tasks;
  for(const d of ids)assert.equal(contar([d]).new,lista.filter(t=>t.deckId===d).length,d);
  assert.equal(contar(ids).new,100);
  cards[0]={...cards[0],phase:'review',dueDay:'2027-01-01',introducedDay:HOY};
  assert.equal(contar(['a']).new,lista.filter(t=>t.deckId==='a').length-1);assert.equal(contar(ids).new,99);});
test('con un plan, las nuevas salen solo de sus mazos, en proporción, y suman el número elegido',()=>{
  const decks=[{id:'a'},{id:'b'},{id:'x'}],cards=[['a',300],['b',100],['x',300]].flatMap(([d,n])=>Array.from({length:n},(_,i)=>({id:d+i,deckId:d,phase:'new'})));
  const {contar}=cargar({cards,decks,settings:{...ajustes,globalNewLimit:100,loadPlan:{v:3,modo:'vez',orden:[],fuera:['x']}}});
  assert.deepEqual([['a'],['b'],['x'],['a','b','x']].map(x=>contar(x).new),[75,25,0,100]);});
test('con los temas en orden y sin temas de 2026: dos de Bomberil y uno de cada otra puerta, y el siguiente al quedar pocas',()=>{
  const P={a:1002,ax:1003,b:1004,c:1006,cx:1007,l:2002,m:2004},decks=[...Object.keys(P),'mio'].map(id=>({id,name:id,...(id.endsWith('x')&&{extOf:id[0]})})),arbol={enOrden:()=>decks.map(d=>d.id),sinEnchufar:()=>new Set(),extDe:()=>null,esDemo:()=>false,enPuerta:d=>d.id in P,posTema:d=>P[d.id],bloqueDe:d=>Math.floor(P[d.id]/1000)};
  const con=(n,extra={},plan_={...plan,fuera:['a']})=>{const cache={enOrden:true,decks,cards:[...nuevas(['a',n],['ax',9],['b',200],['c',200],['cx',9],['l',200],['m',200],['mio',30]),{id:'rep',deckId:'c',phase:'review',dueDay:HOY,nominalInterval:9}],settings:{...ajustes,globalNewLimit:300,loadPlan:plan_},...extra};return {h:cargar(cache,{arbol}),cache};};
  const salen=h=>[...new Set(h.planDeHoy(HOY).tasks.filter(t=>t.kind==='new').map(t=>t.deckId))].sort().join();
  assert.equal(salen(con(200).h),'a,ax,b,l,mio','quitar «a» del plan no abre «c»');assert.equal(salen(con(61).h),'a,ax,b,l,mio');assert.equal(salen(con(60).h),'a,ax,b,c,l,mio');
  assert.equal(salen(con(200,{},{...plan,modo:'seguido',orden:['c','m']}).h),'a,ax,b,l,mio','ni ponerlo delante');
  const {h,cache}=con(200);assert.deepEqual(h.contar(['c']),{new:0,learning:1,review:0},'sus repasos, siempre');assert.equal(h.azules(new Set(['m'])),0);
  for(const c of cache.cards)if(c.deckId==='a')c.suspended=c.sinTexto=true;assert.equal(h.temasAbiertos().ok.get('c'),false,'suspenderlas sin haberlas recibido no lo salta');
  cache.enOrden=false;assert.equal(h.temasAbiertos(),null);assert.ok(h.azules(new Set(['m']))>0,'sin orden, como siempre');});
test('los temas se abren mezclados: uno de los de siempre, uno de los de 2026, uno de Legislación y uno de Edificaciones, y cada día salen de los cuatro',()=>{
  const B=n=>'anki-deck:x:17960641000'+n,P={'anki-deck:x:1':1002,'anki-deck:x:2':1004,[B('01')]:1008,[B('11')]:1009,[B('21')]:1020,'anki-deck:x:3':2002,'anki-deck:x:4':3026,[B('61')]:3030},ids=Object.keys(P),decks=ids.map(id=>({id,name:id}));
  const arbol={enOrden:()=>ids,sinEnchufar:()=>new Set(),extDe:()=>null,esDemo:()=>false,enPuerta:()=>true,posTema:d=>P[d.id],bloqueDe:d=>Math.floor(P[d.id]/1000)};
  const con=n=>{const h=cargar({enOrden:true,decks,cards:nuevas(...ids.map(id=>[id,n[id]??200])),settings:{...ajustes,globalNewLimit:20,loadPlan:plan}},{arbol});return {abre:[...h.temasAbiertos().ok].filter(x=>x[1]).map(x=>x[0].split(':').pop().slice(-2)).join(),salen:new Set(h.planDeHoy(HOY).tasks.map(t=>P[t.deckId])).size};};
  assert.equal(con({[B('11')]:0}).abre,'1,01,11,3,4');assert.equal(con({[B('11')]:0}).salen,4);
  assert.equal(con({[B('01')]:40}).abre,'1,01,11,21,3,4','al quedar pocas del de 2026, el siguiente de 2026');
  assert.equal(con({[B('01')]:0,[B('21')]:0}).abre,'1,2,01,11,21,3,4','acabados los de 2026, dos de los de siempre');});
test('el dueño: las nuevas, en el orden en que les salen a quienes compran, sin las que ya ha visto y sin cerrarle temas',()=>{
  const B='anki-deck:x:1796064100001',P={a:1002,ax:1003,b:1004,[B]:1008,l:2002,m:2004,e:3026},ids=Object.keys(P),N={a:120,ax:9,b:150,[B]:150,l:90,m:80,e:100},decks=[...ids,'mio'].map(id=>({id,name:id,...(id==='ax'&&{extOf:'a'})}));
  const arbol={enOrden:()=>decks.map(d=>d.id),sinEnchufar:()=>new Set(['ax']),extDe:()=>null,esDemo:()=>false,enPuerta:d=>d.id in P,posTema:d=>P[d.id],bloqueDe:d=>Math.floor(P[d.id]/1000)};
  const con=(extra,otro,mio=0)=>{const cache={decks,cards:nuevas(...ids.map(id=>[id,N[id]]),['mio',mio]),settings:{...ajustes,globalNewLimit:100,loadPlan:plan},...extra};return {cache,h:cargar(cache,{arbol,...otro})};},salen=h=>h.planDeHoy(HOY).tasks.filter(t=>t.kind==='new').map(t=>t.cardId);
  // Quien compra, tres días seguidos.
  const c=con({enOrden:true}),orden=[];for(let i=0;i<3;i++){const L=salen(c.h);assert.equal(L.length,100);orden.push(...L);for(const x of c.cache.cards)if(L.includes(x.id)){x.phase='review';x.dueDay='2027-01-01';x.introducedDay='2026-12-1'+i;}}
  // Pedro ha estudiado ya mucho de «b» y las 20 primeras de los demás; su plan dejaba fuera «a» y ponía otro orden.
  const p=con({settings:{...ajustes,globalNewLimit:100,loadPlan:{...plan,modo:'seguido',orden:['m'],fuera:['a']}}},{primero:()=>true});for(const x of p.cache.cards)if(x.deckId==='b'&&x.sourceOrder<140||orden.slice(0,20).includes(x.id)){x.phase='review';x.dueDay='2027-01-01';x.introducedDay='2026-12-01';}
  const suyas=salen(p.h),faltan=orden.filter(id=>p.cache.cards.find(x=>x.id===id).phase==='new');assert.deepEqual([...suyas].sort(),faltan.slice(0,100).sort());assert.equal(suyas.length,100);
  for(const d of ids)assert.equal(p.h.contar([d]).new,suyas.filter(id=>p.cache.cards.find(x=>x.id===id).deckId===d).length,'el azul de '+d);
  assert.ok(p.h.azules(new Set(['m']))>0,'puede abrir cualquier tema');
  const q=con({},{primero:()=>true},200);assert.ok(salen(q.h).some(id=>id.startsWith('mio')),'sus mazos propios siguen saliendo');});
test('con el cupo del plan gastado en otros mazos, no se anuncia una azul que hoy ya no sale',()=>{
  const decks=[{id:'a'},{id:'b'}],cards=[['a',300],['b',100]].flatMap(([d,n])=>Array.from({length:n},(_,i)=>({id:d+i,deckId:d,phase:'new'})));
  const {contar}=cargar({cards,decks,settings:{...ajustes,globalNewLimit:100,loadPlan:{v:3,modo:'vez',orden:[],fuera:[]}}});
  const empieza=n=>{for(let i=0;i<n;i++)cards[i]={...cards[i],phase:'review',dueDay:'2027-01-01',introducedDay:HOY};};
  empieza(99);assert.equal(contar(['b']).new,1);empieza(100);assert.equal(contar(['b']).new,0);});
test('el color que se señala al estudiar es el mismo con el que se cuenta',()=>{
  const c={id:'k',deckId:'d',phase:'learning',nominalInterval:12,dueKind:'calendar',dueDay:HOY},{contar}=cargar({cards:[c],decks:[{id:'d'}],settings:{...ajustes,globalNewLimit:null}}),grupo=()=>classifyCard(c,HOY);
  assert.equal(grupo(),'review');assert.equal(contar()[grupo()],1);});
test('lo que anuncia el azul es lo que sale: sin límite, con límite fijo, con plan y con techo',()=>{
  const decks=[{id:'a'},{id:'b'},{id:'d'}],casos={'sin límite':{globalNewLimit:null},fijo:{globalNewLimit:30},plan:{globalNewLimit:30,loadPlan:plan},'uno detrás de otro':{globalNewLimit:30,loadPlan:{...plan,modo:'seguido',orden:['b']}},'sin un mazo':{globalNewLimit:30,loadPlan:{...plan,fuera:['a']}},techo:{globalNewLimit:null,techoDia:60},'techo y plan':{globalNewLimit:30,techoDia:40,loadPlan:plan}};
  for(const [caso,s] of Object.entries(casos)){const h=cargar({decks,cards:[...nuevas(['a',50],['b',50]),...repasos(25)],settings:{...ajustes,...s}}),c=h.contar(['a','b','d']),lista=h.planDeHoy(HOY).pending;
    assert.deepEqual([c.new,c.review],[lista.new,lista.review],caso);}});
test('con techo, las que esperan no se cuentan ni salen; «Estudiar más» recupera una',()=>{
  const cards=repasos(25),h=cargar({decks:[{id:'d'}],cards,settings:{...ajustes,globalNewLimit:null,techoDia:10}});
  assert.equal(h.esperan().size,15);assert.equal(h.contar().review,10);assert.equal(h.planDeHoy(HOY).tasks.length,10);
  h.noEsperar(cards.find(h.espera));assert.equal(h.contar().review,11);assert.equal(h.planDeHoy(HOY).tasks.length,11);});
test('con techo y plan, al acabarse las nuevas su sitio es para los repasos',()=>{
  const con=n=>cargar({decks:[{id:'d'},{id:'x'}],cards:[...repasos(50),...nuevas(['d',n],['x',30])],settings:{...ajustes,globalNewLimit:8,techoDia:20,loadPlan:{...plan,fuera:['x']}}}).contar();
  assert.deepEqual([con(30),con(3),con(0)].map(c=>[c.new,c.review]),[[8,12],[3,17],[0,20]]);});
test('en día de descanso no hay nuevas ni cupo, salvo que se amplíe',()=>{
  const cache={decks:[{id:'d'}],cards:nuevas(['d',20]),settings:{...ajustes,week:{...ajustes.week,3:0},globalNewLimit:null,loadPlan:undefined}};
  assert.deepEqual([cargar(cache).descanso(),cargar(cache).contar().new,cargar(cache).planDeHoy(HOY).tasks.length],[true,0,0]);
  assert.equal(cargar(cache,{ampliada:()=>true}).contar().new,20);
  cache.settings.globalNewLimit=5;cache.settings.loadPlan=plan;const h=cargar(cache);assert.equal(h.cupo(),null);assert.equal(h.cupo(MANANA),5);assert.equal(h.mazos(),null);});
test('de dos repasos de la misma nota se cuenta uno, el que sale; el otro espera a mañana salvo que se pida',()=>{
  const cards=Array.from({length:24},(_,i)=>({id:'r'+String(i).padStart(2,'0'),noteId:'n'+(i>>1),deckId:'d',phase:'review',dueDay:HOY,nominalInterval:16})),h=cargar({decks:[{id:'d'}],cards,settings:{...ajustes,globalNewLimit:null}});
  assert.equal(h.contar().review,12);assert.equal(h.planDeHoy(HOY).tasks.length,12);
  cards[0]={...cards[0],dueDay:'2027-01-05',lastAnsweredAt:Date.parse(HOY+'T12:00:00Z')};assert.equal(h.contar().review,11,'respondida una, su hermana sigue esperando');
  h.noEsperar(cards[1]);assert.equal(h.contar().review,12,'pedida como extra, se cuenta');
  cards[2]={...cards[2],phase:'relearning',dueKind:'short',dueAt:Date.parse(HOY+'T13:00:00Z')};assert.deepEqual(h.contar(),{new:0,learning:1,review:11},'en pasos cortos, sale ella y no su hermana');});
test('las nuevas de la misma nota sí se cuentan todas, y empezar una no esconde el repaso de su hermana',()=>{
  const cards=[{id:'a',noteId:'n',deckId:'d',phase:'new'},{id:'b',noteId:'n',deckId:'d',phase:'new'},{id:'c',noteId:'m',deckId:'d',phase:'review',dueDay:HOY,nominalInterval:16},{id:'e',noteId:'m',deckId:'d',phase:'review',dueDay:'2027-01-01',introducedDay:HOY,lastAnsweredAt:Date.parse(HOY+'T12:00:00Z'),nominalInterval:1}];
  assert.deepEqual(cargar({decks:[{id:'d'}],cards,settings:{...ajustes,globalNewLimit:null}}).contar(),{new:2,learning:0,review:1});});
for(const [nombre,extra] of [['límite fijo',{}],['plan',{loadPlan:{v:3,modo:'vez',orden:[],fuera:['x']}}]])
  test(`con el recuento compartido, cada mazo enseña lo mismo que contado solo (${nombre})`,()=>{
    const decks=[{id:'a'},{id:'b'},{id:'x'}],cards=[...nuevas(['a',30],['b',10],['x',20]),...repasos(5).map(c=>({...c,deckId:'b'}))],h=cargar({cards,decks,settings:{...ajustes,globalNewLimit:20,...extra}}),ya=h.recuento();
    for(const ids of [['a'],['b'],['x'],['a','b'],['nada']])assert.deepEqual(h.cuentas(new Set(ids),null,ya),h.contar(ids),ids.join());
    assert.equal(h.cuentas(new Set(['b']),null,ya).review,5);});

for(const [nombre,extra] of [['límite fijo',{}],['plan',{loadPlan:plan}]])
  test(`descanso ampliado: las nuevas que se hacen no salen como 0 (${nombre})`,()=>{
    const cache={cards:nuevas(['d',40]),decks:[{id:'d'}],settings:{...ajustes,week:{...ajustes.week,3:0},globalNewLimit:10,...extra}};
    assert.equal(cargar(cache).contar().new,0);assert.equal(cargar(cache,{ampliada:()=>true}).contar().new,10);});

test('«Estudiar hoy» en un descanso: las mismas nuevas que saldrían en un día normal, y el mismo número que anuncia el contador',()=>{
  const decks=['a','b','c','e'].map(id=>({id})),arbol={enOrden:()=>decks.map(d=>d.id),sinEnchufar:()=>new Set(),extDe:()=>null,esDemo:()=>false,enPuerta:()=>true,bloqueDe:d=>d.id==='e'?2:1};
  const con=(descansa,extra)=>cargar({decks,cards:nuevas(['a',50],['b',50],['c',50],['e',50]),settings:{...ajustes,week:{...ajustes.week,3:descansa?0:1},globalNewLimit:20,...extra}},{arbol,ampliada:()=>descansa});
  for(const extra of [{loadPlan:plan},{loadPlan:{...plan,modo:'seguido',orden:['c']}},{}]){
    const normal=con(false,extra).planDeHoy(HOY).tasks.map(t=>t.cardId),h=con(true,extra),L=h.nuevasAlAmpliar(nuevas(['a',50],['b',50],['c',50],['e',50]),1,1).map(c=>c.id);
    assert.deepEqual(L,normal,JSON.stringify(extra));assert.equal(L.length,20);assert.equal(h.contar(decks.map(d=>d.id)).new,20);}
  assert.ok(!con(true,{loadPlan:plan}).nuevasAlAmpliar(nuevas(['a',50],['b',50],['c',50],['e',50]),1,1).some(c=>c.deckId==='c'),'dos temas de la misma puerta a la vez, no tres');
  const h=con(true,{globalNewLimit:null}),L=nuevas(['a',3]).map(c=>({...c,noteId:'n'}));assert.equal(h.nuevasAlAmpliar(L,1,1).length,3,'sin límite, todas, también las de la misma nota');assert.equal(h.nuevasAlAmpliar(L,1,1,[L[0]]).length,2);assert.equal(h.nuevasAlAmpliar(L.map(c=>({...c,buried:true})),1,1).length,0);});

test('con plan, los temas cerrados enseñan 0, pero si se abre uno a propósito cuenta las que saldrán',()=>{
  const decks=['b1','b2','b3','l1'].map(id=>({id})),cards=nuevas(['b1',50],['b2',50],['b3',50],['l1',50]),puertas={enOrden:()=>decks.map(d=>d.id),sinEnchufar:()=>new Set(),extDe:()=>null,esDemo:()=>false,enPuerta:()=>true,bloqueDe:d=>d.id[0]==='b'?1:2};
  const h=crearHoy({cache:{cards,decks,observedCosts:{},settings:{...ajustes,globalNewLimit:40,loadPlan:plan}},arbol:puertas,hoy:()=>HOY}),n=id=>h.cuentas(new Set([id])).new;
  assert.deepEqual(decks.map(d=>n(d.id)),[16,14,0,10]);assert.equal(h.azules(new Set(['b3'])),40);assert.equal(h.azules(new Set(['l1'])),10);
  const lista=h.planDeHoy(HOY).tasks;for(const d of decks)assert.equal(lista.filter(t=>t.deckId===d.id).length,n(d.id),d.id);});

test('en un descanso la portada no enseña las que vencen; si se amplía, vuelven',()=>{
  const c=()=>({decks:[{id:'d'}],cards:repasos(25),settings:{...ajustes,globalNewLimit:null,week:{...ajustes.week,dates:{[HOY]:-1}}}}),h=cargar(c());
  assert.deepEqual([h.pausa(),h.contar(),h.planDeHoy(HOY).tasks.length],[true,{new:0,learning:0,review:0},0]);assert.equal(cargar(c(),{ampliada:()=>true}).contar().review,25);});
