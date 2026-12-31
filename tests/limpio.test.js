// Juego limpio (servidor/src/limpio.js): qué salta y, sobre todo, qué no. SQLite real y Firebase simulado, como en open.test.js.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';import {calcados,aciertaFuera} from '../servidor/src/limpio.js';import {TEMAS} from '../test-reglas.js';

// Azar repetible.
const azar=n=>()=>{n|=0;n=n+0x6D2B79F5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
// Un Open inventado: cada uno con su nivel, preguntas más y menos difíciles, una opción mala que tienta más y temas que cada grupo lleva peor (gente que estudia junta).
function gente(N,r){const c=Array.from({length:95},()=>Math.floor(r()*3)),d=c.map(()=>r()*1.6-.8),tienta=c.map(()=>.5+r()*.4),flojo=Array.from({length:8},()=>Array.from({length:19},()=>r()<.25));
  return {c,A:Array.from({length:N},(_,p)=>{const n=r()*2;return c.map((b,i)=>{const x=n+d[i]-(flojo[p%8][Math.floor(i/5)]?1:0);if(r()<1/(1+Math.exp(-x)))return b;if(r()<.25)return null;return r()<tienta[i]?(b+1)%3:(b+2)%3})})}}
const van=[...Array(90).keys()];

test('fallos calcados: quien copia sale; en 40 Open de gente honrada, casi nadie',()=>{
  let falsas=0;for(let s=1;s<=40;s++){const {c,A}=gente(s%2?60:200,azar(s));falsas+=calcados(A,c,van).length}
  assert.ok(falsas<=4,`parejas honradas señaladas: ${falsas}`);
  let vistas=0;for(let s=1;s<=20;s++){const r=azar(100+s),{c,A}=gente(100,r);A[7]=A[3].map(x=>r()<.1?Math.floor(r()*3):x);if(calcados(A,c,van).some(p=>p.x===3&&p.y===7))vistas++}   // copia nueve de cada diez; se escapa quien copia de alguien con muy pocos fallos
  assert.ok(vistas>=14,`copias cazadas: ${vistas} de 20`);
  assert.deepEqual(calcados(Array(9).fill(Array(95).fill(1)),Array(95).fill(0),van),[],'con menos de diez no se puede comparar');});
test('salir de la página solo cuenta si acierta bastante más que sin salir',()=>{
  assert.equal(aciertaFuera(14,15,60,100),true);assert.equal(aciertaFuera(9,15,60,100),false);assert.equal(aciertaFuera(5,6,70,100),false,'pocas');assert.equal(aciertaFuera(20,21,1,2),true);assert.equal(aciertaFuera(6,6,3,3),false);});

const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},async all(){return {results:sq.prepare(this.s).all(num(this.s,this.a))}},async first(){return sq.prepare(this.s).get(num(this.s,this.a))??null},async run(){const r=sq.prepare(this.s).run(num(this.s,this.a));return {meta:{changes:Number(r.changes)}}}});
const env={DB:{prepare:prep,async batch(L){for(const p of L)await p.run()}}},H=(d,h,m=0)=>Date.UTC(2027,0,d,h-1,m);
let id=0;for(const t of TEMAS)for(let k=0;k<6;k++){id++;sq.prepare('INSERT INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,q:`P${id}`,o:['a','b','c'],c:id%3,t,src:{m:'x'}}))}
sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
for(let d=4;d<=28;d++)sq.prepare('INSERT INTO plan VALUES (?,?)').run(`2027-01-${String(d).padStart(2,'0')}`,JSON.stringify(Array.from({length:12},(_,h)=>(d-4)*7+h+1)));
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']),jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid,ahora){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:ahora/1000-10,exp:ahora/1000+3600}));return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))))}
const FB={'admins/u9':{pid:'p9'}};for(let n=1;n<=9;n++){FB[`devices/u${n}`]={pid:'p'+n,key:'k'+n};FB[`perfiles/k${n}`]={pid:'p'+n,nombre:'N'+n}}
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
async function pide(n,ruta,datos,ahora,est=200){const h={authorization:'Bearer '+await sesion('u'+n,ahora)},r=await srv.fetch(datos?new Request('https://x'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo:'p'+n,...datos})}):new Request(`https://x${ruta}?yo=p${n}`,{headers:h}),env,{},()=>ahora),j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j}
const APA='aparato-de-prueba-1',filas=t=>sq.prepare(`SELECT * FROM ${t}`).all().map(x=>({...x}));

