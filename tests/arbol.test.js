// Árbol del temario de Monkey (monkey/arbol.js): temas, bloques, extensiones, qué entra al estudiar un mazo y separar los que juntan varios temas.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BLOQUES_BCM,crearArbol,ordenDeBases} from '../monkey/arbol.js';
const monta=({decks,cards=[],plataforma=[],...cache},orden={},admin=false)=>{const a=crearArbol({cache:{decks,cards,plataforma:new Set(plataforma),...cache},admin:()=>admin});a.ponOrden(orden);a.rehacer();return a;};
const ids=l=>l.map(d=>d.id);

test('los mazos del temario van por bloques (Bomberil, Legislación, Edificaciones) y en el orden de las bases',()=>{
  const I=JSON.parse(fs.readFileSync(new URL('../temario/mazos/indice.json',import.meta.url),'utf8')),L=Array.isArray(I)?I:I.mazos,o=ordenDeBases(L);
  const v=n=>{assert.ok(o[n.toLowerCase()]>0,n);return o[n.toLowerCase()];};
  const L3=['Teoría del Fuego α','Accesos Forzados α','ACS α','Vehículos del SEI α','Constitución y Estatuto de Madrid α','Igualdad α','Reglamento de Bomberos y Protección Civil α'];
  assert.deepEqual([...L3].sort((a,b)=>v(a)-v(b)),L3);
  assert.equal(v('Extensión de ACS α'),v('ACS α')+1);assert.equal(Object.keys(o).filter(k=>k[0]!=='#').length,L.length);
  for(const m of L)if(m.id)assert.equal(o['#'+m.id],v(m.mazo.split('::').pop()),m.mazo);});
test('un mazo con el nombre cambiado se reconoce por su id o por el de sus tarjetas, y el que junta varios temas se detecta',()=>{
  const orden={'acs α':1040,'#20':1040,'#11':3022,'#12':3024,'#112':3025},cards=[{deckId:'x',sourceDeckId:'20'},{deckId:'x'},{deckId:'m'},{deckId:'m'},{deckId:'m',sourceDeckId:'20'},
    {deckId:'e',sourceDeckId:'11'},{deckId:'e',sourceDeckId:'11'},{deckId:'e',sourceDeckId:'12'},{deckId:'p',sourceDeckId:'12'},{deckId:'p',sourceDeckId:'11',movedDeckId:'p'},{deckId:'q',sourceDeckId:'12'},{deckId:'q',sourceDeckId:'112'}];
  const decks=['x','m','e','p','q'].map(id=>({id,name:id})),a=monta({decks,cards},orden);
  assert.equal(a.posTema({id:'anki-deck:k:20',name:'Otro'}),1040);assert.equal(a.posTema(decks[0]),1040);assert.equal(a.posTema(decks[1]),1e6,'un mazo propio con una tarjeta suelta sigue siendo propio');assert.equal(a.posTema(decks[2]),3022);
  assert.deepEqual(a.mazosMezclados().map(x=>[x.d.id,x.n]),[['e',2]],'ni lo pasado a mano ni la extensión cuentan');assert.deepEqual(a.mazosMezclados(['e']),[],'ni lo que ya se ha descartado');
  assert.equal(a.nombreFila({id:'x',name:'20. ACS'}),'ACS');assert.equal(a.nombreFila({id:'x',name:'7. ACS'}),'7. ACS');});
test('un mazo propio y vacío no sale en Bomberil; con tarjetas, con extensión o si es un tema, sí',()=>{
  const puertas=(admin,{plataforma=[],id='acs',orden={'acs α':1040}}={})=>monta({decks:[{id:'carpeta',name:'carpeta'},...[id,'vacio','propio','con-ext','ext','borradas'].map(x=>({id:x,name:x===id?'ACS α':x,parentId:'carpeta',collectionId:x===id?'sk':'mio',...(x==='ext'?{extOf:'con-ext'}:{})}))],
    cards:[{deckId:'propio'},{deckId:'ext'},{deckId:'borradas',deletedAt:1}],plataforma},orden,admin).bloques().map(ids);
  assert.deepEqual(puertas(true),[['carpeta'],[],[],[]],'tampoco al administrador le basta el nombre (Pedro, 18/12)');
  const anki={id:'anki-deck:k:123',orden:{'#123':1040}};
  assert.deepEqual(puertas(true,anki),[['con-ext','propio'],['anki-deck:k:123'],[],[]],'al administrador, un mazo publicado importado a mano, sí');
  assert.deepEqual(puertas(false,anki),[['carpeta'],[],[],[]],'a los demás, solo si lo da la plataforma');
  assert.deepEqual(puertas(false),[['carpeta'],[],[],[]],'los mazos de otra persona no entran en las puertas, aunque se llamen como un tema');
  assert.deepEqual(puertas(false,{plataforma:['sk']}),[['con-ext','propio'],['acs'],[],[]],'los que da la plataforma, sí');});
