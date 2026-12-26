import {answerCard, createOperationId, classifyCard, taskOriginCategory, localDayKey} from './core.js?v=1';

export const DB_VERSION=4;
const STORES={
  meta:{keyPath:'key'},decks:{keyPath:'id',indexes:[['parentId','parentId'],['sourceId','sourceId'],['order','order']]},
  notes:{keyPath:'id',indexes:[['sourceGuid','sourceGuid'],['deckId','deckId']]},
  cards:{keyPath:'id',indexes:[['deckId','deckId'],['phase','phase'],['dueAt','dueAt'],['dueDay','dueDay'],['sourceCardId','sourceCardId'],['noteId','noteId']]},
  templates:{keyPath:'id'},tags:{keyPath:'id'},media:{keyPath:'id'},reviews:{keyPath:'id',indexes:[['cardId','cardId'],['answeredAt','answeredAt']]},
  daily:{keyPath:'day'},operations:{keyPath:'operationId',indexes:[['sequence','sequence'],['entityId','entityId']]},
  imports:{keyPath:'id',indexes:[['state','state']]},sessions:{keyPath:'id',indexes:[['day','day'],['deckId','deckId']]},
  tasks:{keyPath:'id',indexes:[['sessionId','sessionId'],['status','status'],['dueAt','dueAt']]},
  tombstones:{keyPath:'id'},conflicts:{keyPath:'id'},settings:{keyPath:'key'},searchIndex:{keyPath:'id'},
  generationDecks:{keyPath:'key'},generationNotes:{keyPath:'key'},generationCards:{keyPath:'key'},generationTemplates:{keyPath:'key'},generationTags:{keyPath:'key'},generationReviews:{keyPath:'key'},generationDaily:{keyPath:'key'},generationOperations:{keyPath:'key'},generationTombstones:{keyPath:'key'},generationConflicts:{keyPath:'key'},generationSettings:{keyPath:'key'},generationSessions:{keyPath:'key'},generationTasks:{keyPath:'key'},generationImports:{keyPath:'key'}
};
function req(r){return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||new Error('IndexedDB request failed'));});}
function done(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error||new Error('IndexedDB transaction failed'));});}
export function databaseName(uid){return `monkey_user_${String(uid||'local').replace(/[^a-zA-Z0-9_-]/g,'_')}`;}
export async function openMonkeyDB(uid){
  if(!globalThis.indexedDB)throw new Error('Este navegador no admite IndexedDB.');
  const name=databaseName(uid);
  const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open(name,DB_VERSION);
    r.onupgradeneeded=()=>{const d=r.result;for(const [n,s] of Object.entries(STORES)){let st=d.objectStoreNames.contains(n)?r.transaction.objectStore(n):d.createObjectStore(n,{keyPath:s.keyPath});for(const [ix,key] of (s.indexes||[])){if(!st.indexNames.contains(ix))st.createIndex(ix,key,{unique:false});}}};
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('Cierra otras pestañas de Monkey para actualizar el almacenamiento.'));
  });
  db.onversionchange=()=>db.close();vigilarPaquetes(db);
  const deviceId=await getOrCreateDeviceId();
  const tx=db.transaction(['meta','settings'],'readwrite');
  tx.objectStore('meta').put({key:'schemaVersion',value:DB_VERSION});
  tx.objectStore('meta').put({key:'deviceId',value:deviceId});
  const cfgReq=tx.objectStore('settings').get('config');cfgReq.onsuccess=()=>{if(!cfgReq.result)tx.objectStore('settings').put({key:'config',value:null});};
  await done(tx);
  return db;
}
async function getOrCreateDeviceId(){
  const k='monkey-device-id-v1';let v;try{v=localStorage.getItem(k)}catch{}
  if(!v){v=globalThis.crypto?.randomUUID?.()||`dev-${Date.now()}-${Math.random().toString(36).slice(2)}`;try{localStorage.setItem(k,v)}catch{}}
  return v;
}
export function txPromise(db,stores,mode,fn){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(stores,mode),ctx={tx,store:n=>tx.objectStore(n),request:req};let result;
    try{result=fn(ctx)}catch(e){try{tx.abort()}catch{}reject(e);return;}
    Promise.resolve(result).then(v=>{tx.oncomplete=()=>resolve(v);tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Transacción abortada'));},e=>{try{tx.abort()}catch{}reject(e)});
  });
}
export async function getAll(db,store){return req(db.transaction(store,'readonly').objectStore(store).getAll());}
// Historial de respuestas: solo el último día (para abrir) o entero por tandas, para no parar la pantalla con decenas de miles de filas.
export const repasosDesde=(db,t)=>req(db.transaction('reviews','readonly').objectStore('reviews').index('answeredAt').getAll(IDBKeyRange.lowerBound(t)));
export async function getAllPorTandas(db,store,n=3000){const out=[];let ult;
  for(;;){const st=db.transaction(store,'readonly').objectStore(store),L=await req(st.getAll(ult===undefined?undefined:IDBKeyRange.lowerBound(ult,true),n));for(const x of L)out.push(x);if(L.length<n)return out;ult=L.at(-1)[st.keyPath];}}
