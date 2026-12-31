// Open (18/12/2026): fechas (dia.js), nota con reserva (test-reglas.js) y servidor (servidor/src/open.js, con SQLite real y Firebase simulado).
import {baseDatos,firma,jwk} from './servidor-prueba.js';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import '../dia.js';
import srv from '../servidor/src/index.js';
import {TEMAS,corregirOpen,hojaEquipo} from '../test-reglas.js';
const Dia=globalThis.Dia;

test('el último sábado de cada mes; pasado el de este mes, el del siguiente',()=>{
  assert.deepEqual(['2026-12-01','2027-01-15','2027-02-01','2027-05-03','2027-07-31'].map(Dia.sabadoOpen),['2026-12-26','2027-01-30','2027-02-27','2027-05-29','2027-07-31']);
  assert.equal(Dia.proximoOpen('2026-12-18'),'2027-01-30','el primero es el de enero de 2027');assert.ok(!Dia.esOpen('2026-12-26'),'diciembre de 2026 no');assert.ok(Dia.esOpen('2027-01-30'));assert.equal(Dia.proximoOpen('2027-01-30'),'2027-01-30');assert.equal(Dia.proximoOpen('2027-01-31'),'2027-02-27');assert.equal(Dia.proximoOpen('2027-12-26'),'2028-01-29');});
test('nota sobre 90; las de reserva solo entran si se anula alguna, en orden',()=>{
  const c=Array(95).fill(0),a=Array(95).fill(0);a[0]=1;a[90]=0;a[91]=1;
  assert.deepEqual(corregirOpen(a,c),{ok:89,ko:1,bl:0,nota:9.85},'la 91-95 no cuentan');
  assert.deepEqual(corregirOpen(a,c,[0]),{ok:90,ko:0,bl:0,nota:10},'anulada la 1, entra la 91');
  assert.equal(corregirOpen(a,c,[0,5]).ko,1,'anuladas dos: entran la 91 (bien) y la 92 (mal)');
  assert.deepEqual(corregirOpen(Array(95).fill(null),c),{ok:0,ko:0,bl:90,nota:0});});

test('examen del equipo: dos aciertos, acierto; dos fallos, fallo aunque no coincidan; si no, en blanco',()=>{
  const n=null;const c=Array(9).fill(0);assert.deepEqual(hojaEquipo([[0,0,1,n,0,1,1],[0,1,1,n,n,2,n]],c),[0,n,1,n,n,-1,n],'dúo');
  assert.deepEqual(hojaEquipo([[0,0,0,n,2,n,1],[0,0,1,n,2,1,2],[0,1,2,1,n,0,n]],c),[0,0,-1,n,2,n,-1],'trío');
  assert.deepEqual(corregirOpen([0,-1,null,...Array(92).fill(0)],Array(95).fill(0)),{ok:88,ko:1,bl:1,nota:9.74},'el -1 resta como cualquier fallo');});

const {sq,DB}=baseDatos();
const env={DB},H=(d,h,m=0)=>Date.UTC(2027,0,d,h-1,m);   // hora de Madrid en enero
let id=0;for(const t of TEMAS)for(let k=0;k<6;k++){id++;sq.prepare('INSERT INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,q:`P${id}`,o:['a','b','c'],c:id%3,t,que:'Q',porque:'P',ojo:'O',rec:'R',f:'F',src:{m:'x'},dt:['z']}))}
sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));   // rehace el índice, como cada carga
const sesion=firma;
const FB={'admins/u9':{pid:'p9'}};for(const n of [1,2,3,9]){FB[`devices/u${n}`]={pid:'p'+n,key:'k'+n};FB[`perfiles/k${n}`]={pid:'p'+n,nombre:'N'+n}}
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
async function pide(n,ruta,datos,ahora,est=200){const h=n?{authorization:'Bearer '+await sesion('u'+n,ahora)}:{};
  const r=await srv.fetch(datos?new Request('https://x/open'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:'p'+n,...datos})}):new Request(`https://x/open${ruta}${ruta.includes('?')?'&':'?'}yo=p${n}`,{headers:h}),env,{},()=>ahora);
  const j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j;}

