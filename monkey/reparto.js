// El plan de estudio: cuántas tarjetas tocarán cada día con un número fijo de nuevas (17/12; antes, «Repartir la carga»).
//
// Cómo estima los repasos futuros: pregunta al algoritmo real (answerCard) qué pasa con cada «estado» de tarjeta al
// acertarla o fallarla (qué intervalo le da y a qué estado pasa), y con eso propaga el número ESPERADO de repasos día a día
// (aciertos y fallos con su probabilidad), repartiéndolos en la ventana de equilibrado del propio Monkey. Es rápido
// (no simula tarjeta a tarjeta) y da el mismo resultado para los mismos datos.
import {answerCard,topeDe,classifyCard,casiMadura,localDayKey,dayNumber,keyFromDayNumber,effectiveFactor,instantForDayStart,balanceWindow,DEFAULT_CONFIG,DAY_MS} from './core.js?v=1';

const ALL_DAYS={0:1,1:1,2:1,3:1,4:1,5:1,6:1};
// v13: el paso siguiente depende de la memoria de la tarjeta. Los estados se agrupan (memoria en saltos de un 40 %, dificultad de 2 en 2)
// para que sean pocos; una tarjeta de antes, sin memoria guardada, se estima como hace answerCard.
const cubo=c=>{const S=c.fsrsS>0?c.fsrsS:Math.max(.5,Number(c.nominalInterval)||Number(c.frozenInterval)||1),D=c.fsrsD>=1?c.fsrsD:Math.min(9,5+(Number(c.lapses)||0));return Math.round(Math.log(S)/Math.log(1.4))+'|'+Math.round(D/2);};
const stateKey=c=>c.phase==='new'?'new':`${c.phase}|${c.phase==='relearning'?Math.round(Number(c.frozenInterval)||0):''}|${Math.round(Number(c.nominalInterval)||0)}|${cubo(c)}`;
const pesoDia=f=>f>0?Math.pow(f,1.25):0;
// Dónde cae un repaso hecho el día «from» con hueco «gap»: los días de estudio de la ventana (como estudioDay). F = jornada por día
// (desde hoy), H = horizonte. Devuelve [[día, fracción], …]; lo que cae fuera, se pierde.
function caer(from,gap,F,H,max){const w=balanceWindow(gap),hi=Math.min(Math.max(gap,max),gap+w),out=[];let total=0;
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
 * Lee las tarjetas una vez y devuelve (nuevas al día, techo) → plan: cada día de estudio entran las mismas nuevas hasta que se
 * acaban, y se enseña la carga hasta que se estabiliza. Guarda cuántos repasos genera una nueva según el día en que empieza, así
 * que probar otro número sale en un instante.
 * @param {object[]} o.cards  todas las tarjetas (se ignoran borradas, suspendidas…)
 * @param {Set} [o.deckIds]   mazos de los que entran nuevas (los repasos cuentan todos)
 * @param {object} [o.fail]   probabilidad de fallo {new,learning,review}
 * @param {number} [o.introducedToday=0] nuevas ya empezadas hoy
 * @returns {{fresh,fin,series,semana,estable,demora}} fin: día en que entra la última (null si no da tiempo en tres años)
 */
const MAX_DIAS=1100;
export function prepararReparto({cards,today,config={},fail={},deckIds=null,introducedToday=0}){
  const cfg={...DEFAULT_CONFIG,...config,week:{...DEFAULT_CONFIG.week,...(config.week||{})}},today0=dayNumber(today);
  const max=topeDe(cfg);
  const model=makeModel(cfg,{new:fail.new??.3,learning:fail.learning??.1,review:fail.review??.06}),cola=Math.max(84,Math.min(300,max*5));
  const dias=new Map(),dia=ms=>{const k=Math.floor(ms/900e3);let d=dias.get(k);if(!d)dias.set(k,d=localDayKey(ms,cfg.timezone));return d;};// el día no cambia dentro de un cuarto de hora
  // Estados de tarjeta numerados, con sus transiciones ya resueltas: [[probabilidad, hueco, estado siguiente], …].
  const ids=new Map(),nombres=[],aristas=[],num=k=>{let i=ids.get(k);if(i==null){ids.set(k,i=nombres.length);nombres.push(k);}return i;};
  const pasos=i=>aristas[i]||(aristas[i]=model.transitions(nombres[i]).map(([p,gap,next])=>[p,gap,num(next)]));
  const masaBase=[];let fresh=0;
  for(const c of cards){if(!classifyCard(c,today))continue;if(c.phase==='new'){if(!deckIds||deckIds.has(c.deckId))fresh++;continue;}
    const d=Math.max(0,c.dueKind==='calendar'&&c.dueDay?dayNumber(c.dueDay)-today0:0);
    const gap=c.lastAnsweredAt?Math.max(1,dayNumber(c.dueDay||today)-dayNumber(dia(c.lastAnsweredAt))):1;
    const k=num(model.remember(c,gap)),m=masaBase[d]||(masaBase[d]=[]);m[k]=(m[k]||0)+1;}
  // Calendario y repasos esperados hasta el día H. Si hace falta llegar más lejos, se rehace con más días.
  let H=0,F,base,caidas,perfiles,ultimoSuelto;
  const landing=(from,gap)=>{const m=caidas[from]||(caidas[from]=[]);return m[gap]||(m[gap]=caer(from,gap,F,H,max));};
  // Reparte v tarjetas en el estado k, repasadas el día d, entre los días en que volverán.
  const avanzar=(mass,d,k,v)=>{for(const [p,gap,next] of pasos(k))for(const [dd,w] of landing(d,gap)){const m=mass[dd]||(mass[dd]=[]);m[next]=(m[next]||0)+v*p*w;}};
  // Propaga una masa de tarjetas: mass[d][estado] = cuántas se repasan el día d. Devuelve repasos esperados por día.
  const propagate=(mass,start)=>{const out=new Float64Array(H);
    for(let d=start;d<H;d++){const m=mass[d];if(!m)continue;for(let k=0;k<m.length;k++){const v=m[k];if(!(v>=1e-6))continue;out[d]+=v;avanzar(mass,d,k,v);}mass[d]=null;}
    return out;};
  const ampliar=h=>{H=h;F=Array.from({length:H},(_,d)=>effectiveFactor(keyFromDayNumber(today0+d),cfg.week));caidas=[];perfiles=new Map();
    const semana={...cfg.week,dates:null};ultimoSuelto=-1;for(let d=0;d<H;d++)if(F[d]!==effectiveFactor(keyFromDayNumber(today0+d),semana))ultimoSuelto=d;
    const masa=[];alDiaDeEstudio(masa);base=propagate(masa,0);};
  // Lo que vence hoy o en un descanso se hace el siguiente día de estudio.
  const alDiaDeEstudio=masa=>masaBase.forEach((m,d)=>{while(d<H&&F[d]<=0)d++;if(d>=H)return;const x=masa[d]||(masa[d]=[]);m.forEach((v,k)=>{x[k]=(x[k]||0)+v;});});
  // Repasos que genera una nueva empezada el día s, contados desde s. Pasado el último día suelto, todas las semanas son iguales y
  // basta un perfil por día de la semana.
  const perfil=s=>{const s0=s>ultimoSuelto?ultimoSuelto+1+(s-ultimoSuelto-1)%7:s;let p=perfiles.get(s0);
    if(!p){const mass=[];avanzar(mass,s0,num('new'),1);perfiles.set(s0,p=propagate(mass,s0+1).subarray(s0));}
    return p;};
  // Los repasos de cada día con techo: salen primero los de plazo más corto y el resto pasa al siguiente día de estudio.
  const plazo=k=>Number(nombres[k].split('|')[2])||0;
  const frenar=(series,q,techo)=>{const n=series.length,mass=[],nueva=num('new'),cola=[];alDiaDeEstudio(mass);
    for(let d=0;d<n;d++){if(!(F[d]>0))continue;const m=mass[d]||[],x=series[d];let sitio=Math.max(0,techo-x.nuevas),hechas=0,esperan=0,s=d+1;while(s<H&&F[s]<=0)s++;
      for(const k of Object.keys(m).map(Number).sort((a,b)=>plazo(a)-plazo(b))){const v=Math.min(m[k],sitio);sitio-=v;hechas+=v;if(v>=1e-6)avanzar(mass,d,k,v);
        esperan+=m[k]-v;if(v<m[k]&&s<H){const y=mass[s]||(mass[s]=[]);y[k]=(y[k]||0)+m[k]-v;}}
      if(q[d])avanzar(mass,d,nueva,q[d]);mass[d]=null;x.repasos=Math.round(hechas);cola.push(esperan);}return cola;};
  ampliar(400);
  return (nuevas,techo=Number(cfg.techoDia)||0)=>{
    const n=Math.max(0,techo?Math.min(nuevas,Math.floor(techo/2)):nuevas);// con techo, las nuevas nunca ocupan más de la mitad
    const q=[];let quedan=fresh,ultimo=-1;
    for(let d=0;quedan>0&&n>0&&d<MAX_DIAS;d++){if(d>=H)ampliar(Math.min(H*2,MAX_DIAS+300));if(!(F[d]>0))continue;
      const x=Math.min(quedan,Math.max(0,d?n:n-introducedToday));if(x){q[d]=x;quedan-=x;ultimo=d;}}
    const hasta=ultimo+1+cola;if(hasta>H)ampliar(hasta);
    const extra=new Float64Array(hasta);q.forEach((x,d)=>{const p=perfil(d);for(let k=d+1;k<hasta;k++)extra[k]+=x*(p[k-d]||0);});
    const series=[...Array(hasta)].map((_,d)=>({day:keyFromDayNumber(today0+d),factor:F[d],nuevas:(q[d]||0)+(d===0?introducedToday:0),repasos:F[d]>0?Math.round(base[d]+extra[d]):0}));
    // Con techo, lo que no cabe un día espera a los siguientes, y mientras espera no genera más repasos (30/12: se contaba dos veces y «Después» salía
    // más alto con techo que sin él). «demora»: días de estudio de cola que se juntan
    // como mucho (pico) y los que quedan cuando las nuevas ya se han acabado y la carga se ha asentado (fin).
    const demora={pico:0,fin:0};if(techo&&series.some(x=>x.nuevas+x.repasos>techo)){const E=frenar(series,q,techo).map(v=>v/techo);demora.pico=Math.max(...E);demora.fin=E.at(-1);}
    const final=series.slice(-28).filter(x=>x.factor>0);
    return {fresh,fin:quedan>0?null:ultimo<0?today:series[ultimo].day,series,demora,semana:semanaMasCargada(series),estable:Math.round(final.reduce((a,x)=>a+x.nuevas+x.repasos,0)/(final.length||1))};
  };
}

/** Tarjetas por día de estudio en la semana más cargada. Un día suelto más alto no cuenta: se compensa en la semana. */
export function semanaMasCargada(s){let max=0;
  for(let i=0;i<Math.max(1,s.length-6);i++){let t=0,f=0;for(const x of s.slice(i,i+7)){t+=x.nuevas+x.repasos;f+=x.factor;}if(f>0)max=Math.max(max,t/Math.max(1,f));}return Math.round(max);}
// Meta de Pedro (12/12): para julio ya hay que sabérselo casi todo; todas las nuevas, dentro antes del 1 de julio siguiente.
export const metaJulio=(hoy=new Date())=>`${hoy.getFullYear()+(hoy.getMonth()>5?1:0)}-07-01`;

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
  const max=topeDe(cfg);
  const pf={new:fail.new??.3,learning:fail.learning??.1,review:fail.review??.06},model=makeModel(cfg,pf),tz=cfg.timezone;
  const reps=new Map();const grupo=k=>{if(k==='new')return 'nuevas';const [ph,,iv]=k.split('|');return casiMadura({phase:ph,nominalInterval:Number(iv)},max)?'verdes':'rojas';};
  const lc=new Map(),landing=(from,gap)=>{const k=from*1000+gap;if(!lc.has(k))lc.set(k,caer(from,gap,F,H,max));return lc.get(k);};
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

/**
 * Fallos reales para el plan: de cada vez que una tarjeta toca, si se falla. Solo cuenta la primera respuesta: las repeticiones de «Otra vez» hasta
 * sabérsela son el mismo fallo (30/12: contaban como fallos nuevos y el plan salía mucho más cargado de lo real). Con pocas respuestas, valores típicos.
 */
export function fallosReales(reviews,o){const acc={new:[0,0],review:[0,0]};
  for(const r of visitas(reviews,o)){const a=acc[r.fromPhase==='new'?'new':'review'];a[0]++;if(r.grade==='again')a[1]++;}
  const pick=(k,def)=>acc[k][0]>=150?Math.min(.6,Math.max(.01,acc[k][1]/acc[k][0])):def;return {new:pick('new',.3),learning:.1,review:pick('review',.06)};}
/** La primera respuesta de cada vez que tocó una tarjeta, sin las repeticiones que siguen a un fallo ni las del mismo día. */
export function visitas(reviews,{desde=0,timezone=DEFAULT_CONFIG.timezone}={}){const ult=new Map();
  return (reviews||[]).filter(r=>r.answeredAt>=desde).sort((a,b)=>a.answeredAt-b.answeredAt).filter(r=>{const dia=localDayKey(r.answeredAt,timezone),u=ult.get(r.cardId);ult.set(r.cardId,{dia,mal:r.grade==='again'});
    return u?!u.mal&&u.dia!==dia:r.fromPhase!=='relearning';});}