// Contenido importado en un solo texto (16/12, 4.23): leerlo de un tirón cuesta la cuarta parte que fila a fila. Es una copia
// derivada en «searchIndex»: el original no se toca, y si la copia falta o no cuadra se lee el original como siempre.
const EMPAQUETADOS=new Set(['generationCards','generationNotes']),paqueteId=n=>'paquete:'+n;
// Cualquier escritura en esos almacenes borra su copia en la misma transacción: nunca puede quedarse vieja.
export function vigilarPaquetes(db){const abrir=db.transaction.bind(db);
  db.transaction=(stores,mode,opts)=>{const lista=[].concat(stores);if(mode==='readwrite'&&lista.includes('tasks'))db.tareasV=(db.tareasV||0)+1;const vigila=mode==='readwrite'&&lista.some(n=>EMPAQUETADOS.has(n));
    const tx=abrir(vigila?[...new Set([...lista,'searchIndex'])]:stores,mode,opts);if(!vigila)return tx;
    const abre=tx.objectStore.bind(tx),vistos=new Map();
    tx.objectStore=n=>{if(vistos.has(n))return vistos.get(n);const st=abre(n);vistos.set(n,st);
      if(EMPAQUETADOS.has(n)){let borrado=false;for(const m of ['put','add','delete','clear']){const f=st[m].bind(st);st[m]=(...a)=>{if(!borrado){borrado=true;abre('searchIndex').delete(paqueteId(n));}return f(...a);};}}
      return st;};
    return tx;};}
// Avisa a las demás pestañas de que se ha escrito, para que no den por buena la colección que tienen en memoria.
export function avisoPestanas(db,alEscribirOtra){if(typeof BroadcastChannel==='undefined')return;const c=new BroadcastChannel(db.name),abrir=db.transaction;c.onmessage=alEscribirOtra;
  db.transaction=(n,modo,o)=>{const tx=abrir(n,modo,o);if(modo==='readwrite')tx.addEventListener('complete',()=>{try{c.postMessage(1);}catch{}});return tx;};
  const cerrar=db.close.bind(db);db.close=()=>{c.close();cerrar();};return c;}
export async function getAllEmpaquetado(db,store){
  const tx=db.transaction([store,'searchIndex'],'readonly'),[n,p]=await Promise.all([req(tx.objectStore(store).count()),req(tx.objectStore('searchIndex').get(paqueteId(store)))]);
  if(p&&p.n===n)try{return JSON.parse(p.texto);}catch{}
  return getAll(db,store);}
// Rehace las copias que falten. Lee y escribe en la misma transacción para que nadie cambie nada en medio.
export async function empaquetar(db){for(const store of EMPAQUETADOS){
  const ve=db.transaction([store,'searchIndex'],'readonly'),[n,p]=await Promise.all([req(ve.objectStore(store).count()),req(ve.objectStore('searchIndex').get(paqueteId(store)))]);
  if(!n||p?.n===n)continue;
  const tx=db.transaction([store,'searchIndex'],'readwrite'),q=tx.objectStore(store).getAll();
  q.onsuccess=()=>tx.objectStore('searchIndex').put({id:paqueteId(store),n:q.result.length,texto:JSON.stringify(q.result)});await done(tx);}}
export async function getOne(db,store,key){return req(db.transaction(store,'readonly').objectStore(store).get(key));}
export async function putOne(db,store,value){const tx=db.transaction(store,'readwrite');tx.objectStore(store).put(value);await done(tx);return value;}
// Cambia solo unos campos, sobre lo que haya guardado (o sobre «fila» si aún no estaba): la copia en memoria puede ir por detrás.
export async function cambiarFila(db,store,fila,cambios){return (await cambiarFilas(db,store,[[fila,cambios]]))[0];}
// Varias a la vez, en una sola transacción: [[fila, cambios], …] → las filas guardadas, en el mismo orden.
export async function cambiarFilas(db,store,lista){const tx=db.transaction(store,'readwrite'),os=tx.objectStore(store),out=[];
  lista.forEach(([fila,cambios],i)=>{const r=os.get(fila.id);r.onsuccess=()=>{const base=r.result||{...fila};out[i]={...base,...cambios,revision:(base.revision||0)+1};os.put(out[i]);};});await done(tx);return out;}
