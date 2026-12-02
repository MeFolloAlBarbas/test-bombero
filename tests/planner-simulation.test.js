import test from 'node:test';
import assert from 'node:assert/strict';
import {buildForecast} from '../monkey/planner.js';

const startDay='2026-12-02';
const calendar={1:1,2:1,3:1,4:1,5:1,6:0.5,0:0};
function backlog(size){
  return Array.from({length:size},(_,i)=>({
    id:`review-${String(i).padStart(5,'0')}`,
    deckId:`deck-${i%5}`,
    phase:'review',dueKind:'calendar',dueDay:'2026-11-30',
    nominalInterval:8,sourceOrder:i,totalResponses:i%7
  }));
}
function simulate(size,capacity,days=60){
  const cards=backlog(size);
  const result=buildForecast({cards,startDay,days,config:{timezone:'Europe/Madrid',week:calendar,globalNewLimit:0},capacityTarget:capacity,capacityAdaptive:capacity,observedCosts:{reviewPerCard:1.15,newPerNewCard:3},deckPriority:['deck-0','deck-1','deck-2','deck-3','deck-4']});
  const seen=[];
  for(const day of result){
    assert.ok(day.reserved<=day.capacity+1e-9,`La capacidad se excede el ${day.day}`);
    const ids=day.tasks.map(t=>t.cardId);
    assert.equal(new Set(ids).size,ids.length,`Duplicado dentro del día ${day.day}`);
    seen.push(...ids);
  }
  assert.equal(new Set(seen).size,seen.length,'Una tarjeta aparece en dos días de la previsión');
  assert.equal(seen.length,size,'La previsión pierde tarjetas del atraso');
  return result;
}

test('simulación reproducible de 60 días: 500, 1.000 y 1.500 tarjetas/capacidad equivalente',()=>{
  for(const n of [500,1000,1500]){
    const days=simulate(n,n);
    assert.ok(days[0].tasks.length>0);
    assert.ok(days.some(x=>x.rest),'La previsión debe incluir jornadas reducidas o de descanso');
  }
});

test('sobrecarga: 1.500 vencidas con 500 respuestas de capacidad no pierde ni duplica tarjetas',()=>{
  const days=simulate(1500,500);
  const effectiveDays=days.filter(x=>x.capacity>0&&x.tasks.length>0);
  assert.ok(effectiveDays.length>=4,'La carga debe repartirse por la capacidad disponible');
  assert.ok(effectiveDays.every(x=>x.reserved<=x.capacity));
});

test('carga inferior a capacidad deja capacidad libre y no inventa tareas',()=>{
  const cards=backlog(250);
  const days=buildForecast({cards,startDay,days:60,config:{week:calendar},capacityTarget:500,capacityAdaptive:500,observedCosts:{reviewPerCard:1}});
  assert.equal(days[0].tasks.length,250);
  assert.equal(days[0].remaining,250);
  assert.equal(days.slice(1).reduce((n,d)=>n+d.tasks.length,0),0);
});
