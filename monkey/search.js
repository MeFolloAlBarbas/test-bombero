import {localDayKey} from './core.js?v=1';
/** Sin la marca de la cuenta que ponen los mazos de la plataforma (servidor/src/marca.js). */
export const sinMarca=s=>String(s??'').replace(/[\u200c\u200d\u2060]{16}/g,'');
export function normalizeSearch(s){return sinMarca(s).toLowerCase().normalize('NFD').replace(/([aeiou])\p{M}+/gu,'$1').normalize('NFC');}
function isWordChar(c){return !!c&&/[\p{L}\p{N}_]/u.test(c);}
function scan(input){
  const t=[];let i=0;
  const push=(type,value,start)=>t.push({type,value,start});
  while(i<input.length){if(/\s/.test(input[i])){i++;continue;}const start=i,ch=input[i];
    if(ch==='('){push('LP','(',i++);continue;}if(ch===')'){push('RP',')',i++);continue;}
    if(ch==='-'){push('NOT','-',i++);continue;}
    if(ch==='"') {i++;let v='',closed=false;while(i<input.length){if(input[i]==='\\'&&i+1<input.length){v+=input[i+1];i+=2;continue;}if(input[i]==='"'){i++;closed=true;break;}v+=input[i++];}if(!closed)throw syntax('Comillas sin cerrar',start);push('PHRASE',v,start);continue;}
    // field["name"]:value, with escaped ] and quote in field names.
    if(input.slice(i).toLowerCase().startsWith('field[')){
      i+=6;if(input[i]!=='"')throw syntax('Se esperaba una comilla después de field[',start);i++;let name='',closed=false;while(i<input.length){if(input[i]==='\\'&&i+1<input.length){name+=input[i+1];i+=2;continue;}if(input[i]==='"'){i++;closed=true;break;}name+=input[i++];}if(!closed||input[i]!==']'||input[i+1]!==':')throw syntax('Campo personalizado mal formado',start);i+=2;let value=readValue(input,()=>i,v=>i=v);push('FIELD',{name,value:value.value,exact:value.exact,mode:'contains'},start);continue;
    }
    let word='';while(i<input.length&&!/\s/.test(input[i])&&!['(',')','"'].includes(input[i])){word+=input[i++];}
    if(!word){continue;}
    const upper=word.toUpperCase();if(upper==='OR'){push('OR',word,start);continue;}if(upper==='AND'){push('AND',word,start);continue;}if(upper==='NOT'){push('NOT',word,start);continue;}
    // Split a field prefix from a following quoted value (Front:"..."), supported by re-reading.
    const colon=word.indexOf(':');
    if(colon>0){const field=word.slice(0,colon),rest=word.slice(colon+1);let value=rest,exact=rest.startsWith('=');if(exact)value=rest.slice(1);
      if(field.toLowerCase()==='w'){if(!rest&&input[i]==='"'){const v=readValue(input,()=>i,v=>i=v);value=v.value;}push('TERM',{value,whole:true},start);continue;}
      if((!rest||rest==='=')&&input[i]==='"'){const v=readValue(input,()=>i,v=>i=v);value=v.value;exact=exact||v.exact;push('FIELD',{name:field,value,exact,mode:'contains'},start);continue;}
      push('FIELD',{name:field,value,exact,mode:'contains'},start);continue;
    }
    // Numeric/date properties with comparators, e.g. ivl>=5 or nid=12.
    const cmp=word.match(/^([a-zA-Z]+)(<=|>=|!=|=|<|>)(.*)$/);
    if(cmp){push('PROP',{name:cmp[1].toLowerCase(),op:cmp[2],value:cmp[3]},start);continue;}
    push('TERM',{value:word,whole:false},start);
  }
  return t;
}
function readValue(input,get,set){let i=get();if(input[i]==='"'){i++;let v='',closed=false;while(i<input.length){if(input[i]==='\\'&&i+1<input.length){v+=input[i+1];i+=2;continue;}if(input[i]==='"'){i++;closed=true;break;}v+=input[i++];}if(!closed)throw syntax('Comillas sin cerrar',i);set(i);return {value:v,exact:false};}let v='';while(i<input.length&&!/\s/.test(input[i])&&!['(',')'].includes(input[i]))v+=input[i++];set(i);return {value:v,exact:v.startsWith('=')?(v=v.slice(1),true):false};}
function syntax(message,pos){const e=new Error(`${message} (posición ${pos+1})`);e.position=pos;return e;}
export function parseSearch(query){const tokens=scan(String(query||''));if(!tokens.length)return {type:'all'};let i=0;
  const peek=()=>tokens[i],take=()=>tokens[i++];
  function primary(){const t=peek();if(!t)throw syntax('Falta un término',String(query).length);if(t.type==='LP'){take();const n=or();if(peek()?.type!=='RP')throw syntax('Falta cerrar un paréntesis',t.start);take();return n;}if(t.type==='NOT'){take();return {type:'not',child:primary()};}
    if(['TERM','PHRASE','FIELD','PROP'].includes(t.type)){take();return t.type==='PHRASE'?{type:'term',value:t.value,phrase:true}:{type:t.type.toLowerCase(),...t.value&&typeof t.value==='object'?t.value:{value:t.value,whole:t.value?.whole}};}
    throw syntax('Se esperaba un término',t.start);
  }
  function and(){let n=primary();while(peek()&&(peek().type==='AND'||['LP','NOT','TERM','PHRASE','FIELD','PROP'].includes(peek().type))){if(peek().type==='AND')take();n={type:'and',left:n,right:primary()};}return n;}
  function or(){let n=and();while(peek()?.type==='OR'){const t=take();if(!peek()||peek().type==='RP'||peek().type==='OR')throw syntax('OR sin operando',t.start);n={type:'or',left:n,right:and()};}return n;}
  const ast=or();if(peek())throw syntax(peek().type==='RP'?'Paréntesis de cierre inesperado':'Operador consecutivo',peek().start);return ast;
}
function globMatch(pattern,text){
  const p=Array.from(normalizeSearch(pattern)),s=Array.from(normalizeSearch(text));let prev=new Array(s.length+1).fill(false);prev[0]=true;
  for(const ch of p){const cur=new Array(s.length+1).fill(false);if(ch==='*'){cur[0]=prev[0];for(let j=1;j<=s.length;j++)cur[j]=prev[j]||cur[j-1];}else{for(let j=1;j<=s.length;j++)cur[j]=prev[j-1]&&(ch==='_'||ch===s[j-1]);}prev=cur;}return prev[s.length];
}
function containsPattern(text,pattern){
  const p=normalizeSearch(pattern),s=normalizeSearch(text);if(p==='*')return s.length>0;
  if(p.includes('*')||p.includes('_'))return globMatch(p,s);
  return s.includes(p);
}
function hierarchyMatch(path,pattern,separator){
  const s=normalizeSearch(path),p=normalizeSearch(pattern);if(p.includes('*')||p.includes('_'))return containsPattern(s,p);
  return s===p||s.startsWith(p+separator);
}
function stripMarkup(value){return String(value??'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'\"').replace(/&#39;|&apos;/gi,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Math.min(0x10ffff,Number(n)||0))).replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(Math.min(0x10ffff,parseInt(n,16)||0))).replace(/\s+/g,' ').trim();}
function exactPattern(text,pattern){return globMatch(pattern,text);}
// (12/12) Texto de cada tarjeta ya limpio y normalizado, guardado la primera vez: antes se limpiaba el HTML de todas las
// tarjetas en cada letra que se tecleaba (1,4 s por letra con 6000 tarjetas en un móvil). Se rehace si cambia el contenido.
const TEXTOS=new WeakMap();
function textValues(card){const f=card.fields||{},src=[card.front,card.back,card.frontHtml,card.backHtml,card.text,card.question,card.answer,...Object.values(f)];
  const e=TEXTOS.get(card);if(e&&e.src.length===src.length&&e.src.every((x,i)=>x===src[i]))return e.vals;
  const vals=src.filter(x=>x!=null).map(x=>normalizeSearch(stripMarkup(x)));TEXTOS.set(card,{src,vals});return vals;}
// Prepara de antemano el texto de una tarjeta (el buscador lo hace poco a poco al abrirse, para que la primera letra no espere).
export function prepararTexto(card){textValues(card);}
const consulta=ast=>ast._n??(ast._n=normalizeSearch(ast.value));
function getField(card,name){const f=card.fields||{};const keys=Object.keys(f).filter(k=>normalizeSearch(k)===normalizeSearch(name));if(keys.length>1)throw new Error(`El campo «${name}» es ambiguo.`);if(!keys.length)return null;return String(f[keys[0]]??'');}
function propValue(card,name){const map={ivl:card.nominalInterval??0,due:card.dueDay||'',reps:card.reviewCount??0,lapses:card.lapses??0,nid:card.sourceNoteId??card.noteId,cid:card.sourceCardId??card.id};return map[name];}
function dueMatch(card,value,now,timezone){const today=localDayKey(now,timezone);if(value==='today')return card.dueDay===today;if(value==='overdue')return !!card.dueDay&&card.dueDay<today;return card.dueDay===value;}
export function evaluateSearch(ast,card,{now=Date.now(),timezone='Europe/Madrid'}={}){
  switch(ast.type){case'all':return true;case'and':return evaluateSearch(ast.left,card,{now,timezone})&&evaluateSearch(ast.right,card,{now,timezone});case'or':return evaluateSearch(ast.left,card,{now,timezone})||evaluateSearch(ast.right,card,{now,timezone});case'not':return !evaluateSearch(ast.child,card,{now,timezone});
    case'term':{const vals=textValues(card),q=consulta(ast);return ast.whole?vals.some(v=>palabraEn(v,q)):vals.some(v=>v.includes(q));}
    case'field':{const name=String(ast.name||'').toLowerCase();if(name==='tag'){const tags=card.tags||[];return tags.some(t=>hierarchyMatch(t,ast.value,'/'));}if(name==='deck'){const d=card.deckPath||card.deckName||'';return hierarchyMatch(d,ast.value,'::');}if(name==='note'||name==='card'){const v=name==='note'?(card.noteType||''):(card.cardType||'');return ast.exact?exactPattern(v,ast.value):containsPattern(v,ast.value);}if(name==='is'){return isState(card,ast.value,now,timezone);}if(name==='due'){const m=String(ast.value).match(/^(<=|>=|!=|=|<|>)(\d{4}-\d{2}-\d{2})$/);if(m)return !!card.dueDay&&compare(String(card.dueDay),m[1],m[2]);return dueMatch(card,ast.value,now,timezone);}const value=getField(card,ast.name);if(value===null)return false;if(ast.value==='*')return stripMarkup(value).length>0;return ast.exact?exactPattern(stripMarkup(value),ast.value):containsPattern(stripMarkup(value),ast.value);}
    case'prop':{const v=propValue(card,ast.name);if(v===undefined)throw new Error(`La propiedad «${ast.name}» no existe.`);if(ast.name==='due'){if(!validISODate(String(ast.value)))throw new Error('La propiedad «due» requiere una fecha ISO (YYYY-MM-DD).');return !!card.dueDay&&compare(String(card.dueDay),ast.op,String(ast.value));}const n=Number(ast.value),x=Number(v);if(!Number.isFinite(n)||!Number.isFinite(x))throw new Error(`Valor no válido para «${ast.name}».`);return compare(x,ast.op,n);}
    case'organization':return false;default:return false;}
}
function isState(card,state,now,timezone){const phase=card.phase;if(state==='new')return phase==='new';if(state==='learn')return phase==='learning'||phase==='relearning';if(state==='relearning')return phase==='relearning';if(state==='review')return phase==='review';if(state==='suspended')return !!card.suspended;if(state==='buried')return !!card.buried&&(!card.buriedUntilDay||card.buriedUntilDay>=localDayKey(now,timezone));if(state==='conflict')return !!card.conflict;if(state==='orphan')return !!card.orphan;if(state==='deleted')return !!card.deletedAt;if(state==='due'){if(card.suspended||card.orphan||card.conflict||card.deletedAt||phase==='new'||(card.buried&&(!card.buriedUntilDay||card.buriedUntilDay>=localDayKey(now,timezone))))return false;if(card.dueKind==='short')return (card.dueAt||Infinity)<=now;return !!card.dueDay&&card.dueDay<=localDayKey(now,timezone);}return false;}
function containsWordPhrase(text,phrase){return palabraEn(normalizeSearch(text),normalizeSearch(phrase));}
function palabraEn(s,p){let i=s.indexOf(p);while(i>=0){const before=i===0?'':s[i-1],after=s[i+p.length]||'';if(!isWordChar(before)&&!isWordChar(after))return true;i=s.indexOf(p,i+1);}return false;}
function compare(a,op,b){return op==='='?a===b:op==='!='?a!==b:op==='<'?a<b:op==='<='?a<=b:op==='>'?a>b:a>=b;}
export function searchCards(cards,query,options={}){const ast=typeof query==='string'?parseSearch(query):query;validateFields(ast,cards);return cards.filter(c=>evaluateSearch(ast,c,options));}
// Al pegar una pregunta entera no hay ninguna tarjeta con todas sus palabras: las que más comparten, y pesan más las palabras raras. Con operadores, nada.
const VACIAS=new Set('cual cuales que como cuando cuanto cuanta cuantos cuantas donde quien quienes segun los las del una uno unos unas por para con son ser esta este estos estas sus siguiente siguientes'.split(' '));
export function parecidas(cards,query,max=10){
  if(/\b(AND|OR|NOT)\b|(^|\s)-\p{L}|\b(tag|deck|note|card|is|due|w|ivl|reps|lapses|nid|cid)[:<>=]|field\[/u.test(query))return {cartas:[],palabras:[]};
  const W=[...new Set((normalizeSearch(query).match(/[\p{L}\p{N}]+/gu)||[]).filter(w=>!VACIAS.has(w)&&(w.length>2||/\d/.test(w))).map(w=>w.length>4?w.replace(/e?s$/,''):w))];
  if(W.length<2)return {cartas:[],palabras:[]};
  const empieza=(s,w)=>{for(let i=s.indexOf(w);i>=0;i=s.indexOf(w,i+1))if(!isWordChar(s[i-1]))return true;return false;};
  const veces=W.map(()=>0),L=[];for(const card of cards){if(card.deletedAt)continue;const vals=textValues(card),tiene=W.map((w,i)=>vals.some(v=>empieza(v,w))&&!!++veces[i]);if(tiene.filter(Boolean).length>1)L.push({card,tiene});}
  const peso=veces.map(n=>n?Math.log(1+cards.length/n):0),total=peso.reduce((a,b)=>a+b,0);
  for(const x of L)x.puntos=x.tiene.reduce((a,si,i)=>a+(si?peso[i]:0),0);L.sort((a,b)=>b.puntos-a.puntos);
  const corte=Math.max(total*.3,(L[0]?.puntos||0)*.7);return {cartas:L.filter(x=>x.puntos>=corte).slice(0,max).map(x=>x.card),palabras:W};}
function validISODate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const time=Date.parse(`${value}T00:00:00.000Z`);return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value;}
function validateFields(ast,cards){
  if(!ast)return;
  if(ast.type==='term'&&!String(ast.value??'').length)throw new Error('El término de búsqueda no puede estar vacío.');
  if(ast.type==='term'&&ast.whole&&!String(ast.value??'').trim())throw new Error('w: necesita una palabra o frase.');
  if(ast.type==='field'){
    const name=String(ast.name||''),key=name.toLowerCase(),value=String(ast.value??'');
    if(!name.trim())throw new Error('El nombre del campo no puede estar vacío.');
    if(!value.length&&!ast.exact)throw new Error(`La búsqueda ${name}: necesita un valor. Para buscar un campo vacío utiliza ${name}:="".`);
    if(['tag','deck','note','card'].includes(key)&&!value)throw new Error(`La búsqueda ${name}: necesita un valor.`);
    if(key==='is'&&!['new','learn','relearning','review','due','suspended','conflict','orphan','buried','deleted'].includes(value.toLowerCase()))throw new Error(`Estado desconocido en is:${value}.`);
    if(key==='due'){
      const m=value.match(/^(<=|>=|!=|=|<|>)(.*)$/),date=m?m[2]:value;
      if(!['today','overdue'].includes(date.toLowerCase())&&!validISODate(date))throw new Error(`Valor de vencimiento no válido: ${value}. Usa today, overdue o una fecha ISO válida.`);
    }
    if(!['tag','deck','note','card','is','due'].includes(key)){
      let found=false;for(const c of cards){const keys=Object.keys(c.fields||{}).filter(k=>normalizeSearch(k)===normalizeSearch(name));if(keys.length>1)throw new Error(`El campo «${name}» es ambiguo.`);if(keys.length)found=true;}
      if(!found)throw new Error(`No existe el campo «${name}» en las notas de esta colección.`);
    }
  }
  if(ast.type==='prop'){
    if(!['ivl','due','reps','lapses','nid','cid'].includes(ast.name))throw new Error(`La propiedad «${ast.name}» no está admitida.`);
    if(!String(ast.value??'').trim())throw new Error(`Falta el valor de la propiedad «${ast.name}».`);
    if(ast.name==='due'){
      const date=String(ast.value);
      if(!['<=','>=','!=','=','<','>'].includes(ast.op)||!validISODate(date))throw new Error('La propiedad due requiere un comparador y una fecha ISO válida.');
    }else if(!Number.isFinite(Number(ast.value)))throw new Error(`Valor numérico no válido para «${ast.name}».`);
  }
  if(ast.left)validateFields(ast.left,cards);if(ast.right)validateFields(ast.right,cards);if(ast.child)validateFields(ast.child,cards);
}
