export const ALGORITHM_VERSION = 12;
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
export const LEARNING_STEPS = [15*60_000, 12*60*60_000, ...Array.from({length:15},(_,i)=>(i+1)*DAY_MS)];
export const DEFAULT_CONFIG = Object.freeze({
  timezone: 'Europe/Madrid',
  week: {1:1,2:1,3:1,4:1,5:1,6:1,0:1},
  learningSteps: LEARNING_STEPS,
  relearningStepMs: 15*60_000,
  globalNewLimit: null, // null = todas las nuevas (2/12)
  minimumNewWithBacklog: 0,
  maxInterval: 16, // tope entre dos repasos (días de estudio)
  calendarMode: 'strict', // calendario estricto (3/12): días de calendario, tope que nunca se pasa, nunca en descanso (se adelanta)
  capacityTarget: Infinity, // sin tope de repasos (2/12)
  capacityAdaptive: Infinity
});

export function roundHalfUp(n){ return Math.floor(n + 0.5); }
export function relearningIntervals(interval,max=16){
  const I=Math.max(1,Math.min(max,Math.trunc(interval)||1));
  const H=Math.min(I,Math.max(Math.min(3,I),roundHalfUp(3*I/16)));
  const G=Math.min(I,Math.max(Math.min(3,I),H+1,roundHalfUp(10*I/16)));
  return {hard:Math.min(H,G-1),good:G};   // hard 0 = 12 h
}
export function clamp(n,min,max){return Math.max(min,Math.min(max,n));}
// Formateadores de fecha reutilizados (11/12): crear un Intl.DateTimeFormat es caro y localDayKey se llama cientos de veces por tarjeta
const FMT=new Map();
function fmtDe(tipo,timeZone){const k=tipo+'|'+timeZone;let f=FMT.get(k);if(!f){f=new Intl.DateTimeFormat('en-CA',tipo==='d'?{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}:{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});FMT.set(k,f)}return f}
export function localDayKey(ms=Date.now(),timeZone=DEFAULT_CONFIG.timezone){
  const p={}; fmtDe('d',timeZone).formatToParts(new Date(ms)).forEach(x=>p[x.type]=x.value);
  return `${p.year}-${p.month}-${p.day}`;
}
export function dayNumber(key){const [y,m,d]=key.split('-').map(Number);return Math.floor(Date.UTC(y,m-1,d)/DAY_MS);}
export function keyFromDayNumber(n){return new Date(n*DAY_MS).toISOString().slice(0,10);}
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
// Calendario estricto (3/12; v7: la media jornada se divide por 0,5^1,25 al comparar cargas): los días cuentan como días de calendario (la memoria no descansa el domingo) y la tarjeta
// NUNCA vuelve más tarde del tope: si su día cae en descanso, se adelanta al día de estudio anterior. El reparto de carga
// solo mueve dentro de [día previsto − margen, tope] y nunca a un descanso; a igualdad, gana el día más temprano.
export function strictDay(start,n,calendar=DEFAULT_CONFIG.week,load=null,max=16){
  const s0=dayNumber(start),nominal=s0+n,w=load?balanceWindow(n):0,cands=[],tope=!!load&&n+w>max;
  // v8: si la tarjeta va al tope, puede adelantarse hasta 8 días (y moverse cuesta poco) para llenar los días flojos.
  for(let d=nominal-w-(tope?n+w-max+4:0);d<=nominal+w;d++){if(d<=s0||d-s0>max)continue;cands.push(d);}
  if(effectiveFactor(keyFromDayNumber(nominal),calendar)<=0)for(let d=nominal-1;d>s0&&d>=nominal-4;d--)if(!cands.includes(d))cands.push(d);
  let best=null,bestScore=Infinity;
  for(const d of cands){const k=keyFromDayNumber(d),f=effectiveFactor(k,calendar);if(f<=0)continue;const off=d-nominal;
    if(!load){const score=Math.abs(off)+(off>0?.5:0);if(score<bestScore){bestScore=score;best=k;}continue;}   // sin datos de carga: el día de estudio más cercano (antes, mejor)
    const score=((Number(load?.(k))||0)+1)/Math.pow(f,1.25)*(1+(tope?.025:.08)*Math.abs(off))+(off>0?1e-6:0)+Math.abs(off)*1e-7;if(score<bestScore){bestScore=score;best=k;}}
  if(best)return best;
  // Sin hueco antes (p. ej., 1 día desde el sábado con el domingo de descanso): el primer día de estudio después.
  return nextEffectiveDay(keyFromDayNumber(nominal),calendar,true);
}
// v11: lo mismo en días de estudio (método Monkey). Con los descansos fuera de la cuenta, ningún día de la semana se queda corto.
export function estudioDay(start,n,calendar=DEFAULT_CONFIG.week,load=null,max=16){
  const w=load?balanceWindow(n):0;let k=start,best=null,bestScore=Infinity;
  for(let m=1;m<=Math.min(Math.max(n,max),n+w);m++){k=nextEffectiveDay(k,calendar);if(m<n-w)continue;const off=m-n;
    const score=((Number(load?.(k))||0)+1)/Math.pow(effectiveFactor(k,calendar),1.25)*(1+.08*Math.abs(off))+(off>0?1e-6:0)+Math.abs(off)*1e-7;if(score<bestScore){bestScore=score;best=k;}}
  return best;
}
export function dueFromInterval(answeredAt,interval,calendar=DEFAULT_CONFIG.week,timeZone=DEFAULT_CONFIG.timezone,load=null,natural=false,strict=false,max=16,estudio=false){
  if(interval<DAY_MS)return {dueAt:answeredAt+interval,dueDay:localDayKey(answeredAt+interval,timeZone),kind:'short'};
  const start=localDayKey(answeredAt,timeZone);
  const n=Math.max(1,Math.round(interval/DAY_MS)),dueDay=estudio?estudioDay(start,n,calendar,load,max):strict?strictDay(start,n,calendar,load,max):balancedDay(start,n,calendar,load,natural);
  return {dueAt:instantForDayStart(dueDay,timeZone),dueDay,kind:'calendar'};
}
// Convierte un mapa {día: nº de tarjetas} en la función de carga que usa el reparto.
export function loadFn(dueLoad){if(!dueLoad)return null;if(typeof dueLoad==='function')return dueLoad;return k=>dueLoad[k]||0;}
// v8: la escalera de días llega hasta el tope que elija la persona (antes se quedaba en 15 días aunque el tope fuera mayor,
// y la tarjeta saltaba de golpe de 15 al tope). Si los últimos escalones van de día en día, se alargan igual hasta tope − 1.
export function escaleraHasta(steps=LEARNING_STEPS,max=16){
  const out=steps.filter(ms=>ms<max*DAY_MS),n=out.length;
  if(n>=2&&out[n-1]>=DAY_MS&&out[n-1]-out[n-2]===DAY_MS)for(let d=out[n-1]/DAY_MS+1;d<max;d++)out.push(d*DAY_MS);
  return out;
}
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
// ===== Modo FSRS (3/12), para quien estudia más de 12.000 tarjetas: el FSRS-6 de Anki (parámetros por defecto de Anki 25.07+),
// que tiene en cuenta los repasos del mismo día. Retención deseada 90 % por defecto, pasos de aprendizaje y reaprendizaje
// configurables, y un tope de días elegido por la persona. Como en el modo Monkey, nunca vence en descanso ni más tarde del tope.
export const FSRS_W=[0.212,1.2931,2.3065,8.2956,6.4133,0.8334,3.0194,0.001,1.8722,0.1666,0.796,1.4835,0.0614,0.2629,1.6483,0.6014,1.8729,0.5425,0.0912,0.0658,0.1542];
export const FSRS_STEPS={learning:[10],relearning:[10]}; // minutos; ver fsrsSteps()
const FW=FSRS_W,F_DECAY=-FW[20],F_FACTOR=Math.pow(.9,1/F_DECAY)-1,G={again:1,hard:2,good:3};
export const fsrsR=(t,S)=>Math.pow(1+F_FACTOR*Math.max(0,t)/Math.max(.001,S),F_DECAY);
const fsrsD0=(g,cl=true)=>{const d=FW[4]-Math.exp(FW[5]*(g-1))+1;return cl?clamp(d,1,10):d;};
export function fsrsNextD(D,g){const dd=-FW[6]*(g-3),d=D+dd*(10-D)/9;return clamp(FW[7]*fsrsD0(4,false)+(1-FW[7])*d,1,10);}
export function fsrsRecallS(S,D,R,g){return S*(1+Math.exp(FW[8])*(11-D)*Math.pow(S,-FW[9])*(Math.exp(FW[10]*(1-R))-1)*(g===2?FW[15]:1));}
export function fsrsForgetS(S,D,R){return Math.max(.001,Math.min(FW[11]*Math.pow(D,-FW[12])*(Math.pow(S+1,FW[13])-1)*Math.exp(FW[14]*(1-R)),S/Math.exp(FW[17]*FW[18])));}
export function fsrsShortS(S,g){let inc=Math.exp(FW[17]*(g-3+FW[18]))*Math.pow(S,-FW[19]);if(g>=2)inc=Math.max(1,inc);return Math.max(.001,S*inc);}
export function fsrsInterval(S,retention=.9,max=36500){return clamp(Math.round(S/F_FACTOR*(Math.pow(retention,1/F_DECAY)-1)),1,max);}
export function fsrsSteps(cfg={}){const ok=a=>Array.isArray(a)&&a.every(x=>Number(x)>0&&Number(x)<720);
  return {learning:(ok(cfg.fsrsLearningSteps)?cfg.fsrsLearningSteps:FSRS_STEPS.learning).map(m=>Number(m)*60_000),relearning:(ok(cfg.fsrsRelearningSteps)?cfg.fsrsRelearningSteps:FSRS_STEPS.relearning).map(m=>Number(m)*60_000)};}
