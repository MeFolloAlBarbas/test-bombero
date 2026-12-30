// Sincronización de Monkey con la nube de Cloudflare (18/12): el cliente de verdad (monkey/sync.js) contra el servidor de verdad
// (servidor/src/monkey.js) sobre SQLite, y Firestore simulado para el paso desde Firebase.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSync,historialPorDias} from '../monkey/sync.js';
import {getAll,getOne,putOne} from '../monkey/storage.js';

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
async function dispositivo(srv,deviceId,nube=null,instalado=true){const db=crearDb();let cache;
  const carga=async()=>{cache={cards:await getAll(db,'cards'),decks:await getAll(db,'decks'),notes:await getAll(db,'notes'),daily:[],settings:(await getOne(db,'settings','config'))?.value||{},driveFiles:{}};};
  await putOne(db,'settings',{key:'config',value:{maxInterval:16}});await putOne(db,'decks',{id:'d',name:'Mazo'});await putOne(db,'notes',{id:'n',generation:'g',localContentOverride:true,fields:{Front:'antiguo'}});
  if(instalado)for(const id of ['a','b','c'])await putOne(db,'cards',{id,deckId:'d',noteId:'n',generation:'g',phase:'new'});await carga();
  const sync=createSync({getDb:()=>db,ctx:{fs:srv?.fs,db:{},pid:'p',...(nube?{nube}:{})},deviceId,getCache:()=>cache,onRemote:carga,reload:carga});
  return {db,fs:srv?.fs,sync,async instala(){for(const id of ['a','b','c'])if(!await getOne(db,'cards',id))await putOne(db,'cards',{id,deckId:'d',noteId:'n',generation:'g',phase:'new'});await carga();await sync.applyPending();},carga,ver:()=>cache,tarjeta:id=>cache.cards.find(c=>c.id===id),
    async estudia(id,t,ni){await putOne(db,'cards',{...await getOne(db,'cards',id),phase:'review',nominalInterval:ni,lastAnsweredAt:t,recentHistory:[{grade:'good',score:1,answeredAt:t-5e7+321},{grade:'good',score:1,answeredAt:t}]});await carga();},
    async cambia(){await putOne(db,'settings',{key:'config',value:{maxInterval:30,globalNewLimit:20}});await putOne(db,'notes',{id:'n',generation:'g',localContentOverride:true,fields:{Front:'corregido'}});await putOne(db,'decks',{id:'d',name:'Renombrado'});await carga();},
    async envia(){await sync.flushNow();await espera();}};}
const T=1790000000000;
async function conFotoAntigua(t){const srv=crearServidor(),A=await dispositivo(srv,'A');t.after(()=>A.sync.stop());
  await A.estudia('a',T,3);await A.sync.start();await espera();await A.envia();      // primera foto del servidor
  await A.estudia('a',T+864e5,5);await A.cambia();await A.envia();return {srv,A};}
import {DatabaseSync} from 'node:sqlite';import fsn from 'node:fs';import srvCF from '../servidor/src/index.js';
// D1 sobre SQLite y sesión de Firebase firmada (como en tests/monkey-servidor.test.js).
function d1(){const sq=new DatabaseSync(':memory:');sq.exec(fsn.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
  const st=(sql,a=[])=>({bind:(...b)=>st(sql,b),_sql:sql,_a:a,first:async()=>sq.prepare(sql).all(...a)[0]??null,all:async()=>({results:sq.prepare(sql).all(...a)}),run:async()=>{sq.prepare(sql).run(...a);return {}}});
  return {sq,DB:{prepare:sql=>st(sql),batch:async L=>{sq.exec('BEGIN');try{const out=L.map(s=>({results:sq.prepare(s._sql).all(...s._a)}));sq.exec('COMMIT');return out}catch(e){sq.exec('ROLLBACK');throw e}}}};}
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid){const ahora=Date.now(),t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:ahora/1000-10,exp:ahora/1000+3600}));
  return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
