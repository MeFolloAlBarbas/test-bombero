// Reglas de la sesión de estudio que viven en monkey/main.js (no se puede importar sin navegador: se prueban sus funciones sueltas).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {classifyCard,effectiveFactor,answerCard} from '../monkey/core.js';
const lineas=fs.readFileSync(new URL('../monkey/main.js',import.meta.url),'utf8').split('\n');
const trozo=ini=>{const i=lineas.findIndex(l=>l.startsWith(ini));assert.ok(i>=0,ini);let t='';for(let k=i;k<i+30;k++){t+=lineas[k]+'\n';try{new Function(t);return t;}catch{}}throw new Error(ini);};
const HOY='2026-12-16';
const cargar=(cache,currentCard)=>new Function('cache','currentCard','classifyCard','effectiveFactor',`const session=null,todayKey=()=>'${HOY}',localDayKey=todayKey,restDayToday=()=>false,planDecks=()=>null;
  ${['function vigente(','function pickContent(','const empezada=','function introducedToday(','function planQuota(','function newCfg(','function dueCountsFor(','function curGroup('].map(trozo).join('')}
  return {vigente,contar:()=>dueCountsFor(new Set(['d'])),grupo:curGroup};`)(cache,currentCard,classifyCard,effectiveFactor);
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
test('el color que se señala al estudiar es el mismo con el que se cuenta',()=>{
  const c={id:'k',deckId:'d',phase:'learning',nominalInterval:12,dueKind:'calendar',dueDay:HOY},{contar,grupo}=cargar({cards:[c],settings:{...ajustes,globalNewLimit:null}},c);
  assert.equal(grupo(),'review');assert.equal(contar()[grupo()],1);});
test('los mazos del temario van por bloques (Bomberil, Legislación, Edificaciones) y en el orden de las bases',()=>{
  const I=JSON.parse(fs.readFileSync(new URL('../temario/mazos/indice.json',import.meta.url),'utf8')),L=Array.isArray(I)?I:I.mazos;
  const o=new Function(`${trozo('const claveMazo=').replace(',posTema=d=>ordenTemas[claveMazo(d.name)]??1e6','')}${trozo('function ordenDeBases(')}return ordenDeBases;`)()(L);
  const v=n=>{assert.ok(o[n.toLowerCase()]>0,n);return o[n.toLowerCase()];};
  const L3=['Teoría del Fuego α','Accesos Forzados α','ACS α','Vehículos del SEI α','Constitución y Estatuto de Madrid α','Igualdad α','Reglamento de Bomberos y Protección Civil α'];
  assert.deepEqual([...L3].sort((a,b)=>v(a)-v(b)),L3);
  assert.equal(v('Extensión de ACS α'),v('ACS α')+1);assert.equal(Object.keys(o).length,L.length);});
test('el turno entre dispositivos no retrasa el estudio: se pide aparte, se suelta si ya has salido y, si lo tiene otro, avisa y sale',async()=>{
  const monta=libre=>{const r={soltado:0,fuera:0,aviso:''},s={acquireLease:async()=>libre,releaseLease:()=>r.soltado++};
    const m=new Function('sync','r',`let leaseActive=false,busy=false,editing=false,view='study';const goLibrary=()=>r.fuera++,showError=e=>r.aviso=e.message;
      ${trozo('function pedirTurno(')}${trozo('function aplicarTurno(')}return {pedirTurno,aplicarTurno,salir:()=>leaseActive=false,activo:()=>leaseActive};`)(s,r);return {m,r};};
  let {m,r}=monta(true);m.aplicarTurno(await m.pedirTurno());assert.equal(m.activo(),true);assert.equal(m.pedirTurno(),null);assert.deepEqual(r,{soltado:0,fuera:0,aviso:''});
  ({m,r}=monta(true));let t=m.pedirTurno();m.salir();m.aplicarTurno(await t);assert.equal(r.soltado,1,'no deja bloqueado el otro dispositivo');
  ({m,r}=monta(false));m.aplicarTurno(await m.pedirTurno());assert.equal(r.fuera,1);assert.equal(m.activo(),false);assert.match(r.aviso,/otro dispositivo/);});
