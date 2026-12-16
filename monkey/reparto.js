// Repartir la carga (3/12).
// Dadas las tarjetas sin empezar (y las atrasadas) y un número de días, decide cuántas nuevas meter cada día (y qué día
// repasar cada atrasada) para que la carga diaria —nuevas + repasos, ponderada por lo que cuesta cada tipo— quede lo más
// igualada posible, respetando el calendario (descansos, media jornada, días sueltos) y con todas en circulación al acabar.
//
// Cómo estima los repasos futuros: pregunta al algoritmo real (answerCard) qué pasa con cada «estado» de tarjeta al
// acertarla o fallarla (qué intervalo le da y a qué estado pasa), y con eso propaga el número ESPERADO de repasos día a día
// (aciertos y fallos con su probabilidad), repartiéndolos en la ventana de equilibrado del propio Monkey. Es rápido
// (no simula tarjeta a tarjeta) y da el mismo resultado para los mismos datos.
import {answerCard,classifyCard,casiMadura,localDayKey,dayNumber,keyFromDayNumber,effectiveFactor,instantForDayStart,balanceWindow,DEFAULT_CONFIG,DAY_MS} from './core.js?v=1797461499';

// Ritmo de nuevas (16/12): ningún día entran más de un 25 % por encima de repartir por igual las que faltan. Sin este límite, el
// primer día, aún sin repasos, se llenaba de nuevas (1.281 de 13.332 en el caso de Pedro) y sus repasos daban picos a los pocos días.
const RITMO=1.25;
const ALL_DAYS={0:1,1:1,2:1,3:1,4:1,5:1,6:1};
// v8 (11/12): la racha de «Bien» seguidos cambia el salto siguiente, así que forma parte del estado.
const racha=c=>c.lastGrade==='good'?(Number(c.bienSeguidas)||0):0;
const stateKey=c=>c.phase==='new'?'new':`${c.phase}|${c.phase==='review'?'':(c.stepIndex??0)}|${Math.round(Number(c.nominalInterval)||0)}|${racha(c)}`;
// Dónde cae un repaso de «gap» días, como hace strictDay (v8): dentro de la ventana de equilibrado y, si va al tope, también
// hasta 8 días antes; el reparto real de la simulación larga (v8) para las del tope fue 52 % en su día y el resto adelantado
// (12, 8, 9, 8, 6 y 4 % de 1 a 6 días antes). Devuelve [[g, peso], …] sin normalizar; la jornada se aplica después.
const PESO_TOPE=[.52,.12,.08,.09,.08,.06,.04];
function ventana(gap,max){const w=balanceWindow(gap),out=[];
  if(gap+w>max&&gap>=max-1){for(let o=0;o<PESO_TOPE.length;o++){const g=Math.min(max,gap)-o;if(g>=1)out.push([g,PESO_TOPE[o]]);}return out;}
  for(let g=Math.max(1,gap-w);g<=Math.min(max,gap+w);g++)out.push([g,1]);return out;}
const pesoDia=f=>f>0?Math.pow(f,1.25):0;
// Reparte un repaso hecho el día «from» con hueco «gap» entre los días donde Monkey lo pondría (como strictDay): los días de
// estudio de la ventana, según su jornada; si la ventana solo tiene descansos, los 4 días de estudio anteriores; si tampoco,
// el siguiente. F = jornada por día (desde hoy), H = horizonte. Devuelve [[día, fracción], …]; lo que cae fuera, se pierde.
function caer(from,gap,F,H,max){const out=new Map();let total=0,dentro=0;const put=(d,v)=>{out.set(d,(out.get(d)||0)+v);dentro+=v;};
  for(const [g,pw] of ventana(gap,max)){const d=from+g;total+=pw;if(d>=H){continue;}if(F[d]>0)put(d,pw*pesoDia(F[d])/(pesoDia(1)));}
  if(!dentro&&total){const d0=from+gap;const prev=[];for(let x=Math.min(d0,H)-1;x>from&&x>=d0-4;x--)if(x<H&&F[x]>0)prev.push(x);
    if(prev.length){const sum=prev.reduce((a,x)=>a+pesoDia(F[x]),0);for(const x of prev)put(x,total*pesoDia(F[x])/sum);}
    else{let x=d0;while(x<H&&F[x]<=0)x++;if(x<H)put(x,total);}}
  if(!dentro)return [];
  // Lo que iba a días de descanso de la ventana se reparte entre los días de estudio de la ventana (en proporción).
  const fueraH=[...ventana(gap,max)].filter(([g])=>from+g>=H).reduce((a,[,pw])=>a+pw,0),escala=(total-fueraH)/dentro;
  return [...out].map(([d,v])=>[d,v*escala/total]);}

