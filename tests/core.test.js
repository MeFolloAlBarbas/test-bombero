import test from 'node:test';import assert from 'node:assert/strict';
import {answerCard,pasoTras,previewAnswers,dueFromInterval,localDayKey,instantForDayStart,DAY_MS,classifyCard} from '../monkey/core.js';

test('primer aprendizaje: 15 min, 1 d, 2 d; tras «Otra vez», 12 h y 1 d',()=>{assert.deepEqual(previewAnswers({phase:'new'}).map(x=>x.intervalMs),[900000,DAY_MS,2*DAY_MS]);
  const otra=answerCard({phase:'new'},'again').card;assert.deepEqual(previewAnswers(otra).map(x=>x.intervalMs),[900000,43200000,DAY_MS]);});
test('intervalos de días vencen a medianoche local',()=>{const start=Date.UTC(2026,10,6,14,30);const r=dueFromInterval(start,DAY_MS,{0:0,1:1,2:1,3:1,4:1,5:1,6:1},'Europe/Madrid');assert.equal(r.dueDay,'2026-11-07');assert.equal(r.dueAt,instantForDayStart('2026-11-07','Europe/Madrid'));});
test('calendario omite domingo descanso',()=>{const start=Date.UTC(2026,10,7,14);const r=dueFromInterval(start,DAY_MS,{0:0,1:1,2:1,3:1,4:1,5:1,6:1},'Europe/Madrid');assert.equal(r.dueDay,'2026-11-09');});
test('contadores excluyen suspendidas, huérfanas y conflictos',()=>{const cards=[{id:'1',deckId:'a',phase:'new'},{id:'2',deckId:'b',phase:'learning'},{id:'3',deckId:'b',phase:'review',nominalInterval:16},{id:'4',deckId:'b',phase:'review',suspended:true},{id:'5',deckId:'b',phase:'new',orphan:true}];assert.deepEqual(cards.map(c=>classifyCard(c)),['new','learning','review',null,null]);});
test('zona horaria y cambio DST producen días locales correctos',()=>{const a=instantForDayStart('2026-03-29','Europe/Madrid'),b=instantForDayStart('2026-03-30','Europe/Madrid');assert.equal(b-a,23*3600000);assert.equal(localDayKey(a,'Europe/Madrid'),'2026-03-29');});
test('tarjetas enterradas se excluyen solo hasta el día de liberación',()=>{const c={phase:'review',nominalInterval:16,buried:true,buriedUntilDay:'2026-12-02'};assert.equal(classifyCard(c,'2026-12-02'),null);assert.equal(classifyCard(c,'2026-12-03'),'review');});

