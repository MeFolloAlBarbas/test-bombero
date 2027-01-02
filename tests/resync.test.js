// «Sincronizar ahora» (16/12): nunca devuelve ajustes, notas ni tarjetas a una foto antigua del servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSync} from '../monkey/sync.js';
import {getAll,getOne,putOne} from '../monkey/storage.js';
const guardados=X=>getAll(X.db,'conflicts');   // los conflictos de versiones anteriores al 18/12

// IndexedDB mínimo en memoria: lo justo para lo que usan sync.js y storage.js.
const CLAVE={settings:'key',meta:'key',operations:'operationId'};
function crearDb(){const T={};return {transaction(){const tx={objectStore(n){const m=T[n]||=new Map(),k=CLAVE[n]||'id';
      const pide=f=>{const r={};queueMicrotask(()=>{r.result=f();r.onsuccess?.();});return r;};
      return {put:v=>{m.set(v[k],structuredClone(v));return pide(()=>v[k]);},get:id=>pide(()=>structuredClone(m.get(id))),getAll:()=>pide(()=>structuredClone([...m.values()])),delete:id=>{m.delete(id);return pide(()=>{});}};}};
    setImmediate(()=>tx.oncomplete?.());return tx;}};}

// Firestore mínimo en memoria, compartido por los dispositivos de una prueba.
class Ts{constructor(m){this.m=m;}toMillis(){return this.m;}static fromMillis(m){return new Ts(m);}}
function crearServidor(){const D=new Map(),subs=new Set(),estado={falla:false};let n=0,reloj=0;const SRV={};
  const val=x=>x instanceof Ts?x.m:x,foto=p=>({id:p.split('/').at(-1),ref:p,exists:()=>D.has(p),data:()=>D.get(p)});
  const pon=(p,d)=>D.set(p,Object.fromEntries(Object.entries(d).map(([k,v])=>[k,v===SRV?new Ts(Date.now()+ ++reloj):v instanceof Ts?v:structuredClone(v)])));
  const lista=q=>{const c=q.c||q;let a=[...D.keys()].filter(k=>k.startsWith(c+'/')&&!k.slice(c.length+1).includes('/')).map(foto);
    for(const f of q.f||[])if(f.w){const [k,o,v]=f.w;a=a.filter(d=>{const x=val(d.data()[k]),y=val(v);return o==='>='?x>=y:o==='<='?x<=y:x<y;});}
    return {docs:a,size:a.length,forEach:g=>a.forEach(g),docChanges:()=>[]};};
  const avisa=()=>{for(const s of subs)setImmediate(()=>subs.has(s)&&s.cb(lista(s.q)));};
  const fs={Timestamp:Ts,serverTimestamp:()=>SRV,doc:(a,...s)=>(typeof a==='string'?[a,...(s.length?s:['auto'+ ++n])]:s).join('/'),collection:(a,...s)=>s.join('/'),
    getDoc:async p=>foto(p),getDocs:async q=>lista(q),setDoc:async(p,d)=>{if(estado.falla)throw new Error('sin red');pon(p,d);avisa();},
    query:(c,...f)=>({c,f}),where:(...w)=>({w}),orderBy:()=>({}),limit:()=>({}),onSnapshot:(q,cb)=>{const s={q,cb};subs.add(s);setImmediate(()=>subs.has(s)&&cb(lista(q)));return ()=>subs.delete(s);},
    writeBatch:()=>{const o=[];return {set:(p,d)=>o.push(()=>pon(p,d)),delete:p=>o.push(()=>D.delete(p)),commit:async()=>{o.forEach(f=>f());avisa();}};}};
  return {fs,estado};}

