// Firebase de mentira para abrir la web en un navegador: los datos viven aquí (Node) y los comparten todos los «dispositivos».
// A las cuentas y dispositivos se les aplica firestore.rules (tests/reglas.js). Nunca se conecta con el Firebase real.
import {permite,reloj} from '../reglas.js';
reloj.cierre=Infinity;   // sus perfiles antiguos entran con PIN también después del cierre de verdad
const CON_REGLAS=new Set(['perfiles','devices','copias','duenos','cuentas','charlas']);
const LEER=new Set([...CON_REGLAS,'rk','ranking']);   // estas, solo al leer: las pruebas siembran filas de mucha gente
const val=x=>x&&typeof x==='object'&&'__ts' in x?x.__ts:x;
export function crearNube(){
  const D=new Map();let version=0,reloj=0,google=false;
  const fija=x=>Array.isArray(x)?x.map(fija):x&&typeof x==='object'?x.__srv?{__ts:reloj=Math.max(reloj+1,Date.now())}:Object.fromEntries(Object.entries(x).map(([k,v])=>[k,fija(v)])):x;
  const exige=(uid,que,k,nuevo)=>{const p=k.split('/');if(p.length===2&&(que==='get'||que==='list'?LEER:CON_REGLAS).has(p[0])&&!permite(D,{uid,google},que,k,nuevo))throw 'permission-denied';};
  function aplica(uid,L){const M=new Map();const lee=k=>M.has(k)?M.get(k):D.get(k);
    for(const o of L){const antes=lee(o.k);let nuevo;
      if(o.t==='del'){exige(uid,'delete',o.k);M.set(o.k,undefined);continue;}
      if(o.t==='set')nuevo={...(o.m?antes:{}),...fija(o.v)};
      else{if(antes===undefined)throw 'not-found';nuevo=structuredClone(antes);for(const [ruta,v] of o.v){let t=nuevo;for(const q of ruta.slice(0,-1))t=t[q]??={};const u=ruta.at(-1);if(v?.__del)delete t[u];else t[u]=fija(v);}}
      exige(uid,antes===undefined?'create':'update',o.k,nuevo);M.set(o.k,nuevo);}
    for(const [k,v] of M)v===undefined?D.delete(k):D.set(k,v);version++;}
  const cumple={'==':(a,b)=>a===b,'>=':(a,b)=>a>=b,'<=':(a,b)=>a<=b,'<':(a,b)=>a<b,'>':(a,b)=>a>b};
  return {D,op(uid,a){google=!!a.g;try{
    if(a.t==='get'){exige(uid,'get',a.k);return {r:D.get(a.k)??null};}
    if(a.t==='q'){const r=[...D].filter(([k,v])=>k.startsWith(a.c+'/')&&!k.slice(a.c.length+1).includes('/')&&a.w.every(([f,o,x])=>f in v&&cumple[o](val(v[f]),val(x))));r.forEach(([k])=>exige(uid,'list',k));return {r};}
    aplica(uid,a.L);return {};
  }catch(e){if(typeof e==='string')return {err:e};throw e;}}};
}
const FS=`const op=async a=>{const r=JSON.parse(await window.__op(JSON.stringify({uid:localStorage.__uid,g:localStorage.__g,...a})));if(r.err)throw Object.assign(new Error(r.err),{code:r.err});return r};
export class Timestamp{constructor(m){this.__ts=m}toMillis(){return this.__ts}static fromMillis(m){return new Timestamp(m)}}
export class FieldPath{constructor(...p){this.p=p}}
const rev=x=>x&&typeof x==='object'?('__ts' in x?new Timestamp(x.__ts):Array.isArray(x)?x.map(rev):Object.fromEntries(Object.entries(x).map(([k,v])=>[k,rev(v)]))):x;
const ref=path=>({path,id:path.split('/').pop()}),sn=(k,v)=>({id:k.split('/').pop(),ref:ref(k),metadata:{},exists:()=>v!=null,data:()=>v==null?undefined:rev(v)});
const E=a=>a.length===1&&!(a[0] instanceof FieldPath)?Object.entries(a[0]).map(([k,v])=>[k.split('.'),v]):a.reduce((o,x,i)=>i%2?(o[o.length-1].push(x),o):(o.push([x.p||[x]]),o),[]);
const W=L=>op({t:'w',L}),lista=L=>{const docs=L.map(([k,v])=>sn(k,v));return {docs,size:docs.length,empty:!docs.length,metadata:{},forEach:f=>docs.forEach(f),docChanges:()=>docs.map(doc=>({type:'added',doc}))}};
const lote=L=>({set:(r,v,o)=>L.push({t:'set',k:r.path,v,m:!!o?.merge}),update:(r,...a)=>L.push({t:'upd',k:r.path,v:E(a)}),delete:r=>L.push({t:'del',k:r.path})});
export const getFirestore=()=>({}),collection=(a,...p)=>({path:p.join('/')}),doc=(a,...p)=>ref(a&&a.path&&!p.length?a.path+'/a'+Math.random().toString(36).slice(2):[...(a&&a.path?[a.path]:[]),...p].join('/')),
where=(f,o,v)=>({w:[f,o,v]}),orderBy=()=>({}),limit=()=>({}),query=(c,...w)=>({path:c.path,w:w.filter(x=>x.w).map(x=>x.w)}),deleteField=()=>({__del:1}),serverTimestamp=()=>({__srv:1}),increment=n=>n,arrayUnion=(...a)=>a,
getDoc=async r=>sn(r.path,(await op({t:'get',k:r.path})).r),getDocs=async q=>lista((await op({t:'q',c:q.path,w:q.w||[]})).r),
setDoc=(r,v,o)=>W([{t:'set',k:r.path,v,m:!!o?.merge}]),updateDoc=(r,...a)=>W([{t:'upd',k:r.path,v:E(a)}]),addDoc=(c,v)=>W([{t:'set',k:doc(c).path,v}]),deleteDoc=r=>W([{t:'del',k:r.path}]),
writeBatch=()=>{const L=[];return {...lote(L),commit:()=>W(L)}},runTransaction=async(_,f)=>{const L=[],r=await f({get:getDoc,...lote(L)});if(L.length)await W(L);return r},
onSnapshot=(r,...a)=>{const cb=a.find(x=>typeof x==='function');let fin=false,antes=null;const mira=async()=>{if(fin)return;try{const x=r.w?(await op({t:'q',c:r.path,w:r.w})).r:(await op({t:'get',k:r.path})).r,j=JSON.stringify(x);if(!fin&&j!==antes){antes=j;cb(r.w?lista(x):sn(r.path,x))}}catch(e){}setTimeout(mira,300)};mira();return()=>{fin=true}};`;
const AUTH=`const u={uid:localStorage.__uid||(localStorage.__uid='u'+Math.random().toString(36).slice(2)),isAnonymous:!localStorage.__g,getIdToken:async()=>localStorage.__uid};export const getAuth=()=>({currentUser:u,authStateReady:async()=>{}}),signInAnonymously=async()=>({user:u}),signOut=async()=>{},linkWithPopup=async()=>{if(window.__cierraGoogle)throw {code:'auth/popup-closed-by-user'};u.isAnonymous=false;localStorage.__g=1};export class GoogleAuthProvider{setCustomParameters(){}}`;
export const MODULOS={'firebase-app.js':'export const initializeApp=()=>({})','firebase-auth.js':AUTH,'firebase-firestore.js':FS};