const FB={'devices/uA':{pid:'p',key:'k'},'devices/uB':{pid:'p',key:'k'},'devices/uC':{pid:'p',key:'k'},'perfiles/k':{pid:'p',nombre:'Pedro'}};
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
// Lo mismo que window.MonkeyNube en index.html: añade yo y la sesión, y da error con el texto del servidor.
const nubeDe=(env,uid,cuenta={n:0})=>async(ruta,datos)=>{cuenta.n++;const h={authorization:'Bearer '+await sesion(uid)};
  const r=await srvCF.fetch(datos?new Request('https://x/monkey'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:'p',...datos})}):new Request('https://x/monkey'+ruta+(ruta.includes('?')?'&':'?')+'yo=p',{headers:h}),env,{},()=>Date.now());
  const j=await r.json();if(!r.ok)throw new Error(j.error);return j;};

test('paso a la nube: el primero sube lo de Firebase y lo suyo; otro dispositivo sin el mazo lo recibe todo al instalarlo',async t=>{const {srv,A}=await conFotoAntigua(t);   // en Firebase: a con ni 5 (foto vieja ni 3)
  await A.estudia('b',T+2*864e5,7);   // b: solo aquí, sin enviar
  A.sync.stop();const env={DB:d1().DB};
  const A2=createSync({getDb:()=>A.db,ctx:{fs:srv.fs,db:{},pid:'p',nube:nubeDe(env,'uA')},deviceId:'A',getCache:A.ver,onRemote:A.carga,reload:A.carga});t.after(()=>A2.stop());
  await A2.start();await espera();
  const B=await dispositivo(null,'B',nubeDe(env,'uB'),false);t.after(()=>B.sync.stop());await B.sync.start();await espera();await B.instala();
  assert.equal(B.tarjeta('a').nominalInterval,5,'lo de Firebase');assert.equal(B.tarjeta('b').nominalInterval,7,'lo que solo estaba en A');
  assert.equal(B.ver().settings.maxInterval,30,'ajustes');assert.equal(B.ver().notes[0]?.fields?.Front,'corregido','notas');});

test('en la nube, lo que estudia uno le llega al otro al preguntar; nada de escuchas',async t=>{const env={DB:d1().DB},cuenta={n:0};
  const A=await dispositivo(null,'A',nubeDe(env,'uA',cuenta)),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await A.sync.start();await B.sync.start();await espera();
  await A.estudia('c',T+864e5,4);await A.envia();
  await B.sync.resume();await espera();await B.carga();assert.equal(B.tarjeta('c').nominalInterval,4);
  await B.estudia('a',T+2*864e5,6);await B.envia();await A.sync.resume();await espera();await A.carga();assert.equal(A.tarjeta('a').nominalInterval,6);
  const antes=cuenta.n;await espera();await espera();assert.equal(cuenta.n,antes,'parado: no pregunta solo (salvo cada 3 min)');});

test('en la nube: sincronizar ahora y volver a como estaba funcionan igual',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await A.sync.start();await B.sync.start();await espera();
  await A.estudia('a',T,3);await A.envia();const corte=Date.now();await new Promise(r=>setTimeout(r,5));
  await A.estudia('a',T+864e5,9);await A.envia();
  await B.sync.resync();await B.carga();assert.equal(B.tarjeta('a').nominalInterval,9);
  assert.equal(await A.sync.volverA(corte),1);await A.carga();assert.equal(A.tarjeta('a').nominalInterval,3);
  await B.sync.resync();await B.carga();assert.equal(B.tarjeta('a').nominalInterval,3);});

test('en la nube: una tarjeta que otro deja «nueva» sin responderla no borra lo estudiado, y el otro lo recupera',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await A.sync.start();await B.sync.start();await espera();
  await A.estudia('a',T,5);await A.envia();await B.sync.resync();await B.carga();assert.equal(B.tarjeta('a').phase,'review');
  // B la deja nueva conservando la última respuesta (lo que pasó el 18/12 con 1.150 tarjetas de Pedro) y lo envía.
  await putOne(B.db,'cards',{...await getOne(B.db,'cards','a'),phase:'new',nominalInterval:0,recentHistory:[]});await B.carga();await B.envia();
  await A.sync.resync();await A.carga();assert.deepEqual([A.tarjeta('a').phase,A.tarjeta('a').nominalInterval],['review',5],'A no lo pierde');
  await A.envia();await B.sync.resync();await B.carga();assert.deepEqual([B.tarjeta('a').phase,B.tarjeta('a').nominalInterval],['review',5],'B lo recupera');});

