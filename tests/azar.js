// Pruebas con casos al azar: se generan pasos con una semilla fija (sale siempre lo mismo) y, si uno falla, se reduce a los pasos imprescindibles.
// AZAR=2000 npm test prueba más casos; SEMILLA=123 empieza en otra.
export const generador=n=>{n|=0;const r=()=>{n=n+0x6D2B79F5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
  return {r,n:k=>Math.floor(r()*k),de:L=>L[Math.floor(r()*L.length)]};};
/** Quita pasos mientras siga fallando. falla(pasos) → el error, o null. */
export async function reduce(pasos,falla){let error=await falla(pasos);
  for(let n=Math.ceil(pasos.length/2);n>=1;){let quitado=false;
    for(let i=0;i<pasos.length;){const menos=pasos.toSpliced(i,n),e=await falla(menos);if(e){pasos=menos;error=e;quitado=true;}else i+=n;}
    if(n>1)n=Math.ceil(n/2);else if(!quitado)break;}
  return {pasos,error};}
/** inventa(g) → pasos; prueba(pasos) lanza si algo va mal. */
export async function alAzar(casos,inventa,prueba){const falla=async p=>{try{await prueba(p);return null;}catch(e){return e;}},desde=Number(process.env.SEMILLA)||1,hasta=desde+(Number(process.env.AZAR)||casos);
  for(let s=desde;s<hasta;s++){const pasos=inventa(generador(s));if(!await falla(pasos))continue;const m=await reduce(pasos,falla);
    throw new Error(`Semilla ${s}: ${m.error.message}\nPasos (${m.pasos.length} de ${pasos.length}):\n${m.pasos.map(p=>'  '+JSON.stringify(p)).join('\n')}`,{cause:m.error});}}