// Intervalo de «Difícil» en un paso, como Anki: media de los dos primeros, o 1,5× si solo hay uno (máximo +1 día).
const hardStep=(steps,k)=>k===0?(steps.length>1?Math.round((steps[0]+steps[1])/2):Math.min(Math.round(steps[0]*1.5),steps[0]+DAY_MS)):steps[k];
function answerFsrs(card,grade,answeredAt,cfg){
  const c={...card};delete c.catchUp;delete c.catchFrom;const fromPhase=c.phase||'new',g=G[grade]||3,MAX=clamp(Math.round(Number(cfg.fsrsMaxInterval)||365),2,36500),ret=clamp(Number(cfg.desiredRetention)||.9,.7,.99);
  const {learning:LS,relearning:RS}=fsrsSteps(cfg),tz=cfg.timezone||DEFAULT_CONFIG.timezone;
  // Días transcurridos como en Anki: por cambio de día (no por horas). 0 = mismo día.
  const days=c.lastAnsweredAt?Math.max(0,dayNumber(localDayKey(answeredAt,tz))-dayNumber(localDayKey(c.lastAnsweredAt,tz))):0;
  // Tarjetas que vienen del modo Monkey (o de Anki sin FSRS): la memoria se estima con su intervalo actual.
  if(fromPhase!=='new'&&!(c.fsrsS>0)){c.fsrsS=Math.max(.5,Number(c.nominalInterval)||Number(c.frozenInterval)||1);c.fsrsD=5;}
  if(fromPhase!=='new'&&!(c.fsrsD>=1))c.fsrsD=5;
  c.lastGrade=grade;c.schedulerAlgorithmVersion=ALGORITHM_VERSION;c.totalResponses=(c.totalResponses||0)+1;c.totalAgain=(c.totalAgain||0)+(g===1?1:0);c.totalHard=(c.totalHard||0)+(g===2?1:0);c.totalGood=(c.totalGood||0)+(g===3?1:0);
  c.scoreSum=(c.scoreSum||0)+(g===1?0:g===2?.5:1);c.firstAnsweredAt=c.firstAnsweredAt||answeredAt;c.recentHistory=[...(c.recentHistory||[]),{grade,score:g===1?0:g===2?.5:1,answeredAt}].slice(-10);
  let intervalMs,graduated=false;const S0=c.fsrsS,D0=c.fsrsD;
  const toReview=()=>{c.phase='review';c.stepIndex=null;c.nominalInterval=fsrsInterval(c.fsrsS,ret,MAX);intervalMs=c.nominalInterval*DAY_MS;};
  const step=(steps,isLearn)=>{ // tarjeta en pasos: Otra vez → primer paso; Difícil → repite; Bien → siguiente o se gradúa
    if(!steps.length){toReview();graduated=isLearn;return;}
    let k=Number.isInteger(c.stepIndex)?clamp(c.stepIndex,0,steps.length-1):0;
    if(g===1){c.stepIndex=0;intervalMs=steps[0];}
    else if(g===2){c.stepIndex=k;intervalMs=hardStep(steps,k);}
    else if(k+1<steps.length){c.stepIndex=k+1;intervalMs=steps[k+1];}
    else{toReview();graduated=isLearn;}};
  if(fromPhase==='new'){c.fsrsS=FW[g-1];c.fsrsD=fsrsD0(g);c.phase='learning';c.stepIndex=0;
    if(!LS.length){toReview();graduated=true;}
    else if(g===1)intervalMs=LS[0];else if(g===2)intervalMs=hardStep(LS,0);else if(LS.length>1){c.stepIndex=1;intervalMs=LS[1];}else{toReview();graduated=true;}}
  else{
    if(days===0)c.fsrsS=fsrsShortS(S0,g); // mismo día: memoria a corto plazo de FSRS-6
    else{const R=fsrsR(days,S0);c.fsrsS=g===1?fsrsForgetS(S0,D0,R):fsrsRecallS(S0,D0,R,g);}
    c.fsrsD=fsrsNextD(D0,g);
    if(fromPhase==='learning')step(LS,true);
    else if(fromPhase==='relearning')step(RS,false);
    else if(g===1){c.lapses=(c.lapses||0)+1;c.reviewFailures=(c.reviewFailures||0)+1;c.frozenInterval=c.nominalInterval||1;
      if(RS.length){c.phase='relearning';c.stepIndex=0;intervalMs=RS[0];}else toReview();}
    else{ // repaso aprobado: Difícil nunca más que Bien, y Bien al menos un día más que Difícil (como Anki)
      let hI,gI;if(days===0){hI=gI=fsrsInterval(c.fsrsS,ret,MAX);}
      else{const R=fsrsR(days,S0);hI=fsrsInterval(fsrsRecallS(S0,D0,R,2),ret,MAX);gI=fsrsInterval(fsrsRecallS(S0,D0,R,3),ret,MAX);hI=Math.min(hI,gI);gI=Math.min(MAX,Math.max(gI,hI+1));}
      c.phase='review';c.stepIndex=null;c.nominalInterval=g===2?hI:gI;intervalMs=c.nominalInterval*DAY_MS;}}
  if(c.phase!=='review')c.nominalInterval=0;
  c.fsrsS=Math.round(c.fsrsS*1e4)/1e4;c.fsrsD=Math.round(c.fsrsD*1e4)/1e4;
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
  // Respondida con el método Monkey: la memoria FSRS que tuviera queda vieja; si se vuelve a FSRS, se estima de nuevo.
  delete c.fsrsS;delete c.fsrsD;delete c.catchUp;delete c.catchFrom;
  c.lastAnsweredAt=answeredAt;c.schedulerAlgorithmVersion=ALGORITHM_VERSION;
  const score=grade==='again'?0:grade==='hard'?.5:1;
  c.totalResponses=(c.totalResponses||0)+1;c.totalAgain=(c.totalAgain||0)+(grade==='again'?1:0);c.totalHard=(c.totalHard||0)+(grade==='hard'?1:0);c.totalGood=(c.totalGood||0)+(grade==='good'?1:0);c.scoreSum=(c.scoreSum||0)+score;
  c.firstAnsweredAt=c.firstAnsweredAt||answeredAt;c.lastGrade=grade;
  c.recentHistory=[...(c.recentHistory||[]),{grade,score,answeredAt}].slice(-10);
  if(fromPhase==='review'&&grade==='again')c.reviewFailures=(c.reviewFailures||0)+1;
  let intervalMs,graduated=false;
  const strict=cfg.calendarMode==='strict',natural=cfg.calendarMode==='natural'||strict,MAX=clamp(Math.round(Number(cfg.maxInterval)||16),2,60);
  const ultimo=card.lastAnsweredAt?localDayKey(card.lastAnsweredAt,cfg.timezone):null,late=!strict?elapsedEffectiveDays(card.lastAnsweredAt,answeredAt,cfg.week,cfg.timezone,natural):ultimo?diasDeEstudio(ultimo,localDayKey(answeredAt,cfg.timezone),cfg.week):0;
  // Días de retraso reales: los que pasaron más allá del día que se le asignó (el reparto puede mover ±1–2 días sin que eso cuente como retraso).
  const planned=strict&&ultimo&&card.dueDay&&card.dueKind!=='short'?diasDeEstudio(ultimo,card.dueDay,cfg.week):Number.isFinite(card.dueGap)?card.dueGap:null,overdueBy=d=>Math.max(0,late-(planned??d));
  if(fromPhase==='new'){
    c.phase='learning';c.stepIndex=0;c.bienSeguidas=0;
    if(grade==='again'){c.stepIndex=0;intervalMs=cfg.learningSteps[0];}
    else if(grade==='hard'){c.stepIndex=1;intervalMs=cfg.learningSteps[1];}
    else {c.stepIndex=2;intervalMs=cfg.learningSteps[2];}
  } else if(fromPhase==='learning'){
    const steps=escaleraHasta(cfg.learningSteps,MAX),k=Math.min(c.stepIndex||0,steps.length-1);// si el tope baja, un escalón que ya no existe cuenta como el último
    if(grade==='again'){c.bienSeguidas=0;
      const stepMs=steps[k]||0;
      if(stepMs>=2*DAY_MS){c.phase='relearning';c.stepIndex=0;c.frozenInterval=clamp(Math.round(stepMs/DAY_MS),1,MAX);c.lapses=(c.lapses||0)+1;intervalMs=cfg.relearningStepMs;}
      else {c.stepIndex=0;intervalMs=steps[0];}
    }
    else if(grade==='hard'){c.bienSeguidas=0;c.stepIndex=Math.max(1,k-1);intervalMs=steps[c.stepIndex];}   // Difícil: baja un escalón, sin pasar de 12 h
    else if(k>=steps.length-1){c.phase='review';c.stepIndex=null;c.nominalInterval=MAX;c.frozenInterval=null;delete c.bienSeguidas;intervalMs=MAX*DAY_MS;graduated=true;}
    else {const racha=k>=2?(card.lastGrade==='good'?(Number(card.bienSeguidas)||0):0)+1:0;c.bienSeguidas=racha;c.stepIndex=k===0?2:k+Math.max(1,1+Math.floor(racha/2));
      // Acierto con retraso: si aguantó más días de los previstos, el siguiente escalón es al menos «días reales + 1».
      const stepDays=Math.round((steps[k]||0)/DAY_MS);if(stepDays>=1&&overdueBy(stepDays)>0){const target=stepDays+overdueBy(stepDays)+1;let idx=steps.findIndex((ms,i)=>i>k&&ms>=target*DAY_MS);if(idx<0||target>=MAX)idx=steps.length;c.stepIndex=Math.max(c.stepIndex,idx);}
      if(c.stepIndex>=steps.length){c.phase='review';c.stepIndex=null;c.nominalInterval=MAX;c.frozenInterval=null;delete c.bienSeguidas;intervalMs=MAX*DAY_MS;graduated=true;}else intervalMs=steps[c.stepIndex];}
  } else if(fromPhase==='review'){
    const I=clamp(c.nominalInterval||1,1,MAX);
    if(grade==='again'){c.phase='relearning';c.stepIndex=0;c.frozenInterval=I;c.lapses=(c.lapses||0)+1;intervalMs=cfg.relearningStepMs;}
    else {const racha=grade==='good'?(card.lastGrade==='good'?(Number(card.bienSeguidas)||0):0)+1:0;if(I<MAX)c.bienSeguidas=racha;else delete c.bienSeguidas;c.nominalInterval=grade==='hard'?Math.max(1,I-1):Math.min(MAX,I+Math.max(1,1+Math.floor(racha/2))+overdueBy(I));if(c.nominalInterval>=MAX)delete c.bienSeguidas;intervalMs=c.nominalInterval*DAY_MS;}
  } else if(fromPhase==='relearning'){
    const I=clamp(c.frozenInterval||c.nominalInterval||1,1,MAX);
    if(grade==='again'){c.stepIndex=0;intervalMs=cfg.relearningStepMs;}
    else if(grade==='hard'&&!relearningIntervals(I,MAX).hard){c.bienSeguidas=0;c.phase='learning';c.stepIndex=1;c.frozenInterval=null;intervalMs=cfg.learningSteps[1];}   // iba a 1 día: 12 h y de vuelta a la escalera
    else {const r=relearningIntervals(I,MAX);c.bienSeguidas=0;c.phase='review';c.stepIndex=null;c.nominalInterval=grade==='hard'?r.hard:r.good;c.frozenInterval=null;intervalMs=c.nominalInterval*DAY_MS;}
  } else throw new Error(`Fase desconocida: ${fromPhase}`);
  if(c.phase==='learning')c.nominalInterval=intervalMs>=DAY_MS?Math.round(intervalMs/DAY_MS):0;
  if(c.phase==='relearning'&&intervalMs<DAY_MS)c.nominalInterval=0;
  c.plannedDay=null;
  c.calendarConfigVersion=cfg.calendarConfigVersion||c.calendarConfigVersion||1;
  const due=dueFromInterval(answeredAt,intervalMs,cfg.week,cfg.timezone,loadFn(cfg.dueLoad),natural,strict,MAX,strict);
  c.dueAt=due.dueAt;c.dueDay=due.dueDay;c.dueKind=due.kind;c.dueGap=due.kind!=='calendar'?null:strict?diasDeEstudio(localDayKey(answeredAt,cfg.timezone),due.dueDay,cfg.week):elapsedEffectiveDays(answeredAt,due.dueAt,cfg.week,cfg.timezone,natural);c.reviewCount=(c.reviewCount||0)+1;
  c.revision=(c.revision||0)+1;c.updatedAt=answeredAt;
  return {card:c,fromPhase,toPhase:c.phase,intervalMs,due,graduated};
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
