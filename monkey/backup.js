import {getAll,putOne,deleteOne,getOne,putMedia,getMedia,deleteMedia} from './storage.js?v=1798022128';
import {zipStore,readZip,sha256} from './zip-reader.js?v=1798022128';

export const BACKUP_FORMAT='monkey-backup';
export const DATA_STORES=['decks','notes','cards','templates','tags','reviews','daily','operations','tombstones','conflicts','settings','sessions','tasks','imports'];
export const CARD_PROGRESS_FIELDS=['updatedAt','deshechaEn','movedDeckId','phase','stepIndex','nominalInterval','frozenInterval','dueAt','dueDay','dueKind','suspended','orphan','conflict','deletedAt','introducedDay','introducedAt','lastAnsweredAt','schedulerAlgorithmVersion','calendarConfigVersion','revision','plannedDay','previousPlannedDay','buried','buriedUntilDay','sourceReviewCount','monkeyReviewCount','monkeyAgain','monkeyHard','monkeyGood','monkeyLapses','monkeyScoreSum','monkeyHistory','reviewCount','lapses','reviewFailures','totalResponses','totalAgain','totalHard','totalGood','scoreSum','recentHistory','firstAnsweredAt','dueGap','fsrsS','fsrsD','catchUp','catchFrom','leechAck','lastGrade','bienSeguidas','largaMal'];
export const CARD_CONTENT_FIELDS=['frontHtml','backHtml','css','tags','fields','templateId','templateName','cardType','noteType'];
export function mergeActiveRows(base,generated,{activeGens=new Set(),activeIds=new Set(),keyField='id',store='cards'}={}){
  const map=new Map();
  for(const row of generated){if(!activeGens.has(row.generation))continue;if(activeIds.size&&row.collectionId&&!activeIds.has(row.collectionId))continue;map.set(row[keyField],row);}
  for(const row of base){if(activeIds.size&&row.collectionId&&!activeIds.has(row.collectionId))continue;const key=row[keyField],prior=map.get(key);if(!prior){map.set(key,row);continue;}
    if(store==='cards'){
      const merged={...prior};for(const field of CARD_PROGRESS_FIELDS)if(row[field]!==undefined)merged[field]=row[field];if(merged.movedDeckId)merged.deckId=merged.movedDeckId;
      if(row.localContentOverride){for(const field of CARD_CONTENT_FIELDS)if(row[field]!==undefined)merged[field]=row[field];merged.localContentOverride=true;}
      if(row.deletedAt)merged.deletedAt=row.deletedAt;else if(row.deletedAt===null)delete merged.deletedAt;map.set(key,merged);
    }else if(store==='daily')map.set(key,{...prior,...row,plannedByDeck:row.plannedByDeck||prior.plannedByDeck});
    else if(store==='notes'){
      const merged={...prior};if(row.revision!==undefined)merged.revision=row.revision;
      if(row.deletedAt)merged.deletedAt=row.deletedAt;else if(row.deletedAt===null)delete merged.deletedAt;
      if(row.localContentOverride){for(const field of ['fields','tags','modelName','modelId','deckId','deckIds'])if(row[field]!==undefined)merged[field]=row[field];merged.localContentOverride=true;}
      map.set(key,merged);
    }else if(store==='decks'){
      const merged={...prior};if(row.revision!==undefined)merged.revision=row.revision;
      if(row.deletedAt)merged.deletedAt=row.deletedAt;else if(row.deletedAt===null)delete merged.deletedAt;
      if(row.localContentOverride){for(const field of ['name','fullName','parentId','order','newLimit','extOf','extOn'])if(row[field]!==undefined)merged[field]=row[field];merged.localContentOverride=true;}
      map.set(key,merged);
    }else if(store==='templates'){
      const merged={...prior};if(row.revision!==undefined)merged.revision=row.revision;if(row.contentRevision!==undefined)merged.contentRevision=row.contentRevision;
      if(row.localContentOverride){for(const field of ['qfmt','afmt','css','templateName','modelType'])if(row[field]!==undefined)merged[field]=row[field];merged.localContentOverride=true;}
      map.set(key,merged);
    }else map.set(key,{...prior,...row});
  }
  return [...map.values()];
}
export function namespaceBackupData(data,collectionId,namespace){
  const mapRows=(name,field='id')=>new Map((data[name]||[]).map(row=>[row[field],`${namespace}_${String(row[field]).replace(/[^a-zA-Z0-9._-]/g,'_')}`]));
  const ids={decks:mapRows('decks'),notes:mapRows('notes'),cards:mapRows('cards'),templates:mapRows('templates'),tags:mapRows('tags'),reviews:mapRows('reviews'),operations:mapRows('operations','operationId'),tombstones:mapRows('tombstones'),conflicts:mapRows('conflicts'),imports:mapRows('imports'),tasks:mapRows('tasks'),sessions:mapRows('sessions')};
  const out={};for(const name of DATA_STORES)out[name]=(data[name]||[]).map(row=>({...row,collectionId}));
  out.decks=out.decks.map(x=>({...x,id:ids.decks.get(x.id),parentId:ids.decks.get(x.parentId)||x.parentId}));
  out.notes=out.notes.map(x=>({...x,id:ids.notes.get(x.id),deckId:ids.decks.get(x.deckId)||x.deckId}));
  out.templates=out.templates.map(x=>({...x,id:ids.templates.get(x.id)}));
  out.cards=out.cards.map(x=>({...x,id:ids.cards.get(x.id),noteId:ids.notes.get(x.noteId)||x.noteId,deckId:ids.decks.get(x.deckId)||x.deckId,filteredDeckId:ids.decks.get(x.filteredDeckId)||x.filteredDeckId,templateId:ids.templates.get(x.templateId)||x.templateId}));
  out.reviews=out.reviews.map(x=>({...x,id:ids.reviews.get(x.id),operationId:x.operationId?ids.operations.get(x.operationId)||`${namespace}_${x.operationId}`:x.operationId,cardId:ids.cards.get(x.cardId)||x.cardId}));
  out.operations=out.operations.map(x=>({...x,operationId:ids.operations.get(x.operationId),entityId:({card:ids.cards,note:ids.notes,deck:ids.decks})[x.entityType]?.get(x.entityId)||x.entityId}));
  out.tombstones=out.tombstones.map(x=>{const entityId=({card:ids.cards,note:ids.notes,deck:ids.decks})[x.entityType]?.get(x.entityId)||x.entityId;return {...x,id:`${x.entityType}:${entityId}`,entityId};});
  out.conflicts=out.conflicts.map(x=>({...x,id:ids.conflicts.get(x.id),entityId:({card:ids.cards,note:ids.notes,deck:ids.decks})[x.entityType]?.get(x.entityId)||x.entityId}));
  out.tags=out.tags.map(x=>({...x,id:ids.tags.get(x.id)}));
  out.imports=out.imports.map(x=>({...x,id:ids.imports.get(x.id)}));
  out.sessions=out.sessions.map(x=>({...x,id:ids.sessions.get(x.id),deckId:ids.decks.get(x.deckId)||x.deckId}));
  out.tasks=out.tasks.map(x=>({...x,id:ids.tasks.get(x.id),cardId:ids.cards.get(x.cardId)||x.cardId,deckId:ids.decks.get(x.deckId)||x.deckId,sessionId:ids.sessions.get(x.sessionId)||x.sessionId}));
  return out;
}