// Guarda una edición entera (tarjetas, notas, plantillas, archivos y su registro) o nada. cartas: [{nueva, cambios}]; si la tarjeta ya estaba
// guardada, solo se cambian sus «cambios» (como cambiarFila). Devuelve id → revisión guardada.
export async function guardarEdicion(db,{cartas=[],notas=[],plantillas=[],medios=[],registros=[]}){
  const tx=db.transaction(['cards','notes','templates','media','operations','meta'],'readwrite'),os=n=>tx.objectStore(n),rev=new Map();
  for(const {nueva,cambios} of cartas){const r=os('cards').get(nueva.id);r.onsuccess=()=>{const f=r.result&&cambios?{...r.result,...cambios,revision:(r.result.revision||0)+1}:nueva;rev.set(nueva.id,f.revision);os('cards').put(f);};}
  try{for(const n of notas)os('notes').put(n);for(const t of plantillas)os('templates').put(t);for(const m of medios)os('media').put(m);}catch(e){tx.abort();throw e;}// sin anularla, las tarjetas sí se guardarían
  const d=os('meta').get('deviceId');d.onsuccess=()=>{const deviceId=d.result?.value||'device',q=os('meta').get('operationSequence');q.onsuccess=()=>{let sequence=q.result?.value||0;
    for(const x of registros)os('operations').put({operationId:createOperationId(deviceId),sequence:++sequence,deviceId,createdAt:Date.now(),...x});if(registros.length)os('meta').put({key:'operationSequence',value:sequence});};};
  await done(tx);return rev;
}
export async function deleteOne(db,store,key){const tx=db.transaction(store,'readwrite');tx.objectStore(store).delete(key);await done(tx);}
export async function getSetting(db,key,fallback){const x=await getOne(db,'settings',key);return x?x.value:fallback;}
export async function setSetting(db,key,value){return putOne(db,'settings',{key,value});}
export async function listDeckTree(db){
  const decks=await getAll(db,'decks');const byParent=new Map();
  for(const d of decks){const k=d.parentId||'';if(!byParent.has(k))byParent.set(k,[]);byParent.get(k).push(d);}
  for(const a of byParent.values())a.sort((x,y)=>(x.order??0)-(y.order??0)||String(x.name).localeCompare(String(y.name),'es'));
  const walk=(parent='',path=[]) => (byParent.get(parent)||[]).map(d=>({...d,path:[...path,d.id],children:walk(d.id,[...path,d.id])}));
  return walk();
}
export async function descendantDeckIds(db,deckId){
  const all=await getAll(db,'decks'),children=new Map();for(const d of all){const p=d.parentId||'';if(!children.has(p))children.set(p,[]);children.get(p).push(d.id);}
  const out=[],stack=[deckId];while(stack.length){const id=stack.pop();out.push(id);for(const x of children.get(id)||[])stack.push(x);}return out;
}
export async function getCardsForDeck(db,deckId,includeChildren=true){
  const ids=includeChildren?await descendantDeckIds(db,deckId):[deckId],set=new Set(ids),all=await getAll(db,'cards');return all.filter(c=>set.has(c.deckId));
}
export async function saveAnswerAtomic(db,{cardId,grade,sessionId,taskId,answeredAt=Date.now(),config={},deviceId,operationId,expectedRevision,largaMal}){
  const opId=operationId||createOperationId(deviceId);
  return new Promise((resolve,reject)=>{
    const stores=['cards','reviews','daily','operations','tasks','sessions','meta','generationDaily'];
    const tx=db.transaction(stores,'readwrite'),cards=tx.objectStore('cards'),ops=tx.objectStore('operations'),reviews=tx.objectStore('reviews'),daily=tx.objectStore('daily'),tasks=tx.objectStore('tasks');
    let result,abortReason=null;
    const opReq=ops.get(opId);
    opReq.onsuccess=()=>{
      if(opReq.result){result={duplicate:true,card:null,operation:opReq.result};return;}
      const cr=cards.get(cardId);cr.onsuccess=()=>{
        const old=cr.result;
        if(!old){abortReason=new Error('La tarjeta ya no está disponible.');tx.abort();return;}
        if(expectedRevision!==undefined&&(old.revision||0)!==expectedRevision){abortReason=new Error('La tarjeta cambió en otra pestaña. Se ha protegido el progreso; vuelve a cargarla.');tx.abort();return;}
        const transition=answerCard(old,grade,answeredAt,config),card=transition.card;
        card.monkeyReviewCount=(old.monkeyReviewCount||0)+1;card.monkeyAgain=(old.monkeyAgain||0)+(grade==='again'?1:0);card.monkeyHard=(old.monkeyHard||0)+(grade==='hard'?1:0);card.monkeyGood=(old.monkeyGood||0)+(grade==='good'?1:0);card.monkeyScoreSum=(old.monkeyScoreSum||0)+(grade==='again'?0:grade==='hard'?.5:1);card.monkeyLapses=(old.monkeyLapses||0)+((old.phase==='review'&&grade==='again')?1:0);card.monkeyHistory=[...(old.monkeyHistory||[]),{grade,score:grade==='again'?0:grade==='hard'?.5:1,answeredAt,operationId:opId,deviceId:deviceId||'device'}].slice(-10);
        card.recentHistory=(card.recentHistory||[]).slice(-10);const last=card.recentHistory.at(-1);
        if(last){last.operationId=opId;last.deviceId=deviceId||'device';}
        if(largaMal!==undefined)card.largaMal=largaMal;   // qué frases se fallaron en una tarjeta larga (larga.js)
        card.revision=(old.revision||0)+1;
        const review={id:opId,operationId:opId,cardId,grade,fromPhase:transition.fromPhase,fromGroup:classifyCard(old),toPhase:transition.toPhase,answeredAt,intervalMs:transition.intervalMs,dueAt:card.dueAt,dueDay:card.dueDay};
        const taskReq=taskId?tasks.get(taskId):null;
        const finish=()=>{
          result={duplicate:false,card,transition,review,operationId:opId};
          cards.put(card);reviews.put(review);
          const day=localDayKey(answeredAt,config.timezone),dr=daily.get(day);
          dr.onsuccess=()=>{const updateDaily=d=>{
            d.responses=(d.responses||0)+1;d.distinctCards=d.distinctCards||[];if(!d.distinctCards.includes(cardId))d.distinctCards.push(cardId);
            d.introducedCardIds=d.introducedCardIds||[];if(d.introducedCardIds.includes(cardId))d.newResponses=(d.newResponses||0)+1;
            if(!d.introducedCardIds.includes(cardId)&&(transition.fromPhase==='review'||(['learning','relearning'].includes(transition.fromPhase)&&old.dueKind==='calendar'))){
              d.longResponses=(d.longResponses||0)+1;d.longDistinctCards=d.longDistinctCards||[];if(!d.longDistinctCards.includes(cardId))d.longDistinctCards.push(cardId);
            }
            daily.put(d);result.daily=d;
          };
          if(dr.result)updateDaily(dr.result);else{
            const gens=tx.objectStore('meta').get('activeGenerationIds');gens.onsuccess=()=>{
              const active=new Set(gens.result?.value||[]),all=tx.objectStore('generationDaily').getAll();all.onsuccess=()=>{
                const prior=all.result.find(x=>active.has(x.generation)&&x.day===day);
                updateDaily(prior||{day,responses:0,distinctCards:[],newIntroduced:0,pending:0});
              };
            };
          }};
          const metaTx=tx.objectStore('meta').get('operationSequence');metaTx.onsuccess=()=>{
            const seq=(metaTx.result?.value||0)+1;tx.objectStore('meta').put({key:'operationSequence',value:seq});
            ops.put({operationId:opId,sequence:seq,sequenceId:seq,deviceId:deviceId||'device',type:'answer',entityType:'card',entityId:cardId,revision:card.revision,createdAt:answeredAt,formatVersion:1,payload:{grade,cardId,answeredAt}});
          };
          if(taskReq?.result){const t=taskReq.result;t.status='done';t.completedAt=answeredAt;t.operationId=opId;tasks.put(t);result.task=t;}
          // Re-entry of a short step is part of the same transaction as the answer.
          // A reload between the answer commit and task creation can therefore never lose it.
          if(sessionId&&transition.intervalMs<86400000&&card.dueDay===day&&card.dueAt>answeredAt){
            const id=`${sessionId}:${card.id}:${card.dueAt}`,nextReq=tasks.get(id);
            nextReq.onsuccess=()=>{if(!nextReq.result)tasks.put(result.vuelve={id,sessionId,cardId:card.id,deckId:card.deckId,originCategory:classifyCard(card),dueAt:card.dueAt,status:'waiting',order:card.dueAt,createdAt:answeredAt,sourceTaskId:taskId||null});};
          }
        };
        if(taskReq)taskReq.onsuccess=finish;else finish();
      };
    };
    tx.oncomplete=()=>resolve(result);
    tx.onerror=tx.onabort=()=>reject(abortReason||tx.error||new Error('No se pudo guardar la respuesta.'));
  });
}
export async function createDailySession(db,{deckId,day=localDayKey(),tasks:taskList=[],capacity=0,theoreticalLoadCost=0}){
  const id=`${day}:${deckId}`;const tx=db.transaction(['sessions','tasks','daily','meta','generationDaily'],'readwrite');
  const session={id,day,deckId,capacity,theoreticalLoadCost,createdAt:Date.now(),status:'active'};tx.objectStore('sessions').put(session);const dr=tx.objectStore('daily').get(day);
  dr.onsuccess=()=>{const update=d=>{d.plannedByDeck=d.plannedByDeck||{};for(const t of taskList){const key=t.deckId||'__unknown__';d.plannedByDeck[key]=(d.plannedByDeck[key]||0)+(Number(t.cost)||1);}d.theoreticalLoadCost=deckId==='__global__'?theoreticalLoadCost:Object.values(d.plannedByDeck).reduce((n,x)=>n+(Number(x)||0),0);d.capacity=Math.max(d.capacity||0,capacity);tx.objectStore('daily').put(d);};
    if(dr.result)update(dr.result);else{const gens=tx.objectStore('meta').get('activeGenerationIds');gens.onsuccess=()=>{const active=new Set(gens.result?.value||[]),all=tx.objectStore('generationDaily').getAll();all.onsuccess=()=>{const prior=all.result.find(x=>active.has(x.generation)&&x.day===day);update(prior||{day,responses:0,distinctCards:[],newIntroduced:0,pending:0});};};}};
  const ts=tx.objectStore('tasks');for(const task of taskList){const status=task.kind==='short'&&task.dueAt>Date.now()?'waiting':'pending';ts.put({...task,sourceTaskId:task.id,id:`${id}:${task.cardId}:${task.dueAt||task.dueDay||'new'}`,sessionId:id,day,status,createdAt:Date.now()});}
  await done(tx);return session;
}
export async function closePriorSessions(db,currentDay){
  const tx=db.transaction(['sessions','tasks'],'readwrite'),sessions=tx.objectStore('sessions').getAll(),tasks=tx.objectStore('tasks').getAll();let a=false,b=false,oldIds=new Set();const finish=()=>{if(!a||!b)return;for(const s of sessions.result)if(s.day<currentDay&&s.status==='active'){s.status='replanned';s.closedAt=Date.now();tx.objectStore('sessions').put(s);oldIds.add(s.id);}const keep=new Set(sessions.result.filter(s=>s.day>=currentDay).map(s=>s.id));/* las listas de días anteriores ya no sirven: se borran para que no se acumulen (2/12) */for(const t of tasks.result)if(!keep.has(t.sessionId))tx.objectStore('tasks').delete(t.id);for(const s of sessions.result)if(s.day<currentDay){if(!oldIds.has(s.id)&&s.status==='active'){s.status='replanned';s.closedAt=Date.now();}tx.objectStore('sessions').put({id:s.id,day:s.day,deckId:s.deckId,status:s.status,closedAt:s.closedAt||Date.now()});}};sessions.onsuccess=()=>{a=true;finish();};tasks.onsuccess=()=>{b=true;finish();};await done(tx);
}
export async function getTasksForSession(db,sessionId){const tx=db.transaction('tasks','readonly'),complete=done(tx),rows=await req(tx.objectStore('tasks').index('sessionId').getAll(sessionId));await complete;return rows;}
export async function getSessionTasks(db,sessionId,deckScope=null){return pendientesDe(await getTasksForSession(db,sessionId),deckScope);}
export function pendientesDe(all,deckScope=null){const allowed=deckScope?new Set(deckScope):null;return all.filter(t=>t.status==='pending'&&(!allowed||allowed.has(t.deckId))).sort((a,b)=>(a.order??0)-(b.order??0)||a.dueAt-b.dueAt);}
export async function addTaskIfMissing(db,sessionId,card,originPhase,dueAt){
  const id=`${sessionId}:${card.id}:${dueAt}`;const old=await getOne(db,'tasks',id);if(old)return old;
  const task={id,sessionId,cardId:card.id,originCategory:originPhase||taskOriginCategory(card),dueAt,status:'pending',order:dueAt,createdAt:Date.now()};await putOne(db,'tasks',task);return task;
}
export async function markIntroducedAtomic(db,cardId,day,deviceId='device'){
  const operationId=createOperationId(deviceId);return new Promise((resolve,reject)=>{const tx=db.transaction(['cards','daily','operations','meta','generationDaily'],'readwrite'),cards=tx.objectStore('cards'),r=cards.get(cardId);let changed=false;
    r.onsuccess=()=>{const c=r.result;if(!c||c.introducedDay)return;changed=true;c.introducedDay=day;c.introducedAt=Date.now();cards.put(c);const dreq=tx.objectStore('daily').get(day);dreq.onsuccess=()=>{const update=d=>{d.newIntroduced=(d.newIntroduced||0)+1;d.introducedCardIds=d.introducedCardIds||[];if(!d.introducedCardIds.includes(cardId))d.introducedCardIds.push(cardId);tx.objectStore('daily').put(d);};if(dreq.result)update(dreq.result);else{const gens=tx.objectStore('meta').get('activeGenerationIds');gens.onsuccess=()=>{const active=new Set(gens.result?.value||[]),all=tx.objectStore('generationDaily').getAll();all.onsuccess=()=>{const prior=all.result.find(x=>active.has(x.generation)&&x.day===day);update(prior||{day,responses:0,distinctCards:[],newIntroduced:0,pending:0});};};}};const m=tx.objectStore('meta').get('operationSequence');m.onsuccess=()=>{const sequence=(m.result?.value||0)+1;tx.objectStore('meta').put({key:'operationSequence',value:sequence});tx.objectStore('operations').put({operationId,sequence,deviceId,type:'introduce',entityType:'card',entityId:cardId,revision:c.revision||0,createdAt:Date.now(),payload:{day}});};};
    tx.oncomplete=()=>resolve(changed);tx.onerror=tx.onabort=()=>reject(tx.error||new Error('No se pudo registrar la introducción de la tarjeta.'));
  });
}
export async function logOperation(db,{type,entityType,entityId,payload={},revision=0,deviceId='device'}){
  const operationId=createOperationId(deviceId);const tx=db.transaction(['operations','meta'],'readwrite');
  const m=await req(tx.objectStore('meta').get('operationSequence'));const sequence=(m?.value||0)+1;
  tx.objectStore('meta').put({key:'operationSequence',value:sequence});tx.objectStore('operations').put({operationId,sequence,deviceId,type,entityType,entityId,revision,createdAt:Date.now(),payload});await done(tx);return operationId;
}
export async function softDelete(db,entityType,id,revision=0,deviceId='device'){
  const operationId=createOperationId(deviceId),now=Date.now(),tx=db.transaction(['tombstones','operations','cards','notes','decks','meta','generationCards','generationNotes','generationDecks'],'readwrite');
  const tomb={id:`${entityType}:${id}`,entityType,entityId:id,operationId,revision:revision+1,deletedAt:now,deviceId,undone:false};tx.objectStore('tombstones').put(tomb);
  const m=tx.objectStore('meta').get('operationSequence');m.onsuccess=()=>{const sequence=(m.result?.value||0)+1;tx.objectStore('meta').put({key:'operationSequence',value:sequence});tx.objectStore('operations').put({operationId,sequence,deviceId,type:'delete',entityType,entityId:id,revision:revision+1,createdAt:now,payload:{}});};
  const base=entityType==='card'?'cards':entityType==='note'?'notes':'decks',gen=entityType==='card'?'generationCards':entityType==='note'?'generationNotes':'generationDecks';
  const r=tx.objectStore(base).get(id);r.onsuccess=()=>{if(r.result){r.result.deletedAt=now;r.result.revision=(r.result.revision||0)+1;tx.objectStore(base).put(r.result);}else{const all=tx.objectStore(gen).getAll();all.onsuccess=()=>{const x=all.result.find(v=>v.id===id);if(x){x.deletedAt=now;x.revision=(x.revision||0)+1;tx.objectStore(base).put(x);}};}};
  await done(tx);return tomb;
}
export async function undoDelete(db,entityType,id,deviceId='device'){
  const operationId=createOperationId(deviceId),now=Date.now(),tx=db.transaction(['tombstones','cards','notes','decks','generationCards','generationNotes','generationDecks','operations','meta'],'readwrite'),key=`${entityType}:${id}`,s=tx.objectStore('tombstones'),r=s.get(key);let restored=false;
  r.onsuccess=()=>{if(!r.result||r.result.undone)return;restored=true;r.result.undone=true;r.result.restoredAt=now;s.put(r.result);const base=entityType==='card'?'cards':entityType==='note'?'notes':'decks',gen=entityType==='card'?'generationCards':entityType==='note'?'generationNotes':'generationDecks',store=tx.objectStore(base),x=store.get(id);x.onsuccess=()=>{const save=item=>{if(item){item.deletedAt=null;item.revision=(item.revision||0)+1;store.put(item);}};if(x.result)save(x.result);else{const all=tx.objectStore(gen).getAll();all.onsuccess=()=>save(all.result.find(v=>v.id===id));}};const m=tx.objectStore('meta').get('operationSequence');m.onsuccess=()=>{const sequence=(m.result?.value||0)+1;tx.objectStore('meta').put({key:'operationSequence',value:sequence});tx.objectStore('operations').put({operationId,sequence,deviceId,type:'restore',entityType,entityId:id,revision:(r.result.revision||0)+1,createdAt:now,payload:{}});};};
  await done(tx);return restored;
}
export async function recordIncident(db,reason,day=localDayKey()){
  const tx=db.transaction(['daily','meta','generationDaily'],'readwrite'),os=tx.objectStore('daily'),r=os.get(day);
  r.onsuccess=()=>{const save=d=>{d.incident=true;d.incidents=[...(d.incidents||[]),{at:Date.now(),reason:String(reason||'technical-error').slice(0,120)}].slice(-20);os.put(d);};
    if(r.result)save(r.result);else{const gens=tx.objectStore('meta').get('activeGenerationIds');gens.onsuccess=()=>{const active=new Set(gens.result?.value||[]),all=tx.objectStore('generationDaily').getAll();all.onsuccess=()=>{const prior=all.result.find(x=>active.has(x.generation)&&x.day===day);save(prior||{day,responses:0,distinctCards:[],newIntroduced:0,pending:0});};};}};
  await done(tx);
}
export async function storageEstimate(){try{return await navigator.storage?.estimate?.()||null}catch{return null}}
export async function requestPersistentStorage(){try{return await navigator.storage?.persist?.()||false}catch{return false}}
async function mediaAccountDirectory(db,create=false){
  const root=await navigator.storage.getDirectory();
  const parent=await root.getDirectoryHandle('monkey-media',{create});
  const account=String(db?.name||'monkey_user_local').replace(/^monkey_user_/,'').replace(/[^a-zA-Z0-9_-]/g,'_')||'local';
  return parent.getDirectoryHandle(account,{create});
}
export async function putMedia(db,{id,blob,mime,name,sha256,collectionId,importId}){
  const canOPFS=!!navigator.storage?.getDirectory;
  if(canOPFS&&blob.size>256*1024){
    let dir=null,handle=null,metadataWritten=false;
    try{
      // Persist a cleanup marker before touching OPFS. If the tab or browser
      // closes during the write, interrupted-import recovery can remove it.
      const pending={id,mime,name,sha256,size:blob.size,storage:'opfs',path:id,collectionId,importId,pending:true};
      await putOne(db,'media',pending);metadataWritten=true;
      dir=await mediaAccountDirectory(db,true);handle=await dir.getFileHandle(id,{create:true});const w=await handle.createWritable();
      await w.write(blob);await w.close();const file=await handle.getFile();
      if(file.size!==blob.size)throw new Error('La verificación del archivo multimedia ha fallado.');
      await putOne(db,'media',{...pending,pending:false});return;
    }catch(error){
      try{if(dir&&handle)await dir.removeEntry(id);}catch(cleanError){if(cleanError?.name!=='NotFoundError')throw cleanError;}
      if(metadataWritten)await deleteOne(db,'media',id).catch(()=>{});
      if(error?.name==='QuotaExceededError')throw error;
    }
  }
  await putOne(db,'media',{id,mime,name,sha256,size:blob.size,storage:'idb',blob,collectionId,importId,pending:false});
}
export async function deleteMedia(db,id){
  const m=await getOne(db,'media',id);if(!m)return;
  if(m.storage==='opfs'){try{const dir=await mediaAccountDirectory(db,false);await dir.removeEntry(m.path);}catch(error){if(error?.name!=='NotFoundError')throw error;}}
  await deleteOne(db,'media',id);
}
export async function getMedia(db,id){
  const m=await getOne(db,'media',id);if(!m)return null;if(m.storage==='idb')return m.blob;
  const dir=await mediaAccountDirectory(db,false),h=await dir.getFileHandle(m.path),f=await h.getFile();
  return new Blob([await f.arrayBuffer()],{type:m.mime||f.type});   // copia en memoria: si la imagen se vuelve a guardar, el archivo ya abierto deja de poder leerse y en la tarjeta salía rota (26/12)
}
export async function withProfileLock(db,name,fn){
  const lockName=`monkey:${db.name}:${name}`;if(globalThis.navigator?.locks?.request)return navigator.locks.request(lockName,{mode:'exclusive'},fn);
  const key=`lock:${name}`,token=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`,now=Date.now(),ttl=30*60*1000;
  const tx=db.transaction('meta','readwrite'),os=tx.objectStore('meta'),old=await req(os.get(key));if(old&&old.expiresAt>now){try{tx.abort()}catch{}throw new Error('Otra pestaña está utilizando esta función. Espera a que termine.');}os.put({key,token,expiresAt:now+ttl});await done(tx);
  const heartbeat=setInterval(()=>{try{const t=db.transaction('meta','readwrite'),s=t.objectStore('meta'),r=s.get(key);r.onsuccess=()=>{if(r.result?.token===token)s.put({key,token,expiresAt:Date.now()+ttl});};t.oncomplete=()=>{};}catch{}},60_000);
  try{return await fn();}finally{clearInterval(heartbeat);const release=db.transaction('meta','readwrite'),s=release.objectStore('meta'),r=s.get(key);r.onsuccess=()=>{if(r.result?.token===token)s.delete(key);};await done(release);}
}
export async function closeMonkeyDB(db){try{db.close()}catch{}}

// Versiones por lotes (2/12): borrar o recuperar un mazo entero en una sola transacción, sin releer el almacén de generación por cada tarjeta.
const BASE_OF={card:'cards',note:'notes',deck:'decks'},GEN_OF={card:'generationCards',note:'generationNotes',deck:'generationDecks'};
function batchTx(db,items,restore,deviceId){
  const now=Date.now(),tx=db.transaction(['tombstones','operations','cards','notes','decks','meta','generationCards','generationNotes','generationDecks'],'readwrite'),genMaps={};
  const genMap=type=>genMaps[type]||(genMaps[type]=new Promise(res=>{const a=tx.objectStore(GEN_OF[type]).getAll();a.onsuccess=()=>res(new Map(a.result.map(v=>[v.id,v])));a.onerror=()=>res(new Map());}));
  const m=tx.objectStore('meta').get('operationSequence');let restored=0;
  m.onsuccess=()=>{let seq=m.result?.value||0;const ts=tx.objectStore('tombstones'),ops=tx.objectStore('operations');
    const finish=()=>tx.objectStore('meta').put({key:'operationSequence',value:seq});
    for(const it of items){const type=it.entityType,base=tx.objectStore(BASE_OF[type]),key=`${type}:${it.id}`;
      const apply=item=>{if(!item)return;if(restore)item.deletedAt=null;else item.deletedAt=now;item.revision=(item.revision||0)+1;item.updatedAt=now;base.put(item);};   // la hora del cambio: con la misma respuesta gana lo más reciente (gana.js)
      const touch=()=>{const g=base.get(it.id);g.onsuccess=()=>{if(g.result)apply(g.result);else genMap(type).then(map=>apply(structuredClone(map.get(it.id))));};};
      const operationId=createOperationId(deviceId);
      if(restore){const t=ts.get(key);t.onsuccess=()=>{if(!t.result||t.result.undone)return;restored++;t.result.undone=true;t.result.restoredAt=now;ts.put(t.result);seq++;ops.put({operationId,sequence:seq,deviceId,type:'restore',entityType:type,entityId:it.id,revision:(t.result.revision||0)+1,createdAt:now,payload:{}});finish();touch();};}
      else{const revision=(it.revision||0)+1;ts.put({id:key,entityType:type,entityId:it.id,operationId,revision,deletedAt:now,deviceId,undone:false});seq++;ops.put({operationId,sequence:seq,deviceId,type:'delete',entityType:type,entityId:it.id,revision,createdAt:now,payload:{}});touch();}}
    finish();};
  return done(tx).then(()=>restored);
}
export function softDeleteMany(db,items,deviceId='device'){return items.length?batchTx(db,items,false,deviceId):Promise.resolve(0);}
export function undoDeleteMany(db,items,deviceId='device'){return items.length?batchTx(db,items,true,deviceId):Promise.resolve(0);}

// Limpieza local (2/12): el registro de operaciones ya no se usa para sincronizar; se guardan solo los últimos 60 días.
export async function pruneOperations(db,maxAgeMs=60*864e5){const limit=Date.now()-maxAgeMs,tx=db.transaction('operations','readwrite');let n=0;const cur=tx.objectStore('operations').openCursor();
  cur.onsuccess=()=>{const c=cur.result;if(!c)return;if((c.value.createdAt||0)<limit){c.delete();n++;}c.continue();};await done(tx);return n;}
