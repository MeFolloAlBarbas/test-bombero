export const ALGORITHM_VERSION = 14;
// v14 (23/12, Pedro: «no quiero que haya saltos tan grandes de repente»): «Bien» sube un solo paso desde el plazo que tenía, aunque se acierte con
// retraso (antes, una de 2 días acertada a los 10 saltaba a 12; ahora, a 3). El retraso sí cuenta en la memoria. Ninguna fecha puesta se mueve.
// v13 (22/12, Pedro): un solo método. Monkey y FSRS se unen: la memoria de cada tarjeta (fsrsS, días que aguanta; fsrsD, lo difícil que es)
// dice cuándo volverá, y la escalera ESCALERA hace de freno: aunque la memoria diera para más, se sube un paso cada vez. Las que cuestan van
// más despacio. Siguen las reglas de Monkey: «Otra vez» 15 min, «Difícil» nunca como otro botón, máximo entre repasos y plazos en días de
// estudio. Ya no se elige método. Ninguna fecha puesta se mueve: la memoria de las tarjetas ya empezadas se estima al responderlas.
// v12 (17/12, Pedro): fuera las medias jornadas. Un día es de estudio o de descanso; un 0,5 guardado cuenta como estudio. Al repartir,
// ese día recibe lo mismo que los demás. Ninguna fecha ya puesta se mueve.
// v11 (16/12, Pedro): en el método Monkey todos los plazos, del primero al máximo, se cuentan en días de estudio: los de descanso
// no cuentan (16 días con el domingo libre son 18 o 19 de calendario). La media jornada cuenta como un día. Así, con todas
// aprendidas, cada día de estudio tocan las tarjetas / 16, sean cuales sean los descansos. FSRS sigue en días de calendario, porque
// su modelo de memoria los necesita. Se quita el modo examen (v9) hasta que haya fecha. Ninguna fecha ya puesta se mueve.
// v10 (16/12, Pedro): «Difícil» nunca coincide con otro botón. En la escalera no baja de 12 h (antes, desde 15 min o 12 h daba los
// mismos 15 min que «Otra vez»); tras un fallo en repaso da siempre menos que «Bien» (12 h, 1 o 2 días cuando «Bien» da 1, 2 o 3).
// Ninguna fecha ya puesta se mueve.
// v8 (11/12): (1) Tras un fallo, la vuelta en repaso también acelera: cada «Bien» seguido suma 1, 2, 2, 3, 3… días (antes +1)
// hasta el tope. (2) Las tarjetas que ya van al tope pueden adelantarse hasta 8 días si el día está más libre (antes 2), con
// poca penalización: así el lunes y el martes, que no reciben tarjetas del domingo, dejan de quedarse cortos y el viernes y el
// sábado de ir cargados. Simulación a largo plazo (5.000 tarjetas, 360 días): de L 427 · V 594 a L 488 · V 527; −4 % de respuestas.
// v7 (11/12): (1) Escalera que acelera: en aprendizaje, cada «Bien» seguido salta más escalones (1, 2, 2, 3, 3, 4…: una tarjeta que
// siempre se acierta vuelve a 1, 2, 4, 6, 9 y 12 días y se gradúa con el tope); «Difícil» u «Otra vez» reinician la racha y se vuelve
// a subir de uno en uno. La racha se guarda en bienSeguidas y solo vale si la última nota fue «Bien» (si otro dispositivo con la
// versión anterior respondió otra cosa, se ignora). Las tarjetas que ya están en la escalera siguen en su escalón.
// (2) Al repartir, la media jornada pesa algo más (capacidad^1,25), para que el sábado no vaya más cargado que un día entero.
// En simulación con 10.000 tarjetas: −12 % de respuestas al día y el sábado parejo; los olvidos al volver otro día pasan del 6,2 al 7,7 %.
// Ninguna fecha ya puesta se mueve.
// v6 (3/12): calendario estricto. Los intervalos se cuentan en días de calendario (la memoria no descansa el domingo) y una
// tarjeta nunca vuelve más tarde del tope (16 días): si cae en descanso, se adelanta. La media jornada solo recibe la mitad de carga.
// v5 (3/12): la media jornada cuenta como medio día en los intervalos (días de estudio con peso).
// v4 (2/12): en aprendizaje, «Difícil» baja un escalón (antes se quedaba en el mismo). Nueva + Difícil sigue siendo 12 h.
// v3 (2/12): sin tope diario de repasos; los repasos de 3 días o más se reparten entre los días cercanos según la carga
// de cada día y su jornada (completa = 1, media = 0,5, descanso = 0), para que el sábado lleve la mitad y el lunes no se dispare.
// v2 (2/12): un fallo en un escalón de la escalera de 2 días o más pasa a reaprendizaje (como en repaso),
// y acertar con retraso cuenta los días reales que aguantó la tarjeta.
export const DAY_MS = 86400000;
const OTRA_VEZ=15*60_000,MEDIO_DIA=12*60*60_000;
// Pasos de una tarjeta que siempre se acierta, en días de estudio. Se adaptan al máximo elegido: después de 12, cada salto crece (17, 23, 30,
// 39, 51…), y el penúltimo se quita si queda pegado al máximo. Con 7: 1, 2, 3, 5, 7. Con 16: 1, 2, 3, 5, 8, 12, 16. Con 30: … 12, 17, 23, 30.
export const ESCALERA=[1,2,3,5,8,12];
export function pasoTras(dias,max=16){let a=0,b=0,salto=4;for(let i=0;b<=dias&&b<max;i++){a=b;b=i<ESCALERA.length?ESCALERA[i]:a+(salto=Math.max(salto+1,Math.round(a*.3)));}
  return max-b<=(b-a)/3?max:b;}
