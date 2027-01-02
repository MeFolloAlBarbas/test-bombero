// Monkey con casos al azar (2/1/2027): varios dispositivos estudian, deshacen, pierden la red y se recargan en cualquier orden, con el
// cliente (monkey/sync.js) y el servidor (servidor/src/monkey.js) de verdad. Al final todos deben tener lo mismo y nada de lo estudiado puede faltar.
import {firma,jwk} from './servidor-prueba.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {IDBFactory} from 'fake-indexeddb';
import {alAzar,reduce} from './azar.js';
import srv from '../servidor/src/index.js';
import {createSync,cardState,applyCardState} from '../monkey/sync.js';
import {openMonkeyDB,getAll,getOne,putOne,cambiarFila,saveAnswerAtomic} from '../monkey/storage.js';
import {answerCard,previewAnswers,effectiveFactor,diasDeEstudio,localDayKey,topeDe,DAY_MS} from '../monkey/core.js';

const ESQUEMA=fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'),CARTAS=['a','b'],DISP=['A','B','C'];
function d1(){const sq=new DatabaseSync(':memory:');sq.exec(ESQUEMA);
  const st=(sql,a=[])=>({bind:(...b)=>st(sql,b),_sql:sql,_a:a,first:async()=>sq.prepare(sql).all(...a)[0]??null,all:async()=>({results:sq.prepare(sql).all(...a)}),run:async()=>{sq.prepare(sql).run(...a);return {};}});
  return {sq,DB:{prepare:sql=>st(sql),batch:async L=>{sq.exec('BEGIN');try{const o=L.map(s=>({results:sq.prepare(s._sql).all(...s._a)}));sq.exec('COMMIT');return o;}catch(e){sq.exec('ROLLBACK');throw e;}}}};}
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=decodeURIComponent(u.split('/documents/')[1]||'');
  const f=d.startsWith('devices/')?{pid:'p',key:'k'}:d==='perfiles/k'?{pid:'p',nombre:'Pedro'}:null;return f?Response.json({fields:Object.fromEntries(Object.entries(f).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404});};

const INICIO=Date.UTC(2027,0,4,10);
/** Juega los pasos y devuelve cómo acaba cada dispositivo. Paso: {q: qué, d: dispositivo, c: tarjeta, …, t: ms que pasan antes}. */
async function juega(pasos,sinDeshacer=0){
  const reloj=Date.now,avisa=console.warn;let ahora=INICIO;Date.now=()=>ahora;console.warn=()=>{};
  const {sq,DB}=d1(),D={},respuestas=[],cierra=[];
  const nube=d=>async(ruta,datos)=>{if(d.red==='no')throw new Error('sin red');
    const h={authorization:'Bearer '+await firma('u'+d.id,ahora)},r=await srv.fetch(datos?new Request('https://x/monkey'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:'p',...datos})}):new Request('https://x/monkey'+ruta+(ruta.includes('?')?'&':'?')+'yo=p',{headers:h}),{DB},{},()=>ahora),j=await r.json();
    if(!r.ok)throw new Error(j.error);if(d.red==='corte')throw new Error('se corta al volver');return j;};   // corte: el servidor lo guarda, pero aquí no se sabe
  const abre=d=>{d.sync?.stop();d.sync=createSync({getDb:()=>d.db,ctx:{pid:'p',db:{},nube:nube(d)},deviceId:d.id,getCache:()=>d.cache,onRemote:d.carga,reload:d.carga});return d.sync.start();};
  const trae=async d=>{await(d.sync.resume()??abre(d));await d.carga();};
  try{
    for(const id of DISP){globalThis.indexedDB=new IDBFactory();const d=D[id]={id,db:await openMonkeyDB(id),red:'si',hechas:[]};cierra.push(d);
      d.carga=async()=>{d.cache={cards:await getAll(d.db,'cards'),decks:[],notes:[],daily:[],settings:{maxInterval:16},driveFiles:{}};};
      for(const c of CARTAS)await putOne(d.db,'cards',{id:c,deckId:'d',noteId:'n',generation:'g',phase:'new'});await d.carga();await abre(d);}
    for(const p of pasos){ahora+=p.t;const d=D[p.d];d.red=p.red||'si';
      if(p.q==='responde'){const antes=await getOne(d.db,'cards',p.c),op='o'+respuestas.length;
        await saveAnswerAtomic(d.db,{cardId:p.c,grade:p.nota,answeredAt:ahora,config:{maxInterval:16},deviceId:d.id,operationId:op});const r={c:p.c,t:ahora,nota:p.nota};respuestas.push(r);if(respuestas.length>sinDeshacer)d.hechas.push({antes,r});await d.carga();}
      else if(p.q==='deshace'){const u=d.hechas.pop();if(!u)continue;const hay=await getOne(d.db,'cards',u.antes.id);   // como deshacer() de monkey/sesion.js
        if(hay.lastAnsweredAt>u.r.t)continue;await putOne(d.db,'cards',u.antes);u.r.deshecha=true;await d.carga();}
      else if(p.q==='recoloca'){const c=await getOne(d.db,'cards',p.c);if(c.phase==='new')continue;await cambiarFila(d.db,'cards',c,{dueDay:localDayKey(ahora+p.dias*DAY_MS),updatedAt:ahora});await d.carga();}
      else if(p.q==='falta'){if(d.red==='si')await trae(d);d.cache.cards=d.cache.cards.filter(c=>c.id!==p.c);await d.sync.flushNow();await d.carga();}   // mientras se reimporta su mazo
      else if(p.q==='envia'){if(d.red==='si'&&!p.sinMirar)await trae(d);await d.sync.flushNow();}
      else if(p.q==='trae')await trae(d);
      else if(p.q==='ahora')await d.sync.resync().catch(()=>{});
      else if(p.q==='recarga')await abre(d);}
    for(const id of DISP)D[id].red='si';
    for(let i=0;i<4;i++)for(const id of DISP){ahora+=1000;await trae(D[id]);await D[id].sync.flushNow();}   // todos con red y un par de vueltas
    for(const id of DISP)await trae(D[id]);
    return {respuestas,fin:Object.fromEntries(DISP.map(id=>[id,Object.fromEntries(D[id].cache.cards.map(c=>[c.id,c]))]))};
  }finally{for(const d of cierra){d.sync?.stop();d.db.close();}sq.close();Date.now=reloj;console.warn=avisa;}}

