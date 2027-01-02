// Pestaña Test: reglas (test-reglas.js), servidor (servidor/src/test.js, con SQLite real y Firebase simulado) y sus puntos para la carta.
import {baseDatos,firma,jwk} from './servidor-prueba.js';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import '../progreso.js';import '../cartas.js';
import srv from '../servidor/src/index.js';import {TOPE,TOPE_RAP,TEXTO_LIMITE,NUEVAS_SEMANA} from '../servidor/src/test.js';import {TEMA,RAP} from '../servidor/src/demo.js';
import {EXAMENES,BLOQUES,TEMAS,EN_ESPERA,CUANTAS,temaDe,reservada,cola,elegir,corregir,puntua,flojos,duelo,duResponde,duTanda,duExtra} from '../test-reglas.js';

test('el reparto suma 90 y lleva todos los temas del banco',()=>{
  assert.equal(Object.values(BLOQUES).flatMap(b=>Object.values(b)).reduce((a,x)=>a+x),90);assert.equal(new Set(TEMAS).size,TEMAS.length);
  const banco=[...fs.readFileSync(new URL('../temas.js',import.meta.url),'utf8').matchAll(/\['([^']+)', (?:LEY|CTE|BOM|EDI)(?:, '([^']+)')?\]/g)].map(m=>m[2]||m[1]);
  assert.ok(banco.length>30);for(const t of banco)assert.notEqual(TEMAS.includes(temaDe(t)),EN_ESPERA.includes(t),t);
  assert.equal(temaDe('Trabajos en altura','Bloque II - Tema 24 - Seguridad en trabajos verticales (NTP del INSST)'),'Trabajos verticales (NTP)');assert.equal(temaDe('Síntomas clínicos','Bloque II - Tema 28 - Atención inicial al paciente politraumatizado'),'Politraumatizado');
  assert.equal(temaDe('Atención sanitaria','Bloque II - Tema 27 - Urgencias cardiocirculatorias, respiratorias y otras'),'Urgencias');assert.equal(temaDe('Atención sanitaria','Bloque II - Tema 27 - Soporte vital básico'),'Soporte vital básico');});
test('la reserva para Hoy acaba en la 8200; las especiales se guardan siempre (Pedro, 25/12/2026)',()=>{
  assert.deepEqual([8199,8198,8202,9003].map(id=>reservada({id})),[true,false,false,false]);assert.ok(reservada({id:9004,ex:1}));
});
test('bases del 18/12/2026: al menos una de cada tema y como mucho 18 del bloque I (80 % del bloque II)',()=>{
  for(const b of Object.values(BLOQUES))for(const t in b)assert.ok(b[t]>=1||t==='Estatuto CAM',t); // el Estatuto va en el epígrafe I-1 con la Constitución
  const {'Reglamento Bomberos':r,'Protección civil':p,...I}=BLOQUES['Legislación'];assert.ok(Object.values(I).reduce((a,x)=>a+x)<=18);});
test('orden: solo nuevas mientras queden, con una de cada cuatro del apartado de un fallo; después las falladas y, al final, las acertadas',()=>{
  const v={1:[0,5,0],2:[0,3,0],3:[1,9,9],4:[1,2,2]},c=cola([1,2,3,4,11,12,13,14,15],v,()=>.5);assert.deepEqual(c.slice(-4),[2,1,4,3]);assert.ok(c.slice(0,5).every(x=>x>10));
});
test('duelo: cinco al día, los repetidos primero; se pregunta al día siguiente; el segundo acierto, a la semana, cierra y fallar lo devuelve para mañana',()=>{
  const D={1:[0,1,10,0],2:[1,2,10,0],3:[0,1,9,0],4:[0,1,10,0],5:[0,1,10,0],6:[0,1,10,0],7:[0,1,11,0]};assert.deepEqual(duelo(D,10),{preg:[],leer:['2','3','1','4','5']});assert.equal(duelo(D,10,id=>id==='6'?9:0).leer[1],'6','luego, lo que más cae');
  const L={...D,2:[1,2,10,10],3:[0,1,9,10]};assert.deepEqual(duelo(L,10),{preg:[],leer:['1','4','5']});assert.deepEqual(duelo(L,11).preg,['2','3']);assert.equal(duelo(L,11).leer.length,5);
  assert.deepEqual(duResponde(L,2,22,0,true,11),{2:[1,2,18,11,1]});assert.deepEqual(duResponde(L,2,22,0,false,11),{2:null,22:[0,3,12,0]});assert.deepEqual(duResponde(L,2,2,0,false,11),{2:[0,3,12,0]});assert.deepEqual(duResponde(L,2,22,0,true,10),{},'el mismo día no');assert.deepEqual(duResponde(L,1,1,0,true,11),{},'sin leer, tampoco');
  const S={2:[1,2,18,11,1]};assert.deepEqual(duelo(S,17),{preg:[],leer:[]});assert.deepEqual(duelo(S,18).preg,['2']);assert.deepEqual(duResponde(S,2,22,0,true,17),{},'antes de la semana no cierra');assert.deepEqual(duResponde(S,2,22,0,true,18),{2:null});assert.deepEqual(duResponde(S,2,22,0,false,18),{2:null,22:[0,3,19,0]});
  // Las dos de más: fallos de otros días, leídos o no; los de hoy, solo en la demo. Lo acertado espera su semana.
  const E={1:[0,1,10,0],2:[0,3,9,0],3:[0,1,8,9],4:[0,1,16,9,1],5:[0,1,10,10]};assert.deepEqual(duExtra(E,10),['2','3']);assert.deepEqual(duExtra(E,10,()=>0,k=>k==='3'?1:0),['3','2'],'antes, los temas del test');assert.deepEqual(duExtra(E,10,()=>0,()=>1,true),['2','3','1']);
  assert.deepEqual(duResponde(E,2,2,0,true,10,true),{2:[0,3,17,10,1]},'en las de más vale sin leer');});
test('duelo: una tanda apunta un fallo por apartado y cierra los que se aciertan con otra pregunta',()=>{
  const ap=id=>Math.floor(id/10),D={10:[2,1,5,0],20:[1,1,5,6],30:[1,1,5,0]};
  assert.deepEqual(duTanda(D,[11,21,31,41,51,52],[0,0,null,1,0,2],[0,1,0,0,1,1],9,ap),{P:{10:[2,1,16,9,1],20:null,21:[0,2,9,0],41:[1,1,9,0],52:[2,1,9,0]},cerrados:[]});
  const S={10:[2,1,9,2,1]};assert.deepEqual(duTanda(S,[11],[0],[0],9,ap),{P:{10:null},cerrados:['10']},'el segundo acierto');assert.deepEqual(duTanda(S,[11],[0],[0],8,ap),{P:{},cerrados:[]},'antes de la semana, nada');
  assert.deepEqual(duTanda({},[11,12],[1,0],[0,0],9,ap),{P:{11:[1,1,9,0]},cerrados:[]},'fallada y acertada: cuenta el fallo');assert.deepEqual(duTanda({10:[2,1,5,0]},[10],[0],[0],9,ap).P,{10:[2,1,16,9,1]});});
test('duelo: lo dejado en blanco entra detrás de lo fallado y no tapa un fallo ni un acierto (Pedro, 2/1/2027)',()=>{
  const ap=id=>Math.floor(id/10);assert.deepEqual(duTanda({10:[2,1,5,0]},[11,21,31,32,41,42],[-1,-1,0,-1,-1,1],[0,0,0,0,0,0],9,ap).P,{21:[-1,1,9,0],42:[1,1,9,0]});
  const D={1:[-1,5,8,0],2:[0,1,8,0]};assert.deepEqual(duelo(D,9).leer,['2','1']);assert.deepEqual(duExtra(D,9),['2','1']);});
test('lo que acaba de salir va detrás de todo, lo último al final',()=>{
  const v={1:[0,5,0],2:[0,3,0],3:[1,2,2]};assert.deepEqual(cola([1,2,3,11,12],v,()=>.5,[12,1,12]).slice(-2),[1,12]);assert.equal(cola([1,2,3,11,12],v,()=>.5,[12,1,12]).length,5);});
test('tandas: 10 o 20 de un tema, 20 o 30 de varios, sin repetir; simulacro con el reparto y el orden del examen',()=>{
  assert.deepEqual([CUANTAS(1),CUANTAS(4)],[[10,20],[20,30]]);
  const porTema=new Map(TEMAS.map((t,i)=>[t,Array.from({length:40},(_,k)=>i*100+k)])),de=id=>TEMAS[Math.floor(id/100)];
  const r=elegir({tipo:'tema',temas:['ACS','NRBQ','EPI'],n:30,porTema});assert.equal(new Set(r).size,30);for(const t of ['ACS','NRBQ','EPI'])assert.equal(r.filter(x=>de(x)===t).length,10);
  const s=elegir({tipo:'sim',porTema});assert.equal(new Set(s).size,90);for(const b of Object.values(BLOQUES))for(const t in b)assert.equal(s.filter(x=>de(x)===t).length,b[t],t);
  assert.deepEqual(s.map(x=>TEMAS.indexOf(de(x))),s.map(x=>TEMAS.indexOf(de(x))).sort((a,b)=>a-b));
  porTema.set('ACS',[99999]);assert.equal(new Set(elegir({tipo:'sim',porTema})).size,90,'si a un tema le faltan, se completa');
  assert.equal(elegir({tipo:'tema',temas:['ACS'],n:20,porTema}).length,1,'no hay más: no se repite');});
