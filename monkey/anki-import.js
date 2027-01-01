import {readZip,sha256} from './zip-reader.js?v=1';
import {SQLiteReader} from './sqlite-reader.js?v=1';
import {putMedia,deleteMedia,getMedia,getAll,getOne,putOne} from './storage.js?v=1';
import {localDayKey} from './core.js?v=1';

const MAX_TOTAL=2*1024**3,MAX_FILE=512*1024**2,MAX_MEDIA=100000;
const FIELD_SEP='\x1f';
function jsonValue(v,fallback={}){if(v==null||v==='')return fallback;try{return typeof v==='string'?JSON.parse(v):v}catch{return fallback;}}
function escapeHTML(s){return String(s??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));}
function plainText(html){return String(html??'').replace(/<br\s*\/?\s*>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/\s+/g,' ').trim();}
function renderCloze(value,index,answer){return String(value??'').replace(/\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/gis,(all,n,text,hint)=>+n===index?(answer?`<span class="cloze">${text}</span>`:`<span class="cloze">[${hint||'…'}]</span>`):text);}
export function replaceFields(template,fields,frontSide='',clozeIndex=0,answer=false){
  let out=String(template??'');
  out=out.replace(/\{\{([#^])([^}]+)\}\}([\s\S]*?)\{\{\/\2\}\}/g,(m,kind,name,body)=>{const v=fields[name.trim()]||'';return (kind==='#'?!!plainText(v):!plainText(v))?body:'';});
  out=out.replace(/\{\{FrontSide\}\}/g,frontSide);
  out=out.replace(/\{\{cloze:([^}]+)\}\}/g,(m,name)=>renderCloze(fields[name.trim()]||'',clozeIndex,answer));
  out=out.replace(/\{\{text:([^}]+)\}\}/g,(m,name)=>escapeHTML(plainText(fields[name.trim()]||'')));
  out=out.replace(/\{\{hint:([^}]+)\}\}/g,(m,name)=>`<details class=\"monkey-hint\"><summary>Mostrar pista</summary>${fields[name.trim()]||''}</details>`);
  out=out.replace(/\{\{type:([^}]+)\}\}/g,()=>'<input class=\"monkey-type-answer\" type=\"text\" placeholder=\"Escribe tu respuesta\" autocomplete=\"off\">');
  out=out.replace(/\{\{([^}:]+)\}\}/g,(m,name)=>{const key=name.trim();return fields[key]??m;});
  return out;
}
function protoFields(input){
  const b=input instanceof Uint8Array?input:new Uint8Array(input||[]);let p=0;const out=[];
  const read=()=>{let n=0n,shift=0n;for(let i=0;i<10;i++){if(p>=b.length)throw new Error('Protobuf truncado.');const x=b[p++];n|=BigInt(x&127)<<shift;if(!(x&128))return Number(n);shift+=7n;}throw new Error('Varint protobuf inválido.');};
  while(p<b.length){const tag=read(),field=tag>>>3,wire=tag&7;if(!field)throw new Error('Etiqueta protobuf inválida.');if(wire===0)out.push({field,wire,value:read()});else if(wire===1){if(p+8>b.length)throw new Error('Protobuf truncado.');out.push({field,wire,value:b.slice(p,p+8)});p+=8;}else if(wire===2){const n=read();if(n<0||p+n>b.length)throw new Error('Longitud protobuf inválida.');out.push({field,wire,value:b.slice(p,p+n)});p+=n;}else if(wire===5){if(p+4>b.length)throw new Error('Protobuf truncado.');out.push({field,wire,value:b.slice(p,p+4)});p+=4;}else throw new Error(`Wire protobuf no compatible: ${wire}`);}
  return out;
}
function protoText(fields,number){const f=fields.find(x=>x.field===number&&x.wire===2);return f?new TextDecoder().decode(f.value):'';}
function protoNumber(fields,number){return fields.find(x=>x.field===number&&x.wire===0)?.value??null;}
function parseDecks(db){
  const col=db.hasTable('col')?db.rows('col')[0]||{}:{},raw=jsonValue(col.decks,{}),dconf=jsonValue(col.dconf,{}),out=[];
  if(raw&&typeof raw==='object')for(const [index,[id,d]] of Object.entries(raw).entries()){
    const conf=dconf[String(d.conf)]||{},newOpts=conf.new||{},name=d.name||`Mazo ${id}`;
    out.push({sourceDeckId:String(id),name,parts:name.split('::'),order:Number(d.order??index),description:d.desc||'',newLimit:newOpts.perDay==null?null:(Number.isFinite(Number(newOpts.perDay))?Number(newOpts.perDay):null),newOrder:newOpts.order??null,dynamic:!!d.dyn,filtered:!!d.dyn,configId:d.conf??null,extendNew:Number(d.extendNew||0),extendReview:Number(d.extendRev||0)});
  }
  if(!out.length&&db.hasTable('decks')){
    const presets=new Map();if(db.hasTable('deck_config'))for(const p of db.rows('deck_config'))presets.set(String(p.id),protoFields(p.config instanceof Uint8Array?p.config:new Uint8Array(p.config||[])));
    const rows=db.rows('decks');for(const [index,d] of rows.entries()){
      const kind=protoFields(d.kind instanceof Uint8Array?d.kind:new Uint8Array(d.kind||[])),normal=kind.find(x=>x.field===1&&x.wire===2),isNormal=!!normal,normalFields=normal?protoFields(normal.value):[];
      const name=String(d.name||`Mazo ${d.id}`).split('\x1f').join('::'),common=protoFields(d.common instanceof Uint8Array?d.common:new Uint8Array(d.common||[]));
      const configId=protoNumber(normalFields,1),preset=presets.get(String(configId))||[],ownLimit=protoNumber(normalFields,7),presetLimit=protoNumber(preset,9);
      out.push({sourceDeckId:String(d.id),name,parts:name.split('::'),order:index,description:protoText(normalFields,4),newLimit:ownLimit??presetLimit??null,newOrder:protoNumber(preset,34),dynamic:!isNormal,filtered:!isNormal,configId,extendNew:protoNumber(normalFields,2)||0,extendReview:protoNumber(normalFields,3)||0,collapsed:!!protoNumber(common,1),browserCollapsed:!!protoNumber(common,2)});
    }
  }
  return out;
}
function parseModels(db){
  const col=db.hasTable('col')?db.rows('col')[0]||{}:{},models=jsonValue(col.models,{}),out=new Map();
  for(const [id,m] of Object.entries(models||{}))out.set(String(id),m);
  if(db.hasTable('notetypes')){
    const fieldRows=db.hasTable('fields')?db.rows('fields'):[],templateRows=db.hasTable('templates')?db.rows('templates'):[];
    for(const n of db.rows('notetypes')){const id=String(n.id),raw=n.config,bytes=raw instanceof Uint8Array?raw:new Uint8Array(raw||[]),p=protoFields(bytes),css=protoText(p,3),kind=protoNumber(p,1);const fields=fieldRows.filter(x=>String(x.ntid)===id).sort((a,b)=>a.ord-b.ord).map(x=>{const f=protoFields(x.config);return {name:x.name,ord:Number(x.ord),font:protoText(f,3),size:protoNumber(f,4)};});const tmpls=templateRows.filter(x=>String(x.ntid)===id).sort((a,b)=>a.ord-b.ord).map(x=>{const f=protoFields(x.config);return {name:x.name,ord:Number(x.ord),qfmt:protoText(f,1),afmt:protoText(f,2)};});out.set(id,{id:Number(n.id),name:n.name||`Tipo ${id}`,flds:fields,tmpls,css,type:kind??0});}
  }
  for(const m of out.values())if(m.flds)m.flds=m.flds.slice().sort((a,b)=>(a.ord??0)-(b.ord??0));
  return out;
}
function parseMediaManifest(bytes){
  if(!bytes)return {};const s=new TextDecoder().decode(bytes).trim();if(s.startsWith('{'))return jsonValue(s,{});
  const fields=protoFields(bytes),out={};let index=0;for(const entry of fields.filter(x=>x.field===1&&x.wire===2)){const f=protoFields(entry.value),name=protoText(f,1);if(name)out[String(index++)]=name.normalize('NFC');}return out;
}
export function mapMediaRefs(html,mediaNames){
  let out=String(html??'').replace(/\[sound:([^\]]+)\]/gi,(_,name)=>`<audio controls src="monkey-media:${encodeURIComponent(name)}"></audio>`);for(const name of mediaNames){const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),token=`monkey-media:${encodeURIComponent(name)}`;out=out.replace(new RegExp(`(["'(])${escaped}(["')])`,'g'),`$1${token}$2`);out=out.replace(new RegExp(`url\\((['\"]?)${escaped}\\1\\)`,'gi'),`url("${token}")`);out=out.replace(new RegExp(`((?:src|href)\\s*=\\s*)${escaped}(?=\\s|>)`,'gi'),`$1${token}`);}return out;
}
function safeMediaName(name){const n=String(name).normalize('NFC').replace(/\\/g,'/');return !n.startsWith('/')&&!n.split('/').includes('..')&&!n.includes('\0');}
function noteFields(note,model){const names=(model?.flds||[]).slice().sort((a,b)=>(a.ord??0)-(b.ord??0)).map(x=>x.name||x),values=String(note.flds||'').split(FIELD_SEP),fields={};names.forEach((n,i)=>fields[n]=values[i]||'');if(!names.length)values.forEach((v,i)=>fields[`Campo ${i+1}`]=v);return fields;}
function makeNoteId(sourceKey,guid,id){return `anki-note:${sourceKey}:${guid||id}`;}
function makeCardId(sourceKey,id){return `anki-card:${sourceKey}:${id}`;}
function makeDeckId(sourceKey,id){return `anki-deck:${sourceKey}:${id}`;}
function buildDeckRecords(decks,sourceKey){
  const records=[],pathMap=new Map(),sourceMap=new Map();
  for(const d of decks){if(d.filtered||d.dynamic){sourceMap.set(String(d.sourceDeckId),null);continue;}let parentId=null;const parts=d.parts;for(let i=0;i<parts.length;i++){
      const path=parts.slice(0,i+1).join('::');const isLeaf=i===parts.length-1;let id=pathMap.get(path);
      if(!id){id=isLeaf?makeDeckId(sourceKey,d.sourceDeckId):makeDeckId(sourceKey,`path:${path}`);pathMap.set(path,id);records.push({id,sourceId:isLeaf?String(d.sourceDeckId):null,name:parts[i],fullName:path,parentId,order:d.order||0,newLimit:d.newLimit??null,newOrder:d.newOrder??null,dynamic:!!d.dynamic,configId:d.configId??null,source:'anki'});}
      parentId=id;
    }sourceMap.set(String(d.sourceDeckId),parentId);
  }
  return {records,map:sourceMap};
}
function mapTags(raw){return String(raw||'').trim().split(/\s+/).filter(Boolean);}
function modelTemplates(model){return (model?.tmpls||model?.templates||[]).slice().sort((a,b)=>(a.ord??0)-(b.ord??0));}
export function ankiSchedule(c,crt,timezone){
  const queue=Number(c.queue),type=Number(c.type),dueRaw=Number(c.odid||0)>0?Number(c.odue):Number(c.due),ivl=Number(c.ivl||0);let phase=type===0?'new':type===1?'learning':type===3?'relearning':'review';
  if(queue===0)phase='new';else if(queue===3&&type===2)phase='relearning';else if(queue===1&&type===2)phase='relearning';
  let dueAt=0,dueDay=null,dueKind=phase==='new'?'new':'calendar';
  if(queue===1||queue===4){dueAt=Math.max(0,dueRaw)*1000;dueDay=localDayKey(dueAt||Date.now(),timezone);dueKind='short';}
  else if(queue===2||queue===3){dueAt=(crt+dueRaw*86400)*1000;dueDay=localDayKey(dueAt,timezone);dueKind='calendar';}
  else if(queue<0){if(phase==='learning'||phase==='relearning'){dueAt=Date.now();dueDay=localDayKey(dueAt,timezone);dueKind='short';}else if(phase==='review'){dueAt=Date.now();dueDay=localDayKey(dueAt,timezone);dueKind='calendar';}}
  if(queue===0){dueAt=0;dueDay=null;dueKind='new';}
  // Memoria FSRS que guarda Anki en cards.data ({"s":estabilidad,"d":dificultad}), si la persona usaba FSRS allí.
  let mem={};try{const j=typeof c.data==='string'&&c.data.trim().startsWith('{')?JSON.parse(c.data):null;if(j&&Number(j.s)>0&&Number(j.d)>=1)mem={fsrsS:Number(j.s),fsrsD:Math.min(10,Number(j.d))};}catch{}
  const intervalDays=ivl>0?ivl:ivl<0?(-ivl/86400):0;return {...mem,phase,stepIndex:phase==='new'?null:0,nominalInterval:intervalDays,dueAt,dueDay,dueKind,suspended:queue===-1,buried:queue===-2||queue===-3,buriedUntilDay:queue===-2||queue===-3?localDayKey(Date.now(),timezone):null};
}
function makeCards({notes,cards,models,deckMap,sourceKey,mediaNames,revlog=[],crt=0,timezone='Europe/Madrid'}){
  const notesById=new Map(),recordsNotes=[],recordsCards=[],recordsTemplates=[];
  for(const n of notes){const model=models.get(String(n.mid))||{},fields=noteFields(n,model),guid=String(n.guid||n.id),noteId=makeNoteId(sourceKey,guid,n.id),tags=mapTags(n.tags);const note={id:noteId,source:'anki',sourceGuid:guid,sourceNoteId:String(n.id),modelId:String(n.mid),modelName:model.name||`Tipo ${n.mid}`,fields,tags,deckId:null,contentRevision:1,createdAt:Number(n.id)||Date.now()};notesById.set(String(n.id),{note,model});recordsNotes.push(note);}
  for(const c of cards){const found=notesById.get(String(c.nid));if(!found)continue;const {note,model}=found,templates=modelTemplates(model),template=templates.find(t=>Number(t.ord)===Number(c.ord))||templates[0]||{};
    const cloze=Number(model.type)===1,clozeIndex=Number(c.ord||0)+(cloze?1:0);const front=replaceFields(template.qfmt||'{{Front}}',note.fields,'',clozeIndex,false),back=replaceFields(template.afmt||'{{Back}}',note.fields,front,clozeIndex,true);
    const sourceDeckId=Number(c.odid||0)>0?String(c.odid):String(c.did),sourceDeck=deckMap.get(sourceDeckId),deckId=sourceDeck||makeDeckId(sourceKey,sourceDeckId);note.deckIds=note.deckIds||[];if(!note.deckIds.includes(deckId))note.deckIds.push(deckId);if(!note.deckId||Number(c.ord||0)<(note.primaryCardOrdinal??Infinity)){note.deckId=deckId;note.primaryCardOrdinal=Number(c.ord||0);}const schedule=ankiSchedule(c,crt,timezone);const history=revlog.filter(r=>String(r.cid)===String(c.id)).sort((a,b)=>Number(a.id)-Number(b.id));const recent=history.slice(-10).map(r=>({grade:Number(r.ease)===1?'again':Number(r.ease)===2?'hard':'good',score:Number(r.ease)===1?0:Number(r.ease)===2?.5:1,answeredAt:Number(r.id)}));if(schedule.phase==='relearning'){const lastReview=history.at(-1);schedule.frozenInterval=Number(lastReview?.lastIvl)>0?Number(lastReview.lastIvl):schedule.nominalInterval;}const totalAgain=history.filter(r=>Number(r.ease)===1).length,totalHard=history.filter(r=>Number(r.ease)===2).length,totalGood=history.length-totalAgain-totalHard;const scoreSum=recent.length?history.reduce((n,r)=>n+(Number(r.ease)===1?0:Number(r.ease)===2?.5:1),0):0;
    const card={id:makeCardId(sourceKey,c.id),source:'anki',sourceCardId:String(c.id),sourceNoteId:String(c.nid),noteId:note.id,deckId,sourceDeckId,filteredDeckId:Number(c.odid||0)>0?String(c.did):null,templateId:`${note.modelId}:${c.ord}`,templateName:template.name||`Tarjeta ${Number(c.ord||0)+1}`,ordinal:Number(c.ord||0),cardType:template.name||'Basic',noteType:model.name||'Basic',fields:note.fields,tags:note.tags,frontHtml:mapMediaRefs(front,mediaNames),backHtml:mapMediaRefs(back,mediaNames),css:mapMediaRefs(model.css||'',mediaNames),...schedule,reviewCount:Number(c.reps||0),lapses:Number(c.lapses||0),reviewFailures:Number(c.lapses||0),totalResponses:history.length,sourceReviewCount:history.length,monkeyReviewCount:0,monkeyAgain:0,monkeyHard:0,monkeyGood:0,monkeyLapses:0,monkeyScoreSum:0,monkeyHistory:[],totalAgain,totalHard,totalGood,scoreSum,recentHistory:recent,firstAnsweredAt:history.length?Number(history[0].id):null,lastAnsweredAt:history.length?Number(history.at(-1).id):null,suspended:schedule.suspended,orphan:!sourceDeck,conflict:false,revision:1,createdAt:Number(c.id)||Date.now(),sourceOrder:c.due!=null?Number(c.due):(Number(c.id)||Number(c.ord||0)),sourceQueue:Number(c.queue),sourceType:Number(c.type),sourceFactor:Number(c.factor||0),sourceData:jsonValue(c.data,{}),flagColor:Number(c.flags||0)&7};
    recordsCards.push(card);
  }
  for(const [id,m] of models){for(const [i,t] of modelTemplates(m).entries())recordsTemplates.push({id:`${sourceKey}:${id}:${t.ord??i}`,sourceModelId:id,name:m.name||'',templateName:t.name||`Tarjeta ${i+1}`,qfmt:t.qfmt||'',afmt:t.afmt||'',css:m.css||'',modelType:m.type||0});}
  const reviews=revlog.map(r=>({id:`${sourceKey}:${r.id}`,source:'anki',sourceReviewId:String(r.id),cardId:makeCardId(sourceKey,r.cid),grade:Number(r.ease)===1?'again':Number(r.ease)===2?'hard':'good',answeredAt:Number(r.id),interval:Number(r.ivl||0),previousInterval:Number(r.lastIvl||0),durationMs:Number(r.time||0),reviewType:Number(r.type||0)}));
  return {notes:recordsNotes,cards:recordsCards,templates:recordsTemplates,reviews};
}
function parseMetaVersion(bytes){if(!bytes)return null;let p=0;try{while(p<bytes.length){let tag=0,shift=0,b;do{b=bytes[p++];tag|=(b&127)<<shift;shift+=7;}while(b&128&&p<bytes.length);const field=tag>>3,wire=tag&7;if(wire===0){let v=0,sh=0;do{b=bytes[p++];v|=(b&127)<<sh;sh+=7;}while(b&128&&p<bytes.length);if(field===1)return v;}else if(wire===2){let len=0,sh=0;do{b=bytes[p++];len|=(b&127)<<sh;sh+=7;}while(b&128&&p<bytes.length);p+=len;}else if(wire===1)p+=8;else if(wire===5)p+=4;else return null;}}catch{}return null;}
function hasZstdMagic(bytes){return bytes?.length>=4&&bytes[0]===0x28&&bytes[1]===0xb5&&bytes[2]===0x2f&&bytes[3]===0xfd;}
async function decompressZstd(bytes,{maxOutput=MAX_FILE}={}){
  if(typeof process!=='undefined'&&process.versions?.node){
    const {zstdDecompressSync}=await import('node:zlib');
    return new Uint8Array(zstdDecompressSync(bytes,{maxOutputLength:maxOutput}));
  }
  // Current Chrome/Chrome Android do not consistently expose Zstandard in
  // DecompressionStream. Prefer the locally bundled decoder in the import worker.
  const {decodeZstd}=await import('./zstd-decoder.js?v=1');
  return decodeZstd(bytes,{maxOutput});
}
export async function analyzeAnkiFile(file,{onProgress=()=>{},signal,timezone='Europe/Madrid'}={}){
  const ext=(file.name||'').toLowerCase().split('.').pop();if(!['apkg','colpkg'].includes(ext))throw new Error('Formato no admitido. Selecciona un archivo .apkg o .colpkg.');
  onProgress({phase:'analyzing',percent:2,message:'Leyendo el archivo…'});
  const zip=await readZip(file,{maxTotalSize:MAX_TOTAL,maxEntrySize:MAX_FILE,maxEntries:MAX_MEDIA});
  if(signal?.aborted)throw new DOMException('Importación cancelada','AbortError');
  const names=[...zip.entries.keys()];const meta=names.includes('meta')?await zip.get('meta'):null;
  let dbName=null,format='legacy';
  if(names.includes('collection.anki21b')){dbName='collection.anki21b';format='modern-zstd';}
  else if(names.includes('collection.anki21')){dbName='collection.anki21';format='anki21';}
  else if(names.includes('collection.anki2')){dbName='collection.anki2';format='legacy';}
  else throw new Error('No se encuentra una base de colección Anki reconocible (collection.anki21b, .anki21 o .anki2).');
  const metaVersion=parseMetaVersion(meta);
  onProgress({phase:'analyzing',percent:12,message:'Analizando la base de datos SQLite…'});
  let dbBytes=await zip.get(dbName);if(!dbBytes)throw new Error('No se ha podido leer la base de datos de Anki.');if(format==='modern-zstd'){dbBytes=await decompressZstd(dbBytes);if(dbBytes.length<16||new TextDecoder().decode(dbBytes.subarray(0,15))!=='SQLite format 3'){throw new Error('El bloque comprimido no se ha podido validar como SQLite después de descomprimir Zstandard. El formato moderno no se ha importado.');}}
  const db=new SQLiteReader(dbBytes);
  const required=['notes','cards'];for(const t of required)if(!db.hasTable(t))throw new Error(`La colección no contiene la tabla «${t}».`);
  const notes=db.rows('notes'),cards=db.rows('cards'),revlog=db.hasTable('revlog')?db.rows('revlog'):[],decks=parseDecks(db),models=parseModels(db);
  if(!notes.length&&!cards.length)throw new Error('La colección no contiene notas ni tarjetas.');
  let mediaIndex=names.includes('media')?await zip.get('media'):null;if(mediaIndex&&hasZstdMagic(mediaIndex))mediaIndex=await decompressZstd(mediaIndex);const manifest=mediaIndex?parseMediaManifest(mediaIndex):{};
  const mediaEntries=Object.entries(manifest);const colRow=db.hasTable('col')?db.rows('col')[0]||{}:{};const isWhole=ext==='colpkg'||file.name?.toLowerCase()==='collection.apkg';const usedDecks=[...new Set(cards.map(c=>String(c.odid&&Number(c.odid)?c.odid:c.did)))].sort().join(',');/* Dos mazos exportados del mismo perfil de Anki comparten crt: para un .apkg de mazo, la identidad incluye los mazos que trae; si no, el segundo sustituía al primero. */const stableCollection=String(colRow.crt||colRow.id||`${file.name}:${notes[0]?.id||'collection'}`)+(isWhole?'':`:decks:${usedDecks}`);const sourceKey=(await sha256(new TextEncoder().encode(`anki-collection:${stableCollection}`))).slice(0,20);
  const builtDecks=buildDeckRecords(decks,sourceKey);const deckRecords=builtDecks.records,deckMap=builtDecks.map;
  const built=makeCards({notes,cards,models,deckMap,sourceKey,mediaNames:mediaEntries.map(([k,v])=>String(v)),revlog,crt:Number(colRow.crt||0),timezone});
  const warnings=[];const media=[];let mediaTotal=0;
  for(let i=0;i<mediaEntries.length;i++){
    if(signal?.aborted)throw new DOMException('Importación cancelada','AbortError');
    const [archiveName,originalNameRaw]=mediaEntries[i];const originalName=String(originalNameRaw).normalize('NFC');if(!safeMediaName(originalName))throw new Error(`Nombre multimedia no seguro: ${originalName}`);
    let bytes=await zip.get(String(archiveName));if(!bytes){warnings.push(`No se encontró el archivo multimedia «${originalName}» en el paquete.`);continue;}if(hasZstdMagic(bytes)){try{bytes=await decompressZstd(bytes);}catch(e){if(format==='modern-zstd'&&/no dispone|no incluye un decodificador/i.test(e.message))throw e; /* Media bytes are arbitrary: a false-positive magic collision keeps the original bytes. */ }}mediaTotal+=bytes.length;if(mediaTotal>MAX_TOTAL)throw new Error('Los medios superan el límite de seguridad.');
    const mime=guessMime(originalName),identity=await mediaIdentity(sourceKey,originalName,bytes);media.push({id:identity.id,name:originalName,mime,blob:new Blob([bytes],{type:mime}),sha256:identity.sha256});
    if(i%20===0)onProgress({phase:'analyzing',percent:15+Math.round(i/Math.max(1,mediaEntries.length)*20),message:`Analizando medios ${i+1}/${mediaEntries.length}…`});
  }
  const filteredDeckCount=decks.filter(d=>d.filtered||d.dynamic).length;if(filteredDeckCount)warnings.push(`${filteredDeckCount} mazos filtrados de Anki no se convierten en mazos normales; sus tarjetas vuelven a su mazo original cuando Anki proporciona odid.`);if(!meta)warnings.push('Colección sin manifiesto meta: se ha detectado por su estructura heredada.');
  for(const [id,model] of models){if(model?.req||model?.latexPre||model?.latexPost)warnings.push(`El tipo de nota «${model.name||id}» puede depender de recursos o filtros externos de Anki.`);for(const t of modelTemplates(model)){const source=`${t.qfmt||''}\n${t.afmt||''}`,unsupported=[...new Set((source.match(/\{\{\s*(?:tts(?:\s+[^:]+)?|furigana|kana|kanji|image-occlusion|occlusion|romanji):/gi)||[]).map(x=>x.replace(/[{}\s:]/g,'')))];if(unsupported.length)warnings.push(`La plantilla «${t.name||'Tarjeta'}» del tipo «${model.name||id}» usa filtros no implementados: ${unsupported.join(', ')}.`);}}
  const result={format,ankiVersion:metaVersion,sourceKey,estimatedUncompressedBytes:zip.uncompressedSize??0,collectionType:ext==='colpkg'||file.name?.toLowerCase()==='collection.apkg'?'collection':'deck',decks:deckRecords,notes:built.notes,cards:built.cards,templates:built.templates,reviews:built.reviews,media,warnings,sourceCounts:{notes:notes.length,cards:cards.length,decks:deckRecords.length,models:models.size,media:media.length,reviews:built.reviews.length},compatibility:{html:'partial',css:'partial',cloze:'partial',templates:'partial',audio:'partial',video:'partial',javascript:'not-supported',externalResources:'not-supported'}};
  if(result.cards.length!==cards.length)warnings.push(`${cards.length-result.cards.length} tarjetas de origen no se han podido asociar a una nota y no se importarán.`);
  onProgress({phase:'analyzing',percent:40,message:'Análisis completado.'});return result;
}
export async function mediaIdentity(sourceKey,name,bytes){const contentHash=await sha256(bytes),identityHash=await sha256(new TextEncoder().encode(`${String(name).normalize('NFC')}\0${contentHash}`));return {id:`${sourceKey}_${identityHash}`,sha256:contentHash};}
function guessMime(name){const e=name.split('.').pop().toLowerCase();return ({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml',mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav',mp4:'video/mp4',webm:'video/webm',pdf:'application/pdf'})[e]||'application/octet-stream';}
export function buildDeckMergePlan(importedDecks,existingDecks){
  const existingByPath=new Map(),byId=new Map(existingDecks.map(d=>[d.id,d]));
  const fullName=d=>{if(d.fullName)return d.fullName;const parts=[],seen=new Set();let cur=d;while(cur&&!seen.has(cur.id)){seen.add(cur.id);parts.unshift(cur.name);cur=byId.get(cur.parentId);}return parts.join('::');};
  for(const d of existingDecks){const path=fullName(d);if(path&&!existingByPath.has(path))existingByPath.set(path,d.id);}
  const idMap=new Map(importedDecks.map(d=>[d.id,existingByPath.get(d.fullName)||d.id]));
  const decks=importedDecks.map(d=>({...d,id:idMap.get(d.id),parentId:idMap.get(d.parentId)||d.parentId}));
  return {decks,idMap};
}

// replaceEdited (11/12): las tarjetas y notas que editaste a mano también toman el contenido del archivo (el progreso se conserva igual).
export async function stageAndActivateImport(db,analysis,{mode='merge',onProgress=()=>{},signal,replaceEdited=false}={}){
  const importId=`imp-${Date.now()}-${Math.random().toString(36).slice(2,9)}`,generation=`gen-${importId}`;let activated=false;const report=value=>{try{onProgress(value)}catch{}};
  const record={id:importId,state:'STAGING',generation,sourceKey:analysis.sourceKey,mode,progress:0,counts:{...analysis.sourceCounts,templates:analysis.templates.length},mediaIds:analysis.media.map(m=>m.id),createdAt:Date.now(),updatedAt:Date.now(),errors:[]};await putOne(db,'imports',record);
  try{
    const [activeGenRow,activeIdsRow]=await Promise.all([getOne(db,'meta','activeGenerationIds'),getOne(db,'meta','activeCollectionIds')]);
    const activeGens=new Set(activeGenRow?.value||[]),activeIds=new Set(activeIdsRow?.value||[]);
    // Una colección que aún no estaba no tiene tarjetas que conservar: leer todas las demás, mazo a mazo, hacía esperar un minuto a quien compra (1/1/2027).
    const estrena=activeIds.size>0&&!activeIds.has(analysis.sourceKey)&&analysis.cards.every(c=>c.id.startsWith(makeCardId(analysis.sourceKey,'')));
    const [baseCards,genCards]=estrena?[[],[]]:await Promise.all([getAll(db,'cards'),getAll(db,'generationCards')]);
    const oldById=new Map();for(const c of [...genCards.filter(x=>activeGens.has(x.generation)),...baseCards])if(activeIds.size===0||activeIds.has(c.collectionId))oldById.set(c.id,c);
    const replacedCards=new Set(),replacedNotes=new Set(),repAt=Date.now(),editedNotes=replaceEdited?new Set((await getAll(db,'notes')).filter(n=>n.localContentOverride).map(n=>n.id)):new Set();
    let importDecks=analysis.decks,importNotes=analysis.notes,importCards=analysis.cards;
    if(mode==='merge'){
      const [baseDecks,generatedDecks]=await Promise.all([getAll(db,'decks'),getAll(db,'generationDecks')]);
      const activeDeckRows=[...generatedDecks.filter(d=>activeGens.has(d.generation)&&(activeIds.size===0||activeIds.has(d.collectionId))),...baseDecks.filter(d=>activeIds.size===0||activeIds.has(d.collectionId))];
      const {decks,idMap}=buildDeckMergePlan(analysis.decks,activeDeckRows);importDecks=decks;
      importNotes=analysis.notes.map(n=>({...n,deckId:idMap.get(n.deckId)||n.deckId}));
      importCards=analysis.cards.map(c=>({...c,deckId:idMap.get(c.deckId)||c.deckId,filteredDeckId:idMap.get(c.filteredDeckId)||c.filteredDeckId}));
    }
    const maps={decks:'generationDecks',notes:'generationNotes',cards:'generationCards',templates:'generationTemplates',reviews:'generationReviews'};
    const items=[...importDecks.map(x=>['decks',x]),...importNotes.map(x=>['notes',x]),...importCards.map(x=>['cards',x]),...analysis.templates.map(x=>['templates',x]),...(analysis.reviews||[]).map(x=>['reviews',x])];
    let completed=0;for(let i=0;i<items.length;i+=200){if(signal?.aborted)throw new DOMException('Importación cancelada','AbortError');const chunk=items.slice(i,i+200),storeNames=[...new Set(chunk.map(x=>maps[x[0]]))],tx=db.transaction(storeNames,'readwrite');
      for(const [logical,value] of chunk){const old=logical==='cards'?oldById.get(value.id):null;let v={...value,generation,collectionId:analysis.sourceKey};if(logical==='notes'&&editedNotes.has(v.id)){replacedNotes.add(v.id);v.contentReplacedAt=repAt;}if(old){if(old.localContentOverride&&replaceEdited){replacedCards.add(v.id);v.contentReplacedAt=repAt;}else if(old.localContentOverride){for(const k of ['frontHtml','backHtml','css','tags','fields','templateId','templateName','cardType','noteType'])if(old[k]!==undefined)v[k]=old[k];v.localContentOverride=true;}for(const k of ['movedDeckId','phase','stepIndex','nominalInterval','frozenInterval','dueAt','dueDay','dueKind','suspended','conflict','introducedDay','introducedAt','lastAnsweredAt','schedulerAlgorithmVersion','calendarConfigVersion','revision','createdAt','firstAnsweredAt','plannedDay','previousPlannedDay','deletedAt','tombstone','buried','buriedUntilDay','monkeyReviewCount','monkeyAgain','monkeyHard','monkeyGood','monkeyLapses','monkeyScoreSum','monkeyHistory','fsrsS','fsrsD','catchUp','leechAck','lastGrade','bienSeguidas'])if(old[k]!==undefined)v[k]=old[k];if(v.movedDeckId)v.deckId=v.movedDeckId;if((old.monkeyReviewCount||0)>0&&old.fsrsS===undefined){delete v.fsrsS;delete v.fsrsD;}v.reviewCount=(v.reviewCount||0)+(old.monkeyReviewCount||0);v.lapses=(v.lapses||0)+(old.monkeyLapses||0);v.reviewFailures=v.lapses;v.totalResponses=(v.sourceReviewCount||0)+(old.monkeyReviewCount||0);v.totalAgain=(v.totalAgain||0)+(old.monkeyAgain||0);v.totalHard=(v.totalHard||0)+(old.monkeyHard||0);v.totalGood=(v.totalGood||0)+(old.monkeyGood||0);v.scoreSum=(v.scoreSum||0)+(old.monkeyScoreSum||0);v.recentHistory=[...(v.recentHistory||[]),...(old.monkeyHistory||[])].sort((a,b)=>(a.answeredAt||0)-(b.answeredAt||0)).slice(-10);v.orphan=false;delete v.orphanedAt;}
        const store=maps[logical];tx.objectStore(store).put({...v,key:`${generation}:${v.id}`});}
      await txComplete(tx);completed+=chunk.length;record.progress=Math.round(completed/items.length*70);record.updatedAt=Date.now();await putOne(db,'imports',record);report({phase:'staging',percent:40+record.progress*.5,message:`Preparando ${completed}/${items.length} elementos…`});}
    // Tarjetas que ya tenías de este mazo y que no vienen en el archivo (p. ej., exportaste solo las 10 nuevas):
    // se conservan tal cual, con su nota, plantilla, mazo e historial. Importar AÑADE y ACTUALIZA; nunca quita (2/12).
    const incomingIds=new Set(importCards.map(c=>c.id)),keepTx=db.transaction('generationCards','readwrite');let orphanCount=0,keptIds=new Set();
    for(const old of oldById.values())if(old.collectionId===analysis.sourceKey&&!incomingIds.has(old.id)&&!old.deletedAt){const kept={...old,generation,key:`${generation}:${old.id}`};delete kept.orphan;delete kept.orphanedAt;keepTx.objectStore('generationCards').put(kept);keptIds.add(old.id);orphanCount++;}await txComplete(keepTx);
    if(keptIds.size){const incoming={generationDecks:new Set(importDecks.map(x=>x.id)),generationNotes:new Set(importNotes.map(x=>x.id)),generationTemplates:new Set(analysis.templates.map(x=>x.id)),generationReviews:new Set((analysis.reviews||[]).map(x=>x.id))};
      const keptDecks=new Set([...oldById.values()].filter(c=>keptIds.has(c.id)).map(c=>c.deckId)),priorDeckRows=(await getAll(db,'generationDecks')).filter(r=>activeGens.has(r.generation)&&r.collectionId===analysis.sourceKey);
      for(let grew=true;grew;){grew=false;for(const r of priorDeckRows)if(keptDecks.has(r.id)&&r.parentId&&!keptDecks.has(r.parentId)){keptDecks.add(r.parentId);grew=true;}}   // solo los mazos que aún tienen tarjetas (y sus padres)
      for(const st of Object.keys(incoming)){const rows=(await getAll(db,st)).filter(r=>activeGens.has(r.generation)&&r.generation!==generation&&(r.collectionId===analysis.sourceKey)&&!incoming[st].has(r.id)&&(st!=='generationReviews'||keptIds.has(r.cardId))&&(st!=='generationDecks'||keptDecks.has(r.id)));
        if(!rows.length)continue;const tx=db.transaction(st,'readwrite');for(const r of rows)tx.objectStore(st).put({...r,generation,key:`${generation}:${r.id}`});await txComplete(tx);}}
    record.counts.added=importCards.filter(c=>!oldById.has(c.id)).length;record.counts.kept=keptIds.size;
    // Distinguish source counts from staged counts: reimports may retain old cards
    // as recoverable orphans, which are intentionally part of the active generation.
    record.counts.stagedCards=importCards.length+orphanCount;record.counts.orphans=orphanCount;record.updatedAt=Date.now();await putOne(db,'imports',record);
    for(const m of analysis.media){if(signal?.aborted)throw new DOMException('Importación cancelada','AbortError');const existed=await getOne(db,'media',m.id);if(!existed){await putMedia(db,{...m,collectionId:analysis.sourceKey,importId});}}
    record.state='VERIFYING';record.progress=85;await putOne(db,'imports',record);report({phase:'verifying',percent:90,message:'Verificando integridad…'});
    const valid=await deGeneracion(db,'generationCards',generation);if(valid.length!==record.counts.stagedCards)throw new Error('La verificación de tarjetas no coincide con el contenido preparado.');
    for(const c of valid)if(!c.noteId)throw new Error(`Tarjeta sin nota: ${c.id}`);
    record.state='READY_TO_ACTIVATE';await putOne(db,'imports',record);
    record.state='ACTIVATING';record.updatedAt=Date.now();await putOne(db,'imports',record);
    await activateImportGeneration(db,record);activated=true;
    // Con replaceEdited, las filas propias (base) dejan de mandar sobre el contenido: se les quita la marca y el contenido viejo.
    if(replacedCards.size||replacedNotes.size){const tx=db.transaction(['cards','notes'],'readwrite'),cs=tx.objectStore('cards'),ns=tx.objectStore('notes');
      for(const id of replacedCards){const r=cs.get(id);r.onsuccess=()=>{const row=r.result;if(!row||!row.localContentOverride)return;for(const k of ['frontHtml','backHtml','css','tags','fields','templateId','templateName','cardType','noteType'])delete row[k];delete row.localContentOverride;row.revision=(row.revision||0)+1;row.contentRevision=(row.contentRevision||0)+1;cs.put(row);};}
      for(const id of replacedNotes){const r=ns.get(id);r.onsuccess=()=>{const row=r.result;if(!row||!row.localContentOverride)return;for(const k of ['fields','tags','modelName','modelId'])delete row[k];delete row.localContentOverride;row.revision=(row.revision||0)+1;row.contentRevision=(row.contentRevision||0)+1;ns.put(row);};}
      await txComplete(tx);}
    // Media cleanup is non-critical after the atomic activation; a cleanup failure must not roll back or misreport a successful import.
    const activeMediaIds=new Set(analysis.media.map(m=>m.id));if(!record.counts.kept)for(const m of await getAll(db,'media'))if(m.collectionId===analysis.sourceKey&&!activeMediaIds.has(m.id))await deleteMedia(db,m.id).catch(()=>{});   // si se han conservado tarjetas, sus imágenes también
    report({phase:'completed',percent:100,message:'Importación completada.'});return {importId,generation,counts:{...analysis.sourceCounts,added:record.counts.added||0,kept:record.counts.kept||0,replaced:replacedCards.size},warnings:analysis.warnings};
  }catch(e){
    if(!activated){
      record.state=e.name==='AbortError'?'CANCELLED':'FAILED';record.errors=[String(e.message||e)];record.updatedAt=Date.now();
      try{await cleanupImportArtifacts(db,record);}catch(cleanupError){record.state='CLEANUP_PENDING';record.errors.push(`Limpieza pendiente para el próximo inicio: ${cleanupError.message||cleanupError}`);}
      await putOne(db,'imports',record).catch(()=>{});
    }
    throw e;
  }
}
const IMPORT_GENERATION_STORES=['generationDecks','generationNotes','generationCards','generationTemplates','generationReviews'];
// Las filas de una generación: su clave es «generación:id».
const deGeneracion=(db,store,g)=>new Promise((si,no)=>{const q=db.transaction(store).objectStore(store).getAll(IDBKeyRange.bound(g+':',g+';'));q.onsuccess=()=>si(q.result);q.onerror=()=>no(q.error);});
async function activateImportGeneration(db,record){
  const [activeGenRow,activeIdsRow,oldDecks]=await Promise.all([getOne(db,'meta','activeGenerationIds'),getOne(db,'meta','activeCollectionIds'),getAll(db,'generationDecks')]);
  const priorSourceGenerations=new Set(oldDecks.filter(d=>d.collectionId===record.sourceKey).map(d=>d.generation));
  const nextGenIds=[...new Set([...(activeGenRow?.value||[]).filter(g=>!priorSourceGenerations.has(g)),record.generation])];
  const nextCollectionIds=[...new Set([...(activeIdsRow?.value||[]),record.sourceKey])];
  const tx=db.transaction(['meta','imports'],'readwrite');
  tx.objectStore('meta').put({key:'activeGenerationIds',value:nextGenIds});tx.objectStore('meta').put({key:'activeCollectionIds',value:nextCollectionIds});tx.objectStore('meta').put({key:'activeGeneration',value:record.generation});
  record.state='COMPLETED';record.progress=100;record.activatedAt=record.activatedAt||Date.now();record.completedAt=Date.now();record.updatedAt=Date.now();tx.objectStore('imports').put(record);await txComplete(tx);
  // Las generaciones anteriores del mismo mazo ya no están activas: todo lo útil (progreso, ediciones, huérfanas)
  // se ha copiado a la nueva. Se borran para que cada reimportación no deje una copia entera más en el móvil.
  for(const g of priorSourceGenerations)if(g!==record.generation)await cleanupStagedGeneration(db,g,IMPORT_GENERATION_STORES).catch(()=>{});
}
async function cleanupImportArtifacts(db,record){
  await cleanupStagedGeneration(db,record.generation,IMPORT_GENERATION_STORES);
  const media=await getAll(db,'media');for(const item of media)if(item.importId===record.id)await deleteMedia(db,item.id);
}
async function verifyStagedImport(db,record){
  if(!Array.isArray(record.mediaIds)||!Number.isInteger(record.counts?.templates))throw new Error('El registro de importación no contiene datos suficientes para una recuperación segura.');
  const [decks,notes,cards,templates,reviews,media]=await Promise.all([...IMPORT_GENERATION_STORES.map(store=>getAll(db,store)),getAll(db,'media')]);
  const filter=rows=>rows.filter(row=>row.generation===record.generation);
  const staged={decks:filter(decks),notes:filter(notes),cards:filter(cards),templates:filter(templates),reviews:filter(reviews)};
  const expected=record.counts||{};
  for(const key of ['decks','notes','reviews'])if(staged[key].length!==Number(expected[key]||0))throw new Error(`La recuperación detectó un número incompleto de ${key}.`);
  const expectedCards=Number(expected.stagedCards??expected.cards??0);if(staged.cards.length!==expectedCards)throw new Error('La recuperación detectó un número incompleto de tarjetas, incluidas las conservadas como huérfanas.');
  if(staged.templates.length!==Number(expected.templates||0))throw new Error('La recuperación detectó plantillas incompletas.');
  const noteIds=new Set(staged.notes.map(x=>x.id));for(const card of staged.cards)if(!noteIds.has(card.noteId))throw new Error(`Tarjeta sin nota durante la recuperación: ${card.id}`);
  const mediaById=new Map(media.map(x=>[x.id,x]));
  for(const id of record.mediaIds||[]){
    const item=mediaById.get(id);if(!item)throw new Error(`Falta un medio requerido durante la recuperación: ${id}`);
    if(item.pending)throw new Error(`El medio ${id} seguía pendiente de escritura al interrumpirse la importación.`);
    if(item.collectionId&&item.collectionId!==record.sourceKey)throw new Error(`El medio ${id} pertenece a otra colección.`);
    if(Number.isFinite(item.size)){
      const blob=await getMedia(db,id);
      if(!blob||blob.size!==item.size)throw new Error(`El medio ${id} no supera la verificación de tamaño.`);
    }
  }
  return true;
}
export async function recoverInterruptedImports(db){
  const records=await getAll(db,'imports'),results=[];
  for(const record of records){
    if(!['STAGING','VERIFYING','READY_TO_ACTIVATE','ACTIVATING','CLEANUP_PENDING'].includes(record.state))continue;
    try{
      if(record.state==='READY_TO_ACTIVATE'||record.state==='ACTIVATING'){
        await verifyStagedImport(db,record);await activateImportGeneration(db,record);results.push({id:record.id,action:'activated'});
      }else{
        await cleanupImportArtifacts(db,record);record.state='CANCELLED';record.errors=[...(record.errors||[]),'La importación se interrumpió antes de estar lista y se ha limpiado de forma segura.'];record.updatedAt=Date.now();await putOne(db,'imports',record);results.push({id:record.id,action:'cleaned'});
      }
    }catch(error){
      try{await cleanupImportArtifacts(db,record);record.state='FAILED';}catch(cleanupError){record.state='CLEANUP_PENDING';record.errors=[...(record.errors||[]),`Limpieza pendiente: ${cleanupError.message||cleanupError}`];}
      record.errors=[...(record.errors||[]),`Recuperación: ${error.message||error}`];record.updatedAt=Date.now();await putOne(db,'imports',record);results.push({id:record.id,action:record.state.toLowerCase(),error:error.message||String(error)});
    }
  }
  return results;
}

function txComplete(tx){return new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Transacción IndexedDB fallida'));});}

async function cleanupStagedGeneration(db,generation,stores){
  return new Promise((resolve,reject)=>{
    const names=[...new Set(stores)],tx=db.transaction(names,'readwrite');
    tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||new Error('No se pudo limpiar la generación temporal.'));
    for(const name of names){const request=tx.objectStore(name).getAll();request.onsuccess=()=>{for(const row of request.result||[])if(row.generation===generation)tx.objectStore(name).delete(row.key);};}
  });
}
