// Palabras para números con el código del método Campayo (3/12).
// 0 R · 1 T D · 2 N Ñ · 3 M · 4 C K Q · 5 L (LL = 55) · 6 S Z X · 7 F · 8 CH G J · 9 V B P W
// Las vocales, la H y la Y no cuentan nunca. La C es siempre 4 (cine = 42); CH es 8. «queso» = 46; «guerra» = 80; «jamón» = 832.
export const CODE_TABLE=[['0','R'],['1','T D'],['2','N Ñ'],['3','M'],['4','C K Q'],['5','L · LL=55'],['6','S Z X'],['7','F'],['8','CH G J'],['9','V B P W']];
export const DEFAULT_OPTS={};
const VOW='aeiouáéíóúü';
const strip=s=>s.normalize('NFD').replace(/[̀-̂̄-ͯ]/g,'').normalize('NFC'); // quita tildes; deja ñ y ü

/** Cifras de una palabra según su sonido. */
export function wordCode(word,opts=DEFAULT_OPTS){
  const w=strip(String(word).toLowerCase());let out='';
  for(let i=0;i<w.length;i++){const c=w[i],n=w[i+1]||'',n2=w[i+2]||'';
    if(VOW.includes(c)||c==='h')continue;
    if(c==='c'){if(n==='h'){out+='8';i++;}else out+='4';continue;}   // la C es siempre 4; CH es 8
    if(c==='l'){out+='5';continue;}   // cada L cuenta: LL = 55
    if(c==='r'){if(n==='r')i++;out+='0';continue;}
    if(c==='q'){out+='4';if(n==='u')i++;continue;}
    if(c==='g'){out+='8';if(n==='u'&&(n2==='e'||n2==='i'))i++;continue;}   // la G siempre es 8 (gato, gente, guerra)
    if(c==='y')continue;                                                     // la Y no cuenta nunca
    const m={t:'1',d:'1',n:'2','ñ':'2',m:'3',k:'4',s:'6',z:'6',x:'6',f:'7',j:'8',v:'9',b:'9',p:'9',w:'9'}[c];
    if(m)out+=m;}
  return out;
}

/** Índice cifras → palabras (en el orden de la lista: de más a menos frecuentes). */
export function buildIndex(words,opts=DEFAULT_OPTS){const idx=new Map();for(const w of words){const k=wordCode(w,opts);if(!k)continue;let a=idx.get(k);if(!a)idx.set(k,a=[]);a.push(w);}return idx;}

/**
 * Busca palabras para una secuencia de cifras: las exactas y, si hace falta, partida en 2–4 trozos.
 * Devuelve {exact:[palabras], splits:[[{digits,words}], …]} con los repartos más útiles primero.
 */
export function searchDigits(digits,idx,{maxSplits=8,perChunk=8}={}){
  const d=String(digits).replace(/\D/g,'');if(!d)return {digits:'',exact:[],splits:[]};
  const exact=idx.get(d)||[];const n=d.length,splits=[];
  if(n>=2){const maxParts=Math.min(4,n);
    const rec=(start,parts)=>{if(start===n){if(parts.length>=2)splits.push(parts);return;}if(parts.length>=maxParts)return;
      for(let end=n;end>start;end--){const ch=d.slice(start,end),ws=idx.get(ch);if(!ws||!ws.length)continue;rec(end,[...parts,{digits:ch,words:ws.slice(0,perChunk),total:ws.length}]);}};
    rec(0,[]);
    // Mejor: menos trozos; luego trozos parecidos (ninguno de una sola cifra si se puede) y con más palabras donde elegir.
    const score=p=>p.length*100+p.filter(x=>x.digits.length===1).length*30+Math.max(...p.map(x=>x.digits.length))-Math.min(...p.map(x=>x.digits.length))-Math.min(20,Math.log2(1+Math.min(...p.map(x=>x.total))));
    splits.sort((a,b)=>score(a)-score(b));}
  return {digits:d,exact,splits:splits.slice(0,maxSplits)};
}