test('niveles: como mucho un detalle de cada diez, nunca seguidos, y la tanda empieza y acaba con una clave (Pedro, 25/12/2026)',()=>{
  const porTema=new Map(TEMAS.map((t,i)=>[t,Array.from({length:60},(_,k)=>i*100+k+1)])),nivel=new Map([...porTema.values()].flat().flatMap(id=>id%3===0?[[id,'detalle']]:id%3===1?[[id,'clave']]:[])),d=id=>nivel.get(id)==='detalle';
  for(const [temas,n] of [[['ACS'],10],[['ACS'],20],[['ACS','NRBQ','EPI'],30],[TEMAS,20]])for(let k=0;k<20;k++){
    const r=elegir({tipo:'tema',temas,n,porTema,nivel});assert.equal(new Set(r).size,n);assert.equal(r.filter(d).length,n/10);assert.ok(!r.some((id,i)=>i&&d(id)&&d(r[i-1])),'dos detalles seguidos');assert.deepEqual([r[0],r.at(-1)].map(id=>nivel.get(id)),['clave','clave']);
    if(temas.length===3)for(const t of temas)assert.equal(r.filter(id=>porTema.get(t).includes(id)).length,10,t)}
  for(let k=0;k<20;k++){const s=elegir({tipo:'sim',porTema,nivel});assert.equal(new Set(s).size,90);assert.equal(s.filter(d).length,Object.values(BLOQUES).flatMap(b=>Object.values(b)).reduce((a,x)=>a+Math.floor(x/4),0))}
  // Un tema con una clave de cada diez: aun así, cada test corto lleva al menos dos mientras queden.
  const pocas=new Map(porTema.get('ACS').map((id,i)=>[id,i%10?i%3?'normal':'detalle':'clave']));for(let k=0;k<50;k++)assert.ok(elegir({tipo:'tema',temas:['ACS'],n:10,porTema,nivel:pocas}).filter(id=>pocas.get(id)==='clave').length>=2);
  // Sin nuevas importantes: las de detalle van alternadas con las falladas, y las acertadas al final.
  const L=porTema.get('ACS'),vistas=Object.fromEntries(L.filter(id=>!d(id)).map((id,i)=>[id,[i<5?0:1,3,i<5?0:3]])),r=elegir({tipo:'tema',temas:['ACS'],n:20,porTema,nivel,vistas});assert.equal(r.filter(d).length,15);assert.equal(r.filter(id=>vistas[id]?.[0]===0).length,5);
  assert.equal(elegir({tipo:'tema',temas:['ACS'],n:20,porTema:new Map([['ACS',L.filter(d)]]),nivel}).length,20,'solo quedan detalles');
});
test('el mismo dato preguntado de otra manera: al acabarse las nuevas del tema y antes que ninguna repetida (Pedro, 30/12/2026)',()=>{
  const ids=Array.from({length:40},(_,i)=>i+1),porTema=new Map(TEMAS.map((t,i)=>[t,t==='ACS'?ids:Array.from({length:60},(_,k)=>1000+i*100+k)])),nivel=new Map([...ids.filter(id=>id>30).map(id=>[id,'otra']),[29,'detalle'],[30,'detalle']]);
  const da=(vistas,n=10,x={})=>elegir({tipo:'tema',temas:['ACS'],n,porTema,nivel,vistas,...x}),visto=(...L)=>Object.fromEntries(L.flat().map((id,i)=>[id,[i%2,3,0]])),de=(a,b)=>ids.slice(a,b);
  for(let k=0;k<30;k++){
    assert.ok(da(visto(de(0,18))).every(id=>id<=30),'mientras queden nuevas, ninguna');
    const r=da(visto(de(0,25)));assert.deepEqual(de(25,30).filter(id=>!r.includes(id)),[],'primero, las 5 nuevas que quedan, también las de detalle');assert.equal(r.filter(id=>id>30).length,5,'y se completa con otras, no con falladas');
    assert.equal(da(visto(de(0,30))).filter(id=>id>30).length,10);assert.ok(da(visto(ids)).length===10,'acabadas también esas, se repasa todo');
    assert.ok(elegir({tipo:'sim',porTema,nivel}).every(id=>nivel.get(id)!=='otra'),'en un simulacro, tampoco mientras haya nuevas');
  }
});
test('nota como en el examen y descanso de tres semanas para volver a puntuar',()=>{
  assert.deepEqual(corregir([0,1,null,0],[0,0,0,0]),{ok:2,ko:1,bl:1,nota:4.17});assert.equal(corregir([1,1,1],[0,0,0]).nota,0,'nunca baja de cero');
  assert.ok(puntua(undefined,100));assert.ok(puntua([0,90,0],100));assert.ok(!puntua([0,99,90],100));assert.ok(puntua([1,79,79],100));});
test('puntos de la carta: por día y sin perder nada entre dispositivos',()=>{
  const {puntos}=globalThis.Cartas,p=t=>puntos({daily:{},stats:{},test:t},()=>null,()=>false);
  assert.equal(p({1:['2026-12-18',7,10]}),70);assert.equal(p({1:['2026-12-18',20,20],2:['2026-12-18',25,30]}),400+10+40);assert.equal(p({1:['2026-12-18',20,20],2:['2026-12-19',20,20]}),400);
  const f=globalThis.Progreso.fusionar,A={test:{1:['a',1,1]}},B={test:{2:['b',1,1]}};assert.deepEqual(f(A,B).test,f(B,A).test);assert.ok(!('test' in f({},{})));});

// ---- Servidor
const {sq,DB}=baseDatos();
const env={DB},AHORA=Date.UTC(2026,11,18,11),DIA=864e5;
let id=0;const pon=x=>{id++;sq.prepare('INSERT INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,d:'normal',q:`P${id}`,o:['a','b','c'],c:id%3,o4:'d',que:'',porque:'',ojo:'',rec:'',f:'',src:{m:'x'},dt:['z'],...x}));return id;};
for(const t of TEMAS)for(let k=0;k<30;k++)pon({t});
for(const [i,t] of EXAMENES.bcm.TEMAS.entries())for(let k=1;k<=12;k++)sq.prepare('INSERT INTO preguntas VALUES (?,?)').run(901000+i*1000+k,JSON.stringify({id:901000+i*1000+k,t,q:'P',o:['a','b','c','d'],c:3,porque:'',rec:'',f:'',src:{m:'cm'}}));
const especial=pon({t:'ACS',int:1}),manana=pon({t:'ACS'}),ayer=pon({t:'ACS',ex:1}),hoy=pon({t:'ACS'}),fuera=pon({t:'ACS',ex:1,fuera:'2026-12-18'});
sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));   // rehace el índice, como cada carga
for(const [f,ids] of [['2026-12-17',[ayer]],['2026-12-18',[hoy]],['2026-12-19',[manana]]])sq.prepare('INSERT INTO plan VALUES (?,?)').run(f,JSON.stringify(ids));
const sesion=firma;
const FB={'admins/u9':{pid:'p9'}};for(const n of [1,2,9]){FB[`devices/u${n}`]={pid:'p'+n,key:'k'+n};FB[`perfiles/k${n}`]={pid:'p'+n,nombre:'N'+n}}
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
async function pide(n,ruta,datos,ahora=AHORA,est=200){const h={authorization:'Bearer '+await sesion('u'+n,ahora)};
  const r=await srv.fetch(datos?new Request('https://x/test'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:'p'+n,...datos})}):new Request(`https://x/test${ruta}?yo=p${n}`,{headers:h}),env,{},()=>ahora);
  const j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j;}
const ids=r=>r.preguntas.map(q=>q.id);

test('servidor: sin acceso no sale ni una pregunta; lo da y lo quita el administrador',async()=>{
  assert.deepEqual(await pide(1,''),{acceso:false});sq.exec("INSERT INTO impagos VALUES ('p1','sub_1',5)");assert.equal((await pide(1,'')).impago,5+14*DIA,'la web se entera del cobro fallido aunque no tenga Test');sq.exec('DELETE FROM impagos');await pide(1,'/empezar',{tipo:'sim'},AHORA,403);await pide(1,'/acceso',{pid:'p1',dar:true},AHORA,403);
  assert.deepEqual(await pide(9,'/acceso',{pid:'p1',dar:true}),{con:['p1']});const{banco,...resto}=await pide(1,'');assert.deepEqual(resto,{acceso:true,mes:{},temas:{},rap:{},antes:[]});assert.deepEqual(Object.keys(banco).length,TEMAS.length);assert.ok(Object.values(banco).every(x=>x[0]===0&&x[1]>=0),'nada visto y cuántas hay de cada tema');
  await pide(9,'/acceso',{pid:'p2',dar:true});assert.deepEqual(await pide(9,'/acceso',{pid:'p2',dar:false}),{con:['p1']});assert.equal((await pide(9,'')).acceso,true,'el administrador entra siempre');});
test('servidor: nunca da las de Hoy que no han salido ni la reserva; al pasar su día, sí',async()=>{
  const vistas=new Set();for(let i=0;i<25;i++)for(const x of ids(await pide(9,'/empezar',{tipo:'tema',temas:['ACS'],n:20})))vistas.add(x);
  for(const x of [especial,manana,hoy,fuera])assert.ok(!vistas.has(x),String(x));assert.ok(vistas.has(ayer),'la de ayer ya se puede');
  for(const x of vistas)assert.ok(x===ayer||!reservada({id:x}),`la ${x} es de la reserva`);
  const r=await pide(9,'/empezar',{tipo:'tema',temas:['ACS'],n:10});for(const k of ['src','dt','o4'])assert.ok(!(k in r.preguntas[0]),k);
  const despues=new Set();for(let i=0;i<25;i++)for(const x of ids(await pide(9,'/empezar',{tipo:'tema',temas:['ACS'],n:20},AHORA+2*DIA)))despues.add(x);assert.ok(despues.has(hoy)&&despues.has(manana)&&!despues.has(fuera),'la que ya no entra en el temario no sale nunca');});
test('servidor: corrige, guarda una sola vez y primero salen las nuevas',async()=>{
  const r=await pide(1,'/empezar',{tipo:'tema',temas:['EPI'],n:10}),a=r.preguntas.map((q,i)=>i<6?q.c:i<9?(q.c+1)%3:null);
  await pide(1,'/acabar',{id:r.id,a:a.slice(1)},AHORA,400);await pide(1,'/acabar',{id:r.id,a:a.map(()=>7)},AHORA,400);await pide(9,'/acabar',{id:r.id,a},AHORA,404);
  const bien={dia:'2026-12-18',puntuan:6,respondidas:9};assert.deepEqual(await pide(1,'/acabar',{id:r.id,a}),bien);assert.deepEqual(await pide(1,'/acabar',{id:r.id,a:a.map(()=>null)},AHORA+DIA),bien,'repetir el envío no cambia nada');
  assert.deepEqual((await pide(1,'')).temas,{EPI:[6,9]});
  const s=await pide(1,'/empezar',{tipo:'tema',temas:['EPI'],n:10}),ya=new Set(ids(r).filter((_,i)=>a[i]===r.preguntas[i].c));assert.ok(!ids(s).some(x=>ya.has(x)),'las acertadas, al final');
  const t=await pide(1,'/empezar',{tipo:'tema',temas:['EPI'],n:20}),todo=t.preguntas.map(q=>q.c),u=await pide(1,'/acabar',{id:t.id,a:todo});assert.equal(u.puntuan,20-ids(t).filter(x=>ya.has(x)).length,'acertar otra vez antes de tres semanas no puntúa');});
test('servidor: el simulacro lleva el reparto y queda en las notas; tope diario y datos raros',async()=>{
  const r=await pide(1,'/empezar',{tipo:'sim'});assert.equal(r.preguntas.length,90);for(const b of Object.values(BLOQUES))for(const t in b)assert.equal(r.preguntas.filter(q=>q.t===t).length,b[t],t);
  await pide(1,'/acabar',{id:r.id,a:r.preguntas.map((q,i)=>i<60?q.c:i<80?(q.c+1)%3:null)});assert.deepEqual((await pide(1,'')).antes,[{dia:'2026-12-18',n:90,ok:60,ko:20}]);
  for(const x of [{tipo:'tema',temas:[],n:10},{tipo:'tema',temas:['Inventado'],n:10},{tipo:'tema',temas:['EPI'],n:30},{tipo:'tema',temas:['EPI','ACS'],n:10},{tipo:'otro'}])await pide(1,'/empezar',x,AHORA,400);
  sq.prepare('INSERT INTO test_tandas (pid, dia, tipo, n, ids) VALUES (?,?,?,?,?)').run('p1','2026-12-18','tema',TOPE-200,'[]');await pide(1,'/empezar',{tipo:'sim'},AHORA,429);await pide(1,'/empezar',{tipo:'sim'},AHORA+DIA);});
test('servidor: con 1.000 nuevas en 7 días salen de repaso, sin bloquear; las de antes no cuentan y al pasar la semana vuelven las nuevas (Pedro, 30/12)',async()=>{
  sq.exec("CREATE TEMP TABLE t0 AS SELECT * FROM test_tandas;CREATE TEMP TABLE v0 AS SELECT * FROM test_vistas;DELETE FROM test_tandas;DELETE FROM test_vistas");
  const mete=(dia,L)=>sq.prepare('INSERT INTO test_tandas (pid, dia, tipo, n, ids) VALUES (?,?,?,?,?)').run('p1',dia,'tema',0,JSON.stringify(L)),va=(x,t,e)=>pide(1,'/empezar',{tipo:'tema',n:10,...x},t,e);
  const epi=ids(await pide(9,'/empezar',{tipo:'tema',temas:['EPI'],n:10})),otras=Array.from({length:NUEVAS_SEMANA-5-epi.length},(_,i)=>7e6+i);
  mete('2026-12-17',[...epi,...otras]);let r=await va({temas:['EPI']});assert.equal(r.repasa,true);assert.deepEqual(ids(r).sort(),[...epi].sort(),'solo las que ya había tenido');
  assert.match((await va({temas:['ACS']},AHORA,429)).error,/1\.000 preguntas nuevas/);
  r=await va({temas:['ACS']},AHORA+7*DIA);assert.ok(!r.repasa,'pasada la semana, nuevas');
  sq.exec("DELETE FROM test_tandas");mete('2026-12-01',otras);mete('2026-12-17',otras);r=await va({temas:['ACS']});assert.ok(!r.repasa,'repasar lo de otras semanas no gasta');
  sq.exec("DELETE FROM test_tandas;INSERT INTO test_tandas SELECT * FROM t0;DELETE FROM test_vistas;INSERT INTO test_vistas SELECT * FROM v0;DROP TABLE t0;DROP TABLE v0");});
