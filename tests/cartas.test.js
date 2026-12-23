// Cartas de prestigio: puntos, niveles y lo que viaja al ranking. Código: cartas.js (y el campo «c» en ranking.js, progreso.js y firestore.rules).
import test from 'node:test';import assert from 'node:assert/strict';
import '../dia.js';import '../ranking.js';import '../progreso.js';import '../cartas.js';
import fs from 'node:fs';
const {puntos,nivel,leer,ganadas,nivelDe,escribir,MAX}=globalThis.Cartas,Q={a:{c:0},b:{c:1},d:{c:2}},byId=id=>Q[id];
const H='2026-12-15';
test('puntos: acierto 10, recuperada 5, día completo 20; repetir y fallar no cambian nada',()=>{
  const S={daily:{[H]:{9:{id:'a',a:0},10:{id:'b',a:0}}},stats:{a:{ok:1,ko:0},b:{ok:0,ko:1}}};
  assert.equal(puntos(S,byId,()=>false),10);assert.equal(puntos(S,byId,()=>true),30);
  S.stats.b={ok:1,ko:1};assert.equal(puntos(S,byId,()=>false),15,'recuperar la fallada');
  S.stats.b={ok:4,ko:3};S.stats.a={ok:6,ko:2};assert.equal(puntos(S,byId,()=>false),15,'repetir no suma ni resta');
  assert.equal(puntos({daily:{},stats:{}},byId,()=>false),0);});
test('cuenta desde el lunes 14/12, la semana del estreno; lo anterior, no',()=>{
  const d={9:{id:'a',a:0}},stats={a:{ok:1,ko:0}};
  assert.equal(puntos({daily:{'2026-12-12':d},stats},byId,()=>true),0);assert.equal(puntos({daily:{'2026-12-14':d},stats},byId,()=>true),30);});
test('salvada por el escudo o en blanco: cuenta como recuperada al acertarla después',()=>{
  assert.equal(puntos({daily:{[H]:{9:{id:'a',a:null,wa:1}}},stats:{a:{ok:1,ko:1}}},byId,()=>false),5);});
test('una pregunta retirada del banco no quita los puntos de su acierto',()=>{
  assert.equal(puntos({daily:{[H]:{9:{id:'vieja',a:2}}},stats:{vieja:{ok:1,ko:0}}},byId,()=>false),10);});
test('Comunidad: 10 por acertar, 30 por publicar, 1 por corazón; entre dispositivos se suma y nunca se pierde ni se repite',()=>{
  const f=globalThis.Progreso.fusionar,A={com:{p:{'2026-12-14':1},a:{7:1},m:{7:1}}},B={com:{p:{'2026-12-14':1,'2026-12-21':1},a:{7:1,9:1}}},v=S=>puntos({daily:{},stats:{},...S},byId,()=>false);
  assert.equal(v(A),41);assert.equal(v(f(A,B)),81);assert.deepEqual(f(A,B).com,f(B,A).com);assert.equal(v(f({},A)),41);assert.equal(v(f(A,{})),41);assert.ok(!('com' in f({},{})));});
test('las piezas salen de una en una hasta las diez cartas; el nivel nunca baja, ni respecto al de antes',()=>{
  let a=nivel(0);assert.deepEqual([a.p,a.z,a.n,a.de],[0,0,1,0]);
  for(let x=1;x<=52000;x++){const b=nivel(x);assert.ok(b.de>=0&&b.de<b.a,`en ${x}`);assert.ok(b.p===a.p?b.z===a.z||b.z===a.z+1:b.p===a.p+1&&b.z===0&&a.z===19,`en ${x}`);assert.ok(b.n===a.n||b.n===a.n+1,`en ${x}`);if(b.p<MAX)assert.ok(b.n>b.z,`en ${x}: antes era ${b.z+1}`);a=b}
  assert.equal(nivel(615).p,0);assert.equal(nivel(620).p,1);assert.equal(nivel(47820).p,9);assert.equal(nivel(47825).p,MAX);});
test('nivel sin tope: cada uno cuesta más que el anterior; el 91, como las diez cartas',()=>{
  assert.deepEqual([620,7800,47825,1e6].map(x=>nivel(x).n),[20,49,91,250]);
  let x=0,antes=0;for(let n=1;n<200;n++){const {a}=nivel(x);assert.ok(a>=antes-1,`nivel ${n}`);antes=a;x+=a;assert.equal(nivel(x).n,n+1)}});
