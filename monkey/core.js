export const ALGORITHM_VERSION = 6;
// v6 (3/12): calendario estricto. Los intervalos se cuentan en días de calendario (la memoria no descansa el domingo) y una
// tarjeta nunca vuelve más tarde del tope (16 días): si cae en descanso, se adelanta. La media jornada solo recibe la mitad de carga.
// v5 (3/12): la media jornada cuenta como medio día en los intervalos (días de estudio con peso).
// v4 (2/12): en aprendizaje, «Difícil» baja un escalón (antes se quedaba en el mismo). Nueva + Difícil sigue siendo 12 h.
// v3 (2/12): sin tope diario de repasos; los repasos de 3 días o más se reparten entre los días cercanos según la carga
// de cada día y su jornada (completa = 1, media = 0,5, descanso = 0), para que el sábado lleve la mitad y el lunes no se dispare.
// v2 (2/12): un fallo en un escalón de la escalera de 2 días o más pasa a reaprendizaje (como en repaso),
// y acertar con retraso cuenta los días reales que aguantó la tarjeta.
export const DAY_MS = 86400000;
export const LEARNING_STEPS = [15*60_000, 12*60*60_000, ...Array.from({length:15},(_,i)=>(i+1)*DAY_MS)];
export const DEFAULT_CONFIG = Object.freeze({
  timezone: 'Europe/Madrid',
  week: {1:1,2:1,3:1,4:1,5:1,6:1,0:1},
  learningSteps: LEARNING_STEPS,
  relearningStepMs: 15*60_000,
  globalNewLimit: null, // null = todas las nuevas (2/12)
  minimumNewWithBacklog: 0,
  maxInterval: 16, // tope de días entre dos repasos
  calendarMode: 'strict', // calendario estricto (3/12): días de calendario, tope que nunca se pasa, nunca en descanso (se adelanta)
  capacityTarget: Infinity, // sin tope de repasos (2/12)
  capacityAdaptive: Infinity
});