export async function exportMonkeyBackup(db,{includeMedia=true,conPlataforma=false}={}){
  const generationMap={decks:'generationDecks',notes:'generationNotes',cards:'generationCards',templates:'generationTemplates',tags:'generationTags',reviews:'generationReviews',daily:'generationDaily',operations:'generationOperations',tombstones:'generationTombstones',conflicts:'generationConflicts',settings:'generationSettings',sessions:'generationSessions',tasks:'generationTasks',imports:'generationImports'};
  const keyFields={decks:'id',notes:'id',cards:'id',templates:'id',tags:'id',reviews:'id',daily:'day',operations:'operationId',tombstones:'id',conflicts:'id',settings:'key',sessions:'id',tasks:'id',imports:'id'};
  const stores=[...new Set([...DATA_STORES,...Object.values(generationMap),'meta','media'])],tx=db.transaction(stores,'readonly'),complete=txDone(tx),requests={};for(const name of stores)requests[name]=request(tx.objectStore(name).getAll());const snapshots=Object.fromEntries(await Promise.all(stores.map(async name=>[name,await requests[name]])));await complete;
  // El contenido de los mazos de la plataforma no sale en la copia: solo su progreso. Pedro sí lo lleva (de su copia se pasan sus cambios al temario).
  const propios=new Set(conPlataforma?[]:Object.keys(snapshots.settings.find(x=>x.key==='plataforma')?.value||{}));
  const activeIds=new Set(snapshots.meta.find(x=>x.key==='activeCollectionIds')?.value||[]),activeGens=new Set(snapshots.meta.find(x=>x.key==='activeGenerationIds')?.value||[]),entries=[],manifest={format:BACKUP_FORMAT,version:2,createdAt:Date.now(),deviceId:(await getOne(db,'meta','deviceId'))?.value||null,stores:{},checksums:{},media:[]};
  for(const name of DATA_STORES){let rows=snapshots[name]||[];const genStore=generationMap[name];if(genStore)rows=mergeActiveRows(rows,snapshots[genStore]||[],{activeGens,activeIds,keyField:keyFields[name],store:name});if(propios.size&&name==='cards')rows=rows.map(c=>propios.has(c.collectionId)?{...c,frontHtml:'',backHtml:'',fields:{},sinTexto:true}:c);if(propios.size&&name==='notes')rows=rows.map(n=>propios.has(n.collectionId)?{...n,fields:{}}:n);const bytes=new TextEncoder().encode(JSON.stringify(rows));entries.push([`data/${name}.json`,bytes]);manifest.stores[name]=rows.length;manifest.checksums[`data/${name}.json`]=await sha256(bytes);}
  if(includeMedia){const media=(snapshots.media||[]).filter(m=>activeIds.size===0||activeIds.has(m.collectionId)||m.collectionId==='mias').filter(m=>!propios.has(m.collectionId));for(const m of media){let bytes;try{const blob=await getMedia(db,m.id);if(!blob)continue;bytes=new Uint8Array(await blob.arrayBuffer());}catch(e){if(e?.name!=='NotFoundError')throw e;manifest.perdidas=(manifest.perdidas||0)+1;continue;}   // su archivo ya no está en el disco: no se puede copiar y no debe parar la copia (18/12)
    const path=`media/${await sha256(new TextEncoder().encode(String(m.id)))}`;entries.push([path,bytes]);manifest.media.push({id:m.id,name:m.name,mime:m.mime,size:bytes.length,sha256:await sha256(bytes),path});}}
  const manifestBytes=new TextEncoder().encode(JSON.stringify(manifest));entries.unshift(['manifest.json',manifestBytes]);return zipStore(entries);
}
export async function inspectMonkeyBackup(file){
  const zip=await readZip(file,{maxEntries:150000,maxTotalSize:2*1024**3,maxEntrySize:512*1024**2});const mb=await zip.get('manifest.json');if(!mb)throw new Error('La copia no contiene manifest.json.');
  const manifest=JSON.parse(new TextDecoder().decode(mb));if(manifest.format!==BACKUP_FORMAT||![1,2].includes(manifest.version))throw new Error('Versión de copia Monkey no compatible.');if(!manifest.stores||!manifest.checksums||!Array.isArray(manifest.media))throw new Error('El manifiesto de la copia está incompleto.');
  const legacyOptional=new Set(['sessions','tasks','imports']);for(const name of DATA_STORES){const path=`data/${name}.json`;if(manifest.version===1&&legacyOptional.has(name)&&!manifest.checksums[path])continue;if(!manifest.checksums[path]||!Number.isInteger(manifest.stores[name]))throw new Error(`El manifiesto no incluye integridad para ${name}.`);const b=await zip.get(path);if(!b||await sha256(b)!==manifest.checksums[path])throw new Error(`Hash incorrecto o archivo ausente: ${path}`);const rows=JSON.parse(new TextDecoder().decode(b));if(!Array.isArray(rows)||rows.length!==manifest.stores[name])throw new Error(`Recuento de registros incorrecto en ${name}.`);}
  let mediaTotal=0;for(const m of manifest.media){if(!m||typeof m.id!=='string'||typeof m.name!=='string'||m.name.includes('/')||m.name.includes('\\')||m.name.includes('..')||typeof m.path!=='string'||!m.path.startsWith('media/')||m.path.split('/').some(part=>!part||part==='.'||part==='..')||!Number.isInteger(m.size)||m.size<0||m.size>512*1024**2)throw new Error('Metadatos multimedia no válidos.');const b=await zip.get(m.path);if(!b||b.length!==m.size||await sha256(b)!==m.sha256)throw new Error(`Archivo multimedia alterado: ${m.name||m.id}`);mediaTotal+=b.length;if(mediaTotal>2*1024**3)throw new Error('Los medios de la copia superan el límite permitido.');}
  const data={};for(const name of DATA_STORES){const b=await zip.get(`data/${name}.json`);data[name]=b?JSON.parse(new TextDecoder().decode(b)):[];const keyFields={decks:'id',notes:'id',cards:'id',templates:'id',tags:'id',reviews:'id',daily:'day',operations:'operationId',tombstones:'id',conflicts:'id',settings:'key',sessions:'id',tasks:'id',imports:'id'};const seen=new Set();for(const row of data[name]){if(!row||typeof row!=='object'||Array.isArray(row)||row[keyFields[name]]===undefined||row[keyFields[name]]===null)throw new Error(`Registro inválido en ${name}.`);const key=String(row[keyFields[name]]);if(seen.has(key))throw new Error(`Identificador duplicado en ${name}: ${key}`);seen.add(key);}}
  return {manifest,data,zip};
}
export async function restoreMonkeyBackup(db,file,{mode='new',onProgress=()=>{}}={}){
  if(!['new','replace'].includes(mode))throw new Error('La combinación automática de copias todavía no está disponible. Se conserva la copia y no se modifica la colección actual.');
  const inspected=await inspectMonkeyBackup(file),generation=`restore-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,collectionId=`${generation}`,createdMedia=[];
  const data=mode==='new'?namespaceBackupData(inspected.data,collectionId,generation):Object.fromEntries(DATA_STORES.map(name=>[name,(inspected.data[name]||[]).map(row=>({...row,collectionId}))]));
  // Daily totals, settings and live session queues belong to the receiving profile, not to an added collection.
  if(mode==='new')for(const name of ['daily','settings','sessions','tasks','imports'])data[name]=[];
  const progress=(value)=>{try{onProgress(value)}catch{}};
  progress({phase:'verifying',percent:25});
  const generationMap={decks:'generationDecks',notes:'generationNotes',cards:'generationCards',templates:'generationTemplates',tags:'generationTags',reviews:'generationReviews',daily:'generationDaily',operations:'generationOperations',tombstones:'generationTombstones',conflicts:'generationConflicts',settings:'generationSettings',sessions:'generationSessions',tasks:'generationTasks',imports:'generationImports'};
  const keyFields={decks:'id',notes:'id',cards:'id',templates:'id',tags:'id',reviews:'id',daily:'day',operations:'operationId',tombstones:'id',conflicts:'id',settings:'key',sessions:'id',tasks:'id',imports:'id'};
  try{
    // Write a complete generation while the currently active collection remains untouched.
    let completed=0;for(const store of DATA_STORES){const target=generationMap[store];for(let i=0;i<data[store].length;i+=250){const chunk=data[store].slice(i,i+250),tx=db.transaction(target,'readwrite'),os=tx.objectStore(target);for(const row of chunk){const value={...row,generation,key:`${generation}:${row[keyFields[store]]}`};os.put(value);}await txDone(tx);completed+=chunk.length;}progress({phase:'staging',percent:25+Math.round(45*(completed/Math.max(1,DATA_STORES.reduce((n,k)=>n+data[k].length,0)))),message:`Preparando ${store}…`});}
    for(const m of inspected.manifest.media||[]){const bytes=await inspected.zip.get(m.path),restoredId=`${generation}_${await sha256(new TextEncoder().encode(String(m.id)))}`;await putMedia(db,{id:restoredId,name:m.name,mime:m.mime,sha256:m.sha256,collectionId,blob:new Blob([bytes],{type:m.mime})});createdMedia.push(restoredId);const check=await getMedia(db,restoredId);if(!check||check.size!==m.size)throw new Error(`No se ha podido verificar el medio restaurado: ${m.name}`);}
    const [allCards,activeCollections,activeGenerations,previousMedia]=await Promise.all([getAll(db,'generationCards'),getOne(db,'meta','activeCollectionIds'),getOne(db,'meta','activeGenerationIds'),mode==='replace'?getAll(db,'media'):Promise.resolve([])]);
    const restored=allCards.filter(x=>x.generation===generation&&x.collectionId===collectionId);if(restored.length!==data.cards.length)throw new Error('La verificación de tarjetas restauradas ha fallado.');
    const currentDaySession=(data.sessions||[]).find(x=>x.deckId==='__global__'&&x.day);
    // All reads are completed before opening the activation transaction; IndexedDB transactions may auto-close across awaits.
    const [existingCurrentSession,sequenceRow]=await Promise.all([currentDaySession?getOne(db,'sessions',currentDaySession.id):null,getOne(db,'meta','operationSequence')]);
    const importedSequence=(data.operations||[]).reduce((n,x)=>Math.max(n,Number(x.sequence)||0),0);
    const nextSequence=mode==='replace'?importedSequence:Math.max(Number(sequenceRow?.value)||0,importedSequence);
    const activationStores=['meta','imports','sessions','tasks','settings','daily','reviews','operations','tombstones','conflicts','tags','decks','notes','cards','templates'];
    const tx=db.transaction(activationStores,'readwrite');
    const baseNames=['sessions','tasks','settings','daily','reviews','operations','tombstones','conflicts','tags','imports','decks','notes','cards','templates'];
    if(mode==='replace'){
      for(const name of baseNames)tx.objectStore(name).clear();
      for(const name of baseNames)for(const x of data[name]||[])tx.objectStore(name).put(x);
      tx.objectStore('meta').put({key:'operationSequence',value:nextSequence});
    }else{
      tx.objectStore('meta').put({key:'operationSequence',value:nextSequence});
      if(currentDaySession&&!existingCurrentSession){tx.objectStore('sessions').put(currentDaySession);for(const task of data.tasks||[])if(task.sessionId===currentDaySession.id)tx.objectStore('tasks').put(task);}
    }
    tx.objectStore('meta').put({key:'activeCollectionIds',value:mode==='replace'?[collectionId]:Array.from(new Set([...(activeCollections?.value||[]),collectionId]))});
    tx.objectStore('meta').put({key:'activeGenerationIds',value:mode==='replace'?[generation]:Array.from(new Set([...(activeGenerations?.value||[]),generation]))});
    tx.objectStore('meta').put({key:'activeGeneration',value:generation});
    tx.objectStore('imports').put({id:generation,state:'COMPLETED',type:'restore',createdAt:Date.now(),completedAt:Date.now(),collectionId});
    await txDone(tx);
    // Replace mode only removes old account media after the new generation is active.
    if(mode==='replace'){const keep=new Set(createdMedia);for(const item of previousMedia)if(!keep.has(item.id))await deleteMedia(db,item.id).catch(()=>{});}
    progress({phase:'completed',percent:100});return {manifest:inspected.manifest,restoredCards:restored.length,collectionId,mode};
  }catch(e){
    // Remove only rows and media written by this failed restore. Previous records are untouched.
    await Promise.all(createdMedia.map(id=>deleteMedia(db,id).catch(()=>{})));
    for(const store of DATA_STORES){const target=generationMap[store],tx=db.transaction(target,'readwrite'),os=tx.objectStore(target),all=await request(os.getAll());for(const row of all)if(row.generation===generation)os.delete(row.key);await txDone(tx);}
    throw e;
  }
}

function txDone(tx){return new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Transacción fallida'));});}
function request(r){return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