// v11: en el método Monkey, la ventana va en días de estudio (como estudioDay).
function caerEstudio(from,gap,F,H,max){const w=balanceWindow(gap),hi=Math.min(Math.max(gap,max),gap+w),out=[];let total=0;
  for(let x=from+1,m=0;m<hi;x++){const f=x<H?F[x]:1;if(!(f>0))continue;if(++m<gap-w)continue;const p=pesoDia(f);total+=p;if(x<H)out.push([x,p]);}
  return out.map(([x,p])=>[x,p/total]);}

function makeModel(cfg,fail){
  const pcfg={...cfg,week:ALL_DAYS,dueLoad:undefined},refDay='2027-01-06',T=instantForDayStart(refDay,cfg.timezone)+10*3600e3,ref0=dayNumber(refDay);
  const reps=new Map(),trans=new Map();
  // Lleva la tarjeta hasta su próximo vencimiento «de calendario» (los pasos del mismo día se dan por acertados).
  const toCalendar=(c,t)=>{for(let i=0;i<20&&c.dueKind!=='calendar';i++){t=Math.max(t+60_000,c.dueAt||t);c=answerCard(c,'good',t,pcfg).card;}return c;};
  const rebase=(c,gap)=>({...c,id:'model',lastAnsweredAt:T-Math.max(1,gap)*DAY_MS,dueDay:keyFromDayNumber(ref0),dueAt:T,dueKind:'calendar'});
  const remember=(c,gap)=>{const k=stateKey(c);if(!reps.has(k))reps.set(k,rebase(c,gap));return k;};
  const edge=(card,grade)=>{const c=toCalendar(answerCard(card,grade,T,pcfg).card,T);const gap=Math.max(1,dayNumber(c.dueDay)-ref0);return {gap,next:remember(c,gap)};};
  // Transiciones de un estado: [[probabilidad, hueco en días, estado siguiente], …]
  const transitions=k=>{if(trans.has(k))return trans.get(k);let out;
    if(k==='new'){const a=edge({id:'model',phase:'new'},'again'),g=edge({id:'model',phase:'new'},'good');out=[[fail.new,a.gap,a.next],[1-fail.new,g.gap,g.next]];}
    else{const c=reps.get(k),p=c.phase==='review'?fail.review:fail.learning,a=edge(c,'again'),g=edge(c,'good');out=[[p,a.gap,a.next],[1-p,g.gap,g.next]];}
    trans.set(k,out);return out;};
  return {transitions,remember,stateKey};
}

/**
 * @param {object} o
 * @param {object[]} o.cards  todas las tarjetas (se ignoran borradas, suspendidas…)
 * @param {string} o.today    hoy (YYYY-MM-DD)
 * @param {number} o.days     en cuántos días (contando hoy) deben quedar todas en circulación
 * @param {boolean} [o.studyDays=false] si es true, «days» cuenta solo días de estudio (jornada entera o media; los
 *                  descansos no cuentan). Hoy cuenta si es día de estudio.
 * @param {object} o.config   ajustes de Monkey (week con dates, timezone, scheduler…)
 * @param {object} [o.costs]  {reviewPerCard,newPerNewCard}: respuestas que cuesta cada tipo de tarjeta
 * @param {object} [o.fail]   probabilidad de fallo {new,learning,review}
 * @param {boolean} [o.overdue=true] repartir también las atrasadas
 * @param {number} [o.introducedToday=0] nuevas ya empezadas hoy (ya ocupan sitio hoy)
 */
export function planLoad({days,studyDays=false,...datos}){return prepararReparto(datos)(days,studyDays);}

/**
 * Lo mismo, para probar muchos plazos con las mismas tarjetas (16/12: mover la fecha final y ver el resultado al momento).
 * Lee las tarjetas una sola vez y guarda cuántos repasos genera una nueva según el día en que empieza; cada plazo solo
 * reparte. Mismos parámetros que planLoad sin «days» ni «studyDays»; devuelve la función (days,studyDays) → reparto.
 */