test('servidor: apuntarse antes; examen de 10:00 a 20:00, una vez, sin la buena ni la explicación; ranking a las 21:00',async()=>{
  const d=await pide(0,'',null,H(20,12));assert.equal(d.fecha,'2027-01-30');assert.equal(d.estado,'antes');assert.equal(d.apuntados,0);assert.equal(d.abre,H(30,10));
  await pide(0,'/apuntar',{},H(20,12),401);assert.deepEqual(await pide(1,'/apuntar',{},H(20,12)),{apuntados:1,apuntado:true});await pide(1,'/apuntar',{},H(21,12));
  assert.equal((await pide(1,'',null,H(20,12))).apuntado,true);assert.equal((await pide(2,'',null,H(20,12))).apuntado,false);
  await pide(1,'/apuntados',null,H(20,12),403);const ap=await pide(9,'/apuntados',null,H(20,12));assert.deepEqual(ap.lista.map(x=>[x.nombre,x.empezo]),[['N1',false]],'el administrador ve quién se ha apuntado');
  await pide(1,'/empezar',{},H(30,9,59),409);
  const e=await pide(1,'/empezar',{},H(30,10,30));assert.equal(e.preguntas.length,95);assert.equal(new Set(e.preguntas.map(q=>q.id)).size,95);
  for(const q of e.preguntas)assert.deepEqual(Object.keys(q).sort(),['id','o','q','t'],'ni la buena, ni la explicación, ni la fuente');
  assert.equal(e.limite-e.inicio,95*6e4);const e2=await pide(1,'/empezar',{},H(30,11));assert.equal(e2.inicio,e.inicio,'desde otro dispositivo sigue el mismo reloj');
  const a=e.preguntas.map(q=>q.id%3);await pide(1,'/guardar',{a:a.slice(0,5)},H(30,11),400);await pide(1,'/guardar',{a},H(30,11));assert.deepEqual((await pide(1,'/empezar',{},H(30,11,1))).a,a,'lo guardado vuelve');
  await pide(1,'/guardar',{a,entregar:true},H(30,11,30));await pide(1,'/empezar',{},H(30,11,31),409);assert.equal((await pide(1,'',null,H(30,12))).intento.entregado,true);
  // p2 empieza tarde: su tiempo acaba a las 21:00. Guarda la mitad y no entrega: cuenta lo que guardó.
  const t=await pide(2,'/empezar',{},H(30,19,50));assert.equal(t.limite,H(30,21));
  await pide(2,'/guardar',{a:t.preguntas.map((q,i)=>i<45?q.id%3:null)},H(30,20,30));await pide(2,'/guardar',{a:Array(95).fill(0)},H(30,21,3),409);
  await pide(3,'/empezar',{},H(30,20),409);
  await pide(1,'/ranking?fecha=2027-01-30',null,H(30,20,59),403);await pide(1,'/ranking?fecha=2027-01-23',null,H(30,22),400);
  const r=await pide(2,'/ranking?fecha=2027-01-30&repaso=1',null,H(30,21));assert.equal(r.total,2);
  assert.deepEqual(r.lista.map(x=>[x.nombre,x.nota,x.ok,x.bl]),[['N1',10,90,0],['N2',5,45,45]]);assert.equal(r.yo.p,2);assert.equal(r.lista[0].min,60);
  assert.equal(r.preguntas.length,95);assert.equal(r.preguntas[0].c,r.preguntas[0].id%3);assert.equal(r.preguntas[0].porque,'P');assert.equal(r.a[0],r.preguntas[0].id%3);
  assert.equal((await pide(3,'/ranking?fecha=2027-01-30',null,H(30,21))).yo,null);
  const m=await pide(0,'',null,H(31,10));assert.equal(m.fecha,'2027-02-27');assert.equal(m.anterior,'2027-01-30');});

