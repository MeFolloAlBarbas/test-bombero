// Mazos de la plataforma: aparecen solos, sin importar nada. Primero llega la lista de tarjetas (sin texto) y después, por tandas,
// el contenido de las que tocan. Los ids son los mismos que al importar el .apkg: quien ya lo tenía conserva su progreso.
import {getAll,getOne,putOne,putMedia,softDeleteMany,undoDeleteMany} from './storage.js?v=1797618957';
import {stageAndActivateImport} from './anki-import.js?v=1797618957';
import {CARD_PROGRESS_FIELDS} from './backup.js?v=1797618957';
export const TANDA=60,CONTENIDO=['frontHtml','backHtml','fields'];
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
// Huella del contenido: la publica el servidor y la vuelve a calcular cada dispositivo; si no coinciden, la tarjeta no es la oficial.
export async function huella(c){return hex(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify([c.frontHtml||'',c.backHtml||'',Object.entries(c.fields||{})])))).slice(0,16);}
// Las filas se parecen mucho: viaja una entera y, de las demás, solo lo que cambia.
export function compacta(filas){const base=filas[0]||{};return {base,filas:filas.map(f=>{const x={};for(const k of Object.keys(f))if(JSON.stringify(f[k])!==JSON.stringify(base[k]))x[k]=f[k];const sin=Object.keys(base).filter(k=>!(k in f));if(sin.length)x._sin=sin;return x;})};}
export function expande({base,filas}){return filas.map(({_sin,...x})=>{const f={...structuredClone(base),...x};for(const k of _sin||[])delete f[k];return f;});}
const trozos=(L,n)=>Array.from({length:Math.ceil(L.length/n)},(_,i)=>L.slice(i*n,i*n+n));
export const faltaTexto=c=>!!c&&c.sinTexto===true;

// Pide el contenido de unas tarjetas, comprueba que es el oficial y guarda antes sus imágenes: si hay texto, hay imagen.
async function traer(db,api,sk,ids,oficial){const out=new Map(),fotos=[];let tope=false;
  for(const L of trozos(ids,TANDA)){const r=await api.tarjetas(sk,L);tope=tope||!!r.tope;
    for(const [id,c] of Object.entries(r.tarjetas)){const h=oficial.get(id);if(h&&await huella(c)!==h)throw new Error('Una tarjeta ha llegado incompleta. Se volverá a pedir.');}
    const faltan=new Map();for(const m of new Map(Object.values(r.tarjetas).flatMap(c=>c.m||[]).map(m=>[m.id,m])).values())if(!await getOne(db,'media',m.id))faltan.set(m.s,[...(faltan.get(m.s)||[]),m]);
    for(const p of r.paquetes||[]){const pide=p.l.flatMap((s,i)=>faltan.has(s)?[i]:[]);if(!pide.length)continue;const bytes=await api.paquete({...p,faltan:pide});let j=0;
      for(const i of pide){const s=p.l[i],L=faltan.get(s),foto=bytes.slice(j,j+=L[0].z);if(hex(await crypto.subtle.digest('SHA-256',foto))!==s)throw new Error('Una imagen ha llegado incompleta. Se volverá a pedir.');
        for(const m of L){await putMedia(db,{id:m.id,name:m.n,mime:m.t,blob:new Blob([foto],{type:m.t}),sha256:s,collectionId:sk});fotos.push(await getOne(db,'media',m.id));}faltan.delete(s);}}
    if(faltan.size)throw new Error('Faltan imágenes. Se volverán a pedir.');
    for(const [id,c] of Object.entries(r.tarjetas))out.set(id,c);
    if(r.tope)break;}
  return {out,tope,fotos};}

