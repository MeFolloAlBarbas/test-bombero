// Open (18/12/2026): fechas (dia.js), nota con reserva (test-reglas.js) y servidor (servidor/src/open.js, con SQLite real y Firebase simulado).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import '../dia.js';
import srv from '../servidor/src/index.js';
import {TEMAS,corregirOpen} from '../test-reglas.js';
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

const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},async all(){return {results:sq.prepare(this.s).all(num(this.s,this.a))}},async first(){return sq.prepare(this.s).get(num(this.s,this.a))??null},async run(){return sq.prepare(this.s).run(num(this.s,this.a))}});
const env={DB:{prepare:prep,async batch(L){sq.exec('BEGIN');try{for(const x of L)await x.run();sq.exec('COMMIT')}catch(e){sq.exec('ROLLBACK');throw e}}}},H=(d,h,m=0)=>Date.UTC(2027,0,d,h-1,m);   // hora de Madrid en enero
let id=0;for(const t of TEMAS)for(let k=0;k<6;k++){id++;sq.prepare('INSERT INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,q:`P${id}`,o:['a','b','c'],c:id%3,t,que:'Q',porque:'P',ojo:'O',rec:'R',f:'F',src:{m:'x'},dt:['z']}))}
sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));   // rehace el índice, como cada carga
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid,ahora){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:ahora/1000-10,exp:ahora/1000+3600}));
  return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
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

test('votación del Open: un voto por persona, que se puede cambiar; el recuento, solo a quien ha votado; se cierra al acabar el último día',async()=>{
  const T=Date.UTC(2027,0,10,22,59);await pide(0,'/voto',null,T,401);
  assert.deepEqual(await pide(1,'/voto',null,T),{v:null});for(const v of [2,'1',null])await pide(1,'/voto',{v},T,400);
  assert.deepEqual(await pide(1,'/voto',{v:0},T),{v:0,n:[1,0]});await pide(2,'/voto',{v:1},T);assert.deepEqual(await pide(3,'/voto',null,T),{v:null},'sin votar no se ve cómo va');
  assert.deepEqual(await pide(1,'/voto',{v:1},T),{v:1,n:[0,2]},'cambia el suyo, no suma otro');
  await pide(1,'/votos',null,T,403);assert.deepEqual((await pide(9,'/votos',null,T)).lista.map(x=>x.nombre+x.v).sort(),['N11','N21'],'quién ha votado qué, solo al administrador');
  await pide(3,'/voto',{v:0},T+6e4,409);assert.deepEqual((await pide(1,'/voto',null,T+6e4)).n,[0,2]);});

test('ranking: 30 sin entregar se corrigen en una sola petición, con menos de 50 consultas, y luego sale de memoria',async()=>{
  const f='2027-02-27',e=await pide(1,'/empezar',{},Date.UTC(2027,1,27,10));
  for(let k=0;k<30;k++)sq.prepare('INSERT INTO open_intentos (fecha,pid,nombre,inicio,a) VALUES (?,?,?,?,?)').run(f,'x'+k,'X'+k,Date.UTC(2027,1,27,10),k%2?JSON.stringify(e.preguntas.map(q=>q.id%3)):null);
  let n=0;const cuenta=env.DB.prepare;env.DB.prepare=s=>{n++;return cuenta(s)};
  try{const r=await pide(2,`/ranking?fecha=${f}`,null,Date.UTC(2027,1,27,20,1));assert.equal(r.total,31);assert.equal(r.lista[0].nota,10);
    assert.ok(n-30<50,`consultas: ${n-30} (los 30 UPDATE van en un lote)`);
    n=0;await pide(3,`/ranking?fecha=${f}`,null,Date.UTC(2027,1,27,20,2));assert.ok(n<=3,'la segunda visita no relee los intentos');}
  finally{env.DB.prepare=cuenta}
  assert.equal(sq.prepare('SELECT COUNT(*) n FROM open_intentos WHERE fecha=? AND ok IS NULL').get(f).n,0,'todos corregidos');});
