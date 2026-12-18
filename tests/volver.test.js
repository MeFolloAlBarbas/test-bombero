// «Volver a como estaba» (18/12): deshacer solo llega a 100 respuestas; esto devuelve todo lo respondido después de una hora.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSync} from '../monkey/sync.js';
import {getAll,getOne,putOne} from '../monkey/storage.js';
import {localDayKey} from '../monkey/core.js';

// Mismos dobles que tests/resync.test.js: IndexedDB y Firestore mínimos en memoria.
const CLAVE={settings:'key',meta:'key',operations:'operationId',daily:'day'};
function crearDb(){const T={};return {transaction(){const tx={objectStore(n){const m=T[n]||=new Map(),k=CLAVE[n]||'id';
      const pide=f=>{const r={};queueMicrotask(()=>{r.result=f();r.onsuccess?.();});return r;};
      return {put:v=>{m.set(v[k],structuredClone(v));return pide(()=>v[k]);},get:id=>pide(()=>structuredClone(m.get(id))),getAll:()=>pide(()=>structuredClone([...m.values()])),delete:id=>{m.delete(id);return pide(()=>{});}};}};
    setImmediate(()=>tx.oncomplete?.());return tx;}};}
class Ts{constructor(m){this.m=m;}toMillis(){return this.m;}static fromMillis(m){return new Ts(m);}}
function crearServidor(){const D=new Map(),subs=new Set();let n=0,reloj=0;const SRV={};
  const val=x=>x instanceof Ts?x.m:x,foto=p=>({id:p.split('/').at(-1),ref:p,exists:()=>D.has(p),data:()=>D.get(p)});
  const pon=(p,d)=>D.set(p,Object.fromEntries(Object.entries(d).map(([k,v])=>[k,v===SRV?new Ts(Date.now()+ ++reloj):v instanceof Ts?v:structuredClone(v)])));
  const lista=q=>{const c=q.c||q;let a=[...D.keys()].filter(k=>k.startsWith(c+'/')&&!k.slice(c.length+1).includes('/')).map(foto);
    for(const f of q.f||[])if(f.w){const [k,o,v]=f.w;a=a.filter(d=>{const x=val(d.data()[k]),y=val(v);return o==='>='?x>=y:o==='<='?x<=y:x<y;});}
    return {docs:a,size:a.length,forEach:g=>a.forEach(g),docChanges:()=>[],metadata:{}};};
  const avisa=()=>{for(const s of subs)setImmediate(()=>subs.has(s)&&s.cb(lista(s.q)));};
  const fs={Timestamp:Ts,serverTimestamp:()=>SRV,doc:(a,...s)=>(typeof a==='string'?[a,...(s.length?s:['auto'+ ++n])]:s).join('/'),collection:(a,...s)=>s.join('/'),
    getDoc:async p=>foto(p),getDocs:async q=>lista(q),setDoc:async(p,d)=>{pon(p,d);avisa();},
    query:(c,...f)=>({c,f}),where:(...w)=>({w}),orderBy:()=>({}),limit:()=>({}),onSnapshot:(q,cb)=>{const s={q,cb};subs.add(s);setImmediate(()=>subs.has(s)&&cb(lista(q)));return ()=>subs.delete(s);},
    writeBatch:()=>{const o=[];return {set:(p,d)=>o.push(()=>pon(p,d)),delete:p=>o.push(()=>D.delete(p)),commit:async()=>{o.forEach(f=>f());avisa();}};}};
  return {fs};}
const espera=()=>new Promise(r=>setTimeout(r,25));
async function dispositivo(srv,deviceId){const db=crearDb();let cache;
  const carga=async()=>{cache={cards:await getAll(db,'cards'),decks:await getAll(db,'decks'),notes:await getAll(db,'notes'),daily:await getAll(db,'daily'),settings:(await getOne(db,'settings','config'))?.value||{},driveFiles:{}};};
  await putOne(db,'decks',{id:'d',name:'Mazo'});for(const id of ['a','b'])await putOne(db,'cards',{id,deckId:'d',generation:'g',phase:'new'});await carga();
  const sync=createSync({getDb:()=>db,ctx:{fs:srv.fs,db:{},pid:'p'},deviceId,getCache:()=>cache,reload:carga,onRemote:carga});
  return {db,sync,carga,tarjeta:id=>cache.cards.find(c=>c.id===id),
    async responde(id,t,ni){const c=await getOne(db,'cards',id);await putOne(db,'cards',{...c,phase:'review',nominalInterval:ni,lastAnsweredAt:t,monkeyHistory:[...(c.monkeyHistory||[]),{grade:'good',answeredAt:t}]});
      await putOne(db,'reviews',{id:'r'+id+t,operationId:'r'+id+t,cardId:id,answeredAt:t,fromPhase:c.phase});await carga();}};}