export function prepararReparto({cards,today,config={},costs={},fail={},overdue=true,deckIds=null,introducedToday=0}){
  const cfg={...DEFAULT_CONFIG,...config,week:{...DEFAULT_CONFIG.week,...(config.week||{})}},today0=dayNumber(today);
  const max=cfg.scheduler==='fsrs'?Math.max(2,Number(cfg.fsrsMaxInterval)||365):Math.max(2,Number(cfg.maxInterval)||16);
  const pf={new:fail.new??.3,learning:fail.learning??.1,review:fail.review??.06};
  const cNew=Math.max(1,Number(costs.newPerNewCard)||3),cRev=Math.max(1,Number(costs.reviewPerCard)||1.15);
  const model=makeModel(cfg,pf);
  const live=cards.filter(c=>(!deckIds||deckIds.has(c.deckId))&&classifyCard(c,today));
  const fresh=live.filter(c=>c.phase==='new');
  // Atrasadas: las de calendario que vencían antes de hoy y las de pasos cortos (aprendizaje) que vencían otro día (p. ej.
  // las que vienen de Anki a medio aprender).
  const dias=new Map(),dia=ms=>{const k=Math.floor(ms/900e3);let d=dias.get(k);if(!d)dias.set(k,d=localDayKey(ms,cfg.timezone));return d;};// el día no cambia dentro de un cuarto de hora
  const lateDay=c=>c.dueKind==='short'?(c.dueAt?dia(c.dueAt):null):c.dueKind==='calendar'?c.dueDay:null;
  const late=overdue?live.filter(c=>{if(c.phase==='new')return false;const d=lateDay(c);return !!d&&d<today;}):[];
  const lateIds=new Set(late.map(c=>c.id));
  // Estados de tarjeta numerados, con sus transiciones ya resueltas: [[probabilidad, hueco, estado siguiente], …].
  const ids=new Map(),nombres=[],aristas=[],num=k=>{let i=ids.get(k);if(i==null){ids.set(k,i=nombres.length);nombres.push(k);}return i;};
  const pasos=i=>aristas[i]||(aristas[i]=model.transitions(nombres[i]).map(([p,gap,next])=>[p,gap,num(next)]));
  const masaBase=[];
  for(const c of live){if(c.phase==='new'||lateIds.has(c.id))continue;
    const d=Math.max(0,c.dueKind==='calendar'&&c.dueDay?dayNumber(c.dueDay)-today0:0);
    const gap=c.lastAnsweredAt?Math.max(1,dayNumber(c.dueDay||today)-dayNumber(dia(c.lastAnsweredAt))):1;
    const k=num(model.remember(c,gap)),m=masaBase[d]||(masaBase[d]=[]);m[k]=(m[k]||0)+1;}
  const mezcla=new Map();for(const c of late){const k=num(model.remember(c,Math.max(1,Number(c.nominalInterval)||1)));mezcla.set(k,(mezcla.get(k)||0)+1/late.length);}
  // Atrasadas: repartidas por igual entre los mazos (cada día lleva de todos, en proporción a las que tiene cada uno; 3/12)
  // y, dentro de cada mazo, primero las que llevan más retraso en proporción a su intervalo.
  const urgencia=new Map(late.map(c=>[c,(today0-dayNumber(lateDay(c)))/Math.max(1,c.nominalInterval||1)]));
  const lateOrder=mixByDeck(late.slice().sort((a,b)=>urgencia.get(b)-urgencia.get(a)||String(a.id).localeCompare(String(b.id))));

  // Calendario y repasos esperados hasta el día H. Si se pide un plazo más largo, se rehace con más días.
  let H=0,F,base,caidas,perfiles,ultimoSuelto;
  const landing=(from,gap)=>{const m=caidas[from]||(caidas[from]=[]);return m[gap]||(m[gap]=(cfg.scheduler==='fsrs'?caer:caerEstudio)(from,gap,F,H,max));};
  // Reparte v tarjetas en el estado k, repasadas el día d, entre los días en que volverán.
  const avanzar=(mass,d,k,v)=>{for(const [p,gap,next] of pasos(k))for(const [dd,w] of landing(d,gap)){const m=mass[dd]||(mass[dd]=[]);m[next]=(m[next]||0)+v*p*w;}};
  // Propaga una masa de tarjetas: mass[d][estado] = cuántas se repasan el día d. Devuelve repasos esperados por día.
  const propagate=(mass,start)=>{const out=new Float64Array(H);
    for(let d=start;d<H;d++){const m=mass[d];if(!m)continue;for(let k=0;k<m.length;k++){const v=m[k];if(!(v>=1e-6))continue;out[d]+=v;avanzar(mass,d,k,v);}mass[d]=null;}
    return out;};
  const ampliar=h=>{H=h;F=Array.from({length:H},(_,d)=>effectiveFactor(keyFromDayNumber(today0+d),cfg.week));caidas=[];perfiles=[new Map(),new Map()];
    const semana={...cfg.week,dates:null};ultimoSuelto=-1;for(let d=0;d<H;d++)if(F[d]!==effectiveFactor(keyFromDayNumber(today0+d),semana))ultimoSuelto=d;
    base=propagate(masaBase.map(m=>m&&m.slice()),0);};
  // Repasos que genera una tarjeta empezada el día s (tipo 0, nueva; 1, atrasada, con la mezcla real de sus estados), contados
  // desde s. Pasado el último día suelto, todas las semanas son iguales y basta un perfil por día de la semana.
  const perfil=(tipo,s)=>{const s0=s>ultimoSuelto?ultimoSuelto+1+(s-ultimoSuelto-1)%7:s,guardado=perfiles[tipo];let p=guardado.get(s0);
    if(!p){const mass=[];for(const [k,v] of tipo?mezcla:[[num('new'),1]])avanzar(mass,s0,k,v);guardado.set(s0,p=propagate(mass,s0+1).subarray(s0));}
    return p;};

  return (days,inStudy=false,techo=Number(cfg.techoDia)||0)=>{
  const asked=Math.max(1,Math.min(inStudy?365:1100,Math.round(Number(days))||1)),N=inStudy?studySpan(today,asked,cfg.week):asked;
  if(!N)return {ok:false,reason:'no-study-days',days:asked,fresh:0,late:0};
  const hasta=N+17;if(hasta>H)ampliar(Math.max(hasta,Math.min(H*2,1120)));
  const studyDays=[...Array(N).keys()].filter(d=>F[d]>0);
  if(!studyDays.length)return {ok:false,reason:'no-study-days',days:asked,fresh:fresh.length,late:late.length};
  const sumar=(extra,tipo,d,n)=>{const p=perfil(tipo,d);for(let k=d+1;k<hasta;k++)extra[k]+=n*p[k-d];};
  // 3) «Llenar hasta un nivel»: cada día de estudio se completa hasta el nivel L (por jornada entera; la media jornada,
  //    la mitad) con atrasadas primero y luego nuevas, contando los repasos que ya tiene y los que generan las de días
  //    anteriores. Se busca el menor L con el que todo entra antes de terminar. Así entran más nuevas al principio y menos
  //    según crecen los repasos, y la carga queda lo más plana posible, sin pasar nunca del ritmo de nuevas.
  const medio=techo?Math.floor(techo/2):Infinity;// con techo, las nuevas nunca ocupan más de la mitad
  const run=L=>{const extra=new Float64Array(hasta),q=new Array(N).fill(0),o=new Array(N).fill(0);let leftN=fresh.length,leftO=late.length,jornadas=studyDays.reduce((a,d)=>a+F[d],0);
    for(const d of studyDays){let room=L*F[d]-(base[d]+extra[d])*cRev-(d===0?introducedToday*cNew:0);
      o[d]=Math.min(leftO,Math.max(0,Math.floor(room/cRev)));room-=o[d]*cRev;leftO-=o[d];
      if(o[d])sumar(extra,1,d,o[d]);
      const hoy=d===0?introducedToday:0,tope=Math.min(Math.ceil(RITMO*(leftN+hoy)/jornadas*F[d]),Math.floor(medio*F[d]))-hoy;jornadas-=F[d];
      q[d]=Math.max(0,Math.min(leftN,Math.floor(room/cNew),tope));leftN-=q[d];
      if(q[d])sumar(extra,0,d,q[d]);}
    return {q,o,extra,ok:leftN===0&&leftO===0};};
  if(techo&&fresh.length>medio*studyDays.reduce((a,d)=>a+F[d],0))return {ok:false,reason:'techo',days:asked,fresh:fresh.length,late:late.length};
  let hi=Math.max(1,...Array.from(base.subarray(0,hasta),(b,d)=>F[d]>0?b*cRev/F[d]:0))+cNew+1;for(let i=0;i<60&&!run(hi).ok;i++)hi*=2;
  let lo=0;for(let it=0;it<60&&hi-lo>.05;it++){const m=(lo+hi)/2;run(m).ok?hi=m:lo=m;}
  const r=run(hi),quota={},moves=[];let oi=0;
  for(let d=0;d<N;d++){const k=keyFromDayNumber(today0+d);if(F[d]>0)quota[k]=r.q[d];for(let i=0;i<r.o[d];i++)moves.push({id:lateOrder[oi++].id,day:k});}
  const series=[...Array(hasta)].map((_,d)=>({day:keyFromDayNumber(today0+d),factor:F[d],nuevas:(d<N?r.q[d]:0)+(d===0?introducedToday:0),repasos:F[d]>0?Math.round(base[d]+r.extra[d]+(d<N?r.o[d]:0)):0,atrasadas:d<N?r.o[d]:0}));
  // Con techo, lo que no cabe un día espera a los siguientes. «exceso»: cuánto pediría la semana más cargada sin techo, entre el techo.
  let exceso=0;if(techo){exceso=semanaMasCargada({series,span:N})/techo;let cola=0;for(const x of series){if(!(x.factor>0))continue;const pide=x.repasos+cola,cabe=Math.max(0,Math.round(techo*x.factor)-x.nuevas);x.repasos=Math.min(pide,cabe);cola=pide-x.repasos;}}
  const inPlan=series.slice(0,N).filter(x=>x.factor>0);
  return {ok:true,exceso,days:asked,span:N,studyDays:studyDays.length,today,end:keyFromDayNumber(today0+N-1),fresh:fresh.length,late:late.length,quota,moves,series,
    peak:Math.max(0,...inPlan.map(x=>x.nuevas+x.repasos))};
  };
}

