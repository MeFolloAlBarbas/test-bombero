import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');

function extract(name){
  const start=html.indexOf(`function ${name}(`);
  assert.ok(start>=0,`No se encuentra ${name} en index.html`);
  let depth=0;
  for(let i=html.indexOf('{',start);i<html.length;i++){
    const c=html[i];
    if(c==='{')depth++;
    else if(c==='}'&&--depth===0)return html.slice(start,i+1);
  }
  throw new Error(`No se cierra ${name}`);
}

const source=[extract('rankRows'),extract('weekWinners'),extract('winsInfo')].join('\n');
// Comparador igual al real (index.html): con las mismas netas manda el desempate y, si
// falta el desempate, no decide nada (el orden sigue por respuestas).
const realCmp=(a,b)=>{if(a.neta!==b.neta)return 0;const x=a.des&&a.des.fin?a.des:null,y=b.des&&b.des.fin?b.des:null;if(!x||!y)return 0;return (y.pts-x.pts)||(y.mejor-x.mejor)||(x.fallos-y.fallos)};
const build=(cmp=realCmp)=>new Function('dspCmp',`${source}\nreturn {rankRows,weekWinners,winsInfo};`)(cmp);

const parse=k=>{const[y,m,d]=k.split('-').map(Number);return Date.UTC(y,m-1,d)};
const keyOf=ms=>new Date(ms).toISOString().slice(0,10);
const monday=k=>{const t=parse(k),d=(new Date(t).getUTCDay()+6)%7;return keyOf(t-d*864e5)};
function writable(nowKey,hour,weeks){
  const fn=new Function('madrid','monday','keyOf','parse',`${extract('rkTrim')}\n${extract('rkWritableWeeks')}\nreturn rkWritableWeeks;`)(
    ()=>({key:nowKey,hour}),monday,keyOf,parse
  );
  return fn(nowKey,hour,weeks);
}
function setRank(nowKey,hour,weeks){
  const calls=[];
  const fs={
    doc:(...p)=>({p}),
    FieldPath:function(...s){this.s=s},
    updateDoc:(ref,...args)=>{calls.push({kind:'update',args});return Promise.resolve()},
    setDoc:(ref,data)=>{calls.push({kind:'set',data});return Promise.resolve()},
  };
  const fn=new Function('madrid','monday','keyOf','parse','PID','NAME','FS',`${extract('rkTrim')}\n${extract('rkWritableWeeks')}\n${extract('rkPrevDes')}\n${extract('rkRef')}\n${extract('rkSet')}\nreturn rkSet;`)(
    ()=>({key:nowKey,hour}),monday,keyOf,parse,'pid1','Ana',{db:{},fs}
  );
  return fn({weeks}).then(()=>calls);
}

test('la corona es del ganador de la última semana terminada y se mueve a la siguiente',()=>{
  const {winsInfo}=build();
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-16':{neta:20,resp:8},'2026-11-30':{neta:15,resp:9},'2026-12-07':{neta:1,resp:2}}},
    {id:'bea',n:'Bea',w:{'2026-11-23':{neta:13,resp:7},'2026-11-30':{neta:9,resp:8}}},
    {id:'carla',n:'Carla',w:{'2026-11-23':{neta:12,resp:7},'2026-12-07':{neta:99,resp:9}}},
  ];
  const info=winsInfo(docs,'2026-12-07');
  assert.deepEqual(info.weeks,['2026-11-16','2026-11-23','2026-11-30'],'La semana en curso no cuenta como terminada');
  assert.deepEqual([...info.crown],['ana'],'La corona es de quien ganó la última semana terminada');
  assert.equal(info.tally.get('ana'),2,'Ana gana dos semanas no consecutivas');
  assert.equal(info.tally.get('bea'),1);
  assert.equal(info.tally.get('carla'),undefined,'Ganar la semana en curso todavía no da una raya');
});

test('si otra persona gana la semana siguiente, la corona pasa a esa persona',()=>{
  const {winsInfo}=build();
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-23':{neta:10,resp:8}}},
    {id:'bea',n:'Bea',w:{'2026-11-30':{neta:11,resp:8}}},
  ];
  assert.deepEqual([...winsInfo(docs,'2026-11-30').crown],['ana'],'Durante la semana siguiente aún la lleva quien ganó');
  assert.deepEqual([...winsInfo(docs,'2026-12-07').crown],['bea'],'Al terminar la nueva semana, la corona cambia');
});

