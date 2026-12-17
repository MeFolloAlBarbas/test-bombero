// Aplica firestore.rules al Firestore de mentira de las pruebas. Traduce las condiciones a JavaScript: no es el emulador oficial (aquí no
// se puede descargar), pero lee las reglas de verdad, así que falla si una regla bloquea algo que la web necesita o deja pasar lo que no debe.
import fs from 'node:fs';
const texto=fs.readFileSync(new URL('../firestore.rules',import.meta.url),'utf8').replace(/\/\/[^\n]*/g,'');
const ruta=/\/databases\/\$\(database\)\/documents((?:\/(?:\w+|\$\((?:[^()]|\([^()]*\))*\)))+)/g;
const js=e=>e.replace(ruta,(_,r)=>'`'+r.slice(1).replace(/\$\(((?:[^()]|\([^()]*\))*)\)/g,'${$1}')+'`').replace(/((?:[\w.]|\[[^\]]*\]|\((?:[^()]|\(\))*\))+) is string/g,"typeof $1==='string'").replace(/(\w+) is list/g,'Array.isArray($1)').replace(/==(?!=)/g,'===').replace(/!=(?!=)/g,'!==').replace(/====/g,'===').replace(/!===/g,'!==');
const funciones=[...texto.matchAll(/function (\w+\([^)]*\))\s*\{\s*return ([\s\S]*?);\s*\}/g)].map(m=>`function ${m[1]}{return ${js(m[2])}}`).join('\n');
const bloques=[...texto.matchAll(/match \/(\w+)\/\{(\w+)\} \{([\s\S]*?)\n    \}/g)].map(([,col,v,cuerpo])=>({col,v,permisos:[...cuerpo.matchAll(/allow ([\w, ]+): if ([\s\S]*?);/g)].map(m=>({que:m[1].split(/, */).flatMap(q=>({read:['get','list'],write:['create','update','delete']})[q]||q),si:m[2]}))}));
Object.defineProperty(String.prototype,'size',{value(){return this.length}});   // como en las reglas
for(const [n,f] of Object.entries({size(){return this.length},hasAll(L){return L.every(x=>this.includes(x))},hasAny(L){return L.some(x=>this.includes(x))}}))Object.defineProperty(Array.prototype,n,{value:f});
const iguales=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lista=K=>({hasOnly:L=>K.every(k=>L.includes(k)),size:()=>K.length,length:K.length});
class Mapa{constructor(o){for(const [k,v] of Object.entries(o||{}))this[k]=v?.__ts?v.__ts:v&&typeof v==='object'&&!Array.isArray(v)?new Mapa(v):v;}
  get(k,d){return k in this?this[k]:d}keys(){return lista(Object.keys(this))}
  diff(o){return {affectedKeys:()=>lista([...new Set([...Object.keys(this),...Object.keys(o)])].filter(k=>!iguales(this[k],o[k])))}}}
const mapa=v=>v===undefined?null:{data:new Mapa(v)};
// D: los documentos ('colección/id' → datos). Devuelve true si a esa persona (uid, google) se le permite la operación; un error en la condición es un no.
export function permite(D,{uid,google=false},que,clave,nuevo){const time=nuevo?.t?.__ts&&Math.abs(Date.now()-nuevo.t.__ts)<5000?nuevo.t.__ts:Date.now();   // request.time: serverTimestamp() vale justo eso
  const [col,id]=clave.split('/'),b=bloques.find(x=>x.col===col);if(!b)return false;
  return b.permisos.filter(p=>p.que.includes(que)).some(p=>{try{return new Function('database',b.v,'request','resource','exists','get','duration',`${funciones}\nreturn (${js(p.si)});`)('x',id,{auth:{uid,token:{email_verified:google}},time,resource:mapa(nuevo)},mapa(D.get(clave)),k=>D.has(k),k=>{if(!D.has(k))throw Error('no existe');return mapa(D.get(k))},{value:n=>n*864e5})===true}catch{return false}});}