/** Tarjetas al día (por jornada entera) en la semana más cargada del reparto. Un día suelto más alto no cuenta: se compensa en la semana. */
export function semanaMasCargada(r){const s=r.series.slice(0,r.span);let max=0;
  for(let i=0;i<Math.max(1,s.length-6);i++){let t=0,f=0;for(const x of s.slice(i,i+7)){t+=x.nuevas+x.repasos;f+=x.factor;}if(f>0)max=Math.max(max,t/Math.max(1,f));}return Math.round(max);}
/** Para cada carga al día, los menos días de calendario en que se empiezan todas sin pasarla ([carga, días|null]). plan = prepararReparto(…). */
export function diasQueCaben(plan,cargas,max){const cabe=(d,n)=>{const r=plan(d);return r.ok&&semanaMasCargada(r)<=n*1.03;};
  plan(max);let hasta=max;return [...cargas].sort((a,b)=>a-b).map(n=>{if(!cabe(hasta,n)&&(hasta===max||!cabe(hasta=max,n)))return [n,null];
    let lo=0,hi=hasta;while(hi-lo>1){const m=(lo+hi)>>1;cabe(m,n)?hi=m:lo=m;}hasta=hi;return [n,hi];});}

/** Días de calendario (contando hoy) que hacen falta para tener «n» días de estudio; 0 si no los hay en un año. */
export function studySpan(today,n,week){const t0=dayNumber(today);let got=0;
  for(let d=0;d<800;d++){if(effectiveFactor(keyFromDayNumber(t0+d),week)>0&&++got>=n)return d+1;}return 0;}
