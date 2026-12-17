// Servidor de Cloudflare (servidor/src/index.js): nunca enseña una pregunta antes de su hora.
import test from 'node:test';import assert from 'node:assert/strict';
import srv,{planVisible,madrid} from '../servidor/src/index.js';
const filas=[{fecha:'2026-12-10',ids:'[1,2,3,4,5,6,7,8,9,10,11,12]'},{fecha:'2026-12-11',ids:'[21,22,23,24,25,26,27,28,29,30,31,32,33]'},{fecha:'2026-12-12',ids:'[41,42,43,44,45,46,47,48,49,50,51,52]'}];
test('hora de Madrid',()=>{assert.deepEqual(madrid(Date.UTC(2026,11,11,7,59)),{fecha:'2026-12-11',hora:8});assert.deepEqual(madrid(Date.UTC(2026,11,11,23,30)),{fecha:'2026-12-12',hora:0});});
test('plan visible: pasado entero, hoy hasta la hora abierta, futuro vacío',()=>{
  const p=planVisible(filas,{fecha:'2026-12-11',hora:8});assert.equal(p['2026-12-10'].length,12);assert.ok(p['2026-12-11'].every(x=>x===null));assert.ok(p['2026-12-12'].every(x=>x===null));assert.equal(p['2026-12-12'].length,12);
  const q=planVisible(filas,{fecha:'2026-12-11',hora:9});assert.deepEqual(q['2026-12-11'].slice(0,2),[21,null]);
  const r=planVisible(filas,{fecha:'2026-12-11',hora:19});assert.equal(r['2026-12-11'][10],31);assert.equal(r['2026-12-11'][11],null);assert.equal(r['2026-12-11'][12],null,'la extra de las 20:00 aún no');
  const t=planVisible(filas,{fecha:'2026-12-11',hora:20});assert.equal(t['2026-12-11'][11],32);assert.equal(t['2026-12-11'][12],33,'la extra abre a las 20:00');
});
test('/datos solo devuelve preguntas ya salidas',async()=>{
  const preg=id=>({id,q:'P'+id,o:['a','b','c'],c:0});
  const env={DB:{prepare:sql=>({all:async()=>sql.startsWith('SELECT fecha')?{results:filas}:{results:[]},bind:arr=>({all:async()=>({results:JSON.parse(arr).map(id=>({j:JSON.stringify(preg(id))}))})})})}};
  const res=await srv.fetch(new Request('https://x/datos',{headers:{origin:'https://mefolloalbarbas.github.io'}}),env,{},()=>Date.UTC(2026,11,11,9,30)); // 10:30 en Madrid
  assert.equal(res.headers.get('access-control-allow-origin'),'https://mefolloalbarbas.github.io');
  const d=await res.json();const ids=d.banco.map(q=>q.id).sort((a,b)=>a-b);
  assert.deepEqual(ids,[1,2,3,4,5,6,7,8,9,10,11,12,21,22]);assert.equal(d.hoy,'2026-12-11');
  const d2=await (await srv.fetch(new Request('https://x/datos?desde=2026-12-11'),env,{},()=>Date.UTC(2026,11,11,9,30))).json();
  assert.deepEqual(d2.banco.map(q=>q.id),[21,22]);
  const otro=await srv.fetch(new Request('https://x/datos',{headers:{origin:'https://malo.example'}}),env,{},()=>Date.UTC(2026,11,11,9,30));assert.equal(otro.headers.get('access-control-allow-origin'),null);
});

test('/datos no vuelve a leer la base de datos en cada visita, y al abrirse una hora sale la pregunta nueva en el acto',async()=>{
  let n=0;const env={DB:{prepare:sql=>({all:async()=>{n++;return {results:filas};},bind:arr=>({all:async()=>({results:JSON.parse(arr).map(id=>({j:JSON.stringify({id})}))})})})}},pide=ms=>srv.fetch(new Request('https://x/datos?desde=2026-12-11'),env,{},()=>ms).then(r=>r.json()).then(d=>d.banco.map(q=>q.id));
  const h=Date.UTC(2026,11,11,8,59,50);for(let i=0;i<50;i++)assert.deepEqual(await pide(h),[21]);assert.equal(n,1);assert.deepEqual(await pide(h+10000),[21,22]);assert.equal(n,2);
});
test('/desempate: las de la semana solo con el desempate abierto; para practicar, las de una semana ya cerrada',async()=>{
  const sem={'2026-12-07':'[{"q":"vieja"}]','2026-12-14':'[{"q":"nueva"}]'};
  const env={DB:{prepare:sql=>({bind:m=>({all:async()=>{const k=Object.keys(sem).filter(s=>sql.includes('<=')?s<=m:s<m).sort().at(-1);return{results:k?[{j:sem[k]}]:[]}}})})}};
  const pide=async(ruta,...t)=>(await (await srv.fetch(new Request('https://x/desempate'+ruta),env,{},()=>Date.UTC(2026,11,...t))).json()).preguntas.map(p=>p.q);
  assert.deepEqual(await pide('',19,18,59),[],'sábado 19:59: cerrado');
  assert.deepEqual(await pide('',19,19,0),['nueva'],'sábado 20:00');
  assert.deepEqual(await pide('',21,7,59),['nueva'],'lunes 8:59');
  assert.deepEqual(await pide('',21,8,0),[],'lunes 9:00: cerrado');
  assert.deepEqual(await pide('?practica=1',20,12,0),['vieja'],'practicar no enseña las de la semana en juego');
  assert.deepEqual(await pide('?practica=1',21,7,0),['vieja']);
  assert.deepEqual(await pide('?practica=1',21,8,0),['nueva']);
  assert.deepEqual(await pide('',26,19,0),['nueva'],'sin las de su semana, las últimas que haya');
});
