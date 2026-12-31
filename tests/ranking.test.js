import test from 'node:test';
import assert from 'node:assert/strict';
import '../dia.js';
import '../ranking.js';
const {Dia,Ranking}=globalThis;
// Todos los días menos los domingos tienen 12 preguntas: la n.º i del día d es d·100+i.
const ids=k=>Dia.dow(k)===0?undefined:Array.from({length:12},(_,i)=>Dia.parse(k)/864e5*100+i);
const en=(key,hour=12,min=0)=>Ranking.crear({ahora:()=>({key,hour,min}),ids});
const winsInfo=(docs,key,hour=12)=>{const {corona,rayas}=en(key,hour).victorias(docs);return {crown:corona,tally:rayas}};
const envio=(key,hour,weeks)=>{const {campos,nuevo}=en(key,hour).envio('pid1','Ana',weeks);return {paths:campos.map(([r])=>r.join('/')),valor:p=>campos.find(([r])=>r.join('/')===p)?.[1],nuevo}};

test('la corona es del ganador de la última semana terminada y se mueve a la siguiente',()=>{
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-16':{neta:20,resp:8},'2026-11-30':{neta:15,resp:9},'2026-12-07':{neta:1,resp:2}}},
    {id:'bea',n:'Bea',w:{'2026-11-23':{neta:13,resp:7},'2026-11-30':{neta:9,resp:8}}},
    {id:'carla',n:'Carla',w:{'2026-11-23':{neta:12,resp:7},'2026-12-07':{neta:99,resp:9}}},
  ];
  const info=winsInfo(docs,'2026-12-07');
  assert.deepEqual([...info.crown],['ana'],'La corona es de quien ganó la última semana terminada');
  assert.equal(info.tally.get('ana'),2,'Ana gana dos semanas no consecutivas');
  assert.equal(info.tally.get('bea'),1);
  assert.equal(info.tally.get('carla'),undefined,'Ganar la semana en curso todavía no da una raya');
});

test('si otra persona gana la semana siguiente, la corona pasa a esa persona',()=>{
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-23':{neta:10,resp:8}}},
    {id:'bea',n:'Bea',w:{'2026-11-30':{neta:11,resp:8}}},
  ];
  assert.deepEqual([...winsInfo(docs,'2026-11-30').crown],['ana'],'Durante la semana siguiente aún la lleva quien ganó');
  assert.deepEqual([...winsInfo(docs,'2026-12-07').crown],['bea'],'Al terminar la nueva semana, la corona cambia');
});

test('el desempate decide la corona cuando dos terminan con las mismas netas',()=>{
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-23':{neta:10,resp:8,des:{fin:true,pts:4,mejor:2,fallos:1}}}},
    {id:'bea',n:'Bea',w:{'2026-11-23':{neta:10,resp:8,des:{fin:true,pts:7,mejor:3,fallos:0}}}},
  ];
  const info=winsInfo(docs,'2026-12-07');
  assert.deepEqual([...info.crown],['bea'],'Gana quien hizo mejor el desempate');
  assert.equal(info.tally.get('bea'),1);
  assert.equal(info.tally.get('ana'),undefined);
});

test('el historial conserva las semanas antiguas sin las respuestas y mantiene el desempate',()=>{
  const out=en('2026-12-07').recortar({
    '2026-11-16':{neta:1,resp:2,ok:1,ans:{1:'o'}},
    '2026-11-23':{neta:2,resp:3,ok:2,ans:{2:'x1'},des:{fin:true,pts:5}},
    '2026-11-30':{neta:3,resp:4,ok:3,ans:{3:'o'}},
    '2026-12-07':{neta:4,resp:5,ok:4,ans:{4:'o'}},
  });
  assert.deepEqual(Object.keys(out),['2026-11-16','2026-11-23','2026-11-30','2026-12-07'],'No se tira ninguna semana');
  assert.deepEqual(out['2026-11-23'],{neta:2,resp:3,ok:2,des:{fin:true,pts:5}},'La semana antigua conserva el desempate y pierde las respuestas');
  assert.deepEqual(out['2026-12-07'],{neta:4,resp:5,ok:4},'ni la actual lleva las respuestas');
});