const espera=()=>new Promise(r=>setTimeout(r,25));
async function dispositivo(srv,deviceId){const db=crearDb();let cache;
  const carga=async()=>{cache={cards:await getAll(db,'cards'),decks:await getAll(db,'decks'),notes:await getAll(db,'notes'),daily:[],settings:(await getOne(db,'settings','config'))?.value||{},driveFiles:{}};};
  await putOne(db,'settings',{key:'config',value:{maxInterval:16}});await putOne(db,'decks',{id:'d',name:'Mazo'});await putOne(db,'notes',{id:'n',generation:'g',localContentOverride:true,fields:{Front:'antiguo'}});
  for(const id of ['a','b','c'])await putOne(db,'cards',{id,deckId:'d',noteId:'n',generation:'g',phase:'new'});await carga();
  const sync=createSync({getDb:()=>db,ctx:{fs:srv.fs,db:{},pid:'p'},deviceId,getCache:()=>cache,onRemote:carga});
  return {db,fs:srv.fs,sync,carga,ver:()=>cache,tarjeta:id=>cache.cards.find(c=>c.id===id),
    async estudia(id,t,ni){await putOne(db,'cards',{...await getOne(db,'cards',id),phase:'review',nominalInterval:ni,lastAnsweredAt:t,recentHistory:[{grade:'good',score:1,answeredAt:t-5e7+321},{grade:'good',score:1,answeredAt:t}]});await carga();},
    async cambia(){await putOne(db,'settings',{key:'config',value:{maxInterval:30,globalNewLimit:20}});await putOne(db,'notes',{id:'n',generation:'g',localContentOverride:true,fields:{Front:'corregido'}});await putOne(db,'decks',{id:'d',name:'Renombrado'});await carga();},
    async envia(){await sync.flushNow();await espera();}};}
const T=1790000000000;
async function conFotoAntigua(t){const srv=crearServidor(),A=await dispositivo(srv,'A');t.after(()=>A.sync.stop());
  await A.estudia('a',T,3);await A.sync.start();await espera();await A.envia();      // primera foto del servidor
  await A.estudia('a',T+864e5,5);await A.cambia();await A.envia();return {srv,A};}
const bien=A=>{assert.equal(A.ver().settings.globalNewLimit,20);assert.equal(A.ver().settings.maxInterval,30);assert.equal(A.ver().notes[0].fields.Front,'corregido');
  assert.equal(A.ver().decks[0].name,'Renombrado');assert.equal(A.tarjeta('a').nominalInterval,5);assert.ok(!A.tarjeta('a').conflict);};

test('sincronizar ahora no vuelve a la foto antigua ni inventa conflictos',async t=>{const {A}=await conFotoAntigua(t);await A.sync.resync();await espera();bien(A);
  assert.equal((await guardados(A)).length,0);});
test('envía lo pendiente de este dispositivo y otro lo recibe',async t=>{const {srv,A}=await conFotoAntigua(t);await A.estudia('b',T+2*864e5,7);await A.sync.resync();
  const B=await dispositivo(srv,'B');t.after(()=>B.sync.stop());await B.sync.start();await espera();assert.equal(B.tarjeta('b').nominalInterval,7);});
test('recupera un cambio de otro dispositivo que aquí no llegó',async t=>{const {srv,A}=await conFotoAntigua(t);A.sync.pause();
  await srv.fs.setDoc(srv.fs.doc({},'monkey','p','log','perdido'),{dev:'B',t:Ts.fromMillis(1),e:{'c:c':{s:{p:'review',ni:9,la:(T).toString(36)},m:Date.now()}}});   // con fecha anterior a lo ya leído: la escucha no lo ve
  await A.sync.start();await espera();assert.equal(A.tarjeta('c').phase,'new');await A.sync.resync();assert.equal(A.tarjeta('c').nominalInterval,9);bien(A);});
test('repara lo que estropeó el botón antiguo',async t=>{const {A}=await conFotoAntigua(t),meta=await getOne(A.db,'settings','syncMeta');
  await putOne(A.db,'settings',{key:'config',value:{maxInterval:16}});await putOne(A.db,'notes',{id:'n',generation:'g',localContentOverride:true,fields:{Front:'antiguo'}});await putOne(A.db,'decks',{id:'d',name:'Mazo'});
  const a=await getOne(A.db,'cards','a');await putOne(A.db,'cards',{...a,conflict:true,recentHistory:[{grade:'good',score:1,answeredAt:T},{grade:'good',score:1,answeredAt:T+123},...a.recentHistory]});await putOne(A.db,'conflicts',{id:'c:a',cardId:'a',local:{},remote:{}});await A.carga();
  A.sync.stop();const {hash,cardState,deckState,noteState,settingsState}=await import('../monkey/sync.js'),c=A.ver(),h=x=>hash(JSON.stringify(x));
  meta.value.h={'c:a':h(cardState(A.tarjeta('a'))),'d:d':h(deckState(c.decks[0])),'n:n':h(noteState(c.notes[0])),'s:config':h(settingsState(c.settings))};for(const k of Object.keys(meta.value.m))meta.value.m[k]=1;
  await putOne(A.db,'settings',meta);const A2=createSync({getDb:()=>A.db,ctx:{fs:A.fs,db:{},pid:'p'},deviceId:'A',getCache:A.ver,onRemote:A.carga});t.after(()=>A2.stop());
  await A2.start();await espera();await A2.resync();await A.carga();bien(A);assert.equal((await guardados(A)).length,0);});
