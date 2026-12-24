// Reglas de la sesión de estudio que viven en monkey/main.js (no se puede importar sin navegador: se prueban sus funciones sueltas).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {classifyCard,effectiveFactor,dayNumber,keyFromDayNumber,diasDeEstudio,shiftEffective} from '../monkey/core.js';
import {crearHoy} from '../monkey/hoy.js';
import * as Plan from '../monkey/plan.js';
const lineas=fs.readFileSync(new URL('../monkey/main.js',import.meta.url),'utf8').split('\n');
const trozo=ini=>{const i=lineas.findIndex(l=>l.startsWith(ini));assert.ok(i>=0,ini);let t='';for(let k=i;k<i+30;k++){t+=lineas[k]+'\n';try{new Function(t);return t;}catch{}}throw new Error(ini);};
const HOY='2026-12-16';
const deHoy=cache=>crearHoy({cache,arbol:{enOrden:()=>cache.decks.map(d=>d.id),sinEnchufar:()=>new Set()},hoy:()=>HOY});
const ajustes={timezone:'Europe/Madrid',week:{0:1,1:1,2:1,3:1,4:1,5:1,6:1}};

test('la tarjeta que se estudia lleva el texto vigente y su propio progreso',()=>{
  const cache={cards:[{id:'k',frontHtml:'nuevo',backHtml:'nuevo',phase:'new'}]},vigente=new Function('cache',`${['function vigente(','function pickContent('].map(trozo).join('')}return vigente;`)(cache);
  const c=vigente({id:'k',frontHtml:'viejo',backHtml:'viejo',phase:'review',nominalInterval:9});
  assert.equal(c.frontHtml,'nuevo');assert.equal(c.phase,'review');assert.equal(c.nominalInterval,9);assert.equal(vigente(undefined),undefined);});
test('lo anterior pasa al plan una vez: el reparto, con su fecha final; el límite, con su número',async()=>{
  const migra=async(settings,decks)=>{const cache={settings:{...ajustes,...settings},decks:decks||[{id:'a'},{id:'b'}],cards:['a','b'].flatMap(d=>Array.from({length:60},(_,i)=>({id:d+i,deckId:d,phase:'new'})))};
    await new Function('cache','classifyCard','effectiveFactor','dayNumber','keyFromDayNumber','diasDeEstudio','Plan','deHoy',`const todayKey=()=>'${HOY}',sinEnchufar=()=>new Set(),coleccion={ajustar:async p=>Object.assign(cache.settings,p)};
      ${['const ayer=','const esNueva=','const nuevasPara=','async function migrarPlan('].map(trozo).join('')}return migrarPlan();`)(cache,classifyCard,effectiveFactor,dayNumber,keyFromDayNumber,diasDeEstudio,Plan,deHoy(cache));return cache.settings;};
  let s=await migra({globalNewLimit:null,loadPlan:{v:2,start:HOY,end:'2026-12-21',quota:{},decks:['a'],modo:'seguido',orden:['a'],createdAt:1}});
  assert.equal(s.globalNewLimit,10,'60 nuevas en 6 días');assert.deepEqual([s.loadPlan.v,s.loadPlan.modo,s.loadPlan.fuera],[3,'seguido',['b']]);assert.ok(s.loadPlan.createdAt>1,'gana al plan antiguo del otro dispositivo');
  s=await migra({globalNewLimit:100});assert.equal(s.globalNewLimit,100);assert.deepEqual(s.loadPlan.fuera,[]);
  s=await migra({globalNewLimit:null});assert.equal(s.loadPlan,undefined);
  s=await migra({globalNewLimit:50},[{id:'a',newLimitUser:true,newLimit:5},{id:'b'}]);assert.equal(s.loadPlan,undefined,'con límites por mazo no se toca');});
test('el resumen del día solo enseña aciertos y minutos si todo se ha respondido en este dispositivo',()=>{
  const pinta=otros=>new Function('cache',`const todayKey=()=>'${HOY}',dayNumbers=()=>({n:357,ok:11,min:0,dom:0});${trozo('function daySummaryHTML(')}return daySummaryHTML();`)({remoteDaily:{[HOY]:otros}});
  assert.match(pinta(0),/aciertos/);assert.match(pinta(348),/357/);assert.doesNotMatch(pinta(348),/aciertos|min</);});
test('al acabar, lo que queda dice cuántas, para cuándo y por qué',()=>{
  const pinta=(n,{week={},techo=null,her=true}={})=>{const extras=Array.from({length:n},(_,i)=>({id:'k'+i})),ids=new Set(extras.map(c=>c.id)),cache={settings:{...ajustes,week:{...ajustes.week,...week},techoDia:800}};
    return new Function('cache','sesion','deHoy','dayNumber','shiftEffective',`const todayKey=()=>'${HOY}';${trozo('const diaDicho=')}${trozo('function extrasHTML(')}return extrasHTML();`)(cache,{extras},{esperan:()=>techo&&ids,hermanas:()=>her?ids:new Set()},dayNumber,shiftEffective).replace(/<[^>]+>/g,'|').replace(/\|+/g,'|');};
  assert.equal(pinta(0),'');assert.equal(pinta(8),'|Quedan 8 para mañana|Hoy ya has visto su pareja|Hacerlas ahora|');
  assert.equal(pinta(1,{week:{4:0}}),'|Queda 1 para el viernes|Hoy ya has visto su pareja|Hacerla ahora|','el jueves es de descanso');
  assert.equal(pinta(5,{her:false}),'|Quedan 5 para mañana|Hacerlas ahora|');
  assert.equal(pinta(100,{techo:true,her:false}),'|Quedan más para otro día|Pasan de tu techo de 800 al día|Hacer 100 ahora|');});