test('el historial completo viaja por días, sin mezclarse con lo de aquí, y deshacer un día también llega',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await A.sync.start();await B.sync.start();await espera();
  const rev=(id,t,grade)=>({id,operationId:'A:'+id,cardId:'a',grade,toPhase:'review',answeredAt:t,intervalMs:864e5,dueDay:'2026-09-20'});
  const pon=L=>Object.assign(A.ver(),{reviews:L,historialCompleto:true});
  pon([rev('1',T,'good'),rev('2',T+6e5,'again'),{id:'anki',source:'anki',cardId:'a',answeredAt:T}]);await A.envia();
  await B.sync.resume();await espera();
  const h=(await getOne(B.db,'settings','syncHistorial'))?.value||{},[k]=Object.keys(h);
  assert.equal(Object.keys(h).length,1,'un solo día, una sola fila');assert.match(k,/\|A$/);
  assert.deepEqual(h[k].map(x=>[x[0],parseInt(x[1],36),x[2]]),[['a',T,'g'],['a',T+6e5,'a']],'solo las de Monkey, en orden');
  pon([]);await A.envia();await B.sync.resume();await espera();
  assert.deepEqual((await getOne(B.db,'settings','syncHistorial'))?.value,{},'deshecho en A, desaparece en B');
  pon([rev('3',T,'good')]);A.ver().historialCompleto=false;await A.envia();assert.ok(!Object.keys((await getOne(B.db,'settings','syncHistorial'))?.value||{}).length,'a medio cargar no se envía');});

test('una tarjeta que falta un momento en un dispositivo (p. ej., reimportando su mazo) no vuelve a «nueva» en los demás',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await A.sync.start();await B.sync.start();await espera();
  await A.estudia('a',T,7);await A.envia();await B.sync.resume();await espera();await B.carga();assert.equal(B.tarjeta('a').nominalInterval,7);
  A.ver().cards=A.ver().cards.filter(c=>c.id!=='a');await A.envia();   // la tarjeta no está en memoria mientras se reimporta
  await B.sync.resume();await espera();await B.carga();assert.equal(B.tarjeta('a').phase,'review','no se ha reiniciado');assert.equal(B.tarjeta('a').nominalInterval,7);
  // Y un envío vacío de una versión anterior tampoco borra lo estudiado: B vuelve a enviar lo suyo.
  await nubeDe(env,'uC')('/envio',{dev:'C',e:{'c:a':{s:{},m:Date.now()+5}}});await B.sync.resume();await espera();await B.carga();assert.equal(B.tarjeta('a').phase,'review');});

test('si tras sincronizar la nube tiene estudiadas que aquí salen nuevas, se detecta y se recuperan (como la comprobación de Anki)',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await A.sync.start();await B.sync.start();await espera();
  await A.estudia('a',T,7);await A.envia();await B.sync.resume();await espera();await B.carga();
  assert.equal((await B.sync.resync()).faltan,0,'todo cuadra');
  // Se estropea B por dentro (como el 18/12): la tarjeta sale nueva y B cree que ya está al día.
  const {hash}=await import('../monkey/sync.js');B.sync.stop();
  await putOne(B.db,'cards',{id:'a',deckId:'d',noteId:'n',generation:'g',phase:'new'});const meta=await getOne(B.db,'settings','syncMeta');
  meta.value.h['c:a']=hash('{}');meta.value.m['c:a']=Date.now()+864e5;await putOne(B.db,'settings',meta);await B.carga();
  const B2=createSync({getDb:()=>B.db,ctx:{pid:'p',db:{},nube:nubeDe(env,'uB')},deviceId:'B',getCache:B.ver,onRemote:B.carga,reload:B.carga});t.after(()=>B2.stop());
  await B2.start();await espera();assert.equal(B.tarjeta('a').phase,'new');
  assert.equal((await B2.resync()).faltan,1);assert.equal(await B2.recuperar(),1);await B.carga();
  assert.equal(B.tarjeta('a').nominalInterval,7,'recuperada de la nube');assert.equal((await B2.resync()).faltan,0);});

