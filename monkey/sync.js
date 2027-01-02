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

import {getAll,getOne,putOne,softDeleteMany,undoDeleteMany} from './storage.js?v=1';
import {localDayKey} from './core.js?v=1';
import {} from './gana.js?v=1';   // deja globalThis.Gana (también es un script normal para la mudanza)
import {planTrasSincronizar} from './plan.js?v=1';
const {gana,sabeMas}=globalThis.Gana;

// Nombres cortos para que cada tarjeta ocupe poco (~150–250 bytes estudiada; las nuevas sin tocar no se suben).
const SHORT={movedDeckId:'mv',phase:'p',stepIndex:'si',nominalInterval:'ni',frozenInterval:'fi',dueAt:'da',dueDay:'dd',dueKind:'dk',dueGap:'dg',suspended:'su',introducedDay:'iy',introducedAt:'ia',
  lastAnsweredAt:'la',firstAnsweredAt:'fa',lastGrade:'lg',schedulerAlgorithmVersion:'av',buried:'bu',buriedUntilDay:'bd',sourceReviewCount:'sr',monkeyReviewCount:'mr',monkeyAgain:'ma',
  monkeyHard:'mh',monkeyGood:'mg',monkeyLapses:'ml',monkeyScoreSum:'ms',reviewCount:'rc',lapses:'lp',reviewFailures:'rf',totalResponses:'tr',totalAgain:'ta',totalHard:'th',totalGood:'tg',scoreSum:'ss',fsrsS:'fs',fsrsD:'fd',catchUp:'cu',catchFrom:'cf',leechAck:'lk',bienSeguidas:'bs',deshechaEn:'dh',largaMal:'lm'};
const CARD_KEYS=Object.keys(SHORT),LONG=Object.fromEntries(Object.entries(SHORT).map(([k,v])=>[v,k]));
// Valores de una tarjeta nueva sin estudiar: no se envían (si falta un campo, vale esto).
// Contadores juntos en una sola cadena «14,1,,14,…» y fechas en base 36: ~250 bytes por tarjeta estudiada.
const COUNTERS=['reviewCount','lapses','reviewFailures','totalResponses','totalAgain','totalHard','totalGood','scoreSum','monkeyReviewCount','monkeyAgain','monkeyHard','monkeyGood','monkeyLapses','monkeyScoreSum','sourceReviewCount'];
const TIMES=['dueAt','lastAnsweredAt','firstAnsweredAt','introducedAt','deshechaEn'];   // deshechaEn: cuándo se reinició o se volvió atrás a propósito (comprobar.js)
const DEFAULTS={phase:'new',nominalInterval:0,dueAt:0,dueKind:'new',sourceReviewCount:0,monkeyReviewCount:0,monkeyAgain:0,monkeyHard:0,monkeyGood:0,monkeyLapses:0,monkeyScoreSum:0,reviewCount:0,lapses:0,reviewFailures:0,totalResponses:0,totalAgain:0,totalHard:0,totalGood:0,scoreSum:0};
const LOCAL_ONLY=new Set(['revision','plannedDay','previousPlannedDay','planDateChangedAt','monkeyHistory','orphan','conflict','generation','key','deckPath','deckName','recentHistory']);
const SETTINGS_KEYS=['week','weekAt','globalNewLimit','minimumNewWithBacklog','cardTheme','timezone','calendarConfigVersion','calendarMode','maxInterval','scheduler','schedulerChosen','fsrsMaxInterval','desiredRetention','loadPlan','examDate','minutosDia','tarjetasDia','techoDia','empieza','temas'];
// En la nube, envíos de ≤ 100 KB (19/12): el servidor gratuito tiene 10 ms de procesador por petición y uno de 700 KB no le daba
// tiempo a leerlo (el navegador lo veía como «sin conexión»). Reenviar todo de golpe, como tras una versión nueva, va en varios.
const ENVIO_NUBE=100_000;
// MAX_BYTES cuenta caracteres y Firestore admite 1 MiB en bytes: con tildes y textos largos, 700.000 caracteres pasaban (19/12).
const PAUSA=20_000,THROTTLE_MS=5*60_000,MAX_LOG=250,KEEP_LOG_MS=2*864e5,MAX_ENTRY=1500,MAX_BYTES=300_000,DAILY_DAYS=90;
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
  // Hora del último cambio (como el «mod» de Anki): con la misma respuesta, gana el cambio más reciente. Solo si la tarjeta ya viaja:
  // una nueva sin tocar sigue sin subirse.
  if(c.updatedAt&&Object.keys(s).length)s.ut=Math.round(c.updatedAt).toString(36);
  if(!c.generation||c.localContentOverride||c.contentReplacedAt){const x={};for(const [k,v] of Object.entries(c))if(!CARD_KEYS.includes(k)&&!LOCAL_ONLY.has(k)&&k!=='deletedAt'&&k!=='id')x[k]=v;s.x=clean(x);}return s;}