test('la carta abierta dice cuántos aciertos cuesta desde cero',()=>assert.deepEqual([1,2,3,10].map(globalThis.Cartas.preguntas),[60,220,460,4780]));
// Ritmo con un 70 % de aciertos. Gratis: 10 preguntas de lunes a viernes. Con suscripción (aún no existe; reglas previstas): 10 puntos por
// acierto hasta 40 al día y 2 desde ahí, más 40 por llegar a 30 respondidas en el día.
const gratis=5*(7*10+20),extra=n=>{const a=n*.7;return Math.min(a,40)*10+Math.max(0,a-40)*2+(n>=30?40:0)};
const PERFILES={'gratis ahora (72)':6*(12*7+20),'solo gratis':gratis,'suscrito, 40 al día':5*(extra(40)+20)+extra(40),'suscrito, 100 al día':5*(extra(100)+20)+extra(100),'suscrito, todo el domingo (200)':gratis+extra(200)};
const semanas=(porSemana,carta)=>{let s=0;while(nivel(s*porSemana).p<carta)s++;return s};
test('ritmo: cuesta con solo las gratuitas y va bien respondiendo a diario',()=>{
  const g=PERFILES['solo gratis'],d=PERFILES['suscrito, 40 al día'],a=PERFILES['suscrito, todo el domingo (200)'];
  assert.equal(semanas(PERFILES['gratis ahora (72)'],1),1,'la primera, en una semana de las de ahora');assert.ok(semanas(g,5)<=30&&semanas(g,6)>30,'empezando ahora, cinco cartas hasta el examen (unas 30 semanas)');
  assert.ok(semanas(d,1)<=1);assert.ok(semanas(d,10)>=22&&semanas(d,10)<=26,'las diez, en menos de seis meses: da tiempo antes del examen');
  assert.ok(semanas(a,10)>1.5*semanas(d,10),'200 un solo día cunden menos que 40 cada día');});
if(process.env.RITMO)for(const [n,p] of Object.entries(PERFILES))console.log(n.padEnd(32),String(Math.round(p)).padStart(5),Array.from({length:10},(_,i)=>semanas(p,i+1)).join(' · '));
test('la carta del ranking: lo que no tenga su forma se ignora',()=>{
  assert.deepEqual(leer(escribir(4,321,12,6,33)),{p:4,ok:321,r:12});assert.deepEqual(leer('4.321.12'),{p:4,ok:321,r:12},'fila de antes');
  assert.deepEqual(['4.321.12.6','0.5.1.3','4.321.12','0.5.1','',undefined,'2.1.1.99'].map(ganadas),[6,3,4,0,0,0,0],'cuenta las conseguidas, aunque no lleve ninguna puesta');
  assert.deepEqual([escribir(0,321,12,6,33),'4.321.12.6','4.321.12','',undefined].map(nivelDe),[33,0,0,0,0],'el nivel se ve aunque no lleve carta puesta');
  for(const c of ['',undefined,'0.5.1','13.5.1','4.x.1','4.1.1)"','4.1.1.1.1.1'])assert.equal(leer(c),null,String(c));});
test('envío: la carta va en la fila solo si la hay, y las reglas la dejan pasar',()=>{
  const R=globalThis.Ranking.crear({ahora:()=>({key:'2026-12-17',hour:12,min:0}),ids:()=>undefined}),w={'2026-12-14':{neta:1,resp:1}};
  assert.ok(!R.envio('p1','Ana',w).campos.some(([r])=>r[2]==='c'));
  const e=R.envio('p1','Ana',w,'4.321.12');assert.deepEqual(e.campos.find(([r])=>r[2]==='c'),[['p','p1','c'],'4.321.12']);assert.equal(e.nuevo.p.p1.c,'4.321.12');
  const regla=/function filaOk[\s\S]*?hasOnly\(\[(.*?)\]\)[\s\S]*?get\('c',''\)\.size\(\) <= (\d+)/.exec(fs.readFileSync(new URL('../firestore.rules',import.meta.url),'utf8'));
  for(const campo of Object.keys(e.nuevo.p.p1))assert.ok(regla[1].includes(`'${campo}'`),campo);assert.ok(escribir(10,99999,9999,10,999).length<=+regla[2]);});
test('dos dispositivos: gana la carta puesta más tarde y lo descubierto no se pierde',()=>{
  const f=globalThis.Progreso.fusionar,A={carta:{p:3,t:20,v:3}},B={carta:{p:1,t:10,v:4}};
  assert.deepEqual(f(A,B).carta,{p:3,t:20,v:4});assert.deepEqual(f(B,A).carta,{p:3,t:20,v:4});
  assert.deepEqual(f({},B).carta,B.carta);assert.deepEqual(f(A,{}).carta,A.carta);assert.ok(!('carta' in f({},{})));});
test('Navidad, la 11: se puede llevar en el ranking y no cuenta como carta de prestigio; lo descubierto no se pierde',()=>{
  assert.deepEqual(leer(escribir(11,321,12,2,20)),{p:11,ok:321,r:12});assert.equal(ganadas('11.321.12.2'),2);assert.equal(ganadas('11.321.12'),0);assert.ok(escribir(11,99999,9999,10,999).length<=20);
  const f=globalThis.Progreso.fusionar;assert.deepEqual(f({cev:{11:1}},{}).cev,{11:1});assert.deepEqual(f({},{cev:{11:1}}).cev,{11:1});assert.ok(!('cev' in f({},{})));});