test('la demo es un simulacro: sus tarjetas y respuestas no se envían',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await A.sync.start();await B.sync.start();await espera();
  await putOne(A.db,'cards',{...await getOne(A.db,'cards','c'),collectionId:'demo'});await A.estudia('c',T,4);
  Object.assign(A.ver(),{demo:'demo',historialCompleto:true,reviews:[{id:'1',operationId:'A:1',cardId:'c',grade:'good',answeredAt:T}]});await A.envia();
  await B.sync.resume();await espera();await B.carga();assert.equal(B.tarjeta('c').phase,'new');
  assert.ok(!Object.keys((await getOne(B.db,'settings','syncHistorial'))?.value||{}).length,'ni su historial');});

test('extensiones: una unión que falta en lo que llega no se pierde y se reenvía; separarla sí viaja',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await putOne(A.db,'decks',{id:'e',name:'Extensión de Mazo'});await putOne(B.db,'decks',{id:'e',name:'Extensión de Mazo'});await A.carga();await B.carga();
  await A.sync.start();await B.sync.start();await espera();
  await putOne(A.db,'decks',{id:'e',name:'Extensión de Mazo',extOf:'d',extOn:true,localContentOverride:true,updatedAt:Date.now()});await A.carga();   // unida en A
  await putOne(B.db,'decks',{id:'e',name:'Extensión de mazo'});await B.carga();await B.envia();   // B manda su versión sin la unión, más tarde
  await A.sync.resume();await espera();await A.carga();assert.equal(A.ver().decks.find(d=>d.id==='e').extOf,'d','A no la pierde');
  await A.envia();await B.sync.resume();await espera();await B.carga();const e=B.ver().decks.find(d=>d.id==='e');
  assert.equal(e.extOf,'d','B la recibe');assert.equal(e.extOn,true);
  await putOne(A.db,'decks',{...A.ver().decks.find(d=>d.id==='e'),extOf:null,extOn:null,extSuelta:Date.now()+5,updatedAt:Date.now()+5});await A.carga();await A.envia();
  await B.sync.resume();await espera();await B.carga();assert.ok(!B.ver().decks.find(d=>d.id==='e').extOf,'separada en A, se separa en B');});

test('en la nube, un envío grande (p. ej., todo tras una versión nueva) va en trozos de ≤ 100 KB',async t=>{const env={DB:d1().DB},tam=[];
  const base=nubeDe(env,'uA'),A=await dispositivo(null,'A',async(ruta,datos)=>{if(ruta==='/envio')tam.push(JSON.stringify(datos).length);return base(ruta,datos);});t.after(()=>A.sync.stop());
  await A.sync.start();await espera();
  for(let i=0;i<900;i++)await putOne(A.db,'cards',{id:'x'+i,deckId:'d',noteId:'n',generation:'g',phase:'review',nominalInterval:5,lastAnsweredAt:T+i,updatedAt:T+i,recentHistory:Array.from({length:10},(_,j)=>({grade:'good',answeredAt:T+i-j*1e6}))});
  await A.carga();tam.length=0;await A.envia();
  assert.ok(tam.length>1,'en varios envíos');assert.ok(Math.max(...tam)<=110_000,Math.max(...tam));
  const B=await dispositivo(null,'B',nubeDe(env,'uB'),false);t.after(()=>B.sync.stop());await B.sync.start();await espera();
  assert.equal(Object.keys((await getOne(B.db,'settings','syncPending'))?.value||{}).filter(k=>k.startsWith('x')).length,900,'llegan todas');});