test('equipos: se cierran al empezar el primero; a las 21:00, dúos y tríos aparte, y las votaciones, solo a los suyos',async()=>{
  const f='2027-03-27',A=(h,m=0)=>Date.UTC(2027,2,27,h-1,m),eq=async(n,ruta,datos,ahora,est=200)=>{const r=await srv.fetch(new Request('https://x/equipo'+ruta,{method:'POST',headers:{authorization:'Bearer '+await sesion('u'+n,ahora)},body:JSON.stringify({yo:'p'+n,...datos})}),env,{},()=>ahora),j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j};
  const {equipo}=await eq(1,'/modo',{n:3},A(9));assert.equal(equipo.n,3);await eq(2,'/unirse',{c:equipo.codigo},A(9));await eq(3,'/unirse',{c:equipo.codigo},A(9));
  const q=(await pide(1,'/empezar',{},A(10))).preguntas.map(x=>x.id%3),mal=i=>(q[i]+1)%3;
  for(const [n,ruta,d] of [[2,'/salir',{}],[1,'/modo',{n:1}],[9,'/unirse',{c:equipo.codigo}]])await eq(n,ruta,d,A(11),409);
  await pide(9,'/empezar',{},A(11));await eq(9,'/modo',{n:2},A(11),409);   // quien ya ha visto el examen no monta equipo
  // N1 falla las 10 primeras; N2, las 5 primeras (igual) y de la 10 a la 14; N3 deja en blanco de la 5 a la 14.
  const h={1:q.map((x,i)=>i<10?mal(i):x),2:q.map((x,i)=>i<5||i>9&&i<15?mal(i):x),3:q.map((x,i)=>i>4&&i<15?null:x)};
  await pide(1,'/guardar',{a:h[1],entregar:true},A(11));await pide(2,'/empezar',{},A(11));await pide(2,'/guardar',{a:h[2],entregar:true},A(12));
  const solo2=async()=>{sq.exec("DELETE FROM open_intentos WHERE pid='p3' AND fecha='"+f+"'")};
  await pide(3,'/empezar',{},A(12));await pide(3,'/guardar',{a:h[3],entregar:true},A(12,30));
  const r=await pide(1,`/ranking?fecha=${f}&repaso=1`,null,A(21)),T=r.equipos[3];assert.equal(T.total,1);assert.equal(r.equipos[2].total,0);assert.equal(r.total,4,'todos siguen en Solo');
  assert.deepEqual([T.yo.nombre,T.yo.ok,T.yo.ko,T.yo.bl],['N1, N2 y N3',75,5,10],'2 a 1 en contra, fallo; repartidas, en blanco');
  assert.deepEqual(T.yo.voto,[0,0,5],'N1 acertaba de la 11 a la 15 y no valió');assert.equal(T.lista[0].mismos,undefined);
  assert.deepEqual(r.equipo.gente.map(x=>x.nombre),['Tú','N2','N3'].sort((a,b)=>r.equipo.gente.findIndex(x=>x.nombre===a)-r.equipo.gente.findIndex(x=>x.nombre===b)));assert.equal(r.equipo.hoja.length,95);
  const j=await pide(9,`/ranking?fecha=${f}&repaso=1&jefe`,null,A(21));assert.equal(j.equipo,undefined,'lo que votó otro equipo no se ve');assert.equal(j.equipos[3].lista[0].mismos,5,'el administrador ve los fallos calcados');assert.equal(j.equipos[3].yo,null);
  await solo2();const d=(await pide(2,`/ranking?fecha=${f}`,null,A(21,5))).equipos;assert.equal(d[3].total,0);assert.deepEqual([d[2].yo.nombre,d[2].yo.ok,d[2].yo.ko,d[2].yo.bl],['N1 y N2',75,5,10],'un trío con dos es un dúo');assert.deepEqual(d[2].yo.voto,[75,5,5]);
  await eq(2,'/salir',{},A(34));assert.equal((await pide(1,`/ranking?fecha=${f}`,null,A(34))).equipos[2].total,1,'salir después no cambia lo hecho');});

test('ranking: 30 sin entregar se corrigen en una sola petición, con menos de 50 consultas, y luego sale de memoria',async()=>{
  const f='2027-02-27',e=await pide(1,'/empezar',{},Date.UTC(2027,1,27,10));
  for(let k=0;k<30;k++)sq.prepare('INSERT INTO open_intentos (fecha,pid,nombre,inicio,a) VALUES (?,?,?,?,?)').run(f,'x'+k,'X'+k,Date.UTC(2027,1,27,10),k%2?JSON.stringify(e.preguntas.map(q=>q.id%3)):null);
  let n=0;const cuenta=env.DB.prepare;env.DB.prepare=s=>{n++;return cuenta(s)};
  try{const r=await pide(2,`/ranking?fecha=${f}`,null,Date.UTC(2027,1,27,20,1));assert.equal(r.total,31);assert.equal(r.lista[0].nota,10);
    assert.ok(n-30<50,`consultas: ${n-30} (los 30 UPDATE van en un lote)`);
    n=0;await pide(3,`/ranking?fecha=${f}`,null,Date.UTC(2027,1,27,20,2));assert.ok(n<=3,'la segunda visita no relee los intentos');}
  finally{env.DB.prepare=cuenta}
  assert.equal(sq.prepare('SELECT COUNT(*) n FROM open_intentos WHERE fecha=? AND ok IS NULL').get(f).n,0,'todos corregidos');});