// ---- Algoritmo v2 (2/12) ----
const T=Date.UTC(2026,11,1,10),D=86400000;
test('v2: los botones muestran lo mismo que se aplica al responder',()=>{
  const card={phase:'review',nominalInterval:5,lastAnsweredAt:T-12*D};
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

// v13 (22/12): un solo método. La memoria de cada tarjeta decide y la escalera hace de freno.
function escalera(notas,extra={}){
  const cfg={week:{1:1,2:1,3:1,4:1,5:1,6:1,0:1},timezone:'Europe/Madrid'};
  let c={id:'x',phase:'new',...extra},t=Date.UTC(2027,0,4,9);const out=[];
  for(const g of notas){const r=answerCard(c,g,t,cfg);c=r.card;out.push(r.intervalMs>=DAY_MS?Math.round(r.intervalMs/DAY_MS):'m');t=Math.max(c.dueAt,t+60000);}
  return {out,c};
}



const cada={week:{1:1,2:1,3:1,4:1,5:1,6:1,0:1},timezone:'Europe/Madrid'};
test('v15: siempre «Bien», 2, 3, 5, 8, 12 y el máximo; con un máximo mayor sigue creciendo',()=>{
  const {out,c}=escalera(Array(8).fill('good'));assert.deepEqual(out,[2,3,5,8,12,16,16,16]);assert.equal(c.phase,'review');assert.ok(c.fsrsS>16&&c.fsrsD>=1);
  let x={id:'x',phase:'new'},t=Date.UTC(2027,0,4,9);const L=[];for(let i=0;i<10;i++){const r=answerCard(x,'good',t,{...cada,maxInterval:30});x=r.card;L.push(Math.round(r.intervalMs/DAY_MS));t=x.dueAt;}
  assert.deepEqual(L,[2,3,5,8,12,17,23,30,30,30]);
});
test('v13: una tarjeta que cuesta sube más despacio que una que se sabe',()=>{
  const facil=escalera(Array(7).fill('good')).out,dificil=escalera(['again','good','again','good','good','again','good','good','again','good','good','good','good','good']).out;
  assert.equal(facil.at(-1),16);assert.ok(dificil.at(-1)<=5,`tras cuatro fallos: ${dificil}`);
});
test('v13: «Otra vez» vuelve en 15 min y, tras un plazo de 2 días o más, cuenta como olvido',()=>{
  const c={id:'x',phase:'review',nominalInterval:16,lapses:1,lastAnsweredAt:T-16*D},a=answerCard(c,'again',T,cada).card;
  assert.equal(a.phase,'relearning');assert.equal(a.frozenInterval,16);assert.equal(a.lapses,2);assert.equal(a.dueAt,T+15*60000);
  const g=answerCard(a,'good',T+20*60000,cada).card;assert.equal(g.phase,'review');assert.ok(g.nominalInterval>=1&&g.nominalInterval<8);assert.equal(g.frozenInterval,null);
  const u=answerCard({id:'y',phase:'review',nominalInterval:1,lastAnsweredAt:T-D},'again',T,cada).card;assert.equal(u.phase,'learning');assert.equal(u.lapses||0,0);
});
test('v14: acertar con retraso sube un solo paso, nunca varios de golpe',()=>{
  const c={id:'x',phase:'review',nominalInterval:2,fsrsS:30,fsrsD:3};
  for(const hace of [2,4,10,40])assert.equal(answerCard({...c,lastAnsweredAt:T-hace*D},'good',T,cada).card.nominalInterval,3,`de 2 a 3, a los ${hace} días`);
  assert.ok(answerCard({...c,lastAnsweredAt:T-10*D},'good',T,cada).card.fsrsS>answerCard({...c,lastAnsweredAt:T-2*D},'good',T,cada).card.fsrsS,'la memoria sí cuenta el retraso');
});
test('v13: los tres botones dan siempre plazos distintos y en orden, también en tarjetas de antes y sin memoria guardada',()=>{
  const cfg={week:{0:0,1:1,2:1,3:1,4:1,5:1,6:1}},casos=[{phase:'new'}];
  for(let i=0;i<17;i++)casos.push({phase:'learning',stepIndex:i,nominalInterval:Math.max(0,i-1),bienSeguidas:3});
  for(let i=0;i<=16;i++)for(const m of [{},{fsrsS:.3,fsrsD:10},{fsrsS:3,fsrsD:8},{fsrsS:90,fsrsD:1}])casos.push({phase:'review',nominalInterval:i,...m},{phase:'relearning',stepIndex:0,frozenInterval:i,...m});
  for(const c of casos)for(const hace of [0,1,4,16,60])for(const maxInterval of [2,16,30]){const [a,h,g]=previewAnswers({id:'x',lastAnsweredAt:T-hace*D,...c},{...cfg,maxInterval},T).map(x=>x.intervalMs);
    assert.ok(a<h&&h<g&&g<=maxInterval*D,JSON.stringify({...c,hace,maxInterval})+' → '+[a,h,g].map(x=>x/36e5+' h'));}
});
test('v13: «Bien» nunca acorta el plazo de una tarjeta de antes, y la que usaba FSRS conserva su máximo',()=>{
  for(let i=1;i<=16;i++)for(const lapses of [0,3,9])assert.ok(answerCard({id:'x',phase:'review',nominalInterval:i,lapses,lastAnsweredAt:T-i*D},'good',T,cada).card.nominalInterval>=i);
  const r=answerCard({id:'f',phase:'review',nominalInterval:40,fsrsS:60,fsrsD:3,lastAnsweredAt:T-40*D},'good',T,{...cada,scheduler:'fsrs',fsrsMaxInterval:90,maxInterval:16});assert.ok(r.card.nominalInterval>40&&r.card.nominalInterval<=90);
  assert.ok(answerCard({id:'x',phase:'learning',stepIndex:12,nominalInterval:11,lastAnsweredAt:T-11*D},'good',T,{...cada,maxInterval:10}).card.nominalInterval<=10,'si baja el máximo');
});
test('v13: la escalera se adapta al máximo elegido, siempre creciente y acabando en él',()=>{
  const pasos=max=>{const L=[];for(let d=0;d<max;)L.push(d=pasoTras(d,max));return L;};
  assert.deepEqual(pasos(16),[1,2,3,5,8,12,16]);assert.deepEqual(pasos(7),[1,2,3,5,7]);assert.deepEqual(pasos(30),[1,2,3,5,8,12,17,23,30]);
  for(let max=2;max<=400;max++){const L=pasos(max);assert.equal(L.at(-1),max);assert.ok(L.every((x,i)=>!i||x>L[i-1]));assert.equal(pasoTras(max,max),max);if(max>12)assert.ok(L.at(-1)-L.at(-2)>1,`${max}: ${L}`);}
  assert.ok(pasos(365).length<=20,'con un máximo de un año no hacen falta treinta aciertos');
});
// 30/12: el día, su número y su clave se recuerdan (core.js). Recordado o recién calculado, el mismo, también en los cambios de hora y en otra zona.
test('el día recordado es el de verdad, también a medianoche y en los cambios de hora',()=>{
  for(const z of ['Europe/Madrid','Asia/Kathmandu','America/New_York'])for(const de of ['2026-12-31T22:30Z','2026-03-29T00:30Z','2026-10-25T00:30Z','2027-01-01T04:30Z'])for(let m=0;m<240;m+=7){
    const t=Date.parse(de)+m*60000+59999;for(let n=2;n--;)assert.equal(localDayKey(t,z),new Date(t).toLocaleDateString('sv',{timeZone:z}));}
  assert.throws(()=>localDayKey(NaN));});