test('servidor: la tanda siguiente no repite nada de la anterior, ni falladas, ni en blanco, ni de una descartada; al día siguiente vuelven los fallos',async()=>{
  const e=(n,cuando)=>pide(2,'/empezar',{tipo:'tema',temas:['NRBQ'],n},cuando),N=AHORA+10*DIA;await pide(9,'/acceso',{pid:'p2',dar:true});
  const r=await e(10,N),falla=ids(r).slice(0,5);await pide(2,'/acabar',{id:r.id,a:r.preguntas.map((q,i)=>i<5?(q.c+1)%3:null)},N);
  const s=await e(10,N);assert.ok(!ids(s).some(x=>ids(r).includes(x)),'ni falladas ni en blanco');
  const t=await e(10,N);assert.deepEqual(new Set(ids(t)),new Set(ids(r)),'tema agotado: vuelve lo más antiguo, no la que se acaba de descartar');
  const u=await e(10,N+DIA);assert.ok(!ids(u).some(x=>ids(t).includes(x)),'pasada la medianoche, tampoco la última tanda');
  const w=await e(20,N+2*DIA);assert.ok(falla.every(x=>ids(w).includes(x)));});
test('flojos: los tres bloques con menos aciertos, y nada mientras falten respuestas',()=>{
  const d={'NRBQ':[10,20],'EPI':[18,20],'Hidráulica':[5,10],'Teoría del fuego':[1,10]};assert.equal(flojos(),null);assert.equal(flojos({...d,'ACS':[0,19]}),null);
  assert.deepEqual(flojos({...d,'ACS':[8,20]}),['Fuego','Instalaciones','Rescate']);});
test('servidor: las rápidas no adelantan Hoy ni el desempate; primero las nuevas, después las falladas',async()=>{
  for(let i=1;i<=id;i++)sq.prepare('INSERT INTO rapidas VALUES (?,?)').run(i,JSON.stringify({id:i,t:'da igual',q:`R${i}`,o:['a','b','c'],c:i%3}));sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
  const res=n=>({de:n}),de=[...sq.prepare("SELECT id FROM preguntas WHERE json_extract(j,'$.t')='EPI'").all()].map(x=>x.id),R=de.filter(x=>reservada({id:x})),L=de.filter(x=>!reservada({id:x}));
  sq.prepare('INSERT INTO desempate VALUES (?,?)').run('2026-12-07',JSON.stringify([res(R[0])]));sq.prepare('INSERT INTO desempate VALUES (?,?)').run('2026-12-14',JSON.stringify([res(R[1])]));
  const T=AHORA,r=await pide(9,'/rapidas',{temas:['EPI'],n:50},T);assert.deepEqual(new Set(ids(r)),new Set([...L,R[0]]),'de la reserva, solo la de una semana ya jugada');
  assert.deepEqual(Object.keys(r.preguntas[0]).sort(),['c','id','o','porque','q','rec','t']);assert.ok(r.preguntas.every(q=>q.t==='EPI'));
  await pide(9,'/rapidas/vistas',{v:Object.fromEntries(L.map((x,i)=>[x,i<3?0:1]))});const s=ids(await pide(9,'/rapidas',{temas:['EPI'],n:25},T));assert.equal(s[0],R[0],'la nueva, primero');assert.deepEqual(new Set(s.slice(1,4)),new Set(L.slice(0,3)),'después, las falladas');
  const p=ids(await pide(9,'/rapidas',{temas:['EPI'],n:25,peor:true},T));assert.deepEqual(new Set(p.slice(0,3)),new Set(L.slice(0,3)),'en «Lo que peor llevas», las falladas delante');assert.equal(p[3],R[0]);
  const de2=(await pide(9,'/rapidas',{temas:['NRBQ'],n:25},T)).preguntas.filter(q=>q.ex);assert.equal(de2.length,2,'dos falladas antes, para el final');assert.ok(de2.every(q=>L.slice(0,3).includes(q.id)));
  assert.deepEqual((await pide(9,'','',T)).rap,{EPI:[L.length-3,L.length]},'los aciertos de rápidas, por temas');
  const m=await pide(9,'/rapidas',{temas:[],n:25},T);assert.ok(new Set(m.preguntas.map(q=>q.t)).size>20,'sin elegir tema, de todos');assert.ok(!ids(m).includes(fuera)&&!ids(m).includes(especial));
  for(const x of [{temas:['Inventado'],n:25},{temas:[],n:10}])await pide(9,'/rapidas',x,T,400);for(const v of [{},{a:1},{1:2},[1]])await pide(9,'/rapidas/vistas',{v},T,400);await pide(3,'/rapidas',{temas:[],n:25},T,403).catch(()=>{});
  for(let i=0;i<TOPE_RAP/50;i++)await pide(1,'/rapidas',{temas:[],n:50},T);await pide(1,'/rapidas',{temas:[],n:25},T,429);await pide(1,'/rapidas',{temas:[],n:25},T+DIA);});
test('servidor: la demo da las elegidas, 10 por tema, las mismas para todos y sin acceso, y no apunta nada',async()=>{
  for(const F of [TEMA,RAP]){assert.deepEqual(Object.keys(F),TEMAS);const L=Object.values(F).flat();assert.equal(L.length,new Set(L).size);for(const t of TEMAS)assert.equal(F[t].length,10,t);}
  for(const [F,tabla] of [[TEMA,'preguntas'],[RAP,'rapidas']])for(const t of TEMAS)for(const id of F[t]){const j=JSON.stringify({id,t,q:`Q${id}`,o:['a','b','c'],c:1,porque:'x',src:{m:''},o4:'d'});sq.prepare('INSERT OR REPLACE INTO preguntas VALUES (?,?)').run(id,j);if(tabla==='rapidas')sq.prepare('INSERT OR REPLACE INTO rapidas VALUES (?,?)').run(id,j);}
  sq.exec('DELETE FROM indice');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));const T=AHORA+90*DIA,cuanto=()=>['test_tandas','test_vistas','rap_vistas'].map(t=>JSON.stringify(sq.prepare(`SELECT * FROM ${t}`).all())),antes=cuanto();
  for(const [tipo,F] of [['tema',TEMA],['rap',RAP]]){for(const p of [1,2])assert.deepEqual(new Set(ids(await pide(p,'/demo',{tipo,temas:['EPI']},T))),new Set(F.EPI));
    const v=await pide(2,'/demo',{tipo,temas:['EPI','ACS','PRL']},T);assert.equal(v.preguntas.length,tipo==='rap'?25:20);for(const q of v.preguntas)assert.ok(['EPI','ACS','PRL'].includes(q.t)&&F[q.t].includes(q.id));
    assert.equal((await pide(2,'/demo',{tipo,temas:TEMAS},T)).preguntas.length,tipo==='rap'?25:20);const q=v.preguntas[0];assert.ok('c' in q&&!('src' in q)&&!('o4' in q),'con la solución y sin lo que no viaja');assert.equal(q.porque,tipo==='rap'?'x':q.porque,'la rápida lleva el porqué de su pregunta');
    const pocos=['PRL','EPI','ACS'];for(const temas of [pocos,TEMAS]){const a=ids(await pide(1,'/demo',{tipo,temas},T));assert.equal(new Set(a).size,a.length);for(let i=0;i<4;i++)assert.deepEqual(ids(await pide(1+i%2,'/demo',{tipo,temas:i%2?[...temas].reverse():temas},T)),a,'fijas: iguales al repetir, para otra persona y elijas los temas en el orden que elijas');}
    assert.deepEqual(ids(await pide(1,'/demo',{tipo,temas:pocos},T)).slice(0,3),['PRL','ACS','EPI'].sort((a,b)=>TEMAS.indexOf(a)-TEMAS.indexOf(b)).map(t=>F[t][0]));
    const N=['Buceo en humos','Himenópteros','Ascensores','Consolidación de estructuras','Protección respiratoria'],v5=(await pide(1,'/demo',{tipo,temas:TEMAS},T)).preguntas;assert.equal(v5[0].t,N[0]);for(const t of N)assert.equal(v5.filter(q=>q.t===t).length,2,'con todos los temas, dos de cada manual nuevo: '+t);
    for(const temas of [[],['Inventado'],'EPI'])await pide(2,'/demo',{tipo,temas},T,400);}
  await pide(2,'/demo',{tipo:'sim',temas:['EPI']},T,400);assert.deepEqual(cuanto(),antes,'ni tandas, ni vistas, ni puntos');
  assert.deepEqual(sq.prepare('SELECT pid, COUNT(*) AS n FROM demos GROUP BY pid ORDER BY pid').all().map(x=>({...x})),[{pid:'p1',n:1},{pid:'p2',n:1}],'para el Panel, una vez por persona');sq.exec("INSERT INTO maz_duenos VALUES ('p1') ON CONFLICT DO NOTHING; DELETE FROM demos");await pide(1,'/demo',{tipo:'tema',temas:['EPI']},T);assert.equal(sq.prepare('SELECT COUNT(*) AS n FROM demos').get().n,0,'el dueño no cuenta');sq.exec("DELETE FROM maz_duenos WHERE pid='p1'");
  sq.prepare('INSERT INTO plan (fecha, ids) VALUES (?,?)').run('2030-01-01',JSON.stringify([TEMA.EPI[0]]));assert.deepEqual(new Set(ids(await pide(2,'/demo',{tipo:'tema',temas:['EPI']},T+DIA))),new Set(TEMA.EPI.slice(1)),'la que está guardada para Hoy no sale');});
test('Comunidad de Madrid: 140 con el reparto de su examen, 4 opciones, sin mezclarse con Madrid y solo para el dueño',async()=>{
  const E=EXAMENES.bcm;assert.equal(E.TEMAS.length,35);assert.equal(Object.values(E.BLOQUES).flatMap(b=>Object.values(b)).reduce((a,x)=>a+x),140);assert.deepEqual(E.TEMAS.map(t=>parseInt(t)).sort((a,b)=>a-b),Array.from({length:35},(_,i)=>i+1));
  await pide(1,'/empezar',{tipo:'sim',opo:'bcm'},AHORA,403);const G=async q=>srv.fetch(new Request('https://x/test'+q,{headers:{authorization:'Bearer '+await sesion(q.includes('p1')?'u1':'u9',AHORA)}}),env,{},()=>AHORA).then(r=>r.json());assert.equal((await G('?opo=bcm&yo=p1')).acceso,false);
  const r=await pide(9,'/empezar',{tipo:'sim',opo:'bcm'});assert.equal(new Set(ids(r)).size,140);for(const b of Object.values(E.BLOQUES))for(const t in b)assert.equal(r.preguntas.filter(q=>q.t===t).length,b[t],t);
  await pide(9,'/empezar',{tipo:'tema',temas:['ACS'],n:10,opo:'bcm'},AHORA,400);await pide(9,'/empezar',{tipo:'tema',temas:[E.TEMAS[0]],n:10},AHORA,400);
  const a=r.preguntas.map((_,i)=>i<100?3:i<120?0:null);await pide(9,'/acabar',{id:r.id,a:a.map(()=>4),opo:'bcm'},AHORA,400);const px=()=>sq.prepare("SELECT x FROM bcm_exp WHERE pid='p9'").get()?.x||0,p0=px(),fi=await pide(9,'/acabar',{id:r.id,a,opo:'bcm'});assert.equal(fi.x-p0,560,'40 a 10, 60 a 2 y 40 por llegar a 30');assert.equal('x' in await pide(9,'/acabar',{id:r.id,a,opo:'bcm'}),false);assert.equal(px(),fi.x,'no se cuenta dos veces');
  const cm=await G('?opo=bcm&yo=p9'),mad=await G('?yo=p9');assert.deepEqual(cm.antes,[{dia:'2026-12-18',n:140,ok:100,ko:20}]);assert.ok(!mad.antes.some(x=>x.n===140));assert.ok(ids(await pide(9,'/empezar',{tipo:'sim'})).every(x=>x<900000));});
