// Mazos de la plataforma: aparecen solos, sin importar nada. Primero llega la lista de tarjetas (sin texto) y después, por tandas,
// el contenido de las que tocan. Los ids son los mismos que al importar el .apkg: quien ya lo tenía conserva su progreso.
import {getAll,getOne,putOne,putMedia,softDeleteMany,undoDeleteMany} from './storage.js?v=1';
import {stageAndActivateImport,buildDeckMergePlan} from './anki-import.js?v=1';
import {sinMarca} from './search.js?v=1';
import {CARD_PROGRESS_FIELDS,CARD_CONTENT_FIELDS} from './backup.js?v=1';
export const TANDA=60,CONTENIDO=['frontHtml','backHtml','fields'];
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
// Huella del contenido: la publica el servidor y la vuelve a calcular cada dispositivo; si no coinciden, la tarjeta no es la oficial.
export async function huella(c){return hex(await crypto.subtle.digest('SHA-256',enc.encode(sinMarca(JSON.stringify([c.frontHtml||'',c.backHtml||'',Object.entries(c.fields||{})]))))).slice(0,16);}
// Las filas se parecen mucho: viaja una entera y, de las demás, solo lo que cambia.
export function compacta(filas){const base=filas[0]||{};return {base,filas:filas.map(f=>{const x={};for(const k of Object.keys(f))if(JSON.stringify(f[k])!==JSON.stringify(base[k]))x[k]=f[k];const sin=Object.keys(base).filter(k=>!(k in f));if(sin.length)x._sin=sin;return x;})};}
export function expande({base,filas}){return filas.map(({_sin,...x})=>{const f={...structuredClone(base),...x};for(const k of _sin||[])delete f[k];return f;});}
const trozos=(L,n)=>Array.from({length:Math.ceil(L.length/n)},(_,i)=>L.slice(i*n,i*n+n));
export const faltaTexto=c=>!!c&&c.sinTexto===true;

// Pide el contenido de unas tarjetas, comprueba que es el oficial y guarda antes sus imágenes: si hay texto, hay imagen.
async function traer(db,api,sk,ids,oficial){const out=new Map(),fotos=new Map();let tope=false;
  for(const L of trozos(ids,TANDA)){let r=await api.tarjetas(sk,L);
    // Las nuevas se entregan en el orden del mazo. Si aquí se han saltado algunas (apartadas, o de un archivo importado a mano), se piden antes y no se usan.
    for(let i=0;r.tope==='orden'&&i<8;i++){const a=await api.tarjetas(sk,r.antes);if(a.tope){r.tope=a.tope;break;}r=await api.tarjetas(sk,L);}
    tope=tope||r.tope;
    for(const [id,c] of Object.entries(r.tarjetas)){const h=oficial.get(id);if(h&&await huella(c)!==h)throw new Error('Una tarjeta ha llegado incompleta. Se volverá a pedir.');}
    const faltan=new Map();for(const m of new Map(Object.values(r.tarjetas).flatMap(c=>c.m||[]).map(m=>[m.id,m])).values()){const ya=await getOne(db,'media',m.id);if(ya)fotos.set(m.id,ya);else faltan.set(m.s,[...(faltan.get(m.s)||[]),m]);}
    for(const p of r.paquetes||[]){const pide=p.l.flatMap((s,i)=>faltan.has(s)?[i]:[]);if(!pide.length)continue;const bytes=await api.paquete({...p,faltan:pide});let j=0;
      for(const i of pide){const s=p.l[i],L=faltan.get(s),foto=bytes.slice(j,j+=L[0].z);if(hex(await crypto.subtle.digest('SHA-256',foto))!==s)throw new Error('Una imagen ha llegado incompleta. Se volverá a pedir.');
        for(const m of L){await putMedia(db,{id:m.id,name:m.n,mime:m.t,blob:new Blob([foto],{type:m.t}),sha256:s,collectionId:sk});fotos.set(m.id,await getOne(db,'media',m.id));}faltan.delete(s);}}
    if(faltan.size)throw new Error('Faltan imágenes. Se volverán a pedir.');
    for(const [id,c] of Object.entries(r.tarjetas))out.set(id,c);
    if(r.tope)break;}
  return {out,tope,fotos:[...fotos.values()]};}

