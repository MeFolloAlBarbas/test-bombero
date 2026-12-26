// Comunidad (servidor/src/comunidad.js) con una base SQLite de verdad y Firebase simulado.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';import {lunes} from '../servidor/src/comunidad.js';
const AHORA=Date.UTC(2026,11,16,11),SEMANA=7*864e5;   // miércoles 16/12
const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
// D1 usa ?1, ?2 repetibles, igual que SQLite.
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},_(){return sq.prepare(this.s)},async all(){return {results:this._().all(num(this.s,this.a))}},async first(){return this._().get(num(this.s,this.a))??null},async run(){const r=this._().run(num(this.s,this.a));return {...r,meta:{changes:Number(r.changes)}}}});
const env={DB:{prepare:prep,async batch(L){sq.exec('BEGIN');try{const R=[];for(const x of L)R.push(await x.run());sq.exec('COMMIT');return R}catch(e){sq.exec('ROLLBACK');throw e}}}};
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const otra=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b=x=>Buffer.from(x).toString('base64url');
async function sesion(uid,ahora=AHORA,{clave=par,...mas}={}){const t=b(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:ahora/1000-10,exp:ahora/1000+3600,...mas}));return t+'.'+b(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',clave.privateKey,new TextEncoder().encode(t))))}
const FB={};for(const [u,p,n] of [['u1','p1','Marta'],['u2','p2','Iván'],['u3','p3','Lucía'],['u9','p9','Pedro']]){FB[`devices/${u}`]={pid:p,key:'k'+p};FB[`perfiles/k${p}`]={pid:p,nombre:n}}FB['admins/u9']={pid:'p9'};
let lecturas=0;const CHECKS=[];globalThis.fetch=async(u,o)=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});lecturas++;assert.match(o.headers.authorization,/^Bearer /);CHECKS.push(o.headers['x-firebase-appcheck']);const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('{}',{status:404})};
async function pide(n,ruta,datos,{ahora=AHORA,token,yo='p'+n}={}){token??=await sesion('u'+n,ahora);const h={authorization:'Bearer '+token,origin:'https://mefolloalbarbas.github.io'};
  const r=await srv.fetch(datos?new Request('https://x/comunidad'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo,...datos})}):new Request(`https://x/comunidad${ruta}?yo=${yo}`,{headers:h}),env,{},()=>ahora);return {s:r.status,...await r.json()}}