test('psicotécnico de la Comunidad: 40 como su examen, los cuadros y los textos de cinco en cinco, y solo para el dueño',async()=>{
  const E=EXAMENES.psi;assert.equal(Object.values(E.BLOQUES).flatMap(b=>Object.values(b)).reduce((a,x)=>a+x),E.PREGUNTAS);
  for(const [i,t] of E.TEMAS.entries())for(let k=1;k<=30;k++){const id=936000+i*1000+k;sq.prepare('INSERT INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,t,q:'P',o:['A','B','C','D'],c:2,porque:'',img:'<svg/>',sol:'<svg/>',ej:['','','']}));}
  sq.exec('DELETE FROM indice');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));const T=AHORA+40*DIA,juntas=L=>{for(let i=0;i<L.length;i+=5){assert.equal(L[i]%1000%5,1);for(let k=1;k<5;k++)assert.equal(L[i+k],L[i]+k);}};
  await pide(1,'/empezar',{tipo:'sim',opo:'psi'},T,403);const r=await pide(9,'/empezar',{tipo:'sim',opo:'psi'},T),de=t=>r.preguntas.filter(q=>q.t===t).map(q=>q.id);
  assert.equal(new Set(ids(r)).size,40);for(const t of E.TEMAS)assert.equal(de(t).length,E.BLOQUES[t][t],t);for(const t of E.grupos)juntas(de(t));assert.ok(r.preguntas[0].sol&&r.preguntas[0].ej);
  const xp=()=>sq.prepare("SELECT x FROM bcm_exp WHERE pid='p9'").get()?.x||0,x0=xp();assert.equal('x' in await pide(9,'/acabar',{id:r.id,a:r.preguntas.map(()=>2),opo:'psi'},T),false);assert.equal(xp(),x0,'el psicotécnico no da experiencia');const b=await pide(9,'/empezar',{tipo:'tema',temas:['Texto'],n:10,opo:'psi'},T);juntas(ids(b));assert.ok(ids(b).every(x=>!ids(r).includes(x)),'antes, los que no ha visto');
  await pide(9,'/empezar',{tipo:'tema',temas:['Cubos'],n:10,opo:'bcm'},T,400);await pide(9,'/empezar',{tipo:'tema',temas:[EXAMENES.bcm.TEMAS[0]],n:10,opo:'psi'},T,400);
  assert.equal(sq.prepare("SELECT COUNT(*) n FROM test_tandas WHERE tipo GLOB 'psi-*' AND ok=40").get().n,1);assert.ok(ids(await pide(9,'/empezar',{tipo:'sim',opo:'bcm'},T)).every(x=>x<936000));});
test('ranking de la Comunidad de Madrid: solo su Test, por semanas, y repetir no suma',async()=>{
  const G=async(n,q='')=>srv.fetch(new Request(`https://x/test/ranking?yo=p${n}${q}`,{headers:{authorization:'Bearer '+await sesion('u'+n,AHORA)}}),env,{},()=>AHORA).then(async r=>({s:r.status,...await r.json()}));
  assert.equal((await G(1,'&opo=bcm')).s,403);assert.equal((await G(9)).s,404,'el del Ayuntamiento no sale de Test');sq.exec("DELETE FROM test_tandas WHERE tipo GLOB 'bcm-*'");
  const mete=(pid,tipo,fin,ok,ko,p)=>sq.prepare("INSERT INTO test_tandas (pid,dia,tipo,n,ids,ok,ko,puntuan,fin) VALUES (?,?,?,20,'[]',?,?,?,?)").run(pid,fin,tipo,ok,ko,p,fin);
  mete('p9','bcm-tema','2026-12-14',15,3,15);mete('p9','bcm-sim','2026-12-18',10,1,4);mete('p1','bcm-tema','2026-12-13',9,0,9);mete('p1','bcm-tema','2026-12-06',9,0,9);mete('p1','tema','2026-12-18',20,0,20);
  const r=await G(9,'&opo=bcm'),de=id=>r.filas.find(f=>f.id===id);assert.equal(r.sem,'2026-12-14');assert.deepEqual(de('p9').w,{'2026-12-14':{neta:17.67,resp:29,ok:25}});assert.deepEqual(de('p1').w,{'2026-12-07':{neta:9,resp:9,ok:9}});});

test('ver en el temario: quien paga, en todas; quien no, en todas hasta el 1 de enero y luego una al día; la demo, siempre; nunca el de una de Hoy sin responder',async()=>{
  const libre=[id-20,id-21,id-22];for(const x of [...libre,hoy,manana])sq.prepare('INSERT INTO textos VALUES (?,?)').run(x,JSON.stringify(['Art. '+x,'','Ley','~Antes,~ {Uno}. Secreto {y ~dos}.~',0]));
  for(const t of ['test_acceso','maz_acceso','licencias'])sq.exec(`DELETE FROM ${t} WHERE pid='p2'`);
  const T=Date.parse(TEXTO_LIMITE+'T00:30:00+01:00'),ver=(n,x,est,t=T)=>pide(n,'/texto',{id:x},t,est),art=async(...a)=>(await ver(...a)).texto?.[0],D=TEMA.ACS.slice(0,3),com=901001;
  for(const x of [...D,com])sq.prepare('INSERT INTO textos VALUES (?,?)').run(x,JSON.stringify(['Art. '+x,'','Ley','{Uno}.',0]));
  for(const x of libre)assert.equal(await art(2,x,200,T-36e5),'Art. '+x,'el 1 de enero, todos en todas');
  for(const k of [undefined,'sk_test_x']){env.STRIPE_SECRET=k;for(const x of libre)assert.equal(await art(2,x),'Art. '+x,'mientras no se pueda pagar de verdad, sin límite')}
  env.STRIPE_SECRET='rk_live_x';for(const x of libre)assert.equal(await art(2,x,200,T-36e5),'Art. '+x,'se puede pagar, pero aún es 1 de enero');sq.exec("DELETE FROM textos_vistos WHERE pid='p2'");
  await ver(2,com,404,T-36e5);await ver(2,com,404);
  assert.equal(await art(2,libre[0]),'Art. '+libre[0]);assert.deepEqual(await ver(2,libre[1]),{gastado:['Art. '+libre[1],'','Ley','{Uno} […] {y dos}']},'la segunda del día, solo lo subrayado');assert.equal(await art(2,libre[0]),'Art. '+libre[0],'la misma se puede volver a abrir');
  for(const x of D)assert.equal(await art(2,x),'Art. '+x,'la demo, siempre');assert.equal(await art(2,libre[0]),'Art. '+libre[0],'y no gasta la del día');
  const {BIENVENIDA}=await import('../servidor/src/demo.js');for(const x of BIENVENIDA){sq.prepare('INSERT OR IGNORE INTO textos VALUES (?,?)').run(x,JSON.stringify(['Art. '+x,'','Ley','{Uno}.',0]));assert.equal(await art(2,x),'Art. '+x,'las 12 de bienvenida, siempre');assert.equal((await pide(77,'/texto',{yo:'',id:x},T)).texto[0],'Art. '+x,'y sin cuenta')}
  await pide(77,'/texto',{yo:'',id:libre[0]},T,403);assert.equal(await art(2,libre[0]),'Art. '+libre[0],'tampoco gastan la del día');
  assert.equal(await art(2,libre[1],200,T+DIA),'Art. '+libre[1],'mañana, otra');
  for(const x of libre)assert.equal(await art(9,x),'Art. '+x,'quien tiene acceso, todas');
  sq.exec("INSERT INTO licencias VALUES ('p2','mazos',9e15,NULL)");for(const x of libre)assert.equal(await art(2,x,200,T+DIA),'Art. '+x,'quien paga Tarjetas también');sq.exec("DELETE FROM licencias WHERE pid='p2'");
  const tar=2797395831008513;sq.prepare('INSERT INTO textos VALUES (?,?)').run(tar,JSON.stringify(['Tarjeta','','Manual','{Uno}.',1]));assert.equal(await art(9,tar),'Tarjeta','el de una tarjeta de Monkey no es de la Comunidad');
  const tarC=2598500373993;sq.prepare('INSERT INTO textos VALUES (?,?)').run(tarC,JSON.stringify(['Tarjeta C','','Manual','{Uno}.',1,'bcm']));await ver(2,tarC,404);assert.deepEqual((await ver(9,tarC)).texto,['Tarjeta C','','Manual','{Uno}.',1],'la de la Comunidad, oculta como ella; la marca no viaja');
  delete env.STRIPE_SECRET;await ver(9,hoy,403,AHORA);await ver(9,manana,403,AHORA);await ver(9,999999,404);await ver(9,'1',400);
  sq.prepare("INSERT INTO dia_resp (pid, dia, hora, id, a, t) VALUES ('p9','2026-12-18',9,?,0,1)").run(hoy);assert.equal(await art(9,hoy,200,AHORA),'Art. '+hoy,'ya respondida');sq.exec("DELETE FROM dia_resp WHERE pid='p9'");
});
test('ver en el temario: las consultas van juntas, en cuatro viajes a la base de datos como mucho (Pedro, 1/1/2027: «tarda un poco»)',async()=>{
  const x=id-21,T=Date.parse(TEXTO_LIMITE+'T12:00:00+01:00'),DB=env.DB,corre=globalThis.setImmediate;let viajes=0,abierto=false;
  const viaje=f=>async()=>{if(!abierto){abierto=true;viajes++;corre(()=>{abierto=false})}await new Promise(corre);return f()};
  const con=s=>({bind:(...a)=>con(s.bind(...a)),first:viaje(()=>s.first()),all:viaje(()=>s.all()),run:viaje(()=>s.run())});
  sq.exec("INSERT OR REPLACE INTO licencias VALUES ('p2','mazos',9e15,NULL)");
  try{await pide(2,'/texto',{id:x},T);env.DB={prepare:q=>con(DB.prepare(q)),batch:L=>DB.batch(L)};assert.equal((await pide(2,'/texto',{id:x},T)).texto[0],'Art. '+x);assert.ok(viajes>0&&viajes<=4,viajes+' viajes')}
  finally{env.DB=DB;sq.exec("DELETE FROM licencias WHERE pid='p2'")}});
