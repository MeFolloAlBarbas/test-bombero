// Sincronización de Monkey entre dispositivos (2/12).
//
// Qué viaja: solo el estado de estudio de cada tarjeta (fase, intervalo, vencimiento, contadores y las 10 últimas respuestas),
// los mazos, la configuración, el resumen de cada día y el contenido de las tarjetas creadas o editadas en Monkey.
// Qué NO viaja: el contenido de los mazos importados (cada dispositivo importa el mismo .apkg una vez) ni las imágenes.
//
// Cómo se guarda en Firestore (dentro de monkey/{pid}, que solo puede leer y escribir esa persona):
//   log/{id}   → un documento por envío con lo que ha cambiado (escribir cuesta 1 escritura, da igual cuántas tarjetas lleve).
//   snap/{i}   → una foto completa del estado, en trozos de ≤ 1.200 tarjetas (~300 KB).
//   monkey/{pid} → { snapT, upTo, chunks }: cuándo se hizo la última foto y hasta qué envío incluye.
// Cuando hay más de 25 envíos acumulados, el dispositivo que lo detecta hace una foto nueva y borra los envíos que ya incluye:
// así lo guardado no crece con el tiempo (≈ 250 bytes por tarjeta y persona, más ≤ 25 envíos pequeños).
//
// Gasto aproximado por persona y día de estudio (cuota gratuita: 20.000 escrituras y 50.000 lecturas al día):
//   escrituras: 1 por envío (como mucho uno cada 3 min mientras estudias + uno al salir) → ~10–20;
//   lecturas: 1 por cada envío nuevo que recibe cada dispositivo abierto + 2–3 al abrir Monkey → ~20–40.
//   Con 100 personas usando Monkey a diario: ~2.000 escrituras (10 %) y ~4.000 lecturas (8 %).

import {getAll,getOne,putOne,softDeleteMany,undoDeleteMany} from './storage.js?v=1796216330';

// Nombres cortos para que cada tarjeta ocupe poco (~150–250 bytes estudiada; las nuevas sin tocar no se suben).
const SHORT={phase:'p',stepIndex:'si',nominalInterval:'ni',frozenInterval:'fi',dueAt:'da',dueDay:'dd',dueKind:'dk',dueGap:'dg',suspended:'su',introducedDay:'iy',introducedAt:'ia',
  lastAnsweredAt:'la',firstAnsweredAt:'fa',lastGrade:'lg',schedulerAlgorithmVersion:'av',buried:'bu',buriedUntilDay:'bd',sourceReviewCount:'sr',monkeyReviewCount:'mr',monkeyAgain:'ma',
  monkeyHard:'mh',monkeyGood:'mg',monkeyLapses:'ml',monkeyScoreSum:'ms',reviewCount:'rc',lapses:'lp',reviewFailures:'rf',totalResponses:'tr',totalAgain:'ta',totalHard:'th',totalGood:'tg',scoreSum:'ss'};
const CARD_KEYS=Object.keys(SHORT),LONG=Object.fromEntries(Object.entries(SHORT).map(([k,v])=>[v,k]));
// Valores de una tarjeta nueva sin estudiar: no se envían (si falta un campo, vale esto).
const DEFAULTS={phase:'new',nominalInterval:0,dueAt:0,dueKind:'new',sourceReviewCount:0,monkeyReviewCount:0,monkeyAgain:0,monkeyHard:0,monkeyGood:0,monkeyLapses:0,monkeyScoreSum:0,reviewCount:0,lapses:0,reviewFailures:0,totalResponses:0,totalAgain:0,totalHard:0,totalGood:0,scoreSum:0};
const LOCAL_ONLY=new Set(['revision','plannedDay','previousPlannedDay','planDateChangedAt','monkeyHistory','orphan','conflict','generation','key','deckPath','deckName','recentHistory']);
const SETTINGS_KEYS=['week','globalNewLimit','minimumNewWithBacklog','cardTheme','timezone','calendarConfigVersion','calendarMode'];
const THROTTLE_MS=3*60_000,MAX_LOG=25,MAX_ENTRY=1500,MAX_BYTES=700_000,DAILY_DAYS=90;
// Reparte [clave, valor] en grupos que quepan holgados en un documento de Firestore (límite 1 MiB).
export function splitBySize(pairs,maxBytes=MAX_BYTES){const out=[];let cur=[],size=0;for(const p of pairs){const n=JSON.stringify(p).length;if(cur.length&&size+n>maxBytes){out.push(cur);cur=[];size=0;}cur.push(p);size+=n;}if(cur.length)out.push(cur);return out;}