test('en la nube ya no se escribe en Firestore',async t=>{const env={DB:d1().DB},srv=crearServidor();let escritos=0;
  const set=srv.fs.setDoc;srv.fs.setDoc=(p,d)=>{escritos++;return set(p,d);};
  const A=await dispositivo(srv,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await A.sync.start();await B.sync.start();await espera();await A.estudia('a',T,6);await A.envia();
  await B.sync.resume();await espera();await B.carga();assert.equal(B.tarjeta('a').nominalInterval,6,'llega por la nube');assert.equal(escritos,0);});

test('«Sincronizar ahora» reenvía la unión de una extensión que la nube no tiene aunque aquí se diera por enviada (19/12)',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await putOne(B.db,'decks',{id:'e',name:'Extensión de Mazo'});await B.carga();await A.sync.start();await B.sync.start();await espera();
  // A la tiene unida y cree que ya la envió (se fue a Firestore), pero la nube no la tiene.
  await putOne(A.db,'decks',{id:'e',name:'Extensión de Mazo',extOf:'d',extOn:true,localContentOverride:true});await A.carga();
  const {hash,deckState}=await import('../monkey/sync.js'),meta=await getOne(A.db,'settings','syncMeta');A.sync.stop();
  meta.value.h['d:e']=hash(JSON.stringify(deckState(A.ver().decks.find(d=>d.id==='e'))));await putOne(A.db,'settings',meta);
  const A2=createSync({getDb:()=>A.db,ctx:{pid:'p',db:{},nube:nubeDe(env,'uA')},deviceId:'A',getCache:A.ver,onRemote:A.carga,reload:A.carga});t.after(()=>A2.stop());
  await A2.start();await espera();assert.equal((await A2.resync()).sinUnion,1);
  await B.sync.resume();await espera();await B.carga();assert.equal(B.ver().decks.find(d=>d.id==='e').extOf,'d','B la recibe');});

test('sincronización completa, como la de Anki: subir hace que la nube sea lo de aquí, y bajar que aquí sea lo de la nube',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await A.sync.start();await B.sync.start();await espera();
  await A.estudia('a',T,7);await A.envia();await B.sync.resume();await espera();await B.carga();
  // B se ha desordenado: «a» le sale nueva sin saber por qué y «b» estudiada solo aquí. Bajar lo de la nube lo deja como en A.
  await putOne(B.db,'cards',{id:'a',deckId:'d',noteId:'n',generation:'g',phase:'new'});await B.estudia('b',T,3);B.sync.pause();await B.carga();
  await B.sync.completa('bajar');await B.carga();
  assert.equal(B.tarjeta('a').nominalInterval,7,'«a», la de la nube');assert.equal(B.tarjeta('b').phase,'new','«b», nueva como en la nube');
  // Subir desde A, que ahora tiene «a» estudiada de otra forma: la nube y B pasan a tener lo de A.
  await A.estudia('a',T+864e5,11);A.sync.pause();await A.carga();await A.sync.completa('subir');
  await B.sync.resume();await espera();await B.carga();assert.equal(B.tarjeta('a').nominalInterval,11);});

test('en la nube, lo estudiado sale a los 20 s de la última respuesta y, sin parar, a los 5 minutos; al volver se mira solo si hace rato (22/12)',async t=>{const env={DB:d1().DB},cuenta={n:0};
  const A=await dispositivo(null,'A',nubeDe(env,'uA',cuenta));t.after(()=>A.sync.stop());await A.sync.start();await espera();await A.envia();
  assert.equal(await A.sync.mirar(),undefined);const n=cuenta.n;assert.equal(A.sync.mirar(60_000),null,'acaba de mirar');assert.equal(cuenta.n,n);
  const esperas=[],st=globalThis.setTimeout,ya=Date.now;let ahora=ya();globalThis.setTimeout=(f,ms)=>{esperas.push(ms);return st(()=>{},0);};Date.now=()=>ahora;
  try{A.sync.schedule();for(let i=0;i<14;i++){ahora+=21_000;A.sync.schedule();}}finally{globalThis.setTimeout=st;Date.now=ya;}
  assert.equal(esperas[0],20_000);assert.ok(esperas.at(-1)<=6_000,'sin parar de estudiar también acaba saliendo: '+esperas.at(-1));});