test('vuelve las tarjetas, las respuestas, la lista y el resumen de hoy a una hora, y lo manda a los demás',async t=>{
  const srv=crearServidor(),A=await dispositivo(srv,'A');t.after(()=>A.sync.stop());await A.sync.start();await espera();
  const antes=Date.now()-2*864e5;await A.responde('a',antes,4);await A.sync.flushNow();await espera();
  const corte=Date.now(),hoy=localDayKey(corte+1);
  await putOne(A.db,'sessions',{id:hoy+':__global__',day:hoy,createdAt:corte+1,status:'active'});await putOne(A.db,'tasks',{id:'t1',sessionId:hoy+':__global__',cardId:'a',status:'done',createdAt:corte+1,completedAt:corte+2});
  await putOne(A.db,'daily',{day:hoy,responses:2,distinctCards:['a','b'],newIntroduced:1,introducedCardIds:['b']});
  await new Promise(r=>setTimeout(r,5));await A.responde('a',Date.now(),30);await A.responde('b',Date.now(),2);await A.sync.flushNow();await espera();
  assert.equal(await A.sync.volverA(corte),2);await espera();
  assert.equal(A.tarjeta('a').nominalInterval,4);assert.equal(A.tarjeta('b').phase,'new');assert.equal(A.tarjeta('a').monkeyHistory.length,1);
  assert.deepEqual((await getAll(A.db,'reviews')).map(r=>r.answeredAt),[antes]);
  assert.equal(await getOne(A.db,'sessions',hoy+':__global__'),undefined);assert.equal((await getAll(A.db,'tasks')).length,0);assert.equal(await getOne(A.db,'daily',hoy),undefined);
  const B=await dispositivo(srv,'B');t.after(()=>B.sync.stop());await B.sync.start();await espera();
  assert.equal(B.tarjeta('a').nominalInterval,4);assert.equal(B.tarjeta('b').phase,'new');});

test('si la lista de hoy ya existía, solo vuelven las tareas hechas después y el resumen se rehace',async t=>{
  const srv=crearServidor(),A=await dispositivo(srv,'A');t.after(()=>A.sync.stop());await A.sync.start();await espera();
  const corte=Date.now(),hoy=localDayKey(corte),s=hoy+':__global__';
  await putOne(A.db,'sessions',{id:s,day:hoy,createdAt:corte-10,status:'active'});
  await putOne(A.db,'tasks',{id:'t1',sessionId:s,cardId:'a',status:'done',createdAt:corte-10,completedAt:corte-5});
  await putOne(A.db,'tasks',{id:'t2',sessionId:s,cardId:'b',status:'done',createdAt:corte-10,completedAt:corte+5,operationId:'x'});
  await putOne(A.db,'tasks',{id:'t3',sessionId:s,cardId:'b',status:'waiting',createdAt:corte+5});
  await putOne(A.db,'reviews',{id:'ra',cardId:'a',answeredAt:corte-5,fromPhase:'review'});
  await putOne(A.db,'daily',{day:hoy,responses:2,distinctCards:['a','b'],longResponses:2,newIntroduced:0,introducedCardIds:[]});
  await new Promise(r=>setTimeout(r,10));await A.responde('b',Date.now(),3);await A.sync.flushNow();await espera();
  await A.sync.volverA(corte);
  const tk=Object.fromEntries((await getAll(A.db,'tasks')).map(x=>[x.id,x]));
  assert.equal(tk.t1.status,'done');assert.equal(tk.t2.status,'pending');assert.equal(tk.t2.completedAt,undefined);assert.equal(tk.t3,undefined);
  const d=await getOne(A.db,'daily',hoy);assert.equal(d.responses,1);assert.deepEqual(d.distinctCards,['a']);});