test('con las mismas netas manda el número de respuestas y no hay doble ganador',()=>{
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-23':{neta:20,resp:8}}},
    {id:'bea',n:'Bea',w:{'2026-11-23':{neta:20,resp:9}}},
    {id:'carla',n:'Carla',w:{'2026-11-23':{neta:20,resp:8}}},
  ];
  const info=winsInfo(docs,'2026-11-30');
  assert.deepEqual([...info.crown],['bea'],'Gana quien tiene más respuestas');
  assert.deepEqual([...info.tally.keys()],['bea'],'Solo hay una raya para esa semana');
});

test('si el desempate decide, gana quien sacó más puntos aunque tenga menos respuestas',()=>{
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-23':{neta:20,resp:9,des:{fin:true,pts:4,mejor:2,fallos:1}}}},
    {id:'bea',n:'Bea',w:{'2026-11-23':{neta:20,resp:8,des:{fin:true,pts:7,mejor:3,fallos:0}}}},
  ];
  const info=winsInfo(docs,'2026-11-30');
  assert.deepEqual([...info.crown],['bea']);
  assert.deepEqual([...info.tally.keys()],['bea']);
});

test('un empate real sin desempate da una raya a cada uno y no cambia entre lecturas',()=>{
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-16':{neta:22.67,resp:24}}},
    {id:'bea',n:'Bea',w:{'2026-11-16':{neta:22.67,resp:24}}},
  ];
  const a=winsInfo(docs,'2026-11-23');
  const b=winsInfo(docs,'2026-11-23');
  assert.deepEqual([...a.crown].sort(),['ana','bea'],'Los dos empataron de verdad');
  assert.equal(a.tally.get('ana'),1);
  assert.equal(a.tally.get('bea'),1);
  assert.deepEqual([...a.tally.entries()].sort(),[...b.tally.entries()].sort(),'El resultado es siempre el mismo');
});

test('cada semana ganada cuenta una sola vez aunque se lea muchas veces',()=>{
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-16':{neta:20,resp:8},'2026-11-23':{neta:10,resp:8},'2026-11-30':{neta:15,resp:9},'2026-12-07':{neta:99,resp:9}}},
    {id:'bea',n:'Bea',w:{'2026-11-16':{neta:19,resp:8},'2026-11-23':{neta:11,resp:8}}},
  ];
  const info=winsInfo(docs,'2026-12-07');
  assert.equal(info.tally.get('ana'),2,'Gana 16 y 30; la semana en curso aún no cuenta');
  assert.equal(info.tally.get('bea'),1,'Gana la semana 23');
});

test('solo se manda la semana en curso: las cerradas quedan congeladas',()=>{
  const weeks={'2026-11-16':{neta:1,resp:2},'2026-11-30':{neta:3,resp:4},'2026-12-07':{neta:4,resp:5}},fila='p/pid1/nombre';
  for(const h of [8,10])assert.deepEqual(envio('2026-12-07',h,weeks).paths,[fila,'p/pid1/weeks/2026-12-07']);
  assert.deepEqual(envio('2026-12-06',22,{'2026-11-23':{neta:2,resp:3},'2026-11-30':{neta:3,resp:4}}).paths,[fila,'p/pid1/weeks/2026-11-30'],'el domingo aún es la semana en curso');
  assert.deepEqual(envio('2026-12-07',10,weeks).nuevo,{p:{pid1:{nombre:'Ana',weeks:{'2026-12-07':{neta:4,resp:5}}}}});});
test('el lunes antes de las 9:00 se manda el desempate de la semana anterior, nunca sus netas; después, nada',()=>{
  const des={fin:true,pts:9,mejor:3,fallos:0},weeks={'2026-11-30':{neta:3,resp:4,ok:3,des},'2026-12-07':{neta:4,resp:5,ok:4}},ruta='p/pid1/weeks/2026-11-30/des';
  const a=envio('2026-12-07',8,weeks);assert.deepEqual(a.paths,['p/pid1/nombre','p/pid1/weeks/2026-12-07',ruta]);assert.equal(a.valor(ruta),des);assert.deepEqual(a.nuevo.p.pid1.weeks['2026-11-30'],{des});
  assert.ok(!envio('2026-12-07',9,weeks).paths.includes(ruta));
  assert.ok(!envio('2026-12-07',8,{'2026-11-30':{neta:3,resp:4,des:{...des,fin:false}}}).paths.includes(ruta),'un desempate a medias no se manda');});