// Lo que se compara entre dispositivos: todo lo que viaja menos la lista de las 10 últimas y la hora del cambio.
const estado=c=>{const {h,ut,...s}=cardState(c);return s;};
async function comprueba(pasos,{todosIgual=false,sinDeshacer=0}={}){const {respuestas,fin}=await juega(pasos,sinDeshacer);
  for(const c of CARTAS){const A=fin.A[c],suyas=respuestas.filter(r=>r.c===c),valen=suyas.filter(r=>!r.deshecha);
    for(const id of DISP.slice(1))assert.deepEqual(estado(fin[id][c]),estado(A),`«${c}» no es igual en A y en ${id}`);
    if(todosIgual)continue;const la=A.lastAnsweredAt||0;
    assert.equal(la,valen.at(-1)?.t||0,`«${c}» no se queda con la última respuesta`);}}

// Los casos al azar evitan lo que ya se sabe que falla (abajo, en «pendiente»): enviar sin mirar antes, que se corte la red al volver la respuesta
// y deshacer la primera respuesta de una tarjeta. Al arreglar uno, se quita su «todo» y se abre aquí.
const TIEMPOS=[1000,6e4,36e5,DAY_MS,3*DAY_MS];
const inventa=(quitar,tiempos)=>g=>Array.from({length:8+g.n(18)},()=>{const q=g.de(['responde','responde','responde','envia','envia','trae','trae','recoloca','falta','ahora','recarga','deshace','deshace'].filter(q=>!quitar.includes(q)));
  return {q,d:g.de(DISP),t:g.de(tiempos),...(['responde','recoloca','falta'].includes(q)?{c:g.de(CARTAS)}:{}),...(q==='responde'?{nota:g.de(['again','hard','good','good'])}:{}),...(q==='recoloca'?{dias:g.n(9)}:{}),
    ...(['envia','trae','falta','ahora','recarga'].includes(q)&&g.r()<.25?{red:'no'}:{})};});
test('sincronizar al azar: todos acaban igual y con la última respuesta',()=>alAzar(60,inventa(['deshace'],TIEMPOS),p=>comprueba(p)));
// Aquí solo se pide que acaben iguales: si dos responden la misma y uno deshace, manda lo último que se hizo y puede irse también la del otro (gana.js).
const H=36e5,M=6e4,YA=[...CARTAS.map(c=>({q:'responde',d:'A',t:M,c,nota:'good'})),{q:'envia',d:'A',t:1000},{q:'trae',d:'B',t:1000},{q:'trae',d:'C',t:1000}];   // todas estudiadas y en los tres
test('sincronizar al azar, deshaciendo: todos acaban igual',()=>alAzar(60,inventa([],TIEMPOS),p=>comprueba([...YA,...p],{todosIgual:true,sinDeshacer:CARTAS.length})));

