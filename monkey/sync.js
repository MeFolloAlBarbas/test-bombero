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
// Cada oposición tiene su propio espacio (9/12): Madrid usa monkey/{pid} y las demás monkey/{pid}/opos/{oposición}
// (p. ej. CPEIS Toledo en monkey/{pid}/opos/toledo), con su propio log/, snap/ y sync/. Las reglas ya cubren toda la rama.
// Los envíos se guardan 2 días (18/12, Pedro: con 14 se juntaban 760 y un dispositivo que se ponía al día de cero los leía todos); después, el primer dispositivo que se abre rehace la foto y borra los antiguos. Así lo guardado no crece
// con el tiempo (≈ 350 bytes por tarjeta estudiada: 12.000 tarjetas ≈ 4 MB, más los envíos de 2 semanas ≈ 1–2 MB) y un dispositivo
// usado en los últimos 2 días se pone al día solo con los envíos, sin descargar la foto entera.
//
// Gasto aproximado por persona y día de estudio (cuota gratuita: 20.000 escrituras y 50.000 lecturas al día):
//   escrituras: 1 por envío (como mucho uno cada 3 min mientras estudias + uno al salir) → ~10–20;
//   lecturas: 1 por cada envío nuevo que recibe cada dispositivo abierto + 3–4 al abrir Monkey → ~20–40;
//   cada 2 semanas, la foto: ~6 escrituras + borrar los envíos viejos.
//   Cada petición cuesta además 1 lectura de las reglas (comprobar que el dispositivo es de esa persona).

import {getAll,getOne,putOne,deleteOne,softDeleteMany,undoDeleteMany} from './storage.js?v=1797632518';
import {localDayKey} from './core.js?v=1797632518';

// Nombres cortos para que cada tarjeta ocupe poco (~150–250 bytes estudiada; las nuevas sin tocar no se suben).
const SHORT={movedDeckId:'mv',phase:'p',stepIndex:'si',nominalInterval:'ni',frozenInterval:'fi',dueAt:'da',dueDay:'dd',dueKind:'dk',dueGap:'dg',suspended:'su',introducedDay:'iy',introducedAt:'ia',
  lastAnsweredAt:'la',firstAnsweredAt:'fa',lastGrade:'lg',schedulerAlgorithmVersion:'av',buried:'bu',buriedUntilDay:'bd',sourceReviewCount:'sr',monkeyReviewCount:'mr',monkeyAgain:'ma',
  monkeyHard:'mh',monkeyGood:'mg',monkeyLapses:'ml',monkeyScoreSum:'ms',reviewCount:'rc',lapses:'lp',reviewFailures:'rf',totalResponses:'tr',totalAgain:'ta',totalHard:'th',totalGood:'tg',scoreSum:'ss',fsrsS:'fs',fsrsD:'fd',catchUp:'cu',catchFrom:'cf',leechAck:'lk',bienSeguidas:'bs'};
const CARD_KEYS=Object.keys(SHORT),LONG=Object.fromEntries(Object.entries(SHORT).map(([k,v])=>[v,k]));
// Valores de una tarjeta nueva sin estudiar: no se envían (si falta un campo, vale esto).
// Contadores juntos en una sola cadena «14,1,,14,…» y fechas en base 36: ~250 bytes por tarjeta estudiada.
const COUNTERS=['reviewCount','lapses','reviewFailures','totalResponses','totalAgain','totalHard','totalGood','scoreSum','monkeyReviewCount','monkeyAgain','monkeyHard','monkeyGood','monkeyLapses','monkeyScoreSum','sourceReviewCount'];
const TIMES=['dueAt','lastAnsweredAt','firstAnsweredAt','introducedAt'];
const DEFAULTS={phase:'new',nominalInterval:0,dueAt:0,dueKind:'new',sourceReviewCount:0,monkeyReviewCount:0,monkeyAgain:0,monkeyHard:0,monkeyGood:0,monkeyLapses:0,monkeyScoreSum:0,reviewCount:0,lapses:0,reviewFailures:0,totalResponses:0,totalAgain:0,totalHard:0,totalGood:0,scoreSum:0};
const LOCAL_ONLY=new Set(['revision','plannedDay','previousPlannedDay','planDateChangedAt','monkeyHistory','orphan','conflict','generation','key','deckPath','deckName','recentHistory']);
const SETTINGS_KEYS=['week','globalNewLimit','minimumNewWithBacklog','cardTheme','timezone','calendarConfigVersion','calendarMode','maxInterval','scheduler','schedulerChosen','fsrsMaxInterval','desiredRetention','loadPlan','examDate','minutosDia','tarjetasDia','techoDia'];
const THROTTLE_MS=5*60_000,MAX_LOG=250,KEEP_LOG_MS=2*864e5,MAX_ENTRY=1500,MAX_BYTES=700_000,DAILY_DAYS=90;
// Reparte [clave, valor] en grupos que quepan holgados en un documento de Firestore (límite 1 MiB).
export function splitBySize(pairs,maxBytes=MAX_BYTES){const out=[];let cur=[],size=0;for(const p of pairs){const n=JSON.stringify(p).length;if(cur.length&&size+n>maxBytes){out.push(cur);cur=[];size=0;}cur.push(p);size+=n;}if(cur.length)out.push(cur);return out;}

