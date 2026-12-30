// Cartas de evento (servidor/src/cartas.js), con SQLite real y Firebase simulado como en dia-servidor.test.js.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';

const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},async all(){return {results:sq.prepare(this.s).all(num(this.s,this.a))}},async first(){return sq.prepare(this.s).get(num(this.s,this.a))??null},async run(){const r=sq.prepare(this.s).run(num(this.s,this.a));return {meta:{changes:Number(r.changes)}}}});
const env={DB:{prepare:prep,async batch(L){for(const p of L)await p.run();}}};
// Miércoles 16/12 a las 12:30 en Madrid: abiertas las de 9 a 12. Ayer, martes, completo.
const AHORA=Date.UTC(2026,11,16,11,30),HOY='2026-12-16',AYER='2026-12-15';
const Q=id=>({id,t:'ACS',d:'normal',q:'P'+id,o:['a','b','c'],o4:'d',c:id%3,que:'Q'+id,porque:'X'+id,ojo:'O'+id,rec:'R'+id,ta:'T'+id,f:'F'});
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid,ahora){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:ahora/1000-10,exp:ahora/1000+3600}));
  return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
const FB={};for(const n of [1,2,3,4,5])FB[`devices/u${n}`]={pid:'p'+n,key:'k'+n},FB[`perfiles/k${n}`]={pid:'p'+n,nombre:'N'+n};
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
async function entra(n,ahora,{yo='p'+n,est=200}={}){const r=await srv.fetch(new Request('https://x/cartas',{method:'POST',headers:{authorization:'Bearer '+await sesion('u'+n,ahora)},body:JSON.stringify({yo})}),env,{},()=>ahora);
  const j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j.cartas;}
const M=(d,h,m=0)=>Date.UTC(2026,11,d,h-1,m);   // hora de Madrid en diciembre
test('Navidad: solo el 24 y el 25 de diciembre, hora de Madrid, una por persona y con número por orden de llegada',async()=>{
  assert.deepEqual(await entra(1,M(23,23,59)),{},'el 23 no');
  assert.deepEqual(await entra(2,M(24,0,0)),{11:{p2:1}});
  assert.deepEqual(await entra(1,M(24,9)),{11:{p1:2,p2:1}});
  assert.deepEqual(await entra(2,M(25,12)),{11:{p1:2,p2:1}},'volver a entrar no cambia el número');
  assert.deepEqual(await entra(3,M(25,23,59)),{11:{p1:2,p2:1,p3:3}});
  assert.deepEqual(await entra(4,M(26,0,0)),{11:{p1:2,p2:1,p3:3}},'el 26 ya no, y los demás la conservan');});
test('nadie la consigue en nombre de otro',async()=>{await entra(5,M(24,10),{yo:'p4',est:403});assert.equal(sq.prepare('SELECT COUNT(*) n FROM cartas_evento').get().n,3);});
test('Grafiti: por tener una pregunta publicada, también de antes; borrarla no la quita',async()=>{const pon=n=>sq.prepare("INSERT INTO com_preguntas (pid,sem,tema,q,o,c,porque,ojo,t) VALUES (?,'2026-12-28','Otro','q','[\"a\",\"b\",\"c\"]',0,'','',1)").run('p'+n);
  assert.equal((await entra(4,M(28,10)))[12],undefined,'sin publicar, no');pon(4);assert.deepEqual((await entra(4,M(28,11)))[12],{p4:1});pon(1);assert.deepEqual((await entra(1,M(28,12)))[12],{p1:2,p4:1});
  sq.prepare("DELETE FROM com_preguntas WHERE pid='p4'").run();assert.deepEqual((await entra(4,M(28,13)))[12],{p1:2,p4:1});});
test('Origen: por entregar el primer Open con algo contestado, por orden, y no con otro Open ni sin entregar',async()=>{const E=(d,h)=>Date.UTC(2027,0,d,h-1),hace=(n,f,a,fin)=>sq.prepare('INSERT INTO open_intentos (fecha,pid,nombre,inicio,a,fin) VALUES (?,?,?,1,?,?)').run(f,'p'+n,'N'+n,a,fin),o=async(n,t)=>(await entra(n,t))[13];
  hace(1,'2027-01-30','[null,2,0]',null);hace(2,'2027-01-30','[null,1]',9);hace(3,'2027-01-30','[null,null]',9);hace(4,'2027-02-27','[1]',9);
  assert.equal(await o(1,E(30,12)),undefined,'a medias, no');assert.deepEqual(await o(2,E(30,13)),{p2:1});assert.deepEqual(await o(3,E(30,14)),{p2:1},'en blanco, no');
  sq.prepare("UPDATE open_intentos SET fin=9 WHERE pid='p1'").run();assert.deepEqual(await o(1,E(30,15)),{p1:2,p2:1});assert.deepEqual(await o(4,Date.UTC(2027,1,28,12)),{p1:2,p2:1},'los siguientes Open no la dan');});