const CLAVE='plataforma';
export async function mazosPuestos(db){return (await getOne(db,'settings',CLAVE))?.value||{};}
// Acceso a los mazos en este dispositivo: lo último que dijo el servidor y cuándo. Sin acceso, o tras 30 días sin poder preguntarlo, los mazos
// se esconden con su progreso. Si aún no se ha preguntado nunca, no se esconde nada. Un fallo del servidor no cuenta como un «no».
const SIN_CONEXION=30*864e5;
export async function cerrado(db,ahora=Date.now()){const a=(await getOne(db,'settings','acceso'))?.value;return !a?'':!a.si?'acceso':ahora-a.t>SIN_CONEXION?'conexion':'';}
// Importar a mano el archivo de un mazo de la plataforma puede dejarlo en otra versión: se vuelve a comprobar al abrir.
export async function revisarAlAbrir(db,sk){const p=await mazosPuestos(db);if(p[sk]){p[sk].huella=null;await putOne(db,'settings',{key:CLAVE,value:p});}}
// Tarjetas que la persona editó y cuyo texto ya es el publicado: se les quita la marca de edición propia. Con ella no volverían a recibir correcciones.
async function soltarEditadas(db,L,vigentes){if(!L.length)return;const ya=Date.now();   // contentReplacedAt: otro dispositivo sin actualizar no devuelve la edición antigua (sync.js)
  const gens=new Set((await getOne(db,'meta','activeGenerationIds'))?.value||[]),ids=new Set(L.map(c=>c.id)),suyas=new Set(L.map(c=>c.noteId));
  for(const c of vigentes)if(!ids.has(c.id))suyas.delete(c.noteId);   // una nota con varias tarjetas, solo si están todas
  const filas=async(st,I)=>(await getAll(db,st)).filter(x=>gens.has(x.generation)&&I.has(x.id)),gc=await filas('generationCards',ids),gn=await filas('generationNotes',suyas),porId=new Map(L.map(c=>[c.id,c])),campos=new Map(L.map(c=>[c.noteId,c.fields]));
  const tx=db.transaction(['cards','notes','generationCards','generationNotes'],'readwrite'),listo=new Promise((si,no)=>{tx.oncomplete=si;tx.onerror=tx.onabort=()=>no(tx.error||new Error('No se ha podido guardar.'));});
  const limpia=(st,id,K)=>{const t=tx.objectStore(st),q=t.get(id);q.onsuccess=()=>{const f=q.result;if(!f?.localContentOverride)return;for(const k of K)delete f[k];delete f.localContentOverride;f.revision=(f.revision||0)+1;t.put(f);};};
  for(const f of gc){const v=porId.get(f.id);for(const k of CONTENIDO)f[k]=v[k];delete f.localContentOverride;f.contentReplacedAt=ya;tx.objectStore('generationCards').put(f);}
  for(const f of gn){f.fields=campos.get(f.id);delete f.localContentOverride;f.contentReplacedAt=ya;tx.objectStore('generationNotes').put(f);}
  const conBase=new Set(gc.map(f=>f.id)),conNota=new Set(gn.map(f=>f.id));
  for(const id of ids)if(conBase.has(id))limpia('cards',id,[...CONTENIDO,'css','tags','templateId','templateName','cardType','noteType']);
  for(const id of suyas)if(conNota.has(id))limpia('notes',id,['fields','tags','modelName','modelId']);
  await listo;}
