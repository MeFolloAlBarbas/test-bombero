// Reglas de la sesión de estudio que viven en monkey/main.js (no se puede importar sin navegador: se prueban sus funciones sueltas).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {classifyCard,effectiveFactor,answerCard} from '../monkey/core.js';
import {partesNuevas,allocateDay} from '../monkey/planner.js';
const lineas=fs.readFileSync(new URL('../monkey/main.js',import.meta.url),'utf8').split('\n');
const trozo=ini=>{const i=lineas.findIndex(l=>l.startsWith(ini));assert.ok(i>=0,ini);let t='';for(let k=i;k<i+30;k++){t+=lineas[k]+'\n';try{new Function(t);return t;}catch{}}throw new Error(ini);};
const HOY='2026-12-16';
const cargar=(cache,currentCard)=>new Function('cache','currentCard','classifyCard','effectiveFactor','partesNuevas',`const treeSnapshot=cache.decks||=[],sesion={fila:null},conTecho=()=>null,espera=()=>false,todayKey=()=>'${HOY}',localDayKey=todayKey,restDayToday=()=>false,planDecks=()=>null;
  ${['function vigente(','function pickContent(','const empezada=','function introducedToday(','function planQuota(','function newCfg(','function deckLimitOf(','function flattenDeckTree(','function dueCountsFor(','function curGroup('].map(trozo).join('')}
  return {vigente,contar:(ids=['d'])=>dueCountsFor(new Set(ids)),grupo:curGroup};`)(cache,currentCard,classifyCard,effectiveFactor,partesNuevas);
const ajustes={timezone:'Europe/Madrid',week:{0:1,1:1,2:1,3:1,4:1,5:1,6:1}};

test('la tarjeta que se estudia lleva el texto vigente y su propio progreso',()=>{
  const {vigente}=cargar({cards:[{id:'k',frontHtml:'nuevo',backHtml:'nuevo',phase:'new'}]});
  const c=vigente({id:'k',frontHtml:'viejo',backHtml:'viejo',phase:'review',nominalInterval:9});
  assert.equal(c.frontHtml,'nuevo');assert.equal(c.phase,'review');assert.equal(c.nominalInterval,9);assert.equal(vigente(undefined),undefined);});
