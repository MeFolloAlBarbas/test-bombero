import {DAY_MS,topeDe,DEFAULT_CONFIG,localDayKey,dayNumber,keyFromDayNumber,effectiveFactor,classifyCard,clamp,instantForDayStart,masteryIndex,balanceWindow,diasDeEstudio,shiftEffective} from './core.js?v=1';
import {tieneLarga,antesDeLarga} from './larga.js?v=1';

export function cardCost(card,observed={}){
  if(card.phase==='new')return observed.newPerNewCard??3;
  if((card.phase==='learning'||card.phase==='relearning')&&card.dueKind==='short')return observed.shortStep??1;
  return observed.reviewPerCard??1.15;
}
function isShort(card){return (card.phase==='learning'||card.phase==='relearning')&&card.dueKind==='short';}
function eligible(card,now,day){
  if(card.suspended||card.orphan||card.conflict||card.deletedAt||card.tombstone||(card.buried&&(!card.buriedUntilDay||card.buriedUntilDay>=day)))return false;
  if(card.phase==='new')return false;
  if(isShort(card))return (card.dueAt||Infinity)<=now;
  return (card.dueDay||'9999-99-99')<=day;
}
function makeTask(c,kind,order,cost=0,day=localDayKey()){const phase=classifyCard(c,day)||'new';return {cost,id:`${c.id}:${c.dueAt||c.dueDay||'new'}`,cardId:c.id,deckId:c.deckId,category:phase,originCategory:phase,kind,dueAt:c.dueAt||0,dueDay:c.dueDay||null,order};}
function priorityIndex(id,arr){const i=arr.indexOf(id);return i<0?arr.length:i;}
function getNewQueues(cards,deckPriority){const sorted=cards.slice().sort((a,b)=>priorityIndex(a.deckId,deckPriority)-priorityIndex(b.deckId,deckPriority)||(a.sourceOrder??0)-(b.sourceOrder??0)||String(a.id).localeCompare(String(b.id)));const queues=new Map();for(const c of sorted){if(!queues.has(c.deckId))queues.set(c.deckId,[]);queues.get(c.deckId).push(c);}return queues;}
// Nuevas que han salido desde la última larga: primero las ya preparadas (en su orden) y, si no llevan ninguna, las empezadas. Sigue la cuenta de un día a otro.
export function nuevasDesdeLarga(cards,listas=[]){const i=listas.map(tieneLarga).lastIndexOf(true);if(i>=0)return listas.length-1-i;
  const vistas=cards.filter(c=>c.phase!=='new'&&c.firstAnsweredAt),ult=vistas.reduce((n,c)=>tieneLarga(c)?Math.max(n,c.firstAnsweredAt):n,0);return listas.length+vistas.filter(c=>c.firstAnsweredAt>ult).length;}