test('la que está mal a propósito: lista propia, se señala una vez al terminar y hasta las 21:00, no cuenta y entra la 91',async()=>{
  const f='2027-05-29',A=(h,m=0)=>Date.UTC(2027,4,29,h-2,m),mete=sq.prepare('INSERT INTO open_preguntas VALUES (?,?,?)');
  for(let n=1;n<=95;n++)mete.run(f,n,JSON.stringify({id:2027052900+n,t:'I.1',q:'Propia '+n,o:['a','b','c'],c:0,f:'F',...(n>85&&n<91&&{escena:'Aviso'})}));mete.run(f,0,JSON.stringify({i:25,porque:'SECRETO'}));
  const callado=x=>{assert.doesNotMatch(JSON.stringify(x),/SECRETO|"i":25|anulad/);return x};
  assert.equal(callado(await pide(1,'',null,A(9))).impugnable,true);const e=callado(await pide(1,'/empezar',{},A(10)));assert.deepEqual([e.preguntas.length,e.preguntas[25].q],[95,'Propia 26']);assert.equal(e.preguntas.filter(q=>q.escena==='Aviso').length,5,'el aviso común viaja con sus cinco');assert.deepEqual(Object.keys(e.preguntas[25]).sort(),['id','o','q','t']);
  await pide(1,'/senalar',{i:25,por:''},A(10,5),409);await pide(1,'/senalar',null,A(10,5),409);await pide(9,'/senalar',{i:25,por:''},A(10,5),404);
  // N1 falla la 26 y acierta el resto; N2 acierta la 26 y falla la 91, que entra en su lugar.
  const a=Array(95).fill(0).with(25,1);callado(await pide(1,'/guardar',{a,entregar:true},A(11)));assert.equal((await pide(1,'',null,A(11))).intento.senalada,null);
  await pide(2,'/empezar',{},A(11));await pide(2,'/guardar',{a:Array(95).fill(0).with(90,1),entregar:true},A(12));await pide(3,'/empezar',{},A(11));
  assert.equal(callado(await pide(1,'/senalar',null,A(12))).preguntas.length,90,'lo dejó para luego');for(const i of [-1,90,1.5,'25',null])await pide(1,'/senalar',{i,por:''},A(12),400);await pide(1,'/senalar',{i:3},A(12),400);
  assert.deepEqual(await pide(1,'/senalar',{i:25,por:' '+'x'.repeat(200)},A(12)),{i:25});assert.deepEqual(await pide(1,'/senalar',{i:4,por:''},A(13)),{i:25},'solo una vez');assert.equal((await pide(1,'',null,A(13))).intento.senalada,25);
  await pide(2,'/senalar',{i:7,por:'Falta algo'},A(13));await pide(3,'/senalar',{i:25,por:''},A(13));   // N3 no entregó, pero se le acabó el tiempo
  await pide(2,'/senalar',{i:25,por:''},A(21),409);
  const r=await pide(2,`/ranking?fecha=${f}&repaso=1`,null,A(21)),I=r.impugnable;assert.deepEqual(r.lista.map(x=>[x.nombre,x.ok,x.ko,!!x.caza]),[['N1',90,0,true],['N2',89,1,false],['N3',0,0,true]]);
  assert.deepEqual([I.i,I.q,I.porque,I.n,I.yo,I.dicen],[25,'Propia 26','SECRETO',2,7,undefined]);assert.equal(r.preguntas.length,95);
  const j=(await pide(9,`/ranking?fecha=${f}&jefe`,null,A(21))).impugnable;assert.deepEqual(j.dicen.map(x=>[x.nombre,x.i,x.por.length]),[['N1',25,140],['N2',7,10],['N3',25,0]],'lo que escribió cada uno, solo al administrador');assert.equal(j.yo,null);
  assert.equal((await pide(2,'/ranking?fecha=2027-01-30',null,A(21))).impugnable,undefined,'los de antes, sin ella');});