for(const [nombre,extra] of [['límite fijo',{globalNewLimit:10}],['reparto',{globalNewLimit:null,loadPlan:{start:HOY,end:'2099-01-01',quota:{[HOY]:10}}}]])
  test(`deshacer la primera respuesta devuelve el contador azul (${nombre})`,()=>{
    const cards=Array.from({length:40},(_,i)=>({id:'k'+i,deckId:'d',phase:'new'})),{contar}=cargar({cards,settings:{...ajustes,...extra}}),vista={...cards[0],introducedDay:HOY};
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
test('el color que se señala al estudiar es el mismo con el que se cuenta',()=>{
  const c={id:'k',deckId:'d',phase:'learning',nominalInterval:12,dueKind:'calendar',dueDay:HOY},{contar,grupo}=cargar({cards:[c],settings:{...ajustes,globalNewLimit:null}},c);
  assert.equal(grupo(),'review');assert.equal(contar()[grupo()],1);});
test('los mazos del temario van por bloques (Bomberil, Legislación, Edificaciones) y en el orden de las bases',()=>{
  const I=JSON.parse(fs.readFileSync(new URL('../temario/mazos/indice.json',import.meta.url),'utf8')),L=Array.isArray(I)?I:I.mazos;
  const o=new Function(`${trozo('const claveMazo=')}${trozo('function ordenDeBases(')}return ordenDeBases;`)()(L);
  const v=n=>{assert.ok(o[n.toLowerCase()]>0,n);return o[n.toLowerCase()];};
  const L3=['Teoría del Fuego α','Accesos Forzados α','ACS α','Vehículos del SEI α','Constitución y Estatuto de Madrid α','Igualdad α','Reglamento de Bomberos y Protección Civil α'];
  assert.deepEqual([...L3].sort((a,b)=>v(a)-v(b)),L3);
  assert.equal(v('Extensión de ACS α'),v('ACS α')+1);assert.equal(Object.keys(o).filter(k=>k[0]!=='#').length,L.length);
  for(const m of L)if(m.id)assert.equal(o['#'+m.id],v(m.mazo.split('::').pop()),m.mazo);});
test('un mazo con el nombre cambiado se reconoce por su id o por el de sus tarjetas, y el que junta varios temas se detecta',()=>{
  const orden={'acs α':1040,'#20':1040,'#11':3022,'#12':3024,'#112':3025},cards=[{deckId:'x',sourceDeckId:'20'},{deckId:'x'},{deckId:'m'},{deckId:'m'},{deckId:'m',sourceDeckId:'20'},
    {deckId:'e',sourceDeckId:'11'},{deckId:'e',sourceDeckId:'11'},{deckId:'e',sourceDeckId:'12'},{deckId:'p',sourceDeckId:'12'},{deckId:'p',sourceDeckId:'11',movedDeckId:'p'},{deckId:'q',sourceDeckId:'12'},{deckId:'q',sourceDeckId:'112'}];
  const decks=['x','m','e','p','q'].map(id=>({id,name:id}));
  const f=new Function('ordenTemas','cache','localStorage',`${trozo('const claveMazo=')}let temaCartas;${trozo('function temasPorCartas(')}${trozo('function mazosMezclados(')}${trozo('const extCartas=')}${trozo('function nombreFila(')}${trozo('function numTema(')}
    temaCartas=temasPorCartas(cache.cards,ordenTemas);return {posTema,mazosMezclados,nombreFila};`)(orden,{cards,decks},{getItem:()=>null});
  assert.equal(f.posTema({id:'anki-deck:k:20',name:'Otro'}),1040);assert.equal(f.posTema(decks[0]),1040);assert.equal(f.posTema(decks[1]),1e6,'un mazo propio con una tarjeta suelta sigue siendo propio');assert.equal(f.posTema(decks[2]),3022);
  assert.deepEqual(f.mazosMezclados().map(x=>[x.d.id,x.n]),[['e',2]],'ni lo pasado a mano ni la extensión cuentan');
  assert.equal(f.nombreFila({id:'x',name:'20. ACS'}),'ACS');assert.equal(f.nombreFila({id:'x',name:'7. ACS'}),'7. ACS');});
test('el turno entre dispositivos no retrasa el estudio: se pide aparte, se suelta si ya has salido y, si lo tiene otro, avisa y sale',async()=>{
  const monta=libre=>{const r={soltado:0,fuera:0,aviso:''},s={acquireLease:async()=>libre,releaseLease:()=>r.soltado++};
    const m=new Function('sync','r',`let leaseActive=false,busy=false,editing=false,view='study';const goLibrary=()=>r.fuera++,showError=e=>r.aviso=e.message;
      ${trozo('function pedirTurno(')}${trozo('function aplicarTurno(')}return {pedirTurno,aplicarTurno,salir:()=>leaseActive=false,activo:()=>leaseActive};`)(s,r);return {m,r};};
  let {m,r}=monta(true);m.aplicarTurno(await m.pedirTurno());assert.equal(m.activo(),true);assert.equal(m.pedirTurno(),null);assert.deepEqual(r,{soltado:0,fuera:0,aviso:''});
  ({m,r}=monta(true));let t=m.pedirTurno();m.salir();m.aplicarTurno(await t);assert.equal(r.soltado,1,'no deja bloqueado el otro dispositivo');
  ({m,r}=monta(false));m.aplicarTurno(await m.pedirTurno());assert.equal(r.fuera,1);assert.equal(m.activo(),false);assert.match(r.aviso,/otro dispositivo/);});
test('un mazo propio y vacío no sale en Bomberil; con tarjetas, con extensión o si es un tema, sí',()=>{
  const nodo=(id,children=[])=>({id,name:id,children}),decks=['acs α','vacio','propio','con-ext','ext','borradas'].map(id=>({id,name:id,...(id==='ext'?{extOf:'con-ext'}:{})}));
  const cache={decks,cards:[{deckId:'propio'},{deckId:'ext'},{deckId:'borradas',deletedAt:1}]},arbol=[nodo('carpeta',decks.map(d=>({...nodo(d.id),...d})))];
  const b=new Function('cache','treeSnapshot','ordenTemas',`let temaCartas=new Map();const expandedDecks=null,idsBloque=null,BLOQUES=['','','',''];
    ${['const claveMazo=','const extDe=','const extOculta=','function nodoVisible(','function conExt(','function scopeCon(','function cartasDe(','function bloques('].map(trozo).join('')}
    function collectDesc(id){return [];}return bloques;`)(cache,arbol,{'acs α':1040});
  assert.deepEqual(b()[1].map(d=>d.id),['acs α','propio','con-ext']);});
test('el resumen del día solo enseña aciertos y minutos si todo se ha respondido en este dispositivo',()=>{
  const pinta=otros=>new Function('cache',`const todayKey=()=>'${HOY}',dayNumbers=()=>({n:357,ok:11,min:0,dom:0});${trozo('function daySummaryHTML(')}return daySummaryHTML();`)({remoteDaily:{[HOY]:otros}});
  assert.match(pinta(0),/aciertos/);assert.match(pinta(348),/357/);assert.doesNotMatch(pinta(348),/aciertos|min</);});
