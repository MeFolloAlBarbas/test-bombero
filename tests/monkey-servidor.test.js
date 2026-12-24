// Sincronización de Monkey en Cloudflare (servidor/src/monkey.js), con SQLite de verdad y Firebase simulado (18/12/2026).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';import {JUNTAR_CON,JUNTAR_TRAS,PAGINA} from '../servidor/src/monkey.js';

// D1 sobre SQLite: prepare/bind/first/all/run y batch en una transacción.
function d1(){const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));let leidas=0;
  const st=(sql,a=[])=>({bind:(...b)=>st(sql,b),_sql:sql,_a:a,first:async()=>{const r=sq.prepare(sql).all(...a);leidas+=r.length;return r[0]??null},all:async()=>{const r=sq.prepare(sql).all(...a);leidas+=r.length;return {results:r}},run:async()=>{sq.prepare(sql).run(...a);return {}}});
  return {sq,leidas:()=>leidas,DB:{prepare:sql=>st(sql),batch:async L=>{sq.exec('BEGIN');try{const out=L.map(s=>({results:sq.prepare(s._sql).all(...s._a)}));sq.exec('COMMIT');return out}catch(e){sq.exec('ROLLBACK');throw e}}}};}
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid,ahora){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:ahora/1000-10,exp:ahora/1000+3600}));
  return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
const FB={};for(const n of [1,2])Object.assign(FB,{[`devices/u${n}`]:{pid:'p'+n,key:'k'+n},[`perfiles/k${n}`]:{pid:'p'+n,nombre:'N'+n},[`devices/u${n}b`]:{pid:'p'+n,key:'k'+n}});
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
const T=Date.UTC(2026,11,18,16);
function cliente(env,uid,pid){let ahora=T;return {set reloj(x){ahora=x},get reloj(){return ahora},
  async pide(ruta,datos,est=200){const h={authorization:'Bearer '+await sesion(uid,ahora)};
    const r=await srv.fetch(datos?new Request('https://x/monkey'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:pid,...datos})}):new Request(`https://x/monkey${ruta}${ruta.includes('?')?'&':'?'}yo=${pid}`,{headers:h}),env,{},()=>ahora);
    const j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j;}};}
const c=(la,ni)=>({s:{p:'review',ni,la:la.toString(36)},m:la});

async function foto(X){let tras='',e={};for(;;){const r=await X.pide('/foto?tras='+encodeURIComponent(tras));Object.assign(e,r.e);if(!r.sigue)return e;tras=r.tras;}}
async function todo(X,v=0){const r=await X.pide('/cambios?v='+v),e=r.foto?await foto(X):{};for(const x of r.envios)for(const [k,s] of Object.entries(x.e))if(!e[k]||e[k].m<=s.m)e[k]=s;return {r,e};}

test('primera vez: todo en envíos; otro dispositivo lo recibe; cada persona solo lo suyo',async()=>{const b=d1(),env={DB:b.DB},A=cliente(env,'u1','p1'),B=cliente(env,'u1b','p1');
  assert.deepEqual(await A.pide('/cambios?v=0'),{v:0,hay:false,foto:false,hasta:0,envios:[]});assert.deepEqual(await A.pide('/cambios?mira=1'),{hay:false});
  await A.pide('/envio',{dev:'A',e:{'c:a':c(1,3),'c:b':c(1,4)}});const {v:v1}=await A.pide('/envio',{dev:'A',e:{'c:a':c(2,5)}});
  assert.deepEqual(await B.pide('/cambios?mira=1'),{hay:true});const {r,e}=await todo(B);assert.equal(r.v,v1);assert.deepEqual(e,{'c:a':c(2,5),'c:b':c(1,4)});
  assert.deepEqual(await B.pide('/cambios?v='+v1),{v:v1,hay:true,foto:false,hasta:0,envios:[]},'al día: nada');
  const otra=cliente(env,'u2','p2');assert.equal((await otra.pide('/cambios?v=0')).hay,false);await otra.pide('/cambios?v=0&yo=p1',undefined,403);});