test('Comunidad: su lista el mismo día, 140 y 6 de reserva con 4 opciones en 146 minutos, sin equipos y sin mezclarse con el del Ayuntamiento',async()=>{
  const f='2027-06-26',A=(h,m=0)=>Date.UTC(2027,5,26,h-2,m),bcm=async(n,ruta,d,t,est)=>pide(n,d?ruta:ruta+(ruta.includes('?')?'&':'?')+'opo=bcm',d&&{...d,opo:'bcm'},t,est);
  env.BCM_ABIERTA='no';await bcm(1,'',null,A(9),403);env.BCM_ABIERTA='si';
  await bcm(1,'/empezar',{},A(10),503);assert.equal((await bcm(1,'',null,A(10))).intento,null,'sin lista no se saca de Test ni se gasta el intento');
  const mete=sq.prepare('INSERT INTO open_preguntas VALUES (?,?,?)');for(let n=1;n<=146;n++)mete.run('bcm-'+f,n,JSON.stringify({id:920270626000+n,t:'8. Territorio',q:'Comunidad '+n,o:['a','b','c','d'],c:3,f:'F'}));mete.run('bcm-'+f,0,JSON.stringify({i:120,porque:'SECRETO'}));
  await bcm(1,'/apuntar',{},A(9));assert.deepEqual([(await bcm(1,'',null,A(9))).apuntados,(await pide(1,'',null,A(9))).apuntados],[1,0],'apuntarse a uno no apunta al otro');
  const i=await bcm(1,'',null,A(10));assert.deepEqual([i.fecha,i.preguntas,i.reserva,i.opciones,i.minutos,i.impugnable],[f,140,6,4,146,true]);
  const e=await bcm(1,'/empezar',{},A(10));assert.deepEqual([e.preguntas.length,e.preguntas[145].q,e.limite-e.inicio,e.fecha],[146,'Comunidad 146',146*6e4,f]);assert.doesNotMatch(JSON.stringify(e),/SECRETO|"c":/);
  const bien=Array(146).fill(3),a=bien.with(120,0).with(0,1);await bcm(1,'/guardar',{a:bien.slice(0,95)},A(11),400);await bcm(1,'/guardar',{a:bien.with(0,4)},A(11),400);await bcm(1,'/guardar',{a,entregar:true,f:{130:[1,9]}},A(11));
  assert.deepEqual(JSON.parse(sq.prepare('SELECT j FROM open_fuera WHERE fecha=?').get('bcm-'+f).j),{130:[1,9]});assert.equal(sq.prepare('SELECT COUNT(*) n FROM open_alineacion WHERE fecha=?').get('bcm-'+f).n,0,'sin equipos');
  assert.equal((await bcm(1,'/senalar',null,A(12))).preguntas.length,140);await bcm(1,'/senalar',{i:140,por:''},A(12),400);await bcm(1,'/senalar',{i:120,por:''},A(12));
  await bcm(2,'/empezar',{},A(11));   // no entrega: en blanco
  assert.equal((await pide(1,'/empezar',{},A(13))).preguntas.length,95,'se pueden hacer los dos');await pide(1,'/guardar',{a:Array(95).fill(3)},A(13),400);
  const r=await bcm(1,`/ranking?fecha=${f}&repaso=1`,null,A(21)),m=await pide(1,`/ranking?fecha=${f}`,null,A(21));
  assert.deepEqual(r.lista.map(x=>[x.nombre,x.ok,x.ko,x.bl,x.nota]),[['N1',139,1,0,9.9],['N2',0,0,140,0]],'anulada para todos, entra la 141');assert.deepEqual([r.preguntas.length,r.a.length,r.impugnable.i,r.impugnable.yo,r.equipos[2]?.total??0],[146,146,120,120,0]);
  assert.equal(m.total,1);assert.equal(m.lista[0].bl,90);assert.equal((await bcm(1,`/ranking?fecha=${f}`,null,A(21,1))).total,2,'cada ranking en su memoria');
  assert.equal((await bcm(1,'',null,A(34))).anterior,f);});
