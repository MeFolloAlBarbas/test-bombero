// Aplica firestore.rules al Firestore de mentira de las pruebas. Traduce las condiciones a JavaScript: no es el emulador oficial (aquí no
// se puede descargar), pero lee las reglas de verdad, así que falla si una regla bloquea algo que la web necesita o deja pasar lo que no debe.
import fs from 'node:fs';
const texto=fs.readFileSync(new URL('../firestore.rules',import.meta.url),'utf8').replace(/\/\/[^\n]*/g,'');
const ruta=/\/databases\/\$\(database\)\/documents((?:\/(?:\w+|\$\((?:[^()]|\([^()]*\))*\)))+)/g;
const js=e=>e.replace(/\{\}/g,'new Mapa()').replace(ruta,(_,r)=>'`'+r.slice(1).replace(/\$\(((?:[^()]|\([^()]*\))*)\)/g,'${$1}')+'`').replace(/((?:[\w.]|\[[^\]]*\]|\((?:[^()]|\(\))*\))+) is (string|number|timestamp|map)/g,"es('$2',$1)").replace(/(\w+) is list/g,'Array.isArray($1)').replace(/==(?!=)/g,'===').replace(/!=(?!=)/g,'!==').replace(/====/g,'===').replace(/!===/g,'!==');
const funciones=[...texto.matchAll(/function (\w+\([^)]*\))\s*\{\s*return ([\s\S]*?);\s*\}/g)].map(m=>`function ${m[1]}{return ${js(m[2])}}`).join('\n');
const bloques=[...texto.matchAll(/match \/(\w+)\/\{(\w+)\} \{([\s\S]*?)\n    \}/g)].map(([,col,v,cuerpo])=>({col,v,permisos:[...cuerpo.matchAll(/allow ([\w, ]+): if ([\s\S]*?);/g)].map(m=>({que:m[1].split(/, */).flatMap(q=>({read:['get','list'],write:['create','update','delete']})[q]||q),si:m[2]}))}));
Object.defineProperty(String.prototype,'size',{value(){return this.length}});   // como en las reglas
for(const [n,f] of Object.entries({size(){return this.length},hasAll(L){return L.every(x=>this.includes(x))},hasAny(L){return L.some(x=>this.includes(x))}}))Object.defineProperty(Array.prototype,n,{value:f});
const iguales=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lista=K=>({hasOnly:L=>K.every(k=>L.includes(k)),size:()=>K.length,length:K.length});
const es=(t,v)=>t==='map'?v instanceof Mapa:typeof v===(t==='timestamp'?'number':t);   // aquí las fechas son milisegundos
for(const [n,f] of Object.entries({year:'getUTCFullYear',month:'getUTCMonth',day:'getUTCDate'}))Object.defineProperty(Number.prototype,n,{value(){return new Date(+this)[f]()+(n==='month')}});
Object.defineProperty(String.prototype,'matches',{value(r){return new RegExp('^(?:'+r+')$').test(this)}});
// Para las pruebas: cierre, otra fecha de cierre del PIN (si no, la de las reglas); hoy, otra hora actual.
export const reloj={cierre:null,hoy:null};
class Mapa{constructor(o){for(const [k,v] of Object.entries(o||{}))this[k]=v instanceof Date?+v:v?.__ts?v.__ts:v&&typeof v==='object'&&!Array.isArray(v)?new Mapa(v):v;}
  size(){return Object.keys(this).length}get(k,d){return k in this?this[k]:d}keys(){return lista(Object.keys(this))}
  diff(o){return {affectedKeys:()=>lista([...new Set([...Object.keys(this),...Object.keys(o)])].filter(k=>!iguales(this[k],o[k])))}}}
const mapa=v=>v===undefined?null:{data:new Mapa(v)};
// D: los documentos ('colección/id' → datos). Devuelve true si a esa persona (uid, google) se le permite la operación; un error en la condición es un no.
// despues: lo que escribe el mismo envío ('colección/id' → datos), para getAfter.
export function permite(D,{uid,google=false},que,clave,nuevo,despues={}){const time=nuevo?.t?.__ts&&Math.abs(Date.now()-nuevo.t.__ts)<5000?nuevo.t.__ts:reloj.hoy??Date.now(),tras=new Map([...D,...Object.entries(despues)]);   // request.time: serverTimestamp() vale justo eso
  const [col,id]=clave.split('/'),b=bloques.find(x=>x.col===col);if(!b)return false;
  return b.permisos.filter(p=>p.que.includes(que)).some(p=>{try{return new Function('database',b.v,'request','resource','exists','get','duration','getAfter','existsAfter','timestamp','string','es','Mapa',`${funciones}\nreturn (${js(p.si)});`)('x',id,{auth:{uid,token:{email_verified:google}},time,resource:mapa(nuevo)},mapa(D.get(clave)),k=>D.has(k),k=>{if(!D.has(k))throw Error('no existe');return mapa(D.get(k))},{value:n=>n*864e5},k=>{if(!tras.has(k))throw Error('no existe');return mapa(tras.get(k))},k=>tras.has(k),{date:(a,m,d)=>reloj.cierre??Date.UTC(a,m-1,d)},String,es,Mapa)===true}catch{return false}});}