export const DEFAULT_CONFIG = Object.freeze({
  timezone: 'Europe/Madrid',
  week: {1:1,2:1,3:1,4:1,5:1,6:1,0:1},
  globalNewLimit: null, // null = todas las nuevas (2/12)
  minimumNewWithBacklog: 0,
  maxInterval: 16, // tope entre dos repasos (días de estudio)
  calendarMode: 'strict', // calendario estricto (3/12): días de calendario, tope que nunca se pasa, nunca en descanso (se adelanta)
  capacityTarget: Infinity, // sin tope de repasos (2/12)
  capacityAdaptive: Infinity
});

export function roundHalfUp(n){ return Math.floor(n + 0.5); }
export function clamp(n,min,max){return Math.max(min,Math.min(max,n));}
// Formateadores de fecha reutilizados (11/12): crear un Intl.DateTimeFormat es caro y localDayKey se llama cientos de veces por tarjeta
const FMT=new Map();
function fmtDe(tipo,timeZone){const k=tipo+'|'+timeZone;let f=FMT.get(k);if(!f){f=new Intl.DateTimeFormat('en-CA',tipo==='d'?{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}:{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});FMT.set(k,f)}return f}
// Las tres se piden millones de veces con los mismos pocos días (30/12): se calcula cada una la primera vez y se recuerda. En localDayKey se recuerda por
// cuartos de hora: ninguna zona horaria cambia de día a mitad de uno.
const DIAS=new Map(),NUMEROS=new Map(),CLAVES=new Map();
export function localDayKey(ms=Date.now(),timeZone=DEFAULT_CONFIG.timezone){
  let D=DIAS.get(timeZone);if(!D)DIAS.set(timeZone,D=new Map());
  const cuarto=typeof ms==='number'?Math.floor(ms/900e3):null;let dia=D.get(cuarto);if(dia)return dia;
  const p={}; fmtDe('d',timeZone).formatToParts(new Date(ms)).forEach(x=>p[x.type]=x.value);
  dia=`${p.year}-${p.month}-${p.day}`;if(cuarto!==null)D.set(cuarto,dia);return dia;
}
export function dayNumber(key){let n=NUMEROS.get(key);if(n===undefined){const [y,m,d]=key.split('-').map(Number);NUMEROS.set(key,n=Math.floor(Date.UTC(y,m-1,d)/DAY_MS));}return n;}
export function keyFromDayNumber(n){let k=CLAVES.get(n);if(k===undefined)CLAVES.set(n,k=new Date(n*DAY_MS).toISOString().slice(0,10));return k;}
export function weekday(key){return new Date(dayNumber(key)*DAY_MS).getUTCDay();}
// Días sueltos (3/12): calendar.dates = {'2026-12-25':0, …} manda sobre el día de la semana (0 descanso, 1 estudio).
// Sin medias jornadas (Pedro, 17/12): un 0,5 guardado de antes cuenta como día de estudio entero.
export function effectiveFactor(key,calendar=DEFAULT_CONFIG.week){const o=calendar?.dates?.[key];return Number(o!=null&&Number.isFinite(Number(o))?o:calendar?.[weekday(key)]??1)>0?1:0;}
export function nextEffectiveDay(key,calendar=DEFAULT_CONFIG.week,include=false){
  let n=dayNumber(key)+(include?0:1);
  for(let i=0;i<370;i++,n++){const k=keyFromDayNumber(n);if(effectiveFactor(k,calendar)>0)return k;}
  throw new Error('No se encuentra un día efectivo en los próximos 370 días');
}
// Cuántos días de estudio hay después de «from» y hasta «to» incluido, y cuál es el n-ésimo después de «from» (negativo, antes).
export function diasDeEstudio(from,to,calendar=DEFAULT_CONFIG.week){let n=0;for(let d=dayNumber(from)+1,b=dayNumber(to);d<=b;d++)if(effectiveFactor(keyFromDayNumber(d),calendar)>0)n++;return n;}
export function shiftEffective(key,k,calendar=DEFAULT_CONFIG.week){let n=dayNumber(key),left=Math.abs(k),step=k<0?-1:1;for(let i=0;i<800&&left>0;i++){n+=step;if(effectiveFactor(keyFromDayNumber(n),calendar)>0)left--;}return keyFromDayNumber(n);}
// Días de estudio con peso (3/12, decisión del usuario): la jornada completa cuenta 1, la media jornada 0,5 y el descanso 0.
// Un intervalo de N días termina en el primer día de estudio en que la suma de pesos llega a N.
export function addEffectiveDays(fromKey,count,calendar=DEFAULT_CONFIG.week){
  let key=fromKey,sum=0;const want=Math.max(0,Number(count)||0);if(want<=0)return key;
  for(let i=0;i<800;i++){key=nextEffectiveDay(key,calendar);sum+=effectiveFactor(key,calendar);if(sum>=want-1e-9)return key;}
  return key;
}
export function instantForDayStart(key,timeZone=DEFAULT_CONFIG.timezone){
  // 00:00 local is resolved by iteratively correcting a UTC guess; handles DST boundaries.
  const [y,m,d]=key.split('-').map(Number); let guess=Date.UTC(y,m-1,d);
  const fmt=fmtDe('t',timeZone);
  for(let i=0;i<4;i++){
    const p={};fmt.formatToParts(new Date(guess)).forEach(x=>p[x.type]=x.value);
    const shown=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);
    const target=Date.UTC(y,m-1,d);
    const delta=target-shown; if(!delta)break; guess+=delta;
  }
  return guess;
}
// Margen de reparto (en días de estudio) según el intervalo, como el «fuzz» de Anki: 3–10 d → ±1; 11–16 d → ±2.
export function balanceWindow(n){if(n<3)return 0;return Math.floor(1+.15*(Math.min(7,n)-2.5)+.1*Math.max(0,Math.min(20,n)-7));}
// v11: elige, dentro del margen y sin pasar del máximo, el día de estudio con menos carga. Con los descansos fuera de la cuenta, ningún día de la semana se queda corto.
export function estudioDay(start,n,calendar=DEFAULT_CONFIG.week,load=null,max=16){
  const w=load?balanceWindow(n):0;let k=start,best=null,bestScore=Infinity;
  for(let m=1;m<=Math.min(Math.max(n,max),n+w);m++){k=nextEffectiveDay(k,calendar);if(m<n-w)continue;const off=m-n;
    const score=((Number(load?.(k))||0)+1)/Math.pow(effectiveFactor(k,calendar),1.25)*(1+.08*Math.abs(off))+(off>0?1e-6:0)+Math.abs(off)*1e-7;if(score<bestScore){bestScore=score;best=k;}}
  return best;
}
export function dueFromInterval(answeredAt,interval,calendar=DEFAULT_CONFIG.week,timeZone=DEFAULT_CONFIG.timezone,load=null,max=16){
  if(interval<DAY_MS)return {dueAt:answeredAt+interval,dueDay:localDayKey(answeredAt+interval,timeZone),kind:'short'};
  const dueDay=estudioDay(localDayKey(answeredAt,timeZone),Math.max(1,Math.round(interval/DAY_MS)),calendar,load,max);
  return {dueAt:instantForDayStart(dueDay,timeZone),dueDay,kind:'calendar'};
}
// Convierte un mapa {día: nº de tarjetas} en la función de carga que usa el reparto.
export function loadFn(dueLoad){if(!dueLoad)return null;if(typeof dueLoad==='function')return dueLoad;return k=>dueLoad[k]||0;}
// Máximo entre repasos. Quien usaba FSRS (hasta el 22/12) conserva el suyo, que va en otro ajuste.
export const topeDe=(cfg={})=>cfg.scheduler==='fsrs'?clamp(Math.round(Number(cfg.fsrsMaxInterval)||365),2,36500):clamp(Math.round(Number(cfg.maxInterval)||16),2,60);
export function previewAnswers(card,config={},now=Date.now()){
  // Los intervalos de cada botón salen de las mismas transiciones que se aplican al responder.
  const labels={again:'Otra vez',hard:'Difícil',good:'Bien'};
  return ['again','hard','good'].map(grade=>{const r=answerCard(card||{phase:'new'},grade,now,config);return {grade,label:labels[grade],intervalMs:r.intervalMs,display:formatInterval(r.intervalMs)};});
}
// Días efectivos transcurridos entre la última respuesta y ahora (los de descanso no cuentan).
export function elapsedEffectiveDays(lastAt,now,calendar=DEFAULT_CONFIG.week,timeZone=DEFAULT_CONFIG.timezone,natural=false){
  if(!lastAt||now<=lastAt)return 0;const from=localDayKey(lastAt,timeZone),to=localDayKey(now,timeZone);if(natural)return Math.max(0,dayNumber(to)-dayNumber(from));let n=0,k=from;
  for(let i=0;i<400&&k<to;i++){k=keyFromDayNumber(dayNumber(k)+1);n+=Math.max(0,effectiveFactor(k,calendar));}return n;
}
// ===== Memoria: FSRS-6 de Anki (parámetros por defecto de Anki 25.07+), que tiene en cuenta los repasos del mismo día. =====
export const FSRS_W=[0.212,1.2931,2.3065,8.2956,6.4133,0.8334,3.0194,0.001,1.8722,0.1666,0.796,1.4835,0.0614,0.2629,1.6483,0.6014,1.8729,0.5425,0.0912,0.0658,0.1542];
const FW=FSRS_W,F_DECAY=-FW[20],F_FACTOR=Math.pow(.9,1/F_DECAY)-1,G={again:1,hard:2,good:3};
export const fsrsR=(t,S)=>Math.pow(1+F_FACTOR*Math.max(0,t)/Math.max(.001,S),F_DECAY);
const fsrsD0=(g,cl=true)=>{const d=FW[4]-Math.exp(FW[5]*(g-1))+1;return cl?clamp(d,1,10):d;};
export function fsrsNextD(D,g){const dd=-FW[6]*(g-3),d=D+dd*(10-D)/9;return clamp(FW[7]*fsrsD0(4,false)+(1-FW[7])*d,1,10);}
export function fsrsRecallS(S,D,R,g){return S*(1+Math.exp(FW[8])*(11-D)*Math.pow(S,-FW[9])*(Math.exp(FW[10]*(1-R))-1)*(g===2?FW[15]:1));}
export function fsrsForgetS(S,D,R){return Math.max(.001,Math.min(FW[11]*Math.pow(D,-FW[12])*(Math.pow(S+1,FW[13])-1)*Math.exp(FW[14]*(1-R)),S/Math.exp(FW[17]*FW[18])));}
export function fsrsShortS(S,g){let inc=Math.exp(FW[17]*(g-3+FW[18]))*Math.pow(S,-FW[19]);if(g>=2)inc=Math.max(1,inc);return Math.max(.001,S*inc);}
export function fsrsInterval(S,retention=.9,max=36500){return clamp(Math.round(S/F_FACTOR*(Math.pow(retention,1/F_DECAY)-1)),1,max);}
const RETENCION=.9;   // se repasa cuando queda un 90 % de probabilidad de acertar
export function answerCard(card,grade,answeredAt=Date.now(),config={}){
  if(!['again','hard','good'].includes(grade))throw new Error('Valoración no válida');
  const fromPhase=card.phase||'new';if(!['new','learning','review','relearning'].includes(fromPhase))throw new Error(`Fase desconocida: ${fromPhase}`);
  const cfg={...DEFAULT_CONFIG,...config,week:{...DEFAULT_CONFIG.week,...(config.week||{})}},tz=cfg.timezone,MAX=topeDe(cfg),g=G[grade],nueva=fromPhase==='new';
  const c={...card},hoy=localDayKey(answeredAt,tz),ultimo=!nueva&&card.lastAnsweredAt?localDayKey(card.lastAnsweredAt,tz):null;
  // Plazo que tenía: 0 si aún no ha pasado de un día (15 min o 12 h). Las de la escalera de antes pueden traer solo su escalón.
  const ant=fromPhase==='relearning'||nueva?0:clamp(Math.trunc(Number(c.nominalInterval)||0)||(c.stepIndex>=2?c.stepIndex-1:fromPhase==='review'?1:0),0,MAX),congelado=clamp(Number(c.frozenInterval)||1,1,MAX);
  delete c.catchUp;delete c.catchFrom;delete c.bienSeguidas;c.stepIndex=null;c.plannedDay=null;
  const score=g===1?0:g===2?.5:1;
  c.lastAnsweredAt=answeredAt;c.firstAnsweredAt=c.firstAnsweredAt||answeredAt;c.lastGrade=grade;c.schedulerAlgorithmVersion=ALGORITHM_VERSION;
  c.totalResponses=(c.totalResponses||0)+1;c.totalAgain=(c.totalAgain||0)+(g===1?1:0);c.totalHard=(c.totalHard||0)+(g===2?1:0);c.totalGood=(c.totalGood||0)+(g===3?1:0);c.scoreSum=(c.scoreSum||0)+score;
  c.recentHistory=[...(c.recentHistory||[]),{grade,score,answeredAt}].slice(-10);
  // Memoria. Lo que ha aguantado va en días de calendario, porque en los descansos también se olvida; el plazo siguiente, en días de estudio (v11).
  const dias=ultimo?Math.max(0,dayNumber(hoy)-dayNumber(ultimo)):ant;let S=c.fsrsS,D=c.fsrsD;
  if(!nueva&&!(D>=1))D=Math.min(9,5+(Number(c.lapses)||0));   // sin memoria guardada (v12 o anterior): se estima; las falladas, más difíciles
  if(!nueva&&!(S>0))S=fromPhase==='relearning'?fsrsForgetS(congelado,D,RETENCION):Math.max(.5,ant);
  const R=nueva?1:fsrsR(dias,S),trasNota=n=>nueva?FW[n-1]:dias===0?fsrsShortS(S,n):n===1?fsrsForgetS(S,D,R):fsrsRecallS(S,D,R,n);
  c.fsrsS=Math.round(trasNota(g)*1e4)/1e4;c.fsrsD=Math.round((nueva?fsrsD0(g):fsrsNextD(D,g))*1e4)/1e4;
  let n=0,intervalMs;   // n: días de estudio; 0, vuelve hoy
  if(g===1){intervalMs=OTRA_VEZ;
    if(ant>=2){c.phase='relearning';c.frozenInterval=ant;c.lapses=(c.lapses||0)+1;if(fromPhase==='review')c.reviewFailures=(c.reviewFailures||0)+1;}
    else c.phase=fromPhase==='relearning'?'relearning':'learning';}
  else{
    // Un paso más que el plazo que tenía. Tras un fallo, como mucho lo que tenía.
    const freno=fromPhase==='relearning'?congelado:ant?pasoTras(ant,MAX):1;
    const segunMemoria=nota=>fsrsInterval(trasNota(nota),RETENCION,MAX);
    const bien=nueva?1:Math.max(ant,Math.min(freno,segunMemoria(3)));
    n=g===3?bien:nueva?0:Math.min(ant||bien-1,bien-1,segunMemoria(2));
    c.frozenInterval=null;c.phase=n?'review':'learning';intervalMs=n?n*DAY_MS:MEDIO_DIA;}
  c.nominalInterval=n;
  c.calendarConfigVersion=cfg.calendarConfigVersion||c.calendarConfigVersion||1;
  const due=dueFromInterval(answeredAt,intervalMs,cfg.week,tz,loadFn(cfg.dueLoad),MAX);
  c.dueAt=due.dueAt;c.dueDay=due.dueDay;c.dueKind=due.kind;c.dueGap=due.kind==='calendar'?diasDeEstudio(hoy,due.dueDay,cfg.week):null;
  c.reviewCount=(c.reviewCount||0)+1;c.revision=(c.revision||0)+1;c.updatedAt=answeredAt;
  return {card:c,fromPhase,toPhase:c.phase,intervalMs,due,graduated:n===MAX&&ant<MAX};
}
export function masteryIndex(card){
  const total=card.totalResponses||0;if(!total)return {value:50,recent:0.5,historical:0.5,confidence:0,trend:0,regularity:0};
  const h=(card.scoreSum||0)/total,history=card.recentHistory||[];let numerator=0,denominator=0;
  for(let i=0;i<history.length;i++){const weight=(i+1)/10;numerator+=(history[i].score??(history[i].grade==='again'?0:history[i].grade==='hard'?.5:1))*weight;denominator+=weight;}
  const r=denominator?numerator/denominator:h,c=Math.min(1,total/10);const value=Math.round(50+c*(100*(.65*r+.35*h)-50));const vals=history.map(x=>x.score??(x.grade==='again'?0:x.grade==='hard'?.5:1)),mean=vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:0.5,variance=vals.length?vals.reduce((a,b)=>a+(b-mean)**2,0)/vals.length:0;return {value:clamp(value,0,100),recent:r,historical:h,confidence:c,trend:r-h,regularity:1-Math.min(1,Math.sqrt(variance)*2)};
}
// Verde = intervalo por encima del 70 % del plazo máximo (con 16 días, más de 11,2), sea cual sea la fase (9/12; desde el
// 16/12 también para las de repaso: una que vuelve del reaprendizaje con 1–3 días sigue en rojo). Solo cambia el color y
// el grupo de los contadores: el algoritmo sigue igual. Main fija el tope con setTopeVerde al cargar los ajustes.
let TOPE_VERDE=16;
export function setTopeVerde(max){const n=Number(max);TOPE_VERDE=Number.isFinite(n)&&n>=2?n:16;}
export function casiMadura(card,max=TOPE_VERDE){return (card?.phase==='learning'||card?.phase==='review')&&(Number(card.nominalInterval)||0)>0.7*max;}
export function classifyCard(card,day=localDayKey()){
  if(!card||card.deletedAt||card.tombstone||card.suspended||card.orphan||card.conflict||(card.buried&&(!card.buriedUntilDay||card.buriedUntilDay>=day)))return null;
  if(card.phase==='new')return 'new';
  if(card.phase==='learning'||card.phase==='relearning'||card.phase==='review')return casiMadura(card)?'review':'learning';
  return null;
}
export function countDeckCards(cards,deckId,descendants,day=localDayKey()){
  const allowed=new Set([deckId,...(descendants||[])]),out={new:0,learning:0,review:0};
  for(const c of cards){if(!allowed.has(c.deckId))continue;const k=classifyCard(c,day);if(k)out[k]++;}
  return out;
}
export function formatInterval(ms){
  if(ms<3600000){const n=Math.max(1,Math.round(ms/60000));return `${n} min`;}
  if(ms<DAY_MS){const h=ms/3600000;return `${Number.isInteger(h)?h:h.toFixed(1).replace('.',',')} h`;}
  const d=Math.round(ms/DAY_MS);return `${d} d`;
}
export function taskOriginCategory(card){return classifyCard(card)||'review';}
// «Otra vez» manda esa tarjeta al final de la cola, sin tocar el orden de las demás.
export function deferTask(tasks,cardId){
  const queue=[...(tasks||[])];
  if(cardId&&queue.length>1){const i=queue.findIndex(t=>t.cardId===cardId);if(i>=0)queue.push(queue.splice(i,1)[0]);}
  return queue;
}
// Orden de la cola de estudio: primero lo que vence antes. Si la última respuesta fue «Otra vez»,
// esa tarjeta pasa al final para poder recorrer las demás antes de repetirla.
export function orderTaskQueue(tasks,{lastCardId=null,lastGrade=null}={}){
  const queue=[...(tasks||[])].sort((a,b)=>(Number(a.dueAt)||0)-(Number(b.dueAt)||0));
  return lastGrade==='again'?deferTask(queue,lastCardId):queue;
}
export function createOperationId(deviceId='device'){return `${deviceId}:${Date.now().toString(36)}:${cryptoRandom()}`;}
function cryptoRandom(){const a=new Uint32Array(2);if(globalThis.crypto?.getRandomValues)crypto.getRandomValues(a);else {a[0]=Math.random()*0xffffffff;a[1]=Math.random()*0xffffffff;}return [...a].map(x=>x.toString(36)).join('');}

// Tareas de una sesión (11/12/2026): una sola regla para «esta tarjeta ya se respondió después de crear la tarea»
// (en otro dispositivo que sincroniza, o por otra tarea) y para «además ya no le toca hoy».
export function respondidaTrasTarea(card,task){return !!card&&(Number(card.lastAnsweredAt)||0)>(Number(task?.createdAt)||0);}
export function tareaCaducada(card,task,now,today){
  if(!respondidaTrasTarea(card,task))return false;
  return card.dueKind==='short'?(Number(card.dueAt)||0)>now+20*60e3:!!card.dueDay&&card.dueDay>today;
}