test('la semana anterior no da raya hasta que se cierra el desempate',()=>{
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-23':{neta:10,resp:8},'2026-11-30':{neta:20,resp:8}}},
    {id:'bea',n:'Bea',w:{'2026-11-23':{neta:9,resp:8},'2026-11-30':{neta:19,resp:8}}},
  ];
  // Lunes 07/12 antes de las 9:00: la semana del 30/11 todavía puede cambiar de ganador.
  const antes=winsInfo(docs,'2026-12-07',8);
  assert.equal(antes.tally.get('ana'),1,'Solo cuenta la semana del 23/11');
  assert.deepEqual([...antes.crown],['ana'],'La corona sigue en la última semana ya cerrada');
  // A partir de las 9:00 la semana del 30/11 queda cerrada y su raya aparece una sola vez.
  const despues=winsInfo(docs,'2026-12-07',9);
  assert.equal(despues.tally.get('ana'),2,'Al cerrarse el desempate aparece la raya del 30/11');
  assert.deepEqual([...despues.crown],['ana']);
});

// La fila propia se pinta con el estado local en cuanto se responde, sin esperar
// al envio a la nube (que puede tardar en el movil). El servidor manda si va por delante.
const localOverlay=(docs,m,{local})=>en('2026-12-09').conMiFila(docs,m,{id:'pid1',n:'Ana',semana:local[m]});
test('tu fila muestra al instante lo respondido aunque el envio a la nube no haya llegado',()=>{
  const docs=[
    {id:'bea',n:'Bea',w:{'2026-12-07':{neta:3,resp:3}}},
    {id:'pid1',n:'Ana',w:{'2026-12-07':{neta:1,resp:1}}},
  ];
  const out=localOverlay(docs,'2026-12-07',{local:{'2026-12-07':{neta:2,resp:3}}});
  assert.equal(out.find(d=>d.id==='pid1').w['2026-12-07'].resp,3);
  assert.equal(out.find(d=>d.id==='bea').w['2026-12-07'].resp,3);
});
test('si el servidor tiene mas respuestas de tu perfil, no se tapan con las locales',()=>{
  const docs=[{id:'pid1',n:'Ana',w:{'2026-12-07':{neta:4,resp:5}}}];
  const out=localOverlay(docs,'2026-12-07',{local:{'2026-12-07':{neta:2,resp:3}}});
  assert.equal(out[0].w['2026-12-07'].resp,5);
});
test('si todavia no hay fila tuya, se anade con la respuesta recien dada',()=>{
  const docs=[{id:'bea',n:'Bea',w:{'2026-12-07':{neta:3,resp:3}}}];
  const out=localOverlay(docs,'2026-12-07',{local:{'2026-12-07':{neta:1,resp:1}}});
  assert.equal(out.length,2);
  assert.equal(out.at(-1).id,'pid1');
  assert.equal(out.at(-1).w['2026-12-07'].resp,1);
});
test('la fila local solo se superpone en la semana en curso',()=>{
  const docs=[{id:'pid1',n:'Ana',w:{'2026-11-30':{neta:1,resp:1}}}];
  const out=localOverlay(docs,'2026-11-30',{local:{'2026-11-30':{neta:9,resp:9}}});
  assert.deepEqual(out,docs);
});

// ----- Desempate. Semana del 30/11 al 5/12: 72 preguntas, corte en 50,4 -----
const M='2026-11-30',ULT=ids('2026-12-05').at(-1),des=(pts,mejor=0,fallos=0)=>({fin:true,pts,mejor,fallos});
const gente=(...L)=>L.map(([id,neta,d,ans={[ULT]:'o'}])=>({id,n:id,w:{[M]:{neta,resp:70,ans,...(d?{des:d}:{})}}}));
test('el desempate se abre el sábado a las 20:00 y se cierra el lunes a las 9:00 (desde las 8:58 ya no da tiempo)',()=>{
  const ab=(k,h,m)=>en(k,h,m).abierto();
  assert.equal(ab('2026-12-05',19),null);assert.equal(ab('2026-12-05',20),M);assert.equal(ab('2026-12-06',12),M);assert.equal(ab('2026-12-07',8),M);assert.equal(ab('2026-12-07',9),null);assert.equal(ab('2026-12-09'),null);
  assert.equal(en('2026-12-07',8,57).daTiempo(),true);assert.equal(en('2026-12-07',8,58).daTiempo(),false);});
