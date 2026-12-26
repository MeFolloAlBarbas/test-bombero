// Equipos del Open (25/12/2026): crear, entrar con el enlace, el tope de 3 y salir (servidor/src/equipos.js, con SQLite real y Firebase simulado).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';import {sqlBorrar} from '../scripts/borrar.mjs';
const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},async all(){return {results:sq.prepare(this.s).all(num(this.s,this.a))}},async first(){return sq.prepare(this.s).get(num(this.s,this.a))??null},async run(){return sq.prepare(this.s).run(num(this.s,this.a))}});
const env={DB:{prepare:prep,async batch(L){for(const x of L)await x.run()}}},HOY=Date.UTC(2026,11,28,11);let reloj=HOY;
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:HOY/1000-10,exp:HOY/1000+3600}));
  return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
const FB={};for(let n=1;n<=9;n++){FB[`devices/u${n}`]={pid:'persona'+n,key:'k'+n};FB[`perfiles/k${n}`]={pid:'persona'+n,nombre:'N'+n}}
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
async function pide(n,ruta,datos,est=200){const h=n?{authorization:'Bearer '+await sesion('u'+n)}:{},yo=n?`${ruta.includes('?')?'&':'?'}yo=persona${n}`:'';reloj+=1e3;
  const r=await srv.fetch(datos?new Request('https://x/equipo'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:'persona'+n,...datos})}):new Request(`https://x/equipo${ruta}${yo}`,{headers:h}),env,{},()=>reloj);
  const j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j;}
const nombres=r=>r.equipo.gente.map(x=>x.nombre);

test('se crea, se entra con el código, caben tres y cada uno está en uno solo; todos quedan apuntados al Open',async()=>{
  await pide(0,'',null,401);assert.equal((await pide(1,'')).equipo,null);
  const a=(await pide(1,'/crear',{})).equipo;assert.match(a.codigo,/^[A-Z2-9]{7}$/);assert.equal((await pide(1,'/crear',{})).equipo.codigo,a.codigo,'pulsar dos veces no hace dos equipos');
  await pide(2,'/unirse',{c:'AAAAAAA'},404);await pide(2,'/unirse',{c:"' OR 1"},404);
  assert.deepEqual(nombres(await pide(2,'/unirse',{c:a.codigo})),['N1','N2']);await pide(2,'/unirse',{c:a.codigo});
  const v=(await pide(4,'/crear',{})).equipo;assert.deepEqual(nombres(await pide(4,'/unirse',{c:a.codigo})),['N1','N2','N4'],'solo en el suyo, pasa al del enlace');await pide(0,'/ver?c='+v.codigo,null,404);await pide(4,'/salir',{});
  const b=(await pide(4,'/crear',{})).equipo;await pide(1,'/unirse',{c:b.codigo},409);assert.equal((await pide(1,'')).equipo.codigo,a.codigo,'con alguien dentro, no');
  const L=await Promise.allSettled([pide(3,'/unirse',{c:a.codigo}),pide(5,'/unirse',{c:a.codigo})]);assert.equal(L.filter(x=>x.status==='fulfilled').length,1,'dos a la vez en el último hueco: entra uno');
  assert.equal(sq.prepare('SELECT COUNT(*) n FROM open_equipos WHERE codigo=?').get(a.codigo).n,3);assert.notEqual(a.codigo,b.codigo);await pide(4,'/unirse',{c:a.codigo},409);assert.equal((await pide(4,'')).equipo.codigo,b.codigo,'si el otro está lleno, se queda en el suyo');
  assert.equal(sq.prepare("SELECT COUNT(*) n FROM open_apuntados WHERE fecha='2027-01-30'").get().n,4);});
test('el enlace enseña sin cuenta los nombres y nada más; al salir queda el hueco y, vacío, el equipo desaparece',async()=>{
  const {codigo}=(await pide(1,'')).equipo,v=await pide(0,'/ver?c='+codigo);assert.equal(v.gente.length,3);assert.deepEqual(Object.keys(v.gente[0]).sort(),['nombre','pid']);
  assert.equal((await pide(1,'/salir',{})).equipo,null);assert.equal((await pide(0,'/ver?c='+codigo)).gente.length,2);
  const c4=(await pide(4,'')).equipo.codigo;await pide(4,'/salir',{});await pide(0,'/ver?c='+c4,null,404);
  sq.exec(sqlBorrar('persona2'));assert.equal((await pide(0,'/ver?c='+codigo)).gente.length,1);});
