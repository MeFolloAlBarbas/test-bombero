import test from 'node:test';import assert from 'node:assert/strict';
import {answerCard,previewAnswers,relearningIntervals,dueFromInterval,localDayKey,instantForDayStart,DAY_MS,countDeckCards,classifyCard,topeExamen} from '../monkey/core.js';

test('primer aprendizaje: 15 min, 12 h, 1 d',()=>{const p=previewAnswers({phase:'new'});assert.deepEqual(p.map(x=>x.intervalMs),[900000,43200000,DAY_MS]);});
test('transiciones iniciales de aprendizaje',()=>{const now=Date.UTC(2026,11,1,10);for(const [grade,phase,step,due] of [['again','learning',0,900000],['hard','learning',1,43200000],['good','learning',2,DAY_MS]]){const r=answerCard({id:'c',phase:'new'},grade,now);assert.equal(r.card.phase,phase);assert.equal(r.card.stepIndex,step);assert.equal(r.intervalMs,due);}});
test('Bien gradúa desde el último paso a 16 días',()=>{const r=answerCard({id:'c',phase:'learning',stepIndex:16},'good',Date.UTC(2026,11,1,10));assert.equal(r.card.phase,'review');assert.equal(r.card.nominalInterval,16);});
test('reaprendizaje H/G para todos los intervalos 1..16',()=>{const expectedH=[0,1,2,3,3,3,3,3,3,3,3,3,3,3,3,3],expectedG=[1,2,3,4,4,4,4,5,6,6,7,8,8,9,9,10];for(let i=1;i<=16;i++){const r=relearningIntervals(i);assert.equal(r.hard,expectedH[i-1]);assert.equal(r.good,expectedG[i-1]);}});
test('revisión nominal 15: Otra vez 15 min, Difícil 14 d, Bien 16 d',()=>{const p=previewAnswers({phase:'review',nominalInterval:15});assert.deepEqual(p.map(x=>x.intervalMs),[900000,14*DAY_MS,16*DAY_MS]);});
test('reaprendizaje congela intervalo y recupera H/G',()=>{const r=answerCard({id:'c',phase:'review',nominalInterval:15},'again',Date.UTC(2026,11,1,10));assert.equal(r.card.phase,'relearning');assert.equal(r.card.frozenInterval,15);const g=answerCard(r.card,'good',Date.UTC(2026,11,1,10)+900000);assert.equal(g.card.phase,'review');assert.equal(g.card.nominalInterval,9);});
test('intervalos de días vencen a medianoche local',()=>{const start=Date.UTC(2026,10,6,14,30);const r=dueFromInterval(start,DAY_MS,{0:0,1:1,2:1,3:1,4:1,5:1,6:1},'Europe/Madrid');assert.equal(r.dueDay,'2026-11-07');assert.equal(r.dueAt,instantForDayStart('2026-11-07','Europe/Madrid'));});
test('calendario omite domingo descanso',()=>{const start=Date.UTC(2026,10,7,14);const r=dueFromInterval(start,DAY_MS,{0:0,1:1,2:1,3:1,4:1,5:1,6:1},'Europe/Madrid');assert.equal(r.dueDay,'2026-11-09');});
test('contadores excluyen suspendidas, huérfanas y conflictos',()=>{const cards=[{id:'1',deckId:'a',phase:'new'},{id:'2',deckId:'b',phase:'learning'},{id:'3',deckId:'b',phase:'review',nominalInterval:16},{id:'4',deckId:'b',phase:'review',suspended:true},{id:'5',deckId:'b',phase:'new',orphan:true}];assert.deepEqual(countDeckCards(cards,'a',['b']),{new:1,learning:1,review:1});});
test('zona horaria y cambio DST producen días locales correctos',()=>{const a=instantForDayStart('2026-03-29','Europe/Madrid'),b=instantForDayStart('2026-03-30','Europe/Madrid');assert.equal(b-a,23*3600000);assert.equal(localDayKey(a,'Europe/Madrid'),'2026-03-29');});
test('tarjetas enterradas se excluyen solo hasta el día de liberación',()=>{const c={phase:'review',nominalInterval:16,buried:true,buriedUntilDay:'2026-12-02'};assert.equal(classifyCard(c,'2026-12-02'),null);assert.equal(classifyCard(c,'2026-12-03'),'review');});