test('el desempate decide la corona cuando dos terminan con las mismas netas',()=>{
  const cmp=(a,b)=>{
    if(a.neta!==b.neta)return 0;
    const x=a.des&&a.des.fin?a.des:null,y=b.des&&b.des.fin?b.des:null;
    if(!x||!y)return (b.resp||0)-(a.resp||0);
    return (y.pts-x.pts)||(y.mejor-x.mejor)||(x.fallos-y.fallos);
  };
  const {winsInfo}=build(cmp);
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
  const rkTrim=new Function('madrid','monday','keyOf','parse',`${extract('rkTrim')};return rkTrim;`)(
    ()=>({key:'2026-12-07'}),()=>'2026-12-07',()=>'2026-11-30',()=>0
  );
  const out=rkTrim({
    '2026-11-16':{neta:1,resp:2,ok:1,ans:{1:'o'}},
    '2026-11-23':{neta:2,resp:3,ok:2,ans:{2:'x1'},des:{fin:true,pts:5}},
    '2026-11-30':{neta:3,resp:4,ok:3,ans:{3:'o'}},
    '2026-12-07':{neta:4,resp:5,ok:4,ans:{4:'o'}},
  });
  assert.deepEqual(Object.keys(out),['2026-11-16','2026-11-23','2026-11-30','2026-12-07'],'No se tira ninguna semana');
  assert.deepEqual(out['2026-11-23'],{neta:2,resp:3,ok:2,des:{fin:true,pts:5}},'La semana antigua conserva el desempate y pierde las respuestas');
  assert.ok(out['2026-11-30'].ans,'La semana anterior se queda completa para el resumen');
  assert.ok(out['2026-12-07'].ans,'La semana actual se queda completa');
});

test('con las mismas netas manda el número de respuestas y no hay doble ganador',()=>{
  const {winsInfo}=build();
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
  const {winsInfo}=build();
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
  const a=build().winsInfo(docs,'2026-11-23');
  const b=build().winsInfo(docs,'2026-11-23');
  assert.deepEqual([...a.crown].sort(),['ana','bea'],'Los dos empataron de verdad');
  assert.equal(a.tally.get('ana'),1);
  assert.equal(a.tally.get('bea'),1);
  assert.deepEqual([...a.tally.entries()].sort(),[...b.tally.entries()].sort(),'El resultado es siempre el mismo');
});

test('cada semana ganada cuenta una sola vez aunque se lea muchas veces',()=>{
  const {winsInfo}=build();
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-16':{neta:20,resp:8},'2026-11-23':{neta:10,resp:8},'2026-11-30':{neta:15,resp:9},'2026-12-07':{neta:99,resp:9}}},
    {id:'bea',n:'Bea',w:{'2026-11-16':{neta:19,resp:8},'2026-11-23':{neta:11,resp:8}}},
  ];
  const info=winsInfo(docs,'2026-12-07');
  assert.equal(info.tally.get('ana'),2,'Gana 16 y 30; la semana en curso aún no cuenta');
  assert.equal(info.tally.get('bea'),1,'Gana la semana 23');
});

test('las semanas cerradas ya no se pueden reescribir',()=>{
  const weeks={'2026-11-16':{neta:1,resp:2},'2026-11-23':{neta:2,resp:3},'2026-11-30':{neta:3,resp:4},'2026-12-07':{neta:4,resp:5}};
  assert.deepEqual(Object.keys(writable('2026-12-07',10,weeks)),['2026-12-07'],'El lunes a partir de las 9:00 solo se escribe la semana en curso');
  assert.deepEqual(Object.keys(writable('2026-12-07',8,weeks)),['2026-12-07'],'El lunes antes de las 9:00 las netas de la semana anterior ya están congeladas');
  assert.deepEqual(Object.keys(writable('2026-12-06',22,{'2026-11-16':{neta:1,resp:2},'2026-11-23':{neta:2,resp:3},'2026-11-30':{neta:3,resp:4}})),['2026-11-30'],'El domingo solo se escribe la semana en curso');
});

