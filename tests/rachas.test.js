// Racha compartida (25/12/2026): cuenta los días en que responden los dos, se rompe si uno falla, no cuenta domingos ni días sin preguntas, y el toque (servidor/src/rachas.js).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';import {sqlBorrar} from '../scripts/borrar.mjs';
const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},async all(){return {results:sq.prepare(this.s).all(num(this.s,this.a))}},async first(){return sq.prepare(this.s).get(num(this.s,this.a))??null},async run(){return sq.prepare(this.s).run(num(this.s,this.a))}});
const env={DB:{prepare:prep,batch:L=>Promise.all(L.map(x=>x.run()))}},DIA0=Date.UTC(2027,0,4,11);let reloj=DIA0;   // lunes
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:reloj/1000-10,exp:reloj/1000+3600}));
  return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
const FB={};for(let n=1;n<=9;n++){FB[`devices/u${n}`]={pid:'persona'+n,key:'k'+n};FB[`perfiles/k${n}`]={pid:'persona'+n,nombre:'N'+n}}
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
async function pide(n,ruta,datos,est=200){const h=n?{authorization:'Bearer '+await sesion('u'+n)}:{},yo=n?`${ruta.includes('?')?'&':'?'}yo=persona${n}`:'';reloj+=1e3;
  const r=await srv.fetch(datos?new Request('https://x/racha'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:'persona'+n,...datos})}):new Request(`https://x/racha${ruta}${yo}`,{headers:h}),env,{},()=>reloj);
  const j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j;}
const dia=d=>{reloj=DIA0+d*864e5;return new Date(reloj).toISOString().slice(0,10)},responde=(...L)=>{const f=new Date(reloj).toISOString().slice(0,10);for(const n of L)sq.prepare('INSERT INTO dia_resp (pid,dia,hora,id,a,esc,t) VALUES (?,?,(SELECT COUNT(*)+9 FROM dia_resp WHERE pid=? AND dia=?),1,0,0,1)').run('persona'+n,f,'persona'+n,f)};
for(let d=0;d<21;d++)if(new Date(DIA0+d*864e5).getUTCDay()&&d!==9)sq.prepare('INSERT INTO plan VALUES (?,?)').run(dia(d),'[1,2,3]');dia(0);   // el día 9, un miércoles, sin preguntas
let C;const una=async n=>(await pide(n,'')).rachas[0];

test('se crea una invitación, se ve sin cuenta y entra una sola persona',async()=>{
  await pide(0,'',null,401);assert.deepEqual((await pide(1,'')).rachas,[]);
  const a=await pide(1,'/crear',{});C=a.codigo;assert.match(C,/^[A-Z2-9]{7}$/);assert.equal(a.rachas[0].otro,null);assert.equal((await pide(1,'/crear',{})).codigo,C,'pulsar dos veces no hace dos');
  assert.deepEqual(await pide(0,'/ver?c='+C),{codigo:C,de:{pid:'persona1',nombre:'N1'}});await pide(0,'/ver?c=AAAAAAA',null,404);
  await pide(1,'/unirse',{c:C},409);await pide(2,'/unirse',{c:"' OR 1"},404);
  const L=await Promise.allSettled([pide(2,'/unirse',{c:C}),pide(3,'/unirse',{c:C})]);assert.equal(L.filter(x=>x.status==='fulfilled').length,1);
  if(L[1].status==='fulfilled'){sq.exec("UPDATE rachas SET b='persona2'")}   // da igual cuál: que sea la 2
  await pide(2,'/unirse',{c:C});await pide(0,'/ver?c='+C,null,409);assert.equal((await una(1)).otro.nombre,'N2');assert.equal((await una(2)).otro.nombre,'N1');});
test('cuenta los días de los dos; el domingo y el día sin preguntas ni suman ni rompen',async()=>{
  responde(1);let r=await una(1);assert.deepEqual([r.n,r.yo,r.el],[0,true,false]);responde(2,2);assert.equal((await una(1)).n,1);assert.equal((await una(2)).n,1);
  for(const d of [1,2,3,4,5]){dia(d);assert.equal((await una(1)).n,d,'hoy sin hacer, sigue viva');responde(1,2)}
  dia(6);assert.equal((await una(2)).n,6);await pide(1,'/toque',{c:C},409);dia(7);responde(1,2);dia(8);responde(1,2);dia(9);assert.equal((await una(1)).n,8);dia(10);assert.equal((await una(1)).n,8);
  responde(1,2);dia(12);assert.equal((await una(1)).n,0,'el 11 no respondió nadie');});
test('si solo falla uno, a cero para los dos; y varios días sin mirar se cuentan igual',async()=>{
  responde(1,2);assert.equal((await una(1)).n,1);dia(14);responde(1);dia(15);assert.equal((await una(2)).n,0);responde(1,2);dia(16);responde(1,2);dia(17);responde(1,2);dia(18);assert.equal((await una(1)).n,3);assert.equal((await una(2)).n,3);});
test('un toque al día, solo si el otro no ha respondido; el aviso dice a quién y de quién',async()=>{
  responde(1);const r=await pide(1,'/toque',{c:C});assert.deepEqual(r.aviso,{para:'persona2',de:'N1'});assert.equal(r.rachas[0].toque,true);assert.equal((await una(2)).me,true);
  assert.equal((await pide(1,'/toque',{c:C})).aviso,undefined,'el segundo no avisa');assert.equal((await pide(2,'/toque',{c:C})).aviso,undefined,'quien ya ha respondido no recibe nada');await pide(3,'/toque',{c:C},404);
  dia(19);assert.equal((await una(1)).toque,false);assert.ok((await pide(1,'/toque',{c:C})).aviso);});
test('cada uno puede responder en su oposición: lo de la Comunidad de Madrid vale igual',async()=>{
  const bcm=n=>sq.prepare('INSERT INTO bcm_dia_resp (dia,pid,hora,id,a,ok,t) VALUES (?,?,9,1,0,1,1)').run(new Date(reloj).toISOString().slice(0,10),'persona'+n);
  dia(21);sq.prepare('INSERT INTO plan VALUES (?,?)').run(dia(21),'[1]');sq.prepare('INSERT INTO plan VALUES (?,?)').run(dia(22),'[1]');dia(21);await una(1);responde(1);assert.deepEqual([(await una(1)).el,(await una(1)).n],[false,0]);bcm(2);assert.equal((await una(1)).n,1);
  dia(22);bcm(1);bcm(2);assert.equal((await una(2)).n,2);assert.equal((await pide(1,'')).descansa,false);dia(20);});
test('cinco como mucho, una por pareja, y al dejarla o borrar la cuenta desaparece',async()=>{
  const d=await pide(1,'/crear',{});await pide(2,'/unirse',{c:d.codigo},409);await pide(3,'/unirse',{c:d.codigo});
  for(const n of [4,5,6]){const x=await pide(1,'/crear',{});await pide(n,'/unirse',{c:x.codigo})}await pide(1,'/crear',{},409);const x=await pide(7,'/crear',{});await pide(1,'/unirse',{c:x.codigo},409);
  await pide(8,'/dejar',{c:C},404);assert.equal((await pide(2,'/dejar',{c:C})).rachas.length,0);assert.equal((await pide(1,'')).rachas.length,4);
  sq.exec(sqlBorrar('persona3'));assert.equal((await pide(1,'')).rachas.length,3);});
