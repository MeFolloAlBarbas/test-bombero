// Notas del dueño (servidor/src/notas.js), con SQLite real y Firebase simulado.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';
const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},async all(){return {results:sq.prepare(this.s).all(num(this.s,this.a))}},async first(){return sq.prepare(this.s).get(num(this.s,this.a))??null},async run(){sq.prepare(this.s).run(num(this.s,this.a));return {}}});
const env={DB:{prepare:prep,async batch(L){for(const p of L)await p.run();}}},AHORA=Date.UTC(2026,11,22,10);
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:AHORA/1000-10,exp:AHORA/1000+3600}));return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
const FB={'devices/u1':{pid:'p1',key:'k1'},'perfiles/k1':{pid:'p1',nombre:'Pedro'},'devices/u2':{pid:'p2',key:'k2'},'perfiles/k2':{pid:'p2',nombre:'Otra'}};
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
sq.exec("INSERT INTO maz_duenos VALUES ('p1')");
const pide=async(n,notas,est=200)=>{const h={authorization:'Bearer '+await sesion('u'+n)},r=await srv.fetch(notas?new Request('https://x/notas',{method:'POST',headers:h,body:JSON.stringify({yo:'p'+n,notas})}):new Request('https://x/notas?yo=p'+n,{headers:h}),env,{},()=>AHORA),j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j;};
test('solo el dueño lee y escribe notas',async()=>{await pide(2,null,403);await pide(2,[{id:'q:1',t:1,texto:'x'}],403);await srv.fetch(new Request('https://x/notas?yo=p1'),env,{},()=>AHORA).then(r=>assert.ok(r.status>=400));assert.equal(sq.prepare('SELECT COUNT(*) n FROM notas').get().n,0);});
test('se guardan, gana la última, se quitan, y una hecha solo vuelve si se escribe otra vez',async()=>{
  await pide(1,[{id:'q:7',t:10,ref:'Pregunta 7',ctx:'¿P?',texto:' No se entiende '},{id:'c:a',t:11,ref:'Tarjeta',ctx:'p = r',texto:'Errata'}]);
  await pide(1,[{id:'q:7',t:9,ref:'',ctx:'',texto:'vieja'}]);let L=(await pide(1)).notas;assert.deepEqual(L.map(n=>[n.id,n.texto]),[['q:7','No se entiende'],['c:a','Errata']]);
  sq.exec("UPDATE notas SET hecha=1 WHERE id='q:7'");assert.deepEqual((await pide(1)).notas.map(n=>n.id),['c:a']);
  await pide(1,[{id:'q:7',t:10,ref:'',ctx:'',texto:'No se entiende'}]);assert.equal((await pide(1)).notas.length,1,'reenviar la misma no la resucita');
  await pide(1,[{id:'q:7',t:20,ref:'Pregunta 7',ctx:'¿P?',texto:'Sigue mal'},{id:'c:a',t:21,texto:''}]);assert.deepEqual((await pide(1)).notas.map(n=>[n.id,n.texto]),[['q:7','Sigue mal']]);
  await pide(1,[{t:1,texto:'x'}],400);await pide(1,'no',400);});

test('cualquiera manda sugerencias, solo las lee el dueño, y como mucho 5 al día',async()=>{
  const manda=async(n,b,est=200,ms=0,yo='p'+n)=>{const r=await srv.fetch(new Request('https://x/sugerencia',{method:'POST',headers:{authorization:'Bearer '+await sesion('u'+n)},body:JSON.stringify({yo,...b})}),env,{},()=>AHORA+ms);assert.equal(r.status,est,await r.text());};
  await manda(2,{texto:'  '},400);await manda(2,{texto:'x'},403,0,'p1');await manda(2,{texto:' Falla el botón ',ctx:'Versión 1'});await pide(2,null,403);
  const L=(await pide(1)).notas.filter(n=>n.id.startsWith('s:'));assert.deepEqual(L.map(n=>[n.id,n.ref,n.ctx,n.texto]),[['s:p2:'+AHORA,'Sugerencia de Otra','Versión 1','Falla el botón']]);
  for(let i=1;i<5;i++)await manda(2,{texto:'otra'},200,i);await manda(2,{texto:'sexta'},429,9);await manda(1,{texto:'la de otra persona sí'},200,9);
  await manda(2,{texto:'al rato'},429,1000);sq.exec("UPDATE notas SET t=t-90000000 WHERE id LIKE 's:p2:%'");await manda(2,{texto:'al día siguiente'},200,2000);});