function takeNewCards({cards,count,day,deckPriority,deckLimits,globalLimit,allCards=cards,proportional=false,van=0}){
  const queues=getNewQueues(cards,deckPriority),order=[...new Set([...deckPriority,...queues.keys()])],out=[],perDeck={};
  // Las largas, espaciadas (larga.js): si aún no toca otra, sale la siguiente normal de su mazo y la larga espera la primera.
  let largas=cards.filter(tieneLarga).length,normales=cards.length-largas;
  const saca=q=>{const i=tieneLarga(q[0])&&van<antesDeLarga(normales,largas,van)?Math.max(0,q.findIndex(c=>!tieneLarga(c))):0,c=q.splice(i,1)[0];if(tieneLarga(c)){van=0;largas--;}else{van++;normales--;}return c;};
  // Reparto «uno detrás de otro» (11/12): las nuevas salen del primer mazo de deckPriority hasta acabarlo, luego del siguiente.
  if(proportional==='seq'){for(const id of order){const q=queues.get(id);while(q?.length&&out.length<count)out.push(saca(q));if(out.length>=count)break;}return out;}
  // Con un reparto de carga activo, las nuevas de cada mazo entran en proporción a las que le quedan, para que todos los
  // mazos avancen a la vez y terminen juntos (3/12). Sin reparto, una de cada mazo por turno, como Anki.
  if(proportional){const g=order.filter(id=>queues.get(id)?.length).map(id=>({id,q:queues.get(id),n:queues.get(id).length,i:0}));
    while(out.length<count){let best=null;for(const x of g){if(x.i>=x.n)continue;const r=(x.i+.5)/x.n;if(!best||r<best.r)best={x,r};}if(!best)break;best.x.i++;out.push(saca(best.x.q));perDeck[best.x.id]=(perDeck[best.x.id]||0)+1;}
    return out;}
  const already=allCards.filter(c=>c.introducedDay===day).reduce((o,c)=>(o[c.deckId]=(o[c.deckId]||0)+1,o),{});
  const limits=new Map(order.map(id=>[id,deckLimits[id]===undefined||deckLimits[id]===null?globalLimit:Math.max(0,Number(deckLimits[id])||0)]));
  let progress=true;while(out.length<count&&progress){progress=false;for(const id of order){if(out.length>=count)break;const q=queues.get(id);if(!q?.length)continue;const used=(already[id]||0)+(perDeck[id]||0),limit=limits.get(id)??globalLimit;if(used>=limit)continue;out.push(saca(q));perDeck[id]=(perDeck[id]||0)+1;progress=true;}}
  return out;
}
// Con límite fijo, cuántas de las nuevas de hoy son de cada mazo: mismos turnos que takeNewCards. «hay»: nuevas que quedan + empezadas hoy.
export function partesNuevas({hay,total,orden=[],limites={}}){
  const partes=new Map([...new Set([...orden,...hay.keys()])].filter(id=>hay.get(id)>0).map(id=>[id,0]));
  for(let sigue=true;sigue&&total>0;){sigue=false;for(const [id,n] of partes){if(total<=0)break;if(n>=Math.min(hay.get(id),limites[id]??Infinity))continue;partes.set(id,n+1);total--;sigue=true;}}
  return partes;
}
function overloadedFutureDays(cards,day,capacity,config,observedCosts,now){
  const loads=new Map();for(const c of cards){if(c.phase==='new'||isShort(c)||!c.dueDay||c.dueDay<=day||c.suspended||c.orphan||c.conflict||c.deletedAt||(c.buried&&(!c.buriedUntilDay||c.buriedUntilDay>=day)))continue;loads.set(c.dueDay,(loads.get(c.dueDay)||0)+cardCost(c,observedCosts));}
  const overloaded=new Set();for(const [d,load] of loads){const cap=Math.floor(capacity*(effectiveFactor(d,config.week)||0));if(load>cap)overloaded.add(d);}return overloaded;
}
export function allocateDay({cards,day=localDayKey(),config={},capacityTarget,capacityAdaptive,observedCosts={},deckPriority=[],deckLimits={},now=Date.now(),excludeIds=[],proportionalNew=false,desdeLarga=nuevasDesdeLarga(cards)}){
  const cfg={...DEFAULT_CONFIG,...config,week:{...DEFAULT_CONFIG.week,...(config.week||{})}},excluded=new Set(excludeIds);
  // Sin tope de repasos (2/12): un día de estudio admite todo lo que vence; el día de descanso no planifica nada (se puede ampliar a mano).
  const factor=effectiveFactor(day,cfg.week),capTarget=Math.min(capacityTarget??cfg.capacityTarget??Infinity,capacityAdaptive??cfg.capacityAdaptive??Infinity),capped=Number.isFinite(capTarget),capacity=factor<=0?0:capped?Math.max(0,Math.floor(capTarget*factor)):Infinity;
  const available=cards.filter(c=>!excluded.has(c.id)&&!c.suspended&&!c.orphan&&!c.conflict&&!c.deletedAt&&!c.tombstone&&!(c.buried&&(!c.buriedUntilDay||c.buriedUntilDay>=day)));
  const dayEnd=instantForDayStart(keyFromDayNumber(dayNumber(day)+1),cfg.timezone)-1;const shortCandidates=available.filter(c=>isShort(c)&&(c.dueAt||Infinity)<=dayEnd)
    .sort((a,b)=>(a.dueAt||0)-(b.dueAt||0)||String(a.id).localeCompare(String(b.id)));
  // Short steps have first claim on capacity, but a large short-step backlog cannot overrun it.
  const short=[],deferredShort=[];let used=0;
  for(const c of shortCandidates){const cost=cardCost(c,observedCosts);if(used+cost<=capacity){short.push(c);used+=cost;}else deferredShort.push(c);}
  // Hermanas (12/12): dos tarjetas de la misma nota no salen el mismo día (una chivaría la respuesta de la otra). Cuenta lo ya
  // respondido hoy y lo que está en pasos cortos; entre las que vencen, se queda la más antigua y las demás esperan a mañana.
  const dayStart=instantForDayStart(day,cfg.timezone),usadas=new Set([...cards.filter(c=>c.noteId&&c.lastAnsweredAt>=dayStart&&c.lastAnsweredAt<=dayEnd),...shortCandidates].map(c=>c.noteId).filter(Boolean));
  const due=available.filter(c=>c.phase!=='new'&&!isShort(c)&&eligible(c,now,day)).sort((a,b)=>String(a.dueDay||'').localeCompare(String(b.dueDay||''))||String(a.id).localeCompare(String(b.id)))
    .filter(c=>{if(!c.noteId)return true;if(usadas.has(c.noteId))return false;usadas.add(c.noteId);return true;});
  // Allocation is strict: oldest theoretical due date, then stable ID. Mastery only affects presentation.
  const dueForAssignment=due.slice().sort((a,b)=>String(a.dueDay||'').localeCompare(String(b.dueDay||''))||String(a.id).localeCompare(String(b.id)));
  const selectedDue=[],deferred=[];
  const newAvailable=available.filter(c=>c.phase==='new').sort((a,b)=>(Number(a.ordinal)||0)-(Number(b.ordinal)||0)).filter(c=>{if(!c.noteId)return true;if(usadas.has(c.noteId))return false;usadas.add(c.noteId);return true;});
  const alreadyIntroduced=cards.filter(c=>c.introducedDay===day).length;
  const unlimitedNew=cfg.globalNewLimit==null&&factor>0,gLimit=factor<=0?0:cfg.globalNewLimit==null?Infinity:Math.ceil(cfg.globalNewLimit*factor);/* media jornada = la mitad de nuevas si hay límite */
  const scaledDeckLimits=factor>0&&factor<1?Object.fromEntries(Object.entries(deckLimits).map(([k,v])=>[k,v==null?v:Math.ceil(Number(v)*factor)])):factor<=0?Object.fromEntries(Object.keys(deckLimits).map(k=>[k,0])):deckLimits;deckLimits=scaledDeckLimits;/* sin límite (2/12): entran todas las nuevas, sin depender de la capacidad */
  const globalRoom=unlimitedNew?Infinity:Math.max(0,gLimit-alreadyIntroduced),newCost=observedCosts.newPerNewCard??3;
  const backlog=due.length>0||shortCandidates.length>0;
  // Only an explicitly configured minimum may reserve new-card capacity ahead of overdue cards.
  const minimum=backlog?Math.min(Math.max(0,Number(cfg.minimumNewWithBacklog)||0),globalRoom,newAvailable.length,
    Math.floor(Math.max(0,capacity-used)/newCost)):0;
  const reservedNew=takeNewCards({cards:newAvailable,count:minimum,day,deckPriority,deckLimits,globalLimit:gLimit,allCards:cards,proportional:proportionalNew,van:desdeLarga});
  used+=reservedNew.length*newCost;
  for(const c of dueForAssignment){const cost=cardCost(c,observedCosts);if(used+cost<=capacity){selectedDue.push(c);used+=cost;}else deferred.push(c);}
  const theoreticalLoadCost=shortCandidates.reduce((n,c)=>n+cardCost(c,observedCosts),0)+due.reduce((n,c)=>n+cardCost(c,observedCosts),0);
  // Advance only if a future effective day is over capacity. The theoretical due date stays intact.
  /* sin tope (lo normal), ningún día futuro está «sobrecargado»: el reparto se hace al programar (core.estudioDay) */
  const overloaded=capped?overloadedFutureDays(available,day,Math.floor(capTarget),cfg,observedCosts,now):new Set();
  let room=Math.max(0,capacity-used);const advanced=[];
  if(room>0&&overloaded.size){const future=available.filter(c=>c.phase!=='new'&&!isShort(c)&&!selectedDue.some(x=>x.id===c.id)&&c.dueDay>day&&overloaded.has(c.dueDay)&&c.nominalInterval>=5)
      .sort((a,b)=>String(a.dueDay).localeCompare(String(b.dueDay))||String(a.id).localeCompare(String(b.id)));
    for(const c of future){const maxAdvance=Math.min(2,Math.floor(.20*(c.nominalInterval||0))),distance=diasDeEstudio(day,c.dueDay,cfg.week);if(!maxAdvance||distance<1||distance>maxAdvance)continue;const cost=cardCost(c,observedCosts);if(room>=cost){advanced.push(c);room-=cost;used+=cost;}}
  }
  const remainingNew=unlimitedNew?Math.max(0,newAvailable.length-reservedNew.length):Math.max(0,Math.min(globalRoom,Math.floor(Math.max(0,capacity-used)/newCost))-reservedNew.length);
  const additionalNew=takeNewCards({cards:newAvailable.filter(c=>!reservedNew.some(x=>x.id===c.id)),count:remainingNew,day,deckPriority,deckLimits,globalLimit:gLimit,allCards:[...cards,...reservedNew.map(c=>({...c,introducedDay:day}))],proportional:proportionalNew,van:reservedNew.length?nuevasDesdeLarga(cards,reservedNew):desdeLarga});
  used+=additionalNew.length*newCost;
  // Ponerse al día (12/12): las atrasadas salen por riesgo de olvido (días desde el último repaso / intervalo que tocaba), de más a
  // menos; así, si no da tiempo a todas, se hacen primero las que más se van a olvidar. A igualdad, la más antigua.
  const riesgo=c=>{const last=c.lastAnsweredAt?dayNumber(localDayKey(c.lastAnsweredAt,cfg.timezone)):dayNumber(c.dueDay)-Math.max(1,Number(c.nominalInterval)||1);return (dayNumber(day)-last)/Math.max(1,Number(c.nominalInterval)||Number(c.dueGap)||1);};
  const atrasadas=selectedDue.filter(c=>c.dueDay<day),r=new Map(atrasadas.map(c=>[c.id,riesgo(c)])),overdue=atrasadas.sort((a,b)=>r.get(b.id)-r.get(a.id)||String(a.dueDay).localeCompare(String(b.dueDay))||String(a.id).localeCompare(String(b.id)));
  // Las de hoy, de la que peor te sabes a la que mejor, igual que las atrasadas: si cortas a mitad, lo que queda es lo más seguro (Pedro, 18/12).
  const dueToday=selectedDue.filter(c=>c.dueDay===day).sort((a,b)=>masteryIndex(a).value-masteryIndex(b).value||String(a.dueDay).localeCompare(String(b.dueDay))||String(a.id).localeCompare(String(b.id)));
  const advancedSorted=advanced.sort((a,b)=>masteryIndex(b).value-masteryIndex(a).value||String(a.dueDay).localeCompare(String(b.dueDay))||String(a.id).localeCompare(String(b.id)));
  const newTasks=[...reservedNew,...additionalNew].map((c,i)=>makeTask(c,'new',i,newCost,day));
  const tasks=[...short.map((c,i)=>makeTask(c,'short',i,cardCost(c,observedCosts),day)),...overdue.map((c,i)=>makeTask(c,'overdue',i,cardCost(c,observedCosts),day)),...dueToday.map((c,i)=>makeTask(c,'due',i,cardCost(c,observedCosts),day)),...advancedSorted.map((c,i)=>makeTask(c,'advanced',i,cardCost(c,observedCosts),day)),...newTasks];
  return {day,capacity,reserved:used,remaining:Math.max(0,capacity-used),theoreticalLoadCost,tasks:tasks.map((t,i)=>({...t,order:i})),pending:countPending(tasks),deferred:[...deferredShort.map(c=>c.id),...deferred.map(c=>c.id)],newIntroduced:newTasks.length,overdue:due.filter(c=>c.dueDay<day).length,overloadedFuture:[...overloaded]};
}
/**
 * Techo de tarjetas al día (Pedro, 16/12; opcional, config.techoDia): si tocan más, salen las que más riesgo tienen de olvidarse y
 * las demás esperan, aunque pasen del máximo entre repasos. No se cambia ninguna fecha: solo se decide quién sale hoy, igual en todos
 * los dispositivos. Lo ya respondido hoy ocupa su sitio, así que la lista no varía mientras se estudia.
 * nuevas: las de hoy (cuentan dentro del techo), o null si no hay límite: entonces entran las que quepan después de los repasos.
 * Devuelve {esperan:Set de ids, nuevas:número}.
 */