test('si los dos dispositivos han estudiado la misma tarjeta, gana la respuesta más reciente sin preguntar (como Anki)',async t=>{const {srv,A}=await conFotoAntigua(t);A.sync.pause();await A.estudia('a',T+3*864e5,6);
  await srv.fs.setDoc(srv.fs.doc({},'monkey','p','log','otro'),{dev:'B',t:srv.fs.serverTimestamp(),e:{'c:a':{s:{p:'review',ni:12,la:(T+2*864e5).toString(36)},m:Date.now()+5}}});
  await A.sync.start();await espera();await A.sync.resync();assert.ok(!A.tarjeta('a').conflict);assert.equal(A.tarjeta('a').nominalInterval,6);assert.equal((await guardados(A)).length,0);});
test('si no se puede enviar, avisa y no toca nada',async t=>{const {srv,A}=await conFotoAntigua(t);await A.estudia('b',T+2*864e5,7);srv.estado.falla=true;
  await assert.rejects(A.sync.resync(),/No se ha podido enviar/);bien(A);assert.equal(A.tarjeta('b').nominalInterval,7);});
test('lo eliminado para siempre aquí no vuelve',async t=>{const {srv,A}=await conFotoAntigua(t);
  await srv.fs.setDoc(srv.fs.doc({},'monkey','p','log','borrado'),{dev:'A',t:srv.fs.serverTimestamp(),e:{'d:viejo':{s:{name:'Viejo',deletedAt:5},m:Date.now()},'c:vieja':{s:{del:5,x:{deckId:'viejo',frontHtml:'x'}},m:Date.now()}}});
  await A.sync.resync();assert.ok(!A.ver().decks.some(d=>d.id==='viejo'));assert.ok(!A.tarjeta('vieja'));});
test('si el reloj del otro dispositivo va adelantado, no se vuelve a su respuesta antigua',async t=>{const {srv,A}=await conFotoAntigua(t);
  await srv.fs.setDoc(srv.fs.doc({},'monkey','p','log','adelantado'),{dev:'B',t:srv.fs.serverTimestamp(),e:{'c:a':{s:{p:'review',ni:8,la:(T+2*864e5).toString(36)},m:Date.now()+6e5}}});await espera();
  assert.equal(A.tarjeta('a').nominalInterval,8);await A.estudia('a',T+3*864e5,11);await A.envia();await A.sync.resync();
  assert.equal(A.tarjeta('a').nominalInterval,11);assert.ok(!A.tarjeta('a').conflict);});
test('al volver la conexión, gana la respuesta más reciente del otro dispositivo y el historial guarda las dos',async t=>{const {srv,A}=await conFotoAntigua(t);A.sync.pause();await A.estudia('a',T+2*864e5,6);
  await srv.fs.setDoc(srv.fs.doc({},'monkey','p','log','otro'),{dev:'B',t:srv.fs.serverTimestamp(),e:{'c:a':{s:{p:'review',ni:12,la:(T+3*864e5).toString(36)},m:Date.now()}}});
  await A.sync.resync();assert.ok(!A.tarjeta('a').conflict);assert.equal(A.tarjeta('a').nominalInterval,12);
  assert.ok(A.tarjeta('a').recentHistory.some(x=>Math.abs(x.answeredAt-(T+2*864e5))<=1000),'la respuesta de aquí sigue en el historial');});