test('la foto se rehace sola (muchos envíos o alguno de más de 2 días); gana la marca mayor; quien se quedó atrás la baja por páginas',async()=>{const b=d1(),env={DB:b.DB},A=cliente(env,'u1','p1'),B=cliente(env,'u1b','p1');
  const {v:v0}=await A.pide('/envio',{dev:'A',e:{'c:a':c(5,1),'c:viejo':c(1,1),'c:nueva':c(1,1),'k:tmp':{s:{x:1},m:1}}});await B.pide('/cambios?v=0');
  await A.pide('/envio',{dev:'A',e:{'c:a':c(3,9),'c:nueva':{s:{},m:7}}});   // marca menor: no pisa; vuelve a nueva: fuera
  let v;for(let i=0;i<JUNTAR_CON;i++)({v}=await A.pide('/envio',{dev:'A',e:{['c:x'+i]:c(10+i,i)}}));
  assert.deepEqual(await A.pide('/cambios?v='+v),{v,hay:true,foto:false,hasta:v,envios:[]},'el que está al día no baja la foto');
  assert.equal(b.sq.prepare('SELECT COUNT(*) n FROM mk_envios').get().n,0);
  const {r,e}=await todo(B,v0);assert.equal(r.foto,true);assert.equal(Object.keys(e).length,JUNTAR_CON+2);assert.deepEqual(e['c:a'],c(5,1));assert.equal(e['c:nueva'],undefined);assert.equal(e['k:tmp'],undefined);
  const {v:v2}=await A.pide('/envio',{dev:'A',e:{'c:a':c(99,7)}});B.reloj=T+JUNTAR_TRAS+1;
  const x=await todo(B,v);assert.equal(x.r.foto,true);assert.equal(x.e['c:a'].s.ni,7);assert.equal(x.r.v,v2);});

test('foto grande por páginas y ponerse al día lee pocas filas',async()=>{const b=d1(),env={DB:b.DB},A=cliente(env,'u1','p1'),B=cliente(env,'u1b','p1');
  const n=PAGINA*2+10;for(let i=0;i<n;i+=1500)await A.pide('/envio',{dev:'A',e:Object.fromEntries(Array.from({length:Math.min(1500,n-i)},(_,k)=>['c:'+(i+k),c(1,k)]))});
  A.reloj=T+JUNTAR_TRAS+1;B.reloj=A.reloj;const {r,e}=await todo(B);assert.equal(Object.keys(e).length,n);
  let v;for(let i=0;i<40;i++)({v}=await A.pide('/envio',{dev:'A',e:{['c:'+i]:c(5,i)}}));
  const antes=b.leidas();await A.pide('/cambios?v='+v);assert.ok(b.leidas()-antes<10,'al día: unas pocas filas');});

test('la Comunidad de Madrid va en su propio espacio: nada se mezcla con lo del Ayuntamiento',async()=>{const b=d1(),env={DB:b.DB},A=cliente(env,'u1','p1');
  await A.pide('/envio',{dev:'A',e:{'c:a':c(1,3)}});assert.equal((await A.pide('/bcm/cambios?v=0')).hay,false);await A.pide('/bcm/envio',{dev:'A',e:{'c:a':c(2,9),'c:z':c(2,1)}});
  assert.deepEqual((await todo(A)).e,{'c:a':c(1,3)});const r=await A.pide('/bcm/cambios?v=0');assert.deepEqual(r.envios.map(x=>x.e),[{'c:a':c(2,9),'c:z':c(2,1)}]);
  assert.deepEqual(b.sq.prepare('SELECT pid FROM mk_cuenta ORDER BY pid').all().map(x=>x.pid),['p1','p1|bcm']);await cliente(env,'u2','p2').pide('/bcm/cambios?v=0&yo=p1',undefined,403);});

test('bloqueo: un solo dispositivo a la vez; caduca a los 5 min y se puede soltar',async()=>{const b=d1(),env={DB:b.DB},A=cliente(env,'u1','p1'),B=cliente(env,'u1b','p1');
  assert.equal((await A.pide('/bloqueo',{dev:'A',que:'coger'})).ok,true);assert.equal((await B.pide('/bloqueo',{dev:'B',que:'coger'})).ok,false);
  assert.equal((await A.pide('/bloqueo',{dev:'A',que:'renovar'})).ok,true);B.reloj=T+5*6e4+1;assert.equal((await B.pide('/bloqueo',{dev:'B',que:'coger'})).ok,true);
  await B.pide('/bloqueo',{dev:'B',que:'soltar'});A.reloj=B.reloj;assert.equal((await A.pide('/bloqueo',{dev:'A',que:'coger'})).ok,true);});

test('envíos no válidos se rechazan',async()=>{const env={DB:d1().DB},A=cliente(env,'u1','p1');
  await A.pide('/envio',{dev:'A',e:{}},400);await A.pide('/envio',{dev:'a b',e:{'c:a':c(1,1)}},400);await A.pide('/envio',{dev:'A',e:[1]},400);});