export function expandCard(s){const e={};for(const [k,v] of Object.entries(s||{}))if(LONG[k])e[LONG[k]]=TIMES.includes(LONG[k])?parseInt(v,36):v;if(s?.n){s.n.split(',').forEach((v,i)=>{if(v!=='')e[COUNTERS[i]]=Number(v);});}return e;}
const isPlainNew=s=>!Object.keys(s).length;
// Lo que se envía cuando una tarjeta vuelve de verdad a «nueva» (deshacer su primera respuesta, «Volver a como estaba»). Las demás claves
// no están: al aplicarla quedan los valores de una nueva. Una tarjeta que simplemente falta no se envía (ver changedStates).
export const NUEVA=Object.freeze({nv:1});
// Extensiones (19/12): que falte la unión en un envío no la quita (lo que falta no dice nada); separar viaja como extSuelta (cuándo), y
// «enchufada» como 1 o 0, para que apagarla también llegue (un false no viajaría).
export function deckState(d){const x={};for(const [k,v] of Object.entries(d))if(!['children','revision','generation','key','id'].includes(k))x[k]=v;if(d.extOf)x.extOn=d.extOn?1:0;return clean(x);}
export function noteState(n){const x={};for(const [k,v] of Object.entries(n))if(!['revision','generation','key','id'].includes(k))x[k]=v;return clean(x);}
// El método de estudio solo cambia si el otro dispositivo lo trae (uno con versión vieja no lo borra).
const KEEP_IF_MISSING=new Set(['temas','empieza','weekAt','techoDia','scheduler','schedulerChosen','fsrsMaxInterval','desiredRetention','maxInterval','calendarMode']);
// Historial completo, como el de Anki (19/12): las respuestas de este dispositivo agrupadas por día (r:día:dispositivo), para que una
// copia de cualquier dispositivo lleve las de todos y se pueda rehacer el estado de una tarjeta. Una fila por día, no una por respuesta:
// en la nube, estudiar un día entero añade una sola fila. Cada respuesta: [tarjeta, hora, nota, fase a la que pasa, intervalo, día que toca,
// fase de la que venía] (hora e intervalo en base 36; nota, su inicial; fases: n nueva, l aprendizaje, e reaprendizaje, r repaso). Solo las de Monkey: las traídas de Anki ya están en su mazo. Solo en la nube de
// Cloudflare (Firestore ya va justo de lecturas). Lo de los otros dispositivos se guarda en ajustes (syncHistorial), sin mezclarlo con lo de aquí.
let memoHistorial=null;   // se rehace solo si cambia la lista de respuestas (se lee en cada envío y en cada recepción)
const FASE={new:'n',learning:'l',relearning:'e',review:'r'};
export function historialPorDias(cache,deviceId){const L=cache.reviews||[],tz=cache.settings?.timezone||'Europe/Madrid',m=memoHistorial;
  const sigue=m&&m.L===L&&m.n<=L.length&&m.tz===tz&&m.dev===deviceId;if(sigue&&m.n===L.length)return m.out;const dias={};
  for(const r of sigue?L.slice(m.n):L){   // al responder solo se añade al final: se suma lo nuevo sin rehacer el resto (22/12)
    if(!r.operationId||r.source||!r.answeredAt)continue;const d=localDayKey(r.answeredAt,tz);
    (dias[d]||=[]).push([r.cardId,Math.round(r.answeredAt).toString(36),(r.grade||'good')[0],FASE[r.toPhase]||'',Math.round(Number(r.intervalMs)||0).toString(36),r.dueDay||'',FASE[r.fromPhase]||'']);}
  const out=sigue?{...m.out}:{};for(const [d,x] of Object.entries(dias))out[`r:${d}:${deviceId}`]=[...(out[`r:${d}:${deviceId}`]||[]),...x].sort((a,b)=>parseInt(a[1],36)-parseInt(b[1],36));
  memoHistorial={L,n:L.length,tz,dev:deviceId,out};return out;}
export function settingsState(s){const o={};for(const k of SETTINGS_KEYS)o[k]=s[k];return clean(o);}
const needsNote=n=>!n.generation||n.localContentOverride||n.contentReplacedAt;
// Contenido sustituido al importar (11/12): un dispositivo que aún no se ha enterado no debe devolver el contenido viejo.
const xViejo=(local,x)=>!!(local?.contentReplacedAt&&x&&!((x.contentReplacedAt||0)>=local.contentReplacedAt));

// Aplica el estado remoto a una tarjeta local (devuelve la tarjeta nueva o null si no existe aquí y no trae contenido).
export function applyCardState(local,s,id){if(!local&&!s.x)return null;const c={...(local||{}),...(local?{}:s.x),id},e=expandCard(s);
  if(local&&s.x&&!xViejo(local,s.x))Object.assign(c,s.x);for(const k of CARD_KEYS){if(k in e)c[k]=e[k];else if(k in DEFAULTS)c[k]=DEFAULTS[k];else delete c[k];}
  if(s.ut)c.updatedAt=parseInt(s.ut,36);if(c.movedDeckId)c.deckId=c.movedDeckId;c.recentHistory=unpackHistory(s.h,e.lastAnsweredAt||0);if(s.del)c.deletedAt=s.del;else c.deletedAt=null;c.revision=(local?.revision||0)+1;return c;}
// ¿Gana lo remoto? Si aquí no ha cambiado nada desde la última sincronización, sí. Si las dos han cambiado, gana la respuesta más reciente.
export function remoteWins({localChanged,localCard,remote,storedM}){if((remote.m||0)<(storedM||0))return false;if(!localChanged)return true;
  const la=localCard?.lastAnsweredAt||0,ra=remote.s?.la?parseInt(remote.s.la,36):0;if(ra!==la)return ra>la;return (remote.m||0)>(localCard?.updatedAt||0);}