export function roundHalfUp(n){ return Math.floor(n + 0.5); }
export function relearningIntervals(interval,max=16){
  const I=Math.max(1,Math.min(max,Math.trunc(interval)||1));
  const H=Math.min(I,Math.max(Math.min(3,I),roundHalfUp(3*I/16)));
  const G=Math.min(I,Math.max(Math.min(3,I),H+1,roundHalfUp(10*I/16)));
  return {hard:H,good:G};
}
export function clamp(n,min,max){return Math.max(min,Math.min(max,n));}
export function localDayKey(ms=Date.now(),timeZone=DEFAULT_CONFIG.timezone){
  const p={}; new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ms)).forEach(x=>p[x.type]=x.value);
  return `${p.year}-${p.month}-${p.day}`;
}
export function dayNumber(key){const [y,m,d]=key.split('-').map(Number);return Math.floor(Date.UTC(y,m-1,d)/DAY_MS);}
export function keyFromDayNumber(n){return new Date(n*DAY_MS).toISOString().slice(0,10);}
export function weekday(key){return new Date(dayNumber(key)*DAY_MS).getUTCDay();}
export function effectiveFactor(key,calendar=DEFAULT_CONFIG.week){return Number(calendar[weekday(key)]??1);}
export function nextEffectiveDay(key,calendar=DEFAULT_CONFIG.week,include=false){
  let n=dayNumber(key)+(include?0:1);
  for(let i=0;i<370;i++,n++){const k=keyFromDayNumber(n);if(effectiveFactor(k,calendar)>0)return k;}
  throw new Error('No se encuentra un día efectivo en los próximos 370 días');
}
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
  const fmt=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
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
// Elige, dentro del margen, el día con menos carga relativa a su jornada (media jornada = la mitad de capacidad).
// A igualdad, el día previsto y luego el más cercano. load(dayKey) = tarjetas que ya vencen ese día.
// natural=true: los intervalos se cuentan en días naturales (la memoria no descansa el domingo) y solo se evita caer en día de descanso.
export function balancedDay(start,n,calendar=DEFAULT_CONFIG.week,load=null,natural=false){
  const at=m=>natural?keyFromDayNumber(dayNumber(start)+Math.max(1,Math.round(m))):addEffectiveDays(start,Math.max(.5,m),calendar);
  const nominal=at(n);let w=load?balanceWindow(n):0;if(natural&&effectiveFactor(nominal,calendar)<=0)w=Math.max(w,1);
  // Para que el día de después de un descanso o media jornada no se colapse (3/12): con carga conocida, también las de 1–2 días
  // pueden moverse medio día de estudio (p. ej., las del viernes reparten entre el sábado de media jornada y el lunes).
  const half=!natural&&load?.5:0;
  if(!w&&!half){if(effectiveFactor(nominal,calendar)>0)return nominal;return addEffectiveDays(nominal,1,calendar);}
  const step=natural?1:.5,reach=Math.max(w,half);let best=null,bestScore=Infinity;const seen=new Set();
  const offs=[];for(let off=-reach;off<=reach+1e-9;off+=step)offs.push(off);offs.sort((a,b)=>Math.abs(a)-Math.abs(b)||a-b);for(const off of offs){if(n+off<(natural?1:.5))continue;const k=at(n+off),f=effectiveFactor(k,calendar);if(f<=0||seen.has(k))continue;seen.add(k);
    const score=((Number(load?.(k))||0)+1)/f*(1+.08*Math.abs(off))+(off<0?1e-6:0)+Math.abs(off)*1e-7;if(score<bestScore){bestScore=score;best=k;}}
  return best||addEffectiveDays(nominal,1,calendar);
}
// Calendario estricto (3/12): los días cuentan como días de calendario (la memoria no descansa el domingo) y la tarjeta
// NUNCA vuelve más tarde del tope: si su día cae en descanso, se adelanta al día de estudio anterior. El reparto de carga
// solo mueve dentro de [día previsto − margen, tope] y nunca a un descanso; a igualdad, gana el día más temprano.
export function strictDay(start,n,calendar=DEFAULT_CONFIG.week,load=null,max=16){
  const s0=dayNumber(start),nominal=s0+n,w=load?balanceWindow(n):0,cands=[];
  for(let d=nominal-w;d<=nominal+w;d++){if(d<=s0||d-s0>max)continue;cands.push(d);}
  if(effectiveFactor(keyFromDayNumber(nominal),calendar)<=0)for(let d=nominal-1;d>s0&&d>=nominal-4;d--)if(!cands.includes(d))cands.push(d);
  let best=null,bestScore=Infinity;
  for(const d of cands){const k=keyFromDayNumber(d),f=effectiveFactor(k,calendar);if(f<=0)continue;const off=d-nominal;
    if(!load){const score=Math.abs(off)+(off>0?.5:0);if(score<bestScore){bestScore=score;best=k;}continue;}   // sin datos de carga: el día de estudio más cercano (antes, mejor)
    const score=((Number(load?.(k))||0)+1)/f*(1+.08*Math.abs(off))+(off>0?1e-6:0)+Math.abs(off)*1e-7;if(score<bestScore){bestScore=score;best=k;}}
  if(best)return best;
  // Sin hueco antes (p. ej., 1 día desde el sábado con el domingo de descanso): el primer día de estudio después.
  return nextEffectiveDay(keyFromDayNumber(nominal),calendar,true);
}
export function dueFromInterval(answeredAt,interval,calendar=DEFAULT_CONFIG.week,timeZone=DEFAULT_CONFIG.timezone,load=null,natural=false,strict=false,max=16){
  if(interval<DAY_MS)return {dueAt:answeredAt+interval,dueDay:localDayKey(answeredAt+interval,timeZone),kind:'short'};
  const start=localDayKey(answeredAt,timeZone);
  const n=Math.max(1,Math.round(interval/DAY_MS)),dueDay=strict?strictDay(start,n,calendar,load,max):balancedDay(start,n,calendar,load,natural);
  return {dueAt:instantForDayStart(dueDay,timeZone),dueDay,kind:'calendar'};
}
// Convierte un mapa {día: nº de tarjetas} en la función de carga que usa el reparto.
export function loadFn(dueLoad){if(!dueLoad)return null;if(typeof dueLoad==='function')return dueLoad;return k=>dueLoad[k]||0;}
export function stepDuration(index,steps=LEARNING_STEPS){return steps[clamp(index,0,steps.length-1)];}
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
// ===== Modo FSRS (3/12), para quien estudia más de 12.000 tarjetas: el de Anki (FSRS-4.5, parámetros por defecto),
// retención deseada 90 %, pasos de aprendizaje 1 min y 10 min, reaprendizaje 10 min, y un tope de días elegido por la
// persona («en cuántos días le doy una vuelta a todas»). Como en el modo Monkey, nunca vence en descanso ni más tarde del tope.
export const FSRS_W=[0.4872,1.4003,3.7145,13.8206,5.1618,1.2298,0.8975,0.031,1.6474,0.1367,1.0461,2.1072,0.0793,0.3246,1.587,0.2272,2.8755];
const FSRS_DECAY=-0.5,FSRS_FACTOR=19/81,G={again:1,hard:2,good:3};
export const fsrsR=(t,S)=>Math.pow(1+FSRS_FACTOR*Math.max(0,t)/Math.max(.01,S),FSRS_DECAY);
const fsrsD0=g=>clamp(FSRS_W[4]-(g-3)*FSRS_W[5],1,10);
function fsrsNextD(D,g){const d=D-FSRS_W[6]*(g-3);return clamp(FSRS_W[7]*fsrsD0(3)+(1-FSRS_W[7])*d,1,10);}
function fsrsRecallS(S,D,R,g){return S*(Math.exp(FSRS_W[8])*(11-D)*Math.pow(S,-FSRS_W[9])*(Math.exp(FSRS_W[10]*(1-R))-1)*(g===2?FSRS_W[15]:1)+1);}
function fsrsForgetS(S,D,R){return Math.min(S,FSRS_W[11]*Math.pow(D,-FSRS_W[12])*(Math.pow(S+1,FSRS_W[13])-1)*Math.exp(FSRS_W[14]*(1-R)));}
export function fsrsInterval(S,retention=.9,max=36500){return clamp(Math.round(S/FSRS_FACTOR*(Math.pow(retention,1/FSRS_DECAY)-1)),1,max);}
function answerFsrs(card,grade,answeredAt,cfg){
  const c={...card},fromPhase=c.phase||'new',g=G[grade]||3,MAX=clamp(Math.round(Number(cfg.fsrsMaxInterval)||365),2,36500),ret=clamp(Number(cfg.desiredRetention)||.9,.7,.99);
  const LS=[60_000,10*60_000],RS=10*60_000,elapsed=c.lastAnsweredAt?Math.max(0,(answeredAt-c.lastAnsweredAt)/DAY_MS):0;
  // Tarjetas que vienen del modo Monkey: su memoria se estima con su intervalo actual.
  if(fromPhase!=='new'&&!(c.fsrsS>0)){c.fsrsS=Math.max(.5,Number(c.nominalInterval)||Number(c.frozenInterval)||1);c.fsrsD=5;}
  c.lastGrade=grade;c.schedulerAlgorithmVersion=ALGORITHM_VERSION;c.totalResponses=(c.totalResponses||0)+1;c.totalAgain=(c.totalAgain||0)+(g===1?1:0);c.totalHard=(c.totalHard||0)+(g===2?1:0);c.totalGood=(c.totalGood||0)+(g===3?1:0);
  c.scoreSum=(c.scoreSum||0)+(g===1?0:g===2?.5:1);c.firstAnsweredAt=c.firstAnsweredAt||answeredAt;c.recentHistory=[...(c.recentHistory||[]),{grade,score:g===1?0:g===2?.5:1,answeredAt}].slice(-10);
  let intervalMs,graduated=false;
  if(fromPhase==='new'){c.fsrsS=FSRS_W[g-1];c.fsrsD=fsrsD0(g);c.phase='learning';c.stepIndex=g===3?1:0;intervalMs=g===1?LS[0]:g===2?Math.round((LS[0]+LS[1])/2):LS[1];}
  else{const R=fsrsR(elapsed,c.fsrsS),dayLevel=elapsed>=.9;
    if(dayLevel){if(g===1){c.fsrsS=fsrsForgetS(c.fsrsS,c.fsrsD,R);}else c.fsrsS=fsrsRecallS(c.fsrsS,c.fsrsD,R,g);c.fsrsD=fsrsNextD(c.fsrsD,g);}
    else if(g===1)c.fsrsS=Math.min(c.fsrsS,fsrsForgetS(c.fsrsS,c.fsrsD,R));
    if(fromPhase==='learning'||fromPhase==='relearning'){const steps=fromPhase==='learning'?LS:[RS],k=c.stepIndex||0;
      if(g===1){c.stepIndex=0;intervalMs=steps[0];}
      else if(g===2){intervalMs=k===0&&steps.length>1?Math.round((steps[0]+steps[1])/2):steps[k];}
      else if(k+1<steps.length){c.stepIndex=k+1;intervalMs=steps[k+1];}
      else{c.phase='review';c.stepIndex=null;const I=fsrsInterval(c.fsrsS,ret,MAX);c.nominalInterval=I;intervalMs=I*DAY_MS;graduated=fromPhase==='learning';}}
    else{ // repaso
      if(g===1){c.phase='relearning';c.stepIndex=0;c.lapses=(c.lapses||0)+1;c.reviewFailures=(c.reviewFailures||0)+1;c.frozenInterval=c.nominalInterval||1;intervalMs=RS;}
      else{const I=fsrsInterval(c.fsrsS,ret,MAX);let out=I;
        if(g===2){const prevS=card.fsrsS>0?card.fsrsS:Math.max(.5,Number(card.nominalInterval)||1),goodI=fsrsInterval(fsrsRecallS(prevS,card.fsrsD||5,R,3),ret,MAX);out=Math.min(I,Math.max(1,goodI-1));}
        c.nominalInterval=clamp(out,1,MAX);intervalMs=c.nominalInterval*DAY_MS;}}}
  if(c.phase!=='review'&&intervalMs<DAY_MS)c.nominalInterval=0;
  c.lastAnsweredAt=answeredAt;c.plannedDay=null;
  const due=dueFromInterval(answeredAt,intervalMs,cfg.week,cfg.timezone,loadFn(cfg.dueLoad),true,true,MAX);
  c.dueAt=due.dueAt;c.dueDay=due.dueDay;c.dueKind=due.kind;c.dueGap=due.kind==='calendar'?elapsedEffectiveDays(answeredAt,due.dueAt,cfg.week,cfg.timezone,true):null;
  c.reviewCount=(c.reviewCount||0)+1;c.revision=(c.revision||0)+1;c.updatedAt=answeredAt;
  return {card:c,fromPhase,toPhase:c.phase,intervalMs,due,graduated};
}
export function answerCard(card,grade,answeredAt=Date.now(),config={}){
  if(!['again','hard','good'].includes(grade))throw new Error('Valoración no válida');
  const cfg={...DEFAULT_CONFIG,...config,week:{...DEFAULT_CONFIG.week,...(config.week||{})}};
  if(cfg.scheduler==='fsrs')return answerFsrs(card,grade,answeredAt,cfg);
  const c={...card}; const fromPhase=c.phase||'new';
  c.lastAnsweredAt=answeredAt;c.schedulerAlgorithmVersion=ALGORITHM_VERSION;
  const score=grade==='again'?0:grade==='hard'?.5:1;
  c.totalResponses=(c.totalResponses||0)+1;c.totalAgain=(c.totalAgain||0)+(grade==='again'?1:0);c.totalHard=(c.totalHard||0)+(grade==='hard'?1:0);c.totalGood=(c.totalGood||0)+(grade==='good'?1:0);c.scoreSum=(c.scoreSum||0)+score;
  c.firstAnsweredAt=c.firstAnsweredAt||answeredAt;c.lastGrade=grade;
  c.recentHistory=[...(c.recentHistory||[]),{grade,score,answeredAt}].slice(-10);
  if(fromPhase==='review'&&grade==='again')c.reviewFailures=(c.reviewFailures||0)+1;
  let intervalMs,graduated=false;
  const strict=cfg.calendarMode==='strict',natural=cfg.calendarMode==='natural'||strict,MAX=clamp(Math.round(Number(cfg.maxInterval)||16),2,60),late=elapsedEffectiveDays(card.lastAnsweredAt,answeredAt,cfg.week,cfg.timezone,natural);
  // Días de retraso reales: los que pasaron más allá del día que se le asignó (el reparto puede mover ±1–2 días sin que eso cuente como retraso).
  const planned=Number.isFinite(card.dueGap)?card.dueGap:null,overdueBy=d=>Math.max(0,late-(planned??d));
  if(fromPhase==='new'){
    c.phase='learning';c.stepIndex=0;
    if(grade==='again'){c.stepIndex=0;intervalMs=cfg.learningSteps[0];}
    else if(grade==='hard'){c.stepIndex=1;intervalMs=cfg.learningSteps[1];}
    else {c.stepIndex=2;intervalMs=cfg.learningSteps[2];}
  } else if(fromPhase==='learning'){
    const k=c.stepIndex||0,steps=cfg.learningSteps.filter(ms=>ms<MAX*DAY_MS);
    if(grade==='again'){
      const stepMs=steps[k]||0;
      if(stepMs>=2*DAY_MS){c.phase='relearning';c.stepIndex=0;c.frozenInterval=clamp(Math.round(stepMs/DAY_MS),1,MAX);c.lapses=(c.lapses||0)+1;intervalMs=cfg.relearningStepMs;}
      else {c.stepIndex=0;intervalMs=steps[0];}
    }
    else if(grade==='hard'){c.stepIndex=Math.max(0,k-1);intervalMs=steps[c.stepIndex];}   // Difícil: baja un escalón (desde 15 min se queda en 15 min)
    else if(k>=steps.length-1){c.phase='review';c.stepIndex=null;c.nominalInterval=MAX;c.frozenInterval=null;intervalMs=MAX*DAY_MS;graduated=true;}
    else {c.stepIndex=k===0?2:k+1;
      // Acierto con retraso: si aguantó más días de los previstos, el siguiente escalón es al menos «días reales + 1».
      const stepDays=Math.round((steps[k]||0)/DAY_MS);if(stepDays>=1&&overdueBy(stepDays)>0){const target=stepDays+overdueBy(stepDays)+1;let idx=steps.findIndex((ms,i)=>i>k&&ms>=target*DAY_MS);if(idx<0||target>=MAX)idx=steps.length;c.stepIndex=Math.max(c.stepIndex,idx);}
      if(c.stepIndex>=steps.length){c.phase='review';c.stepIndex=null;c.nominalInterval=MAX;c.frozenInterval=null;intervalMs=MAX*DAY_MS;graduated=true;}else intervalMs=steps[c.stepIndex];}
  } else if(fromPhase==='review'){
    const I=clamp(c.nominalInterval||1,1,MAX);
    if(grade==='again'){c.phase='relearning';c.stepIndex=0;c.frozenInterval=I;c.lapses=(c.lapses||0)+1;intervalMs=cfg.relearningStepMs;}
    else {c.nominalInterval=grade==='hard'?Math.max(1,I-1):Math.min(MAX,I+1+overdueBy(I));intervalMs=c.nominalInterval*DAY_MS;}
  } else if(fromPhase==='relearning'){
    const I=clamp(c.frozenInterval||c.nominalInterval||1,1,MAX);
    if(grade==='again'){c.stepIndex=0;intervalMs=cfg.relearningStepMs;}
    else {const r=relearningIntervals(I,MAX);c.phase='review';c.stepIndex=null;c.nominalInterval=grade==='hard'?r.hard:r.good;c.frozenInterval=null;intervalMs=c.nominalInterval*DAY_MS;}
  } else throw new Error(`Fase desconocida: ${fromPhase}`);
  if(c.phase==='learning')c.nominalInterval=intervalMs>=DAY_MS?Math.round(intervalMs/DAY_MS):0;
  if(c.phase==='relearning'&&intervalMs<DAY_MS)c.nominalInterval=0;
  c.plannedDay=null;
  c.calendarConfigVersion=cfg.calendarConfigVersion||c.calendarConfigVersion||1;
  const due=dueFromInterval(answeredAt,intervalMs,cfg.week,cfg.timezone,loadFn(cfg.dueLoad),natural,strict,MAX);
  c.dueAt=due.dueAt;c.dueDay=due.dueDay;c.dueKind=due.kind;c.dueGap=due.kind==='calendar'?elapsedEffectiveDays(answeredAt,due.dueAt,cfg.week,cfg.timezone,natural):null;c.reviewCount=(c.reviewCount||0)+1;
  c.revision=(c.revision||0)+1;c.updatedAt=answeredAt;
  return {card:c,fromPhase,toPhase:c.phase,intervalMs,due,graduated};
}
export function masteryIndex(card){
  const total=card.totalResponses||0;if(!total)return {value:50,recent:0.5,historical:0.5,confidence:0,trend:0,regularity:0};
  const h=(card.scoreSum||0)/total,history=card.recentHistory||[];let numerator=0,denominator=0;
  for(let i=0;i<history.length;i++){const weight=(i+1)/10;numerator+=(history[i].score??(history[i].grade==='again'?0:history[i].grade==='hard'?.5:1))*weight;denominator+=weight;}
  const r=denominator?numerator/denominator:h,c=Math.min(1,total/10);const value=Math.round(50+c*(100*(.65*r+.35*h)-50));const vals=history.map(x=>x.score??(x.grade==='again'?0:x.grade==='hard'?.5:1)),mean=vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:0.5,variance=vals.length?vals.reduce((a,b)=>a+(b-mean)**2,0)/vals.length:0;return {value:clamp(value,0,100),recent:r,historical:h,confidence:c,trend:r-h,regularity:1-Math.min(1,Math.sqrt(variance)*2)};
}
export function classifyCard(card,day=localDayKey()){
  if(!card||card.deletedAt||card.tombstone||card.suspended||card.orphan||card.conflict||(card.buried&&(!card.buriedUntilDay||card.buriedUntilDay>=day)))return null;
  if(card.phase==='new')return 'new';
  if(card.phase==='learning'||card.phase==='relearning')return 'learning';
  if(card.phase==='review')return 'review';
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
export function createOperationId(deviceId='device'){return `${deviceId}:${Date.now().toString(36)}:${cryptoRandom()}`;}
function cryptoRandom(){const a=new Uint32Array(2);if(globalThis.crypto?.getRandomValues)crypto.getRandomValues(a);else {a[0]=Math.random()*0xffffffff;a[1]=Math.random()*0xffffffff;}return [...a].map(x=>x.toString(36)).join('');}
