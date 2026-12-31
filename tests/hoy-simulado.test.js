// Las pruebas del navegador usan un Hoy del Ayuntamiento en pequeño (navegador/hoy-simulado.mjs). Aquí se le pide lo mismo que al servidor de verdad: si cambia lo que uno contesta, el otro también.
import test from 'node:test';import assert from 'node:assert/strict';
import {baseDatos,firma,jwk} from './servidor-prueba.js';import srv from '../servidor/src/index.js';import {BIENVENIDA} from '../servidor/src/demo.js';import {DIA,DATOS,pregunta} from './navegador/hoy-simulado.mjs';
const HOY=DATOS.hoy,AHORA=Date.parse(HOY+'T12:30:00+01:00'),{sq,DB}=baseDatos(),pon=(id,n)=>sq.prepare('INSERT OR REPLACE INTO preguntas VALUES (?,?)').run(id,JSON.stringify({...pregunta(n),id,src:{m:'x'}}));
for(let n=1;n<=12;n++)pon(n,n);BIENVENIDA.forEach((id,i)=>pon(id,21+i));sq.prepare('INSERT INTO plan VALUES (?,?)').run(HOY,JSON.stringify([1,2,3,4,5,6,7,8,9,10,11,12]));
const FB={};for(const n of [1,2]){FB['devices/u'+n]={pid:'p'+n,key:'k'+n};FB['perfiles/k'+n]={pid:'p'+n,nombre:'N'+n}}
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
const real=async(n,ruta,b)=>{const r=await srv.fetch(b?new Request('https://x/dia'+ruta,{method:'POST',headers:{authorization:'Bearer '+await firma('u'+n,AHORA)},body:JSON.stringify({yo:'p'+n,...b})}):new Request(`https://x/dia${ruta}${ruta.includes('?')?'&':'?'}yo=p${n}`,{headers:{authorization:'Bearer '+await firma('u'+n,AHORA)}}),{DB},{},()=>AHORA);return {s:r.status,j:await r.json()};};
const simulado=(n,ruta,b)=>{const x=DIA.pide(ruta,b||{},'p'+n);return x.status?{s:x.status,j:x.json}:{s:200,j:x};};
// La forma: qué campos lleva y de qué tipo. De una lista, la de lo primero que no sea null; de lo que va por hora o por pregunta, la de una cualquiera. Los números de pregunta no se miran: aquí son un texto.
const forma=x=>x===null?'null':Array.isArray(x)?[...new Set(x.filter(v=>v!==null).slice(0,1).map(forma))]:typeof x==='object'?Object.keys(x).length&&Object.keys(x).every(k=>/^q?\d+$/.test(k))?{'*':forma(Object.values(x)[0])}:Object.fromEntries(Object.keys(x).filter(k=>k!=='id'&&k!=='ids').sort().map(k=>[k,forma(x[k])])):typeof x;

test('el Hoy de las pruebas del navegador contesta como el servidor de verdad',async()=>{
  sq.exec("INSERT INTO dia_nuevo VALUES ('p1','0')");
  for(const [ruta,b] of [['/responder',{dia:HOY,hora:9,o:1}],['/responder',{dia:HOY,hora:9,o:0}],['/responder',{dia:HOY,hora:10,o:null}],['/responder',{dia:'2026-12-15',hora:9,o:0}],['/comodin',{dia:HOY,hora:11,t:'f50',n:3}],['/tirada',{dia:HOY}],['/traspaso',{}],['/nada',{}]]){
    const a=await real(1,ruta,b),z=simulado(1,ruta,b);assert.equal(z.s,a.s,ruta+' '+JSON.stringify(b));if(a.s===200)assert.deepEqual(forma(z.j),forma(a.j),ruta+' '+JSON.stringify(b));else if(a.j.error&&z.j.error)assert.equal(typeof z.j.error,'string');}
  for(const ruta of ['','/mias','/votos?id=1'])assert.deepEqual(forma(simulado(1,ruta).j),forma((await real(1,ruta)).j),ruta);
  const a=await real(1,''),z=simulado(1,'');assert.deepEqual(Object.values(z.j.e).map(e=>e.a),Object.values(a.j.e).map(e=>e.a),'vale la primera respuesta');
});
test('cuenta nueva: las de bienvenida, igual que el servidor de verdad',async()=>{
  DIA.hora=12;const b={dia:HOY,resp:{9:0}},a=await real(2,'/estreno',b),z=simulado(2,'/estreno',b);assert.deepEqual(forma(z.j),forma(a.j));assert.equal(z.j.nuevo.ids.filter(Boolean).length,a.j.nuevo.ids.filter(Boolean).length);
  assert.deepEqual(forma(simulado(2,'').j),forma((await real(2,'')).j));
  const datos=await (await srv.fetch(new Request('https://x/datos'),{DB},{},()=>AHORA)).json(),c=x=>forma(x.banco[0]);assert.deepEqual(c(DATOS),c(datos),'lo que viaja de una pregunta sin responder');
});