const P={tema:'Teoría del Fuego',q:'Qué incendios son de clase F?',o:['Aceites de cocina','Metales','Gases'],c:0,porque:'Arden a temperaturas muy altas.',ojo:''};
test('el lunes de cada semana',()=>{assert.equal(lunes('2026-12-16'),'2026-12-14');assert.equal(lunes('2026-12-20'),'2026-12-14');assert.equal(lunes('2026-12-14'),'2026-12-14');assert.equal(lunes('2027-01-02',-1),'2026-12-21')});
test('sin una sesión auténtica no se entra',async()=>{
  for(const token of ['','a.b.c',await sesion('u1',AHORA,{clave:otra}),await sesion('u1',AHORA,{aud:'otro'}),await sesion('u1',AHORA-2*36e5)])assert.equal((await pide(1,'',null,{token})).s,401);
  assert.equal((await pide(1,'',null,{yo:'p2'})).s,403,'no vale decir que eres otro');
  FB['vetados/u3']={pid:'p3'};assert.equal((await pide(3,'')).s,403,'expulsado');delete FB['vetados/u3'];
});
let id;
test('una por semana, con los datos completos',async()=>{
  for(const mal of [{q:'corta'},{o:['a']},{o:['a','']},{o:['a','A']},{o:['a','b'],c:2},{o:['a','b','c','d']},{o:['a','A','b']},{c:3},{porque:''},{tema:''},{q:'x'.repeat(161)}])assert.equal((await pide(1,'/publicar',{...P,...mal})).s,400);
  const r=await pide(1,'/publicar',P);assert.equal(r.s,200);id=r.pregunta.id;assert.equal(r.pregunta.n,'Marta');assert.equal(r.pregunta.suya,true);
  assert.equal((await pide(1,'/publicar',P)).s,409);assert.equal((await pide(1,'/publicar',{...P,q:'Otra pregunta distinta?'},{ahora:AHORA+SEMANA})).s,200,'la semana siguiente sí');
});
test('la solución solo viaja a quien ya ha respondido, y la primera respuesta es la que vale',async()=>{
  const antes=(await pide(2,'')).preguntas.find(x=>x.id===id);for(const k of ['c','porque','ojo','si','bien','elegidas'])assert.ok(!(k in antes),k);
  assert.equal((await pide(2,'/votar',{id,v:1})).s,403,'votar exige responder');
  const r=(await pide(2,'/responder',{id,o:1})).pregunta;assert.deepEqual([r.c,r.mia,r.resp,r.bien],[0,1,1,0]);
  assert.equal((await pide(2,'/responder',{id,o:0})).pregunta.mia,1);assert.equal((await pide(1,'/responder',{id,o:0})).s,403);
});
test('un corazón por persona, que se puede quitar; no hay voto en contra',async()=>{
  await pide(3,'/responder',{id,o:0});await pide(3,'/votar',{id,v:1});await pide(2,'/votar',{id,v:1});await pide(2,'/votar',{id,v:1});
  assert.equal((await pide(2,'/votar',{id,v:-1})).s,400);let r=(await pide(2,'')).preguntas.find(x=>x.id===id);assert.deepEqual([r.si,r.voto,r.resp,r.bien],[2,1,2,1]);assert.deepEqual(r.elegidas,[1,1,0],'cuántos eligieron cada opción');
  r=(await pide(2,'/votar',{id,v:0})).pregunta;assert.deepEqual([r.si,r.voto],[1,0]);assert.equal((await pide(1,'/votar',{id,v:1})).s,403);
  const m=(await pide(2,'',null,{ahora:AHORA+SEMANA})).mejor;assert.deepEqual([m.id,m.n,m.si],[id,'Marta',1]);assert.equal((await pide(2,'')).mejor,null);
});
test('las denuncias no ocultan nada y solo las ve el administrador',async()=>{
  assert.equal((await pide(2,'/denunciar',{id,motivo:'porque sí'})).s,400);assert.equal((await pide(2,'/denunciar',{id,motivo:'Copiada'})).pregunta.denunciada,true);await pide(3,'/denunciar',{id,motivo:'Ofensiva'});
  assert.ok((await pide(3,'')).preguntas.some(x=>x.id===id));assert.equal((await pide(2,'/denuncias')).s,403);
  const D=(await pide(9,'/denuncias')).denuncias;assert.equal(D.length,1);assert.deepEqual(D[0].motivos.sort(),['Copiada','Ofensiva']);
  assert.equal((await pide(2,'/descartar',{id})).s,403);await pide(9,'/descartar',{id});assert.equal((await pide(9,'/denuncias')).denuncias.length,0);
});
test('editar: solo su autor, y solo las explicaciones',async()=>{
  const porque='El aceite arde a más de 300 °C.',ojo='No usar agua.';
  for(const n of [2,9])assert.equal((await pide(n,'/editar',{id,porque,ojo})).s,403);
  for(const mal of [{porque:''},{porque:'x'.repeat(301)},{porque,ojo:'x'.repeat(201)}])assert.equal((await pide(1,'/editar',{id,...mal})).s,400);
  const r=(await pide(1,'/editar',{id,porque,ojo,q:'Otra pregunta distinta?',o:['x','y','z'],c:2})).pregunta;assert.deepEqual([r.porque,r.ojo,r.q,r.o,r.c,r.resp,r.si],[porque,ojo,P.q,P.o,0,2,1]);
  assert.equal((await pide(2,'')).preguntas.find(x=>x.id===id).porque,porque,'los demás ven la nueva');
  assert.equal((await pide(1,'/editar',{id,porque,ojo:''})).pregunta.ojo,'','el Ojo se puede quitar');
});
test('borrar: solo su autor o el administrador, y no deja restos',async()=>{
  assert.equal((await pide(2,'/borrar',{id})).s,403);assert.equal((await pide(1,'/borrar',{id})).borrada,id);
  for(const t of ['com_respuestas','com_conteo','com_votos','com_denuncias'])assert.equal(sq.prepare(`SELECT COUNT(*) n FROM ${t} WHERE id=?`).get(id).n,0);
  assert.equal((await pide(2,'/responder',{id,o:0})).s,404);assert.equal((await pide(1,'/publicar',P)).s,200,'puede volver a publicar esta semana');
  const suya=(await pide(1,'')).preguntas[0].id;assert.equal((await pide(9,'/borrar',{id:suya})).s,200);
});
test('Firebase se consulta una vez cada pocas horas, y una etiqueta es solo texto',async()=>{
  await pide(2,'');lecturas=0;await pide(2,'');assert.equal(lecturas,0);await pide(2,'',null,{ahora:AHORA+SEMANA+4*36e5});assert.equal(lecturas,4);
  const r=await pide(3,'/publicar',{...P,q:'<img src=x onerror=alert(1)> qué es?'});assert.equal(r.pregunta.q,'<img src=x onerror=alert(1)> qué es?');
});