const keepMs=()=>Number(globalThis.__mkKeepLogMs)||KEEP_LOG_MS; // (en pruebas se puede acortar)
export function hash(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
const GRADE={a:'again',h:'hard',g:'good'},SCORE={again:0,hard:.5,good:1};
export function packHistory(list,ref=0){return (list||[]).slice(-10).map(x=>(x.grade||'good')[0]+(ref?Math.round((ref-(x.answeredAt||0))/1000):Math.round(x.answeredAt||0)).toString(36)).join(',')+(ref&&list?.length?'':'');}
export function unpackHistory(s,ref=0){if(!s)return [];return s.split(',').filter(Boolean).map(x=>{const grade=GRADE[x[0]]||'good',v=parseInt(x.slice(1),36)||0;return {grade,score:SCORE[grade],answeredAt:ref?ref-v*1000:v};});}
const clean=o=>{const out={};for(const [k,v] of Object.entries(o))if(v!==undefined&&v!==null&&v!==false&&v!=='')out[k]=v;return out;};

// Estado compacto (lo que se sube) de cada cosa.
export function cardState(c){const s={};for(const k of CARD_KEYS){if(COUNTERS.includes(k)||TIMES.includes(k))continue;const v=c[k];if(v===undefined||v===null||v===false||v===''||DEFAULTS[k]===v)continue;s[SHORT[k]]=v;}
  for(const k of TIMES)if(c[k])s[SHORT[k]]=Math.round(c[k]).toString(36);const n=COUNTERS.map(k=>c[k]?String(c[k]):'').join(',').replace(/,+$/,'');if(n)s.n=n;
  const h=packHistory(c.recentHistory,c.lastAnsweredAt);if(h)s.h=h;if(c.deletedAt)s.del=c.deletedAt;
  if(!c.generation||c.localContentOverride||c.contentReplacedAt){const x={};for(const [k,v] of Object.entries(c))if(!CARD_KEYS.includes(k)&&!LOCAL_ONLY.has(k)&&k!=='deletedAt'&&k!=='id')x[k]=v;s.x=clean(x);}return s;}
export function expandCard(s){const e={};for(const [k,v] of Object.entries(s||{}))if(LONG[k])e[LONG[k]]=TIMES.includes(LONG[k])?parseInt(v,36):v;if(s?.n){s.n.split(',').forEach((v,i)=>{if(v!=='')e[COUNTERS[i]]=Number(v);});}return e;}
const isPlainNew=s=>!Object.keys(s).length;
export function deckState(d){const x={};for(const [k,v] of Object.entries(d))if(!['children','revision','generation','key','id'].includes(k))x[k]=v;return clean(x);}
export function noteState(n){const x={};for(const [k,v] of Object.entries(n))if(!['revision','generation','key','id'].includes(k))x[k]=v;return clean(x);}
// El método de estudio solo cambia si el otro dispositivo lo trae (uno con versión vieja no lo borra).
const KEEP_IF_MISSING=new Set(['techoDia','scheduler','schedulerChosen','fsrsMaxInterval','desiredRetention','maxInterval','calendarMode']);
// De dos repartos de carga, el más reciente (createdAt = fecha de su última versión: crear, añadir mazos o quitar);
// «quitar reparto» se guarda como {removed:true,createdAt}. Un cambio que no sube la fecha pierde contra la copia
// local con la misma fecha (14/12: «Añadir al reparto» no la subía y los mazos nuevos no llegaban al otro dispositivo).
// Devuelve undefined si no hay que tocar nada (el local ya es el bueno).
export function newerPlan(local,remote){const t=p=>Number(p?.createdAt)||0;
  // Dos dispositivos pueden haber añadido mazos al mismo reparto (mismo inicio, ya migrados a v2) con fechas
  // distintas: se unen para que el que llega tarde no borre los mazos del otro (14/12).
  if(local&&remote&&!local.removed&&!remote.removed&&local.v===2&&remote.v===2&&local.start&&local.start===remote.start){
    const ld=local.decks||[],rd=remote.decks||[],decks=[...new Set([...ld,...rd])];
    if(decks.length>ld.length||decks.length>rd.length)return {...(t(remote)>t(local)?remote:local),decks,createdAt:Math.max(t(local),t(remote))};}
  if(t(remote)>t(local))return remote;if(t(local)>t(remote)||local)return local??undefined;return undefined;}
// Desde el plan v3, «nuevas al día» (globalNewLimit) es el número del plan: viaja con el plan que gana, no con el resto de ajustes.
// Si no, un plan sin su número saca todas las nuevas (18/12, tras la mudanza: 465 nuevas con un plan de 69). undefined: no hay plan v3.
export function nuevasDelPlan(plan,local,remote){return plan?.v===3?((plan===remote?.loadPlan&&plan!==local?.loadPlan?remote:local)?.globalNewLimit??null):undefined;}
export function settingsState(s){const o={};for(const k of SETTINGS_KEYS)o[k]=s[k];return clean(o);}
const needsNote=n=>!n.generation||n.localContentOverride||n.contentReplacedAt;
// Contenido sustituido al importar (11/12): un dispositivo que aún no se ha enterado no debe devolver el contenido viejo.
const xViejo=(local,x)=>!!(local?.contentReplacedAt&&x&&!((x.contentReplacedAt||0)>=local.contentReplacedAt));

// Aplica el estado remoto a una tarjeta local (devuelve la tarjeta nueva o null si no existe aquí y no trae contenido).
export function applyCardState(local,s,id){if(!local&&!s.x)return null;const c={...(local||{}),...(local?{}:s.x),id},e=expandCard(s);
  if(local&&s.x&&!xViejo(local,s.x))Object.assign(c,s.x);for(const k of CARD_KEYS){if(k in e)c[k]=e[k];else if(k in DEFAULTS)c[k]=DEFAULTS[k];else delete c[k];}
  if(c.movedDeckId)c.deckId=c.movedDeckId;c.recentHistory=unpackHistory(s.h,e.lastAnsweredAt||0);if(s.del)c.deletedAt=s.del;else c.deletedAt=null;c.revision=(local?.revision||0)+1;return c;}
// ¿Gana lo remoto? Si aquí no ha cambiado nada desde la última sincronización, sí. Si las dos han cambiado, gana la respuesta más reciente.
export function remoteWins({localChanged,localCard,remote,storedM}){if((remote.m||0)<(storedM||0))return false;if(!localChanged)return true;
  const la=localCard?.lastAnsweredAt||0,ra=remote.s?.la?parseInt(remote.s.la,36):0;if(ra!==la)return ra>la;return (remote.m||0)>(localCard?.updatedAt||0);}

// Opción B (6/12): si este dispositivo ha cambiado la tarjeta desde la última sincronización Y a la vez
// ha llegado un cambio remoto nuevo, no se aplica uno sobre otro: se conserva todo y se marca la tarjeta
// en conflicto. Nunca «la última escritura gana».
// Solo hay algo que elegir si cada dispositivo tiene una respuesta que el otro no conoce. Monkey también cambia tarjetas sin que se
// respondan (recoloca su día al repartir la carga o al traer un mazo) y eso no es un conflicto (16/12): sigue la de la última respuesta.
const ultima=s=>parseInt(s?.la||'0',36)||0;
const conoce=(s,t)=>!t||ultima(s)===t||unpackHistory(s?.h,ultima(s)).some(x=>Math.abs(x.answeredAt-t)<=5000);   // el historial viaja redondeado a segundos, y cada viaje redondea otra vez
// Misma última respuesta y menos estudio (sin fase o con menos respuestas): otro dispositivo la ha dejado «nueva» sin responderla
// (al traer o reimportar un mazo). No pisa lo estudiado aquí; lo de aquí se vuelve a enviar para arreglar a los demás (18/12).
export function pierdeEstudio(local,remote){const la=ultima(local);if(!la||la!==ultima(remote))return false;
  const n=s=>{const e=expandCard(s);return (e.totalResponses||0)+(e.monkeyReviewCount||0);};return (!remote?.p&&!!local?.p)||n(remote)<n(local);}
export function conflictDetected({localChanged,localState,remote,storedM}){
  if(!localChanged||!localState)return false;
  if((remote?.m||0)<=(storedM||0))return false;
  const rs=remote.s||{},l=ultima(localState),t=ultima(rs);
  if(!localState.del===!rs.del&&(conoce(rs,l)||(t&&conoce(localState,t))))return false;
  return hash(JSON.stringify(localState))!==hash(JSON.stringify(remote.s||{}));
}
// Une las respuestas recientes de los dos dispositivos sin duplicarlas y sin perder ninguna.
export function mergeRecentHistories(a,b){
  const seen=new Map();
  for(const x of [...(a||[]),...(b||[])]){
    if(!x)continue;const answeredAt=Number(x.answeredAt)||0,grade=x.grade||'good',key=answeredAt+'|'+grade;
    if(!seen.has(key))seen.set(key,{...x,answeredAt,grade});
  }
  return [...seen.values()].sort((x,y)=>x.answeredAt-y.answeredAt).slice(-10);
}
// Un bloqueo solo impide estudiar si lo tiene otro dispositivo y no ha caducado.
export function leaseAvailable(d,deviceId,now=Date.now()){
  if(!d)return true;
  const exp=d.expiresAt?.toMillis?.()||Number(d.expiresAt)||0;
  return !d.owner||d.owner===deviceId||exp<=now;
}

/** Ruta de Firestore del espacio de sincronización: Madrid en monkey/{pid}; otra oposición en monkey/{pid}/opos/{scope}. */
export function rutaSync(ctx){const pid=String(ctx?.pid||'');const sc=String(ctx?.scope||'').replace(/[^a-z0-9_-]/gi,'');return sc?['monkey',pid,'opos',sc]:['monkey',pid];}
export function createSync({getDb,ctx,deviceId,getCache,reload,onRemote,onStatus=()=>{}}){
  // ctx.nube (18/12): la sincronización va al servidor de Cloudflare (servidor/src/monkey.js) en vez de a Firestore. Sin escucha en tiempo
  // real: se pregunta al abrir, al volver a la pestaña y cada SONDEO mientras está abierta. Firestore, si está, solo recibe una copia de
  // cada envío (por si hubiera que volver atrás) y se lee una única vez: al subir por primera vez a la nube lo que había allí.
  const {fs,db:fdb,pid,nube}=ctx;const seg=rutaSync(ctx);const base=fs?fs.doc(fdb,...seg):null,logCol=fs?fs.collection(fdb,...seg,'log'):null,snapCol=fs?fs.collection(fdb,...seg,'snap'):null;
  let sondeo=null,pausado=false;
  let lastRecv=0,meta=null,unsub=null,timer=null,lastFlush=0,flushing=null,pulling=null,stopped=false,logCount=0,retry=null,fails=0,startedOk=false,leaseTimer=null,leaseHeld=false;
  // Si algo falla (sin conexión, reglas aún no publicadas…), se reintenta solo: 20 s, 1 min, 3 min, 10 min.
  function retryLater(){if(stopped||retry)return;const ms=[20_000,60_000,180_000,600_000][Math.min(fails++,3)];retry=setTimeout(()=>{retry=null;start().catch(()=>{});},ms);}
  const db=()=>getDb();
  async function loadMeta(){meta=(await getOne(db(),'settings','syncMeta'))?.value||{lastT:0,seen:[],h:{},m:{}};meta.h=meta.h||{};meta.m=meta.m||{};meta.seen=meta.seen||[];return meta;}
  const saveMeta=()=>putOne(db(),'settings',{key:'syncMeta',value:meta});

  // Bloqueo entre dispositivos (Fase 3): mientras uno estudia, los demás no empiezan a estudiar la misma
  // cuenta. Si no hay red se deja estudiar igual (el estudio nunca depende de Firestore); en cuanto vuelve
  // la conexión, los conflictos de la Opción B evitan que una respuesta pise a otra.
  const leaseRef=()=>fs.doc(fdb,...seg,'sync','lease');
  const LEASE_TTL=5*60_000;
  function leaseHeartbeat(){clearInterval(leaseTimer);leaseTimer=setInterval(()=>{renewLease().catch(()=>{});},LEASE_TTL-60_000);}
  async function acquireLease(ttl=LEASE_TTL){const now=Date.now();
    if(nube){try{const ok=(await nube('/bloqueo',{dev:deviceId,que:'coger'})).ok;if(ok){leaseHeld=true;leaseHeartbeat();}return ok;}catch(e){console.warn('[Monkey] bloqueo entre dispositivos:',e);return true;}}
    try{const ok=await fs.runTransaction(fdb,async tx=>{const sn=await tx.get(leaseRef());const d=sn.exists()?sn.data():null;
        if(!leaseAvailable(d,deviceId,now))return false;
        tx.set(leaseRef(),{owner:deviceId,expiresAt:fs.Timestamp.fromMillis(now+ttl),updatedAt:fs.Timestamp.fromMillis(now)},{merge:true});return true;});
      if(ok){leaseHeld=true;leaseHeartbeat();}return ok;
    }catch(e){console.warn('[Monkey] bloqueo entre dispositivos:',e);return true;}   // sin red: no se bloquea el estudio
  }
  async function renewLease(ttl=LEASE_TTL){if(stopped)return false;const now=Date.now();if(nube){try{return (await nube('/bloqueo',{dev:deviceId,que:'renovar'})).ok;}catch(e){return false;}}try{return await fs.runTransaction(fdb,async tx=>{const sn=await tx.get(leaseRef());const d=sn.exists()?sn.data():null;
      if(!leaseAvailable(d,deviceId,now))return false;tx.set(leaseRef(),{owner:deviceId,expiresAt:fs.Timestamp.fromMillis(now+ttl),updatedAt:fs.Timestamp.fromMillis(now)},{merge:true});return true;});}
    catch(e){return false;}}
  async function releaseLease(){clearInterval(leaseTimer);leaseTimer=null;leaseHeld=false;if(nube){try{await nube('/bloqueo',{dev:deviceId,que:'soltar'});}catch(e){}return;}
    try{await fs.runTransaction(fdb,async tx=>{const sn=await tx.get(leaseRef());const d=sn.exists()?sn.data():null;if(d&&d.owner===deviceId)tx.delete(leaseRef());return true;});}catch(e){}}
  async function conflicts(){try{return await getAll(db(),'conflicts');}catch(e){return [];}}
  async function resolveConflict(cardId,which){const rec=await getOne(db(),'conflicts','c:'+cardId);if(!rec)return false;
    const local=await getOne(db(),'cards',cardId);if(!local){await deleteOne(db(),'conflicts','c:'+cardId);return false;}
    const chosen=which==='remote'?rec.remote:rec.local;const next=applyCardState(local,chosen,cardId)||{...local};
    next.conflict=false;next.revision=(local.revision||0)+1;next.updatedAt=Date.now();
    await putOne(db(),'cards',next);await deleteOne(db(),'conflicts','c:'+cardId);
    await loadMeta();delete meta.h['c:'+cardId];meta.m['c:'+cardId]=Math.max(Date.now(),meta.m['c:'+cardId]||0);await saveMeta();onStatus('ok');return true;}

  // Quita los conflictos que no lo eran (los guardados antes del 16/12). El historial de aquí no cuenta: al marcarlos se mezcló con el otro.
  async function limpiaConflictos(){const L=await conflicts();if(!L.length)return;const by=new Map(getCache().cards.map(c=>[c.id,c])),put=[],fuera=[];
    for(const x of L){const c=by.get(x.cardId);if(!c?.conflict){if(c)fuera.push(x);continue;}
      const l=ultima(x.local);if(!l||l!==c.lastAnsweredAt||!x.local.del!==!x.remote?.del||!conoce(x.remote,l))continue;
      const remota=remoteWins({localChanged:true,localCard:c,remote:{s:x.remote,m:x.remoteM},storedM:0}),k='c:'+c.id;
      put.push({...applyCardState(c,remota?x.remote:x.local,c.id),conflict:false,updatedAt:Date.now()});fuera.push(x);delete meta.h[k];meta.m[k]=Math.max(meta.m[k]||0,x.remoteM||0);}   // sin h se vuelve a enviar y todos quedan igual
    if(!fuera.length)return;const tx=db().transaction(['cards','conflicts'],'readwrite');for(const c of put)tx.objectStore('cards').put(c);for(const x of fuera)tx.objectStore('conflicts').delete(x.id);
    await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=tx.onabort=()=>rej(tx.error);});await saveMeta();if(put.length)await onRemote({touched:new Set(put.map(c=>c.id))});}

  // Todo lo que hay ahora en este dispositivo, en forma compacta: {clave: estado}.
  function localStates(){const cache=getCache(),out={};
    for(const c of cache.cards){const st=cardState(c);if(!isPlainNew(st))out['c:'+c.id]=st;}
    for(const d of cache.decks)out['d:'+d.id]=deckState(d);
    for(const n of cache.notes)if(needsNote(n))out['n:'+n.id]=noteState(n);
    out['s:config']=settingsState(cache.settings);
    // Archivos guardados en Google Drive (mazos .apkg e imágenes): solo los ya subidos (con id) o los borrados.
    for(const [k,v] of Object.entries(cache.driveFiles||{}))if(v&&(v.id||v.del))out['f:'+k]=clean(v);
    const since=new Date(Date.now()-DAILY_DAYS*864e5).toISOString().slice(0,10);
    for(const d of cache.daily)if(d.day>=since&&!d.remote)out[`y:${d.day}:${deviceId}`]=clean({r:d.responses,n:d.newIntroduced,l:d.longResponses});
    return out;}
  function changedStates(){const all=localStates(),changed={};for(const [k,s] of Object.entries(all)){const h=hash(JSON.stringify(s));if(meta.h[k]!==h)changed[k]=s;}
    // Una tarjeta que vuelve a «nueva» (p. ej., al deshacer su primera respuesta) ya no aparece arriba: se envía vacía.
    const plain=hash('{}');for(const k of Object.keys(meta.h))if(k.startsWith('c:')&&!(k in all)&&meta.h[k]!==plain)changed[k]={};return changed;}

  // Enviar lo que ha cambiado (un documento por envío).
  async function flush(force=false){if(stopped)return;if(flushing)return flushing;if(!force&&Date.now()-lastFlush<THROTTLE_MS){schedule();return;}
    flushing=(async()=>{try{await pulling;const changed=changedStates(),keys=Object.keys(changed);if(!keys.length)return;
      if(!nube&&!meta.snapT&&!(await fs.getDoc(base)).exists()){await compact(true);return;}        // primera vez: se sube una foto completa
      if(nube&&!meta.enNube)return;   // aún no se ha subido lo de antes (lo hace traerNube al empezar)
      const now=Date.now(),m=Object.fromEntries(keys.map(k=>[k,Math.max(now,(meta.m[k]||0)+1)])),parts=splitBySize(keys.map(k=>[k,{s:changed[k],m:m[k]}]));   // m siempre sube, aunque el reloj del otro dispositivo vaya adelantado
      for(const part of parts){const e=Object.fromEntries(part);
        if(nube){await nube('/envio',{dev:deviceId,e});if(fs)fs.setDoc(fs.doc(logCol),{dev:deviceId,t:fs.serverTimestamp(),e}).catch(()=>{});}   // la copia en Firestore, sin esperarla
        else await fs.setDoc(fs.doc(logCol),{dev:deviceId,t:fs.serverTimestamp(),e});}logCount+=parts.length;for(const k of keys){meta.h[k]=hash(JSON.stringify(changed[k]));meta.m[k]=m[k];}lastFlush=now;await saveMeta();onStatus('ok');
    }catch(e){console.warn('[Monkey] sincronización (envío):',e);onStatus('error',e);schedule(60_000);}finally{flushing=null;}})();return flushing;}
  function schedule(ms){if(stopped)return;clearTimeout(timer);timer=setTimeout(()=>flush(true),ms??Math.max(5_000,THROTTLE_MS-(Date.now()-lastFlush)));}

  // Aplicar estados remotos con la regla de «gana lo más reciente».
  async function applyEntries(entries){const cache=getCache(),current=localStates(),cardsById=new Map(cache.cards.map(c=>[c.id,c]));
    const putCards=[],putDecks=[],putNotes=[],del=[],undel=[],files={},conflictsToSave=[],resueltos=[],pending=(await getOne(db(),'settings','syncPending'))?.value||{};let settings=null,daily={},touched=new Set(),reenviar=false;const applied={},d=db();
    for(const [k,r] of Object.entries(entries)){const localChanged=current[k]&&hash(JSON.stringify(current[k]))!==meta.h[k];const [type,...rest]=k.split(':'),id=rest.join(':');
      if(type==='c'){const local=cardsById.get(id);
        // Ya estaba en conflicto: no se pisa nada; si llega otro cambio remoto más nuevo, se guarda con los demás.
        // Si lo último del servidor es igual a lo de aquí, ya no hay nada que elegir: se quita la marca (16/12). El historial no se
        // compara: al marcar el conflicto se unió con el otro, y lo que viaja va redondeado a segundos.
        const sinHist=x=>{const {h,...o}=x||{};return hash(JSON.stringify(o));};
        if(local?.conflict&&(r.m||0)>(meta.m[k]||0)&&sinHist(current[k])===sinHist(r.s)){putCards.push({...applyCardState(local,r.s,id),conflict:false});touched.add(id);resueltos.push('c:'+id);applied[k]=r;meta.m[k]=r.m;continue;}
        if(local?.conflict){if((r.m||0)>(meta.m[k]||0)){conflictsToSave.push({id:'c:'+id,cardId:id,deckId:local.deckId||null,local:current[k],remote:r.s,remoteM:r.m,createdAt:Date.now()});applied[k]=r;meta.m[k]=r.m;}continue;}
        // Opción B: los dos dispositivos han cambiado la tarjeta. Se conservan las dos respuestas, se marca la
        // tarjeta en conflicto (queda fuera de la planificación) y se ofrece resolverla. Nunca gana la última.
        if(current[k]&&(r.m||0)>(meta.m[k]||0)&&pierdeEstudio(current[k],r.s)){meta.m[k]=r.m;delete meta.h[k];reenviar=true;continue;}
        if(conflictDetected({localChanged,localState:current[k],remote:r,storedM:meta.m[k]})){
          const rh=unpackHistory(r.s?.h,parseInt(r.s?.la||'0',36)||0);
          const merged=mergeRecentHistories(local?.recentHistory,rh);
          const next=local?{...local,conflict:true,recentHistory:merged,revision:(local.revision||0)+1}:null;
          if(next){putCards.push(next);touched.add(id);}
          conflictsToSave.push({id:'c:'+id,cardId:id,deckId:local?.deckId||null,local:current[k],remote:r.s,remoteM:r.m,createdAt:Date.now()});
          applied[k]=r;meta.m[k]=r.m;continue;
        }
        if(!remoteWins({localChanged,localCard:local,remote:r,storedM:meta.m[k]})){meta.m[k]=Math.max(meta.m[k]||0,r.m||0);continue;}const next=applyCardState(local,r.s,id);
        if(!next){if(!pending[id]||(pending[id].m||0)<=(r.m||0))pending[id]=r;continue;}if(local&&!!local.deletedAt!==!!r.s.del)(r.s.del?del:undel).push({entityType:'card',id});putCards.push(next);touched.add(id);}
      else if(type==='d'){if(!remoteWins({localChanged,remote:r,storedM:meta.m[k]}))continue;const local=cache.decks.find(d=>d.id===id);if(local&&!!local.deletedAt!==!!r.s.deletedAt)(r.s.deletedAt?del:undel).push({entityType:'deck',id});const nd={...(local||{}),...r.s,id,localContentOverride:true,revision:(local?.revision||0)+1};if(!r.s.deletedAt)nd.deletedAt=null;for(const f of ['parentId','newLimit','newLimitUser'])if(!(f in r.s))delete nd[f];putDecks.push(nd);}
      else if(type==='n'){if(!remoteWins({localChanged,remote:r,storedM:meta.m[k]}))continue;const local=cache.notes.find(n=>n.id===id);const nn=xViejo(local,r.s)?{...local,id,revision:(local?.revision||0)+1,deletedAt:r.s.deletedAt}:{...(local||{}),...r.s,id,revision:(local?.revision||0)+1};if(!r.s.deletedAt)nn.deletedAt=null;putNotes.push(nn);}
      else if(type==='s'){if(remoteWins({localChanged,remote:r,storedM:meta.m[k]}))settings=r.s;
        // El reparto de carga gana por fecha propia (createdAt), venga de donde venga: que otro cambio de ajustes no lo borre.
        const cur=cache.settings?.loadPlan,want=newerPlan(cur,r.s?.loadPlan)??cur,will=settings?settings.loadPlan:cur;
        if(JSON.stringify(will??null)!==JSON.stringify(want??null)){settings=settings||{...settingsState(cache.settings||{})};settings.loadPlan=want??null;}
        const n=nuevasDelPlan(want,cache.settings,r.s);if(n!==undefined&&n!==((settings||cache.settings||{}).globalNewLimit??null)){settings=settings||{...settingsState(cache.settings||{})};settings.globalNewLimit=n;}}
      else if(type==='f'){if(remoteWins({localChanged,remote:r,storedM:meta.m[k]}))files[id]=r.s;}
      else if(type==='k'){}   // recuentos por dispositivo de versiones antiguas: ya no se usan (Google Drive trae el mazo)
      else if(type==='y'){const day=rest[0],dev=rest.slice(1).join(':');if(dev!==deviceId)daily[`${day}|${dev}`]=r.s;}
      applied[k]=r;meta.m[k]=r.m||0;}
    if(del.length)await softDeleteMany(d,del,deviceId);if(undel.length)await undoDeleteMany(d,undel,deviceId);
    for(const c of conflictsToSave)await putOne(d,'conflicts',c);
    if(putCards.length||putDecks.length||putNotes.length){const tx=d.transaction(['cards','decks','notes'],'readwrite');for(const c of putCards)tx.objectStore('cards').put(c);for(const x of putDecks)tx.objectStore('decks').put(x);for(const n of putNotes)tx.objectStore('notes').put(n);await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=tx.onabort=()=>rej(tx.error);});}
    for(const id of resueltos)await deleteOne(d,'conflicts',id);
    if(settings){const cur=(await getOne(d,'settings','config'))?.value||{};await putOne(d,'settings',{key:'config',value:{...cur,...Object.fromEntries(SETTINGS_KEYS.filter(k=>!KEEP_IF_MISSING.has(k)||settings[k]!=null).map(k=>[k,settings[k]??null])),week:settings.week||cur.week}});}
    if(Object.keys(daily).length){const cur=(await getOne(d,'settings','syncDaily'))?.value||{};Object.assign(cur,daily);const since=new Date(Date.now()-DAILY_DAYS*864e5).toISOString().slice(0,10);for(const k of Object.keys(cur))if(k.split('|')[0]<since)delete cur[k];await putOne(d,'settings',{key:'syncDaily',value:cur});}
    const nFiles=Object.keys(files).length;if(nFiles){const cur=(await getOne(d,'settings','driveFiles'))?.value||{};for(const [id,v] of Object.entries(files))cur[id]=v;await putOne(d,'settings',{key:'driveFiles',value:cur});}
    await putOne(d,'settings',{key:'syncPending',value:pending});
    if(reenviar)schedule(1000);
    return {cards:putCards.length,decks:putDecks.length,notes:putNotes.length,settings:!!settings,files:nFiles,touched,applied};}
  // Tras aplicar y recargar, lo que hay ahora aquí cuenta como ya sincronizado (evita devolver el mismo cambio en bucle).
  // 18/12 (Pedro, tras la mudanza): si un mazo se instaló mientras llegaban los envíos, sus tarjetas podían quedarse con el estado de la
  // foto (más viejo) y lo más nuevo, guardado aparte como pendiente, no se aplicaba nunca. Tras cada aplicación se repasan los pendientes.
  async function applyAndReload(entries,repasar=true){const r=await applyEntries(entries);if(r.cards||r.decks||r.notes||r.settings||r.files)await onRemote(r);const now=localStates();
    for(const [k,v] of Object.entries(r.applied))meta.h[k]=hash(JSON.stringify(now[k]??v.s));await saveMeta();if(repasar)await applyPending();return r;}

  // Estados que llegaron para tarjetas que este dispositivo aún no tenía (p. ej., antes de importar el mazo): se aplican al importarlo.
  async function applyPending(){const pending=(await getOne(db(),'settings','syncPending'))?.value||{};const ids=Object.keys(pending);if(!ids.length)return 0;
    const known=new Set(getCache().cards.map(c=>c.id)),ready={};for(const id of ids)if(known.has(id)){ready['c:'+id]=pending[id];delete pending[id];}
    if(!Object.keys(ready).length)return 0;await putOne(db(),'settings',{key:'syncPending',value:pending});const r=await applyAndReload(ready,false);return r.cards;}

  async function readSnapshot(){const qs=await fs.getDocs(snapCol),all={};qs.forEach(doc=>Object.assign(all,doc.data().e||{}));return all;}
  async function handleLogDocs(docs){const entries={};let maxT=meta.lastT,seen=new Set(meta.seen),count=0;
    for(const doc of docs){const x=doc.data(),t=x.t?.toMillis?.();if(!t)continue;count++;if(t<meta.lastT||(t===meta.lastT&&seen.has(doc.id)))continue;
      if(x.dev!==deviceId)for(const [k,v] of Object.entries(x.e||{}))if(!entries[k]||(entries[k].m||0)<=(v.m||0))entries[k]=v;
      if(t>maxT){maxT=t;seen=new Set([doc.id]);}else if(t===maxT)seen.add(doc.id);}
    let r=null;if(Object.keys(entries).length){r=await applyAndReload(entries);}meta.lastT=maxT;meta.seen=[...seen];await saveMeta();return {r,count};}

  // ===== Nube (Cloudflare) =====
  const SONDEO=3*6e4;
  async function fotoNube(){let tras='',e={};for(let i=0;i<400;i++){const r=await nube('/foto?tras='+encodeURIComponent(tras));Object.assign(e,r.e);if(!r.sigue)break;tras=r.tras;}return e;}
  const encima=(all,e)=>{for(const [k,v] of Object.entries(e||{}))if(!all[k]||(all[k].m||0)<=(v.m||0))all[k]=v;return all;};
  async function todoNube(){const r=await nube('/cambios?v=0'),all=r.foto?await fotoNube():{};for(const x of r.envios)encima(all,x.e);return all;}
  async function todoFirestore(){const all=await readSnapshot(),logs=await fs.getDocs(logCol);logs.forEach(d=>encima(all,d.data().e));return all;}
  // La primera vez que esta persona llega a la nube: todo lo que había en Firestore (también lo de mazos que aquí aún no están instalados)
  // y, encima, lo de este dispositivo que sea más nuevo. Si dos dispositivos lo hacen a la vez, en cada clave gana la marca mayor.
  async function subirTodo(){const now=Date.now();let all={};
    if(fs){try{all=await todoFirestore();}catch(e){console.warn('[Monkey] lo de Firebase no se ha podido leer; se sube lo de este dispositivo:',e);}}
    const cambiado=changedStates();
    for(const [k,st] of Object.entries(localStates())){if(all[k]&&(all[k].m||0)>(meta.m[k]||0))continue;   // allí hay algo que aquí no ha llegado: se aplica abajo como siempre (y, si choca, conflicto)
      const m=k in cambiado?Math.max(now,(meta.m[k]||0)+1):(meta.m[k]||now);if(!all[k]||(all[k].m||0)<=m)all[k]={s:st,m};}
    for(const part of splitBySize(Object.entries(all)))await nube('/envio',{dev:deviceId,e:Object.fromEntries(part)});
    const aqui=localStates(),falta=Object.fromEntries(Object.entries(all).filter(([k,v])=>!(k in aqui)||(v.m||0)>(meta.m[k]||0)));
    for(const [k,v] of Object.entries(all))if(k in aqui&&!(k in falta)){meta.m[k]=v.m;meta.h[k]=hash(JSON.stringify(aqui[k]));}
    if(Object.keys(falta).length)await applyAndReload(falta);   // lo de Firestore más nuevo que lo de aquí, o que aquí faltaba
    meta.enNube=true;lastFlush=now;await saveMeta();}
  let trayendo=null;
  function traerNube(){if(trayendo)return trayendo;trayendo=(async()=>{const r=await nube('/cambios?v='+(meta.v||0));
      if(!r.hay&&!meta.enNube){await subirTodo();return;}
      if(r.foto)await applyAndReload(await fotoNube());
      const entries={};for(const x of r.envios)if(x.dev!==deviceId)encima(entries,x.e);
      if(Object.keys(entries).length)await applyAndReload(entries);
      meta.v=r.v;meta.enNube=true;await saveMeta();lastRecv=Date.now();fails=0;onStatus('ok');})().finally(()=>{trayendo=null;});return trayendo;}
  function sondear(){clearInterval(sondeo);sondeo=setInterval(()=>{if(!stopped&&!pausado)traerNube().catch(e=>{console.warn('[Monkey] sincronización (nube):',e);onStatus('error',e);});},SONDEO);}

  // Recibir: al abrir, mira si hay una foto más nueva; luego escucha los envíos nuevos en tiempo real.
  async function start(){await loadMeta();onStatus('syncing');
    if(nube){let ok=true;pulling=traerNube().catch(e=>{ok=false;console.warn('[Monkey] sincronización (nube):',e);onStatus('error',e);}).finally(()=>{pulling=null;});
      await pulling;if(stopped)return;if(!ok){retryLater();return;}await limpiaConflictos().catch(e=>console.warn('[Monkey] conflictos:',e));await applyPending().catch(e=>console.warn('[Monkey] pendientes:',e));
      if(stopped)return;fails=0;startedOk=true;sondear();schedule(4_000);return;}
    let ok=true;pulling=(async()=>{const b=await fs.getDoc(base);const info=b.exists()?b.data():null;
      const prunedTo=info?.prunedTo?.toMillis?.()||0;
      if(info?.snapT&&(!meta.lastT||prunedTo>meta.lastT)){const snap=await readSnapshot();await applyAndReload(snap);meta.lastT=info.upTo?.toMillis?.()||0;meta.seen=[];meta.snapT=info.snapT.toMillis();await saveMeta();}
      else if(info?.snapT)meta.snapT=info.snapT.toMillis();})().catch(e=>{ok=false;console.warn('[Monkey] sincronización (inicio):',e);onStatus('error',e);}).finally(()=>{pulling=null;});
    await pulling;if(stopped)return;if(!ok){retryLater();return;}await limpiaConflictos().catch(e=>console.warn('[Monkey] conflictos:',e));await applyPending().catch(e=>console.warn('[Monkey] pendientes:',e));if(stopped)return;fails=0;startedOk=true;listen();schedule(4_000);
    // Una vez por sesión: si hay envíos de hace más de 2 días, se rehace la foto y se borran (los dispositivos usados en los últimos 2 días nunca necesitan descargar la foto).
    setTimeout(async()=>{if(stopped)return;try{const old=await fs.getDocs(fs.query(logCol,fs.where('t','<',fs.Timestamp.fromMillis(Date.now()-keepMs())),fs.limit(1)));if(old.size)await compact();}catch(e){console.warn('[Monkey] sincronización (limpieza):',e);}},Number(globalThis.__mkCleanupDelay)||20_000);}
  function listen(){unsub?.();const q=fs.query(logCol,fs.where('t','>=',fs.Timestamp.fromMillis(meta.lastT||0)),fs.orderBy('t'));
    unsub=fs.onSnapshot(q,async qs=>{if(qs.metadata?.hasPendingWrites&&qs.docChanges().every(ch=>ch.doc.data().dev===deviceId))return;
      logCount=qs.size;await handleLogDocs(qs.docs);fails=0;lastRecv=Date.now();onStatus('ok');},e=>{console.warn('[Monkey] sincronización (escucha):',e);onStatus('error',e);unsub?.();unsub=null;retryLater();});}

  // Foto completa + borrado de los envíos de hace más de 2 días.
  // Importante: la foto nueva se construye con lo que ya está en el servidor (foto anterior + envíos que se van a borrar),
  // no con lo que tiene este dispositivo, que puede no tener todos los mazos importados. Solo la primera foto sale del dispositivo.
  async function compact(initial=false){if(nube)return;   // en la nube la foto la rehace el servidor
    const now=Date.now();let merged={},prunedTo=0,old=null;const prevBase=(await fs.getDoc(base)).data()||{};
    if(initial){for(const [k,st] of Object.entries(localStates()))merged[k]={s:st,m:meta.m[k]||now};}
    else{merged=await readSnapshot();const cut=Math.min(meta.lastT||0,now-keepMs());old=await fs.getDocs(fs.query(logCol,fs.where('t','<=',fs.Timestamp.fromMillis(cut)),fs.orderBy('t')));
      if(!old.size)return;old.forEach(d=>{const x=d.data(),t=x.t?.toMillis?.()||0;if(t>prunedTo)prunedTo=t;for(const [k,v] of Object.entries(x.e||{}))if(!merged[k]||(merged[k].m||0)<=(v.m||0))merged[k]=v;});
      for(const [k,v] of Object.entries(merged))if((k.startsWith('c:')&&v.s&&!Object.keys(v.s).length)||k.startsWith('k:'))delete merged[k];}   // tarjetas que han vuelto a «nueva»: no ocupan
    const chunks=splitBySize(Object.entries(merged)).map(part=>Object.fromEntries(part)),prevSnap=await fs.getDocs(snapCol);
    const batch=fs.writeBatch(fdb);chunks.forEach((e,i)=>batch.set(fs.doc(snapCol,String(i)),{e,t:fs.serverTimestamp()}));
    prevSnap.forEach(doc=>{if(Number(doc.id)>=chunks.length)batch.delete(doc.ref);});let n=0;old?.forEach(doc=>{if(n++<450)batch.delete(doc.ref);});
    const upTo=Math.max(prunedTo,prevBase.upTo?.toMillis?.()||0);
    batch.set(base,{snapT:fs.serverTimestamp(),upTo:fs.Timestamp.fromMillis(upTo),prunedTo:fs.Timestamp.fromMillis(upTo),chunks:chunks.length,by:deviceId,v:2});await batch.commit();
    if(initial){for(const [k,v] of Object.entries(merged)){meta.h[k]=hash(JSON.stringify(v.s));meta.m[k]=v.m;}lastFlush=now;}meta.snapT=now;await saveMeta();onStatus('ok');}

  // «Sincronizar ahora»: envía lo de aquí, repasa todo lo que hay en el servidor (foto y envíos, también los de este dispositivo)
  // y aplica solo lo más nuevo que lo ya sincronizado. No olvida meta: hacerlo daba por buena una foto antigua (16/12: ajustes y
  // notas volvían atrás, y lo estudiado después de la foto quedaba en conflicto).
  async function resync(){let reloj;const sinRed=()=>new Error('No hay conexión con el servidor. Tu progreso sigue guardado aquí y se enviará solo cuando vuelva.');
    // Sin red, Firestore no da error: espera. Con el límite, el botón no se queda en «Sincronizando…» para siempre.
    try{await Promise.race([repasar(sinRed),new Promise((_,no)=>{reloj=setTimeout(()=>no(sinRed()),30_000);})]);onStatus('ok');}catch(e){onStatus('error',e);throw e;}finally{clearTimeout(reloj);}}
  async function repasar(sinRed){
    if(nube?!startedOk:!unsub){clearTimeout(retry);retry=null;await start();if(nube?!startedOk:!unsub)throw sinRed();}
    let all;if(nube){try{all=await todoNube();}catch(e){throw sinRed();}}
    else{const logs=await fs.getDocs(logCol);all=await readSnapshot();   // los envíos primero: si otro dispositivo rehace la foto entretanto, no se pierde ninguno
      if(logs.metadata?.fromCache)throw sinRed();
      logs.forEach(doc=>{for(const [k,v] of Object.entries(doc.data().e||{}))if(!all[k]||(all[k].m||0)<=(v.m||0))all[k]=v;});}
    const aplica=async vale=>{const c=getCache(),aqui=new Set([...c.cards.map(x=>'c:'+x.id),...c.decks.map(x=>'d:'+x.id),...c.notes.map(x=>'n:'+x.id)]);
      const nuevos=Object.fromEntries(Object.entries(all).filter(([k,v])=>vale(k)&&(v.m||0)>(meta.m[k]||0)&&!((v.s?.del||v.s?.deletedAt)&&!aqui.has(k))));   // lo eliminado para siempre aquí no vuelve a la papelera
      if(Object.keys(nuevos).length)await applyAndReload(nuevos);};
    // Las tarjetas, antes de enviar: si se estudiaron en los dos sitios, se ve el conflicto en vez de pisar la respuesta del otro.
    await aplica(k=>k.startsWith('c:'));
    await flushing;await flush(true);
    if(Object.keys(changedStates()).length)throw new Error('No se ha podido enviar lo de este dispositivo. Inténtalo de nuevo en un momento.');
    await aplica(()=>true);}
  // Volver a como estaba a una hora (18/12: deshacer llega solo a 100 respuestas). Cada tarjeta que cambió después vuelve a lo último que
  // llegó al servidor antes de esa hora (o a «nueva») y se envía a los demás dispositivos. Aquí se quitan también las respuestas, la lista
  // de hoy y el resumen de los días tocados. Mazos, notas y ajustes no se tocan. Devuelve cuántas tarjetas han vuelto.
  async function volverA(cut){
    const sinRed=()=>new Error('No hay conexión con el servidor. Inténtalo cuando vuelva.');
    if(nube?!startedOk:!unsub){clearTimeout(retry);retry=null;await start();if(nube?!startedOk:!unsub)throw sinRed();}
    await flushing;await flush(true);if(Object.keys(changedStates()).length)throw new Error('No se ha podido enviar lo de este dispositivo. Inténtalo de nuevo en un momento.');
    const antes={},tocadas=new Set(),mira=(k,v)=>{if(!k.startsWith('c:'))return;if((v.m||0)>cut)tocadas.add(k);else if(!antes[k]||(antes[k].m||0)<=(v.m||0))antes[k]=v;};
    if(nube){let r;try{r=await nube('/cambios?v=0');}catch(e){throw sinRed();}if(r.foto)for(const [k,v] of Object.entries(await fotoNube()))mira(k,v);for(const x of r.envios)for(const [k,v] of Object.entries(x.e||{}))mira(k,v);}
    else{const logs=await fs.getDocs(logCol);if(logs.metadata?.fromCache)throw sinRed();
      for(const [k,v] of Object.entries(await readSnapshot()))mira(k,v);logs.forEach(doc=>{for(const [k,v] of Object.entries(doc.data().e||{}))mira(k,v);});}
    const now=Date.now(),entries={};for(const k of tocadas)entries[k]={s:antes[k]?.s||{},m:Math.max(now,(meta.m[k]||0)+1)};
    if(tocadas.size)await applyAndReload(entries);
    // Lo que se queda solo aquí: historial de cada tarjeta, respuestas, lista de hoy y resumen del día. Se lee de la base de datos, no de la
    // memoria, que puede ir por detrás de lo que se acaba de aplicar.
    const d=db(),tz=getCache().settings?.timezone,quitadas=[],dias=new Set(),cards=[];
    const guardadas=await getAll(d,'cards');for(const c of guardadas)if((c.monkeyHistory||[]).some(x=>(x.answeredAt||0)>cut))cards.push({...c,monkeyHistory:c.monkeyHistory.filter(x=>(x.answeredAt||0)<=cut)});
    for(const r of await getAll(d,'reviews'))if((r.answeredAt||0)>cut){quitadas.push(r);dias.add(localDayKey(r.answeredAt,tz));}
    const quedan=(await getAll(d,'reviews')).filter(r=>(r.answeredAt||0)<=cut),nueva=new Set(guardadas.filter(c=>(c.phase||'new')==='new').map(c=>c.id));
    const sesiones=(await getAll(d,'sessions')).filter(s=>dias.has(s.day)),tareas=await getAll(d,'tasks'),diarios=(await getAll(d,'daily')).filter(x=>dias.has(x.day));
    const tx=d.transaction(['cards','reviews','operations','tasks','sessions','daily'],'readwrite'),os=n=>tx.objectStore(n);
    for(const c of cards)os('cards').put(c);
    for(const r of quitadas){os('reviews').delete(r.id);os('operations').delete(r.operationId||r.id);}
    const borraDia=new Set();
    for(const s of sesiones){const suyas=tareas.filter(t=>t.sessionId===s.id);
      // La lista se hizo después: se borra entera con su resumen y se rehace al abrir. Si no, vuelve cada tarea a como estaba.
      if((s.createdAt||0)>cut){os('sessions').delete(s.id);for(const t of suyas)os('tasks').delete(t.id);if(!quedan.some(r=>localDayKey(r.answeredAt,tz)===s.day))borraDia.add(s.day);continue;}
      for(const t of suyas){if((t.createdAt||0)>cut)os('tasks').delete(t.id);else if((t.completedAt||0)>cut){const {completedAt,operationId,...x}=t;os('tasks').put({...x,status:'pending'});}}
      if(s.status!=='active'&&(s.completedAt||0)>cut){const {completedAt,...x}=s;os('sessions').put({...x,status:'active'});}}
    for(const x of diarios){if(borraDia.has(x.day)){os('daily').delete(x.day);continue;}
      const fuera=quitadas.filter(r=>localDayKey(r.answeredAt,tz)===x.day),hoy=quedan.filter(r=>localDayKey(r.answeredAt,tz)===x.day),largo=r=>r.fromPhase==='review',intro=new Set(x.introducedCardIds||[]);
      const introducedCardIds=[...intro].filter(id=>!nueva.has(id));
      os('daily').put({...x,responses:hoy.length,distinctCards:[...new Set(hoy.map(r=>r.cardId))],introducedCardIds,newIntroduced:Math.max(0,(x.newIntroduced||0)-(intro.size-introducedCardIds.length)),
        newResponses:Math.max(0,(x.newResponses||0)-fuera.filter(r=>intro.has(r.cardId)).length),longResponses:Math.max(0,(x.longResponses||0)-fuera.filter(largo).length),
        longDistinctCards:[...new Set(hoy.filter(largo).map(r=>r.cardId))]});}
    await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=tx.onabort=()=>rej(tx.error);});
    // Que los demás dispositivos dejen de contar las respuestas quitadas: el resumen de un día borrado viaja vacío.
    const vacios=Object.fromEntries([...borraDia].map(day=>[`y:${day}:${deviceId}`,{s:{},m:now}]));
    if(Object.keys(vacios).length){if(nube)await nube('/envio',{dev:deviceId,e:vacios});else await fs.setDoc(fs.doc(logCol),{dev:deviceId,t:fs.serverTimestamp(),e:vacios});for(const k of Object.keys(vacios))delete meta.h[k];}
    for(const k of tocadas)meta.h[k]='volver';await saveMeta();await reload();await flush(true);   // h que no coincide con nada: se envían todas, también las que vuelven a «nueva»
    return tocadas.size;}
  // Tras eliminar algo para siempre aquí: se olvida, para no enviarlo como si hubiera vuelto a «nueva».
  async function forget(keys){if(!meta)await loadMeta();for(const k of keys){delete meta.h[k];delete meta.m[k];}for(const k of Object.keys(meta.h))if(k.startsWith('k:'))delete meta.h[k];await saveMeta();}
  async function stats(){const pending=(await getOne(db(),'settings','syncPending'))?.value||{};const cache=getCache();return {progress:cache.cards.filter(c=>c.phase&&c.phase!=='new').length,pending:Object.keys(pending).length,lastSent:lastFlush,lastRecv};}
  // Con la pestaña oculta no se escucha (no se gastan lecturas en segundo plano); al volver se reengancha desde el último envío recibido.
  function pause(){unsub?.();unsub=null;pausado=true;}
  function resume(){pausado=false;if(stopped||!startedOk)return;if(nube){traerNube().catch(e=>{console.warn('[Monkey] sincronización (nube):',e);onStatus('error',e);});return;}if(unsub)return;listen();}
  function stop(){stopped=true;clearTimeout(timer);clearTimeout(retry);clearInterval(sondeo);unsub?.();unsub=null;}
  return {start,flush,schedule:()=>schedule(),flushNow:()=>flush(true),stop,pause,resume,applyPending,compact,resync,volverA,stats,forget,acquireLease,renewLease,releaseLease,conflicts,resolveConflict};
}
