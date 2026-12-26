// El widget de Android (servidor/src/widget.js), con SQLite real y Firebase simulado.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';
const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},async all(){return {results:sq.prepare(this.s).all(num(this.s,this.a))}},async first(){return sq.prepare(this.s).get(num(this.s,this.a))??null},async run(){const r=sq.prepare(this.s).run(num(this.s,this.a));return {meta:{changes:Number(r.changes)}}}});
const env={DB:{prepare:prep,async batch(L){for(const p of L)await p.run();}}};
const AHORA=Date.UTC(2026,11,16,9,30),HOY='2026-12-16',H=36e5;   // miércoles, 10:30 en Madrid
for(let id=1;id<=24;id++)sq.prepare('INSERT INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,t:'ACS',q:'<b>P'+id+'</b> &lt; 3',o:['a','b','c'],c:0,que:'Q',porque:'X',rec:'<mark>R'+id+'</mark>',...(id===24&&{iv:1})}));
sq.prepare('INSERT INTO plan VALUES (?,?)').run(HOY,JSON.stringify([13,14,15,16,17,18,19,20,21,22,23,24]));sq.prepare('INSERT INTO plan VALUES (?,?)').run('2026-12-17',JSON.stringify([1,2,3,4,5,6,7,8,9,10,11,12]));
sq.exec("INSERT INTO maz_duenos VALUES ('p1'); INSERT INTO maz_duenos VALUES ('p3')");
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid,ahora){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:ahora/1000-10,exp:ahora/1000+3600}));
  return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
const FB={};for(const n of [1,2,3])FB[`devices/u${n}`]={pid:'p'+n,key:'k'+n},FB[`perfiles/k${n}`]={pid:'p'+n,nombre:'N'+n};
// Marta, 5 netas; Rubén, 0,34; Zoe, -0,99. «fuera» ya no está en el ranking. La correcta es siempre la 0.
for(const [p,n,A] of [['x','Marta',[0,0,0,0,0,null]],['y','Rubén',[0,1,1]],['z','Zoe',[1,2,1]],['fuera','Expulsado',[0,0,0,0,0,0,0]]]){sq.prepare('INSERT INTO com_gente (uid,pid,nombre,t) VALUES (?,?,?,1)').run('u'+p,p,n);A.forEach((a,i)=>sq.prepare('INSERT INTO dia_resp (pid,dia,hora,id,a,t) VALUES (?,?,?,?,?,1)').run(p,'2026-12-14',9+i,1+i,a));}
const fila=c=>({mapValue:{fields:{c:{stringValue:c||''}}}});
let rkCae=false;
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});
  if(u.endsWith('/documents/rk/todo'))throw new Error('el servidor no puede leer el ranking sin sesión');
  if(u.endsWith('/documents/rk/publico'))return rkCae?new Response('',{status:500}):Response.json({fields:{p:{mapValue:{fields:{x:fila('6.10.1.6.3'),y:fila(),z:fila(),p1:fila()}}}}});
  const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
const K='k'.repeat(40),K2='z'.repeat(40);
async function wid(ruta,datos,{k=K,ahora=AHORA,est=200}={}){const r=await srv.fetch(new Request('https://x/widget'+ruta,{method:datos?'POST':'GET',headers:{'x-widget':k},...(datos&&{body:JSON.stringify(datos)})}),env,{},()=>ahora),j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j;}
async function perfil(n,ruta,datos={},{ahora=AHORA,est=200}={}){const r=await srv.fetch(new Request('https://x/widget'+ruta,{method:'POST',headers:{authorization:'Bearer '+await sesion('u'+n,ahora)},body:JSON.stringify({yo:'p'+n,...datos})}),env,{},()=>ahora),j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j;}