test('sin mazos del temario no salen los vacíos que llegan de la nube; uno recién creado aquí, sí',()=>{
  const a=monta({decks:[{id:'proyecto',name:'Proyecto'},{id:'hijo',name:'Hijo',parentId:'proyecto'},{id:'demo-vieja',name:'Demo'},{id:'ext',name:'Extensiones'},{id:'nuevo',name:'Nuevo',source:'manual'}],cards:[{deckId:'hijo'}]});
  assert.deepEqual(ids(a.sinTemario()).sort(),['nuevo','proyecto']);});
test('al estudiar un mazo entran los que cuelgan de él y su extensión si está enchufada',()=>{
  const decks=[{id:'a',name:'A'},{id:'b',name:'B',parentId:'a'},{id:'x',name:'Extensión de B',extOf:'b',extOn:false},{id:'y',name:'Y',parentId:'x'}],a=monta({decks,cards:[{id:'1',deckId:'y'}]});
  assert.deepEqual([...a.scopeCon('a')],['a','b']);assert.deepEqual([...a.sinEnchufar()].sort(),['x','y']);
  decks[2].extOn=true;assert.deepEqual([...a.scopeCon('a')].sort(),['a','b','x','y']);assert.equal(a.sinEnchufar().size,0);assert.equal(a.cartasDe(a.scopeCon('a')).length,1);
  assert.deepEqual([a.parDeTarjeta({deckId:'x'}).mazo.id,a.parDeTarjeta({deckId:'b'}).ext.id,a.parDeTarjeta({deckId:'a'})],['b','x',null]);
  decks[2].extOf=null;assert.deepEqual(a.sugerencias().map(s=>[s.ext.id,s.main.id]),[['x','b']]);assert.deepEqual(a.sugerencias(['x']),[]);});
test('separar un mazo que junta temas: cada tarjeta, al mazo de su .apkg, con la extensión unida al suyo y sin guardar nada',()=>{
  const c=(n,sid,phase='new')=>({id:`anki-card:col:${n}`,deckId:'junto',sourceDeckId:sid,collectionId:'k',phase}),cards=[c(1,'11'),c(2,'12'),c(3,'112','review')],decks=[{id:'junto',name:'Edificaciones',parentId:'padre'}],antes=JSON.stringify([decks,cards]);
  const a=monta({decks,cards},{'#11':3022,'#12':3024,'#112':3025}),r=a.separar(a.mazosMezclados(),[['11','T::Once α'],['12','T::Doce α'],['112','T::Extensión de Doce α']].map(([id,mazo])=>({id,mazo})));
  assert.deepEqual(r.mazos.map(m=>[m.id,m.name,m.parentId,m.extOf,m.extOn]),[['anki-deck:col:11','Once α','padre',undefined,undefined],['anki-deck:col:12','Doce α','padre',undefined,undefined],['anki-deck:col:112','Extensión de Doce α','padre','anki-deck:col:12',true]],'la extensión ya empezada queda enchufada');
  assert.deepEqual(r.tarjetas.map(([t,x])=>[t.id,x.deckId,x.movedDeckId]),[1,2,3].map((n,i)=>[`anki-card:col:${n}`,...Array(2).fill('anki-deck:col:'+['11','12','112'][i])]));
  assert.deepEqual([...r.nuevos],[['junto',['11','12','112'].map(n=>'anki-deck:col:'+n)]]);assert.equal(JSON.stringify([decks,cards]),antes);});
test('la Comunidad de Madrid va por sus cuatro bloques',()=>{
  const L=JSON.parse(fs.readFileSync(new URL('../temario/mazos/indice-bcm.json',import.meta.url),'utf8')).mazos,o=ordenDeBases(L);assert.deepEqual(BLOQUES_BCM.slice(1),['Legislación','Cuerpo','Fuego y edificios','Intervenciones']);
  const cache={decks:L.map(m=>({id:'anki-deck:k:'+m.id,name:m.mazo.split('::').pop(),collectionId:'k'})),cards:L.map(m=>({deckId:'anki-deck:k:'+m.id})),plataforma:new Set(['k'])},a=crearArbol({cache,admin:()=>false,nombres:()=>BLOQUES_BCM});a.ponOrden(o);a.rehacer();
  const B=a.bloques();assert.deepEqual(B.map(l=>l.length),[0,6,6,9,15],'los 35 temas y la extensión del 9');assert.deepEqual(B[3].map(a.numTema),[7,15,16,17,18,19,20,23,24]);assert.equal(a.bloqueDeAnki(L.find(m=>/Abejas/.test(m.mazo)).id),4);});
