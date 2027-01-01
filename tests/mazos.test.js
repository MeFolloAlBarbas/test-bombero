// Mazos de la plataforma, de punta a punta: .apkg inventado → scripts/mazos-servidor.mjs → servidor (SQLite real, Firebase simulado) → Monkey.
import {baseDatos,firma,jwk} from './servidor-prueba.js';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import srv from '../servidor/src/index.js';import {generar} from '../scripts/mazos-servidor.mjs';import {exportApkg} from '../monkey/anki-export.js';import {huella,compacta,expande,} from '../monkey/plataforma.js';import {topeDia} from '../monkey/abiertos.js';import {datos as datosLarga} from '../monkey/larga.js';
const LARGA='<!--larga {"p":"¿Está?","e":"Una [escena].","l":["Uno"],"f":[["a",1,""],["b",0,"No."]],"x":["¿Cuál?",["a","b","c"],0]}-->';
let hay=true;try{await import('fake-indexeddb/auto');}catch{hay=false;}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mazos-')),AHORA=Date.UTC(2026,11,16,11),DIA=864e5,N=130;
async function publica(version,cambia=x=>x,quita=[]){const de=path.join(tmp,'apkg');fs.mkdirSync(de,{recursive:true});
  const deck={id:'d',name:'Prueba α',sourceDeckId:'1796'},cards=[];
  for(let i=1;i<=N;i++){if(quita.includes(i))continue;const f=cambia({P:`Pregunta ${i}?`,R:(i===10?LARGA:'')+`Respuesta ${i} <img src=${i===3?'f3.png':`"f${i%5}.png"`}>`},i);cards.push({id:'c'+i,deckId:'d',sourceCardId:String(9000+i),frontHtml:f.P,backHtml:f.P+'<hr id="answer">'+f.R,phase:'new',ordinal:0,sourceOrder:i});}
  const media=[0,1,2,3,4].map(i=>({id:'m'+i,name:`f${i}.png`}));
  const {blob}=await exportApkg({deckIds:new Set(['d']),decks:[deck],cards,notes:[],templates:[],media,getMedia:async id=>new Blob(['imagen '+id]),today:'2026-01-01'});
  fs.writeFileSync(path.join(de,'Prueba α.apkg'),Buffer.from(await blob.arrayBuffer()));
  return (await generar(de,path.join(tmp,'pub'),{demo:null,elegidos:['Prueba α'],indice:[{nombre:'Prueba α.apkg',mazo:'Prueba α',tipo:'principal',tarjetas:cards.length,version}]}))[0];}
const {sq,DB}=baseDatos();
const env={DB,ASSETS:{async fetch(u){const f=path.join(tmp,'pub',new URL(u).pathname);return fs.existsSync(f)?new Response(fs.readFileSync(f)):new Response('',{status:404})}}};
const sesion=firma;
const FB={'admins/u9':{pid:'p9'}};for(const n of [1,2,3,9]){FB[`devices/u${n}`]={pid:'p'+n,key:'k'+n};FB[`perfiles/k${n}`]={pid:'p'+n,nombre:'N'+n}}
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('{}',{status:404})};
async function pide(n,ruta,datos,ahora=AHORA){const h={authorization:'Bearer '+await sesion('u'+n,ahora)};
  return srv.fetch(datos?new Request('https://x/mazos'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:'p'+n,...datos})}):new Request(`https://x/mazos${ruta}${ruta.includes('?')?'&':'?'}yo=p${n}`,{headers:h}),env,{},()=>ahora);}
const ok=async r=>{const j=await r.json();if(!r.ok)throw Object.assign(new Error(j.error),{estado:r.status});return j;};
const api=(n,x={})=>({ahora:AHORA,async mazos(){return ok(await pide(n,'',null,this.ahora))},async lista(sk){return ok(await pide(n,'/lista?sk='+sk,null,this.ahora))},async tarjetas(sk,ids){return ok(await pide(n,'/tarjetas',{sk,ids},this.ahora))},
async paquete(p){const r=await srv.fetch(new Request('https://x/mazos/paquete',{method:'POST',body:JSON.stringify(p)}),env,{},()=>this.ahora);if(!r.ok)throw new Error('imagen');this.paquetes=(this.paquetes||0)+1;return new Uint8Array(await r.arrayBuffer())},...x});
const ids=(a,z)=>Array.from({length:z-a+1},(_,i)=>String(9000+a+i));

