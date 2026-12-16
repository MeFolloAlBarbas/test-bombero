// Cambio de PIN y de nombre con el código real de index.html y un Firestore en memoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const R=new URL('../',import.meta.url),lee=f=>fs.readFileSync(new URL(f,R),'utf8'),html=lee('index.html');
const entre=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i,a);return html.slice(i,j)};
const codigo=entre('// Fusión del progreso entre dispositivos','const isIOS=')+entre('function cuentaAjena(','// ===== Contador de operaciones')+entre('async function restablecer(','async function expulsar(');

function nube(){const D=new Map(),n={D,cae:null};
  const red=k=>{if(n.cae&&n.cae(k))throw Object.assign(new Error('red'),{code:'unavailable'})};
  const upd=(M,k,v)=>{if(!M.has(k))throw new Error('not-found');M.set(k,{...M.get(k),...structuredClone(v)})},snap=(k,v)=>({id:k.split('/')[1],exists:()=>v!==undefined,data:()=>structuredClone(v)});
  n.fs={doc:(_,c,i)=>c+'/'+i,collection:(_,c)=>c,where:(c,_,v)=>[c,v],query:(c,w)=>({c,w}),
    getDoc:async k=>{red(k);return snap(k,D.get(k))},setDoc:async(k,v)=>{red('w:'+k);D.set(k,structuredClone(v))},updateDoc:async(k,v)=>{red('w:'+k);upd(D,k,v)},deleteDoc:async k=>{D.delete(k)},
    getDocs:async({c,w:[f,v]})=>({docs:[...D].filter(([k,d])=>k.startsWith(c+'/')&&d[f]===v).map(([k,d])=>snap(k,d))}),
    writeBatch:()=>{const L=[];return {set:(k,v)=>L.push(['set',k,v]),update:(k,v)=>L.push(['upd',k,v]),commit:async()=>{const M=new Map(D);for(const [t,k,v] of L){red('w:'+k);t==='set'?M.set(k,structuredClone(v)):upd(M,k,v)}D.clear();M.forEach((v,k)=>D.set(k,v))}}}};
  return n}
function aparato(N,uid,dias=[]){const ls={},daily=Object.fromEntries(dias.map(d=>[d,{9:{id:'q',a:0}}]));
  const c={console,crypto:webcrypto,TextEncoder,Uint8Array,Uint32Array,structuredClone,setTimeout:()=>0,clearTimeout(){},location:{reload(){c.recargas++}},recargas:0,N,uid,S0:{stats:{},fallos:[],daily,start:null},
    localStorage:{getItem:k=>ls[k]??null,setItem:(k,v)=>ls[k]=String(v),removeItem:k=>delete ls[k]}};
  vm.createContext(c);vm.runInContext(lee('progreso.js'),c);
  vm.runInContext(`var S=S0,LS='x',NAME='',DB=null,RANK=null,BANK=[],FS={fs:N.fs,db:{},uid,prot:false};
    const stable=v=>v&&typeof v==='object'?(Array.isArray(v)?'['+v.map(stable)+']':'{'+Object.keys(v).sort().map(k=>k+':'+stable(v[k]))+'}'):JSON.stringify(v);
    function adminTab(){}function pushRank(){}function save(){}function rkDel(){return Promise.resolve()}function rkSet(){}
    ${codigo}
    globalThis.A={login,changePin,changeName,restablecer,keyOfLogin,lee:()=>pull(true),sube:()=>DB.set(),responde:d=>{S.daily[d]={9:{id:'q',a:0}}},dias:()=>Object.keys(S.daily).sort().join(),quien:()=>({PID,KEY,NAME}),aviso:()=>lsGet('aviso-google')}`,c);
  return Object.assign(c.A,{recargas:()=>c.recargas})}
async function dos(){const N=nube(),a=aparato(N,'u1',['d1']);assert.equal(await a.login('Ana Prueba','1111'),'');await a.sube();
  const b=aparato(N,'u2',['d2']);assert.equal(await b.login('Ana Prueba','1111'),'');await b.sube();await a.lee();return {N,a,b}}
const perfil=(N,x)=>N.D.get('perfiles/'+x.quien().KEY);

test('al cambiar el PIN, el antiguo no entra y el nuevo trae todo el progreso',async()=>{const {N,a}=await dos();
  assert.equal(await a.changePin('2222'),'');
  const c=aparato(N,'u3');assert.match(await c.login('Ana Prueba','1111'),/ya no valen/);assert.equal(c.quien().PID,'');
  assert.equal(await c.login('Ana Prueba','2222'),'');assert.equal(c.dias(),'d1,d2');});
for(const [que,cambia,nombre,pin] of [['PIN',a=>a.changePin('2222'),'Ana Prueba','2222'],['nombre',a=>a.changeName('Ana Nueva','1111'),'Ana Nueva','1111']])
  test(`al cambiar el ${que}, el otro dispositivo pide entrar y lo respondido en él no se pierde`,async()=>{const {N,a,b}=await dos();
    assert.equal(await cambia(a),'');b.responde('d3');await b.sube();   // este envío aún cree estar en el perfil antiguo: no debe borrar la marca
    await b.lee();assert.equal(b.recargas(),1);assert.equal(b.aviso(),'pin');
    assert.match(await b.login('Ana Prueba','1111'),/ya no valen/);assert.equal(await b.login(nombre,pin),'');await b.sube();
    assert.deepEqual({...b.quien()},{...a.quien()});assert.equal(Object.keys(perfil(N,b).estado.daily).sort().join(),'d1,d2,d3');});
test('si falla la lectura o el envío, el cambio se cancela y no se toca nada',async()=>{
  for(const que of ['changePin','changeName'])for(const cae of [k=>k.startsWith('perfiles/'),k=>k.startsWith('w:perfiles/')]){const {N,a}=await dos(),antes=JSON.stringify([...N.D]),yo=a.quien();
    N.cae=cae;assert.match(await(que==='changePin'?a.changePin('2222'):a.changeName('Ana Nueva','1111')),/No se ha podido/);
    assert.equal(JSON.stringify([...N.D]),antes);assert.deepEqual({...a.quien()},{...yo});}});
test('sin leer la cuenta no se escribe encima de lo de otro dispositivo',async()=>{const N=nube(),a=aparato(N,'u1',['d1']);await a.login('Ana Prueba','1111');
  const k=a.quien().KEY,antes=JSON.stringify(N.D.get('perfiles/'+k));N.cae=x=>x==='perfiles/'+k;await assert.rejects(a.sube());assert.equal(JSON.stringify(N.D.get('perfiles/'+k)),antes);});
test('restablecer el PIN desde el Panel: junta lo último y el antiguo deja de valer, también en sus dispositivos',async()=>{const {N,a,b}=await dos();
  N.D.set('copias/'+a.quien().PID,{estado:{daily:{d0:{9:{id:'q',a:1}}}}});
  const adm=aparato(N,'adm'),key=await adm.keyOfLogin('Ana Prueba','3333');await adm.restablecer({pid:a.quien().PID,n:'Ana Prueba'},key);
  const c=aparato(N,'u3');assert.match(await c.login('Ana Prueba','1111'),/ya no valen/);assert.equal(await c.login('Ana Prueba','3333'),'');assert.equal(c.dias(),'d0,d1,d2');
  await b.lee();assert.equal(b.recargas(),1);assert.equal(b.aviso(),'pin');});