// Une las respuestas recientes de los dos dispositivos sin duplicarlas y sin perder ninguna.
export function mergeRecentHistories(a,b){
  const seen=new Map();
  for(const x of [...(a||[]),...(b||[])]){
    if(!x)continue;const answeredAt=Number(x.answeredAt)||0,grade=x.grade||'good',key=answeredAt+'|'+grade;
    if(!seen.has(key))seen.set(key,{...x,answeredAt,grade});
  }
  return [...seen.values()].sort((x,y)=>x.answeredAt-y.answeredAt).slice(-10);
}
/** Ruta de Firestore del espacio de sincronización: Madrid en monkey/{pid}; otra oposición en monkey/{pid}/opos/{scope}. */
export function rutaSync(ctx){const pid=String(ctx?.pid||'');const sc=String(ctx?.scope||'').replace(/[^a-z0-9_-]/gi,'');return sc?['monkey',pid,'opos',sc]:['monkey',pid];}
export function createSync({getDb,ctx,deviceId,getCache,reload,onRemote,onStatus=()=>{}}){
  // ctx.nube (18/12): la sincronización va al servidor de Cloudflare (servidor/src/monkey.js) en vez de a Firestore. Sin escucha en tiempo
  // real: se pregunta al abrir, al volver a la pestaña y cada SONDEO mientras está abierta. Firestore, si está,
  // se lee una única vez: al subir por primera vez a la nube lo que había allí. Ya no recibe copia de cada envío (23/12): con todos en la
  // nube nadie la limpiaba y habría parado la copia semanal (scripts/copia.mjs, TOPE). Para volver atrás, la vuelta en el tiempo de D1.
  const {fs,db:fdb,pid,nube}=ctx;const seg=rutaSync(ctx);const base=fs?fs.doc(fdb,...seg):null,logCol=fs?fs.collection(fdb,...seg,'log'):null,snapCol=fs?fs.collection(fdb,...seg,'snap'):null;
  let sondeo=null,pausado=false,limpieza=null;
  let lastRecv=0,meta=null,unsub=null,timer=null,lastFlush=0,flushing=null,pulling=null,stopped=false,logCount=0,retry=null,fails=0,startedOk=false;
  // Si algo falla (sin conexión, reglas aún no publicadas…), se reintenta solo: 20 s, 1 min, 3 min, 10 min.
  function retryLater(){if(stopped||retry)return;const ms=[20_000,60_000,180_000,600_000][Math.min(fails++,3)];retry=setTimeout(()=>{retry=null;start().catch(()=>{});},ms);}
  const db=()=>getDb();
  async function loadMeta(){meta=(await getOne(db(),'settings','syncMeta'))?.value||{lastT:0,seen:[],h:{},m:{}};meta.h=meta.h||{};meta.m=meta.m||{};delete meta.la;meta.seen=meta.seen||[];return meta;}
  // La huella (h) de lo último que se ha intercambiado de cada cosa.
  function sincronizado(k,st){meta.h[k]=hash(JSON.stringify(st));}
  const saveMeta=()=>putOne(db(),'settings',{key:'syncMeta',value:meta});

  // Sin bloqueo entre dispositivos (19/12, como Anki): se puede estudiar en dos a la vez; al juntar, gana la respuesta más reciente y lo
  // estudiado no baja (monkey/gana.js). Así tampoco se gastan lecturas ni escrituras en renovar el bloqueo cada pocos minutos.
  async function conflicts(){try{return await getAll(db(),'conflicts');}catch(e){return [];}}
  // Desde el 18/12 no hay conflictos (como Anki, gana el cambio más reciente): los guardados por versiones anteriores se resuelven al abrir
  // con la misma regla. El historial de aquí se queda: al marcarlos se unió con el del otro. Sin h, se vuelve a enviar y todos quedan igual.
  async function limpiaConflictos(){const L=await conflicts();if(!L.length)return;const by=new Map(getCache().cards.map(c=>[c.id,c])),put=[],fuera=new Set(L);
    for(const x of L){const c=by.get(x.cardId);if(!c){fuera.delete(x);continue;}   // su mazo no está activo: se resuelve cuando lo esté
      if(!c.conflict)continue;const otra=applyCardState(c,x.remote||{},c.id),k='c:'+c.id;
      put.push({...(gana(c,{...otra,updatedAt:x.remoteM},{cambiada:true})?otra:c),recentHistory:c.recentHistory,conflict:false,updatedAt:Date.now()});delete meta.h[k];meta.m[k]=Math.max(meta.m[k]||0,x.remoteM||0);}
    const tx=db().transaction(['cards','conflicts'],'readwrite');for(const c of put)tx.objectStore('cards').put(c);for(const x of fuera)tx.objectStore('conflicts').delete(x.id);
    await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=tx.onabort=()=>rej(tx.error);});await saveMeta();if(put.length)await onRemote({touched:new Set(put.map(c=>c.id))});}

  // Todo lo que hay ahora en este dispositivo, en forma compacta: {clave: estado}.
  // La demo es un simulacro (Pedro, 19/12): sus tarjetas y respuestas se quedan en el dispositivo, sin enviarse ni gastar nube.
  const deDemo=(c,cache=getCache())=>!!cache.demo&&c.collectionId===cache.demo;
  let demoMemo=null;const demoIds=()=>{const c=getCache();if(demoMemo?.cards!==c.cards)demoMemo={cards:c.cards,ids:new Set(c.cards.filter(x=>deDemo(x,c)).map(x=>x.id))};return demoMemo.ids;};
  // Con «yield» en cada tarjeta: de un tirón (deUna) o a trozos (aTrozos), con las mismas cuentas.
  function* pasosEstados(){const cache=getCache(),out={};
    for(const c of cache.cards){if(deDemo(c,cache))continue;const st=cardState(c);if(!isPlainNew(st))out['c:'+c.id]=st;yield;}
    for(const d of cache.decks)out['d:'+d.id]=deckState(d);
    for(const n of cache.notes)if(needsNote(n))out['n:'+n.id]=noteState(n);
    out['s:config']=settingsState(cache.settings);
    // Archivos guardados en Google Drive (mazos .apkg e imágenes): solo los ya subidos (con id) o los borrados.
    for(const [k,v] of Object.entries(cache.driveFiles||{}))if(v&&(v.id||v.del))out['f:'+k]=clean(v);
    const since=new Date(Date.now()-DAILY_DAYS*864e5).toISOString().slice(0,10);
    for(const d of cache.daily)if(d.day>=since&&!d.remote)out[`y:${d.day}:${deviceId}`]=clean({r:d.responses,n:d.newIntroduced,l:d.longResponses});
    if(nube&&cache.historialCompleto)Object.assign(out,historialPorDias(cache.demo?{...cache,reviews:cache.reviews.filter(r=>!demoIds().has(r.cardId))}:cache,deviceId));   // a medio cargar, un día saldría incompleto
    return out;}
  const deUna=g=>{let r;do r=g.next();while(!r.done);return r.value;},localStates=()=>deUna(pasosEstados()),changedStates=()=>deUna(pasosCambios());
  // Cada 8 ms deja pasar a la pantalla: repasar 12.000 tarjetas de un tirón la paraba (22/12). Con prisa (al cerrar o esconder la página), de un
  // tirón. Si entretanto se han recargado las tarjetas (algo de otro dispositivo), se rehace entero: a medias se podría enviar lo viejo como nuevo.
  let soltar=null,prisa=false;
  async function aTrozos(){const L=getCache().cards,g=pasosCambios();let r,t=performance.now();
    while(!(r=g.next()).done)if(!prisa&&performance.now()-t>8){await new Promise(si=>{soltar=si;setTimeout(si,0);});soltar=null;t=performance.now();if(getCache().cards!==L)return changedStates();}
    return r.value;}
  function* pasosCambios(){const all=yield* pasosEstados(),changed={};for(const [k,s] of Object.entries(all)){const h=hash(JSON.stringify(s));if(meta.h[k]!==h)changed[k]=s;yield;}
    // Una tarjeta que vuelve a «nueva» (p. ej., al deshacer su primera respuesta) ya no aparece arriba: se envía con la marca NUEVA.
    // Solo si está aquí y es nueva de verdad (19/12, como Anki: que falte no es borrarla ni reiniciarla). Si falta un momento de la
    // memoria (al reimportar su mazo, con su colección desactivada…), no se envía nada: antes se enviaba vacía y la reiniciaba en todos.
    const ya=new Set([hash('{}'),hash(JSON.stringify(NUEVA))]),aqui=new Set(getCache().cards.filter(c=>!deDemo(c)&&(c.phase||'new')==='new').map(c=>'c:'+c.id));   // «new» ahora: a trozos, puede haberse respondido después de mirarla
    for(const k of Object.keys(meta.h))if(k.startsWith('c:')&&!(k in all)&&aqui.has(k)&&!ya.has(meta.h[k]))changed[k]=NUEVA;
    // Un día cuyas respuestas se han deshecho todas («Volver a como estaba») se envía vacío; solo si el historial ya está entero en memoria.
    const nada=hash('[]'),mio=':'+deviceId;if(getCache().historialCompleto)for(const k of Object.keys(meta.h))if(k.startsWith('r:')&&k.endsWith(mio)&&!(k in all)&&meta.h[k]!==nada)changed[k]=[];return changed;}

  // Enviar lo que ha cambiado (un documento por envío).
  async function flush(force=false,despacio=false){if(stopped)return;if(!despacio){prisa=true;soltar?.();}if(flushing)return flushing;prisa=!despacio;if(!force&&Date.now()-lastFlush<THROTTLE_MS){schedule();return;}
    desde=0;flushing=(async()=>{try{await pulling;const changed=despacio?await aTrozos():changedStates(),keys=Object.keys(changed);if(stopped||!keys.length)return;
      if(!nube&&!meta.snapT&&!(await fs.getDoc(base)).exists()){await compact(true);return;}        // primera vez: se sube una foto completa
      if(nube&&!meta.enNube)return;   // aún no se ha subido lo de antes (lo hace traerNube al empezar)
      const now=Date.now(),m=Object.fromEntries(keys.map(k=>[k,Math.max(now,(meta.m[k]||0)+1)])),parts=splitBySize(keys.map(k=>[k,{s:changed[k],m:m[k]}]),nube?ENVIO_NUBE:MAX_BYTES);   // m siempre sube, aunque el reloj del otro dispositivo vaya adelantado
      for(const part of parts){const e=Object.fromEntries(part);
        if(nube){await nube('/envio',{dev:deviceId,e});}
        else await fs.setDoc(fs.doc(logCol),{dev:deviceId,t:fs.serverTimestamp(),e});}logCount+=parts.length;for(const k of keys){sincronizado(k,changed[k]);meta.m[k]=m[k];}lastFlush=now;await saveMeta();onStatus('ok');
    }catch(e){console.warn('[Monkey] sincronización (envío):',e);onStatus('error',e);schedule(60_000);}finally{flushing=null;}})();return flushing;}
  // En la nube (22/12): lo estudiado se envía a los 20 s de la última respuesta (al dejar el móvil para seguir en el ordenador) y, sin parar de
  // estudiar, cada 5 minutos como mucho desde lo primero sin enviar.
  let desde=0;
  function schedule(ms){if(stopped)return;clearTimeout(timer);if(nube&&ms==null){desde||=Date.now();ms=Math.max(0,Math.min(PAUSA,desde+THROTTLE_MS-Date.now()));}
    timer=setTimeout(()=>flush(true,true),ms??Math.max(5_000,THROTTLE_MS-(Date.now()-lastFlush)));}

  // Aplicar estados remotos con la regla de «gana lo más reciente».
  async function applyEntries(entries,manda=false){const cache=getCache(),current=localStates(),cardsById=new Map(cache.cards.map(c=>[c.id,c]));
    const putCards=[],putDecks=[],putNotes=[],del=[],undel=[],files={},historial={},reenviarClaves=[],pending=(await getOne(db(),'settings','syncPending'))?.value||{};let settings=null,daily={},touched=new Set(),reenviar=false;const applied={},d=db();
    for(const [k,r] of Object.entries(entries)){const localChanged=current[k]&&hash(JSON.stringify(current[k]))!==meta.h[k];const [type,...rest]=k.split(':'),id=rest.join(':');
      // Mazos y notas, como en Anki: si los dos lo han cambiado, gana el cambio hecho más tarde. Si es el de aquí, se vuelve a enviar.
      // Como en Anki, borrar gana a editar: un borrado que llega se aplica y uno de aquí se queda.
      const masReciente=local=>{const borraAlli=!!r.s?.deletedAt,borraAqui=!!local?.deletedAt;if(borraAlli&&!borraAqui)return false;
        if(!localChanged||!((borraAqui&&!borraAlli)||(Number(local?.updatedAt)||0)>(Number(r.s?.updatedAt)||r.m||0)))return false;meta.m[k]=Math.max(meta.m[k]||0,r.m||0);delete meta.h[k];reenviar=true;return true;};
      if(type==='c'){const local=cardsById.get(id),antigua=(r.m||0)<(meta.m[k]||0);
        // Enviada antes que lo último de aquí: no hace falta, salvo que traiga una respuesta que aquí no se conocía (2/1: se envió sin mirar
        // antes la nube). Entonces se toma y se vuelve a enviar, para que también quede en la nube.
        if(antigua&&!(local&&r.s&&sabeMas(local,applyCardState(local,r.s,id))>0))continue;if(antigua)reenviarClaves.push(k);
        // Vacía, de una versión anterior: puede ser una tarjeta que allí faltaba, no un reinicio. No borra lo estudiado: lo de aquí se reenvía.
        if(local?.lastAnsweredAt&&!Object.keys(r.s||{}).length){meta.m[k]=Math.max(meta.m[k]||0,r.m||0);delete meta.h[k];reenviar=true;continue;}
        const next=applyCardState(local,r.s,id);
        if(!next){if(!pending[id]||(pending[id].m||0)<=(r.m||0))pending[id]=r;continue;}
        // Gana lo de aquí: se vuelve a enviar con una marca mayor para que los demás dispositivos queden igual (18/12).
        if(!r.s.ut)next.updatedAt=r.m;   // de versiones anteriores, sin su hora de cambio: la del envío
        if(local&&!gana(local,next,{cambiada:!!localChanged,manda})){meta.m[k]=Math.max(meta.m[k]||0,r.m||0);delete meta.h[k];reenviar=true;continue;}
        if(localChanged)next.recentHistory=mergeRecentHistories(local?.recentHistory,next.recentHistory);   // se respondió en los dos: el historial guarda las dos
        next.conflict=false;if(local&&!!local.deletedAt!==!!r.s.del)(r.s.del?del:undel).push({entityType:'card',id});putCards.push(next);touched.add(id);}
      else if(type==='d'){const local=cache.decks.find(d=>d.id===id);if(!remoteWins({localChanged,remote:r,storedM:meta.m[k]}))continue;if(masReciente(local))continue;if(local&&!!local.deletedAt!==!!r.s.deletedAt)(r.s.deletedAt?del:undel).push({entityType:'deck',id});const nd={...(local||{}),...r.s,id,localContentOverride:true,revision:(local?.revision||0)+1};if('extOn' in r.s)nd.extOn=!!r.s.extOn;
        if(local?.extOf&&!r.s.extOf){if((Number(r.s.extSuelta)||0)>(Number(local.updatedAt)||0)){nd.extOf=null;nd.extOn=null;}   /* la separaron allí, después */
          else{nd.extOf=local.extOf;nd.extOn=local.extOn;reenviarClaves.push(k);}}   /* allí no sabían de la unión: se queda y se les envía */if(!r.s.deletedAt)nd.deletedAt=null;for(const f of ['parentId','newLimit','newLimitUser'])if(!(f in r.s))delete nd[f];putDecks.push(nd);}
      else if(type==='n'){const local=cache.notes.find(n=>n.id===id);if(!remoteWins({localChanged,remote:r,storedM:meta.m[k]}))continue;if(masReciente(local))continue;const nn=xViejo(local,r.s)?{...local,id,revision:(local?.revision||0)+1,deletedAt:r.s.deletedAt}:{...(local||{}),...r.s,id,revision:(local?.revision||0)+1};if(!r.s.deletedAt)nn.deletedAt=null;putNotes.push(nn);}
      else if(type==='s'){if(remoteWins({localChanged,remote:r,storedM:meta.m[k]}))settings=r.s;
        // El plan de nuevas y los días de estudio ganan por fecha propia, vengan de donde vengan: que otro cambio de ajustes no los borre
        // (monkey/plan.js). Si lo que queda no es lo que ha llegado, se le devuelve: si no, el otro seguiría con lo viejo y lo volvería a enviar.
        const cambia=planTrasSincronizar(cache.settings,r.s,settings||cache.settings||{});if(Object.keys(cambia).length){settings={...(settings||settingsState(cache.settings||{})),...cambia};if(Object.keys(cambia).some(c=>JSON.stringify(cambia[c]??null)!==JSON.stringify(r.s[c]??null)))reenviarClaves.push(k);}}
      else if(type==='f'){if(remoteWins({localChanged,remote:r,storedM:meta.m[k]}))files[id]=r.s;}
      else if(type==='k'){}   // recuentos por dispositivo de versiones antiguas: ya no se usan (Google Drive trae el mazo)
      else if(type==='y'){const day=rest[0],dev=rest.slice(1).join(':');if(dev!==deviceId)daily[`${day}|${dev}`]=r.s;}
      else if(type==='r'){const day=rest[0],dev=rest.slice(1).join(':');if(dev!==deviceId)historial[`${day}|${dev}`]=r.s;}
      applied[k]=r;meta.m[k]=Math.max(meta.m[k]||0,r.m||0);}
    if(del.length)await softDeleteMany(d,del,deviceId);if(undel.length)await undoDeleteMany(d,undel,deviceId);
    if(putCards.length||putDecks.length||putNotes.length){const tx=d.transaction(['cards','decks','notes'],'readwrite');for(const c of putCards)tx.objectStore('cards').put(c);for(const x of putDecks)tx.objectStore('decks').put(x);for(const n of putNotes)tx.objectStore('notes').put(n);await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=tx.onabort=()=>rej(tx.error);});}
    if(settings){const cur=(await getOne(d,'settings','config'))?.value||{};await putOne(d,'settings',{key:'config',value:{...cur,...Object.fromEntries(SETTINGS_KEYS.filter(k=>!KEEP_IF_MISSING.has(k)||settings[k]!=null).map(k=>[k,settings[k]??null])),week:settings.week||cur.week}});}
    if(Object.keys(daily).length){const cur=(await getOne(d,'settings','syncDaily'))?.value||{};Object.assign(cur,daily);const since=new Date(Date.now()-DAILY_DAYS*864e5).toISOString().slice(0,10);for(const k of Object.keys(cur))if(k.split('|')[0]<since)delete cur[k];await putOne(d,'settings',{key:'syncDaily',value:cur});}
    if(Object.keys(historial).length){const cur=(await getOne(d,'settings','syncHistorial'))?.value||{};for(const [k,L] of Object.entries(historial)){if(Array.isArray(L)&&L.length)cur[k]=L;else delete cur[k];}await putOne(d,'settings',{key:'syncHistorial',value:cur});}
    const nFiles=Object.keys(files).length;if(nFiles){const cur=(await getOne(d,'settings','driveFiles'))?.value||{};for(const [id,v] of Object.entries(files))cur[id]=v;await putOne(d,'settings',{key:'driveFiles',value:cur});}
    await putOne(d,'settings',{key:'syncPending',value:pending});
    if(reenviar)schedule(1000);
    return {cards:putCards.length,decks:putDecks.length,notes:putNotes.length,settings:!!settings,files:nFiles,touched,applied,reenviarClaves};}
  // Tras aplicar y recargar, lo que hay ahora aquí cuenta como ya sincronizado (evita devolver el mismo cambio en bucle).
  // 18/12 (Pedro, tras la mudanza): si un mazo se instaló mientras llegaban los envíos, sus tarjetas podían quedarse con el estado de la
  // foto (más viejo) y lo más nuevo, guardado aparte como pendiente, no se aplicaba nunca. Tras cada aplicación se repasan los pendientes.
  async function applyAndReload(entries,repasar=true,manda=false){const r=await applyEntries(entries,manda);if(r.cards||r.decks||r.notes||r.settings||r.files)await onRemote(r);const now=localStates();
    for(const [k,v] of Object.entries(r.applied))sincronizado(k,now[k]??v.s);for(const k of r.reenviarClaves||[])delete meta.h[k];if(r.reenviarClaves?.length)schedule(1000);await saveMeta();if(repasar)await applyPending();return r;}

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
    if(fs)all=await todoFirestore();   // si no se puede leer, no se pasa: se reintenta (23/12). Seguir sin ello perdía lo de los mazos no instalados aquí
    const cambiado=changedStates();
    for(const [k,st] of Object.entries(localStates())){if(all[k]&&(all[k].m||0)>(meta.m[k]||0))continue;   // allí hay algo que aquí no ha llegado: se aplica abajo como siempre (y, si choca, conflicto)
      const m=k in cambiado?Math.max(now,(meta.m[k]||0)+1):(meta.m[k]||now);if(!all[k]||(all[k].m||0)<=m)all[k]={s:st,m};}
    for(const part of splitBySize(Object.entries(all),ENVIO_NUBE))await nube('/envio',{dev:deviceId,e:Object.fromEntries(part)});
    const aqui=localStates(),falta=Object.fromEntries(Object.entries(all).filter(([k,v])=>!(k in aqui)||(v.m||0)>(meta.m[k]||0)));
    for(const [k,v] of Object.entries(all))if(k in aqui&&!(k in falta)){meta.m[k]=v.m;sincronizado(k,aqui[k]);}
    if(Object.keys(falta).length)await applyAndReload(falta);   // lo de Firestore más nuevo que lo de aquí, o que aquí faltaba
    meta.enNube=true;lastFlush=now;await saveMeta();}
  // Un dispositivo que se pasa cuando otro ya había pasado la cuenta (23/12): lo que envió a Firebase entretanto lo da por enviado, pero la
  // nube no lo tiene. Lo que allí falta o es más viejo que lo suyo se vuelve a enviar (sale en el envío que sigue a empezar).
  function faltanAlli(r,foto){const all={...foto};for(const x of r.envios)encima(all,x.e);for(const k of Object.keys(localStates()))if(meta.m[k]&&(all[k]?.m||0)<meta.m[k])delete meta.h[k];}
  let trayendo=null;
  function traerNube(){if(trayendo)return trayendo;trayendo=(async()=>{const r=await nube('/cambios?v='+(meta.v||0));
      if(!r.hay&&!meta.enNube){await subirTodo();return;}
      const llega=!meta.enNube,foto=r.foto?await fotoNube():{};if(llega)faltanAlli(r,foto);
      if(r.foto)await applyAndReload(foto);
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
    clearTimeout(limpieza);limpieza=setTimeout(async()=>{if(stopped)return;try{const old=await fs.getDocs(fs.query(logCol,fs.where('t','<',fs.Timestamp.fromMillis(Date.now()-keepMs())),fs.limit(1)));if(old.size)await compact();}catch(e){console.warn('[Monkey] sincronización (limpieza):',e);}},Number(globalThis.__mkCleanupDelay)||20_000);}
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
      for(const [k,v] of Object.entries(merged))if((k.startsWith('c:')&&v.s&&(!Object.keys(v.s).length||v.s.nv))||k.startsWith('k:'))delete merged[k];}   // tarjetas que han vuelto a «nueva»: no ocupan
    const chunks=splitBySize(Object.entries(merged)).map(part=>Object.fromEntries(part)),prevSnap=await fs.getDocs(snapCol);
    const batch=fs.writeBatch(fdb);chunks.forEach((e,i)=>batch.set(fs.doc(snapCol,String(i)),{e,t:fs.serverTimestamp()}));
    prevSnap.forEach(doc=>{if(Number(doc.id)>=chunks.length)batch.delete(doc.ref);});let n=0;old?.forEach(doc=>{if(n++<450)batch.delete(doc.ref);});
    const upTo=Math.max(prunedTo,prevBase.upTo?.toMillis?.()||0);
    batch.set(base,{snapT:fs.serverTimestamp(),upTo:fs.Timestamp.fromMillis(upTo),prunedTo:fs.Timestamp.fromMillis(upTo),chunks:chunks.length,by:deviceId,v:2});await batch.commit();
    if(initial){for(const [k,v] of Object.entries(merged)){sincronizado(k,v.s);meta.m[k]=v.m;}lastFlush=now;}meta.snapT=now;await saveMeta();onStatus('ok');}

  // «Sincronizar ahora»: envía lo de aquí, repasa todo lo que hay en el servidor (foto y envíos, también los de este dispositivo)
  // y aplica solo lo más nuevo que lo ya sincronizado. No olvida meta: hacerlo daba por buena una foto antigua (16/12: ajustes y
  // notas volvían atrás, y lo estudiado después de la foto quedaba en conflicto).
  async function resync(){let reloj;const sinRed=()=>new Error('No hay conexión con el servidor. Tu progreso sigue guardado aquí y se enviará solo cuando vuelva.');
    // Sin red, Firestore no da error: espera. Con el límite, el botón no se queda en «Sincronizando…» para siempre.
    try{const r=await Promise.race([repasar(sinRed),new Promise((_,no)=>{reloj=setTimeout(()=>no(sinRed()),30_000);})]);onStatus('ok');return r;}catch(e){onStatus('error',e);throw e;}finally{clearTimeout(reloj);}}
  // Todo lo que hay en la nube (la foto y los envíos de después).
  async function todoLoDeAlli(sinRed){
    if(nube?!startedOk:!unsub){clearTimeout(retry);retry=null;await start();if(nube?!startedOk:!unsub)throw sinRed();}
    let all;if(nube){try{all=await todoNube();}catch(e){throw sinRed();}}
    else{const logs=await fs.getDocs(logCol);all=await readSnapshot();   // los envíos primero: si otro dispositivo rehace la foto entretanto, no se pierde ninguno
      if(logs.metadata?.fromCache)throw sinRed();
      logs.forEach(doc=>{for(const [k,v] of Object.entries(doc.data().e||{}))if(!all[k]||(all[k].m||0)<=(v.m||0))all[k]=v;});}
    return all;}
  // Sincronización completa, como la de Anki (19/12): para cuando algo no cuadra. «subir»: lo de aquí sustituye a lo de la nube (lo que allí
  // está estudiado y aquí es nuevo, vuelve a nueva). «bajar»: lo de la nube sustituye a lo de aquí. En los dos casos se mantiene la regla de
  // que lo estudiado no baja con la misma última respuesta (gana.js): eso no se pierde nunca.
  async function completa(sentido){const sinRed=()=>new Error('Sin conexión: no se ha podido sincronizar. Inténtalo de nuevo en un momento.');
    await flushing;const all=await todoLoDeAlli(sinRed),L=localStates();
    if(sentido==='subir'){for(const k of Object.keys(L))delete meta.h[k];
      // Lo que la nube tiene más adelantado se marca como deshecho hasta ahora: si no, los demás se quedarían con lo suyo (gana.js).
      const now=Date.now(),d=db(),tx=d.transaction('cards','readwrite');
      for(const c of getCache().cards){const v=all['c:'+c.id];if(!deDemo(c)&&v?.s&&sabeMas(c,applyCardState(c,v.s,c.id))>0)tx.objectStore('cards').put({...c,deshechaEn:now,updatedAt:now});}
      await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=tx.onabort=()=>rej(tx.error);});await reload();
     
      await flush(true);if(Object.keys(changedStates()).length)throw new Error('No se ha podido enviar lo de este dispositivo. Inténtalo de nuevo en un momento.');return;}
    const now=Date.now(),entries={};for(const [k,st] of Object.entries(L)){sincronizado(k,st);delete meta.m[k];}
    for(const [k,v] of Object.entries(all)){delete meta.m[k];entries[k]=v;}
    for(const k of Object.keys(L))if(k.startsWith('c:')&&!(k in all))entries[k]={s:NUEVA,m:now};
    await applyAndReload(entries,true,true);await saveMeta();}
  async function repasar(sinRed){
    const all=await todoLoDeAlli(sinRed);
    const aplica=async vale=>{const c=getCache(),aqui=new Set([...c.cards.map(x=>'c:'+x.id),...c.decks.map(x=>'d:'+x.id),...c.notes.map(x=>'n:'+x.id)]);
      const nuevos=Object.fromEntries(Object.entries(all).filter(([k,v])=>vale(k)&&(v.m||0)>(meta.m[k]||0)&&!((v.s?.del||v.s?.deletedAt)&&!aqui.has(k))));   // lo eliminado para siempre aquí no vuelve a la papelera
      if(Object.keys(nuevos).length)await applyAndReload(nuevos);};
    // Las tarjetas, antes de enviar: si se estudiaron en los dos sitios, se ve el conflicto en vez de pisar la respuesta del otro.
    await aplica(k=>k.startsWith('c:'));
    await flushing;await flush(true);
    if(Object.keys(changedStates()).length)throw new Error('No se ha podido enviar lo de este dispositivo. Inténtalo de nuevo en un momento.');
    await aplica(()=>true);
    // Mazos que aquí son extensiones y en la nube no (19/12: el ordenador las envió a Firestore justo antes de volver a la nube y las dio
    // por enviadas): se vuelven a enviar.
    const L=localStates();let sinUnion=0;for(const [k,st] of Object.entries(L))if(k.startsWith('d:')&&st.extOf&&all[k]?.s?.extOf!==st.extOf){delete meta.h[k];sinUnion++;}
    if(sinUnion){await flush(true);if(Object.keys(changedStates()).length)throw new Error('No se ha podido enviar lo de este dispositivo. Inténtalo de nuevo en un momento.');}
    porRecuperar=descuadre(all);return {faltan:Object.keys(porRecuperar).length,sinUnion};}
  // ¿Cuadra con la nube? (19/12, como la comprobación de Anki al acabar de sincronizar). Tras «Sincronizar ahora», lo de aquí ya está enviado
  // y lo de la nube aplicado: no debería quedar ninguna tarjeta estudiada allí que aquí, con su mazo instalado, salga como nueva.
  // Si queda alguna, la persona elige: recuperarla de la nube (como «bajar» en Anki) o dejar lo de aquí (como «subir»).
  let porRecuperar={};
  function descuadre(all){const c=getCache(),hay=new Set(c.cards.map(x=>x.id)),L=localStates(),nueva=hash(JSON.stringify(NUEVA)),out={};
    for(const [k,v] of Object.entries(all)){if(!k.startsWith('c:')||k in L||!hay.has(k.slice(2)))continue;const s=v.s||{};
      if(s.nv||s.del||!(s.p||s.la))continue;if(meta.h[k]===nueva&&(meta.m[k]||0)>=(v.m||0))continue;   // aquí se reinició después: ya se envió
      out[k]=v;}
    return out;}
  async function recuperar(){const L=porRecuperar;porRecuperar={};for(const k of Object.keys(L))delete meta.m[k];if(Object.keys(L).length)await applyAndReload(L);return Object.keys(L).length;}
  function dejarAqui(){for(const k of Object.keys(porRecuperar))delete meta.h[k];porRecuperar={};schedule(1000);}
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
    const now=Date.now(),entries={};for(const k of tocadas)entries[k]={s:{...(antes[k]?.s||NUEVA),dh:now.toString(36)},m:Math.max(now,(meta.m[k]||0)+1)};   // dh: lo respondido antes de ahora y deshecho no vuelve con «Comprobar colección»   // sin estado antes del corte: vuelve a nueva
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
  function resume(){pausado=false;if(stopped||!startedOk)return;if(nube)return mirar(0);if(unsub)return;listen();}
  const OTRA=[3_000,12_000];let otra=null,veces=0;
  // Al volver a este dispositivo tras un rato: lo que se haya hecho en otro. Devuelve la espera, o null si no hace falta mirar.
  function mirar(edad=PAUSA){if(stopped||!startedOk||!nube||Date.now()-lastRecv<edad)return trayendo;clearTimeout(otra);
    return traerNube().then(()=>{veces=0;},e=>{console.warn('[Monkey] sincronización (nube):',e);onStatus('error',e);
      // Al desbloquear el móvil la red puede tardar en volver: se insiste a los 3 y a los 12 s (30/12). Si no, había que esperar al sondeo o tocar la pantalla.
      if(veces<OTRA.length)otra=setTimeout(()=>{if(!pausado)mirar(0);},OTRA[veces++]);else veces=0;});}
  function stop(){stopped=true;clearTimeout(timer);clearTimeout(retry);clearTimeout(limpieza);clearTimeout(otra);clearInterval(sondeo);unsub?.();unsub=null;}
  return {start,flush,mirar,schedule:()=>schedule(),flushNow:()=>flush(true),stop,pause,resume,applyPending,compact,resync,recuperar,dejarAqui,completa,volverA,stats,forget};
}