test('compactar y expandir deja las filas idénticas',()=>{const L=[{a:1,b:[1]},{a:1,b:[2],c:null},{b:[1]}];assert.deepEqual(expande(compacta(L)),L);});
let info;
test('servidor: sin acceso no se ve nada; el administrador lo da y lo quita',async()=>{
  info=await publica('1.0');assert.equal(info.n,N);
  assert.deepEqual(await ok(await pide(1,'')),{acceso:false,mazos:[]});for(const r of [pide(1,'/lista?sk='+info.sk),pide(1,'/tarjetas',{sk:info.sk,ids:ids(1,1)}),pide(1,'/acceso',{pid:'p1',dar:true})])assert.equal((await r).status,403);
  assert.equal((await srv.fetch(new Request(`https://x/${info.sk}/b0.json`),env,{},()=>AHORA)).status,404,'los archivos no se sirven sueltos');
  for(const p of ['p1','p2'])await ok(await pide(9,'/acceso',{pid:p,dar:true}));assert.equal((await ok(await pide(1,''))).mazos[0].huella,info.huella);
  await ok(await pide(9,'/acceso',{pid:'p3',dar:true}));assert.deepEqual((await ok(await pide(9,'/acceso',{pid:'p3',dar:false}))).con.sort(),['p1','p2']);assert.equal((await pide(3,'/lista?sk='+info.sk)).status,403);
  const paga=(producto,hasta)=>sq.prepare('INSERT INTO licencias (pid, producto, hasta) VALUES (?,?,?) ON CONFLICT (pid, producto) DO UPDATE SET hasta=excluded.hasta').run('p3',producto,hasta);
  paga('test',AHORA+DIA);assert.equal((await ok(await pide(3,''))).acceso,false,'pagar Test no abre los mazos');
  paga('mazos',AHORA+DIA);assert.equal((await ok(await pide(3,''))).acceso,true,'pagado y en fecha');assert.equal((await pide(3,'/lista?sk='+info.sk)).status,200);
  paga('mazos',AHORA-1);assert.equal((await ok(await pide(3,''))).acceso,false,'caducado');assert.equal((await pide(3,'/lista?sk='+info.sk)).status,403);
  sq.exec('DELETE FROM licencias');
});
test('servidor: la lista no lleva texto, las tandas tienen tope y las imágenes caducan',async()=>{
  const L=await (await pide(1,'/lista?sk='+info.sk)).text();assert.ok(!/Pregunta|Respuesta/.test(L));
  assert.equal((await pide(1,'/tarjetas',{sk:info.sk,ids:ids(1,61)})).status,400);assert.equal((await pide(1,'/tarjetas',{sk:'../m',ids:ids(1,1)})).status,400);
  const r=await ok(await pide(1,'/tarjetas',{sk:info.sk,ids:['9001','1','constructor']}));assert.deepEqual(Object.keys(r.tarjetas),['9001'],'un id inventado no devuelve nada');
  const p=r.paquetes[0],pe=(x,t=AHORA)=>srv.fetch(new Request('https://x/mazos/paquete',{method:'POST',body:JSON.stringify({...p,faltan:[0],...x})}),env,{},()=>t).then(async q=>{await q.arrayBuffer().catch(()=>{});return q.status;});
  assert.equal(await pe(),200);assert.equal(await pe({},AHORA+16*6e4),403);assert.equal(await pe({l:['0'.repeat(64)]}),403,'una lista cambiada no vale');for(const faltan of [[],[0,0],[9],['0']])assert.equal(await pe({faltan}),400);
});
test('servidor: 100 nuevas al día en diciembre como mucho; volver a pedirlas no cuenta',async()=>{
  sq.prepare('INSERT INTO maz_entregas VALUES (?,?,?,?)').run('p2','2026-12-16','otro',JSON.stringify(Array.from({length:90},(_,i)=>i)));
  let r=await ok(await pide(2,'/tarjetas',{sk:info.sk,ids:ids(1,20)}));assert.equal(Object.keys(r.tarjetas).length,10);assert.equal(r.tope,'dia');
  r=await ok(await pide(2,'/tarjetas',{sk:info.sk,ids:ids(1,10)}));assert.equal(Object.keys(r.tarjetas).length,10);assert.equal(r.tope,false);
  r=await ok(await pide(2,'/tarjetas',{sk:info.sk,ids:ids(1,20)},AHORA+DIA));assert.equal(Object.keys(r.tarjetas).length,20,'al día siguiente, sí');sq.exec("DELETE FROM maz_entregas");assert.deepEqual(['2027-01-01','2027-02-01','2027-03-31','2027-04-01','2027-06-30','2027-07-01','2026-12-31'].map(topeDia),[100,115,135,180,180,100,100],'sube al acercarse julio');
});
test('servidor: muchas peticiones a la vez no se saltan el tope',async()=>{
  sq.prepare('INSERT INTO maz_entregas VALUES (?,?,?,?)').run('p2','2026-12-16','otro',JSON.stringify(Array.from({length:50},(_,i)=>i)));
  // Las cinco leen lo entregado antes de que ninguna escriba.
  let leen=0,sigue;const todas=new Promise(si=>{sigue=si;}),antes=env.DB.prepare;env.DB.prepare=q=>{const x=antes(q);return /^SELECT mazo, dia, ids/.test(q)?{bind:(...a)=>({all:async()=>{const r=await x.bind(...a).all();if(++leen===5)sigue();await todas;return r;}})}:x;};
  const R=await Promise.all([1,21,41,61,81].map(a=>pide(2,'/tarjetas',{sk:info.sk,ids:ids(a,a+19)}))).finally(()=>{env.DB.prepare=antes;});assert.ok(R.some(r=>r.status===429));
  const n=(await Promise.all(R.filter(r=>r.ok).map(r=>r.json()))).reduce((x,r)=>x+Object.keys(r.tarjetas).length,0);assert.ok(n<=50,'han salido '+n);
  assert.ok(sq.prepare("SELECT SUM(json_array_length(ids)) n FROM maz_entregas WHERE pid='p2'").get().n<=100);sq.exec('DELETE FROM maz_entregas');
});
test('servidor: con 400 nuevas sin estudiar no llegan más; al estudiarlas o a la semana, sí',async()=>{
  const D='2026-12-1',mete=(dia,a,n,mazo='otro')=>sq.prepare('INSERT INTO maz_entregas VALUES (?,?,?,?)').run('p2',D+dia,mazo,JSON.stringify(Array.from({length:n},(_,i)=>String(a+i)))),
    da=async ahora=>{const r=await ok(await pide(2,'/tarjetas',{sk:info.sk,ids:ids(1,20)},ahora));sq.prepare('DELETE FROM maz_entregas WHERE mazo=?').run(info.sk);return [Object.keys(r.tarjetas).length,r.tope];};
  mete(4,0,300);mete(5,300,95);assert.deepEqual(await da(),[5,'estudiar']);mete(3,900,50);assert.deepEqual(await da(),[0,'estudiar']);
  // Estudia 50 de la foto y 10 de un envío sin juntar, una de ellas repetida; y 6 de la Comunidad de Madrid, que van en su espacio.
  const foto=sq.prepare("INSERT INTO mk_estado VALUES (?,?,'{}',1)");for(let i=0;i<50;i++)foto.run('p2','c:anki-card:otro:'+i);
  sq.prepare("INSERT INTO mk_envios (pid,dev,t,e) VALUES ('p2','d',1,?)").run(JSON.stringify(Object.fromEntries(Array.from({length:10},(_,i)=>['c:anki-card:otro:'+(49+i),{s:{},m:1}]))));
  assert.deepEqual(await da(),[14,'estudiar']);for(let i=0;i<6;i++)foto.run('p2|bcm','c:anki-card:otro:'+(900+i));assert.deepEqual(await da(),[20,false]);
  sq.exec("DELETE FROM mk_estado;DELETE FROM mk_envios");assert.deepEqual(await da(),[0,'estudiar']);assert.deepEqual(await da(AHORA+6*DIA),[20,false],'lo de hace más de una semana no cuenta');sq.exec('DELETE FROM maz_entregas');
});
test('Monkey: el mazo aparece, se rellena, se corrige y se retira sin perder progreso',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB,getAll,getOne,putOne}=await import('../monkey/storage.js'),{mergeActiveRows}=await import('../monkey/backup.js'),{analyzeAnkiFile,stageAndActivateImport}=await import('../monkey/anki-import.js'),{ponerseAlDia,rellenar,faltaTexto,mazosPuestos}=await import('../monkey/plataforma.js');
  const ver=async db=>{const [c,gc,ag]=await Promise.all([getAll(db,'cards'),getAll(db,'generationCards'),getOne(db,'meta','activeGenerationIds')]);return mergeActiveRows(c,gc,{activeGens:new Set(ag?.value||[]),store:'cards'}).sort((a,b)=>a.sourceOrder-b.sourceOrder);};
  const db=await openMonkeyDB('plat'),A=api(1);let r=await ponerseAlDia(db,A,await ver(db));assert.equal(r.hechos[0].nuevas,N);
  let v=await ver(db);assert.equal(v.length,N);assert.ok(v.every(faltaTexto));assert.equal((await ponerseAlDia(db,A,v)).hechos.length,0,'la segunda vez no hace nada');
  assert.equal((await rellenar(db,A,v.slice(0,70))).hechas,70);v=await ver(db);assert.equal(v.filter(faltaTexto).length,60);assert.match(v[0].frontHtml,/Pregunta 1\?/);assert.equal((await getAll(db,'media')).length,5);
  // Igual que importando el archivo a mano: mismos ids y mismo texto.
  const an=await analyzeAnkiFile(new File([fs.readFileSync(path.join(tmp,'apkg','Prueba α.apkg'))],'Prueba α.apkg')),otra=new Map(an.cards.map(c=>[c.id,c]));for(const c of v.slice(0,70))assert.equal(await huella(c),await huella(otra.get(c.id)));
  // Estudia la 1 y la 2; se publica una versión que corrige la 1 y la 100, añade nada y retira la 2.
  for(const i of [0,1])await putOne(db,'cards',{...v[i],phase:'review',dueDay:'2026-12-20',nominalInterval:6,monkeyReviewCount:4});
  const antes=info.huella;info=await publica('1.1',(f,i)=>i===1||i===100?{...f,R:'CORREGIDA '+i}:f,[2]);assert.notEqual(info.huella,antes);
  // Se corta a mitad: todo queda como estaba y el siguiente intento termina.
  const roto=api(1,{async tarjetas(){throw new Error('sin conexión')}});assert.equal((await ponerseAlDia(db,roto,await ver(db))).fallo.message,'sin conexión');v=await ver(db);assert.equal(v.length,N);assert.match(v[0].backHtml,/Respuesta 1 /);
  const mala=api(1,{async tarjetas(...a){const x=await api(1).tarjetas(...a);for(const c of Object.values(x.tarjetas))c.backHtml+='!';return x}});assert.match((await ponerseAlDia(db,mala,v)).fallo.message,/incompleta/);assert.match((await ver(db))[0].backHtml,/Respuesta 1 /);
  r=await ponerseAlDia(db,A,v);assert.deepEqual([r.hechos[0].cambiadas,r.hechos[0].retiradas,r.hechos[0].nuevas],[1,1,0]);
  v=await ver(db);assert.match(v[0].backHtml,/CORREGIDA 1$/);assert.deepEqual([v[0].phase,v[0].dueDay,v[0].nominalInterval,v[0].monkeyReviewCount],['review','2026-12-20',6,4]);
  const dos=v.find(c=>c.sourceCardId==='9002');assert.ok(dos.deletedAt,'la retirada va a la papelera');assert.equal(dos.monkeyReviewCount,4,'con su historial');assert.equal((await getAll(db,'media')).length,5);
  sq.exec('DELETE FROM maz_entregas');   // otro día: el tope del día ya se había gastado
  await rellenar(db,A,v);v=await ver(db);assert.ok(!v.some(faltaTexto));assert.match(v.find(c=>c.sourceCardId==='9100').backHtml,/CORREGIDA 100/);assert.equal((await mazosPuestos(db))[info.sk].version,'1.1');
  // La copia de seguridad lleva el progreso, nunca el contenido.
  const {exportMonkeyBackup}=await import('../monkey/backup.js'),copia=Buffer.from(await (await exportMonkeyBackup(db)).arrayBuffer()).toString('latin1');assert.ok(!/Pregunta \d|Respuesta \d|CORREGIDA|imagen m/.test(copia));assert.ok(copia.includes('"monkeyReviewCount":4'));
  // Otra persona que ya había importado el archivo viejo a mano: pasa a la versión oficial y conserva su progreso.
  const d2=await openMonkeyDB('plat2');await stageAndActivateImport(d2,an);let w=await ver(d2);await putOne(d2,'cards',{...w[0],phase:'review',dueDay:'2026-12-22',monkeyReviewCount:2});
  r=await ponerseAlDia(d2,api(2),await ver(d2));assert.deepEqual([r.hechos[0].cambiadas,r.hechos[0].retiradas,r.hechos[0].nuevas],[2,1,0]);
  w=(await ver(d2)).filter(c=>!c.deletedAt);v=v.filter(c=>!c.deletedAt);assert.equal(w[0].dueDay,'2026-12-22');assert.equal(w.length,v.length);for(let i=0;i<w.length;i++)assert.deepEqual([w[i].id,await huella(w[i])],[v[i].id,await huella(v[i])],'las dos personas tienen exactamente lo mismo');
});