test('sin unir solo enseña el código, y no guarda nada',async()=>{
  await wid('',null,{k:'corta',est:401});const r=await wid('');assert.deepEqual(Object.keys(r),['cod']);assert.match(r.cod,/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  assert.equal(sq.prepare('SELECT COUNT(*) n FROM widgets').get().n,0);await wid('/responder',{dia:HOY,hora:9,id:13,o:0},{est:401});});

test('unir: solo el dueño, con su sesión, y con un plazo',async()=>{
  const {cod}=await wid('');await perfil(2,'/vincular',{cod},{est:403});await perfil(1,'/vincular',{cod:'ABC'},{est:400});
  assert.equal((await srv.fetch(new Request('https://x/widget/vincular',{method:'POST',body:JSON.stringify({yo:'p1',cod})}),env,{},()=>AHORA)).status,401,'sin sesión, no');
  assert.deepEqual(await perfil(1,'/vincular',{cod:cod.toLowerCase()}),{n:1});await perfil(3,'/vincular',{cod},{est:409});
  assert.ok((await wid('',null,{ahora:AHORA+16*6e4})).cod,'pasado el plazo, el código ya no une');
  assert.equal((await wid('')).cod,undefined);const f=sq.prepare('SELECT * FROM widgets').get();assert.match(f.h,/^[0-9a-f]{64}$/);assert.ok(!JSON.stringify(f).includes(K),'la llave no se guarda');
  assert.equal((await wid('',null,{ahora:AHORA+10*H})).cod,undefined,'ya presentado, no caduca');assert.ok((await wid('',null,{k:K2})).cod,'otra llave, no');});

test('la pregunta que toca va sin la respuesta, y de las que no han salido, solo la siguiente',async()=>{
  const r=await wid(''),t=JSON.stringify(r);assert.equal(r.preg.hora,9);assert.equal(r.preg.id,13);assert.equal(r.preg.q,'P13 < 3');assert.equal(r.preg.o.length,3);
  assert.ok(!/"c":|"por"|R13/.test(t));assert.deepEqual([r.prox.dia,r.prox.hora,r.prox.id,r.prox.o.length],[HOY,11,15,3],'la siguiente, para enseñarla sola a su hora');assert.ok(!/P1[67]/.test(t),'y ninguna más');assert.equal(r.sig,Date.UTC(2026,11,16,10));assert.equal(r.horas.length,12);assert.equal(r.rk,undefined,'aún sin respuestas esta semana');});

test('responder: una vez, con las reglas de la web, y vuelve el resultado',async()=>{
  await wid('/responder',{dia:HOY,hora:11,id:15,o:0},{est:403});await wid('/responder',{dia:HOY,hora:9,id:99,o:0},{est:409});await wid('/responder',{dia:HOY,hora:9,id:13,o:null},{est:400});
  sq.prepare('INSERT INTO dia_resp (pid,dia,hora,id,a,t) VALUES (?,?,?,?,?,?)').run('p9',HOY,9,13,1,1);
  const r=await wid('/responder',{dia:HOY,hora:9,id:13,o:0});assert.deepEqual([r.ult.c,r.ult.a,r.ult.pc,r.ult.por],[0,0,[50,50,0],'R13']);assert.equal(r.preg.hora,10,'y sale la siguiente pendiente');assert.equal(r.horas[0][1],'ok');
  assert.deepEqual([r.pos,r.rk.map(x=>[x.p,x.n,x.d,x.yo,x.k])],[2,[[1,'Marta',4,undefined,6],[2,'Tú',1,1,0],[3,'Rubén',-0.66,undefined,0]]]);
  const o=await wid('/responder',{dia:HOY,hora:9,id:13,o:1});assert.equal(o.ult.a,0,'vale la primera');
  const m=await wid('/responder',{dia:HOY,hora:10,id:14,o:2});assert.equal(m.preg,undefined);assert.equal(m.ult.a,2);assert.equal(m.pos,2);assert.equal(m.rk[1].d,0.67);});

test('la de las 20:00 con dibujos se hace en la web; por la noche, cuenta hasta las 9:00 del día siguiente',async()=>{
  sq.prepare("INSERT INTO dia_resp (pid,dia,hora,id,a,t) SELECT 'p1',?,value,value+4,0,value FROM json_each('[11,12,13,14,15,16,17,18,19]')").run(HOY);
  const r=await wid('',null,{ahora:AHORA+10*H});assert.equal(r.preg.web,1);assert.equal(r.preg.o,undefined);assert.equal(r.sig,Date.UTC(2026,11,17,8));assert.deepEqual([r.prox.dia,r.prox.hora,r.prox.id],['2026-12-17',9,1]);});

test('sin cuenta: los cinco primeros, sin nombres ni quién es quién; el resumen por preguntas, solo con sesión y sin las de hoy',async()=>{
  const ve=async(r,n,ahora=AHORA)=>{const x=await srv.fetch(new Request('https://x/dia'+r,{headers:n?{authorization:'Bearer '+await sesion('u'+n,ahora)}:{}}),env,{},()=>ahora);return [x.status,await x.json()]};
  const [,a]=await ve('/asoma');assert.deepEqual(a.filas[1],{neta:5,resp:6});assert.equal(a.filas.length,4);assert.doesNotMatch(JSON.stringify(a),/Marta|Expulsado|"(id|n|c)"/);
  assert.equal((await ve('/resumen?m=2026-12-14'))[0],401);assert.equal((await ve('/resumen?m=2026-12-15&yo=p2',2))[0],400);
  const [,r]=await ve('/resumen?m=2026-12-14&yo=p2',2);assert.deepEqual(r.st[2],{o:2,x:2,b:0,w:{1:1,2:1}});assert.equal(r.st[13],undefined,'las de hoy, no');
  assert.equal((await ve('/resumen?m=2026-12-14&hoy=1&yo=p2',2))[1].st[13],undefined,'tampoco pidiéndolo');
  FB['admins/u2']={pid:'p2'};assert.ok((await ve('/resumen?m=2026-12-14&hoy=1&yo=p2',2))[1].st[13],'al administrador, sí');delete FB['admins/u2'];});

test('si la lista pública no llega, el ranking sale sin cartas; quitarlo lo deja fuera al momento',async()=>{
  rkCae=true;const r=await wid('',null,{ahora:AHORA+30*6e4+1});assert.ok(r.rk.every(x=>x.k===0));assert.ok(r.horas);
  assert.deepEqual(await perfil(1,'/quitar'),{n:0});assert.ok((await wid('')).cod);await wid('/responder',{dia:HOY,hora:11,id:15,o:0},{ahora:AHORA+H,est:401});});