test('una tarjeta nueva borrada en otro dispositivo también se borra aquí',async t=>{const {srv,A}=await conFotoAntigua(t);
  await srv.fs.setDoc(srv.fs.doc({},'monkey','p','log','borra'),{dev:'B',t:Ts.fromMillis(1),e:{'c:b':{s:{del:5},m:Date.now()}}});
  await A.sync.resync();await A.carga();assert.ok(A.tarjeta('b').deletedAt);});
test('sin respuesta del servidor, avisa en vez de quedarse esperando',async t=>{const {srv,A}=await conFotoAntigua(t);t.mock.timers.enable({apis:['setTimeout']});
  srv.fs.getDocs=()=>new Promise(()=>{});const r=assert.rejects(A.sync.resync(),/No hay conexión/);t.mock.timers.tick(30_000);await r;bien(A);t.mock.timers.reset();});   // con el reloj de mentira, stop() no apaga los temporizadores de antes y la prueba tardaba 20 s más

// Monkey recoloca el día de una tarjeta sin que se responda: no es un conflicto (16/12).
const recoloca=async(X,id,dia)=>{await putOne(X.db,'cards',{...await getOne(X.db,'cards',id),dueDay:dia});await X.carga();};
const manda=(srv,s,m=Date.now()+5)=>srv.fs.setDoc(srv.fs.doc({},'monkey','p','log','otro'+m),{dev:'B',t:srv.fs.serverTimestamp(),e:{'c:a':{s,m}}});
test('misma respuesta recolocada en los dos dispositivos: ni conflicto ni diferencias',async t=>{const {srv,A}=await conFotoAntigua(t),B=await dispositivo(srv,'B');t.after(()=>B.sync.stop());await B.sync.start();await espera();
  A.sync.pause();await recoloca(A,'a','2026-12-20');await recoloca(B,'a','2026-12-22');await B.envia();await A.sync.start();await espera();await A.envia();await espera();
  for(const X of [A,B]){assert.ok(!X.tarjeta('a').conflict);assert.equal((await guardados(X)).length,0);assert.equal(X.tarjeta('a').dueDay,'2026-12-22');}});
test('recolocada aquí y respondida después en el otro: vale la respuesta',async t=>{const {srv,A}=await conFotoAntigua(t);A.sync.pause();await recoloca(A,'a','2026-12-20');
  await manda(srv,{p:'review',ni:9,la:(T+3*864e5).toString(36),h:'g'+Math.round(2*86400).toString(36)+',g0'});await A.sync.start();await espera();assert.ok(!A.tarjeta('a').conflict);assert.equal(A.tarjeta('a').nominalInterval,9);});
test('respondida aquí y recolocada en el otro: no se pierde la respuesta y se envía',async t=>{const {srv,A}=await conFotoAntigua(t);A.sync.pause();const a=await getOne(A.db,'cards','a');
  await putOne(A.db,'cards',{...a,nominalInterval:9,lastAnsweredAt:T+3*864e5,recentHistory:[...a.recentHistory,{grade:'good',score:1,answeredAt:T+3*864e5}]});await A.carga();
  const m=Date.now()+6e5;await manda(srv,{p:'review',ni:5,dd:'2026-12-22',la:(T+864e5).toString(36),h:'g0'},m);await A.sync.start();await espera();assert.ok(!A.tarjeta('a').conflict);assert.equal(A.tarjeta('a').nominalInterval,9);
  await A.envia();const B=await dispositivo(srv,'C');t.after(()=>B.sync.stop());await B.sync.start();await espera();assert.equal(B.tarjeta('a').nominalInterval,9);});
test('al abrir se resuelven los conflictos guardados con la regla de quién gana',async t=>{const {A}=await conFotoAntigua(t),{cardState}=await import('../monkey/sync.js');await A.estudia('b',T,4);await A.envia();
  for(const [id,remote] of [['a',{...cardState(A.tarjeta('a')),dd:'2026-12-25'}],['b',{p:'review',ni:8,la:(T+5e6).toString(36),h:'g0'}]]){const c=A.tarjeta(id);
    await putOne(A.db,'conflicts',{id:'c:'+id,cardId:id,local:cardState(c),remote,remoteM:Date.now()});await putOne(A.db,'cards',{...c,conflict:true});}await A.carga();
  A.sync.pause();await A.sync.start();await espera();assert.equal((await guardados(A)).length,0);assert.equal(A.tarjeta('a').conflict,false);assert.equal(A.tarjeta('a').dueDay,'2026-12-25');assert.equal(A.tarjeta('a').nominalInterval,5);
  assert.equal(A.tarjeta('b').conflict,false);assert.equal(A.tarjeta('b').nominalInterval,8,'gana la respuesta más reciente, la del otro');});