test('se elige solo, dúo o trío: el equipo nace con su tope, y con alguien dentro ya no se cambia',async()=>{
  for(const n of [0,4,'2',null])await pide(4,'/modo',{n},400);assert.equal((await pide(4,'')).modo,null);
  assert.deepEqual(await pide(4,'/modo',{n:1}),{modo:1,equipo:null});const d=await pide(4,'/modo',{n:2}),c=d.equipo.codigo;assert.equal(d.equipo.n,2);
  assert.equal((await pide(4,'/modo',{n:3})).equipo.codigo,c,'sin nadie más, el enlace vale igual');await pide(4,'/modo',{n:2});
  const libre=[1,2,3,5];for(const n of libre)await pide(n,'/salir',{});assert.equal((await pide(5,'/unirse',{c})).modo,2);await pide(1,'/unirse',{c},409);assert.equal((await pide(0,'/ver?c='+c)).n,2);
  await pide(4,'/modo',{n:1},409);
  assert.equal((await pide(4,'/modo',{n:3})).equipo.n,3,'siendo dos, de dúo a trío');assert.equal((await pide(5,'')).modo,3,'para los dos');assert.equal((await pide(5,'/modo',{n:2})).equipo.gente.length,2,'y al revés, sin salir ninguno');await pide(1,'/unirse',{c},409);
  await pide(4,'/modo',{n:3});await pide(1,'/unirse',{c});await pide(4,'/modo',{n:2},409);await pide(1,'/salir',{});
  sq.exec('DELETE FROM open_modo');assert.equal((await pide(4,'')).equipo.n,3,'los de antes de elegir, tríos');assert.equal((await pide(4,'/modo',{n:2})).equipo.n,2);assert.equal((await pide(4,'/salir',{})).modo,null);});

test('«Busco dúo»: junta a quien más espera, avisa al otro, y con «Buscar a otro» no vuelven a coincidir',async()=>{
  sq.exec('DELETE FROM open_equipos;DELETE FROM open_modo');const eq=async n=>(await pide(n,'')).equipo,busca=(n,si=true)=>pide(n,'/buscar',{si});
  await pide(1,'/buscar',{si:true},409);for(const n of [1,2,3])await pide(n,'/modo',{n:2});await pide(4,'/modo',{n:3});
  assert.equal((await busca(1)).equipo.busca,1);assert.equal((await busca(4)).equipo.gente.length,1,'un trío no se junta con un dúo');await busca(1);
  const r=await busca(2);assert.deepEqual(nombres(r),['N1','N2']);assert.equal(r.equipo.busca,0);assert.deepEqual(r.avisos,[{para:['persona1'],title:'N2 va contigo en dúo',body:'Dúo completo para el Open.'}]);
  assert.equal((await busca(2)).equipo.codigo,r.equipo.codigo,'repetir la petición no cambia nada');const o=await pide(2,'/buscar',{si:true,otro:r.equipo.codigo});assert.deepEqual(nombres(await pide(2,'/buscar',{si:true,otro:r.equipo.codigo})),['N2']);assert.deepEqual(nombres(o),['N2']);assert.equal(o.equipo.busca,1);assert.match(o.avisos[0].title,/^N2 ha dejado el dúo$/);assert.equal((await eq(1)).busca,1,'el otro vuelve a buscar solo');
  await busca(1);await busca(2);assert.equal((await eq(1)).gente.length,1,'no se repiten');
  const t=await busca(3);assert.deepEqual(nombres(t),['N1','N3'],'primero, quien más espera');assert.equal((await eq(2)).busca,1);
  const s=await pide(1,'/salir',{});assert.equal(s.equipo,null);assert.deepEqual(nombres({equipo:await eq(3)}).sort(),['N2','N3'],'al salir uno, el otro encuentra enseguida');assert.equal(s.avisos.length,3);
  await pide(1,'/modo',{n:2});await busca(1);assert.equal((await busca(1,false)).equipo.busca,null);});
test('«Nos falta 1»: entra uno en un trío de dos, también si quien pulsa es la pareja; dos a la vez, solo uno; y con el Open empezado, nadie',async()=>{
  sq.exec('DELETE FROM open_equipos;DELETE FROM open_modo;DELETE FROM open_busca;DELETE FROM open_evita');const busca=n=>pide(n,'/buscar',{si:true});
  await pide(5,'/modo',{n:3});await busca(5);const a=(await pide(6,'/modo',{n:3})).equipo.codigo;const u=await pide(7,'/unirse',{c:a});assert.match(u.avisos[0].title,/^N7 se une a tu trío$/);
  const r=await busca(6);assert.deepEqual(nombres(r).sort(),['N5','N6','N7'],'la pareja, entera, al que esperaba');assert.deepEqual(r.avisos.map(x=>[x.para,x.title]),[[['persona5'],'N6 y N7 van contigo en trío'],[['persona7'],'N5 va contigo en trío']]);
  for(const n of [5,6,7])await pide(n,'/salir',{});
  for(const n of [1,2,3,4])await pide(n,'/modo',{n:2});await busca(1);await Promise.all([busca(2),busca(3)]);
  assert.deepEqual(sq.prepare('SELECT COUNT(*) n FROM open_equipos GROUP BY codigo ORDER BY n').all().map(x=>x.n),[1,1,2]);
  const s=(await Promise.all([2,3].map(n=>pide(n,'')))).find(x=>x.equipo.gente.length===1).equipo;sq.prepare("INSERT INTO open_alineacion (fecha,pid,codigo) VALUES ('2027-01-30',?,?)").run(s.gente[0].pid,s.codigo);
  assert.equal((await busca(4)).equipo.gente.length,1,'quien ya ha empezado no entra en el reparto');
  await pide(8,'/modo',{n:2});const f=(await busca(8)).equipo;assert.equal(f.gente.length,2,'pero los demás sí');
  sq.exec(sqlBorrar('persona8'));assert.equal(sq.prepare("SELECT COUNT(*) n FROM open_evita WHERE a='persona8' OR b='persona8'").get().n,0);});