test('Hoy: se guarda si se salió y desde qué navegador; lo mal formado no guarda nada ni impide responder',async()=>{
  const D='2027-01-05',r=(n,hora,o,x)=>pide(n,'/dia/responder',{dia:D,hora,o,...x},H(5,21));
  await r(1,9,0,{ap:APA,f:[2,40]});await r(1,10,0,{ap:APA});await r(2,9,0,{ap:'<b>',f:[1,-3]});await r(2,10,0,{f:'x'});await r(2,11,0,{f:[1,3]});
  assert.deepEqual(filas('dia_fuera'),[{dia:D,pid:'p1',hora:9,n:2,s:40}]);assert.deepEqual(filas('aparatos').map(x=>[x.ap,x.pid]),[[APA,'p1']]);
  await r(1,9,0,{f:[9,900]});assert.equal(filas('dia_fuera')[0].n,2,'repetir la respuesta no lo cambia');});

test('Hoy en el Panel: la segunda cuenta que responde después y quien sale y acierta; el que sale y falla como siempre, no; solo lo ve el administrador',async()=>{
  // p3 responde sin saber y p4, desde el mismo navegador, acierta después. p5 sale y acierta; sin salir, la mitad. p6 sale igual y acierta la mitad.
  for(let d=6;d<=14;d++){const D=`2027-01-${String(d).padStart(2,'0')}`,ids=JSON.parse(sq.prepare('SELECT ids FROM plan WHERE fecha=?').get(D).ids);if(new Date(D).getUTCDay()===0)continue;
    for(const h of [9,10,11,12]){const c=ids[h-9]%3,mal=(c+1)%3,sale=h<11,x=n=>(d+h+n)%2?c:mal;
      await pide(3,'/dia/responder',{dia:D,hora:h,o:mal,ap:'aparato-de-prueba-2'},H(d,13));await pide(4,'/dia/responder',{dia:D,hora:h,o:c,ap:'aparato-de-prueba-2'},H(d,13,1));
      await pide(5,'/dia/responder',{dia:D,hora:h,o:sale?c:x(0),...(sale&&{f:[1,60]})},H(d,14));await pide(6,'/dia/responder',{dia:D,hora:h,o:x(1),...(sale&&{f:[1,60]})},H(d,14))}}
  await pide(1,'/limpio',null,H(15,10),403);const r=await pide(9,'/limpio',null,H(15,10));
  assert.deepEqual(r.hoy.map(x=>x.nombre),['N4','N5']);assert.match(r.hoy[0].por[0],/^Comparte aparato con N3 y responde después: 32 preguntas, acierta 32$/);assert.match(r.hoy[1].por[0],/^Sale de la página y acierta: 16 de 16 cuando sale, 50 % cuando no$/);
  assert.equal(r.fecha,null);assert.deepEqual(r.open,[]);
  sq.prepare('INSERT INTO maz_duenos VALUES (?)').run('p3');assert.deepEqual((await pide(9,'/limpio',null,H(15,10))).hoy.map(x=>x.nombre),['N5'],'las cuentas de prueba del dueño no cuentan');sq.exec('DELETE FROM maz_duenos');});

test('Open en el Panel: salidas, mismo navegador, muy rápido y calcados',async()=>{
  const e=await pide(3,'/open/empezar',{ap:'aparato-de-prueba-2'},H(30,10)),c=e.preguntas.map(q=>q.id%3);await pide(4,'/open/empezar',{ap:'aparato-de-prueba-2'},H(30,12));
  const g=gente(30,azar(5)),pasa=a=>a.map((x,i)=>x===null?null:(x-g.c[i]+c[i]+3)%3),malas=pasa(g.A[0]);
  await pide(3,'/open/guardar',{a:malas,entregar:true},H(30,11));
  await pide(4,'/open/guardar',{a:Array(95).fill(null),f:{0:[1,30],1:[1,20],96:[1,30],2:[1,2],x:[1,9]}},H(30,12,2));
  await pide(4,'/open/guardar',{a:c,f:{1:[2,50],5:[1,100]},entregar:true},H(30,12,20));
  assert.deepEqual(JSON.parse(filas('open_fuera')[0].j),{0:[1,30],1:[2,50],5:[1,100]},'se suma lo de cada envío y lo que no vale no entra');
  for(let n=10;n<38;n++)sq.prepare("INSERT INTO open_intentos VALUES ('2027-01-30',?,?,?,?,?,1,1,1,5)").run('x'+n,'X'+n,H(30,10),JSON.stringify(n===10?malas:pasa(g.A[n-9])),H(30,11));
  const r=await pide(9,'/limpio',null,H(30,22)),de=n=>r.open.find(x=>x.nombre===n)?.por.join(' | ')||'';assert.equal(r.fecha,'2027-01-30');
  assert.match(de('N4'),/Salió de la página en 3 preguntas, 3 min en total\. Acertó 3 de 3; en las demás, 100 %/);assert.match(de('N4'),/Comparte aparato con N3, que lo empezó antes/);assert.match(de('N4'),/Un 10,00 en 20 minutos/);
  assert.match(de('N3'),/\d+ fallos calcados con X10/);assert.match(de('X10'),/fallos calcados con N3/);assert.deepEqual(r.open.map(x=>x.nombre).sort(),['N3','N4','X10'],'nadie más');});