test('servidor: «Antes que nadie», lo que le puede salir mañana al más adelantado y Pedro no ha mirado en su versión',async()=>{
  const antes=(n=9,d)=>pide(n,'/antes',d),lista=async()=>(await ok(await antes())).tarjetas,pub=path.join(tmp,'pub'),guarda=fs.readFileSync(path.join(pub,'mazos.json')),sks=['c','d','e'].map(x=>x.repeat(20));sq.exec('DELETE FROM maz_entregas');
  assert.equal((await antes(3)).status,403,'solo el dueño');assert.equal((await antes(3,{sk:sks[0],id:'1',v:''})).status,403);
  const pon=(sk,n,cambios={})=>{fs.mkdirSync(path.join(pub,sk),{recursive:true});fs.writeFileSync(path.join(pub,sk,'orden.json'),JSON.stringify(Array.from({length:n},(_,i)=>String(i+1))));fs.writeFileSync(path.join(pub,sk,'cambiadas.json'),JSON.stringify(cambios));};
  pon(sks[0],900,{2:['2026-12-15','1.3']});pon(sks[1],300);pon(sks[2],50);fs.writeFileSync(path.join(pub,'mazos.json'),JSON.stringify([{sk:sks[0],mazo:'A',p:1002,o:900,n:900},{sk:sks[1],mazo:'L',p:2002,o:300,n:300},{sk:sks[2],mazo:'Extensión de A',p:1003,o:50,n:50},{sk:'f'.repeat(20),mazo:'C',p:1002,o:9,n:9,opo:'bcm'}]));
  try{let L=await lista();assert.equal(L.length,100,'sin compradores, lo del primer día');assert.ok(!L.some(x=>x[0]===sks[2]),'sin extensiones');assert.deepEqual(L.find(x=>x[0]===sks[0]&&x[1]==='2'),[sks[0],'2','2026-12-15','1.3']);
    const n=(L,sk)=>L.filter(x=>x[0]===sk).length;assert.ok(n(L,sks[0])>n(L,sks[1])&&n(L,sks[1])>20);
    await ok(await antes(9,{sk:sks[0],id:'2',v:'1.3'}));await ok(await antes(9,{sk:sks[0],id:'1',v:''}));assert.equal((await lista()).length,98);
    pon(sks[0],900,{2:['2026-12-16','1.4']});assert.equal((await lista()).length,99,'si vuelve a cambiar, vuelve a salir');assert.equal((await antes(9,{sk:'../x',id:'1',v:''})).status,400);
    const da=(pid,dia,sk,n)=>sq.prepare('INSERT INTO maz_entregas VALUES (?,?,?,?)').run(pid,dia,sk,JSON.stringify(Array.from({length:n},(_,i)=>String(i+1))));
    for(const p of ['v1','v2','v3','p9'])sq.prepare("INSERT INTO licencias (pid,producto,hasta) VALUES (?,'mazos',9e15)").run(p);da('gratis','2026-12-16',sks[1],280);da('v1','2026-12-15',sks[0],60);da('v1','2026-12-16',sks[1],40);da('v2','2026-12-16',sks[0],30);da('p9','2026-12-16',sks[0],800);sq.exec("INSERT OR IGNORE INTO maz_duenos VALUES ('p9')");
    assert.equal((await lista()).length,199,'desde el que más lleva, sin contar a Pedro');
    da('v3','2026-12-16',sks[1],290);L=await lista();assert.equal(n(L,sks[1]),290,'uno que se ha centrado en un mazo');
  }finally{fs.writeFileSync(path.join(pub,'mazos.json'),guarda);sq.exec('DELETE FROM maz_entregas;DELETE FROM maz_vistas;DELETE FROM licencias');}
});
test('servidor: a quien paga, las nuevas en el orden del mazo; saltarse las de antes no sirve, y lo que ya tenía no lo atasca',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {ponerseAlDia,rellenar}=await import('../monkey/plataforma.js'),L=JSON.parse(fs.readFileSync(path.join(tmp,'pub',info.sk,'orden.json')));assert.equal(L.length,info.n);
  // Un mazo largo: el mismo contenido con 400 ids.
  const sk='b'.repeat(20),d=path.join(tmp,'pub',sk),O=Array.from({length:400},(_,i)=>String(7e12+i));fs.mkdirSync(d,{recursive:true});fs.writeFileSync(path.join(d,'orden.json'),JSON.stringify(O));fs.writeFileSync(path.join(d,'bloques.json'),JSON.stringify(Object.fromEntries(O.map(i=>[i,0]))));fs.writeFileSync(path.join(d,'b0.json'),JSON.stringify(Object.fromEntries(O.map(i=>[i,{frontHtml:'Pregunta de prueba '+i+'?',backHtml:'Pregunta de prueba '+i+'?<hr id="answer">Una respuesta larga.',fields:{}}]))));
  sq.exec("DELETE FROM maz_entregas;INSERT INTO licencias (pid, producto, hasta) VALUES ('p3','mazos',9e15)");sq.exec("DELETE FROM maz_acceso WHERE pid='p3'");
  const da=(ids,n=3)=>pide(n,'/tarjetas',{sk,ids}).then(ok);let r=await da(O.slice(0,60));assert.equal(Object.keys(r.tarjetas).length,60);assert.equal(r.tope,false);
  r=await da([...O.slice(100,110),...O.slice(300,310)]);assert.deepEqual([Object.keys(r.tarjetas).length,r.tope,r.antes[0],r.antes.length],[10,'orden',O[60],60],'las del final, no');
  r=await da(O.slice(0,5));assert.equal(Object.keys(r.tarjetas).length,5,'las ya entregadas, siempre');
  await ok(await pide(9,'/acceso',{pid:'p2',dar:true}));assert.equal((await da(O.slice(300,310),2)).tope,false,'dado a mano: sin orden');
  // Monkey con una tarjeta de más adelante: se pide lo de antes y al final llega.
  sq.exec('DELETE FROM maz_entregas');const {openMonkeyDB}=await import('../monkey/storage.js'),db=await openMonkeyDB('orden'),c={id:'x',sourceCardId:O[180],collectionId:sk,sinTexto:true};
  r=await rellenar(db,{...api(3),async tarjetas(sk,ids){return ok(await pide(3,'/tarjetas',{sk,ids,v:2}))}},[c]);assert.equal(r.hechas,1);assert.match(c.frontHtml,/Pregunta de prueba/);
  sq.exec("INSERT INTO maz_entregas VALUES ('p3','2026-01-01','otro','[\""+O[399]+"\"]')");assert.equal((await da([O[399]])).tope,false,'la que ha cambiado de mazo consta en el otro');
  sq.exec('DELETE FROM maz_entregas;DELETE FROM licencias');
});
test('servidor: un tema no se empieza hasta que quedan pocas del anterior; lo ya empezado y lo dado a mano, siempre',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const f=path.join(tmp,'pub','mazos.json'),antes=fs.readFileSync(f),S=['c1','c2','c3','c4','c5'].map(x=>x.repeat(10)),P=[1002,1004,1006,1007,2002],ids=S.map((_,k)=>Array.from({length:200},(_,i)=>String(8e12+k*1000+i)));
  S.forEach((sk,k)=>{const d=path.join(tmp,'pub',sk);fs.mkdirSync(d,{recursive:true});fs.writeFileSync(path.join(d,'orden.json'),JSON.stringify(ids[k]));fs.writeFileSync(path.join(d,'bloques.json'),JSON.stringify(Object.fromEntries(ids[k].map(i=>[i,0]))));fs.writeFileSync(path.join(d,'b0.json'),JSON.stringify(Object.fromEntries(ids[k].map(i=>[i,{frontHtml:'¿Qué?',backHtml:'Eso.',fields:{}}]))));});
  fs.writeFileSync(f,JSON.stringify([...JSON.parse(antes),...S.map((sk,k)=>({sk,nombre:sk,mazo:sk,p:P[k],o:200,n:200}))]));
  try{sq.exec("DELETE FROM maz_entregas;DELETE FROM maz_acceso WHERE pid='p3';INSERT INTO licencias (pid, producto, hasta) VALUES ('p3','mazos',9e15)");await ok(await pide(9,'/acceso',{pid:'p2',dar:true}));
    const da=async(k,n=3,desde=0)=>{const r=await ok(await pide(n,'/tarjetas',{sk:S[k],ids:ids[k].slice(desde,desde+5)}));return [Object.keys(r.tarjetas).length,r.tope];},tiene=(k,n)=>sq.exec(`INSERT INTO maz_entregas VALUES ('p3','2026-01-0${k+1}','${S[k]}','${JSON.stringify(ids[k].slice(0,n))}')`);
    assert.deepEqual(await da(2),[0,'tema']);assert.deepEqual(await da(3),[0,'tema'],'ni su extensión');assert.deepEqual(await da(4),[5,false],'otra puerta');assert.deepEqual(await da(1),[5,false],'el segundo de Bomberil');
    tiene(0,139);assert.deepEqual(await da(2),[0,'tema']);sq.exec('DELETE FROM maz_entregas');tiene(0,140);assert.deepEqual(await da(2),[5,false]);
    sq.exec("DELETE FROM maz_entregas");tiene(2,3);assert.deepEqual(await da(2),[5,false],'ya empezado');assert.deepEqual(await da(2,2),[5,false],'dado a mano');
    sq.exec("DELETE FROM maz_entregas");sq.exec(`INSERT INTO maz_entregas VALUES ('p3','2026-01-01','otro','${JSON.stringify(ids[2].slice(0,5))}')`);assert.deepEqual(await da(2),[5,false],'las que ya tenía en otro mazo');
    // Elegir tema: va delante de los que no se han empezado, pero no cierra los empezados ni se adelanta a ellos.
    const elige=async k=>(await ok(await pide(3,'/tarjetas',{sk:S[k],ids:ids[k].slice(0,5),temas:{1:1006}}))).tope;
    sq.exec("DELETE FROM maz_entregas");assert.equal(await elige(2),false,'el elegido, desde el primer día');assert.equal(await elige(1),'tema','y el que deja su sitio, espera');
    sq.exec("DELETE FROM maz_entregas");tiene(0,5);tiene(1,5);assert.equal(await elige(2),'tema','con dos a medias, aún no');
    const g=n=>pide(n,'').then(ok);assert.equal((await g(3)).enOrden,true);for(const n of [2,9])assert.equal((await g(n)).enOrden,undefined);
  }finally{fs.writeFileSync(f,antes);sq.exec('DELETE FROM maz_entregas;DELETE FROM licencias');}
});
test('servidor: cada cuenta recibe sus tarjetas con su marca, Monkey las da por buenas y el Panel dice de quién son',async()=>{
  const {sinMarca,normalizeSearch}=await import('../monkey/search.js'),{marcasEn}=await import('../servidor/src/marca.js');for(const p of ['p1','p2'])await ok(await pide(9,'/acceso',{pid:p,dar:true}));sq.exec('DELETE FROM maz_entregas');
  const da=async(n,x={v:2},t)=>(await ok(await pide(n,'/tarjetas',{sk:info.sk,ids:['9001'],...x},t))).tarjetas['9001'],[a,b2,limpia,dueno]=[await da(1),await da(2),await da(1,{}),await da(9)];
  assert.ok(marcasEn(a.frontHtml).length===1&&marcasEn(b2.frontHtml).length===1);assert.notEqual(marcasEn(a.frontHtml)[0],marcasEn(b2.frontHtml)[0]);assert.equal(marcasEn(JSON.stringify(limpia)).length,0,'con la web de antes, sin marca hasta la fecha');assert.equal(marcasEn(JSON.stringify(dueno)).length,0,'el dueño, sin marca');
  assert.equal(sinMarca(JSON.stringify(a)),JSON.stringify(limpia));assert.equal(await huella(a),await huella(limpia));assert.equal(normalizeSearch(a.frontHtml),normalizeSearch(limpia.frontHtml));const {marca}=await import('../servidor/src/marca.js'),t=marca({frontHtml:'<b>¿Qué es esto?</b> ',backHtml:'<b>¿Qué es esto?</b> <hr id="answer"><!--larga {"p":"un texto largo"}-->corto',fields:{P:'¿Qué es esto?'}},'X');assert.deepEqual(t,{frontHtml:'<b>¿Qué es esto?X</b> ',backHtml:'<b>¿Qué es esto?X</b> <hr id="answer"><!--larga {"p":"un texto largo"}-->corto',fields:{P:'¿Qué es esto?X'}});
  assert.equal(marcasEn(JSON.stringify(await da(1,{},Date.UTC(2027,0,9,11)))).length,1,'desde la fecha, siempre');
  assert.deepEqual((await ok(await pide(9,'/marca',{t:'robado: '+b2.backHtml.replace(/<[^>]*>/g,' ')}))).pids,['p2']);assert.deepEqual((await ok(await pide(9,'/marca',{t:'nada'}))).pids,[]);assert.equal((await pide(1,'/marca',{t:'x'})).status,403);sq.exec('DELETE FROM maz_entregas');
});
test('una tarjeta que pasa a la extensión hereda lo estudiado',async()=>{
  const {heredar}=await import('../monkey/plataforma.js'),c=(collectionId,sourceCardId,x={})=>({id:collectionId+sourceCardId,source:'anki',collectionId,sourceCardId,deckPath:'Gas α',phase:'new',...x});
  const de=c('a','2',{phase:'review',nominalInterval:9,monkeyReviewCount:4,recentHistory:[1],movedDeckId:'x',revision:8,backHtml:'viejo'}),a=c('e','2',{deckPath:'Extensión de Gas α',deckId:'ext',revision:1,backHtml:'nuevo'});
  const n=heredar({de,a});assert.deepEqual([n.id,n.deckId,n.backHtml,n.revision,n.movedDeckId,n.phase,n.nominalInterval,n.monkeyReviewCount,n.recentHistory],['e2','ext','nuevo',1,undefined,'review',9,4,[1]]);
});
test('servidor: las tablas del temario, solo con acceso a los mazos del Ayuntamiento',async()=>{
  fs.writeFileSync(path.join(tmp,'pub','tablas.json'),'{"temas":[{"n":"Uno","t":[]}]}');
  assert.equal((await ok(await pide(1,'/tablas'))).temas[0].n,'Uno');assert.equal((await pide(3,'/tablas')).status,403,'sin los mazos');
  assert.notEqual((await srv.fetch(new Request('https://x/mazos/tablas'),env,{},()=>AHORA)).status,200,'sin cuenta');assert.equal((await srv.fetch(new Request('https://x/tablas.json'),env,{},()=>AHORA)).status,404,'el archivo no se sirve suelto');
});
test('servidor: los ids de los mazos publicados, sin texto y solo con sesión',async()=>{
  const r=await pide(3,'/oficiales');assert.equal(r.status,200,'también sin los mazos dados');const L=await r.json();assert.equal(L[0].sk,info.sk);assert.equal(L[0].ids.length,info.n);assert.deepEqual(Object.keys(L[0]),['sk','nombre','ids']);
  assert.notEqual((await srv.fetch(new Request('https://x/mazos/oficiales'),env,{},()=>AHORA)).status,200);
});
test('servidor: el dueño lo es en todos sus dispositivos, también donde no puso el código del Panel, y sin tope',async()=>{
  FB['devices/u8']={pid:'p9',key:'k9'};const p9=async datos=>{const h={authorization:'Bearer '+await sesion('u8',AHORA)};return srv.fetch(datos?new Request('https://x/mazos/tarjetas',{method:'POST',headers:h,body:JSON.stringify({yo:'p9',...datos})}):new Request('https://x/mazos?yo=p9',{headers:h}),env,{},()=>AHORA);};
  sq.exec('DELETE FROM maz_duenos');assert.equal((await ok(await p9())).acceso,false);await ok(await pide(9,''));assert.equal((await ok(await p9())).acceso,true);
  sq.prepare('INSERT INTO maz_entregas VALUES (?,?,?,?)').run('p9','2026-12-17','otro',JSON.stringify(Array.from({length:700},(_,i)=>i)));
  const r=await ok(await p9({sk:info.sk,ids:ids(3,22)}));assert.equal(Object.keys(r.tarjetas).length,20);assert.equal(r.tope,false);
  await ok(await pide(9,'/acceso',{pid:'p3',dar:true}));await ok(await pide(3,''));assert.equal(sq.prepare("SELECT COUNT(*) n FROM maz_duenos").get().n,1,'dar los mazos no hace dueño');
});
test('mazos solos: lo retirado se va aunque sea mucho, lo raro no, y una tarjeta cambia de mazo y vuelve con lo estudiado',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB,getAll,getOne,putOne}=await import('../monkey/storage.js'),{mergeActiveRows,exportMonkeyBackup}=await import('../monkey/backup.js'),{ponerseAlDia,mudadas,heredar}=await import('../monkey/plataforma.js');
  const db=await openMonkeyDB('solos'),P=k=>k.repeat(20),ver=async()=>{const [c,gc,ag]=await Promise.all([getAll(db,'cards'),getAll(db,'generationCards'),getOne(db,'meta','activeGenerationIds')]);return mergeActiveRows(c,gc,{activeGens:new Set(ag?.value||[]),store:'cards'});};
  let N2=0;const hace=pub=>{N2++;const L=Object.fromEntries(Object.entries(pub).map(([k,{ids,retiradas=[]}])=>[P(k),{huella:k+N2,retiradas,mazos:[{id:'d'+k,name:'M'+k,fullName:'M'+k,collectionId:P(k)}],plantillas:[],notas:compacta(ids.map(i=>({id:`n:${k}:${i}`,deckId:'d'+k}))),cartas:compacta(ids.map(i=>({id:`anki-card:${P(k)}:${i}`,noteId:`n:${k}:${i}`,deckId:'d'+k,sourceCardId:i,source:'anki',collectionId:P(k),phase:'new',css:''})))}]));
    for(const l of Object.values(L)){const h=expande(l.cartas).map(c=>({...c,h:'h'}));l.cartas=compacta(h);}
    return {async mazos(){return {acceso:true,mazos:Object.entries(L).map(([sk,l])=>({sk,nombre:'M',huella:l.huella,n:expande(l.cartas).length}))}},async lista(sk){return structuredClone(L[sk])}};};
  const todas=Array.from({length:40},(_,i)=>'t'+i),va=async(pub,o)=>{const r=await ponerseAlDia(db,hace(pub),await ver(),o);const M=mudadas(await ver(),new Set([P('a'),P('b')]));for(const x of M)await putOne(db,'cards',heredar(x));return r;};
  const viva=async k=>(await ver()).filter(c=>c.collectionId===P(k)&&!c.deletedAt).map(c=>c.sourceCardId);
  let r=await va({a:{ids:todas},b:{ids:['x']}},{sigue:()=>false});assert.equal(r.quedan,2,'si no se puede seguir, queda para luego');
  await va({a:{ids:todas},b:{ids:['x']}});const c0=(await ver()).find(c=>c.sourceCardId==='t0');await putOne(db,'cards',{...c0,phase:'review',monkeyReviewCount:4,nominalInterval:9});
  await va({a:{ids:todas.slice(20)},b:{ids:['x']}});assert.equal((await viva('a')).length,40,'faltan 20 de golpe y no constan como retiradas: no se toca nada');
  await va({a:{ids:todas.slice(20),retiradas:todas.slice(0,20)},b:{ids:['x','t0']}});assert.equal((await viva('a')).length,20);let b=(await ver()).find(c=>c.sourceCardId==='t0'&&!c.deletedAt);assert.deepEqual([b.collectionId,b.phase,b.monkeyReviewCount,b.nominalInterval],[P('b'),'review',4,9]);
  await putOne(db,'cards',{...b,monkeyReviewCount:6,nominalInterval:12});
  await va({a:{ids:['t0',...todas.slice(20)]},b:{ids:['x'],retiradas:['t0']}});b=(await ver()).filter(c=>c.sourceCardId==='t0'&&!c.deletedAt);assert.deepEqual(b.map(c=>[c.collectionId,c.monkeyReviewCount,c.nominalInterval]),[[P('a'),6,12]],'vuelve con lo último estudiado');
  await putOne(db,'cards',{...(await ver()).find(c=>c.sourceCardId==='t30'),backHtml:'TEXTO PROPIO',localContentOverride:true});const copia=async o=>Buffer.from(await (await exportMonkeyBackup(db,o)).arrayBuffer()).toString('latin1');
  assert.ok(!(await copia()).includes('TEXTO PROPIO'));assert.ok((await copia({conPlataforma:true})).includes('TEXTO PROPIO'),'la de Pedro lleva sus ediciones');
});
test('mazos solos: si uno falla, los demás llegan y se cuentan; sin red se deja de insistir',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB}=await import('../monkey/storage.js'),{ponerseAlDia,mazosPuestos}=await import('../monkey/plataforma.js'),sks=['a','b','c','d','e'].map(k=>k.repeat(20));let pedidas=0;
  const hace=malo=>({async mazos(){return {acceso:true,mazos:sks.map(sk=>({sk,nombre:sk[0],huella:'h',n:1}))}},async lista(sk){pedidas++;if(malo(sk))throw new Error('no llega');
    return {huella:'h',mazos:[{id:'d'+sk,name:sk[0],fullName:sk[0],collectionId:sk}],plantillas:[],notas:compacta([{id:'n'+sk,deckId:'d'+sk}]),cartas:compacta([{id:'t'+sk,noteId:'n'+sk,deckId:'d'+sk,sourceCardId:'1'+sk,source:'anki',collectionId:sk,phase:'new',css:'',h:'h'}])}}});
  const db=await openMonkeyDB('unofalla');let r=await ponerseAlDia(db,hace(sk=>sk[0]==='b'),[]);
  assert.deepEqual([r.hechos.map(h=>h.sk[0]).join(''),r.quedan,r.fallo.message],['acde',1,'no llega']);assert.equal(Object.keys(await mazosPuestos(db)).length,4);
  r=await ponerseAlDia(db,hace(()=>false),[]);assert.deepEqual([r.hechos.map(h=>h.sk[0]).join(''),r.quedan,r.fallo],['b',0,null],'la próxima vez solo se pide el que faltaba');
  pedidas=0;r=await ponerseAlDia(await openMonkeyDB('sinred'),hace(sk=>sk[0]!=='a'),[]);assert.deepEqual([r.hechos.length,r.quedan,pedidas],[1,4,3]);
});
test('mazos solos: una edición propia se respeta; cuando se publica igual, la tarjeta vuelve a recibir correcciones',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB,getAll,getOne,putOne}=await import('../monkey/storage.js'),{mergeActiveRows}=await import('../monkey/backup.js'),{ponerseAlDia,rellenar}=await import('../monkey/plataforma.js'),sk='a'.repeat(20);
  const db=await openMonkeyDB('editadas'),ver=async(st='cards',gst='generationCards')=>{const [c,gc,ag]=await Promise.all([getAll(db,st),getAll(db,gst),getOne(db,'meta','activeGenerationIds')]);return mergeActiveRows(c,gc,{activeGens:new Set(ag?.value||[]),store:st});};
  const cont=t=>({frontHtml:t,backHtml:t+'!',fields:{F:t}});
  // La 1 y la 2 son de la misma nota; la 3 va sola.
  const hace=async(h,T)=>{const cartas=[];for(const [i,t] of Object.entries(T))cartas.push({id:'c'+i,noteId:i==='3'?'n3':'n1',deckId:'d',sourceCardId:i,source:'anki',collectionId:sk,phase:'new',css:'',h:await huella(cont(t))});
    const l={huella:h,mazos:[{id:'d',name:'M',fullName:'M',collectionId:sk}],plantillas:[],notas:compacta([{id:'n1',deckId:'d'},{id:'n3',deckId:'d'}]),cartas:compacta(cartas)};
    return {async mazos(){return {acceso:true,mazos:[{sk,nombre:'M',huella:h,n:3}]}},async lista(){return structuredClone(l)},async tarjetas(_,ids){return {tarjetas:Object.fromEntries(ids.map(i=>[i,cont(T[i])])),img:{}}}};};
  const va=async api=>{const r=await ponerseAlDia(db,api,await ver());assert.equal(r.fallo,null);await rellenar(db,api,await ver());return Object.fromEntries((await ver()).map(c=>[c.sourceCardId,[c.frontHtml,!!c.localContentOverride,c.monkeyReviewCount||0].join()]));};
  await va(await hace('1',{1:'a',2:'a',3:'c'}));
  const edita=async(i,t)=>{const c=(await ver()).find(x=>x.sourceCardId===i),n=(await ver('notes','generationNotes')).find(x=>x.id===c.noteId);await putOne(db,'cards',{...c,...cont(t),localContentOverride:true,monkeyReviewCount:4});await putOne(db,'notes',{...n,fields:{F:t},localContentOverride:true});};
  await edita('1','MÍA');await edita('2','MÍA');await edita('3','OTRA');
  assert.deepEqual(await va(await hace('2',{1:'b',2:'b',3:'c2'})),{1:'MÍA,true,4',2:'MÍA,true,4',3:'OTRA,true,4'},'lo editado no se pisa');
  assert.deepEqual(await va(await hace('3',{1:'MÍA',2:'MÍA',3:'c3'})),{1:'MÍA,false,4',2:'MÍA,false,4',3:'OTRA,true,4'},'publicada igual: deja de ser edición propia');
  const {applyCardState,cardState}=await import('../monkey/sync.js'),una=(await ver()).find(c=>c.id==='c1'),tarde=applyCardState(una,{...cardState({...una,generation:null}),x:{...cont('VIEJA'),localContentOverride:true}},'c1');
  assert.deepEqual([tarde.frontHtml,!!tarde.localContentOverride],['MÍA',false],'otro dispositivo sin actualizar no devuelve la edición antigua');
  const n=await ver('notes','generationNotes');assert.deepEqual(n.map(x=>[x.id,x.fields.F,!!x.localContentOverride]).sort(),[['n1','MÍA',false],['n3','OTRA',true]]);
  assert.deepEqual(await va(await hace('4',{1:'MÍA corregida',2:'MÍA corregida',3:'c4'})),{1:'MÍA corregida,false,4',2:'MÍA corregida,false,4',3:'OTRA,true,4'},'y la corrección siguiente llega');
});
test('las imágenes llegan en paquetes: pocas peticiones, solo las que faltan, y una rota no se guarda',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB,getAll,getOne}=await import('../monkey/storage.js'),{mergeActiveRows}=await import('../monkey/backup.js'),{ponerseAlDia,rellenar,faltaTexto}=await import('../monkey/plataforma.js');await ok(await pide(9,'/acceso',{pid:'p2',dar:true}));sq.exec('DELETE FROM maz_entregas');
  const db=await openMonkeyDB('paq'),ver=async()=>mergeActiveRows(await getAll(db,'cards'),await getAll(db,'generationCards'),{activeGens:new Set((await getOne(db,'meta','activeGenerationIds')).value),store:'cards'});
  sq.exec("INSERT OR IGNORE INTO maz_duenos VALUES ('p9')");const A=api(9);await ponerseAlDia(db,A,[]);const mala=api(9,{async paquete(p){const b=await A.paquete(p);b[b.length-1]^=1;return b}});await assert.rejects(rellenar(db,mala,(await ver()).slice(0,20)),/incompleta/);assert.ok((await ver()).every(faltaTexto),'sin todas sus imágenes no hay texto');
  const vistas=new Set();A.paquetes=0;await rellenar(db,A,await ver(),null,L=>L.forEach(m=>vistas.add(m.id)));assert.equal(vistas.size,5,'también las que dejó guardadas el intento cortado: si no, la tarjeta sale sin imagen hasta recargar');assert.equal(A.paquetes,1);assert.equal((await getAll(db,'media')).length,5);assert.ok(!(await ver()).some(faltaTexto));
  // Pedro, 29/12: una tarjeta salía en negro un momento y sin su imagen. Las imágenes se avisan antes de que la tarjeta tenga texto, aunque ya estuvieran guardadas o falle el mazo siguiente.
  const con=(await ver()).filter(c=>/monkey-media:/.test(c.frontHtml+c.backHtml)).slice(0,2).map(c=>({...c,sinTexto:true})),otro={...con[0],id:'otro',collectionId:'f'.repeat(20)};let avisos=0;
  await assert.rejects(rellenar(db,A,[...con,otro],null,L=>{avisos++;assert.ok(con.every(faltaTexto),'antes que el texto');assert.ok(L.length>0&&L.every(m=>m.id&&m.name));}));
  assert.equal(avisos,1);assert.ok(!con.some(faltaTexto));
});
test('sin acceso, o tras 30 días sin conexión, los mazos se cierran; un fallo del servidor no los cierra',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB}=await import('../monkey/storage.js'),{ponerseAlDia,cerrado}=await import('../monkey/plataforma.js'),db=await openMonkeyDB('cerrado'),di=acceso=>ponerseAlDia(db,{async mazos(){return {acceso,mazos:[]}}},[]);
  assert.equal(await cerrado(db),'','sin haber preguntado nunca, abiertos');await di(true);assert.equal(await cerrado(db),'');
  await assert.rejects(ponerseAlDia(db,{async mazos(){throw new Error('caído')}},[]));assert.equal(await cerrado(db),'');
  assert.equal(await cerrado(db,Date.now()+29*DIA),'');assert.equal(await cerrado(db,Date.now()+31*DIA),'conexion');
  await di(false);assert.equal(await cerrado(db),'acceso');await di(true);assert.equal(await cerrado(db),'');});