// Corregir un mazo que ya está: escribe solo las filas que cambian, en una transacción, en vez de rehacerlo entero (23/12: con 45 mazos, minutos
// en el móvil). Lo estudiado no se toca: se conserva el de cada fila. Devuelve false si el mazo no está o pierde algún submazo: entonces se rehace entero.
async function corregir(db,sk,{decks,templates,notes,cards}){
  const [act,ids,gd,bd]=await Promise.all([getOne(db,'meta','activeGenerationIds'),getOne(db,'meta','activeCollectionIds'),getAll(db,'generationDecks'),getAll(db,'decks')]),gens=new Set(act?.value||[]),cols=new Set(ids?.value||[]);
  const vivos=gd.filter(d=>gens.has(d.generation)),mios=vivos.filter(d=>d.collectionId===sk),gen=mios[0]?.generation;if(!gen||!cols.has(sk)||mios.some(d=>d.generation!==gen))return false;
  const plan=buildDeckMergePlan(decks,[...vivos,...bd].filter(d=>cols.has(d.collectionId))),M=id=>plan.idMap.get(id)||id,quedan=new Set(plan.decks.map(d=>d.id));if(mios.some(d=>!quedan.has(d.id)))return false;
  const quiere={generationDecks:plan.decks,generationTemplates:templates,generationNotes:notes.map(n=>({...n,deckId:M(n.deckId)})),generationCards:cards.map(c=>({...c,deckId:M(c.deckId),filteredDeckId:M(c.filteredDeckId)}))};
  const tx=db.transaction(Object.keys(quiere),'readwrite'),listo=new Promise((si,no)=>{tx.oncomplete=si;tx.onerror=tx.onabort=()=>no(tx.error||new Error('No se ha podido guardar.'));});
  for(const [st,L] of Object.entries(quiere)){const os=tx.objectStore(st),q=os.getAll(IDBKeyRange.bound(gen+':',gen+';'));   // solo las de este mazo: la clave es «generación:id»
    q.onsuccess=()=>{const hay=new Map(q.result.map(f=>[f.id,f]));for(const x of L){const f=hay.get(x.id),n={...f,...x,generation:gen,collectionId:sk,key:`${gen}:${x.id}`};
      if(f&&st==='generationCards'){for(const k of [...CARD_PROGRESS_FIELDS,'createdAt',...(f.localContentOverride?CARD_CONTENT_FIELDS:[])])if(f[k]!==undefined)n[k]=f[k];
        if(n.movedDeckId)n.deckId=n.movedDeckId;n.orphan=false;if(!x.sinTexto)delete n.sinTexto;}
      if(!f||Object.keys(n).some(k=>JSON.stringify(n[k])!==JSON.stringify(f[k]))||'sinTexto' in f&&!n.sinTexto)os.put(n);}};}
  await listo;return true;}