/** Intercala tarjetas de varios mazos en proporción a cuántas tiene cada uno, respetando el orden dentro de cada mazo. */
export function mixByDeck(list){const groups=new Map();for(const c of list){const k=c.deckId??'';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c);}
  if(groups.size<2)return list.slice();const g=[...groups.values()].map(q=>({q,n:q.length,i:0})),out=[];
  while(out.length<list.length){let best=null;for(const x of g){if(x.i>=x.n)continue;const r=(x.i+.5)/x.n;if(!best||r<best.r)best={x,r};}out.push(best.x.q[best.x.i++]);}
  return out;}

/**
 * Previsión de carga (9/12): cuántas tarjetas tocarán cada día de los próximos «days», contando también los repasos que
 * irán generando las de hoy y las nuevas que entren (lo que la previsión anterior no contaba). Usa el mismo modelo que
 * «Repartir la carga»: el algoritmo real, tus fallos reales y la ventana de equilibrado. Devuelve valores ESPERADOS.
 * @param {(day:string)=>number|null} o.nuevasDia  cuántas nuevas entran ese día (null = todas las que queden)
 * @returns {{day,factor,nuevas,rojas,verdes,total}[]}
 */
export function previsionCarga({cards,today,days=16,config={},fail={},nuevasDia=()=>null}){
  const cfg={...DEFAULT_CONFIG,...config,week:{...DEFAULT_CONFIG.week,...(config.week||{})}};
  const today0=dayNumber(today),H=days+1,F=[...Array(H)].map((_,d)=>effectiveFactor(keyFromDayNumber(today0+d),cfg.week));
  const max=cfg.scheduler==='fsrs'?Math.max(2,Number(cfg.fsrsMaxInterval)||365):Math.max(2,Number(cfg.maxInterval)||16);
  const pf={new:fail.new??.3,learning:fail.learning??.1,review:fail.review??.06},model=makeModel(cfg,pf),tz=cfg.timezone;
  const reps=new Map();const grupo=k=>{if(k==='new')return 'nuevas';const [ph,,iv]=k.split('|');return casiMadura({phase:ph,nominalInterval:Number(iv)},max)?'verdes':'rojas';};
  const lc=new Map(),landing=(from,gap)=>{const k=from*1000+gap;if(!lc.has(k))lc.set(k,(cfg.scheduler==='fsrs'?caer:caerEstudio)(from,gap,F,H,max));return lc.get(k);};
  const mass=[],add=(d,k,v)=>{(mass[d]||(mass[d]=new Map())).set(k,((mass[d].get(k))||0)+v);};
  const live=cards.filter(c=>classifyCard(c,today));let quedan=live.filter(c=>c.phase==='new').length;
  for(const c of live){if(c.phase==='new')continue;
    const due=c.dueKind==='short'?(c.dueAt?localDayKey(c.dueAt,tz):today):c.dueDay;if(!due)continue;let d=dayNumber(due)-today0;if(d>=H)continue;d=Math.max(0,d);
    // Un día de descanso no se estudia: lo que cae ahí se adelanta al día de estudio anterior (o al siguiente si es hoy).
    while(d>0&&F[d]<=0)d--;if(F[d]<=0){while(d<H&&F[d]<=0)d++;if(d>=H)continue;}
    const gap=c.lastAnsweredAt?Math.max(1,dayNumber(due)-dayNumber(localDayKey(c.lastAnsweredAt,tz))):1;add(d,model.remember(c,gap),1);}
  const out=[],techo=Number(cfg.techoDia)||0;
  for(let d=0;d<days;d++){const day=keyFromDayNumber(today0+d),row={day,factor:F[d],nuevas:0,rojas:0,verdes:0,total:0};
    if(F[d]>0&&quedan>0){const q=nuevasDia(day);const n=Math.min(quedan,q==null?quedan:Math.max(0,q));if(n>0){add(d,'new',n);quedan-=n;}}
    const m=mass[d];
    // Techo al día: salen primero las de intervalo más corto; lo que no cabe pasa al siguiente día de estudio.
    if(m&&techo&&F[d]>0){let sitio=Math.max(0,techo*F[d]-(m.get('new')||0)),s=d+1;while(s<H&&F[s]<=0)s++;
      for(const [k,v] of [...m].filter(([k])=>k!=='new').sort((a,b)=>Number(a[0].split('|')[2])-Number(b[0].split('|')[2]))){const va=Math.min(v,sitio);sitio-=va;if(va<v){m.set(k,va);if(s<H)add(s,k,v-va);}}}
    if(m){for(const [k,v] of m){if(v<1e-6)continue;row[grupo(k)]+=v;
      for(const [p,gap,next] of model.transitions(k))for(const [dd,w] of landing(d,gap))add(dd,next,v*p*w);}mass[d]=null;}
    row.total=row.nuevas+row.rojas+row.verdes;out.push(row);}
  return out;
}
