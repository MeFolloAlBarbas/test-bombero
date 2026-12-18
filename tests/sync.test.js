import test from 'node:test';
import assert from 'node:assert/strict';
import {cardState,applyCardState,expandCard,packHistory,unpackHistory,remoteWins,splitBySize,hash,mergeRecentHistories,leaseAvailable,rutaSync} from '../monkey/sync.js';

test('una tarjeta nueva sin tocar no ocupa nada y una estudiada ocupa poco',()=>{
  assert.deepEqual(cardState({id:'a',generation:'g',phase:'new',nominalInterval:0,dueAt:0,dueKind:'new',totalResponses:0,deckId:'d'}),{});
  const c={id:'a',generation:'g',deckId:'d',phase:'review',nominalInterval:9,dueDay:'2027-01-12',dueAt:1799999999999,dueKind:'calendar',dueGap:9,lastAnsweredAt:1799000000000,firstAnsweredAt:1790000000000,lastGrade:'good',totalResponses:14,totalAgain:2,totalGood:12,scoreSum:12,reviewCount:14,lapses:1,schedulerAlgorithmVersion:3,
    recentHistory:Array.from({length:10},(_,i)=>({grade:i%5?'good':'again',score:1,answeredAt:1790000000000+i*864e5}))};
  const s=cardState(c);assert.ok(JSON.stringify(s).length<260,JSON.stringify(s).length);assert.equal(s.x,undefined);
  const back=applyCardState({id:'a',generation:'g',deckId:'d',frontHtml:'<b>x</b>',phase:'new'},s,'a');
  for(const k of ['phase','nominalInterval','dueDay','dueAt','dueGap','lastAnsweredAt','totalResponses','lapses'])assert.equal(back[k],c[k],k);
  assert.equal(back.frontHtml,'<b>x</b>');assert.equal(back.deckId,'d');assert.equal(back.recentHistory.length,10);assert.equal(back.recentHistory[0].grade,'again');
});
test('volver a «nueva» restablece los valores iniciales',()=>{const back=applyCardState({id:'a',generation:'g',phase:'learning',stepIndex:2,dueAt:5,dueKind:'short',totalResponses:1},{},'a');
  assert.equal(back.phase,'new');assert.equal(back.stepIndex,undefined);assert.equal(back.dueKind,'new');assert.equal(back.totalResponses,0);});
test('las tarjetas creadas o editadas en Monkey viajan con su contenido',()=>{const s=cardState({id:'m',deckId:'d',noteId:'n',frontHtml:'¿Qué?',backHtml:'Esto',phase:'new'});
  assert.equal(s.x.frontHtml,'¿Qué?');const created=applyCardState(null,s,'m');assert.equal(created.backHtml,'Esto');assert.equal(created.deckId,'d');
  assert.equal(applyCardState(null,{p:'review'},'z'),null);});
test('historial compacto',()=>{const h=[{grade:'hard',answeredAt:1790000000123},{grade:'good',answeredAt:1790000999999}];assert.deepEqual(unpackHistory(packHistory(h,1790001000000),1790001000000).map(x=>[x.grade,x.answeredAt]),[['hard',1790000000000],['good',1790001000000]]);});
test('cuando solo cambió un dispositivo, gana la respuesta más reciente; lo antiguo nunca pisa lo nuevo',()=>{
  assert.equal(remoteWins({localChanged:false,remote:{m:10,s:{}},storedM:5}),true);
  assert.equal(remoteWins({localChanged:false,remote:{m:3,s:{}},storedM:5}),false);
  assert.equal(remoteWins({localChanged:true,localCard:{lastAnsweredAt:100},remote:{m:10,s:{la:(90).toString(36)}},storedM:5}),false);
  assert.equal(remoteWins({localChanged:true,localCard:{lastAnsweredAt:100},remote:{m:10,s:{la:(120).toString(36)}},storedM:5}),true);
});
test('los envíos se trocean para no pasar de 1 MiB por documento',()=>{const pairs=Array.from({length:5000},(_,i)=>['c:'+i,{s:{x:'y'.repeat(300)},m:1}]);const parts=splitBySize(pairs);assert.ok(parts.length>1);for(const p of parts)assert.ok(JSON.stringify(Object.fromEntries(p)).length<1_000_000);assert.equal(parts.flat().length,5000);});
test('hash estable',()=>{assert.equal(hash('{}'),hash('{}'));assert.notEqual(hash('{"a":1}'),hash('{"a":2}'));});

test('la memoria FSRS de una tarjeta viaja entre dispositivos y se borra si se descarta', () => {
  const card={id:'k',phase:'review',nominalInterval:12,dueDay:'2027-01-20',dueAt:1,dueKind:'calendar',lastAnsweredAt:1798000000000,reviewCount:3,fsrsS:11.2345,fsrsD:5.4321,generation:'g'};
  const s=cardState(card),back=applyCardState({id:'k',generation:'g'},s,'k');
  assert.equal(back.fsrsS,11.2345);assert.equal(back.fsrsD,5.4321);
  const {fsrsS,fsrsD,...plain}=card,cleared=applyCardState(back,cardState(plain),'k');
  assert.equal(cleared.fsrsS,undefined);assert.equal(cleared.fsrsD,undefined);
});