export function repartirTecho({cards,day,config={},nuevas=null}){
  const cfg={...DEFAULT_CONFIG,...config,week:{...DEFAULT_CONFIG.week,...(config.week||{})}},tz=cfg.timezone,hoy=dayNumber(day),f=effectiveFactor(day,cfg.week)||1;
  const techo=Math.round(Number(cfg.techoDia)*f),limite=topeDe(cfg)+10;
  // Días de estudio que lleva cada tarjeta desde que salió.
  const llevan=new Map(),lleva=u=>{let v=llevan.get(u);if(v==null)llevan.set(u,v=diasDeEstudio(keyFromDayNumber(u),day,cfg.week));return v;};
  const dias=new Map(),dia=ms=>{const k=Math.floor(ms/900e3);let d=dias.get(k);if(d==null)dias.set(k,d=dayNumber(localDayKey(ms,tz)));return d;};
  let usados=0;const tocan=[];
  for(const c of cards){if(c.phase==='new'||c.conflict||!classifyCard(c,day))continue;const ult=c.lastAnsweredAt?dia(c.lastAnsweredAt):null;
    if(ult===hoy){if(c.introducedDay!==day)usados++;continue;}
    if(c.dueKind==='short'){if(c.dueAt&&dia(c.dueAt)<=hoy)usados++;continue;}
    if(!c.dueDay||c.dueDay>day)continue;
    const n=Math.max(1,Number(c.nominalInterval)||1),van=ult==null?hoy-dayNumber(c.dueDay)+n:lleva(ult);
    // Riesgo: días que lleva entre los que le tocaban, y algo más si ya se ha fallado. Si lleva 10 días de estudio más que el máximo (unos 30 de calendario con 16), la primera.
    tocan.push({id:c.id,riesgo:van>=limite?1e6+van:(van+1)/n*(1+.3*(Number(c.lapses)||0))});}
  const sitio=Math.max(0,techo-usados-(nuevas==null?0:Math.min(nuevas,Math.floor(techo/2))));
  tocan.sort((a,b)=>b.riesgo-a.riesgo||(a.id<b.id?-1:1));
  return {esperan:new Set(tocan.slice(sitio).map(x=>x.id)),nuevas:nuevas==null?Math.max(0,techo-usados-tocan.length):Math.min(nuevas,Math.floor(techo/2))};
}
export function countPending(tasks){const o={new:0,learning:0,review:0};for(const t of tasks){if(t.status==='done')continue;const k=t.originCategory||t.category;if(k==='new')o.new++;else if(k==='learning'||k==='relearning')o.learning++;else if(k==='review')o.review++;}return o;}
export function nextShortSteps(cards,now=Date.now(),day=localDayKey()){
  const end=instantForDayStart(keyFromDayNumber(dayNumber(day)+1));return cards.filter(c=>!c.suspended&&!c.orphan&&!c.conflict&&!c.deletedAt&&isShort(c)&&c.dueAt>now&&c.dueAt<end).sort((a,b)=>a.dueAt-b.dueAt);
}
export function buildForecast({cards,startDay=localDayKey(),days=16,config={},capacityTarget,capacityAdaptive,observedCosts={},deckPriority=[],deckLimits={},now=Date.now()}){
  const out=[],assigned=new Set();for(let i=0;i<days;i++){const day=keyFromDayNumber(dayNumber(startDay)+i),dayNow=i===0?now:instantForDayStart(keyFromDayNumber(dayNumber(day)+1),config.timezone||DEFAULT_CONFIG.timezone)-1;
    const r=allocateDay({cards,day,config,capacityTarget,capacityAdaptive,observedCosts,deckPriority,deckLimits,now:dayNow,excludeIds:[...assigned]});for(const t of r.tasks)assigned.add(t.cardId);out.push({...r,rest:effectiveFactor(day,{...DEFAULT_CONFIG.week,...(config.week||{})})===0});}
  return out;
}
export function estimateObservedCosts(dailyRecords,{weekFactors=DEFAULT_CONFIG.week,defaultLong=1.15,defaultNew=3}={}){
  const lastDay=dailyRecords.at(-1)?.day||'1970-01-01',keys=[];for(let n=dayNumber(lastDay);n>=dayNumber(lastDay)-60&&keys.length<14;n--){const k=keyFromDayNumber(n);if(effectiveFactor(k,weekFactors)>0)keys.push(k);}const set=new Set(keys),rows=dailyRecords.filter(d=>set.has(d.day)&&!d.incident);
  const longResponses=rows.reduce((n,d)=>n+(d.longResponses||0),0),longCards=rows.reduce((n,d)=>n+(d.longDistinctCards?.length||0),0),newResponses=rows.reduce((n,d)=>n+(d.newResponses||0),0),newCards=rows.reduce((n,d)=>n+(d.newIntroduced||0),0);
  return {reviewPerCard:longCards&&longResponses?Math.max(1,longResponses/longCards):defaultLong,newPerNewCard:newCards&&newResponses?Math.max(1,newResponses/newCards):defaultNew,shortStep:1};
}
export function updateAdaptiveCapacity({current,target,dailyRecords,weekFactors=DEFAULT_CONFIG.week}){
  const lastDay=dailyRecords.at(-1)?.day||'1970-01-01';const effectiveKeys=[];for(let n=dayNumber(lastDay);n>=dayNumber(lastDay)-60&&effectiveKeys.length<14;n--){const key=keyFromDayNumber(n);if(effectiveFactor(key,weekFactors)>0)effectiveKeys.push(key);}const keySet=new Set(effectiveKeys);const last14=dailyRecords.filter(d=>keySet.has(d.day));
  const valid=last14.filter(d=>{const f=effectiveFactor(d.day,weekFactors);return !d.incident&&(d.theoreticalLoadCost??0)>=.8*target*f;});
  if(valid.length<5)return Math.min(current,target);const vals=valid.map(d=>d.responses/effectiveFactor(d.day,weekFactors)).sort((a,b)=>a-b);
  const median=vals.length%2?vals[(vals.length-1)/2]:(vals[vals.length/2-1]+vals[vals.length/2])/2;
  return Math.min(target,Math.round(clamp(median,.9*current,1.1*current)));
}

