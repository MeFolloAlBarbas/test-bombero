// De dónde llega la gente nueva (25/12/2026): suma por canal y paso, sin guardar quién (servidor/src/canales.js, con SQLite real y Firebase simulado).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';
const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},async all(){return {results:sq.prepare(this.s).all(num(this.s,this.a))}},async first(){return sq.prepare(this.s).get(num(this.s,this.a))??null},async run(){return sq.prepare(this.s).run(num(this.s,this.a))}});
const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid,ahora){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:ahora/1000-10,exp:ahora/1000+3600}));
  return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
const env={DB:{prepare:prep}},HOY=Date.UTC(2027,0,20,11),FB={'admins/u9':{pid:'persona9'}};for(const n of [1,9]){FB[`devices/u${n}`]={pid:'persona'+n,key:'k'+n};FB[`perfiles/k${n}`]={pid:'persona'+n,nombre:'N'+n}}
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
const pide=async(uid,datos)=>{const headers=uid?{authorization:'Bearer '+await sesion(uid,HOY)}:{};return srv.fetch(datos?new Request('https://x/canal',{method:'POST',headers,body:JSON.stringify(datos)}):new Request('https://x/canal?yo=persona'+uid?.slice(1),{headers}),env,{},()=>HOY)};
const suma=async(de,dia,paso,est=200)=>assert.equal((await pide('anonimo',{de,dia,paso})).status,est,[de,dia,paso].join());

test('suma por canal, sin nada de quién; «vuelve» solo sobre quien ha tenido tiempo; lo lee el administrador',async()=>{
  for(const p of ['llega','llega','responde','cuenta','vuelve'])await suma('wa','2027-01-02',p);await suma('wa','2027-01-15','llega');await suma('wa','2027-01-12','vuelve');await suma('ac3','2027-01-20','llega');await suma('<b>','2027-01-20','llega');await suma('te','2027-01-20','llega');
  assert.deepEqual(sq.prepare("SELECT name FROM pragma_table_info('canales')").all().map(x=>x.name),['dia','de','paso','n']);
  assert.equal((await pide('u1')).status,403);const {lista}=await (await pide('u9')).json();
  assert.deepEqual(lista,[{de:'wa',llega:3,responde:1,cuenta:1,antes:2,vuelve:1},{de:'ac3',llega:1,responde:0,cuenta:0,antes:0,vuelve:0},{de:'otro',llega:1,responde:0,cuenta:0,antes:0,vuelve:0},{de:'te',llega:1,responde:0,cuenta:0,antes:0,vuelve:0}]);});
test('no se cuela nada: ni sin sesión, ni un paso, un día o un canal inventados',async()=>{const n=()=>sq.prepare('SELECT COUNT(*) AS n FROM canales').get().n,antes=n();
  assert.equal((await pide('',{de:'wa',dia:'2027-01-20',paso:'llega'})).status,401);await suma('wa','2027-01-20','paga',400);await suma('wa','2027-01-21','llega',400);await suma('wa','2026-10-01','llega',400);await suma('wa',null,'llega',400);assert.equal(n(),antes);});
