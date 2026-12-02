export const ALGORITHM_VERSION = 2;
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
  capacityTarget: 1000,
  capacityAdaptive: 1000
});

export function roundHalfUp(n){ return Math.floor(n + 0.5); }
export function relearningIntervals(interval){
  const I=Math.max(1,Math.min(16,Math.trunc(interval)||1));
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
export function addEffectiveDays(fromKey,count,calendar=DEFAULT_CONFIG.week){
  let key=fromKey,left=Math.max(0,Math.trunc(count));
  while(left>0){key=nextEffectiveDay(key,calendar);left--;}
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
export function dueFromInterval(answeredAt,interval,calendar=DEFAULT_CONFIG.week,timeZone=DEFAULT_CONFIG.timezone){
  if(interval<DAY_MS)return {dueAt:answeredAt+interval,dueDay:localDayKey(answeredAt+interval,timeZone),kind:'short'};
  const start=localDayKey(answeredAt,timeZone);
  const dueDay=addEffectiveDays(start,Math.max(1,Math.round(interval/DAY_MS)),calendar);
  return {dueAt:instantForDayStart(dueDay,timeZone),dueDay,kind:'calendar'};
}
export function stepDuration(index,steps=LEARNING_STEPS){return steps[clamp(index,0,steps.length-1)];}
export function previewAnswers(card,config={},now=Date.now()){
  // Los intervalos de cada botón salen de las mismas transiciones que se aplican al responder.
  const labels={again:'Otra vez',hard:'Difícil',good:'Bien'};
  return ['again','hard','good'].map(grade=>{const r=answerCard(card||{phase:'new'},grade,now,config);return {grade,label:labels[grade],intervalMs:r.intervalMs,display:formatInterval(r.intervalMs)};});
}
// Días efectivos transcurridos entre la última respuesta y ahora (los de descanso no cuentan).
export function elapsedEffectiveDays(lastAt,now,calendar=DEFAULT_CONFIG.week,timeZone=DEFAULT_CONFIG.timezone){
  if(!lastAt||now<=lastAt)return 0;const from=localDayKey(lastAt,timeZone),to=localDayKey(now,timeZone);let n=0,k=from;
  for(let i=0;i<400&&k<to;i++){k=keyFromDayNumber(dayNumber(k)+1);if(effectiveFactor(k,calendar)>0)n++;}return n;
}
export function answerCard(card,grade,answeredAt=Date.now(),config={}){
  if(!['again','hard','good'].includes(grade))throw new Error('Valoración no válida');
  const cfg={...DEFAULT_CONFIG,...config,week:{...DEFAULT_CONFIG.week,...(config.week||{})}};
  const c={...card}; const fromPhase=c.phase||'new';
  c.lastAnsweredAt=answeredAt;c.schedulerAlgorithmVersion=ALGORITHM_VERSION;
  const score=grade==='again'?0:grade==='hard'?.5:1;
  c.totalResponses=(c.totalResponses||0)+1;c.totalAgain=(c.totalAgain||0)+(grade==='again'?1:0);c.totalHard=(c.totalHard||0)+(grade==='hard'?1:0);c.totalGood=(c.totalGood||0)+(grade==='good'?1:0);c.scoreSum=(c.scoreSum||0)+score;
  c.firstAnsweredAt=c.firstAnsweredAt||answeredAt;c.lastGrade=grade;
  c.recentHistory=[...(c.recentHistory||[]),{grade,score,answeredAt}].slice(-10);
  if(fromPhase==='review'&&grade==='again')c.reviewFailures=(c.reviewFailures||0)+1;
  let intervalMs,graduated=false;
  const late=elapsedEffectiveDays(card.lastAnsweredAt,answeredAt,cfg.week,cfg.timezone);
  if(fromPhase==='new'){
    c.phase='learning';c.stepIndex=0;
    if(grade==='again'){c.stepIndex=0;intervalMs=cfg.learningSteps[0];}
    else if(grade==='hard'){c.stepIndex=1;intervalMs=cfg.learningSteps[1];}
    else {c.stepIndex=2;intervalMs=cfg.learningSteps[2];}
  } else if(fromPhase==='learning'){
    const k=c.stepIndex||0,steps=cfg.learningSteps;
    if(grade==='again'){
      const stepMs=steps[k]||0;
      if(stepMs>=2*DAY_MS){c.phase='relearning';c.stepIndex=0;c.frozenInterval=clamp(Math.round(stepMs/DAY_MS),1,16);c.lapses=(c.lapses||0)+1;intervalMs=cfg.relearningStepMs;}
      else {c.stepIndex=0;intervalMs=steps[0];}
    }
    else if(grade==='hard'){c.stepIndex=k===0?1:k;intervalMs=steps[c.stepIndex]??16*DAY_MS;}
    else if(k>=steps.length-1){c.phase='review';c.stepIndex=null;c.nominalInterval=16;c.frozenInterval=null;intervalMs=16*DAY_MS;graduated=true;}
    else {c.stepIndex=k===0?2:k+1;
      // Acierto con retraso: si aguantó más días de los previstos, el siguiente escalón es al menos «días reales + 1».
      if((steps[k]||0)>=DAY_MS&&late>Math.round(steps[k]/DAY_MS)){const target=late+1;let idx=steps.findIndex((ms,i)=>i>k&&ms>=target*DAY_MS);if(idx<0||target>=16)idx=steps.length;c.stepIndex=Math.max(c.stepIndex,idx);}
      if(c.stepIndex>=steps.length){c.phase='review';c.stepIndex=null;c.nominalInterval=16;c.frozenInterval=null;intervalMs=16*DAY_MS;graduated=true;}else intervalMs=steps[c.stepIndex];}
  } else if(fromPhase==='review'){
    const I=clamp(c.nominalInterval||1,1,16);
    if(grade==='again'){c.phase='relearning';c.stepIndex=0;c.frozenInterval=I;c.lapses=(c.lapses||0)+1;intervalMs=cfg.relearningStepMs;}
    else {c.nominalInterval=grade==='hard'?Math.max(1,I-1):Math.min(16,Math.max(I+1,late+1));intervalMs=c.nominalInterval*DAY_MS;}
  } else if(fromPhase==='relearning'){
    const I=clamp(c.frozenInterval||c.nominalInterval||1,1,16);
    if(grade==='again'){c.stepIndex=0;intervalMs=cfg.relearningStepMs;}
    else {const r=relearningIntervals(I);c.phase='review';c.stepIndex=null;c.nominalInterval=grade==='hard'?r.hard:r.good;c.frozenInterval=null;intervalMs=c.nominalInterval*DAY_MS;}
  } else throw new Error(`Fase desconocida: ${fromPhase}`);
  if(c.phase==='learning')c.nominalInterval=intervalMs>=DAY_MS?Math.round(intervalMs/DAY_MS):0;
  if(c.phase==='relearning'&&intervalMs<DAY_MS)c.nominalInterval=0;
  c.plannedDay=null;
  c.calendarConfigVersion=cfg.calendarConfigVersion||c.calendarConfigVersion||1;
  const due=dueFromInterval(answeredAt,intervalMs,cfg.week,cfg.timezone);
  c.dueAt=due.dueAt;c.dueDay=due.dueDay;c.dueKind=due.kind;c.reviewCount=(c.reviewCount||0)+1;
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