// El envío de los 20 s repasa las tarjetas a trozos para no parar la pantalla (22/12). «lento»: cada tarjeta hace una pausa.
async function lento(f){const n=performance.now;let t=0;performance.now=()=>t+=20;try{return await f();}finally{performance.now=n;}}
test('envío a trozos: lo que llega de otro dispositivo a mitad del repaso no se pisa con lo viejo',async t=>{const env={DB:d1().DB};
  const enviado=[],nA=nubeDe(env,'uA'),A=await dispositivo(null,'A',(r,d)=>{if(r==='/envio')enviado.push(...Object.keys(d.e));return nA(r,d);}),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  await A.sync.start();await B.sync.start();await espera();await A.estudia('a',T,3);await A.envia();await B.sync.resume();await espera();await B.carga();
  await B.estudia('a',T+864e5,9);await B.envia();await A.estudia('b',T,5);
  enviado.length=0;const st=globalThis.setTimeout;let llega=null,n=0;   // en la primera pausa entra lo de B; el repaso no sigue hasta que está puesto
  globalThis.setTimeout=(f,ms)=>{if(ms===0&&!llega){n++;llega=A.sync.resume().then(()=>f());return 0;}return st(f,ms);};
  try{await lento(()=>A.sync.flush(true,true));}finally{globalThis.setTimeout=st;}
  assert.equal(n,1,'ha hecho pausas');assert.ok(enviado.includes('c:b'));assert.ok(!enviado.includes('c:a'),'la de B no se envía con lo viejo de aquí');assert.equal(A.tarjeta('a').nominalInterval,9);await A.envia();
  await B.sync.resume();await espera();await B.carga();assert.equal(B.tarjeta('a').nominalInterval,9,'B conserva la suya');assert.equal(B.tarjeta('b').nominalInterval,5,'y recibe lo de A');});
test('envío a trozos: al cerrar la página se acaba de un tirón, sin esperar a las pausas',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA'));t.after(()=>A.sync.stop());await A.sync.start();await espera();await A.envia();await A.estudia('a',T,4);
  const st=globalThis.setTimeout;globalThis.setTimeout=(f,ms)=>ms===0?0:st(f,ms);   // las pausas no vuelven nunca, como al cerrar
  try{await lento(async()=>{const x=A.sync.flush(true,true);await new Promise(setImmediate);await Promise.all([x,A.sync.flushNow()]);});}finally{globalThis.setTimeout=st;}
  const B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>B.sync.stop());await B.sync.start();await espera();await B.carga();assert.equal(B.tarjeta('a').nominalInterval,4);});
test('el historial por días, sumando lo nuevo, queda igual que rehecho entero',()=>{const r=i=>({operationId:'o'+i,cardId:'c'+i%5,answeredAt:T+i*36e5,grade:'good',toPhase:'review',fromPhase:'new',intervalMs:864e5}),L=Array.from({length:60},(_,i)=>r(i)),c={reviews:L,settings:{}};
  historialPorDias(c,'A');for(let i=60;i<90;i++){L.push(r(i));historialPorDias(c,'A');}
  assert.deepEqual(historialPorDias(c,'A'),historialPorDias({...c,reviews:[...L]},'A'));
  const antes=historialPorDias(c,'A');c.reviews=L.slice(0,-1);assert.notDeepEqual(historialPorDias(c,'A'),antes,'al deshacer se rehace');});

test('los días de estudio: el cambio más reciente gana y llega al otro, aunque el otro envíe antes sus ajustes viejos (23/12: el domingo de descanso volvía solo)',async t=>{const env={DB:d1().DB},S=d=>d.ver().settings,todos={0:1,1:1,2:1,3:1,4:1,5:1,6:1},libre={...todos,0:0};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),B=await dispositivo(null,'B',nubeDe(env,'uB'));t.after(()=>{A.sync.stop();B.sync.stop();});
  const pon=async(d,x)=>{await putOne(d.db,'settings',{key:'config',value:{...S(d),...x}});await d.carga();},trae=async d=>{await d.sync.resume();await espera();await d.carga();};
  await pon(A,{week:todos});await A.sync.start();await B.sync.start();await espera();await A.envia();await trae(B);assert.deepEqual(S(B).week,todos);
  await pon(A,{week:libre,weekAt:T});                    // el ordenador pone el domingo libre y aún no lo ha enviado
  await pon(B,{maxInterval:30});await B.envia();         // el móvil envía otro ajuste, con la semana de antes
  await trae(A);assert.equal(S(A).week[0],0,'aquí se queda');assert.equal(S(A).maxInterval,30,'lo demás sí llega');
  await A.envia();await trae(B);assert.equal(S(B).week[0],0,'y llega al otro');
  await pon(B,{week:todos,weekAt:T+1});await B.envia();await trae(A);assert.equal(S(A).week[0],1,'un cambio posterior en el otro sí manda');});