test('servidor, el duelo: los fallos de una tanda se leen, se preguntan al día siguiente con otra del apartado y se cierran',async()=>{
  for(const t of ['test_duelo','test_vistas','test_tandas','licencias'])sq.exec(`DELETE FROM ${t}`);sq.exec("INSERT INTO test_acceso VALUES ('p2',1) ON CONFLICT DO NOTHING");
  const T=AHORA+200*DIA,todas=sq.prepare("SELECT id FROM preguntas WHERE json_extract(j,'$.t')='NRBQ' AND id<900000").all().map(x=>x.id).filter(x=>!reservada({id:x})),D=()=>JSON.parse(sq.prepare("SELECT j FROM test_duelo WHERE pid='p2' AND opo='madrid'").get()?.j||'{}'),mal=(n)=>r=>r.preguntas.map((q,i)=>i<n?(q.c+1)%3:q.c);
  const e=(t,n=10)=>pide(2,'/empezar',{tipo:'tema',temas:['NRBQ'],n},t);const toca=async(t,n=2,x={})=>{const d=await pide(n,'/duelo',x,t);return {preg:d.preguntas.map(x=>x.k),leer:d.parejas.map(x=>x.k)}};assert.deepEqual(await toca(T),{preg:[],leer:[]},'sin fallos no hay nada');
  const r=await e(T),F=ids(r),otras=todas.filter(x=>!F.includes(x)),G=F.slice(0,7).map((x,i)=>i<6?[x,otras[i]]:[x]);sq.exec('DELETE FROM apartados');sq.prepare('INSERT INTO apartados VALUES (?,?)').run('00',JSON.stringify(G.filter(g=>g.length>1)));
  for(const x of F)sq.prepare('INSERT OR REPLACE INTO textos VALUES (?,?)').run(x,JSON.stringify(['Art. '+x,'','Ley X','{Uno}.',0]));
  const otro=T+36e5;assert.equal((await pide(2,'/acabar',{id:r.id,a:mal(7)(r)},otro)).cerrados,undefined);assert.equal(Object.keys(D()).length,7);
  const h=await toca(otro);assert.equal(h.leer.length,5);assert.deepEqual(h.preg,[]);
  const c=await pide(2,'/duelo',{},otro);assert.equal(c.parejas.length,5);const p=c.parejas[0],q0=r.preguntas.find(q=>q.id===p.k);assert.equal(p.m,(q0.c+1)%3);assert.equal(p.n,'Ley X, art. '+p.k);assert.equal(p.x[3],'{Uno}.');assert.ok(!('src' in p.v)&&!('o4' in p.v));
  await pide(2,'/duelo/leer',{ids:h.leer},otro);assert.deepEqual(await toca(otro),{preg:[],leer:[]},'cinco al día en la portada');const mas=await pide(2,'/duelo',{mas:true},otro);assert.equal(c.mas,2);assert.equal(mas.parejas.length,2,'y otras, si quiere');assert.equal(mas.mas,0);
  await pide(2,'/duelo/responde',{k:p.k,id:p.k,o:q0.c},otro);assert.equal(Object.keys(D()).length,7,'el mismo día no se puede cerrar');
  const M=otro+DIA,m=await pide(2,'/duelo',{},M);assert.equal(m.preguntas.length,5);assert.equal(m.parejas.length,2);
  for(const x of m.preguntas){const g=G.find(g=>g[0]===x.k);if(g?.[1])assert.equal(x.q.id,g[1],'otra del mismo apartado');else assert.equal(x.q.id,x.k,'si no hay otra, la misma')}
  const [u,v]=m.preguntas.filter(x=>x.q.id!==x.k);await pide(2,'/duelo/responde',{k:u.k,id:u.q.id,o:u.q.c},M);assert.equal(D()[u.k][4],1,'acertada una vez: vuelve en una semana');
  const o=(v.q.c+1)%3;await pide(2,'/duelo/responde',{k:v.k,id:v.q.id,o},M);await pide(2,'/duelo/responde',{k:v.k,id:v.q.id,o},M);assert.ok(!(v.k in D()));assert.deepEqual(D()[v.q.id].slice(0,2),[o,2],'fallada otra vez: repetida, y enviarla dos veces no la cuenta dos');
  const vis=JSON.parse(sq.prepare("SELECT j FROM test_vistas WHERE pid='p2'").get().j);assert.equal(vis[u.q.id][0],1);assert.equal(vis[v.q.id][0],0);assert.equal(vis[v.q.id][2],0);
  assert.ok(!(await toca(M)).leer.includes(v.q.id),'vuelve otro día');assert.ok((await toca(M+DIA)).leer.includes(v.q.id));
  for(const x of [{k:u.k,id:999999,o:0},{k:u.k,id:u.k,o:9},{k:'1',id:1,o:0},{}])await pide(2,'/duelo/responde',x,M,400);await pide(2,'/duelo/leer',{ids:[1,2,3,4,5,6]},M,400);
  // Un test nuevo trae dos fallos de otros días para el final, que no están en él. Acertados una semana después, se cierran
  const S=M+8*DIA,s=await e(S),antes=Object.keys(D()).length;assert.equal(s.extra.length,2);assert.equal(s.preguntas.length,10);for(const x of s.extra){assert.ok(!ids(s).includes(x.q.id));assert.ok(x.k in D());assert.equal(typeof x.q.c,'number')}
  sq.prepare("UPDATE test_duelo SET j=json_set(j,'$.\"'||?||'\"[1]',99) WHERE pid='p2' AND opo='madrid'").run(String(u.k));const s2=await e(S),z=s2.extra[0];assert.equal(z.k,u.k,'el más repetido, primero');assert.equal(z.ult,1);
  await pide(2,'/duelo/responde',{k:z.k,id:z.q.id,o:z.q.c,extra:true},S);assert.ok(!(z.k in D()));assert.equal(Object.keys(D()).length,antes-1);assert.equal((await pide(2,'/duelo',{},S)).cerrados,0);assert.equal((await pide(2,'/duelo',{},S+7*DIA)).cerrados,1,'en el resumen del lunes siguiente');
  const w=await e(S,20),a=w.preguntas.map(()=>null);const [i,j]=w.preguntas.map((q,i)=>i).filter(i=>!(w.preguntas[i].id in D())&&!G.flat().includes(w.preguntas[i].id));await pide(2,'/acabar',{id:w.id,a,bl:[i]},S);assert.equal(D()[w.preguntas[i].id][0],-1,'vista y en blanco: entra');assert.ok(!(w.preguntas[j].id in D()),'sin ver, no');
  assert.equal((await pide(2,'/empezar',{tipo:'sim'},S)).extra,undefined,'el simulacro no lleva');
});
test('servidor, el duelo de quien no paga: uno al día, con los fallos de Hoy y los de la demo',async()=>{
  for(const t of ['test_duelo','test_vistas','dia_resp','licencias','apartados','test_acceso','maz_acceso'])sq.exec(`DELETE FROM ${t}`);
  const T=AHORA+300*DIA,f=t=>new Date(t).toISOString().slice(0,10),Q=TEMA.EPI.slice(1,8),c=id=>JSON.parse(sq.prepare('SELECT j FROM preguntas WHERE id=?').get(id).j).c,mal=id=>(c(id)+1)%3,D=()=>JSON.parse(sq.prepare("SELECT j FROM test_duelo WHERE pid='p1' AND opo='madrid'").get()?.j||'{}');
  const resp=(t,h,id,a,wa=null)=>sq.prepare('INSERT INTO dia_resp (pid,dia,hora,id,a,wa,t) VALUES (?,?,?,?,?,?,0)').run('p1',f(t),h,id,a,wa);
  // Antes: una fallada, una en blanco, una salvada con el escudo, una acertada y una que ya había quitado de Fallos. La de hoy espera a mañana.
  resp(T-3*DIA,9,Q[0],mal(Q[0]));resp(T-3*DIA,10,Q[1],null);resp(T-3*DIA,11,Q[2],null,mal(Q[2]));resp(T-2*DIA,9,Q[3],c(Q[3]));resp(T-2*DIA,10,Q[4],mal(Q[4]));resp(T,9,Q[5],mal(Q[5]));
  let d=await pide(1,'/duelo',{fallos:[Q[0],Q[1],Q[2]]},T);assert.deepEqual(Object.keys(D()).map(Number).sort(),[Q[0],Q[1],Q[2]].sort());assert.equal(D()[Q[1]][0],-1,'en blanco');assert.equal(D()[Q[2]][0],mal(Q[2]),'la que marcó, aunque la salvara el escudo');
  assert.equal(d.parejas.length,1,'una al día');assert.equal(d.n,1);assert.equal(d.preguntas.length,0);
  await pide(1,'/duelo/leer',{ids:[Q[0],Q[1],Q[2]]},T);assert.equal(Object.values(D()).filter(e=>e[3]).length,1,'aunque pida leer más');assert.equal((await pide(1,'/duelo',{},T)).parejas.length,0);
  // Al día siguiente entra la de hoy. Una pregunta y otra pareja
  const M=T+DIA;d=await pide(1,'/duelo',{},M);assert.ok(Q[5] in D());assert.equal(d.preguntas.length,1);assert.equal(d.parejas.length,1);
  // Aunque tuviera más leídas (dejó de pagar), solo responde una
  const otra=Object.keys(D()).find(k=>!D()[k][3]);sq.prepare("UPDATE test_duelo SET j=json_set(j,'$.\"'||?||'\"[3]',1) WHERE pid='p1' AND opo='madrid'").run(otra);const p=d.preguntas[0];
  await pide(1,'/duelo/responde',{k:p.k,id:p.q.id,o:p.q.c},M);assert.equal(D()[p.k][4],1);assert.equal((await pide(1,'/duelo',{},M)).preguntas.length,0);assert.equal((await pide(1,'/duelo',{mas:true},M)).parejas.length,1,'sin pagar no hay otras: la de hoy y ya');await pide(1,'/duelo/responde',{k:+otra,id:+otra,o:c(+otra)},M,400);assert.ok(otra in D());assert.equal((await pide(1,'/duelo',{},M+DIA)).preguntas.length,1,'mañana, otra');
  // Acertar en Hoy otra del mismo apartado cuenta como uno de los dos aciertos
  const k=Object.keys(D()).map(Number).find(x=>x!==+otra);sq.prepare('INSERT INTO apartados VALUES (?,?)').run('00',JSON.stringify([[k,Q[6]]]));resp(M+DIA,9,Q[6],c(Q[6]));await pide(1,'/duelo',{},M+30*DIA);assert.equal(D()[k][4],1);
  // La demo apunta sus fallos; con otras preguntas, no
  const e=TEMA.PRL.slice(0,2);await pide(1,'/duelo/demo',{ids:e,a:[mal(e[0]),c(e[1])]},M+30*DIA);assert.ok(e[0] in D()&&!(e[1] in D()));await pide(1,'/duelo/demo',{ids:[1],a:[0]},M+30*DIA,400);await pide(1,'/duelo/demo',{ids:e,a:[0]},M+30*DIA,400);
  // La demo devuelve dos de lo que acaba de fallar, con otra pregunta del mismo apartado; dos al día
  {const P=TEMA['Gas y GLP'].slice(0,3),I=sq.prepare("SELECT id FROM preguntas WHERE json_extract(j,'$.t')='Gas y GLP' AND id<900000").all().map(x=>x.id).filter(x=>!reservada({id:x})&&!TEMA['Gas y GLP'].includes(x));assert.ok(I.length>2);const dd=M+40*DIA;sq.exec("DELETE FROM test_duelo");sq.prepare('INSERT INTO apartados VALUES (?,?)').run('01',JSON.stringify(P.map((x,i)=>[x,I[i]])));
    const r=await pide(1,'/duelo/demo',{ids:P,a:P.map(mal)},dd);assert.deepEqual(r.extra.map(x=>I.includes(x.q.id)),[true,true]);for(const x of r.extra)await pide(1,'/duelo/responde',{k:x.k,id:x.q.id,o:x.q.c,extra:true},dd);assert.equal(Object.values(D()).filter(x=>x[4]).length,2);
    assert.deepEqual((await pide(1,'/duelo/demo',{ids:P,a:P.map(mal)},dd)).extra,[],'dos al día');assert.equal((await pide(1,'/duelo',{},dd)).parejas.length,1,'y no gastan la del día')}
  // Quien paga Tarjetas tiene las cinco; el dueño, viéndolo como alumno, una
  sq.exec("DELETE FROM test_duelo");for(const x of TEMA.NRBQ.slice(0,7))await pide(1,'/duelo/demo',{ids:[x],a:[mal(x)]},M);assert.equal((await pide(1,'/duelo',{},M)).parejas.length,1);sq.exec("INSERT INTO maz_acceso VALUES ('p1',1)");assert.equal((await pide(1,'/duelo',{},M)).parejas.length,5);assert.equal((await pide(1,'/duelo',{alumno:true},M)).parejas.length,1);
  for(const t of ['test_duelo','dia_resp','maz_acceso'])sq.exec(`DELETE FROM ${t}`);
});
test('servidor: sin cuenta, solo las demos; se cuentan sin repetir y no se abre nada más',async()=>{const T=AHORA+40*DIA,s={yo:''},antes=sq.prepare('SELECT COUNT(*) AS n FROM demos').get().n;
  const r=await pide(77,'/demo',{...s,tipo:'tema',temas:['EPI']},T);assert.ok(r.preguntas.length);await pide(77,'/demo',{...s,tipo:'rap',temas:['EPI']},T);
  assert.equal(sq.prepare('SELECT COUNT(*) AS n FROM demos').get().n,antes+1);assert.equal(sq.prepare("SELECT que FROM demos WHERE pid='i-u77'").get().que,'test');
  const q=r.preguntas[0];await pide(77,'/duelo/demo',{...s,ids:[q.id],a:[(q.c+1)%3]},T);const d=await pide(77,'/duelo',{...s},T);assert.deepEqual([d.n,d.parejas.map(x=>x.k)],[1,[q.id]],'sus fallos de la demo, uno al día');
  for(const [ruta,b] of [['/empezar',{tipo:'sim'}],['/duelo',{opo:'bcm'}],['/texto',{id:1}],['/rapidas',{temas:[],n:25}],['/acceso',{pid:'p1',dar:true}]])await pide(77,ruta,{...s,...b},T,403);
  await pide(77,'/demo',{yo:'p1',tipo:'tema',temas:['EPI']},T,403);});