const CLAVE='plataforma';
export async function mazosPuestos(db){return (await getOne(db,'settings',CLAVE))?.value||{};}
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
  // Ya estaba todo, tarjeta a tarjeta (lo normal en quien lo importó a mano): no se reescribe el mazo.
  if(!cambian.length&&cartas.every(c=>mias.has(c.id)&&mias.get(c.id).css===c.css)){await ordenar();await apunta(false);return {cambiadas:0,retiradas:fuera.length,nuevas:0,vuelven:vuelven.length,tope:false};}
  const {out,tope}=cambian.length?await traer(db,api,info.sk,cambian,oficial):{out:new Map(),tope:false,fotos:[]};
  const texto=new Map();
  const cards=cartas.map(({h,...c})=>{const v=mias.get(c.id),n=out.get(c.sourceCardId)||(v&&!faltaTexto(v)?v:null);
    if(!n)return {...c,frontHtml:'',backHtml:'',fields:{},sinTexto:true};const t=Object.fromEntries(CONTENIDO.map(k=>[k,n[k]]));texto.set(c.noteId,t.fields);return {...c,...t};});
  const notes=notas.map(n=>({...n,fields:texto.get(n.id)||{}}));
  const medios=(await getAll(db,'media')).filter(m=>m.collectionId===info.sk);   // las que ya están: sin ellas, la importación las borraría
  await stageAndActivateImport(db,{sourceKey:info.sk,decks:L.mazos,notes,cards,templates:L.plantillas,reviews:[],media:medios,warnings:[],sourceCounts:{notes:notes.length,cards:cards.length,decks:L.mazos.length,models:1,media:medios.length,reviews:0}});
  await ordenar();await apunta(tope);
  return {cambiadas:out.size,retiradas:fuera.length,vuelven:vuelven.length,nuevas:cartas.filter(c=>!mias.has(c.id)).length,tope};
}
// Deja cada mazo en la versión oficial. Devuelve lo que ha cambiado; sin conexión no hace nada. `turno` envuelve cada mazo (el cerrojo del
// perfil), `paso` cuenta por cuál va y, si `sigue` dice que no, los que falten quedan para la próxima (`quedan`). `fallo`: el primer error, si lo ha habido.
export async function ponerseAlDia(db,api,tarjetas,{turno=f=>f(),paso=()=>{},sigue=()=>true,...opciones}={}){const {acceso,todo,mazos}=await api.mazos(),puestos=await mazosPuestos(db),hechos=[],L=mazos.filter(m=>puestos[m.sk]?.huella!==m.huella);let fallo=null,mal=0,i=0;
  // Si un mazo falla, los demás siguen; al segundo fallo se deja (lo normal es que no haya red). Los que falten, la próxima vez.
  for(const m of L){if(mal>1||!sigue())break;paso(++i,L.length);try{hechos.push({...m,...await turno(()=>ponerMazo(db,api,m,tarjetas,opciones))});}catch(e){fallo=fallo||e;mal++;}}
  return {acceso,todo,hechos,quedan:L.length-hechos.length,fallo};}
// Tarjetas que han cambiado de mazo: la buena está viva en un mazo de la plataforma y la otra, con más repasos, en la papelera.
export function mudadas(tarjetas,puestos){const buenas=new Map();for(const c of tarjetas)if(c.source==='anki'&&!c.deletedAt&&puestos.has(c.collectionId))buenas.set(c.sourceCardId,c);const out=new Map();
  for(const c of tarjetas){const a=c.deletedAt&&c.source==='anki'&&buenas.get(c.sourceCardId);if(a&&a.collectionId!==c.collectionId&&(c.monkeyReviewCount||0)>((out.get(a.id)?.de||a).monkeyReviewCount||0))out.set(a.id,{de:c,a});}
  return [...out.values()];}
