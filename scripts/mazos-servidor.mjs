// Convierte los .apkg publicados en lo que sirve el servidor (servidor/publico). Lo ejecuta el despliegue; nada de esto va al repo.
// Uso: node scripts/mazos-servidor.mjs <carpeta con los .apkg> [destino]   Salen todos los de temario/mazos/indice.json.
// Usa el importador de Monkey: cada tarjeta sale con el mismo id y el mismo texto que al importar el archivo a mano.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {analyzeAnkiFile} from '../monkey/anki-import.js';import {huella,compacta,CONTENIDO} from '../monkey/plataforma.js';
const raiz=new URL('..',import.meta.url),lee=f=>JSON.parse(fs.readFileSync(new URL(f,raiz),'utf8')),POR_BLOQUE=20;
export async function generar(origen,destino,{indice=lee('temario/mazos/indice.json'),elegidos=indice.map(m=>m.nombre.replace(/\.apkg$/,'')),cambios=f=>f?lee('temario/mazos/'+f.split('/').map(encodeURIComponent).join('/')).versiones:[]}={}){
  fs.rmSync(destino,{recursive:true,force:true});fs.mkdirSync(path.join(destino,'m'),{recursive:true});const salen=[],oficiales=[];
  const pon=(f,x)=>{const p=path.join(destino,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(x));};
  for(const nombre of elegidos)if(!indice.some(m=>m.nombre===nombre+'.apkg'))throw new Error(`«${nombre}» no está en el índice.`);
  for(const ficha of indice){const nombre=ficha.nombre.replace(/\.apkg$/,'');
    const a=await analyzeAnkiFile(new File([fs.readFileSync(path.join(origen,ficha.nombre))],ficha.nombre));
    if(a.cards.length!==ficha.tarjetas)throw new Error(`«${nombre}»: ${a.cards.length} tarjetas, pero el índice dice ${ficha.tarjetas}.`);
    oficiales.push({sk:a.sourceKey,nombre,ids:a.cards.map(c=>c.sourceCardId)});if(!elegidos.includes(nombre))continue;   // de todos, los ids: Monkey sabe así qué tarjetas son antiguas
    if(a.cards.some(c=>c.phase!=='new')||a.reviews.length)throw new Error(`«${nombre}» lleva progreso de estudio: no se puede publicar así.`);
    if(new Set(a.notes.map(n=>n.id)).size!==a.cards.length)throw new Error(`«${nombre}»: se espera una tarjeta por nota.`);
    const medios=new Map();for(const m of a.media){medios.set(`monkey-media:${encodeURIComponent(m.name)}`,{id:m.id,n:m.name,t:m.mime,s:m.sha256,z:m.blob.size});fs.writeFileSync(path.join(destino,'m',m.sha256),Buffer.from(await m.blob.arrayBuffer()));}
    const cartas=[],donde={},bloques=[];
    for(const [i,c] of a.cards.entries()){const t=Object.fromEntries(CONTENIDO.map(k=>[k,c[k]])),resto=Object.fromEntries(Object.entries(c).filter(([k])=>!CONTENIDO.includes(k)));
      const usa=new Set((c.frontHtml+c.backHtml+c.css).match(/monkey-media:[^"')\s>]+/g)||[]);for(const u of usa)if(!medios.has(u))throw new Error(`«${nombre}»: falta la imagen ${u} de la tarjeta ${c.sourceCardId}.`);
      cartas.push({...resto,h:await huella(t)});const b=Math.floor(i/POR_BLOQUE);donde[c.sourceCardId]=b;(bloques[b]??={})[c.sourceCardId]={...t,m:[...usa].map(u=>medios.get(u))};}
    const L={mazos:a.decks,plantillas:a.templates,notas:compacta(a.notes.map(({fields,...n})=>n)),cartas:compacta(cartas),retiradas:[...new Set(cambios(ficha.cambios).flatMap(v=>v.retiradas))].filter(id=>!donde.hasOwnProperty(id))};
    L.huella=createHash('sha256').update(JSON.stringify(L)).digest('hex').slice(0,16);
    pon(`${a.sourceKey}/lista.json`,L);pon(`${a.sourceKey}/bloques.json`,donde);bloques.forEach((b,i)=>pon(`${a.sourceKey}/b${i}.json`,b));
    salen.push({sk:a.sourceKey,nombre,mazo:ficha.mazo,tipo:ficha.tipo,version:ficha.version,huella:L.huella,n:a.cards.length});}
  pon('mazos.json',salen);pon('oficiales.json',oficiales);return salen;}
if(process.argv[1]&&import.meta.url===new URL('file://'+path.resolve(process.argv[1])).href){const [,,de,a='servidor/publico']=process.argv;for(const m of await generar(de,a))console.log(`${m.nombre} ${m.version}: ${m.n} tarjetas, huella ${m.huella}`);}