test('Hoy de la Comunidad de Madrid: solo el dueño; las 12 elegidas el primer día, un sorteo igual para todos después, y suma en su ranking',async()=>{
  const {BIENVENIDA_BCM:B}=await import('../servidor/src/hoy-bcm.js'),T=EXAMENES.bcm.TEMAS;assert.equal(new Set(B.map(id=>Math.floor(id/1000)-900)).size,12);
  for(const id of B)sq.prepare('INSERT OR REPLACE INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,t:T.find(t=>parseInt(t)===Math.floor(id/1000)-900),q:'P'+id,o:['a','b','c','d'],c:1,porque:'X',rec:'R',fallo:['1','','3','4'],f:'F',src:{m:'cm'}}));
  const LUN=Date.UTC(2026,11,28,11,30),D=864e5,cab=async(n,t)=>({authorization:'Bearer '+await sesion('u'+n,t)}),r2=async r=>({s:r.status,...await r.json()});   // 12:30 en Madrid: abiertas las de 9 a 12
  const G=async(n,t,ruta='/dia')=>srv.fetch(new Request(`https://x${ruta}?opo=bcm&yo=p${n}`,{headers:await cab(n,t)}),env,{},()=>t).then(r2),P=async(n,t,d)=>srv.fetch(new Request('https://x/dia/responder',{method:'POST',headers:await cab(n,t),body:JSON.stringify({yo:'p'+n,opo:'bcm',...d})}),env,{},()=>t).then(r2);
  assert.equal((await G(1,LUN)).s,403);const a=await G(9,LUN),x0=a.x;assert.deepEqual(a.ids,[...B.slice(0,4),...Array(8).fill(null)]);assert.equal(a.banco.length,4);for(const q of a.banco)for(const k of ['c','porque','rec','fallo','src'])assert.equal(k in q,false,k);
  const dia='2026-12-28';assert.equal((await P(9,LUN,{dia,hora:13,o:1})).s,403);assert.equal((await P(9,LUN,{dia:'2026-12-27',hora:9,o:1})).s,409);assert.equal((await P(9,LUN,{dia,hora:9,o:4})).s,400);assert.equal((await P(9,LUN,{dia,hora:21,o:1})).s,400);assert.equal((await P(1,LUN,{dia,hora:9,o:1})).s,403);
  const x=await P(9,LUN,{dia,hora:9,o:1});assert.deepEqual([x.e.a,x.q.c,x.q.porque],[1,1,'X']);const y=await P(9,LUN,{dia,hora:9,o:0});assert.deepEqual([y.ya,y.e.a],[true,1]);assert.deepEqual([x.x-x0,y.x-x0],[10,10],'un acierto, 10 puntos, una sola vez');await P(9,LUN,{dia,hora:10,o:3});await P(9,LUN,{dia,hora:11,o:null});
  // Porcentajes: se cuenta una vez cada respuesta (la repetida y la en blanco, no) y solo salen desde 20, y solo en lo respondido.
  const cuenta=id=>{const v=sq.prepare('SELECT o0,o1,o2,o3 FROM bcm_dia_conteo WHERE id=?').get(id);return v&&Object.values(v)};assert.deepEqual([B[0],B[1],B[2]].map(cuenta),[[0,1,0,0],[0,0,0,1],undefined]);assert.equal('votos' in x.q,false);
  sq.prepare('UPDATE bcm_dia_conteo SET o0=18 WHERE id=?').run(B[0]);assert.equal('votos' in (await G(9,LUN)).banco[0],false,'con 19, no');sq.prepare('UPDATE bcm_dia_conteo SET o0=19 WHERE id=?').run(B[0]);sq.prepare('INSERT INTO bcm_dia_conteo VALUES (?,9,9,9,9)').run(B[3]);
  const vo=(await G(9,LUN)).banco;assert.deepEqual(vo.find(q=>q.id===B[0]).votos,[19,1,0,0]);assert.equal('votos' in vo.find(q=>q.id===B[3]),false,'sin responder, nunca');
  const b=await G(9,LUN);assert.deepEqual(Object.values(b.e).map(e=>e.a),[1,3,null]);assert.equal(b.banco.find(q=>q.id===B[0]).c,1);assert.equal('c' in b.banco.find(q=>q.id===B[3]),false);
  assert.deepEqual((await G(9,LUN,'/test/ranking')).filas.find(f=>f.id==='p9').w['2026-12-28'],{neta:.67,resp:2,ok:1});
  assert.equal(JSON.parse(sq.prepare("SELECT j FROM test_vistas WHERE pid='p9'").get().j)[B[0]][0],1);assert.ok(sq.prepare("SELECT j FROM test_duelo WHERE pid='p9' AND opo='bcm'").get().j.includes(String(B[1])),'el fallo va al duelo');
  const NOCHE=LUN+8*36e5;for(let h=12;h<=20;h++)await P(9,NOCHE,{dia,hora:h,o:1});assert.equal((await G(9,NOCHE)).x-x0,10+9*10+20,'el día completo, 20 más');assert.equal((await G(9,NOCHE,'/test/ranking')).filas.find(f=>f.id==='p9').x,(await G(9,NOCHE)).x);
  // Al pasar de la primera tabla a esta se quita lo que dio el psicotécnico, y solo esa vez: 35 suyos y 20 del temario el mismo día.
  {const sql=fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'),k=sql.indexOf('INSERT INTO bcm_exp'),ins=sql.slice(k,sql.indexOf('bcm_puntos p;',k)+13),v=()=>sq.prepare("SELECT x, sem FROM bcm_exp WHERE pid='pz'").get(),G=sq.prepare("SELECT x FROM bcm_exp WHERE pid='p9'").get().x;
    for(const [tipo,n] of [['bcm-tema',20],['psi-sim',35]])sq.prepare("INSERT INTO test_tandas (pid,dia,tipo,n,ids,ok,ko,puntuan,fin) VALUES ('pz','2026-12-24',?,?,'[]',?,0,?,'2026-12-24')").run(tipo,n,n,n);
    sq.exec("DELETE FROM bcm_exp;INSERT INTO bcm_puntos VALUES ('pz',500,'2026-12-21')");sq.exec(ins);assert.deepEqual({...v()},{x:230,sem:'2026-12-21'},'500 menos 200, 30 y 40');sq.exec(ins);assert.equal(v().x,230);
    sq.exec("DELETE FROM test_tandas WHERE pid='pz';DELETE FROM bcm_exp;DELETE FROM bcm_puntos");sq.prepare("INSERT INTO bcm_exp (pid,x) VALUES ('p9',?)").run(G);}
  // Al día siguiente, el sorteo: 12 temas distintos, ninguna de las elegidas, igual al volver, y Test no las da ese día.
  const MAR=LUN+D+9*36e5,c=await G(9,MAR),ids=c.ids;assert.equal(new Set(ids.map(id=>Math.floor(id/1000))).size,12);assert.ok(!ids.some(id=>B.includes(id)));assert.deepEqual((await G(9,MAR)).ids,ids);assert.deepEqual(c.e,{});
  const e=await pide(9,'/empezar',{tipo:'sim',opo:'bcm'},MAR+36e5/2);assert.ok(!e.preguntas.some(q=>ids.includes(q.id)));
  // Con palabras clave marcadas, el sorteo coge antes esas, y no viajan hasta responder.
  const ya=new Set(sq.prepare('SELECT ids FROM bcm_plan').all().flatMap(x=>JSON.parse(x.ids))),demo=new Set(Object.values((await import('../servidor/src/demo.js')).TEMA_BCM).flat()),libres=T.map(t=>sq.prepare('SELECT ids FROM indice WHERE t=?').all(t).flatMap(x=>JSON.parse(x.ids)).filter(id=>!ya.has(id)&&!B.includes(id)&&!demo.has(id)).at(-1)).filter(Boolean);
  for(const id of libres)sq.prepare("UPDATE preguntas SET j=json_set(j,'$.cv',json('[\"P\"]')) WHERE id=?").run(id);
  const MIE=MAR+D,m=await G(9,MIE);assert.ok(!m.ids.some(id=>ids.includes(id)),'no repite');assert.ok(m.ids.every(id=>libres.includes(id)),'las marcadas, antes');assert.ok(m.banco.length===12&&!m.banco.some(q=>'cv' in q));
  assert.deepEqual((await G(9,LUN-D)).ids,[],'el domingo no hay');
  // Nota de la semana, tirada y comodines (25/12). El lunes hizo 10 bien, 1 mal y 1 en blanco; el martes, abiertas las 12.
  const R=async(ruta,t,d={},n=9)=>srv.fetch(new Request('https://x/dia'+ruta,{method:'POST',headers:await cab(n,t),body:JSON.stringify({yo:'p'+n,opo:'bcm',...d})}),env,{},()=>t).then(r2),m1=await G(9,MAR);
  assert.deepEqual(m1.sem,{neta:9.67,resp:12,max:24});assert.deepEqual([m1.tir,m1.com,m1.gasto],[null,{f50:0,esc:0},{}]);const t1=await R('/tirada',MAR),t2=await R('/tirada',MAR);assert.ok(['none','manc','ext'].includes(t1.r));assert.equal(t1.r,t2.r);assert.deepEqual(t1.com,t2.com,'tirar dos veces no da dos');assert.equal((await G(9,MAR)).tir,t1.r);assert.equal((await R('/tirada',LUN-D)).s,403,'el domingo no');assert.equal((await R('/tirada',MAR,{},1)).s,403);
  sq.exec("DELETE FROM bcm_tir");const C=(hora,t)=>R('/comodin',MAR,{dia:'2026-12-29',hora,t});assert.equal((await C(9,'esc')).s,403,'sin ganarlo, no');sq.exec("INSERT INTO bcm_tir VALUES ('p9','2026-12-01','manc'),('p9','2026-12-02','ext'),('p1','2026-12-02','ext')");
  const buena=id=>JSON.parse(sq.prepare('SELECT j FROM preguntas WHERE id=?').get(id).j).c,mal=id=>(buena(id)+1)%4,x9=await C(9,'esc');assert.deepEqual([x9.t,x9.com],['esc',{f50:1,esc:0}]);assert.equal((await C(9,'f50')).s,409,'uno por pregunta');assert.equal((await C(10,'esc')).s,403,'gastado');
  const f=await C(10,'f50');assert.equal(new Set(f.x).size,2);assert.ok(!f.x.includes(buena(ids[1])));assert.deepEqual((await C(10,'f50')).x,f.x,'repetirlo no gasta otro');assert.equal((await C(10,'nada')).s,400);
  const a9=await P(9,MAR,{dia:'2026-12-29',hora:9,o:mal(ids[0])});assert.deepEqual(a9.e,{id:ids[0],a:null,esc:1,wa:mal(ids[0])});assert.deepEqual(a9.sem,{neta:9.67,resp:13,max:24},'con escudo, el fallo no resta');assert.equal((await C(9,'esc')).s,409,'ya respondida');
  const g2=await G(9,MAR);assert.deepEqual([g2.e[9],g2.gasto[10],g2.com],[a9.e,{t:'f50',x:f.x},{f50:0,esc:0}]);assert.deepEqual((await P(9,MAR,{dia:'2026-12-29',hora:9,o:1})).e,a9.e);
  // Repaso y cartas: se guarda solo lo respondido hoy y vuelve con su solución; no se pone una carta sin ganarla.
  assert.equal((await R('/guardar',MAR,{id:ids[5]})).s,403);const gu=await R('/guardar',MAR,{id:ids[0]});assert.deepEqual(Object.keys(gu.guard),[String(ids[0])]);const S=async()=>srv.fetch(new Request('https://x/dia/guardadas?opo=bcm&yo=p9',{headers:await cab(9,MAR)}),env,{},()=>MAR).then(r2),s1=await S();
  assert.deepEqual(s1.guardadas.map(x=>[x.q.id,x.a,x.q.c]),[[ids[0],mal(ids[0]),buena(ids[0])]],'con la que marcó, aunque la salvara el escudo');assert.deepEqual((await R('/guardar',MAR,{id:ids[0],si:false})).guard,{});
  sq.exec("UPDATE bcm_exp SET x=100 WHERE pid='p9'");assert.equal((await R('/carta',MAR,{p:1})).s,400);sq.exec("UPDATE bcm_exp SET x=2200 WHERE pid='p9'");assert.deepEqual((await R('/carta',MAR,{v:2})).carta,{p:0,v:2});assert.deepEqual((await R('/carta',MAR,{p:1})).carta,{p:1,v:2});assert.equal((await R('/carta',MAR,{p:3})).s,400);assert.deepEqual((await R('/carta',MAR,{v:1})).carta,{p:1,v:2},'lo descubierto no se tapa');
  assert.deepEqual((await G(9,MAR)).carta,{p:1,v:2});assert.equal((await G(9,MAR,'/test/ranking')).filas.find(q=>q.id==='p9').c,1);
  // Dos dispositivos a la vez (31/12): vale la primera; la otra lo dice y no deja un acierto apuntado como fallo.
  const du=()=>JSON.parse(sq.prepare("SELECT j FROM test_duelo WHERE pid='p9' AND opo='bcm'").get().j),D29=Date.parse('2026-12-29')/864e5,pr=env.DB.prepare;let n=0,suelta,llega;const las2=new Promise(r=>{suelta=r}),una=new Promise(r=>{llega=r});
  env.DB.prepare=q=>{const x=pr(q);return /^SELECT id, a FROM bcm_dia_resp WHERE pid/.test(q)?{bind:(...a)=>({first:async()=>{const r=await x.bind(...a).first();if(++n===1)llega();if(n===2)suelta();if(n<=2)await las2;return r}})}:x};
  const da=o=>P(9,MAR,{dia:'2026-12-29',hora:17,id:ids[8],o}),pri=da(buena(ids[8]));await una;/* la segunda sale cuando la primera ya ha llegado: si no, a veces ganaba ella */const dos=await Promise.all([pri,da(mal(ids[8]))]);env.DB.prepare=pr;assert.deepEqual(dos.map(x=>[!!x.ya,x.e.a]),[[false,buena(ids[8])],[true,buena(ids[8])]]);
  assert.equal(ids[8] in du(),false);assert.equal(JSON.parse(sq.prepare("SELECT j FROM test_vistas WHERE pid='p9'").get().j)[ids[8]][0],1);
  assert.equal((await P(9,MAR,{dia:'2026-12-29',hora:18,id:ids[8],o:0})).s,409,'la respuesta de otra pregunta no vale');
  // El fallo y la en blanco, al duelo de mañana.
  await P(9,MAR,{dia:'2026-12-29',hora:18,id:ids[9],o:mal(ids[9])});await P(9,MAR,{dia:'2026-12-29',hora:19,id:ids[10],o:null});assert.deepEqual([9,10].map(i=>du()[ids[i]]),[[mal(ids[9]),1,D29+1,0],[-1,1,D29+1,0]]);
  sq.exec("DELETE FROM bcm_tir;DELETE FROM bcm_gasto;DELETE FROM bcm_dia_resp WHERE dia='2026-12-29'");});

test('desempate de la Comunidad de Madrid: un minuto, solo con empate y abierto, un intento, y los puntos los pone el servidor',async()=>{
  const {CUANTAS}=await import('../psico-facil.js'),SAB=Date.UTC(2027,0,2,19,30),e2={...env,BCM_ABIERTA:'si'},dia='2026-12-30';   // sábado, 20:30 en Madrid
  const pone=(p,ok,ko)=>{for(let i=0;i<ok+ko;i++)sq.prepare('INSERT INTO bcm_dia_resp (dia,pid,hora,id,a,ok,t) VALUES (?,?,?,1,0,?,1)').run(dia,p,9+i,i<ok?1:0)};sq.exec("DELETE FROM test_tandas WHERE tipo GLOB 'bcm-*';DELETE FROM bcm_dia_resp");pone('p1',5,1);pone('p2',5,1);pone('p9',6,0);
  const P=async(k,ruta,t,d={})=>{const r=await srv.fetch(new Request('https://x/dia/desempate'+ruta,{method:'POST',headers:{authorization:'Bearer '+await sesion('u'+k,t)},body:JSON.stringify({yo:'p'+k,opo:'bcm',...d})}),e2,{},()=>t);return {s:r.status,...await r.json()}};
  assert.equal((await P(1,'/empezar',SAB-36e5)).s,403,'a las 19:30, cerrado');assert.equal((await P(9,'/empezar',SAB)).s,403,'sin empate');assert.equal((await P(1,'/va',SAB,{a:[1]})).s,409);
  const x=await P(1,'/empezar',SAB),b=x.qs.map(q=>q.c),mal=o=>(o+1)%4;assert.deepEqual([x.qs.length,x.queda,x.fin,x.a],[CUANTAS,6e4,false,[]]);
  assert.equal((await P(1,'/va',SAB+2e3,{a:b.slice(0,2)})).pts,20);let y=await P(1,'/va',SAB+4e3,{a:[...b.slice(0,3),mal(b[3])]});assert.deepEqual([y.pts,y.mejor,y.aciertos,y.fallos],[40,3,3,1],'10, 10 y, al tercero, 20');
  y=await P(1,'/va',SAB+5e3,{a:b.slice(0,4)});assert.equal(y.pts,40,'lo marcado no se cambia');assert.equal((await P(1,'/va',SAB+5e3,{a:b.slice(0,2)})).a.length,4,'ni se acorta');for(const a of ['x',[7],Array(CUANTAS+1).fill(0),[null]])assert.equal((await P(1,'/va',SAB+5e3,{a})).s,400);
  y=await P(1,'/empezar',SAB+3e4);assert.deepEqual([y.a.length,y.queda,y.qs.length],[4,3e4,CUANTAS],'salir no para el tiempo');y=await P(1,'/va',SAB+61e3,{a:[...b.slice(0,3),mal(b[3]),b[4]],fin:true});assert.deepEqual([y.pts,y.fin],[50,true],'la última puede llegar un poco tarde');
  assert.equal((await P(1,'/va',SAB+62e3,{a:[...b.slice(0,3),mal(b[3]),b[4],b[5]]})).pts,50,'acabado');assert.equal('qs' in await P(1,'/empezar',SAB+63e3),false,'un solo intento');
  const z=await P(2,'/empezar',SAB);assert.deepEqual(z.qs,x.qs,'las mismas para los dos');await P(2,'/va',SAB+1e3,{a:b.slice(0,1)});assert.equal((await P(2,'/va',SAB+9e4,{a:b.slice(0,9)})).pts,10,'fuera de tiempo no cuenta');
  const F=(await srv.fetch(new Request('https://x/test/ranking?opo=bcm&yo=p2',{headers:{authorization:'Bearer '+await sesion('u2',SAB+4e5)}}),e2,{},()=>SAB+4e5).then(r=>r.json())).filas,R=globalThis.Ranking.crear({ahora:()=>({key:'2027-01-02',hour:20,min:40})});assert.deepEqual(R.filas(F,'2026-12-28').map(r=>[r.id,r.pos]),[['p9',1],['p1',2],['p2',3]]);
  sq.exec("DELETE FROM bcm_des;DELETE FROM bcm_desempate;DELETE FROM bcm_dia_resp");});

test('la Comunidad de Madrid, abierta: quien no paga tiene Hoy, el ranking y la demo; Test y mazos, solo con lo suyo pagado',async()=>{
  const {TEMA_BCM,TEMA_PSI}=await import('../servidor/src/demo.js'),E=EXAMENES.bcm,T=Date.UTC(2027,0,4,11,30);assert.deepEqual(Object.keys(TEMA_BCM).sort(),[...E.TEMAS].sort());for(const [t,L] of Object.entries(TEMA_BCM)){assert.equal(new Set(L).size,10,t);assert.ok(L.every(id=>Math.floor(id/1000)-900===parseInt(t)),t);}
  const F={'/mazos.json':[{sk:'a'.repeat(20),nombre:'M'},{sk:'b'.repeat(20),nombre:'C',opo:'bcm'}],'/demo.json':{sk:'c'.repeat(20)},'/demo-bcm.json':{sk:'d'.repeat(20)}};for(const k of 'abcd')F[`/${k.repeat(20)}/lista.json`]={k};
  const e2={...env,ASSETS:{fetch:async u=>{const x=F[new URL(u).pathname];return x?Response.json(x):new Response('',{status:404})}}},n=2,cab={authorization:'Bearer '+await sesion('u2',T)};
  const G=async ruta=>{const r=await srv.fetch(new Request(`https://x${ruta}${ruta.includes('?')?'&':'?'}yo=p2`,{headers:cab}),e2,{},()=>T);return {s:r.status,...await r.json()}},P=async(ruta,d)=>{const r=await srv.fetch(new Request('https://x'+ruta,{method:'POST',headers:cab,body:JSON.stringify({yo:'p2',...d})}),e2,{},()=>T);return {s:r.status,...await r.json()}},L=k=>G('/mazos/lista?sk='+k.repeat(20));
  for(const id of TEMA_BCM[E.TEMAS[0]])sq.prepare('INSERT OR REPLACE INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,t:E.TEMAS[0],q:'D'+id,o:['a','b','c','d'],c:2,porque:'X',fallo:['','','',''],f:'F'}));for(const t in TEMA_PSI)for(const id of TEMA_PSI[t])sq.prepare('INSERT OR REPLACE INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,t,q:'D'+id,o:['a','b','c','d'],c:2}));sq.exec("DELETE FROM indice;INSERT INTO indice SELECT json_extract(j,'$.t'),IFNULL(json_extract(j,'$.src.m'),''),json_group_array(id),'[]','[]' FROM preguntas GROUP BY 1,2");
  const D={tipo:'tema',temas:[E.TEMAS[0]],opo:'bcm'},T2=T+36e5;
  // Cerrada: nada, ni la demo.
  for(const r of [await G('/dia?opo=bcm'),await G('/test/ranking?opo=bcm'),await G('/comunidad?opo=bcm'),await P('/test/demo',D),await P('/test/demo',{...D,opo:'psi',temas:['Series']}),await P('/test/duelo',{opo:'bcm'}),await L('d'),await L('b')])assert.equal(r.s,403);const c=await G('/mazos?opo=bcm');assert.deepEqual([c.acceso,c.mazos,c.demo],[false,[],undefined]);assert.equal((await G('/test?opo=bcm')).acceso,false);
  e2.BCM_ABIERTA='si';
  assert.equal((await G('/dia?opo=bcm')).ids.length,12);assert.equal((await G('/test/ranking?opo=bcm')).s,200);assert.equal((await G('/comunidad?opo=bcm')).s,200);
  const d=await P('/test/demo',D);assert.deepEqual(d.preguntas.map(q=>q.id),TEMA_BCM[E.TEMAS[0]]);assert.equal(d.preguntas[0].o.length,4);assert.equal((await P('/test/demo',{...D,temas:['ACS']})).s,400);assert.equal((await P('/test/duelo',{opo:'bcm'})).n,1,'uno al día');
  assert.equal((await P('/test/duelo/demo',{opo:'bcm',ids:d.preguntas.map(q=>q.id),a:d.preguntas.map(()=>3)})).s,200);
  // El psicotécnico: 5 de cada tipo, siempre las mismas; Cuadros y Texto, un grupo entero y en su orden.
  assert.deepEqual(Object.keys(TEMA_PSI),EXAMENES.psi.TEMAS);for(const t in TEMA_PSI){assert.equal(new Set(TEMA_PSI[t]).size,5,t);if(EXAMENES.psi.grupos.includes(t))assert.deepEqual(TEMA_PSI[t],[0,1,2,3,4].map(k=>TEMA_PSI[t][0]+k));assert.deepEqual((await P('/test/demo',{tipo:'tema',opo:'psi',temas:[t]})).preguntas.map(q=>q.id),TEMA_PSI[t],t);}
  // Todos a la vez: 10, dos de cada tipo y seguidas.
  assert.deepEqual((await P('/test/demo',{...D,opo:'psi',temas:EXAMENES.psi.TEMAS})).preguntas.map(q=>q.id),EXAMENES.psi.TEMAS.flatMap(t=>TEMA_PSI[t].slice(0,2)));
  assert.equal((await P('/test/demo',{...D,opo:'psi'})).s,400);assert.ok(sq.prepare("SELECT 1 AS si FROM demos WHERE pid='p2' AND que='bcm-psi'").get());
  const nada=async()=>{for(const r of [await P('/test/empezar',{tipo:'sim',opo:'bcm'}),await P('/test/empezar',{tipo:'sim',opo:'psi'}),await L('b')])assert.equal(r.s,403)};await nada();assert.equal((await L('d')).s,200);assert.equal((await G('/mazos?opo=bcm')).demo.sk,'d'.repeat(20));
  // Con todo lo del Ayuntamiento pagado, igual.
  const lic=p=>sq.prepare('INSERT INTO licencias (pid,producto,hasta,ref) VALUES (?,?,?,?)').run('p2',p,T+DIA,'s');lic('test');lic('mazos');await nada();assert.equal((await L('a')).s,200);
  sq.exec("DELETE FROM licencias");lic('bcm-test');lic('bcm-mazos');assert.equal((await P('/test/empezar',{tipo:'sim',opo:'bcm'})).preguntas.length>100,true);assert.equal((await L('b')).s,200);assert.equal((await L('a')).s,403,'y al revés');assert.equal((await P('/test/empezar',{tipo:'sim'})).s,403);assert.equal((await P('/test/rapidas',{opo:'bcm',temas:[],n:25})).s,404);
  assert.deepEqual((await G('/mazos?opo=bcm')).mazos.map(m=>m.nombre),['C']);assert.deepEqual((await G('/mazos')).mazos,[]);assert.equal((await P('/test/duelo',{opo:'bcm'})).n,5);sq.exec("DELETE FROM licencias");});
