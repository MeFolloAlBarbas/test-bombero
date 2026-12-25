// Invitaciones (23/12/2026): quién cuenta, el puesto y el desempate (servidor/src/invitar.js, con SQLite real y Firebase simulado).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';import {fin} from '../servidor/src/invitar.js';import {sqlBorrar} from '../scripts/borrar.mjs';
const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},async all(){return {results:sq.prepare(this.s).all(num(this.s,this.a))}},async first(){return sq.prepare(this.s).get(num(this.s,this.a))??null},async run(){return sq.prepare(this.s).run(num(this.s,this.a))}});
const FIN=fin(),env={DB:{prepare:prep}},DIA=864e5,HOY=Date.UTC(2026,11,28,11);
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid,ahora){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:ahora/1000-10,exp:ahora/1000+3600}));
  return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
const FB={'admins/u9':{pid:'persona9'}};for(let n=1;n<=9;n++){FB[`devices/u${n}`]={pid:'persona'+n,key:'k'+n};FB[`perfiles/k${n}`]={pid:'persona'+n,nombre:'N'+n};if(n!==8)FB[`duenos/persona${n}`]={uid:'u'+n}}   // la 8 entró sin Google
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
async function pide(n,ruta,datos,ahora=HOY,est=200){const h={authorization:'Bearer '+await sesion('u'+n,ahora)};
  const r=await srv.fetch(datos?new Request('https://x/invitar'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:'persona'+n,...datos})}):new Request(`https://x/invitar${ruta}?yo=persona${n}`,{headers:h}),env,{},()=>ahora);
  const j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j;}
const responde=(n,t,h=9)=>sq.prepare('INSERT INTO dia_resp (pid,dia,hora,id,a,t) VALUES (?,?,?,1,0,?)').run('persona'+n,new Date(t).toISOString().slice(0,10),h,t);

test('cuenta la cuenta nueva que responde una pregunta antes del Open; manda el número y, a igualdad, quien llegó antes',async()=>{
  assert.equal(new Date(FIN).toISOString(),'2027-01-30T09:00:00.000Z','hasta las 10:00 de Madrid');
  const a=await pide(1,''),b=await pide(2,'');assert.match(a.codigo,/^[A-Z2-9]{7}$/);assert.notEqual(a.codigo,b.codigo);assert.deepEqual([a.n,a.esperan,a.puesto],[0,0,null]);
  assert.equal((await pide(1,'')).codigo,a.codigo,'el enlace no cambia');
  await pide(1,'',{codigo:a.codigo},HOY,400);await pide(3,'',{codigo:'AAAAAAA'},HOY,400);await pide(8,'',{codigo:a.codigo},HOY,403);
  responde(7,HOY-3*DIA);await pide(7,'',{codigo:a.codigo},HOY,409);
  await pide(3,'',{codigo:a.codigo});await pide(3,'',{codigo:b.codigo});   // vale la primera
  await pide(4,'',{codigo:b.codigo});await pide(5,'',{codigo:b.codigo});
  let x=await pide(1,'',null,HOY+2*6e4);assert.deepEqual([x.n,x.esperan],[0,1],'aún no ha respondido');
  responde(4,HOY+1e3);responde(3,HOY+2e3);
  assert.deepEqual([await pide(1,'',null,HOY+4*6e4),await pide(2,'',null,HOY+4*6e4)].map(r=>[r.n,r.esperan,r.puesto]),[[1,0,2],[1,1,1]],'empate: la 2 llegó antes');
  await pide(6,'',{codigo:a.codigo});responde(6,HOY+5*6e4);
  assert.deepEqual([await pide(1,'',null,HOY+8*6e4),await pide(2,'',null,HOY+8*6e4)].map(r=>[r.n,r.puesto]),[[2,1],[1,2]]);});
test('lo de después del Open no cuenta; el dueño no compite y ve a quién ha traído cada uno',async()=>{
  sq.prepare('INSERT INTO invitados (pid,de,t) VALUES (?,?,?)').run('personaC','persona2',HOY);sq.prepare("INSERT INTO bcm_dia_resp (dia,pid,hora,id,a,ok,t) VALUES ('2026-12-29','personaC',9,1,0,1,?)").run(HOY+DIA);assert.equal((await pide(2,'',null,HOY+DIA+2*6e4)).n,2,'responder en la Comunidad de Madrid también cuenta');for(const t of ['invitados','bcm_dia_resp'])sq.exec(`DELETE FROM ${t} WHERE pid='personaC'`);
  responde(5,FIN+1);assert.equal((await pide(2,'',null,FIN+DIA)).n,1);await pide(5,'',{codigo:'AAAAAAA'},FIN,409);
  await pide(1,'/lista',null,HOY,403);const L=(await pide(9,'/lista',null,FIN+DIA)).lista;
  assert.deepEqual(L.map(g=>[g.nombre,g.n,g.gente.map(x=>[x.nombre,x.resp,x.cuenta])]),[['N1',2,[['N3',1,true],['N6',1,true]]],['N2',1,[['N4',1,true],['N5',1,false]]]]);
  sq.prepare("UPDATE invitados SET de='persona9' WHERE de='persona1'").run();assert.equal((await pide(9,'',null,FIN+2*DIA)).puesto,null);assert.equal((await pide(2,'',null,FIN+2*DIA)).puesto,1);
  sq.exec(sqlBorrar('persona2'));assert.equal(sq.prepare("SELECT COUNT(*) n FROM invitados WHERE de='persona2'").get().n,0);assert.equal(sq.prepare("SELECT COUNT(*) n FROM inv_codigos WHERE pid='persona2'").get().n,0);});