test('demo: sale de los mazos publicados, la prueba cualquiera con perfil y, al dar el temario, lo estudiado pasa a él',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB,getAll,getOne,putOne,softDeleteMany}=await import('../monkey/storage.js'),{mergeActiveRows}=await import('../monkey/backup.js'),{ponerMazo,ponerseAlDia,rellenar,mudadas,heredar,mazosPuestos}=await import('../monkey/plataforma.js');
  const de=path.join(tmp,'apkg'),idx=[{nombre:'Prueba α.apkg',mazo:'Prueba α',tipo:'principal',id:'77',tarjetas:(await analyzeN())}];async function analyzeN(){const {analyzeAnkiFile}=await import('../monkey/anki-import.js');return (await analyzeAnkiFile(new File([fs.readFileSync(path.join(de,'Prueba α.apkg'))],'x.apkg'))).cards.length;}
  const pub=path.join(tmp,'pub');await generar(de,pub,{elegidos:['Prueba α'],indice:idx,demo:{ids:['9003','9010','9001']}});const demo=JSON.parse(fs.readFileSync(path.join(pub,'demo.json')));
  assert.equal(demo.n,3);assert.deepEqual(demo.de,{9003:'77',9010:'77',9001:'77'},'el mazo de origen de cada una, para las puertas');await generar(de,pub,{elegidos:['Prueba α'],indice:idx,demo:{ids:['9003','9010','9001']}});assert.equal(JSON.parse(fs.readFileSync(path.join(pub,'demo.json'))).sk,demo.sk,'misma clave al volver a publicar');
  await assert.rejects(generar(de,path.join(tmp,'pub2'),{elegidos:['Prueba α'],indice:idx,demo:{ids:['1']}}),/Demo: no están/);
  sq.exec('DELETE FROM maz_acceso');const r=await ok(await pide(3,''));assert.deepEqual([r.acceso,r.mazos.length,r.demo.sk],[false,0,demo.sk]);
  assert.equal((await pide(3,'/lista?sk='+info.sk)).status,403,'el resto, no');assert.equal((await pide(3,'/tarjetas',{sk:info.sk,ids:['9001']})).status,403);
  // Sin cuenta (24/12): la demo y nada más, sin apuntar qué tarjetas ha recibido.
  {const e=sq.prepare('SELECT COUNT(*) AS n FROM maz_entregas').get().n,x=await ok(await pide(88,'/tarjetas',{yo:'',sk:demo.sk,ids:['9001','9002']}));assert.deepEqual(Object.keys(x.tarjetas),['9001']);assert.equal(sq.prepare('SELECT COUNT(*) AS n FROM maz_entregas').get().n,e);
    assert.equal(sq.prepare("SELECT que FROM demos WHERE pid='i-u88'").get().que,'monkey');assert.equal((await pide(88,'/tarjetas',{yo:'',sk:'a'.repeat(20),ids:['9001']})).status,403,'otro mazo, no');assert.equal((await pide(88,'/acceso',{yo:'',pid:'p1',dar:true})).status,403);sq.exec("DELETE FROM demos WHERE pid='i-u88'");}
  {const c=(await ok(await pide(3,'/tarjetas',{sk:demo.sk,ids:['9003']}))).tarjetas['9003'];assert.match(c.backHtml,/src=monkey-media:f3\.png/,'una imagen escrita sin comillas también llega a la demo');assert.deepEqual(c.m.map(m=>m.n),['f3.png']);}
  const t=await ok(await pide(3,'/tarjetas',{sk:demo.sk,ids:['9001','9002']}));assert.deepEqual(Object.keys(t.tarjetas),['9001'],'de la demo, solo las suyas');
  // Panel: cuánta gente ha probado cada demo, una vez por persona y sin el dueño. Al publicarlo se cuenta también a quien ya la tenía de antes (schema.sql).
  const cuantas=async()=>ok(await pide(9,'/demos'));assert.deepEqual(await cuantas(),{test:{n:0,hoy:0},monkey:{n:1,hoy:1}});assert.equal((await pide(3,'/demos')).status,403,'solo el administrador');
  await ok(await pide(3,'/tarjetas',{sk:demo.sk,ids:['9003']},AHORA+DIA));assert.deepEqual((await cuantas()).monkey,{n:1,hoy:1},'otro día, la misma persona');
  sq.exec("DELETE FROM demos; INSERT INTO maz_duenos VALUES ('p9') ON CONFLICT DO NOTHING");const entrega=sq.prepare("INSERT INTO maz_entregas VALUES (?,?,?,'[]')"),V13='d6de98a2b3012d29779e';entrega.run('v1','2026-12-15',V13);entrega.run('v1','2026-12-16','5eff042288b9e14233ee');entrega.run('v2','2026-12-16',V13);entrega.run('v3','2026-12-16',info.sk);entrega.run('p9','2026-12-16',V13);
  for(let i=0;i<2;i++)sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));assert.deepEqual((await cuantas()).monkey,{n:2,hoy:1});sq.exec("DELETE FROM maz_entregas WHERE pid<>'p3'; DELETE FROM demos");
  // Panel: quién llega cerca del tope diario. v4, dos días de tarjetas (uno, sumando dos mazos) y uno de Test; v5 se queda corto; lo de hace un mes y lo del dueño, fuera.
  {const L=n=>JSON.stringify(Array.from({length:n},(_,i)=>String(i))),e=sq.prepare('INSERT INTO maz_entregas VALUES (?,?,?,?)'),hoy=new Date(AHORA+36e5).toISOString().slice(0,10),ayer=new Date(AHORA+36e5-DIA).toISOString().slice(0,10),da=sq.prepare('INSERT OR IGNORE INTO maz_acceso VALUES (?,1)');for(const p of ['v4','v5','p9'])da.run(p);
    e.run('v4',hoy,'a',L(200));e.run('v4',hoy,'b',L(100));e.run('v4',ayer,'a',L(300));e.run('v4','2026-11-01','a',L(350));e.run('v5',hoy,'a',L(50));e.run('p9',hoy,'a',L(350));const q=sq.prepare("INSERT INTO test_tandas (pid,dia,tipo,n,ids) VALUES (?,?,'temas',?,'[]')");q.run('v4',hoy,150);q.run('v4',hoy,100);
    assert.deepEqual(await ok(await pide(9,'/descargas')),{lista:[{pid:'v4',mazos:2,test:1}]});assert.equal((await pide(3,'/descargas')).status,403,'solo el administrador');sq.exec("DELETE FROM maz_entregas WHERE pid<>'p3'; DELETE FROM test_tandas; DELETE FROM maz_acceso");}
  const db=await openMonkeyDB('demo'),ver=async()=>mergeActiveRows(await getAll(db,'cards'),await getAll(db,'generationCards'),{activeGens:new Set((await getOne(db,'meta','activeGenerationIds'))?.value||[]),store:'cards'}).sort((a,b)=>a.sourceOrder-b.sourceOrder);
  const A=api(3);await ponerMazo(db,A,r.demo,[]);assert.equal((await mazosPuestos(db))[demo.sk].demo,true);await rellenar(db,A,await ver());
  let v=await ver();assert.deepEqual(v.map(c=>c.sourceCardId),['9003','9010','9001'],'en el orden elegido');assert.match(v[0].frontHtml,/Pregunta 3\?/);assert.equal(datosLarga(v[1])?.p,'¿Está?','una tarjeta larga sigue siéndolo en la demo');
  await putOne(db,'cards',{...v[0],phase:'review',monkeyReviewCount:3,nominalInterval:5});
  // Le dan el temario: la demo va a la papelera y la misma tarjeta del temario hereda lo estudiado.
  await ok(await pide(9,'/acceso',{pid:'p3',dar:true}));assert.equal((await ok(await pide(3,''))).acceso,true);
  await ponerseAlDia(db,A,await ver());v=await ver();await softDeleteMany(db,v.filter(c=>c.collectionId===demo.sk).map(c=>({entityType:'card',id:c.id,revision:c.revision||0})));
  for(const x of mudadas(await ver(),new Set([info.sk])))await putOne(db,'cards',heredar(x));
  const b=(await ver()).find(c=>c.sourceCardId==='9003'&&!c.deletedAt);assert.deepEqual([b.collectionId,b.phase,b.monkeyReviewCount,b.nominalInterval],[info.sk,'review',3,5]);
  sq.exec('DELETE FROM maz_acceso');
});
test('copia: una imagen cuyo archivo ya no está no para la copia; se cuenta como perdida',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB,putOne}=await import('../monkey/storage.js'),{exportMonkeyBackup}=await import('../monkey/backup.js'),{readZip}=await import('../monkey/zip-reader.js');
  const db=await openMonkeyDB('perdida'),nav=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  await putOne(db,'media',{id:'m1',name:'a.png',mime:'image/png',storage:'opfs',path:'a.png',collectionId:'mias'});
  await putOne(db,'media',{id:'m2',name:'b.png',mime:'image/png',storage:'idb',blob:new Blob(['bien']),collectionId:'mias'});
  const dir={getDirectoryHandle:async()=>dir,getFileHandle:async()=>{throw new DOMException('A requested file or directory could not be found','NotFoundError');}};
  Object.defineProperty(globalThis,'navigator',{value:{storage:{getDirectory:async()=>dir}},configurable:true});
  try{const zip=await readZip(await exportMonkeyBackup(db)),m=JSON.parse(new TextDecoder().decode(await zip.get('manifest.json')));assert.deepEqual([m.perdidas,m.media.map(x=>x.id)],[1,['m2']]);}
  finally{nav?Object.defineProperty(globalThis,'navigator',nav):delete globalThis.navigator;}
});
test('mazos solos: corregir escribe solo lo que cambia y queda igual que rehaciendo el mazo entero',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB,getAll,getOne,putOne}=await import('../monkey/storage.js'),{mergeActiveRows}=await import('../monkey/backup.js'),{analyzeAnkiFile,stageAndActivateImport}=await import('../monkey/anki-import.js'),{ponerseAlDia}=await import('../monkey/plataforma.js');
  const gen=async db=>(await getOne(db,'meta','activeGenerationIds')).value,ver=async(db,st='cards',gst='generationCards')=>{const g=new Set(await gen(db));return mergeActiveRows(await getAll(db,st),await getAll(db,gst),{activeGens:g,store:st});},apkg=async()=>analyzeAnkiFile(new File([fs.readFileSync(path.join(tmp,'apkg','Prueba α.apkg'))],'Prueba α.apkg'));
  // Como los mazos de verdad: al corregir, cada nota conserva su clave.
  info=await publica('2.0');const a0=await apkg(),corrige=async(version,ids,texto)=>{const notes=a0.notes.map((n,i)=>ids.includes(i+1)?{...n,fields:{...n.fields,Reverso:texto+(i+1)}}:n),{blob}=await exportApkg({deckIds:new Set(a0.cards.map(c=>c.deckId)),decks:[{id:a0.cards[0].deckId,name:'Prueba α',sourceDeckId:'1796'}],cards:a0.cards,notes,templates:a0.templates,media:a0.media,getMedia:async id=>a0.media.find(m=>m.id===id).blob,today:'2026-01-01'});
    fs.writeFileSync(path.join(tmp,'apkg','Prueba α.apkg'),Buffer.from(await blob.arrayBuffer()));await generar(path.join(tmp,'apkg'),path.join(tmp,'pub'),{demo:null,elegidos:['Prueba α'],indice:[{nombre:'Prueba α.apkg',mazo:'Prueba α',tipo:'principal',tarjetas:a0.cards.length,version}]});};
  const uno=await openMonkeyDB('parche'),dos=await openMonkeyDB('entero');
  for(const db of [uno,dos]){await stageAndActivateImport(db,await apkg());const v=await ver(db);   // una estudiada, una movida de mazo y una editada a mano
    await putOne(db,'cards',{...v[0],phase:'review',dueDay:'2026-12-20',nominalInterval:6,monkeyReviewCount:4,reviewCount:4,monkeyHistory:[{grade:'good',answeredAt:1}]});await putOne(db,'cards',{...v[4],movedDeckId:'mio',deckId:'mio',revision:2});await putOne(db,'cards',{...v[5],backHtml:'MÍA',localContentOverride:true});}
  await corrige('2.1',[1,5,6,8],'CORREGIDA ');
  const g=await gen(uno);let puestas=0;const abrir=uno.transaction;uno.transaction=(...a)=>{const tx=abrir(...a),os=tx.objectStore.bind(tx);tx.objectStore=n=>{const s=os(n);if(n==='generationCards'&&!s.cuenta){s.cuenta=1;const p=s.put.bind(s);s.put=x=>{puestas++;return p(x);};}return s;};return tx;};
  const r=await ponerseAlDia(uno,api(9),await ver(uno));assert.equal(r.fallo,null);assert.equal(r.hechos[0].cambiadas,3,'la editada no se pide');assert.deepEqual(await gen(uno),g,'el mazo no se rehace');assert.ok(puestas<=4,`tarjetas escritas: ${puestas}`);
  await stageAndActivateImport(dos,await apkg());
  // Se quita solo lo que cambia en cada importación o cuenta internamente: la generación, su clave y los totales, que manda la fila de lo estudiado.
  const limpia=L=>L.map(({generation,key,...x})=>x).sort((a,b)=>a.id<b.id?-1:1).map(x=>JSON.parse(JSON.stringify(x,Object.keys(x).sort().concat(['Anverso','Reverso','grade','answeredAt']))));
  assert.deepEqual(limpia(await ver(uno)),limpia(await ver(dos)));for(const [a,b] of [['notes','generationNotes'],['decks','generationDecks'],['templates','generationTemplates']]){const L=async db=>limpia((await ver(db,a,b)).filter(n=>n.id!==a0.notes[5].id));assert.deepEqual(await L(uno),await L(dos),a);}   // la nota de la editada guarda su texto, como antes
  // Se corta al guardar: no queda a medias.
  await corrige('2.2',[1,5,6,8,9],'OTRA ');const antes=limpia(await ver(uno)),bien=uno.transaction;uno.transaction=(n,m,...a)=>{const tx=bien(n,m,...a);if(m==='readwrite'&&n.includes?.('generationTemplates')){const os=tx.objectStore.bind(tx);tx.objectStore=x=>{const s=os(x);if(x==='generationCards'){const p=s.put.bind(s);let k=0;s.put=v=>{if(++k===3)tx.abort();return p(v);};}return s;};}return tx;};
  const roto=await ponerseAlDia(uno,api(9),await ver(uno)).catch(e=>({fallo:e}));assert.ok(roto.fallo);uno.transaction=bien;assert.deepEqual(limpia(await ver(uno)),antes);
  assert.equal((await ponerseAlDia(uno,api(9),await ver(uno))).fallo,null);assert.match((await ver(uno))[0].backHtml,/OTRA 1/);
  // Solo cambia el orden: llega, y no toca lo estudiado.
  const c0=await ver(uno);a0.cards.forEach((c,i)=>{c.sourceOrder=a0.cards.length-i;});await corrige('2.3',[1,5,6,8,9],'OTRA ');assert.equal((await ponerseAlDia(uno,api(9),await ver(uno))).fallo,null);const c1=new Map((await ver(uno)).map(c=>[c.id,c]));
  assert.ok(c0.some(c=>c1.get(c.id).sourceOrder!==c.sourceOrder),'el orden nuevo llega');for(const c of c0)assert.deepEqual([c1.get(c.id).phase,c1.get(c.id).dueDay,c1.get(c.id).backHtml],[c.phase,c.dueDay,c.backHtml]);
});