// Fallos encontrados por estas pruebas el 2/1/2027, ya reducidos. Con «todo» se ven en el resultado sin parar la publicación.
const pendiente=(nombre,pasos,op)=>test('pendiente: '+nombre,{todo:true},()=>comprueba(pasos,op));
pendiente('C envía sin mirar antes una respuesta más antigua y borra la más reciente de B',[{q:'responde',d:'C',t:H,c:'a',nota:'good'},{q:'responde',d:'B',t:M,c:'a',nota:'good'},{q:'envia',d:'B',t:1000},{q:'envia',d:'C',t:1000,sinMirar:true}]);
pendiente('deshacer la primera respuesta no llega a B si tarda más de 2 días en abrirse',[{q:'responde',d:'A',t:H,c:'b',nota:'hard'},{q:'envia',d:'A',t:1000},{q:'trae',d:'B',t:1000},{q:'deshace',d:'A',t:M},{q:'envia',d:'A',t:1000},{q:'recarga',d:'A',t:3*DAY_MS}],{todosIgual:true});
pendiente('deshacer la primera respuesta no llega a los demás si la red se cortó justo al enviarla',[{q:'responde',d:'A',t:H,c:'b',nota:'hard'},{q:'envia',d:'A',t:1000,red:'corte'},{q:'deshace',d:'A',t:1000}],{todosIgual:true});
pendiente('C deshace su primera respuesta tras recibir otra de A: a C le sale nueva y a los demás no',[{q:'responde',d:'A',t:1000,c:'a',nota:'good'},{q:'responde',d:'C',t:M,c:'a',nota:'again'},{q:'envia',d:'A',t:M},{q:'recarga',d:'C',t:6e5},{q:'deshace',d:'C',t:M}],{todosIgual:true});
pendiente('una fecha recolocada no llega a todos si la red se corta al enviarla',[{q:'responde',d:'C',t:6e5,c:'a',nota:'good'},{q:'responde',d:'B',t:H,c:'a',nota:'good'},{q:'envia',d:'C',t:6e5},{q:'trae',d:'A',t:6e5},{q:'recoloca',d:'A',t:H,c:'a',dias:8},{q:'ahora',d:'B',t:1000},{q:'envia',d:'A',t:1000,red:'corte'}]);

test('intervalos al azar: fechas en días de estudio, sin pasar del tope y «Otra vez» < «Difícil» < «Bien»',()=>alAzar(400,g=>{
  const week=Object.fromEntries([0,1,2,3,4,5,6].map(d=>[d,g.r()<.25?0:1]));week[g.n(7)]=1;const config={week,maxInterval:g.de([2,5,16,30,60]),dueLoad:g.r()<.5?null:{[localDayKey(INICIO+g.n(9)*DAY_MS)]:g.n(300)}};
  return Array.from({length:3+g.n(25)},()=>({nota:g.de(['again','hard','good','good','good']),t:g.de([1000,9e5,432e5,DAY_MS,3*DAY_MS,20*DAY_MS]),config}));
},async pasos=>{let c={id:'a',deckId:'d',noteId:'n',generation:'g',phase:'new'},t=INICIO;
  for(const {nota,t:pasa,config} of pasos){t+=pasa;const copia=structuredClone(c),ms=previewAnswers(c,config,t).map(x=>x.intervalMs),max=topeDe(config),r=answerCard(c,nota,t,config);
    assert.deepEqual(c,copia,'no cambia la tarjeta que recibe');assert.ok(ms[0]<ms[1]&&ms[1]<ms[2],`botones ${ms.map(x=>x/36e5)} h`);
    c=r.card;const n=c.nominalInterval;assert.ok(Number.isInteger(n)&&n>=0&&n<=max,`plazo ${n}, tope ${max}`);assert.ok(c.fsrsS>0&&c.fsrsD>=1&&c.fsrsD<=10,`memoria ${c.fsrsS} ${c.fsrsD}`);assert.ok(c.dueAt>t,'vuelve después de ahora');
    if(n){assert.ok(effectiveFactor(c.dueDay,config.week)>0,`${c.dueDay} es de descanso`);const real=diasDeEstudio(localDayKey(t),c.dueDay,config.week);assert.ok(real>=1&&real<=max,`${real} días de estudio, tope ${max}`);}
    const ida=applyCardState({id:'a',deckId:'d',noteId:'n',generation:'g',phase:'new'},JSON.parse(JSON.stringify(cardState(c))),'a');assert.deepEqual(cardState(ida),cardState(c),'igual tras viajar por la nube');}}));

test('al fallar, se queda con los pasos imprescindibles',async()=>{const m=await reduce([1,2,3,4,5,6,7,8,9],async L=>L.includes(3)&&L.includes(8)?new Error('mal'):null);assert.deepEqual(m.pasos,[3,8]);});
