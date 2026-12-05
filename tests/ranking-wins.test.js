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
const build=(cmp=(a,b)=>a.neta!==b.neta?0:(b.resp||0)-(a.resp||0))=>new Function('dspCmp',`${source}\nreturn {rankRows,weekWinners,winsInfo};`)(cmp);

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