test('el lunes antes de las 9:00 solo se guarda el desempate de la semana anterior, nunca sus netas',async()=>{
  const weeks={
    '2026-11-30':{neta:3,resp:4,ok:3,des:{fin:true,pts:9,mejor:3,fallos:0}},
    '2026-12-07':{neta:4,resp:5,ok:4},
  };
  const calls=await setRank('2026-12-07',8,weeks);
  assert.equal(calls.length,1);
  const paths=calls[0].args.filter(x=>x&&x.s).map(x=>x.s.join('/'));
  assert.ok(paths.includes('p/pid1/weeks/2026-12-07'),'La semana en curso sí se guarda entera');
  assert.ok(!paths.includes('p/pid1/weeks/2026-11-30'),'La semana anterior no se reescribe entera');
  assert.ok(paths.includes('p/pid1/weeks/2026-11-30/des'),'Solo se manda el resultado del desempate');
  const i=calls[0].args.findIndex(x=>x&&x.s&&x.s.join('/')==='p/pid1/weeks/2026-11-30/des');
  assert.deepEqual(calls[0].args[i+1],weeks['2026-11-30'].des,'Se manda el desempate tal cual');
});

test('el lunes a partir de las 9:00 ya no se manda ni el desempate de la semana anterior',async()=>{
  const weeks={
    '2026-11-30':{neta:3,resp:4,ok:3,des:{fin:true,pts:9,mejor:3,fallos:0}},
    '2026-12-07':{neta:4,resp:5,ok:4},
  };
  const calls=await setRank('2026-12-07',10,weeks);
  const paths=calls[0].args.filter(x=>x&&x.s).map(x=>x.s.join('/'));
  assert.ok(!paths.some(p=>p.includes('2026-11-30')),'La semana anterior ya está cerrada del todo');
  assert.ok(paths.includes('p/pid1/weeks/2026-12-07'));
});

test('al guardar el ranking solo se mandan las semanas abiertas, sin borrar las antiguas',async()=>{
  const calls=await setRank('2026-12-07',10,{
    '2026-11-16':{neta:1,resp:2,ok:1},
    '2026-11-23':{neta:2,resp:3,ok:2},
    '2026-11-30':{neta:3,resp:4,ok:3},
    '2026-12-07':{neta:4,resp:5,ok:4},
  });
  assert.equal(calls.length,1);
  assert.equal(calls[0].kind,'update','Se actualiza por campos, no se reemplaza todo el historial');
  const paths=calls[0].args.filter(x=>x&&x.s).map(x=>x.s.join('/'));
  assert.ok(paths.includes('p/pid1/weeks/2026-12-07'),'Manda la semana en curso');
  assert.ok(!paths.some(p=>p.includes('2026-11-16')),'No manda la semana antigua');
  assert.ok(!paths.some(p=>p.includes('2026-11-23')),'No manda la semana cerrada');
  assert.ok(!paths.some(p=>p.includes('2026-11-30')),'El lunes a las 10:00 la anterior ya está cerrada');
});

test('la semana anterior no da raya hasta que se cierra el desempate',()=>{
  const {winsInfo}=build();
  const docs=[
    {id:'ana',n:'Ana',w:{'2026-11-23':{neta:10,resp:8},'2026-11-30':{neta:20,resp:8}}},
    {id:'bea',n:'Bea',w:{'2026-11-23':{neta:9,resp:8},'2026-11-30':{neta:19,resp:8}}},
  ];
  // Lunes 07/12 antes de las 9:00: la semana del 30/11 todavía puede cambiar de ganador.
  const antes=winsInfo(docs,'2026-12-07',k=>k!=='2026-11-30');
  assert.equal(antes.tally.get('ana'),1,'Solo cuenta la semana del 23/11');
  assert.deepEqual([...antes.crown],['ana'],'La corona sigue en la última semana ya cerrada');
  // A partir de las 9:00 la semana del 30/11 queda cerrada y su raya aparece una sola vez.
  const despues=winsInfo(docs,'2026-12-07',k=>true);
  assert.equal(despues.tally.get('ana'),2,'Al cerrarse el desempate aparece la raya del 30/11');
  assert.deepEqual([...despues.crown],['ana']);
});

// La fila propia se pinta con el estado local en cuanto se responde, sin esperar
// al envio a la nube (que puede tardar en el movil). El servidor manda si va por delante.
function localOverlay(docs,m,{pid='pid1',name='Ana',local={},now='2026-12-09'}={}){
  const fn=new Function('PID','NAME','madrid','monday','weeks','BANK',extract('withLocalRankRow')+'\nreturn withLocalRankRow;')(
    pid,name,()=>({key:now}),monday,()=>local,['b']
  );
  return fn(docs,m);
}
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