test('el permiso de App Check de la persona llega a Firebase; sin él no se manda nada',async()=>{
  const r=await import('../servidor/src/persona.js');for(const [manda,espera] of [['permiso',['permiso','permiso','permiso','permiso']],[null,[undefined,undefined,undefined,undefined]]]){CHECKS.length=0;
    const h={authorization:'Bearer '+await sesion('u1',AHORA)};if(manda)h['x-firebase-appcheck']=manda;
    await r.quien(new Request('https://x/',{headers:h}),{DB:{prepare:()=>({bind:()=>({first:async()=>null,run:async()=>{}})})}},'p1',AHORA);assert.deepEqual(CHECKS,espera);}});
test('con dos respuestas también vale',async()=>{const ahora=AHORA+3*SEMANA;
  const r=await pide(1,'/publicar',{...P,o:['Constante','Variable'],c:1},{ahora});assert.equal(r.s,200);const id=r.pregunta.id;assert.deepEqual(r.pregunta.elegidas,[0,0]);
  assert.equal((await pide(2,'/responder',{id,o:2},{ahora})).s,400,'no hay tercera');const x=(await pide(2,'/responder',{id,o:1},{ahora})).pregunta;assert.deepEqual([x.c,x.bien,x.elegidas],[1,1,[0,1]]);
  assert.equal((await pide(1,'/editar',{id,porque:'Otra explicación.',ojo:''},{ahora})).s,200);assert.equal((await pide(1,'/borrar',{id},{ahora})).s,200);
});
test('el muro trae enteras esta semana y la pasada, y como poco las 50 últimas',async()=>{
  const mete=(sem,n)=>{for(let i=0;i<n;i++)sq.prepare("INSERT INTO com_preguntas (pid,sem,tema,q,o,c,porque,ojo,t) VALUES (?,?,'ACS','¿Pregunta inventada?','[\"a\",\"b\",\"c\"]',0,'Porque sí, claro.','',0)").run(sem+i,sem)};
  mete('2027-03-01',40);mete('2027-03-08',55);const mejor=sq.prepare("SELECT MIN(id) AS id FROM com_preguntas WHERE sem='2027-03-08'").get().id;sq.prepare('UPDATE com_preguntas SET si=9 WHERE id=?').run(mejor);mete('2027-03-15',58);
  const r=await pide(2,'',null,{ahora:Date.UTC(2027,2,17,11)});assert.equal(r.mejor.id,mejor);assert.equal(r.preguntas.length,113);assert.ok(r.preguntas.some(x=>x.id===mejor),'la mejor está en el muro');assert.ok(r.preguntas.every((x,i,L)=>!i||x.id<L[i-1].id),'de la más nueva a la más antigua');
  assert.equal((await pide(2,'',null,{ahora:Date.UTC(2027,5,16,11)})).preguntas.length,50);
});
test('la Comunidad de Madrid tiene la suya: 4 respuestas, solo el dueño y sin mezclarse con la otra',async()=>{
  const G=async n=>srv.fetch(new Request(`https://x/comunidad?opo=bcm&yo=p${n}`,{headers:{authorization:'Bearer '+await sesion('u'+n)}}),env,{},()=>AHORA).then(async r=>({s:r.status,...await r.json()})),Q={...P,tema:'1. Función pública',o:['a','b','c','d'],c:3,opo:'bcm'};
  assert.equal((await G(1)).s,403);assert.equal((await pide(1,'/publicar',Q)).s,403);
  const antes=sq.prepare('SELECT COUNT(*) n FROM com_preguntas').get().n;assert.equal((await pide(9,'/publicar',{...Q,o:['a','b','c']})).s,400);assert.equal((await pide(9,'/publicar',{...P,o:Q.o})).s,400,'en la otra siguen siendo tres');
  const r=await pide(9,'/publicar',Q);assert.equal(r.s,200);assert.equal(r.x,30,'publicar, 30 puntos');assert.deepEqual([r.pregunta.c,r.pregunta.elegidas],[3,[0,0,0,0]]);assert.equal(sq.prepare('SELECT COUNT(*) n FROM com_preguntas').get().n,antes);
  sq.prepare("INSERT INTO bcm_preguntas (pid,sem,tema,q,o,c,porque,ojo,t) VALUES ('p2','2026-12-14','T','¿Pregunta inventada?','[\"a\",\"b\",\"c\",\"d\"]',3,'Porque sí, claro.','',0)").run();const id=sq.prepare("SELECT id FROM bcm_preguntas WHERE pid='p2'").get().id;
  assert.equal((await pide(9,'/responder',{id,o:4,opo:'bcm'})).s,400);const x0=await pide(9,'/responder',{id,o:3,opo:'bcm'}),x=x0.pregunta;assert.equal(x0.x,40,'acertar, 10');assert.equal('x' in await pide(9,'/responder',{id,o:3,opo:'bcm'}),false,'repetir no suma');assert.deepEqual([x.resp,x.bien,x.elegidas],[1,1,[0,0,0,1]]);assert.equal((await pide(9,'/votar',{id,v:1,opo:'bcm'})).pregunta.si,1);
  assert.equal((await G(9)).preguntas.length,2);await pide(9,'/borrar',{id,opo:'bcm'});assert.equal((await G(9)).preguntas.length,1);assert.equal(sq.prepare('SELECT COUNT(*) n FROM bcm_conteo').get().n,0);
  await pide(9,'/borrar',{id:r.pregunta.id,opo:'bcm'});assert.equal((await pide(9,'/publicar',Q)).x,40,'borrar y volver a publicar no suma otra vez');
});
test('sin cuenta se ve la pregunta elegida, sin autor ni solución; si no está, nada',async()=>{
  const ver=async ahora=>(await srv.fetch(new Request('https://x/comunidad/asoma'),env,{},()=>ahora)).json(),H=36e5;
  assert.deepEqual(await ver(AHORA+90*H),{pregunta:null});
  const pon=(pid,sem,q,si,t=1)=>sq.prepare("INSERT INTO com_preguntas (pid, sem, tema, q, o, c, porque, ojo, t, si) VALUES (?,?,'Sanitario',?,?,1,'Porque sí.','',?,?)").run(pid,sem,q,JSON.stringify(['Una','Dos']),t,si);
  sq.exec("INSERT INTO com_gente (uid, pid, nombre, t) VALUES ('uc','pc','La Campanilla',1)");
  pon('pc','2026-11-02','¿La suya?',2);pon('pc','2026-11-09','¿Otra suya?',1);pon('pc','2026-12-28','¿Una posterior?',9,Date.UTC(2026,11,29));pon('pz','2026-11-02','¿La más votada, de otro?',50);
  assert.deepEqual(await ver(AHORA+91*H),{pregunta:{t:'Sanitario',q:'¿La suya?',o:['Una','Dos']}});
});