// ---- Algoritmo v2 (2/12) ----
const T=Date.UTC(2026,11,1,10),D=86400000;
test('v2: fallo en un escalón de 2 días o más pasa a reaprendizaje y vuelve con G',()=>{
  const card={phase:'learning',stepIndex:15,lastAnsweredAt:T-14*D}; // escalón de 14 días
  const a=answerCard(card,'again',T).card;assert.equal(a.phase,'relearning');assert.equal(a.frozenInterval,14);
  const g=answerCard(a,'good',T+20*60000).card;assert.equal(g.phase,'review');assert.equal(g.nominalInterval,relearningIntervals(14).good);
});
test('v2: fallo en el escalón de 1 día sigue volviendo a 15 min',()=>{
  const a=answerCard({phase:'learning',stepIndex:2,lastAnsweredAt:T-D},'again',T);assert.equal(a.card.phase,'learning');assert.equal(a.card.stepIndex,0);assert.equal(a.intervalMs,15*60000);
});
test('v2: acertar con retraso en la escalera cuenta los días reales',()=>{
  const r=answerCard({phase:'learning',stepIndex:6,lastAnsweredAt:T-12*D},'good',T); // escalón de 5 días, aguantó 12
  assert.equal(r.intervalMs,13*D);
  const g=answerCard({phase:'learning',stepIndex:6,lastAnsweredAt:T-20*D},'good',T);assert.equal(g.card.phase,'review');assert.equal(g.card.nominalInterval,16);
  const n=answerCard({phase:'learning',stepIndex:6,lastAnsweredAt:T-5*D},'good',T);assert.equal(n.intervalMs,6*D); // a tiempo: +1
});
test('v2: acertar con retraso en repaso cuenta los días reales (tope 16)',()=>{
  assert.equal(answerCard({phase:'review',nominalInterval:10,lastAnsweredAt:T-14*D},'good',T).card.nominalInterval,15);
  assert.equal(answerCard({phase:'review',nominalInterval:5,lastAnsweredAt:T-30*D},'good',T).card.nominalInterval,16);
  assert.equal(answerCard({phase:'review',nominalInterval:10,lastAnsweredAt:T-14*D},'hard',T).card.nominalInterval,9);
});
test('v2: los botones muestran lo mismo que se aplica al responder',()=>{
  const card={phase:'learning',stepIndex:6,lastAnsweredAt:T-12*D};
  const p=previewAnswers(card,{},T);for(const x of p)assert.equal(x.intervalMs,answerCard(card,x.grade,T).intervalMs);
});

test('verde desde el 70 % del plazo máximo (9/12)', async ()=>{
  const {classifyCard,setTopeVerde}=await import('../monkey/core.js');
  setTopeVerde(16);
  assert.equal(classifyCard({phase:'learning',nominalInterval:11}),'learning','11 días de 16 aún es roja');
  assert.equal(classifyCard({phase:'learning',nominalInterval:12}),'review','12 días de 16 (más del 70 %) ya es verde');
  assert.equal(classifyCard({phase:'relearning',nominalInterval:14}),'learning','reaprendiendo sigue roja');
  assert.equal(classifyCard({phase:'review',nominalInterval:3}),'learning','de repaso con 3 días (vuelve de reaprender) sigue roja');
  assert.equal(classifyCard({phase:'review',nominalInterval:16}),'review','de repaso con el máximo es verde');
  setTopeVerde(30);assert.equal(classifyCard({phase:'learning',nominalInterval:12}),'learning','con tope 30, hace falta más de 21');
  setTopeVerde(16);
});

// v7: escalera que acelera (11/12)
function escalera(notas,extra={}){
  const cfg={week:{1:1,2:1,3:1,4:1,5:1,6:1,0:1},timezone:'Europe/Madrid'};
  let c={id:'x',phase:'new',...extra},t=Date.UTC(2027,0,4,9);const out=[];
  for(const g of notas){const r=answerCard(c,g,t,cfg);c=r.card;out.push(r.intervalMs>=DAY_MS?Math.round(r.intervalMs/DAY_MS):'m');t=Math.max(c.dueAt,t+60000);}
  return {out,c};
}
test('v7: una tarjeta que siempre se acierta sube 1, 2, 4, 6, 9, 12 días y se gradúa con el tope',()=>{
  const {out,c}=escalera(Array(7).fill('good'));
  assert.deepEqual(out,[1,2,4,6,9,12,16]);assert.equal(c.phase,'review');assert.equal(c.bienSeguidas,undefined);
});
test('v7: «Difícil» reinicia la racha y se vuelve a subir de uno en uno',()=>{
  const {out}=escalera(['good','good','good','hard','good','good','good']);
  assert.deepEqual(out,[1,2,4,3,4,6,8]);
});
test('v7: la racha solo vale si la última nota fue «Bien» (otro dispositivo con la versión anterior)',()=>{
  const cfg={week:{1:1,2:1,3:1,4:1,5:1,6:1,0:1},timezone:'Europe/Madrid'};
  const base={id:'x',phase:'learning',stepIndex:5,nominalInterval:4,bienSeguidas:4,lastAnsweredAt:Date.UTC(2027,0,4,9)};
  const t=Date.UTC(2027,0,8,9);
  assert.equal(answerCard({...base,lastGrade:'good'},'good',t,cfg).card.stepIndex,8);   // racha 5 → salta 3
  assert.equal(answerCard({...base,lastGrade:'hard'},'good',t,cfg).card.stepIndex,6);   // racha ignorada → salta 1
});

