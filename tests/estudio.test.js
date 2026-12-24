// Reglas de la sesión de estudio que viven en monkey/main.js (no se puede importar sin navegador: se prueban sus funciones sueltas).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {classifyCard,effectiveFactor,answerCard,dayNumber,keyFromDayNumber,diasDeEstudio} from '../monkey/core.js';
import {partesNuevas,allocateDay} from '../monkey/planner.js';
import * as Plan from '../monkey/plan.js';
const lineas=fs.readFileSync(new URL('../monkey/main.js',import.meta.url),'utf8').split('\n');
const trozo=ini=>{const i=lineas.findIndex(l=>l.startsWith(ini));assert.ok(i>=0,ini);let t='';for(let k=i;k<i+30;k++){t+=lineas[k]+'\n';try{new Function(t);return t;}catch{}}throw new Error(ini);};
const HOY='2026-12-16';
const cargar=(cache,currentCard)=>new Function('cache','currentCard','classifyCard','effectiveFactor','partesNuevas','Plan',`const arbol={enOrden:()=>(cache.decks||=[]).map(d=>d.id)},sesion={fila:null},conTecho=()=>null,espera=()=>false,todayKey=()=>'${HOY}',localDayKey=todayKey,restDayToday=()=>false,sinEnchufar=()=>new Set();
  ${['function vigente(','function pickContent(','const empezada=','function introducedToday(','const planFijo=','function planQuota(','function planDecks(','function newCfg(','function deckLimitOf(','function dueCountsFor(','function curGroup('].map(trozo).join('')}
  return {vigente,contar:(ids=['d'])=>dueCountsFor(new Set(ids)),grupo:curGroup};`)(cache,currentCard,classifyCard,effectiveFactor,partesNuevas,Plan);
const ajustes={timezone:'Europe/Madrid',week:{0:1,1:1,2:1,3:1,4:1,5:1,6:1}};

test('la tarjeta que se estudia lleva el texto vigente y su propio progreso',()=>{
  const {vigente}=cargar({cards:[{id:'k',frontHtml:'nuevo',backHtml:'nuevo',phase:'new'}]});
  const c=vigente({id:'k',frontHtml:'viejo',backHtml:'viejo',phase:'review',nominalInterval:9});
  assert.equal(c.frontHtml,'nuevo');assert.equal(c.phase,'review');assert.equal(c.nominalInterval,9);assert.equal(vigente(undefined),undefined);});
for(const [nombre,extra] of [['límite fijo',{globalNewLimit:10}],['plan',{globalNewLimit:10,loadPlan:{v:3,modo:'vez',orden:[],fuera:[]}}]])
  test(`deshacer la primera respuesta devuelve el contador azul (${nombre})`,()=>{
    const cards=Array.from({length:40},(_,i)=>({id:'k'+i,deckId:'d',phase:'new'})),{contar}=cargar({cards,decks:[{id:'d'}],settings:{...ajustes,...extra}}),vista={...cards[0],introducedDay:HOY};
    assert.equal(contar().new,10);cards[0]={...answerCard(vista,'again').card,dueDay:HOY,dueAt:Date.now()};assert.deepEqual(contar(),{new:9,learning:1,review:0});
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
test('lo anterior pasa al plan una vez: el reparto, con su fecha final; el límite, con su número',async()=>{
  const migra=async(settings,decks)=>{const cache={settings:{...ajustes,...settings},decks:decks||[{id:'a'},{id:'b'}],cards:['a','b'].flatMap(d=>Array.from({length:60},(_,i)=>({id:d+i,deckId:d,phase:'new'})))};
    await new Function('cache','classifyCard','effectiveFactor','dayNumber','keyFromDayNumber','diasDeEstudio','Plan',`const todayKey=()=>'${HOY}',sinEnchufar=()=>new Set(),coleccion={ajustar:async p=>Object.assign(cache.settings,p)};
      ${['const empezada=','function introducedToday(','const ayer=','const esNueva=','const nuevasPara=','async function migrarPlan(','function deckLimitOf('].map(trozo).join('')}return migrarPlan();`)(cache,classifyCard,effectiveFactor,dayNumber,keyFromDayNumber,diasDeEstudio,Plan);return cache.settings;};
  let s=await migra({globalNewLimit:null,loadPlan:{v:2,start:HOY,end:'2026-12-21',quota:{},decks:['a'],modo:'seguido',orden:['a'],createdAt:1}});
  assert.equal(s.globalNewLimit,10,'60 nuevas en 6 días');assert.deepEqual([s.loadPlan.v,s.loadPlan.modo,s.loadPlan.fuera],[3,'seguido',['b']]);assert.ok(s.loadPlan.createdAt>1,'gana al plan antiguo del otro dispositivo');
  s=await migra({globalNewLimit:100});assert.equal(s.globalNewLimit,100);assert.deepEqual(s.loadPlan.fuera,[]);
  s=await migra({globalNewLimit:null});assert.equal(s.loadPlan,undefined);
  s=await migra({globalNewLimit:50},[{id:'a',newLimitUser:true,newLimit:5},{id:'b'}]);assert.equal(s.loadPlan,undefined,'con límites por mazo no se toca');});
test('el color que se señala al estudiar es el mismo con el que se cuenta',()=>{
  const c={id:'k',deckId:'d',phase:'learning',nominalInterval:12,dueKind:'calendar',dueDay:HOY},{contar,grupo}=cargar({cards:[c],settings:{...ajustes,globalNewLimit:null}},c);
  assert.equal(grupo(),'review');assert.equal(contar()[grupo()],1);});
test('el resumen del día solo enseña aciertos y minutos si todo se ha respondido en este dispositivo',()=>{
  const pinta=otros=>new Function('cache',`const todayKey=()=>'${HOY}',dayNumbers=()=>({n:357,ok:11,min:0,dom:0});${trozo('function daySummaryHTML(')}return daySummaryHTML();`)({remoteDaily:{[HOY]:otros}});
  assert.match(pinta(0),/aciertos/);assert.match(pinta(348),/357/);assert.doesNotMatch(pinta(348),/aciertos|min</);});