export function hash(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
const GRADE={a:'again',h:'hard',g:'good'},SCORE={again:0,hard:.5,good:1};
export function packHistory(list){return (list||[]).slice(-10).map(x=>(x.grade||'good')[0]+Math.round(x.answeredAt||0).toString(36)).join(',');}
export function unpackHistory(s){if(!s)return [];return s.split(',').filter(Boolean).map(x=>{const grade=GRADE[x[0]]||'good';return {grade,score:SCORE[grade],answeredAt:parseInt(x.slice(1),36)||0};});}
const clean=o=>{const out={};for(const [k,v] of Object.entries(o))if(v!==undefined&&v!==null&&v!==false&&v!=='')out[k]=v;return out;};

// Estado compacto (lo que se sube) de cada cosa.
export function cardState(c){const s={};for(const k of CARD_KEYS){const v=c[k];if(v===undefined||v===null||v===false||v===''||DEFAULTS[k]===v)continue;s[SHORT[k]]=v;}const h=packHistory(c.recentHistory);if(h)s.h=h;if(c.deletedAt)s.del=c.deletedAt;
  if(!c.generation||c.localContentOverride){const x={};for(const [k,v] of Object.entries(c))if(!CARD_KEYS.includes(k)&&!LOCAL_ONLY.has(k)&&k!=='deletedAt'&&k!=='id')x[k]=v;s.x=clean(x);}return s;}
export function expandCard(s){const e={};for(const [k,v] of Object.entries(s||{}))if(LONG[k])e[LONG[k]]=v;return e;}
const isPlainNew=s=>!Object.keys(s).length;
export function deckState(d){const x={};for(const [k,v] of Object.entries(d))if(!['children','revision','generation','key','id'].includes(k))x[k]=v;return clean(x);}
export function noteState(n){const x={};for(const [k,v] of Object.entries(n))if(!['revision','generation','key','id'].includes(k))x[k]=v;return clean(x);}
export function settingsState(s){const o={};for(const k of SETTINGS_KEYS)o[k]=s[k];return clean(o);}
const needsNote=n=>!n.generation||n.localContentOverride;

// Aplica el estado remoto a una tarjeta local (devuelve la tarjeta nueva o null si no existe aquí y no trae contenido).
export function applyCardState(local,s,id){if(!local&&!s.x)return null;const c={...(local||{}),...(local?{}:s.x),id},e=expandCard(s);
  if(local&&s.x)Object.assign(c,s.x);for(const k of CARD_KEYS){if(k in e)c[k]=e[k];else if(k in DEFAULTS)c[k]=DEFAULTS[k];else delete c[k];}
  c.recentHistory=unpackHistory(s.h);if(s.del)c.deletedAt=s.del;else delete c.deletedAt;c.revision=(local?.revision||0)+1;return c;}
// ¿Gana lo remoto? Si aquí no ha cambiado nada desde la última sincronización, sí. Si las dos han cambiado, gana la respuesta más reciente.
export function remoteWins({localChanged,localCard,remote,storedM}){if((remote.m||0)<(storedM||0))return false;if(!localChanged)return true;
  const la=localCard?.lastAnsweredAt||0,ra=remote.s?.la||0;if(ra!==la)return ra>la;return (remote.m||0)>(localCard?.updatedAt||0);}

export function createSync({getDb,ctx,deviceId,getCache,reload,onRemote,onStatus=()=>{}}){
  const {fs,db:fdb,pid}=ctx;const base=fs.doc(fdb,'monkey',pid),logCol=fs.collection(fdb,'monkey',pid,'log'),snapCol=fs.collection(fdb,'monkey',pid,'snap');
  let meta=null,unsub=null,timer=null,lastFlush=0,flushing=null,pulling=null,stopped=false,logCount=0;
  const db=()=>getDb();
  async function loadMeta(){meta=(await getOne(db(),'settings','syncMeta'))?.value||{lastT:0,seen:[],h:{},m:{}};meta.h=meta.h||{};meta.m=meta.m||{};meta.seen=meta.seen||[];return meta;}
  const saveMeta=()=>putOne(db(),'settings',{key:'syncMeta',value:meta});

  // Todo lo que hay ahora en este dispositivo, en forma compacta: {clave: estado}.
  function localStates(){const cache=getCache(),out={};
    for(const c of cache.cards){const st=cardState(c);if(!isPlainNew(st))out['c:'+c.id]=st;}
    for(const d of cache.decks)out['d:'+d.id]=deckState(d);
    for(const n of cache.notes)if(needsNote(n))out['n:'+n.id]=noteState(n);
    out['s:config']=settingsState(cache.settings);
    const since=new Date(Date.now()-DAILY_DAYS*864e5).toISOString().slice(0,10);
    for(const d of cache.daily)if(d.day>=since&&!d.remote)out[`y:${d.day}:${deviceId}`]=clean({r:d.responses,n:d.newIntroduced,l:d.longResponses});
    return out;}
  function changedStates(){const all=localStates(),changed={};for(const [k,s] of Object.entries(all)){const h=hash(JSON.stringify(s));if(meta.h[k]!==h)changed[k]=s;}
    // Una tarjeta que vuelve a «nueva» (p. ej., al deshacer su primera respuesta) ya no aparece arriba: se envía vacía.
    const plain=hash('{}');for(const k of Object.keys(meta.h))if(k.startsWith('c:')&&!(k in all)&&meta.h[k]!==plain)changed[k]={};return changed;}

  // Enviar lo que ha cambiado (un documento por envío).
  async function flush(force=false){if(stopped)return;if(flushing)return flushing;if(!force&&Date.now()-lastFlush<THROTTLE_MS){schedule();return;}
    flushing=(async()=>{try{await pulling;const changed=changedStates(),keys=Object.keys(changed);if(!keys.length)return;
      if(!meta.snapT&&!(await fs.getDoc(base)).exists()){await compact();return;}            // primera vez: se sube una foto completa
      if(keys.length>MAX_ENTRY){await compact();return;}
      const now=Date.now(),parts=splitBySize(keys.map(k=>[k,{s:changed[k],m:now}]));
      for(const part of parts)await fs.setDoc(fs.doc(logCol),{dev:deviceId,t:fs.serverTimestamp(),e:Object.fromEntries(part)});logCount+=parts.length;for(const k of keys){meta.h[k]=hash(JSON.stringify(changed[k]));meta.m[k]=now;}lastFlush=now;await saveMeta();onStatus('ok');
    }catch(e){console.warn('[Monkey] sincronización (envío):',e);onStatus('error',e);schedule(60_000);}finally{flushing=null;}})();return flushing;}
  function schedule(ms){if(stopped)return;clearTimeout(timer);timer=setTimeout(()=>flush(true),ms??Math.max(5_000,THROTTLE_MS-(Date.now()-lastFlush)));}

  // Aplicar estados remotos con la regla de «gana lo más reciente».
  async function applyEntries(entries){const cache=getCache(),current=localStates(),cardsById=new Map(cache.cards.map(c=>[c.id,c]));
    const putCards=[],putDecks=[],putNotes=[],del=[],undel=[],pending=(await getOne(db(),'settings','syncPending'))?.value||{};let settings=null,daily={},touched=new Set();const applied={};
    for(const [k,r] of Object.entries(entries)){const localChanged=current[k]&&hash(JSON.stringify(current[k]))!==meta.h[k];const [type,...rest]=k.split(':'),id=rest.join(':');
      if(type==='c'){const local=cardsById.get(id);if(!remoteWins({localChanged,localCard:local,remote:r,storedM:meta.m[k]}))continue;const next=applyCardState(local,r.s,id);
        if(!next){pending[id]=r;continue;}if(local&&!!local.deletedAt!==!!r.s.del)(r.s.del?del:undel).push({entityType:'card',id});putCards.push(next);touched.add(id);}
      else if(type==='d'){if(!remoteWins({localChanged,remote:r,storedM:meta.m[k]}))continue;const local=cache.decks.find(d=>d.id===id);if(local&&!!local.deletedAt!==!!r.s.deletedAt)(r.s.deletedAt?del:undel).push({entityType:'deck',id});const nd={...(local||{}),...r.s,id,localContentOverride:true,revision:(local?.revision||0)+1};if(!r.s.deletedAt)delete nd.deletedAt;for(const f of ['parentId','newLimit','newLimitUser'])if(!(f in r.s))delete nd[f];putDecks.push(nd);}
      else if(type==='n'){if(!remoteWins({localChanged,remote:r,storedM:meta.m[k]}))continue;const local=cache.notes.find(n=>n.id===id);const nn={...(local||{}),...r.s,id,revision:(local?.revision||0)+1};if(!r.s.deletedAt)delete nn.deletedAt;putNotes.push(nn);}
      else if(type==='s'){if(remoteWins({localChanged,remote:r,storedM:meta.m[k]}))settings=r.s;}
      else if(type==='y'){const day=rest[0],dev=rest.slice(1).join(':');if(dev!==deviceId)daily[`${day}|${dev}`]=r.s;}
      applied[k]=r;meta.m[k]=r.m||0;}
    const d=db();if(del.length)await softDeleteMany(d,del,deviceId);if(undel.length)await undoDeleteMany(d,undel,deviceId);
    if(putCards.length||putDecks.length||putNotes.length){const tx=d.transaction(['cards','decks','notes'],'readwrite');for(const c of putCards)tx.objectStore('cards').put(c);for(const x of putDecks)tx.objectStore('decks').put(x);for(const n of putNotes)tx.objectStore('notes').put(n);await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=tx.onabort=()=>rej(tx.error);});}
    if(settings){const cur=(await getOne(d,'settings','config'))?.value||{};await putOne(d,'settings',{key:'config',value:{...cur,...Object.fromEntries(SETTINGS_KEYS.map(k=>[k,settings[k]??null])),week:settings.week||cur.week}});}
    if(Object.keys(daily).length){const cur=(await getOne(d,'settings','syncDaily'))?.value||{};Object.assign(cur,daily);const since=new Date(Date.now()-DAILY_DAYS*864e5).toISOString().slice(0,10);for(const k of Object.keys(cur))if(k.split('|')[0]<since)delete cur[k];await putOne(d,'settings',{key:'syncDaily',value:cur});}
    await putOne(d,'settings',{key:'syncPending',value:pending});
    return {cards:putCards.length,decks:putDecks.length,notes:putNotes.length,settings:!!settings,touched,applied};}
  // Tras aplicar y recargar, lo que hay ahora aquí cuenta como ya sincronizado (evita devolver el mismo cambio en bucle).
  async function applyAndReload(entries){const r=await applyEntries(entries);if(r.cards||r.decks||r.notes||r.settings)await onRemote(r);const now=localStates();
    for(const [k,v] of Object.entries(r.applied))meta.h[k]=hash(JSON.stringify(now[k]??v.s));await saveMeta();return r;}

  // Estados que llegaron para tarjetas que este dispositivo aún no tenía (p. ej., antes de importar el mazo): se aplican al importarlo.
  async function applyPending(){const pending=(await getOne(db(),'settings','syncPending'))?.value||{};const ids=Object.keys(pending);if(!ids.length)return 0;
    const known=new Set(getCache().cards.map(c=>c.id)),ready={};for(const id of ids)if(known.has(id)){ready['c:'+id]=pending[id];delete pending[id];}
    if(!Object.keys(ready).length)return 0;await putOne(db(),'settings',{key:'syncPending',value:pending});const r=await applyAndReload(ready);return r.cards;}

  async function readSnapshot(){const qs=await fs.getDocs(snapCol),all={};qs.forEach(doc=>Object.assign(all,doc.data().e||{}));return all;}
  async function handleLogDocs(docs){const entries={};let maxT=meta.lastT,seen=new Set(meta.seen),count=0;
    for(const doc of docs){const x=doc.data(),t=x.t?.toMillis?.();if(!t)continue;count++;if(t<meta.lastT||(t===meta.lastT&&seen.has(doc.id)))continue;
      if(x.dev!==deviceId)for(const [k,v] of Object.entries(x.e||{}))if(!entries[k]||(entries[k].m||0)<=(v.m||0))entries[k]=v;
      if(t>maxT){maxT=t;seen=new Set([doc.id]);}else if(t===maxT)seen.add(doc.id);}
    let r=null;if(Object.keys(entries).length){r=await applyAndReload(entries);}meta.lastT=maxT;meta.seen=[...seen];await saveMeta();return {r,count};}

  // Recibir: al abrir, mira si hay una foto más nueva; luego escucha los envíos nuevos en tiempo real.
  async function start(){await loadMeta();onStatus('syncing');
    pulling=(async()=>{const b=await fs.getDoc(base);const info=b.exists()?b.data():null;
      if(info?.snapT&&info.snapT.toMillis()>meta.lastT){const snap=await readSnapshot();await applyAndReload(snap);meta.lastT=info.upTo?.toMillis?.()??info.snapT.toMillis();meta.seen=[];meta.snapT=info.snapT.toMillis();await saveMeta();}
      else if(info?.snapT)meta.snapT=info.snapT.toMillis();})().catch(e=>{console.warn('[Monkey] sincronización (foto):',e);onStatus('error',e);}).finally(()=>{pulling=null;});
    await pulling;if(stopped)return;listen();schedule(4_000);}
  function listen(){unsub?.();const q=fs.query(logCol,fs.where('t','>=',fs.Timestamp.fromMillis(meta.lastT||0)),fs.orderBy('t'));
    unsub=fs.onSnapshot(q,async qs=>{if(qs.metadata?.hasPendingWrites&&qs.docChanges().every(ch=>ch.doc.data().dev===deviceId))return;
      logCount=qs.size;await handleLogDocs(qs.docs);onStatus('ok');
      if(logCount>MAX_LOG)compact().catch(e=>console.warn('[Monkey] sincronización (foto):',e));},e=>{console.warn('[Monkey] sincronización (escucha):',e);onStatus('error',e);});}

  // Foto completa + borrado de los envíos que ya incluye (mantiene el tamaño acotado).
  async function compact(){const all=localStates(),now=Date.now(),entries=Object.entries(all).map(([k,s])=>[k,{s,m:meta.m[k]||now}]);
    const chunks=splitBySize(entries).map(part=>Object.fromEntries(part));
    const old=await fs.getDocs(fs.query(logCol,fs.where('t','<=',fs.Timestamp.fromMillis(meta.lastT||0))));const prevSnap=await fs.getDocs(snapCol);
    const batch=fs.writeBatch(fdb);chunks.forEach((e,i)=>batch.set(fs.doc(snapCol,String(i)),{e,t:fs.serverTimestamp()}));
    prevSnap.forEach(doc=>{if(Number(doc.id)>=chunks.length)batch.delete(doc.ref);});let n=0;old.forEach(doc=>{if(n++<400)batch.delete(doc.ref);});
    batch.set(base,{snapT:fs.serverTimestamp(),upTo:fs.Timestamp.fromMillis(meta.lastT||0),chunks:chunks.length,by:deviceId,v:1});await batch.commit();
    for(const [k,s] of Object.entries(all)){meta.h[k]=hash(JSON.stringify(s));meta.m[k]=meta.m[k]||now;}meta.snapT=now;lastFlush=now;await saveMeta();onStatus('ok');}

  function stop(){stopped=true;clearTimeout(timer);unsub?.();unsub=null;}
  return {start,flush,schedule:()=>schedule(),flushNow:()=>flush(true),stop,applyPending,compact};
}