test('los nombres cortos de sincronización no se repiten y las marcas nuevas viajan',()=>{
  const card={id:'k',phase:'review',nominalInterval:5,dueDay:'2027-01-20',dueAt:1,dueKind:'calendar',lastAnsweredAt:1798000000000,reviewCount:3,catchUp:'2027-01-20',leechAck:6,reviewFailures:7,generation:'g'};
  const back=applyCardState({id:'k',generation:'g'},cardState(card),'k');
  for(const k of ['catchUp','leechAck','lastAnsweredAt','reviewFailures'])assert.equal(back[k],card[k],k);
});

test('reparto de carga: gana el más reciente aunque otros ajustes remotos ganen; quitarlo también viaja',async()=>{
  const {newerPlan}=await import('../monkey/plan.js');
  const a={end:'2026-12-21',createdAt:100},b={end:'2026-12-18',createdAt:200},off={removed:true,createdAt:300};
  assert.equal(newerPlan(a,b),b);assert.equal(newerPlan(b,a),b);assert.equal(newerPlan(b,off),off);assert.equal(newerPlan(a,null),a);assert.equal(newerPlan(null,null),undefined);
  // 14/12: «Añadir al reparto» cambia los mazos del plan; debe subir createdAt para que el otro dispositivo lo tome.
  const añadido={...a,decks:['m1'],createdAt:400};
  assert.equal(newerPlan(a,añadido),añadido,'un plan con mazos nuevos gana si su fecha es posterior');
  assert.equal(newerPlan(a,{...a,decks:['m1']}),a,'con la misma fecha gana la copia local: por eso hay que subirla');
  assert.equal(newerPlan(añadido,{removed:true,createdAt:500}).removed,true,'quitar el reparto también llega si es posterior');
  // Los repartos anteriores al arreglo se migran a v2 en cada dispositivo: si uno ya traía mazos añadidos, se unen.
  const v2a={start:'2026-12-14',end:'2026-12-30',v:2,decks:['m1'],createdAt:500};
  const v2b={...v2a,decks:['m1','m2'],createdAt:400};
  assert.deepEqual(newerPlan(v2a,v2b).decks,['m1','m2'],'los mazos añadidos en el otro dispositivo no se pierden');
  assert.equal(newerPlan(v2a,v2b).createdAt,500);
  assert.deepEqual(newerPlan(v2b,v2a).decks,['m1','m2']);
  assert.equal(newerPlan(v2a,{...v2a,createdAt:600}).createdAt,600,'sin mazos nuevos gana la fecha posterior');
});

test('quién gana una tarjeta: como Anki, el cambio más reciente; lo estudiado no baja',()=>{
  const {gana}=globalThis.Gana,est={phase:'review',lastAnsweredAt:1e6,totalResponses:5,updatedAt:10};
  // Solo cambió el otro dispositivo: gana lo suyo, también si vuelve atrás («Volver a como estaba», deshacer).
  assert.equal(gana(est,{...est,nominalInterval:9},{cambiada:false}),true);
  assert.equal(gana(est,{phase:'learning',lastAnsweredAt:5e5,totalResponses:4},{cambiada:false}),true);
  assert.equal(gana(est,{phase:'new'},{cambiada:false}),true,'deshacer la primera respuesta deja la tarjeta nueva');
  // Cambiaron los dos: gana la respuesta más reciente y, si es la misma, la última modificación.
  assert.equal(gana(est,{...est,lastAnsweredAt:2e6,totalResponses:6}),true);
  assert.equal(gana({...est,lastAnsweredAt:3e6},{...est,lastAnsweredAt:2e6,totalResponses:6}),false);
  assert.equal(gana(est,{...est,dueDay:'2026-12-30',updatedAt:20}),true);
  assert.equal(gana(est,{...est,dueDay:'2026-12-30',updatedAt:5}),false);
  // Incidente del 18/12: la misma última respuesta pero sin fase o con menos respuestas no gana nunca, aunque sea más nueva.
  assert.equal(gana(est,{phase:'new',lastAnsweredAt:1e6,updatedAt:99},{cambiada:false}),false);
  assert.equal(gana(est,{...est,totalResponses:2,updatedAt:99},{cambiada:false}),false);
  assert.equal(gana(null,{phase:'review'}),true,'si aquí no está, se toma');
  // Lo estudiado es un orden total: de dos versiones con la misma respuesta, solo una gana (si no, se reenviarían para siempre).
  const A={phase:'new',totalResponses:5,lastAnsweredAt:1e6},B={phase:'learning',totalResponses:3,lastAnsweredAt:1e6};
  assert.notEqual(gana(A,B,{cambiada:false}),gana(B,A,{cambiada:false}));
  // Deshacer en el otro mientras aquí hay un cambio sin enviar (p. ej. el reparto): si la respuesta de aquí ya se había sincronizado,
  // gana lo más reciente (deshacer); si no se había enviado, aquí hay una respuesta que el otro no conoce y se queda.
  const aqui={...est,dueDay:'2026-12-30',updatedAt:50};
  assert.equal(gana(aqui,{phase:'new',updatedAt:60},{sincronizada:2e6}),true,'deshacer la primera respuesta');
  assert.equal(gana(aqui,{...est,lastAnsweredAt:5e5,updatedAt:60},{sincronizada:2e6}),true,'«Volver a como estaba»');
  assert.equal(gana(aqui,{...est,lastAnsweredAt:5e5,updatedAt:60},{sincronizada:5e5}),false,'la respuesta de aquí aún no había salido');
});