test('la Comunidad de Madrid sin cuenta: cerrada, nada; abierta, las de bienvenida, las demos y su texto; al crear la cuenta no se repiten',async()=>{
  const {BIENVENIDA_BCM:B,TEMA_BCM,TEMA_PSI}=await import('../servidor/src/demo.js'),E=EXAMENES.bcm,T=Date.UTC(2027,0,5,11,30),e2={...env},cab={authorization:'Bearer '+await sesion('u78',T)},t1=E.TEMAS[0];
  const F=async(ruta,d,t=T,h=cab,yo='')=>{const r=await srv.fetch(d?new Request('https://x'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo,...d})}):new Request('https://x'+ruta,{headers:h}),e2,{},()=>t);return {s:r.status,...await r.json()}};
  for(const id of B)sq.prepare('INSERT OR REPLACE INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,t:E.TEMAS[Math.floor(id/1000)-901],q:'P'+id,o:['a','b','c','d'],c:1,porque:'X',te:['Art. 1',0],src:{m:'cm'}}));
  for(const [t,L] of [[t1,TEMA_BCM[t1]],['Series',TEMA_PSI.Series]])for(const id of L)sq.prepare('INSERT OR REPLACE INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,t,q:'D'+id,o:['a','b','c','d'],c:2}));
  sq.exec("DELETE FROM indice;INSERT INTO indice SELECT json_extract(j,'$.t'),IFNULL(json_extract(j,'$.src.m'),''),json_group_array(id),'[]','[]' FROM preguntas GROUP BY 1,2");sq.prepare('INSERT OR REPLACE INTO textos VALUES (?,?)').run(B[0],JSON.stringify(['Art. 1','','Ley','{Uno}.',0]));
  const D={opo:'bcm',tipo:'tema',temas:[t1]},P={opo:'psi',tipo:'tema',temas:['Series']},I='/dia/invitado?opo=bcm';
  assert.equal((await F(I)).nuevo,null);for(const [r,b] of [['/test/demo',D],['/test/demo',P],['/test/duelo',{opo:'bcm'}],['/test/texto',{id:B[0]}]])assert.ok((await F(r,b)).s>=400,r);
  e2.BCM_ABIERTA='si';const {nuevo:n}=await F(I);assert.deepEqual(n.ids,[...B.slice(0,4),...Array(8).fill(null)]);assert.equal(n.banco.length,4);assert.ok(n.banco.every(q=>q.c===1&&q.te[2]===1&&!q.src));assert.equal((await F(I,null,Date.UTC(2027,0,3,11))).nuevo,null,'en domingo, nada');
  assert.equal((await F('/test/demo',D)).preguntas.length,10);assert.equal((await F('/test/demo',P)).preguntas.length,5);assert.equal((await F('/test/texto',{id:B[0]})).texto[0],'Art. 1');
  await F('/test/duelo/demo',{opo:'bcm',ids:TEMA_BCM[t1],a:TEMA_BCM[t1].map(()=>0)});assert.equal((await F('/test/duelo',{opo:'bcm'})).n,1);
  for(const [r,b] of [['/test/empezar',{tipo:'sim',opo:'bcm'}],['/test/empezar',{tipo:'sim',opo:'psi'}],['/test/texto',{id:901500}],['/dia/responder',{opo:'bcm',dia:'2027-01-05',hora:9,o:1}]])assert.equal((await F(r,b)).s,403,r);assert.equal((await F('/test/ranking?opo=bcm&yo=')).s,403);
  // Las hizo ayer sin cuenta y hoy la crea: hoy, las de todos.
  for(const m of ['8','9'])FB['devices/u7'+m]={pid:'p7'+m,key:'k7'+m},FB['perfiles/k7'+m]={pid:'p7'+m,nombre:'N'+m};
  const c9={authorization:'Bearer '+await sesion('u79',T)};await F('/dia/estreno',{opo:'bcm',dia:'2027-01-04'},T,cab,'p78');await F('/dia/estreno',{opo:'bcm',dia:'2027-01-09'},T,c9,'p79');
  const h8=(await F('/dia?opo=bcm&yo=p78')).ids,h9=(await F('/dia?opo=bcm&yo=p79',null,T,c9)).ids;assert.ok(!h8.some(id=>B.includes(id)));assert.equal(h9[0],B[0],'una fecha de después no vale: hoy es su primer día');
  // Entró y no respondió ninguna: otro día, también las de bienvenida. Respondida una, al siguiente ya no; y a quien las hizo sin cuenta, nunca.
  const de=async(p,t)=>({authorization:'Bearer '+await sesion('u'+p.slice(1),t)}),ve=async(p,t)=>(await F('/dia?opo=bcm&yo='+p,null,t,await de(p,t))).ids[0]===B[0],T2=T+DIA,T3=T2+DIA;assert.equal(await ve('p79',T2),true);assert.equal(await ve('p78',T2),false);
  assert.equal((await F('/dia/responder',{opo:'bcm',dia:'2027-01-06',hora:9,o:1},T2,await de('p79',T2),'p79')).s,200);assert.equal(await ve('p79',T2),true,'el mismo día sigue con ellas');assert.equal(await ve('p79',T3),false);assert.equal(await ve('p79',T3+DIA),false);
});
test('servidor: avance de lo importante y porcentajes desde 20 respuestas, contando solo la primera vez de cada uno',async()=>{
  const T=AHORA+300*DIA,id=sq.prepare("SELECT id FROM preguntas WHERE json_extract(j,'$.t')='EPI' AND id<900000").all().map(x=>x.id);sq.exec('DELETE FROM niveles;DELETE FROM test_vistas;DELETE FROM test_tandas;DELETE FROM test_conteo');sq.prepare("INSERT INTO niveles VALUES ('clave',?)").run(JSON.stringify(id));
  const r=await pide(9,'/empezar',{tipo:'tema',temas:['EPI'],n:10},T),[h0,total]=r.av.EPI;assert.equal(h0,0);assert.ok(total>=10);assert.ok(r.preguntas.every(q=>q.cl===1&&!('votos' in q)));
  await pide(9,'/acabar',{id:r.id,a:r.preguntas.map((q,i)=>i<6?q.c:i<9?(q.c+1)%3:null)},T);assert.equal(sq.prepare('SELECT SUM(o0+o1+o2+o3) n FROM test_conteo').get().n,9);
  sq.prepare('UPDATE test_conteo SET o0=19').run();sq.prepare('INSERT INTO test_conteo (id,o1) SELECT value,25 FROM json_each(?) WHERE 1 ON CONFLICT DO NOTHING').run(JSON.stringify(id));
  const b=await pide(9,'/empezar',{tipo:'tema',temas:['EPI'],n:20},T+DIA);assert.deepEqual(b.av.EPI,[6,total]);for(const q of b.preguntas)assert.equal(q.votos.length,3);assert.equal(b.preguntas.filter(q=>!q.cl).length,b.preguntas.filter(q=>r.preguntas.slice(0,6).some(x=>x.id===q.id)).length);
  const antes=sq.prepare('SELECT SUM(o0+o1+o2+o3) n FROM test_conteo').get().n,nuevas=b.preguntas.filter(q=>!r.preguntas.slice(0,9).some(x=>x.id===q.id)).length;await pide(9,'/acabar',{id:b.id,a:b.preguntas.map(q=>q.c)},T+DIA);
  assert.equal(sq.prepare('SELECT SUM(o0+o1+o2+o3) n FROM test_conteo').get().n,antes+nuevas,'repetida, no cuenta');
});