// Pone o actualiza un mazo. `tarjetas`: las de Monkey ya mezcladas (cache.cards). Todo o nada: si algo falla, se queda como estaba.
export async function ponerMazo(db,api,info,tarjetas,{deviceId='device'}={}){
  const L=await api.lista(info.sk),notas=expande(L.notas),cartas=expande(L.cartas);
  if(!cartas.length||cartas.length!==info.n||L.huella!==info.huella)throw new Error('La lista del mazo ha llegado incompleta.');
  const mias=new Map(tarjetas.filter(c=>c.collectionId===info.sk).map(c=>[c.id,c])),oficial=new Map(cartas.map(c=>[c.sourceCardId,c.h])),cambian=[],iguales=[];
  for(const c of cartas){const v=mias.get(c.id);if(!v||faltaTexto(v))continue;const igual=await huella(v)===c.h;if(v.localContentOverride){if(igual)iguales.push(v);}else if(!igual)cambian.push(c.sourceCardId);}
  // Las que ya no están en el mazo van a la papelera, con su historial. Si faltan muchas de golpe y no constan como retiradas, algo va mal y no se toca nada.
  const estan=new Set(cartas.map(c=>c.id)),retiradas=new Set(L.retiradas||[]),sobran=[...mias.values()].filter(c=>c.source==='anki'&&!c.deletedAt&&!estan.has(c.id)),raras=sobran.filter(c=>!retiradas.has(c.sourceCardId));
  const fuera=raras.length<=Math.max(10,mias.size*.2)?sobran:sobran.filter(c=>retiradas.has(c.sourceCardId));
  // Una que vuelve a este mazo después de haber pasado por otro: aquí está en la papelera y allí, viva.
  const vivas=new Set(tarjetas.filter(c=>!c.deletedAt&&c.collectionId!==info.sk).map(c=>c.sourceCardId)),vuelven=cartas.filter(c=>mias.get(c.id)?.deletedAt&&vivas.has(c.sourceCardId));
  const fila=L=>L.map(c=>({entityType:'card',id:c.id,revision:c.revision||0}));
  const ordenar=async()=>{await softDeleteMany(db,fila(fuera),deviceId);await undoDeleteMany(db,fila(vuelven),deviceId);await soltarEditadas(db,iguales,cartas);};
  const apunta=async tope=>{const puestos=await mazosPuestos(db);puestos[info.sk]={huella:tope?null:info.huella,version:info.version,nombre:info.nombre,...(info.demo&&{demo:true})};await putOne(db,'settings',{key:CLAVE,value:puestos});};
  // Ya estaba todo y en el mismo orden, tarjeta a tarjeta (lo normal en quien lo importó a mano): no se reescribe el mazo.
  if(!cambian.length&&cartas.every(c=>mias.has(c.id)&&mias.get(c.id).css===c.css&&mias.get(c.id).sourceOrder===c.sourceOrder)){await ordenar();await apunta(false);return {cambiadas:0,retiradas:fuera.length,nuevas:0,vuelven:vuelven.length,tope:false};}
  const {out,tope}=cambian.length?await traer(db,api,info.sk,cambian,oficial):{out:new Map(),tope:false,fotos:[]};
  const hecho=()=>({cambiadas:out.size,retiradas:fuera.length,vuelven:vuelven.length,nuevas:cartas.filter(c=>!mias.has(c.id)).length,tope});
  const texto=new Map();
  const cards=cartas.map(({h,...c})=>{const v=mias.get(c.id),n=out.get(c.sourceCardId)||(v&&!faltaTexto(v)?v:null);
    if(!n)return {...c,frontHtml:'',backHtml:'',fields:{},sinTexto:true};const t=Object.fromEntries(CONTENIDO.map(k=>[k,n[k]]));texto.set(c.noteId,t.fields);return {...c,...t};});
  const notes=notas.map(n=>({...n,fields:texto.get(n.id)||{}}));
  // Si las notas han cambiado de clave, el mazo se rehace: si no, quedarían las viejas sueltas.
  if(cartas.every(c=>(mias.get(c.id)?.noteId||c.noteId)===c.noteId)&&await corregir(db,info.sk,{decks:L.mazos,templates:L.plantillas,notes,cards})){await ordenar();await apunta(tope);return hecho();}
  const medios=(await getAll(db,'media')).filter(m=>m.collectionId===info.sk);   // las que ya están: sin ellas, la importación las borraría
  await stageAndActivateImport(db,{sourceKey:info.sk,decks:L.mazos,notes,cards,templates:L.plantillas,reviews:[],media:medios,warnings:[],sourceCounts:{notes:notes.length,cards:cards.length,decks:L.mazos.length,models:1,media:medios.length,reviews:0}});
  await ordenar();await apunta(tope);return hecho();
}
// Deja cada mazo en la versión oficial. Devuelve lo que ha cambiado; sin conexión no hace nada. `turno` envuelve cada mazo (el cerrojo del
// perfil), `paso` cuenta por cuál va y, si `sigue` dice que no, los que falten quedan para la próxima (`quedan`). `fallo`: el primer error, si lo ha habido.
export async function ponerseAlDia(db,api,tarjetas,{turno=f=>f(),paso=()=>{},sigue=()=>true,...opciones}={}){const {acceso,todo,enOrden,mazos}=await api.mazos();await putOne(db,'settings',{key:'acceso',value:{si:acceso===true,t:Date.now(),...(enOrden&&{enOrden})}});
  const puestos=await mazosPuestos(db),hechos=[],L=mazos.filter(m=>puestos[m.sk]?.huella!==m.huella);let fallo=null,mal=0,i=0;
  // Mientras se guarda un mazo ya vienen las listas de los dos siguientes. En cuanto una falla, no se adelanta ninguna más.
  let cae=false;const pedidas=new Map(),conListas={...api,lista:sk=>pedidas.get(sk)||api.lista(sk)},adelanta=()=>{for(const m of cae?[]:L.slice(i,i+2))if(!pedidas.has(m.sk)){const p=api.lista(m.sk);p.catch(()=>{cae=true;});pedidas.set(m.sk,p);}};
  // Si un mazo falla, los demás siguen; al segundo fallo se deja (lo normal es que no haya red). Los que falten, la próxima vez.
  for(const m of L){if(mal>1||!sigue())break;paso(++i,L.length);adelanta();try{hechos.push({...m,...await turno(()=>ponerMazo(db,conListas,m,tarjetas,opciones))});pedidas.delete(m.sk);}catch(e){fallo=fallo||e;mal++;}}
  return {acceso,todo,enOrden:!!enOrden,hechos,quedan:L.length-hechos.length,fallo};}