test('v8: tras un fallo, la vuelta en repaso acelera con cada «Bien» seguido',()=>{
  const cfg={week:{1:1,2:1,3:1,4:1,5:1,6:1,0:1},timezone:'Europe/Madrid'};
  let c={id:'x',phase:'review',nominalInterval:16,lastAnsweredAt:Date.UTC(2027,0,4,9)},t=Date.UTC(2027,0,20,9);const out=[];
  for(const g of ['again','good','good','good','good','good','good']){const r=answerCard(c,g,t,cfg);c=r.card;out.push(r.intervalMs>=DAY_MS?Math.round(r.intervalMs/DAY_MS):'m');t=Math.max(c.dueAt,t+60000);}
  assert.deepEqual(out,['m',10,11,13,15,16,16]);assert.equal(c.bienSeguidas,undefined);
});

test('v8: con un tope mayor, la escalera sigue de día en día hasta el tope (no salta de 15 al tope)',()=>{
  const cfg={week:{1:1,2:1,3:1,4:1,5:1,6:1,0:1},timezone:'Europe/Madrid',maxInterval:30};
  let c={id:'x',phase:'new'},t=Date.UTC(2027,0,4,9);const out=[];
  for(let i=0;i<10;i++){const r=answerCard(c,'good',t,cfg);c=r.card;out.push(Math.round(r.intervalMs/DAY_MS));t=c.dueAt;}
  assert.deepEqual(out,[1,2,4,6,9,12,16,20,25,30]);assert.equal(c.phase,'review');
});

test('v9: modo examen: el tope baja al acercarse el examen y nunca rompe la escalera',()=>{
  const cfg={week:{1:1,2:1,3:1,4:1,5:1,6:1,0:1},timezone:'Europe/Madrid',maxInterval:16,examDate:'2027-02-01'};
  assert.equal(topeExamen(16,'2027-02-01',Date.UTC(2027,0,11,9)),14);   // faltan 21 días
  assert.equal(topeExamen(16,'2027-02-01',Date.UTC(2027,0,23,9)),10);   // faltan 9
  assert.equal(topeExamen(16,'2027-02-01',Date.UTC(2027,1,2,9)),16);    // ya pasó
  // Tarjeta en el escalón de 11 días cuando el tope ya es 10: se gradúa con el tope del momento, sin fallar.
  const r=answerCard({id:'x',phase:'learning',stepIndex:12,nominalInterval:11,lastAnsweredAt:Date.UTC(2027,0,12,9),lastGrade:'good',bienSeguidas:6},'good',Date.UTC(2027,0,23,9),cfg);
  assert.equal(r.card.phase,'review');assert.ok(Math.round(r.intervalMs/DAY_MS)<=10);
});
test('v10: los tres botones dan siempre plazos distintos y en orden',()=>{
  const T=Date.UTC(2026,11,15,9),cfg={week:{0:0,1:1,2:1,3:1,4:1,5:1,6:.5}},ver=c=>previewAnswers({id:'x',lastAnsweredAt:T-DAY_MS,...c},cfg,T).map(x=>x.intervalMs);
  const casos=[{phase:'new'},...Array.from({length:17},(_,i)=>({phase:'learning',stepIndex:i})),...Array.from({length:15},(_,i)=>({phase:'review',nominalInterval:i+1})),...Array.from({length:16},(_,i)=>({phase:'relearning',stepIndex:0,frozenInterval:i+1}))];
  for(const c of casos){const [a,h,g]=ver(c);assert.ok(a<h&&h<g,JSON.stringify(c)+' → '+[a,h,g].map(x=>x/36e5+' h'));}
  assert.deepEqual(ver({phase:'learning',stepIndex:0}),[15*60000,12*36e5,DAY_MS]);
  // iba a 1 día, fallada y «Difícil»: 12 h en la escalera, y de ahí «Bien» vuelve a 1 día
  const d=answerCard({id:'x',phase:'relearning',stepIndex:0,frozenInterval:1,lapses:2,lastAnsweredAt:T},'hard',T,cfg).card;assert.equal(d.phase,'learning');assert.equal(d.lapses,2);assert.equal(d.frozenInterval,null);
  assert.equal(answerCard(d,'good',T+12*36e5,cfg).intervalMs,DAY_MS);
});