test('el corte es el 70 % de las preguntas abiertas hasta ahora',()=>{
  assert.equal(en('2026-12-06').maximo(M),72);assert.ok(Math.abs(en('2026-12-06').corte(M)-50.4)<1e-9);assert.equal(en('2026-12-01',10).maximo(M),14);});
test('lo que se manda no dice qué ha respondido cada uno, solo si ya ha acabado su semana',()=>{
  const v=(ans)=>envio('2026-12-05',20,{[M]:{neta:1,resp:2,ok:1,ans}}).valor('p/pid1/weeks/'+M);
  assert.deepEqual(v({1:'o',2:'x1'}),{neta:1,resp:2,ok:1});assert.deepEqual(v({[ULT]:'o'}),{neta:1,resp:2,ok:1,fin:true});
  const f=(id,s)=>Ranking.fila(id,{nombre:id,weeks:{[M]:{neta:60,resp:70,...s}}}),R=en('2026-12-05',20);
  assert.ok(R.empate([f('a',{fin:true}),f('b',{fin:true})],M,'a'));assert.equal(R.empate([f('a',{fin:true}),f('b',{})],M,'a'),null);
  assert.ok(R.empate([f('a',{fin:true}),f('b',{ans:{[ULT]:'o'}})],M,'a'),'y con quien aún no ha actualizado la web');});
test('desempatan quienes tienen las mismas netas y pasan el corte, cada grupo el suyo',()=>{
  const R=en('2026-12-06'),docs=gente(['a',65],['b',60],['c',60],['d',55],['e',55],['f',40],['g',40]);
  assert.equal(R.empate(docs,M,'a'),null);assert.equal(R.empate(docs,M,'f'),null,'no pasa el corte');assert.equal(R.empate(docs,M,'nadie'),null);
  const e=R.empate(docs,M,'d');assert.equal(e.pos,4);assert.equal(e.top,55);assert.deepEqual(e.E.map(r=>r.id),['d','e']);});
test('el sábado por la noche no hay desempate hasta que todos responden la última pregunta',()=>{
  const docs=gente(['a',60],['b',60,null,{}]);assert.equal(en('2026-12-05',20).empate(docs,M,'a'),null);assert.ok(en('2026-12-06',0).empate(docs,M,'a'));});
test('gana quien hace más puntos, luego mejor racha, luego menos fallos; hasta que juegan todos no hay ganador',()=>{
  const g=(R,...L)=>{const E=R.filas(gente(...L),M);return R.ganador(E,M)?.id??null},dom=en('2026-12-06'),cerrada=en('2026-12-07',9);
  assert.equal(g(dom,['a',60,des(5)],['b',60,des(7)]),'b');assert.equal(g(dom,['a',60,des(5,4)],['b',60,des(5,3)]),'a');assert.equal(g(dom,['a',60,des(5,4,2)],['b',60,des(5,4,1)]),'b');
  assert.equal(g(dom,['a',60,des(5)],['b',60,des(5)]),null);assert.equal(g(dom,['a',60,des(0)],['b',60]),null);
  assert.equal(g(cerrada,['a',60,des(0)],['b',60]),'a','quien no jugó pierde al cerrarse');
  assert.deepEqual(cerrada.filas(gente(['a',60],['b',60],['c',70]),M).map(r=>[r.id,r.pos]),[['c',1],['a',2],['b',2]]);});
test('las semanas salen del progreso: netas, respuestas, aciertos y el escudo sin restar',()=>{
  const q=new Map([1,2,3,4].map(id=>[id,{id,c:0}])),S={daily:{'2026-12-01':{9:{id:1,a:0},10:{id:2,a:1}},'2026-12-05':{9:{id:3,a:null},10:{id:4,a:null,wa:2}}},des:{[M]:des(3),'2026-12-07':des(1)}};
  assert.deepEqual(Ranking.semanas(S,id=>q.get(id)),{[M]:{neta:.67,resp:4,ok:1,ans:{1:'o',2:'x1',3:'b',4:'b'},des:des(3)}});
  assert.equal(Ranking.aciertos({neta:21.34,resp:24}),22);assert.equal(Ranking.aciertos({neta:1,resp:2,ok:1}),1);});