// Tarjetas que han cambiado de mazo: la buena está viva en un mazo de la plataforma y la otra, con más repasos, en la papelera.
export function mudadas(tarjetas,puestos){const buenas=new Map();for(const c of tarjetas)if(c.source==='anki'&&!c.deletedAt&&puestos.has(c.collectionId))buenas.set(c.sourceCardId,c);const out=new Map();
  for(const c of tarjetas){const a=c.deletedAt&&c.source==='anki'&&buenas.get(c.sourceCardId);if(a&&a.collectionId!==c.collectionId&&(c.monkeyReviewCount||0)>((out.get(a.id)?.de||a).monkeyReviewCount||0))out.set(a.id,{de:c,a});}
  return [...out.values()];}
// Rellena el texto de unas tarjetas de la lista y lo deja también en las de memoria. `fotosListas` recibe las imágenes de cada mazo antes que su
// texto: con texto, la tarjeta ya puede salir, y sin su imagen apuntada se quedaba en negro 1,2 s y sin dibujo (Pedro, 29/12).
export async function rellenar(db,api,tarjetas,notas,fotosListas=()=>{}){const por=new Map();let tope=false,hechas=0;
  for(const c of tarjetas)if(faltaTexto(c)){if(!por.has(c.collectionId))por.set(c.collectionId,[]);por.get(c.collectionId).push(c);}
  for(const [sk,L] of por){const r=await traer(db,api,sk,L.map(c=>c.sourceCardId),new Map());tope=tope||r.tope;
    const gens=new Set((await getOne(db,'meta','activeGenerationIds'))?.value||[]),gen=(await getAll(db,'generationDecks')).find(d=>d.collectionId===sk&&gens.has(d.generation))?.generation;
    const tx=db.transaction(['generationCards','generationNotes','cards'],'readwrite'),pon=(st,key,t)=>{const s=tx.objectStore(st),q=s.get(key);q.onsuccess=()=>{const f=q.result;if(!f)return;Object.assign(f,t);delete f.sinTexto;s.put(f);};};
    const listo=new Promise((si,no)=>{tx.oncomplete=si;tx.onerror=tx.onabort=()=>no(tx.error||new Error('No se ha podido guardar.'));});
    for(const c of L){const n=r.out.get(c.sourceCardId);if(!n)continue;const t=Object.fromEntries(CONTENIDO.map(k=>[k,n[k]]));pon('generationCards',`${gen}:${c.id}`,t);pon('generationNotes',`${gen}:${c.noteId}`,{fields:t.fields});pon('cards',c.id,t);}
    await listo;fotosListas(r.fotos);
    for(const c of L){const n=r.out.get(c.sourceCardId);if(!n)continue;for(const k of CONTENIDO)c[k]=n[k];delete c.sinTexto;const no=notas?.get(c.noteId);if(no)no.fields=n.fields;hechas++;}}
  return {hechas,tope};}

const SIN_HEREDAR=new Set(['movedDeckId','deletedAt','conflict','orphan','revision']);
export const heredar=({de,a})=>({...a,...Object.fromEntries(CARD_PROGRESS_FIELDS.filter(k=>!SIN_HEREDAR.has(k)&&de[k]!==undefined).map(k=>[k,de[k]]))});