// 18/12 (mudanza de Pedro): un dispositivo nuevo recibe la foto (vieja) y los envíos (nuevos) antes de tener el mazo instalado.
// Al instalarlo, cada tarjeta tiene que quedarse con lo más nuevo, y si algo se quedó pendiente se aplica al volver a empezar.
async function sinMazo(srv,deviceId){const db=crearDb();let cache;
  const carga=async()=>{cache={cards:await getAll(db,'cards'),decks:await getAll(db,'decks'),notes:await getAll(db,'notes'),daily:[],settings:(await getOne(db,'settings','config'))?.value||{},driveFiles:{}};};
  await putOne(db,'settings',{key:'config',value:{maxInterval:16}});await carga();
  const sync=createSync({getDb:()=>db,ctx:{fs:srv.fs,db:{},pid:'p'},deviceId,getCache:()=>cache,onRemote:carga});
  return {db,sync,carga,cache:()=>cache,tarjeta:id=>cache.cards.find(c=>c.id===id),async instala(){for(const id of ['a','b','c'])await putOne(db,'cards',{id,deckId:'d',noteId:'n',generation:'g',phase:'new'});await carga();await sync.applyPending();}};}
test('un dispositivo nuevo sin el mazo se queda con lo más nuevo al instalarlo',async t=>{const {srv,A}=await conFotoAntigua(t);A.sync.stop();
  const B=await sinMazo(srv,'B');t.after(()=>B.sync.stop());await B.sync.start();await espera();await B.instala();
  assert.equal(B.tarjeta('a').nominalInterval,5);assert.equal(B.tarjeta('a').lastAnsweredAt,T+864e5);});
test('un pendiente más nuevo que quedó sin aplicar se aplica al empezar, y uno más viejo nunca pisa',async t=>{const {srv,A}=await conFotoAntigua(t);A.sync.stop();
  const B=await sinMazo(srv,'B');t.after(()=>B.sync.stop());await B.sync.start();await espera();B.sync.stop();
  const nuevo=(await getOne(B.db,'settings','syncPending')).value.a,viejo={s:{p:'review',ni:3,la:(T).toString(36)},m:1};
  await putOne(B.db,'settings',{key:'syncPending',value:{a:viejo}});await B.instala();assert.equal(B.tarjeta('a').nominalInterval,3);   // se quedó con la foto
  await putOne(B.db,'settings',{key:'syncPending',value:{a:nuevo}});
  const C=createSync({getDb:()=>B.db,ctx:{fs:srv.fs,db:{},pid:'p'},deviceId:'B',getCache:()=>B.cache(),onRemote:B.carga});t.after(()=>C.stop());
  await C.start();await espera();await B.carga();assert.equal(B.tarjeta('a').nominalInterval,5);
  await putOne(B.db,'settings',{key:'syncPending',value:{a:viejo}});await C.applyPending();await B.carga();assert.equal(B.tarjeta('a').nominalInterval,5);});

// 18/12: los envíos se recogen en la foto a los 2 días (antes 14). Un dispositivo que llevaba más sin abrirse se pone al día con la
// foto, sin perder lo que estudió sin conexión.
test('tras recoger los envíos en la foto, un dispositivo atrasado se pone al día sin perder lo suyo',async t=>{const {srv,A}=await conFotoAntigua(t);
  const B=await dispositivo(srv,'B');t.after(()=>B.sync.stop());await B.sync.start();await espera();B.sync.stop();assert.equal(B.tarjeta('a').nominalInterval,5);
  await B.estudia('b',T+5*864e5,8);                                          // sin conexión
  await A.estudia('a',T+6*864e5,9);await A.envia();await espera();
  globalThis.__mkKeepLogMs=1;t.after(()=>{delete globalThis.__mkKeepLogMs;});await espera();await A.sync.compact();
  assert.equal(srv.fs.getDocs?(await srv.fs.getDocs(srv.fs.query('monkey/p/log'))).size:0,0);   // la foto lo recoge todo
  const B2=createSync({getDb:()=>B.db,ctx:{fs:srv.fs,db:{},pid:'p'},deviceId:'B',getCache:B.ver,onRemote:B.carga});t.after(()=>B2.stop());
  await B2.start();await espera();await B2.flushNow();await espera();await B.carga();
  assert.equal(B.tarjeta('a').nominalInterval,9);assert.equal(B.tarjeta('b').nominalInterval,8);assert.ok(!B.tarjeta('a').conflict&&!B.tarjeta('b').conflict);
  await A.sync.resync();await espera();assert.equal(A.tarjeta('b').nominalInterval,8);});
