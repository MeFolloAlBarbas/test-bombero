// Cuántas filas de la base de datos lee cada parte del servidor, con una copia inventada del tamaño de la real y contadas como las cuenta
// Cloudflare. Salta si alguna pasa de su tope: el 22/12 una consulta que leía 604.000 por dispositivo dejó la web sin servidor.
//   npm install --no-save miniflare@4.20260730.0 && node tests/lecturas.mjs
import {Miniflare} from 'miniflare';import fs from 'node:fs';
const RAIZ=new URL('..',import.meta.url).pathname;
const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("x")}}',d1Databases:['DB'],compatibilityDate:'2025-09-01'});const D=await mf.getD1Database('DB');
const sql=fs.readFileSync(RAIZ+'servidor/schema.sql','utf8').replace(/--.*$/gm,'');
// parte por ; respetando BEGIN…END
let acc='',L=[];for(const t of sql.split(';')){acc+=t+';';if(/BEGIN/.test(acc)&&!/END\s*;$/.test(acc.trim()))continue;if(acc.trim()!==';')L.push(acc.trim());acc=''}for(const s of L)await D.prepare(s).run();
const lote=async(tabla,F)=>{for(let i=0;i<F.length;i+=1000)await D.prepare(`INSERT OR IGNORE INTO ${tabla} SELECT ${F[0].map((_,k)=>`json_extract(value,'$[${k}]')`)} FROM json_each(?1)`).bind(JSON.stringify(F.slice(i,i+1000))).run()};
const TEMAS=(await import('../test-reglas.js')).TEMAS,Q=Array.from({length:6700},(_,i)=>({id:i+1,t:TEMAS[i%TEMAS.length],q:'¿Pregunta inventada '+i+'?',o:['a','b','c'],o4:'d',c:i%3,que:'x'.repeat(300),porque:'y'.repeat(300),ojo:'z',rec:'r',f:'F'}));
const P=Object.fromEntries(Array.from({length:43},(_,d)=>[new Date(Date.UTC(2026,10,20+d)).toISOString().slice(0,10),Array.from({length:12},(_,h)=>d*12+h+1)])),AHORA=Date.UTC(2026,11,22,18,30);
await lote('preguntas',Q.map(q=>[q.id,JSON.stringify(q)]));await lote('plan',Object.entries(P).map(([f,i])=>[f,JSON.stringify(i)]));
await lote('rapidas',Q.slice(0,5000).map(q=>[q.id,JSON.stringify({id:q.id,t:q.t,q:'¿Rápida?',o:['a','b','c'],c:0})]));
for(const s of L.slice(-3))await D.prepare(s).run();   // rehace la tabla «indice», como cada carga de preguntas
await lote('correcciones (id)',Q.slice(0,2400).map(q=>[q.id]));
const dias=Object.keys(P).filter(d=>d<'2026-12-22').sort(),R=[];for(let p=1;p<=60;p++)for(const d of dias)P[d].forEach((id,i)=>{if(id)R.push(['p'+p,d,9+i,id,0,0,1])});
await lote('dia_resp (pid,dia,hora,id,a,esc,t)',R);
for(const p of ['p1','p2'])await lote('mk_estado',Array.from({length:14000},(_,i)=>[p,'c:'+i,'{"p":"review","ni":16}',1]));
await lote('mk_cuenta (pid,hasta,t,n,t0)',[['p1',5,1,0,null],['p2',5,1,0,null]]);await lote('test_acceso',[['p1',1]]);
for(let p=1;p<=60;p++){await D.prepare('INSERT INTO com_gente VALUES (?1,?2,?3,?4)').bind('u'+p,'p'+p,'N'+p,AHORA-1000).run();await D.prepare('INSERT INTO com_preguntas (pid,sem,tema,q,o,c,porque,ojo,t,si) VALUES (?1,?2,?3,?3,?4,0,?3,?3,1,1)').bind('p'+p,'2026-12-'+(p%2?'21':'14'),'x','["a","b","c"]').run()}
const CR=[];for(let i=1;i<=60;i++)for(let p=1;p<=40;p++)CR.push([i,'p'+p,p%3]);await lote('com_respuestas',CR);
// contador
let leidas=0,escritas=0;const cuenta=m=>{leidas+=m?.rows_read||0;escritas+=m?.rows_written||0},CR0=Symbol();
const env0=(s,a=[])=>({[CR0]:()=>a.length?D.prepare(s).bind(...a):D.prepare(s),bind:(...b)=>env0(s,b),async all(){const r=await this[CR0]().all();cuenta(r.meta);return r},async first(k){const r=await this[CR0]().all();cuenta(r.meta);return r.results[0]??null},async run(){const r=await this[CR0]().run();cuenta(r.meta);return r}});
const nuevoEnv=()=>({DB:{prepare:s=>env0(s),async batch(L){const r=await D.batch(L.map(x=>x[CR0]()));r.forEach(x=>cuenta(x.meta));return r}}});
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']),jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
const ses=async u=>{const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:u,iat:AHORA/1000-10,exp:AHORA/1000+3600}));return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))))};
globalThis.fetch=async u=>String(u).includes('/jwk/')?Response.json({keys:[jwk]}):new Response('{}',{status:404});
const srv=(await import('../servidor/src/index.js')).default,tok=await ses('u1');
let env=nuevoEnv();const mal=[],pide=async(nombre,tope,ruta,datos,{frio=true}={})=>{if(frio)env=nuevoEnv();leidas=escritas=0;const h={authorization:'Bearer '+tok},r=await srv.fetch(datos?new Request('https://x'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:'p1',...datos})}):new Request('https://x'+ruta+(ruta.includes('?')?'&':'?')+'yo=p1',{headers:h}),env,{},()=>AHORA);const t=await r.text();console.log(nombre.padEnd(46),r.status,'leídas',String(leidas).padStart(7),'escritas',String(escritas).padStart(4),'·','tope '+tope);if(r.status!==200||leidas>tope)mal.push(nombre);return t};
await pide('/datos',120,'/datos');await pide('/dia, al abrir',20,'/dia');await pide('/dia/mias, la primera vez',3000,'/dia/mias?desde=');
await pide('/dia/mias, cada día',30,'/dia/mias?desde=2026-12-22&c=2400');await pide('/dia/mias, con 2.400 correcciones',6000,'/dia/mias?desde=2026-12-22&c=0');
await pide('/dia/responder',20,'/dia/responder',{dia:'2026-12-22',hora:19,o:0});await pide('/cartas',100,'/cartas',{});await pide('/comunidad',600,'/comunidad');
await pide('/test, al abrir',300,'/test');await pide('/test/empezar',700,'/test/empezar',{tipo:'sim'});
await pide('/test/duelo, la primera vez (todo Hoy)',3000,'/test/duelo',{});await D.prepare("UPDATE test_duelo SET j='{\"h\":\"2026-12-21\"}' WHERE pid='p1' AND opo='hoy'").run();await pide('/test/duelo, cada día',200,'/test/duelo',{});await pide('/test/duelo, otra vez el mismo día',120,'/test/duelo',{});await pide('/test/duelo/responde',120,'/test/duelo/responde',{k:1,id:1,o:0});await pide('/test/rapidas',500/* 50 rápidas y, desde el 1/1/2027, el porqué de cada una */,'/test/rapidas',{temas:[],n:50});await pide('/test/rapidas/vistas',20,'/test/rapidas/vistas',{v:{1:1,2:0}});
await pide('/monkey/cambios, sin nada',10,'/monkey/cambios?v=5');await pide('/monkey/envio',20,'/monkey/envio',{dev:'d1',e:{'c:1':{s:{ni:2},m:9}}});await pide('/monkey/foto, una página',2600,'/monkey/foto?tras=');
for(let i=0;i<150;i++)await D.batch([D.prepare("INSERT INTO mk_envios (pid,dev,t,e) VALUES ('p1','d',?1,'{\"c:9\":{\"s\":{\"ni\":3},\"m\":99}}')").bind(AHORA),D.prepare("UPDATE mk_cuenta SET n=n+1,t0=?1 WHERE pid='p1'").bind(AHORA)]);
await pide('/monkey/cambios, juntando 150 envíos',2000,'/monkey/cambios?v=5');await pide('/open',50,'/open');
leidas=0;for(const s of L)cuenta((await D.prepare(s).run().catch(()=>null))?.meta);console.log('schema.sql, en cada publicación'.padEnd(46),'leídas',leidas);if(leidas>1000)mal.push('schema.sql');
await mf.dispose();if(mal.length){console.error('LEEN DEMASIADO: '+mal.join(' · '));process.exit(1)}console.log('Todo dentro de su tope.');process.exit(0);
