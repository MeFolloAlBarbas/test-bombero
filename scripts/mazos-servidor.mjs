// Convierte los .apkg publicados en lo que sirve el servidor (servidor/publico). Lo ejecuta el despliegue; nada de esto va al repo.
// Uso: node scripts/mazos-servidor.mjs <carpeta con los .apkg> [destino]   Salen todos los de temario/mazos/indice.json y los de la Comunidad de Madrid (indice-bcm.json, con opo: 'bcm').
// Usa el importador de Monkey: cada tarjeta sale con el mismo id y el mismo texto que al importar el archivo a mano.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {analyzeAnkiFile} from '../monkey/anki-import.js';import {exportApkg} from '../monkey/anki-export.js';import {huella,compacta,CONTENIDO} from '../monkey/plataforma.js';
const raiz=new URL('..',import.meta.url),lee=f=>JSON.parse(fs.readFileSync(new URL(f,raiz),'utf8')),POR_BLOQUE=20;
export async function generar(origen,destino,{indice=['indice','indice-bcm'].filter(f=>fs.existsSync(new URL(`temario/mazos/${f}.json`,raiz))).flatMap(f=>{const x=lee(`temario/mazos/${f}.json`);return x.mazos||x;}),elegidos=indice.map(m=>m.nombre.replace(/\.apkg$/,'')),cambios=f=>f?lee('temario/mazos/'+f.split('/').map(encodeURIComponent).join('/')).versiones:[],demo:demo_=fs.existsSync(new URL('temario/mazos/demo.json',raiz))?lee('temario/mazos/demo.json'):null,demoBcm=null}={}){
  fs.rmSync(destino,{recursive:true,force:true});fs.mkdirSync(path.join(destino,'m'),{recursive:true});const salen=[],oficiales=[],todas=new Map(),pide=new Set([...demo_?.ids||[],...demoBcm?.ids||[]].map(String)),enlaces=c=>(c.frontHtml+c.backHtml+c.css).match(/monkey-media:[^"')\s>]+/g)||[];
  const malas=[];const revisa=(nombre,a)=>{for(const c of a.cards)for(const [,q1,q2,q3] of (c.frontHtml+c.backHtml).matchAll(/<img[^>]*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)){const u=q1??q2??q3;if(!/^monkey-media:/.test(u))malas.push(`${nombre} ${c.sourceCardId}: ${u.slice(0,80)}`);}};
  const pon=(f,x)=>{const p=path.join(destino,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(x));};
  for(const nombre of elegidos)if(!indice.some(m=>m.nombre===nombre+'.apkg'))throw new Error(`«${nombre}» no está en el índice.`);
  for(const ficha of indice){const nombre=ficha.nombre.replace(/\.apkg$/,'');
    const a=await analyzeAnkiFile(new File([fs.readFileSync(path.join(origen,ficha.nombre))],ficha.nombre));
    // Las que han pasado a otro mazo ya no se sirven en este, aunque sigan en su archivo (26/12: ocultas que ahora están en el mazo del manual de 2026).
    const idas=new Set(cambios(ficha.cambios).flatMap(v=>v.mudadas||[]));if(idas.size){a.cards=a.cards.filter(c=>!idas.has(c.sourceCardId));const N=new Set(a.cards.map(c=>c.noteId));a.notes=a.notes.filter(n=>N.has(n.id));}
    for(const c of a.cards)if(pide.has(c.sourceCardId)){const usa=new Set(enlaces(c).map(u=>decodeURIComponent(u.slice(13))));   // solo lo que lleva cada una: el resto del mazo no se queda en memoria
      todas.set(c.sourceCardId,{c,n:a.notes.find(n=>n.id===c.noteId),t:a.templates,de:ficha.id,m:a.media.filter(m=>usa.has(m.name))});}
    revisa(nombre,a);
    if(a.cards.length!==ficha.tarjetas)throw new Error(`«${nombre}»: ${a.cards.length} tarjetas, pero el índice dice ${ficha.tarjetas}.`);
    oficiales.push({sk:a.sourceKey,nombre,ids:a.cards.map(c=>c.sourceCardId)});if(!elegidos.includes(nombre))continue;   // de todos, los ids: Monkey sabe así qué tarjetas son antiguas
    salen.push(await publicar(a,nombre,ficha));}
  console.log('IMAGENES MALAS '+malas.length+'\n'+malas.join('\n'));{const x=todas.get('1305634574886756');const m=x.m[0],b=Buffer.from(await m.blob.arrayBuffer());fs.writeFileSync('/tmp/x.gif',b);console.log('GIF',b.length,createHash('sha256').update(b).digest('hex').slice(0,12),b.subarray(0,13).toString('hex'),'fin',b.subarray(-4).toString('hex'));}
  const {execSync}=await import('node:child_process');console.log(execSync(`file /tmp/x.gif; python3 -c "
b=open('/tmp/x.gif','rb').read();p=13+(3*2**((b[10]&7)+1) if b[10]&128 else 0);n=0;e=''
while p<len(b):
  c=b[p]
  if c==0x3b: e='fin bien';p+=1;break
  if c==0x21: p+=2
  elif c==0x2c: n+=1;f=b[p+9];p+=10+(3*2**((f&7)+1) if f&128 else 0)+1
  else: e='byte raro '+hex(c);break
  while p<len(b) and b[p]: p+=b[p]+1
  p+=1
print('fotogramas',n,e,'en',p,'de',len(b))
"`,{encoding:'utf8'}));process.exit(3);   // DIAGNOSTICO
  pon('mazos.json',salen);pon('oficiales.json',oficiales);
  // Demo (Pedro, 18/12): un mazo aparte con las tarjetas de temario/mazos/demo.json, que puede probar cualquiera. Se monta como un .apkg más,
  // con fecha y mazo fijos para que su clave no cambie al volver a publicar; al subir su versión cambia la clave y Monkey cambia la demo entera.
  // Cada oposición, la suya: demo.json y demo-bcm.json.
  for(const [archivo,demo] of [['demo',demo_],['demo-bcm',demoBcm]])if(demo){const L=demo.ids.map(String),falta=L.filter(id=>!todas.has(id));if(falta.length)throw new Error(`Demo: no están en ningún mazo ${falta.join(', ')}.`);
    const sel=L.map(id=>todas.get(id)),media=[...new Map(sel.flatMap(x=>x.m).map(m=>[m.name,m])).values()];
    const {blob}=await exportApkg({deckIds:new Set(['demo']),decks:[{id:'demo',name:'Demo',sourceDeckId:(archivo==='demo'?'1812':'1813')+String(demo.version||'1.0').replace(/\D/g,'')}],cards:sel.map(({c},i)=>({...c,deckId:'demo',sourceOrder:i})),
      notes:[...new Map(sel.map(x=>[x.n.id,x.n])).values()],templates:[...new Map(sel.flatMap(x=>x.t).map(t=>[t.id,t])).values()],
      media,getMedia:async id=>media.find(m=>m.id===id).blob,today:'2026-12-18'});
    const a=await analyzeAnkiFile(new File([blob],'Demo.apkg'));if(a.cards.length!==L.length)throw new Error(`Demo: salen ${a.cards.length} tarjetas de ${L.length}.`);
    // Una imagen que se queda por el camino no da error al leerla: su nombre sale sin enlazar y en la tarjeta se ve rota (26/12).
    const nombres=c=>[...new Set(enlaces(c))].sort().join(' '),rotas=a.cards.filter(c=>nombres(c)!==nombres(todas.get(c.sourceCardId).c)).map(c=>c.sourceCardId);if(rotas.length)throw new Error(`Demo: se pierden imágenes de ${rotas.join(', ')}.`);
    // «de»: el mazo de origen de cada tarjeta, para que Monkey llene cada puerta con las suyas (Pedro, 18/12). No cambia la clave.
    pon(archivo+'.json',{...await publicar(a,'Demo',{mazo:'Demo',tipo:'demo',version:demo.version||'1.0'}),demo:true,de:Object.fromEntries(L.map(id=>[id,todas.get(id).de]))});}
  return salen;
  async function publicar(a,nombre,ficha){
    if(a.cards.some(c=>c.phase!=='new')||a.reviews.length)throw new Error(`«${nombre}» lleva progreso de estudio: no se puede publicar así.`);
    if(new Set(a.notes.map(n=>n.id)).size!==a.cards.length)throw new Error(`«${nombre}»: se espera una tarjeta por nota.`);
    const medios=new Map();for(const m of a.media){medios.set(`monkey-media:${encodeURIComponent(m.name)}`,{id:m.id,n:m.name,t:m.mime,s:m.sha256,z:m.blob.size});fs.writeFileSync(path.join(destino,'m',m.sha256),Buffer.from(await m.blob.arrayBuffer()));}
    const cartas=[],donde={},bloques=[];
    for(const [i,c] of a.cards.entries()){const t=Object.fromEntries(CONTENIDO.map(k=>[k,c[k]])),resto=Object.fromEntries(Object.entries(c).filter(([k])=>!CONTENIDO.includes(k)));
      const usa=new Set(enlaces(c));for(const u of usa)if(!medios.has(u))throw new Error(`«${nombre}»: falta la imagen ${u} de la tarjeta ${c.sourceCardId}.`);
      cartas.push({...resto,h:await huella(t)});const b=Math.floor(i/POR_BLOQUE);donde[c.sourceCardId]=b;(bloques[b]??={})[c.sourceCardId]={...t,m:[...usa].map(u=>medios.get(u))};}
    const L={mazos:a.decks,plantillas:a.templates,notas:compacta(a.notes.map(({fields,...n})=>n)),cartas:compacta(cartas),retiradas:[...new Set(cambios(ficha.cambios).flatMap(v=>v.retiradas))].filter(id=>!donde.hasOwnProperty(id))};
    L.huella=createHash('sha256').update(JSON.stringify(L)).digest('hex').slice(0,16);
    pon(`${a.sourceKey}/lista.json`,L);pon(`${a.sourceKey}/bloques.json`,donde);bloques.forEach((b,i)=>pon(`${a.sourceKey}/b${i}.json`,b));
    return {sk:a.sourceKey,nombre,mazo:ficha.mazo,tipo:ficha.tipo,version:ficha.version,huella:L.huella,n:a.cards.length,...(ficha.opo&&{opo:ficha.opo})};}}
if(process.argv[1]&&import.meta.url===new URL('file://'+path.resolve(process.argv[1])).href){const A=process.argv.slice(2),bcm=A[0]==='--bcm'&&!!A.shift(),[de,a='servidor/publico']=A;   // --bcm: solo los de la Comunidad, para comprobarlos
  for(const m of await generar(de,a,{demoBcm:lee('temario/mazos/demo-bcm.json'),...(bcm&&{indice:lee('temario/mazos/indice-bcm.json').mazos,demo:null})}))console.log(`${m.nombre} ${m.version}: ${m.n} tarjetas, huella ${m.huella}`);}