// Paso de todos (23/12): el segundo dispositivo tenía la web abierta y siguió enviando a Firebase después de que el primero pasara la cuenta.
test('lo que un dispositivo envió a Firebase después de pasar la cuenta a la nube llega a los demás al pasarse él',async t=>{const {srv,A}=await conFotoAntigua(t),env={DB:d1().DB};
  const B=await dispositivo(srv,'B');await B.sync.start();await espera();A.sync.stop();
  const A2=createSync({getDb:()=>A.db,ctx:{fs:srv.fs,db:{},pid:'p',nube:nubeDe(env,'uA')},deviceId:'A',getCache:A.ver,onRemote:A.carga,reload:A.carga});t.after(()=>A2.stop());
  await A2.start();await espera();
  await B.estudia('c',T+3*864e5,9);await B.envia();B.sync.stop();   // aún en Firebase: B lo da por enviado
  const B2=createSync({getDb:()=>B.db,ctx:{fs:srv.fs,db:{},pid:'p',nube:nubeDe(env,'uB')},deviceId:'B',getCache:B.ver,onRemote:B.carga,reload:B.carga});t.after(()=>B2.stop());
  await B2.start();await B2.flushNow();await espera();await A2.resume();await espera();await A.carga();
  assert.equal(A.tarjeta('c').nominalInterval,9,'lo estudiado en B llega a A');assert.equal(B.tarjeta('a').nominalInterval,5);});

test('si al pasar a la nube no se puede leer lo de Firebase, no se da por pasada: se reintenta',async t=>{const {srv,A}=await conFotoAntigua(t),env={DB:d1().DB};A.sync.stop();
  const lee=srv.fs.getDocs;srv.fs.getDocs=async()=>{throw new Error('sin red');};const estados=[];
  const A2=createSync({getDb:()=>A.db,ctx:{fs:srv.fs,db:{},pid:'p',nube:nubeDe(env,'uA')},deviceId:'A',getCache:A.ver,onRemote:A.carga,reload:A.carga,onStatus:s=>estados.push(s)});t.after(()=>A2.stop());
  await A2.start();assert.ok(estados.includes('error'));assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM mk_envios').first()).n,0,'nada a medias');
  srv.fs.getDocs=lee;await A2.start();await espera();assert.ok((await env.DB.prepare('SELECT COUNT(*) AS n FROM mk_envios').first()).n>0);});

test('al volver sin red todavía, se insiste solo a los 3 y a los 12 s, sin tocar nada (30/12)',async t=>{const env={DB:d1().DB};
  const A=await dispositivo(null,'A',nubeDe(env,'uA')),nube=nubeDe(env,'uB');let falla=0;const B=await dispositivo(null,'B',(...x)=>falla-->0?Promise.reject(new Error('sin red')):nube(...x));
  for(const d of [A,B]){t.after(()=>d.sync.stop());await d.sync.start();await espera();}
  await B.sync.flushNow();B.sync.pause();await A.estudia('a',T,7);await A.envia();
  const esperas=[],st=globalThis.setTimeout;globalThis.setTimeout=(f,ms,...r)=>{if(ms>=3000&&ms<=12000){esperas.push(ms);ms=0;}return st(f,ms,...r);};
  try{falla=2;await B.sync.resume();for(let i=0;i<4;i++)await espera();}finally{globalThis.setTimeout=st;}
  assert.deepEqual(esperas,[3000,12000]);await B.carga();assert.equal(B.tarjeta('a').nominalInterval,7);});