test('deshacer en otro dispositivo gana aunque aquí haya una fecha recolocada sin enviar (18/12)',async t=>{const {srv,A}=await conFotoAntigua(t);
  await A.estudia('a',T+3*864e5,6);await A.envia();A.sync.pause();await recoloca(A,'a','2026-12-28');
  const a=await getOne(A.db,'cards','a');await putOne(A.db,'cards',{...a,updatedAt:Date.now()-1000});await A.carga();
  await manda(srv,{p:'review',ni:5,la:(T+864e5).toString(36),dh:(T+3*864e5).toString(36),h:'g0'});await A.sync.start();await espera();
  assert.equal(A.tarjeta('a').nominalInterval,5,'vuelve a como estaba: la respuesta de aquí ya se había enviado');});
test('con la misma respuesta gana el cambio hecho más tarde, no el enviado más tarde (como el «mod» de Anki)',async t=>{const {srv,A}=await conFotoAntigua(t);A.sync.pause();
  await recoloca(A,'a','2026-12-28');const a=await getOne(A.db,'cards','a'),la=a.lastAnsweredAt.toString(36);await putOne(A.db,'cards',{...a,updatedAt:Date.now()});await A.carga();
  await manda(srv,{p:'review',ni:5,dd:'2026-12-22',la,ut:(Date.now()-6e5).toString(36)},Date.now()+5);   // enviado ahora, pero cambiado hace 10 min
  await A.sync.start();await espera();assert.equal(A.tarjeta('a').dueDay,'2026-12-28');
  await manda(srv,{p:'review',ni:5,dd:'2026-12-23',la,ut:(Date.now()+6e5).toString(36)},Date.now()+10);await espera();assert.equal(A.tarjeta('a').dueDay,'2026-12-23');});
test('mazos y notas: si los dos los cambian, gana el cambio hecho más tarde (como Anki)',async t=>{const {srv,A}=await conFotoAntigua(t);A.sync.pause();
  await putOne(A.db,'decks',{id:'d',name:'Aquí, más tarde',updatedAt:Date.now()});await A.carga();
  await srv.fs.setDoc(srv.fs.doc({},'monkey','p','log','mazo'),{dev:'B',t:srv.fs.serverTimestamp(),e:{'d:d':{s:{name:'Allí, antes',updatedAt:Date.now()-6e5},m:Date.now()+5}}});
  await A.sync.start();await espera();assert.equal(A.ver().decks[0].name,'Aquí, más tarde');
  await srv.fs.setDoc(srv.fs.doc({},'monkey','p','log','mazo2'),{dev:'B',t:srv.fs.serverTimestamp(),e:{'d:d':{s:{name:'Allí, después',updatedAt:Date.now()+6e5},m:Date.now()+10}}});
  await espera();assert.equal(A.ver().decks[0].name,'Allí, después');});
test('mazos: borrar gana a editar, como en Anki',async t=>{const {srv,A}=await conFotoAntigua(t);A.sync.pause();
  await putOne(A.db,'decks',{id:'d',name:'Editado aquí',updatedAt:Date.now()+6e5});await A.carga();
  await srv.fs.setDoc(srv.fs.doc({},'monkey','p','log','borra-d'),{dev:'B',t:srv.fs.serverTimestamp(),e:{'d:d':{s:{name:'Mazo',deletedAt:Date.now(),updatedAt:Date.now()},m:Date.now()+5}}});
  await A.sync.start();await espera();await A.carga();assert.ok(A.ver().decks.find(d=>d.id==='d')?.deletedAt,'el borrado del otro se aplica aunque aquí se editara más tarde');});
