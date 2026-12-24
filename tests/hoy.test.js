// Lo que toca hoy en Monkey (monkey/hoy.js): los límites del día y los números azul, rojo y verde, que son los mismos con los que se hace la lista.
import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyCard,answerCard} from '../monkey/core.js';
import {allocateDay} from '../monkey/planner.js';
import {crearHoy} from '../monkey/hoy.js';
const HOY='2026-12-16',MANANA='2026-12-17';
const cargar=(cache,otro={})=>{cache.observedCosts={};const h=crearHoy({cache,arbol:{enOrden:()=>cache.decks.map(d=>d.id),sinEnchufar:()=>new Set(),extDe:()=>null,esDemo:()=>false},hoy:()=>HOY,...otro});return {...h,contar:(ids=['d'])=>h.cuentas(new Set(ids))};};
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
test('en día de descanso no hay nuevas ni cupo, salvo que se amplíe',()=>{
  const cache={decks:[{id:'d'}],cards:nuevas(['d',20]),settings:{...ajustes,week:{...ajustes.week,3:0},globalNewLimit:null,loadPlan:undefined}};
  assert.deepEqual([cargar(cache).descanso(),cargar(cache).contar().new,cargar(cache).planDeHoy(HOY).tasks.length],[true,0,0]);
  assert.equal(cargar(cache,{ampliada:()=>true}).contar().new,20);
  cache.settings.globalNewLimit=5;cache.settings.loadPlan=plan;const h=cargar(cache);assert.equal(h.cupo(),null);assert.equal(h.cupo(MANANA),5);assert.equal(h.mazos(),null);});