test('se respondió en los dos dispositivos: el historial reciente guarda las dos respuestas',()=>{
  // Al resolver, se conservan las dos respuestas una sola vez cada una.
  const merged=mergeRecentHistories([{grade:'good',answeredAt:1000}],[{grade:'again',answeredAt:2000},{grade:'good',answeredAt:1000}]);
  assert.deepEqual(merged.map(x=>[x.grade,x.answeredAt]),[['good',1000],['again',2000]]);
});

test('el bloqueo entre dispositivos caduca y no frena al mismo dispositivo',()=>{
  assert.equal(leaseAvailable(null,'devA',100),true);
  assert.equal(leaseAvailable({owner:'devB',expiresAt:200},'devA',100),false,'otro dispositivo con el bloqueo vivo');
  assert.equal(leaseAvailable({owner:'devB',expiresAt:90},'devA',100),true,'el bloqueo caducó');
  assert.equal(leaseAvailable({owner:'devA',expiresAt:200},'devA',100),true,'el mismo dispositivo puede seguir');
  assert.equal(leaseAvailable({owner:'',expiresAt:200},'devA',100),true,'sin dueño no bloquea');
});

test('rutaSync: cada oposición sincroniza en su propio espacio', ()=>{
  assert.deepEqual(rutaSync({pid:'p1'}),['monkey','p1']);
  assert.deepEqual(rutaSync({pid:'p1',scope:'toledo'}),['monkey','p1','opos','toledo']);
  assert.deepEqual(rutaSync({pid:'p1',scope:'to/le..do'}),['monkey','p1','opos','toledo'],'el ámbito no puede salirse de la ruta');
});

test('contenido sustituido al importar: se sube y otro dispositivo no puede devolver el viejo',()=>{
  const nueva={id:'c1',generation:'g2',frontHtml:'<p>nuevo</p>',backHtml:'<p>n</p>',phase:'review',contentReplacedAt:1000};
  const s=cardState(nueva);assert.ok(s.x,'lleva el contenido aunque ya no esté editada a mano');assert.equal(s.x.frontHtml,'<p>nuevo</p>');assert.equal(s.x.contentReplacedAt,1000);
  // Otro dispositivo con la tarjeta editada a mano (contenido viejo) recibe el nuevo y se entera de la sustitución
  const enB={id:'c1',generation:'g1',frontHtml:'<p>viejo</p>',localContentOverride:true,phase:'review'};
  const b=applyCardState(enB,s,'c1');assert.equal(b.frontHtml,'<p>nuevo</p>');assert.equal(b.contentReplacedAt,1000);
  // Una subida antigua de ese dispositivo (sin la marca) no devuelve el contenido viejo
  const vieja=cardState(enB);assert.ok(vieja.x);
  const a=applyCardState(nueva,vieja,'c1');assert.equal(a.frontHtml,'<p>nuevo</p>');assert.ok(!a.localContentOverride);
  // Una subida posterior (ya con la marca) sí se aplica
  const posterior=cardState({...b,frontHtml:'<p>retocada</p>'});assert.equal(applyCardState(nueva,posterior,'c1').frontHtml,'<p>retocada</p>');
  // Sin sustitución, todo sigue como antes: una tarjeta del mazo sin editar no sube contenido
  assert.equal(cardState({id:'c2',generation:'g2',frontHtml:'x',phase:'new'}).x,undefined);
});

test('«nuevas al día» viaja con el plan que gana, no con el resto de ajustes (18/12)',async()=>{
  const {nuevasDelPlan}=await import('../monkey/plan.js');
  const viejo={v:3,createdAt:100},nuevo={v:3,createdAt:200};
  assert.equal(nuevasDelPlan(viejo,{loadPlan:viejo,globalNewLimit:69},{loadPlan:viejo}),69,'ajustes remotos sin número no dejan el plan sin tope');
  assert.equal(nuevasDelPlan(nuevo,{loadPlan:viejo},{loadPlan:nuevo,globalNewLimit:69}),69,'si gana el plan remoto, trae su número');
  assert.equal(nuevasDelPlan(viejo,{loadPlan:viejo,globalNewLimit:null},{loadPlan:nuevo,globalNewLimit:69}),null,'el plan local, con su número');
  assert.equal(nuevasDelPlan(undefined,{},{globalNewLimit:5}),undefined,'sin plan v3 no se toca');
});