// Reparte las fechas futuras ya programadas (p. ej., las que vienen de Anki o tras cambiar la jornada del sábado/domingo):
// cada tarjeta se queda dentro de su margen (±1–2 días de estudio según el intervalo) y nunca cae en día de descanso.
// Devuelve solo los cambios: [{id,dueDay}].
export function rebalanceSchedule(cards,today=localDayKey(),calendar=DEFAULT_CONFIG.week,{strict=false,estudio=false,max=16,timezone=DEFAULT_CONFIG.timezone}={}){
  const list=cards.filter(c=>!c.deletedAt&&!c.suspended&&c.phase!=='new'&&c.dueKind!=='short'&&c.dueDay&&c.dueDay>today).sort((a,b)=>a.dueDay.localeCompare(b.dueDay)||String(a.id).localeCompare(String(b.id)));
  const load=new Map(),changes=[];
  if(strict){const t=dayNumber(today);
    // Calendario estricto: nunca más tarde del tope desde el último repaso ni de su fecha actual si ya estaba en el tope; nunca en descanso.
    for(const c of list){const cur=dayNumber(c.dueDay),last=c.lastAnsweredAt?dayNumber(localDayKey(c.lastAnsweredAt,timezone)):cur-Math.max(1,Number(c.nominalInterval)||1),limit=Math.max(estudio?dayNumber(shiftEffective(keyFromDayNumber(last),max,calendar)):last+max,c.catchUp&&dayNumber(c.catchUp)>=cur?dayNumber(c.catchUp):0), /* atrasada repartida a propósito (Repartir la carga): su día vale */
        n=Math.max(1,Number(c.nominalInterval)||Number(c.dueGap)||1),w=balanceWindow(n);let best=null,bestScore=Infinity;
      for(let d=cur-Math.max(w,effectiveFactor(c.dueDay,calendar)<=0?4:0);d<=Math.min(cur+w,limit);d++){if(d<=t)continue;const k=keyFromDayNumber(d),f=effectiveFactor(k,calendar);if(f<=0)continue;const off=d-cur;
        const score=((load.get(k)||0)+1)/f*(1+.08*Math.abs(off))+(off>0?1e-6:0)+Math.abs(off)*1e-7;if(score<bestScore){bestScore=score;best=k;}}
      if(!best)best=c.dueDay;load.set(best,(load.get(best)||0)+1);if(best!==c.dueDay)changes.push({id:c.id,dueDay:best});}
    return changes;}
  for(const c of list){const rest=effectiveFactor(c.dueDay,calendar)<=0,anchor=rest?shiftEffective(c.dueDay,1,calendar):c.dueDay,n=Math.max(1,Number(c.nominalInterval)||Number(c.dueGap)||1),w=Math.max(rest?1:0,balanceWindow(n));
    let best=anchor,bestScore=Infinity;
    for(let off=-w;off<=w;off++){const k=off?shiftEffective(anchor,off,calendar):anchor;if(k<=today)continue;const f=effectiveFactor(k,calendar);if(f<=0)continue;const score=((load.get(k)||0)+1)/f*(1+.08*Math.abs(off))+Math.abs(off)*1e-7;if(score<bestScore){bestScore=score;best=k;}}
    load.set(best,(load.get(best)||0)+1);if(best!==c.dueDay)changes.push({id:c.id,dueDay:best});}
  return changes;
}
// Tarjetas que se pueden adelantar con seguridad a hoy (para «Ampliar jornada»): ya han pasado al menos el 85 % de los días
// reales de su intervalo. Primero las más «maduras». Devuelve las tarjetas ordenadas.
export function safeAdvanceCandidates(cards,today=localDayKey(),{timezone=DEFAULT_CONFIG.timezone,excludeIds=[],semana=null/* en el método Monkey, para contar días de estudio */}={}){
  const ex=new Set(excludeIds),t=dayNumber(today);
  return cards.filter(c=>!ex.has(c.id)&&!c.deletedAt&&!c.suspended&&!c.orphan&&!c.conflict&&c.phase!=='new'&&c.dueKind!=='short'&&c.dueDay&&c.dueDay>today&&c.lastAnsweredAt)
    .map(c=>{const n=Math.max(1,Number(c.nominalInterval)||Number(c.dueGap)||1),ult=localDayKey(c.lastAnsweredAt,timezone),elapsed=semana?diasDeEstudio(ult,today,semana):t-dayNumber(ult);return {c,ratio:elapsed/n};})
    .filter(x=>x.ratio>=.85).sort((a,b)=>b.ratio-a.ratio||a.c.dueDay.localeCompare(b.c.dueDay)||String(a.c.id).localeCompare(String(b.c.id))).map(x=>x.c);
}
// Carga media de un día de estudio completo en los próximos días (para saber cuánto es «media» o «entera» jornada).
export function typicalDayLoad(cards,today=localDayKey(),calendar=DEFAULT_CONFIG.week,days=14){
  const load=new Map();for(const c of cards){if(c.deletedAt||c.suspended||c.phase==='new'||c.dueKind==='short'||!c.dueDay||c.dueDay<=today)continue;load.set(c.dueDay,(load.get(c.dueDay)||0)+1);}
  let sum=0,w=0;for(let i=1;i<=days;i++){const k=keyFromDayNumber(dayNumber(today)+i),f=effectiveFactor(k,calendar);if(f<=0)continue;sum+=load.get(k)||0;w+=f;}return w?sum/w:0;
}