test('una semana con respuestas sin su solución no se manda ni tapa la de la nube (22/12: se mandaban como fallos)',()=>{
  const S={daily:{'2026-12-01':{9:{id:1,a:0},10:{id:2,a:1}}}},w=Ranking.semanas(S,id=>id===1?{id,c:0}:{id});
  assert.equal(w[M].falta,true);assert.equal(w[M].neta,1);
  assert.deepEqual(envio('2026-12-02',12,w).paths,['p/pid1/nombre']);
  const docs=[{id:'pid1',n:'Ana',w:{[M]:{neta:2,resp:2}}}];assert.equal(en('2026-12-02').conMiFila(docs,M,{id:'pid1',n:'Ana',semana:w[M]}),docs);
  assert.equal(Ranking.semanas(S,()=>undefined)[M].falta,true,'tampoco si falta la pregunta entera');
  assert.equal(Ranking.semanas(S,id=>({id,c:0}))[M].falta,undefined);});

test('limpieza de semanas viejas: queda quien ganó, las rayas y la corona no cambian, y la actual y la pasada siguen enteras',async()=>{
  const {limpia,aplica}=await import('../scripts/ranking-limpia.mjs');let s=9;const rnd=()=>(s=s*16807%2147483647)/2147483647;
  const S=['2026-11-16','2026-11-23','2026-11-30','2026-12-07','2026-12-14','2026-12-21','2026-12-28','2027-01-04'],p={};
  for(let i=0;i<40;i++){const weeks={};for(const m of S)if(rnd()<.8)weeks[m]={neta:Math.floor(rnd()*12),resp:1+Math.floor(rnd()*60),ok:3,ans:{1:'o',2:'x1'},...(rnd()<.3?{des:{fin:true,pts:Math.floor(rnd()*5),mejor:2,fallos:1}}:{})};p['p'+i]={nombre:'N'+i,weeks};}
  const R=en('2027-01-05'),docs=x=>Object.entries(x).map(([id,v])=>({id,n:v.nombre,w:v.weeks})),v=x=>{const {corona,rayas}=R.victorias(docs(x));return [[...corona].sort(),[...rayas].sort()]};
  const q=aplica(p,limpia(p,R));assert.deepEqual(v(q),v(p));assert.deepEqual(limpia(q,R),[],'la segunda vez no hay nada que quitar');
  for(const id in p)for(const m of S){const a=p[id].weeks[m],b=q[id].weeks[m];if(m>='2026-12-28')assert.deepEqual(b,a);else if(a&&m<'2026-12-21')assert.ok(b,'el servidor aún ve que estuvo');if(b&&m<'2026-12-28')assert.equal(b.ans,undefined);}
  assert.ok(JSON.stringify(q).length<JSON.stringify(p).length*.55);
});

test('reparar el ranking: un acierto apuntado como fallo vuelve a contar, y lo que falta sale del servidor',async()=>{
  const {repara}=await import('../scripts/ranking-repara.mjs'),byId=id=>({id,c:1}),des={pts:3};
  assert.deepEqual(repara({neta:-.99,resp:3,ok:0,ans:{1:'x1',2:'x0',3:'x1'},des},[],byId),{neta:1.67,resp:3,ok:2,des},'basta la opción que marcó');
  assert.deepEqual(repara({neta:-.33,resp:3,ok:0,ans:{1:'x0'}},[{id:1,a:0},{id:2,a:1},{id:3,a:null,wa:2},{id:4,a:1}],byId),{neta:1.67,resp:4,ok:2});
  const dos=[{id:1,a:1},{id:2,a:2}];assert.equal(repara({neta:.67,resp:2,ok:1},dos,byId),null,'lo que está bien no se toca');
  assert.deepEqual(repara({neta:.67,resp:2,ok:1,ans:{1:'o',2:'x2'}},dos,byId),{neta:.67,resp:2,ok:1},'pero sin decir qué respondió');
  assert.deepEqual(repara({neta:-.33,resp:1,ok:0,ans:{1:'x0'}},[],()=>undefined),{neta:-.33,resp:1,ok:0},'sin la solución no se inventa nada');
  assert.equal(repara({neta:9,resp:9,ok:9},dos,byId),null,'si al servidor le faltan respuestas, los puntos no bajan');
  assert.deepEqual(repara({neta:.67,resp:2,ok:1},dos,byId,true),{neta:.67,resp:2,ok:1,fin:true},'ya ha acabado su sábado');
});