// Rellena el texto de unas tarjetas de la lista y lo deja también en las de memoria.
export async function rellenar(db,api,tarjetas,notas){const por=new Map(),fotos=[];let tope=false,hechas=0;
  for(const c of tarjetas)if(faltaTexto(c)){if(!por.has(c.collectionId))por.set(c.collectionId,[]);por.get(c.collectionId).push(c);}
  for(const [sk,L] of por){const r=await traer(db,api,sk,L.map(c=>c.sourceCardId),new Map());tope=tope||r.tope;fotos.push(...r.fotos);
    const gens=new Set((await getOne(db,'meta','activeGenerationIds'))?.value||[]),gen=(await getAll(db,'generationDecks')).find(d=>d.collectionId===sk&&gens.has(d.generation))?.generation;
    const tx=db.transaction(['generationCards','generationNotes','cards'],'readwrite'),pon=(st,key,t)=>{const s=tx.objectStore(st),q=s.get(key);q.onsuccess=()=>{const f=q.result;if(!f)return;Object.assign(f,t);delete f.sinTexto;s.put(f);};};
    const listo=new Promise((si,no)=>{tx.oncomplete=si;tx.onerror=tx.onabort=()=>no(tx.error||new Error('No se ha podido guardar.'));});
    for(const c of L){const n=r.out.get(c.sourceCardId);if(!n)continue;const t=Object.fromEntries(CONTENIDO.map(k=>[k,n[k]]));pon('generationCards',`${gen}:${c.id}`,t);pon('generationNotes',`${gen}:${c.noteId}`,{fields:t.fields});pon('cards',c.id,t);}
    await listo;
    for(const c of L){const n=r.out.get(c.sourceCardId);if(!n)continue;for(const k of CONTENIDO)c[k]=n[k];delete c.sinTexto;const no=notas?.get(c.noteId);if(no)no.fields=n.fields;hechas++;}}
  return {hechas,tope,fotos};}

// Tarjetas antiguas (17/12): las que siguen en Monkey y ya no están en el mazo publicado. `oficiales`: [{sk,nombre,ids}] de todos los mazos.
// Son las del mismo mazo que se retiraron y las de un archivo anterior con otra clave que cayó en un mazo del mismo nombre. Las creadas a mano no
// se tocan, ni las de un mazo que no esté entero en su última versión: ahí la nueva aún no está y se perdería el dato (`faltan`).
// Una tarjeta que cambia de mazo (principal ↔ extensión) llega en otro archivo, con otro id de Monkey y el mismo de Anki: `pasan` empareja las
// dos para que la nueva herede lo estudiado. Se mira aquí y no al importar, porque solo la lista publicada dice cuál de las dos es la buena.
const nombreMazo=s=>String(s||'').split('::').pop().replace(/\s*α\s*$/,'').trim().toLowerCase();
export function antiguas(tarjetas,oficiales){const claves=new Map(oficiales.map(o=>[o.sk,o])),nombres=new Map(oficiales.map(o=>[nombreMazo(o.nombre),o])),ids=new Map(oficiales.map(o=>[o.sk,new Set(o.ids)]));
  const destino=new Map(),buenas=new Map(),tengo=new Map(),viejas=new Map(),pasan=[],faltan=new Set(),otras=[];for(const o of oficiales)for(const id of o.ids)destino.set(id,o);
  for(const c of tarjetas){if(c.source!=='anki')continue;const suyo=claves.get(c.collectionId);
    if(suyo&&ids.get(suyo.sk).has(c.sourceCardId)){tengo.set(suyo,(tengo.get(suyo)||0)+1);buenas.set(c.sourceCardId,c);}else otras.push([c,suyo]);}
  for(const [c,suyo] of otras){const o=suyo||nombres.get(nombreMazo(c.deckPath||c.deckName));if(!o)continue;const d=destino.get(c.sourceCardId),b=buenas.get(c.sourceCardId);
    if(d&&!b){if(!c.deletedAt)faltan.add(d.nombre);continue;}   // ahora va en otro mazo que aún no se ha importado
    if(b&&!b.deletedAt&&(c.monkeyReviewCount||0)>(b.monkeyReviewCount||0))pasan.push({de:c,a:b});
    if(!c.deletedAt)viejas.set(o,[...(viejas.get(o)||[]),c]);}
  const mazos=[];for(const o of oficiales)if(viejas.has(o)){if((tengo.get(o)||0)===o.ids.length)mazos.push({nombre:o.nombre,cartas:viejas.get(o)});else faltan.add(o.nombre);}
  return {mazos,faltan:[...faltan],pasan};}
const SIN_HEREDAR=new Set(['movedDeckId','deletedAt','conflict','orphan','revision']);
export const heredar=({de,a})=>({...a,...Object.fromEntries(CARD_PROGRESS_FIELDS.filter(k=>!SIN_HEREDAR.has(k)&&de[k]!==undefined).map(k=>[k,de[k]]))});