test('los puntos del desempate de otra persona no pueden meter HTML en la pantalla', async () => {
  const { readFileSync } = await import('node:fs');await import('../texto.js');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), de = html.indexOf('function dspFilasHtml('), f = html.slice(de, html.indexOf('async function pintaDsp(', de));
  const pinta = new Function('RANKING', 'PID', 'S', 'esc', f + ';return dspFilasHtml')({ ordenar: E => E }, 'yo', {}, globalThis.Texto.esc);
  const h = pinta([{ id: 'otro', n: 'Otro', des: { fin: true, pts: '<img src=x>' } }], '2026-12-21');
  assert.ok(!h.includes('<img'));
  assert.ok(pinta([{ id: 'otro', n: 'Otro', des: { fin: true, pts: 37 } }], '2026-12-21').includes('37 pts'));
});

// Seguridad (25/12): la fila la escribe cada persona y Firestore no mira qué lleva dentro. Una mala no puede dejar a los demás sin ranking.
test('una fila manipulada no rompe, no congela y no suplanta a nadie',()=>{
  const sem='2026-12-14',mala=Ranking.fila('mala',{nombre:{a:1},f:['x'],c:{toString:1},weeks:{0:{resp:1,neta:1},'2026-13-99':{resp:1,neta:1},'2026-12-15':{resp:1,neta:1},'1999-01-04':{resp:1,neta:1},__proto__x:3,
    [sem]:{id:'ana',n:'Ana',pos:'<b>',resp:1e12,neta:2e12,ans:{1:5,2:'o',3:'x1',4:'<img>',5:null},des:{pts:'<img>',fin:'sí',mejor:NaN,fallos:2}},'2026-12-07':null,'2026-11-30':'x'}});
  assert.deepEqual(mala,{id:'mala',n:'Participante',f:'',c:'',w:{[sem]:{neta:100,resp:100,ans:{2:'o',3:'x1'},des:{fin:false,pts:0,mejor:0,fallos:2,aciertos:0,ini:0}},'2026-12-07':{neta:0,resp:0},'2026-11-30':{neta:0,resp:0}}});
  for(const v of [null,undefined,'x',5,[],{weeks:'x'},{weeks:[1]}])assert.deepEqual(Ranking.fila('y',v).w,{});
  const buena={nombre:'Ana',f:'mfoto1',c:'3.10.2.3.4',weeks:{[sem]:{neta:12.34,resp:20,ok:14,ans:{1:'o',2:'b',3:'x0'},des:{pts:40,mejor:4,fallos:1,aciertos:5,ini:1765700000000,fin:true}}}},ana=Ranking.fila('ana',buena);
  assert.deepEqual(ana,{id:'ana',n:'Ana',w:buena.weeks,f:'mfoto1',c:'3.10.2.3.4'},'una fila normal pasa tal cual');
  assert.deepEqual(Ranking.fila('ana',{nombre:ana.n,weeks:ana.w,f:ana.f,c:ana.c}),ana,'la copia guardada, también');
  const R=en('2026-12-21'),F=R.filas([mala,ana],sem);assert.deepEqual(F.map(r=>[r.id,r.n]),[['mala','Participante'],['ana','Ana']]);R.victorias([mala,ana]);F.forEach(Ranking.aciertos);
});

test('flechas del ranking: contra la última visita, sin borrarse al volver enseguida y sin flechas al empezar la semana',()=>{
  const F=(...ids)=>ids.map((id,i)=>({id,pos:i+1})),m='2026-12-28',H=36e5;
  const a=Ranking.visita(null,F('ana','eva'),m,0);assert.deepEqual(a.base,{ana:1,eva:2});
  const b=Ranking.visita(a,F('eva','ana'),m,2*H);assert.deepEqual([b.base,b.ult],[{ana:1,eva:2},{eva:1,ana:2}]);
  assert.deepEqual(Ranking.visita(b,F('eva','ana'),m,2*H+6e4).base,{ana:1,eva:2},'al minuto, las mismas flechas');
  assert.deepEqual(Ranking.visita(b,F('eva','ana'),m,4*H).base,{eva:1,ana:2},'a las dos horas, ya no');
  assert.deepEqual(Ranking.visita(b,F('eva'),'2027-01-04',4*H).base,{eva:1},'otra semana');
  for(const x of [{},5,'x',{m}])assert.deepEqual(Ranking.visita(x,F('eva'),m,1).base,{eva:1});
});
