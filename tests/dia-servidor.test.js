// Pregunta del día corregida en el servidor (servidor/src/dia.js), con SQLite real y Firebase simulado como en test-tab.test.js.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import srv from '../servidor/src/index.js';import {tirada} from '../servidor/src/dia.js';

const sq=new DatabaseSync(':memory:');sq.exec(fs.readFileSync(new URL('../servidor/schema.sql',import.meta.url),'utf8'));
const num=(s,a)=>Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m=>m[1]))].map(n=>[`?${n}`,a[n-1]]));
const prep=s=>({s,a:[],bind(...a){return {...this,a}},async all(){return {results:sq.prepare(this.s).all(num(this.s,this.a))}},async first(){return sq.prepare(this.s).get(num(this.s,this.a))??null},async run(){const r=sq.prepare(this.s).run(num(this.s,this.a));return {meta:{changes:Number(r.changes)}}}});
const env={DB:{prepare:prep,async batch(L){for(const p of L)await p.run();}}};
// Miércoles 16/12 a las 12:30 en Madrid: abiertas las de 9 a 12. Ayer, martes, completo.
const AHORA=Date.UTC(2026,11,16,11,30),HOY='2026-12-16',AYER='2026-12-15';
const Q=id=>({id,t:'ACS',d:'normal',q:'P'+id,o:['a','b','c'],o4:'d',c:id%3,que:'Q'+id,porque:'X'+id,ojo:'O'+id,rec:'R'+id,ta:'T'+id,fallo:['E0','E1','E2'],cv:['P'],f:'F'});
for(let id=1;id<=24;id++)sq.prepare('INSERT INTO preguntas VALUES (?,?)').run(id,JSON.stringify(Q(id)));
sq.prepare('INSERT INTO plan VALUES (?,?)').run(AYER,JSON.stringify([1,2,3,4,5,6,7,8,9,10,11,12]));
sq.prepare('INSERT INTO plan VALUES (?,?)').run(HOY,JSON.stringify([13,14,15,16,17,18,19,20,21,22,23,24]));

const par=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',par.publicKey),kid:'k1'},b64=x=>Buffer.from(x).toString('base64url');
async function sesion(uid,ahora){const t=b64(JSON.stringify({alg:'RS256',kid:'k1'}))+'.'+b64(JSON.stringify({aud:'test-bombero-7268b',iss:'https://securetoken.google.com/test-bombero-7268b',sub:uid,iat:ahora/1000-10,exp:ahora/1000+3600}));
  return t+'.'+b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',par.privateKey,new TextEncoder().encode(t))));}
const FB={};for(const n of [1,2,3,4,5])FB[`devices/u${n}`]={pid:'p'+n,key:'k'+n},FB[`perfiles/k${n}`]={pid:'p'+n,nombre:'N'+n};
const RK={p3:['2026-12-14']};   // semanas de cada uno en rk/todo
globalThis.fetch=async u=>{u=String(u);if(u.includes('/jwk/'))return Response.json({keys:[jwk]});
  if(u.includes('/documents/rk/todo?mask')){const pid=/`([^`]+)`/.exec(decodeURIComponent(u))[1];return Response.json({fields:{p:{mapValue:{fields:RK[pid]?{[pid]:{mapValue:{fields:{weeks:{mapValue:{fields:Object.fromEntries(RK[pid].map(w=>[w,{mapValue:{}}]))}}}}}}:{}}}}})}const d=FB[decodeURIComponent(u.split('/documents/')[1])];return d?Response.json({fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404})};
async function pide(n,ruta,datos,{ahora=AHORA,est=200,yo='p'+n}={}){const h={authorization:'Bearer '+await sesion('u'+n,ahora)};
  const r=await srv.fetch(datos?new Request('https://x/dia'+ruta,{method:'POST',headers:h,body:JSON.stringify({yo,...datos})}):new Request(`https://x/dia${ruta}${ruta.includes('?')?'&':'?'}yo=${yo}`,{headers:h}),env,{},()=>ahora);
  const j=await r.json();assert.equal(r.status,est,JSON.stringify(j));return j;}

test('/datos: solo las de hoy, sin respuesta ni explicación; las de ayer ya no',async()=>{
  const d=await (await srv.fetch(new Request('https://x/datos'),env,{},()=>AHORA)).json(),por=new Map(d.banco.map(q=>[q.id,q]));
  assert.deepEqual([13,14,15,16].map(id=>por.has(id)),[true,true,true,true]);assert.equal(por.has(17),false,'las 13:00 aún no');
  for(const id of [13,16])for(const k of ['c','que','porque','ojo','rec','ta','fallo','cv'])assert.equal(k in por.get(id),false,`${id}.${k}`);
  for(const q of d.banco)assert.deepEqual(Object.keys(q).filter(k=>!['id','t','d','q','o','o4','img','iv','fuera'].includes(k)),[],'solo lo permitido, ni la fuente');
  assert.equal(por.get(13).q,'P13');assert.equal(por.get(13).o4,'d');assert.equal(por.has(1),false);});

test('responder: solo hoy, con la hora abierta, una vez; devuelve la solución',async()=>{
  await pide(1,'/responder',{dia:HOY,hora:13,o:0},{est:403});
  await pide(1,'/responder',{dia:AYER,hora:9,o:0},{est:409});
  await pide(1,'/responder',{dia:HOY,hora:9,o:7},{est:400});
  await pide(1,'/responder',{dia:HOY,hora:30,o:0},{est:400});
  const r=await pide(1,'/responder',{dia:HOY,hora:9,o:1});   // la 13: correcta 1
  assert.equal(r.e.a,1);assert.equal(r.e.id,13);assert.deepEqual(r.sol,{c:1,que:'Q13',porque:'X13',ojo:'O13',rec:'R13',ta:'T13',fallo:['E0','E1','E2'],cv:['P'],f:'F'});
  const otra=await pide(1,'/responder',{dia:HOY,hora:9,o:2});assert.equal(otra.ya,true);assert.equal(otra.e.a,1,'vale la primera');
  const b=await pide(1,'/responder',{dia:HOY,hora:10,o:null});assert.equal(b.e.a,null);
  const g=await pide(1,'');assert.deepEqual(Object.keys(g.e).sort(),['10','9']);assert.equal(g.sol[13].c,1);assert.equal(g.sol[14].c,2);
  assert.deepEqual(Object.keys((await pide(2,'')).e),[],'cada uno ve lo suyo');
  await pide(2,'/responder',{dia:HOY,hora:9,o:0},{yo:'p1',est:403});});

test('porcentajes: cuántos han marcado cada opción, solo tras responder o de un día pasado; en blanco y repetida no cuentan',async()=>{
  assert.deepEqual((await pide(1,'/votos?id=13')).v,[0,1,0,0],'la suya de antes; en blanco no suma');assert.deepEqual((await pide(1,'/votos?id=14')).v,[0,0,0,0]);
  await pide(2,'/votos?id=13',null,{est:403});await pide(2,'/votos?id=17',null,{est:403});await pide(2,'/votos?id=9999',null,{est:403});await pide(2,'/votos?id=x',null,{est:400});
  const {BIENVENIDA:B}=await import('../servidor/src/dia.js');await pide(2,'/votos?id='+B[0],null,{est:403});
  assert.deepEqual((await pide(2,'/votos?id=1')).v,[0,0,0,0],'la de ayer, sí');
  assert.deepEqual((await pide(5,'/responder',{dia:HOY,hora:9,o:1})).v,[0,2,0,0],'con la respuesta llega el recuento, la suya incluida');await pide(5,'/responder',{dia:HOY,hora:9,o:0});assert.deepEqual((await pide(5,'/votos?id=13')).v,[0,2,0,0]);});

test('tirada: la del servidor, la misma que antes calculaba la web; el domingo no hay',async()=>{
  const r=await pide(2,'/tirada',{});assert.equal(r.r,await tirada('p2',HOY));
  await pide(2,'/tirada',{},{ahora:Date.UTC(2026,11,20,11),est:403});});

test('comodines: solo los ganados; el escudo salva un fallo y el 50/50 tacha una falsa',async()=>{
  await pide(3,'/comodin',{dia:HOY,hora:9,t:'esc'},{est:403});
  sq.prepare('INSERT INTO dia_tir VALUES (?,?,?)').run('p3','2026-12-14','manc');sq.prepare('INSERT INTO dia_tir VALUES (?,?,?)').run('p3','2026-12-15','ext');
  assert.deepEqual(await pide(3,'/comodin',{dia:HOY,hora:9,t:'esc'}),{t:'esc'});
  assert.deepEqual(await pide(3,'/comodin',{dia:HOY,hora:9,t:'esc'}),{t:'esc'},'repetirlo no gasta otro');
  await pide(3,'/comodin',{dia:HOY,hora:9,t:'f50'},{est:409});
  await pide(3,'/comodin',{dia:HOY,hora:10,t:'esc'},{est:403});
  const r=await pide(3,'/responder',{dia:HOY,hora:9,o:0});assert.equal(r.e.a,null);assert.equal(r.e.wa,0);assert.equal(r.e.esc,1);
  const f=await pide(3,'/comodin',{dia:HOY,hora:10,t:'f50'});assert.equal(f.x.length,1);assert.notEqual(f.x[0],2,'nunca la buena (la 14: correcta 2)');
  assert.deepEqual((await pide(3,'/comodin',{dia:HOY,hora:10,t:'f50'})).x,f.x);
  assert.deepEqual((await pide(3,'')).tach,{[HOY+'-10']:f.x});
  await pide(3,'/comodin',{dia:HOY,hora:9,t:'f50'},{est:409});});

test('traspaso: una vez; tiradas comprobadas, gastos y respuestas de esta semana',async()=>{
  const dias=['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12'],tir={};
  for(const d of dias)tir[d]=await tirada('p4',d);const falsa=dias.find(d=>tir[d]==='none');tir[falsa]='manc';
  await pide(4,'/traspaso',{tir,gasto:{'esc-2026-12-03-9':'esc','chu-123':'chu'},daily:{[AYER]:{9:{id:1,a:1,t:5},10:{id:99,a:0}},[HOY]:{9:{id:13,a:2},15:{id:19,a:0}},'2026-12-01':{9:{id:1,a:1}}}});
  const t=sq.prepare("SELECT dia, r FROM dia_tir WHERE pid='p4'").all();assert.equal(t.find(x=>x.dia===falsa),undefined,'la tirada inventada no entra');assert.equal(t.length,dias.length-1);
  assert.deepEqual(sq.prepare("SELECT k, t FROM dia_gasto WHERE pid='p4'").all().map(x=>({...x})),[{k:'2026-12-03-9',t:'esc'}]);
  assert.deepEqual(sq.prepare("SELECT dia, hora, id, a FROM dia_resp WHERE pid='p4' ORDER BY dia, hora").all().map(x=>({...x})),[{dia:AYER,hora:9,id:1,a:1},{dia:HOY,hora:9,id:13,a:2}],'sin la de otra pregunta, la que aún no ha salido ni las de otra semana');
  assert.equal((await pide(4,'/responder',{dia:HOY,hora:9,o:1})).ya,true);
  assert.equal((await pide(4,'/traspaso',{daily:{[HOY]:{10:{id:14,a:2}}}})).ya,true);
  assert.equal(sq.prepare("SELECT COUNT(*) AS n FROM dia_resp WHERE pid='p4'").get().n,2,'la segunda vez no entra nada');});

test('/dia/mias: solo las pasadas que respondió esa persona, enteras; desde y correcciones',async()=>{
  const MAN=AHORA+864e5;   // jueves 17: el miércoles ya es pasado
  await pide(4,'/responder',{dia:HOY,hora:11,o:0});
  const m=await pide(4,'/mias',null,{ahora:MAN});const suyas=pid=>sq.prepare("SELECT DISTINCT id FROM dia_resp WHERE pid=? AND dia<'2026-12-17' ORDER BY id").all(pid).map(x=>x.id);
  assert.equal(m.hasta,'2026-12-17');assert.deepEqual(m.banco.map(q=>q.id).sort((x,y)=>x-y),suyas('p4'));assert.equal(m.banco.find(q=>q.id===15).porque,'X15','entera');
  assert.equal((await pide(4,'/mias',null,{ahora:AHORA})).banco.some(q=>q.id===15),false,'hoy aún no: la de hoy va por /dia');
  assert.deepEqual((await pide(5,'/mias',null,{ahora:MAN})).banco.map(q=>q.id).sort((x,y)=>x-y),suyas('p5'),'cada uno, solo lo suyo');assert.equal(suyas('p5').includes(15),false);
  assert.deepEqual((await pide(4,'/mias?desde=2026-12-17&c='+m.c,null,{ahora:MAN})).banco,[],'ya la tiene');
  sq.prepare('INSERT INTO correcciones (id) VALUES (15)').run();sq.prepare('INSERT INTO correcciones (id) VALUES (16)').run();
  assert.deepEqual((await pide(4,'/mias?desde=2026-12-17&c='+m.c,null,{ahora:MAN})).banco.map(q=>q.id),[15],'vuelve la suya corregida, no la de otro');
  const q=/'(SELECT DISTINCT id FROM dia_resp[^']*correcciones[^']*)'/.exec(fs.readFileSync(new URL('../servidor/src/dia.js',import.meta.url),'utf8'))[1];
  assert.match(sq.prepare('EXPLAIN QUERY PLAN '+q).all('p4','2026-12-17',0).map(x=>x.detail).join(),/LIST SUBQUERY/,'las correcciones se leen una vez, no una por respuesta (22/12: D1 cortó el servidor)');});

test('/dia/historia: una vez, solo días antes del 21/12 de semanas en las que ya estaba en el ranking',async()=>{
  const daily={[AYER]:{9:{id:1,a:1,t:1}},'2026-12-08':{9:{id:99,a:0,t:1}}};
  await pide(3,'/historia',{daily:{...daily,[AYER]:{...daily[AYER],10:{id:7,a:0,t:1}}}});   // la de las 10 no es la 7: fuera
  assert.deepEqual((await pide(3,'/mias')).banco.map(q=>q.id),[1]);
  assert.equal((await pide(3,'/historia',{daily:{[AYER]:{10:{id:2,a:0,t:1}}}})).ya,true,'solo una vez');
  await pide(2,'/historia',{daily});assert.deepEqual((await pide(2,'/mias')).banco,[],'sin semanas en el ranking (perfil nuevo): nada');});

test('cuenta nueva: su primer día, las 12 de bienvenida; al siguiente, las de todos',async()=>{
  const {BIENVENIDA:B}=await import('../servidor/src/dia.js');
  for(const n of [6,7,8,9])FB[`devices/u${n}`]={pid:'p'+n,key:'k'+n},FB[`perfiles/k${n}`]={pid:'p'+n,nombre:'N'+n};
  const L=JSON.parse(sq.prepare('SELECT ids FROM plan WHERE fecha=?').get(HOY).ids);
  assert.equal(new Set(B).size,12);for(const id of B)sq.prepare('INSERT OR REPLACE INTO preguntas VALUES (?,?)').run(id,JSON.stringify({...Q(id),te:['pág. 1',1],est:[84,14,2,347]}));
  assert.equal('nuevo' in await pide(6,''),false,'sin estreno, nada');
  const {nuevo}=await pide(6,'/estreno',{});assert.equal(nuevo.dia,HOY);assert.deepEqual(nuevo.ids,[...B.slice(0,4),...Array(8).fill(null)],'las cerradas no viajan');
  assert.equal(nuevo.banco.length,4);for(const q of nuevo.banco)for(const k of ['c','que','porque','ojo','rec','ta','fallo','est','cv'])assert.equal(k in q,false);
  assert.deepEqual((await pide(6,'')).nuevo,nuevo,'también en su otro dispositivo');assert.deepEqual((await pide(6,'/estreno',{})).nuevo,nuevo,'repetirlo no cambia nada');
  await pide(6,'/responder',{dia:HOY,hora:9,id:L[0],o:0},{est:409});   // aún con la de todos en pantalla
  await pide(6,'/responder',{dia:HOY,hora:13,o:0},{est:403});
  const r=await pide(6,'/responder',{dia:HOY,hora:9,id:B[0],o:B[0]%3});assert.equal(r.e.id,B[0]);assert.equal(r.sol.c,r.e.a);assert.deepEqual(r.sol.te,['pág. 1',1,1],'su texto del temario, abierto');
  const MAN=AHORA+864e5;sq.prepare('INSERT INTO plan VALUES (?,?)').run('2026-12-17',JSON.stringify(L));
  assert.equal('nuevo' in await pide(6,'',null,{ahora:MAN}),false);assert.deepEqual((await pide(6,'/mias',null,{ahora:MAN})).banco.map(q=>q.id),[B[0]]);
  assert.equal((await pide(6,'/responder',{dia:'2026-12-17',hora:9,o:0},{ahora:MAN})).e.id,L[0],'al día siguiente, la de todos');
  // Quien ya ha respondido no es nuevo.
  await pide(7,'/responder',{dia:HOY,hora:9,o:0});assert.equal((await pide(7,'/estreno',{})).nuevo,null);
  // En domingo, sin preguntas para todos, quien es nuevo tiene las suyas (27/12).
  const DOM=Date.UTC(2026,11,20,11),de=async t=>{const s=(await pide(8,'/resumen?m=2026-12-14',null,{ahora:Date.UTC(2026,11,21,t)})).st[B[0]]||{};return (s.o||0)+(s.x||0)+(s.b||0)},antesDom=await de(9),dom=await pide(8,'/estreno',{},{ahora:DOM});
  assert.equal(dom.nuevo.dia,'2026-12-20');assert.deepEqual(dom.nuevo.ids.slice(0,5),[...B.slice(0,4),null]);assert.equal((await pide(8,'/responder',{dia:'2026-12-20',hora:9,o:0},{ahora:DOM})).e.id,B[0]);assert.equal(await de(10),antesDom+1,'y cuenta en la semana que acaba ese domingo');
});

test('con cuenta y sin responder ninguna: las 12, el día que entre; respondida una, ya no; y no a quien las hizo sin cuenta otro día',async()=>{
  const {BIENVENIDA:B}=await import('../servidor/src/dia.js'),MAN=AHORA+864e5,PAS=MAN+864e5,D2='2026-12-17',D3='2026-12-18',L=sq.prepare('SELECT ids FROM plan WHERE fecha=?').get(HOY).ids;
  for(const f of [D2,D3])sq.prepare('INSERT OR REPLACE INTO plan VALUES (?,?)').run(f,L);
  for(const n of [20,21,22])FB[`devices/u${n}`]={pid:'p'+n,key:'k'+n},FB[`perfiles/k${n}`]={pid:'p'+n,nombre:'N'+n};
  await pide(20,'/estreno',{});const r=await pide(20,'/estreno',{dia:D2,resp:{}},{ahora:MAN});assert.equal(r.nuevo.dia,D2);assert.equal(r.nuevo.ids[0],B[0]);
  assert.equal((await pide(20,'/responder',{dia:D2,hora:9,o:0},{ahora:MAN})).e.id,B[0]);assert.equal((await pide(20,'/estreno',{dia:D2},{ahora:MAN})).nuevo.dia,D2,'el mismo día sigue con ellas');
  assert.equal((await pide(20,'/estreno',{dia:D3},{ahora:PAS})).nuevo,null,'al siguiente, las de todos');
  assert.equal((await pide(21,'/estreno',{dia:D3},{ahora:PAS})).nuevo.dia,D3,'cuenta de antes de que existieran');
  await pide(22,'/estreno',{dia:AYER,resp:{9:1}});assert.equal((await pide(22,'/estreno',{dia:D2},{ahora:MAN})).nuevo,null,'ya las conoce');
});

test('la pregunta suelta del Temario: entera y con su texto abierto, también en domingo y de madrugada, y no se repite en las de bienvenida',async()=>{
  const {GANCHO,BIENVENIDA:B}=await import('../servidor/src/demo.js');assert.equal(B.length,12);assert.ok(!B.includes(GANCHO));
  sq.prepare('INSERT OR REPLACE INTO preguntas SELECT ?, json_set(j, \'$.id\', ?) FROM preguntas WHERE id = ?').run(GANCHO,GANCHO,B[0]);
  for(const t of [Date.UTC(2026,11,20,3),Date.UTC(2026,11,21,3)]){const r=await srv.fetch(new Request('https://x/dia/gancho'),env,{},()=>t);assert.equal(r.status,200);const {q}=await r.json();assert.equal(q.id,GANCHO);assert.ok('c' in q&&q.te[2]===1)}});
test('sin cuenta: las de bienvenida ya abiertas, con su solución; al crear la cuenta, lo respondido hoy cuenta; lo de otro día, no',async()=>{
  const {BIENVENIDA:B}=await import('../servidor/src/dia.js'),suelta=async ahora=>(await srv.fetch(new Request('https://x/dia/invitado'),env,{},()=>ahora)).json();
  const {nuevo}=await suelta(AHORA);assert.deepEqual(nuevo.ids,[...B.slice(0,4),...Array(8).fill(null)]);assert.equal(nuevo.banco.length,4);assert.equal(nuevo.banco[0].c,nuevo.banco[0].id%3);assert.ok(nuevo.banco.every(q=>q.te[2]===1),'su texto del temario, abierto');
  assert.equal((await suelta(Date.UTC(2026,11,20,11))).nuevo.ids[0],B[0],'en domingo, también');
  for(const n of [10,11,12])FB[`devices/u${n}`]={pid:'p'+n,key:'k'+n},FB[`perfiles/k${n}`]={pid:'p'+n,nombre:'N'+n};
  sq.prepare("INSERT INTO demos VALUES ('i-u10','test',?)").run(HOY);sq.exec("INSERT INTO test_duelo VALUES ('i-u10','madrid','{}')");
  // Las 13:00 aún no ha salido y 7 no es una opción: no entran.
  const r=await pide(10,'/estreno',{dia:HOY,resp:{9:1,10:null,11:7,13:0,__proto__:1}});assert.equal(r.nuevo.dia,HOY);
  const suyas=n=>sq.prepare('SELECT hora, id, a FROM dia_resp WHERE pid=? ORDER BY hora').all('p'+n).map(x=>({...x}));
  assert.deepEqual(suyas(10),[{hora:9,id:B[0],a:1},{hora:10,id:B[1],a:null}]);assert.equal(sq.prepare("SELECT pid FROM demos WHERE que='test' AND pid LIKE '%10'").get().pid,'p10','en el Panel, la misma persona');assert.equal(sq.prepare('SELECT pid FROM test_duelo').get().pid,'p10','y sus fallos');
  await pide(10,'/estreno',{dia:HOY,resp:{12:1}});assert.equal(suyas(10).length,2,'una sola vez');
  assert.equal((await pide(10,'/responder',{dia:HOY,hora:9,o:0})).ya,true);assert.equal((await pide(10,'/responder',{dia:HOY,hora:11,id:B[2],o:0})).e.id,B[2],'sigue con las suyas');
  // Las hizo ayer y crea la cuenta hoy: no cuentan ni se repiten; hoy, las de todos.
  assert.equal((await pide(11,'/estreno',{dia:AYER,resp:{9:1}})).nuevo,null);assert.deepEqual(suyas(11),[]);
  assert.equal((await pide(11,'/responder',{dia:HOY,hora:9,o:0})).e.id,JSON.parse(sq.prepare('SELECT ids FROM plan WHERE fecha=?').get(HOY).ids)[0]);
  // Quien ya respondía no es nuevo: no se le mete nada.
  await pide(12,'/responder',{dia:HOY,hora:9,o:0});await pide(12,'/estreno',{dia:HOY,resp:{10:1}});assert.equal(suyas(12).length,1);
});

test('intervención de las 20:00: paso a paso, un fallo la cierra y la solución solo sale al contestar',async()=>{
  const {gzipSync}=await import('node:zlib'),z=x=>gzipSync(JSON.stringify(x)).toString('base64'),A20=Date.UTC(2026,11,16,19,30),id=800001;   // 20:30 en Madrid
  sq.prepare('INSERT OR REPLACE INTO preguntas VALUES (?,?)').run(id,JSON.stringify({id,t:'ACS',iv:1,fuera:'intervención',q:'I',o:['bien','mal'],c:0,porque:'LISTA',f:'F'}));
  sq.prepare('UPDATE plan SET ids = ? WHERE fecha = ?').run(JSON.stringify([13,14,15,16,17,18,19,20,21,22,23,id]),HOY);
  for(let n=0;n<16;n++)sq.prepare('INSERT INTO escenas VALUES (?,?,?)').run(id,n,z({v:'0 0 1 1',s:'E'+n}));
  sq.prepare('INSERT INTO escenas VALUES (?,16,?)').run(id,z([1,0,2,1].map((c,n)=>({a:'A'+n,o:['a','b','c'],c,x:['X0','X1','X2'],y:'Y'+n,f:'F'+n}))));
  const paso=(n,d,op)=>pide(n,'/paso',{dia:HOY,hora:20,id,...d},{ahora:A20,...op});
  const datos=await (await srv.fetch(new Request('https://x/datos'),env,{},()=>A20+3e5)).json();assert.equal('porque' in datos.banco.find(q=>q.id===id),false);
  await pide(4,'/responder',{dia:HOY,hora:20,o:0},{ahora:A20,est:409});await pide(4,'/comodin',{dia:HOY,hora:20,t:'esc'},{ahora:A20,est:409});
  await paso(4,{},{ahora:AHORA,est:403});await paso(4,{n:0,o:3},{est:400});
  let r=await paso(4,{});assert.deepEqual([r.sig.n,r.sig.a,r.sig.dib.s,'c' in r.sig,'hecha' in r],[0,'A0','E0',false,false]);
  r=await paso(4,{n:0,o:1});assert.deepEqual([r.hecha.c,r.hecha.dib.s,r.sig.n,r.sig.dib.s,r.e,r.bien],[1,'E2',1,'E4',undefined,[true]]);
  r=await paso(4,{n:0,o:2});assert.deepEqual([r.hecha.o,r.hecha.dib.s,r.sig.n,r.bien],[1,'E2',1,[true]],'si la respuesta se perdió, al repetir vale la guardada y se sigue');await paso(4,{n:2,o:2},{est:409});await pide(4,'/responder',{dia:HOY,hora:20,o:null},{ahora:A20,est:409});
  await paso(4,{n:1,o:0});r=await paso(4,{});assert.equal(r.sig.n,2,'se retoma donde iba');
  await paso(4,{n:2,o:2});r=await paso(4,{n:3,o:1});assert.deepEqual([r.e.a,r.e.id,r.sol.c,r.sol.porque,r.sig,r.bien],[0,id,0,'LISTA',undefined,[true,true,true,true]]);
  assert.equal((await paso(4,{})).ya,true);
  r=await paso(5,{n:0,o:0});assert.deepEqual([r.e.a,r.hecha.x[0],r.sig.n],[1,'X0',1],'el primer fallo ya cuenta, y se puede seguir');
  assert.equal((await pide(5,'',null,{ahora:A20})).e[20].a,1);
  for(const [n,o] of [[1,0],[2,2],[3,1]])r=await paso(5,{n,o});assert.equal(r.e.a,1);assert.deepEqual(r.bien,[false,true,true,true]);
  assert.equal((await pide(1,'/responder',{dia:HOY,hora:20,o:null},{ahora:A20})).e.a,null,'en blanco, sin empezar');
  assert.equal((await paso(1,{})).ya,true);
  // De bienvenida y sin cuenta: igual, sin guardar nada. Antes de las 20:00, no.
  const suelta=async(a,nueva,{t=A20,est=200,...m}={})=>{const s=await srv.fetch(new Request('https://x/dia/suelta',{method:'POST',body:JSON.stringify({dia:HOY,id,a,nueva,...m})}),env,{},()=>t);assert.equal(s.status,est);return s.json()},hay=()=>sq.prepare('SELECT (SELECT COUNT(*) FROM dia_pasos)+(SELECT COUNT(*) FROM dia_resp) n').get().n,habia=hay();
  await suelta([],false,{t:AHORA,est:409});await suelta([3],true,{est:400});await suelta([0,0,0,0,0],true,{est:400});await suelta([],false,{est:409,id:1});await suelta([],false,{est:409,dia:AYER});
  r=await suelta([],false);assert.deepEqual([r.sig.n,r.sig.dib.s,'c' in r.sig,'hecha' in r],[0,'E0',false,false]);
  r=await suelta([0],true);assert.deepEqual([r.hecha.c,r.hecha.dib.s,r.sig.n,r.bien,'e' in r],[1,'E1',1,[false],false]);
  r=await suelta([0,0,2,1],true);assert.deepEqual([r.e.a,r.sol.c,r.sig],[1,0,undefined]);assert.equal((await suelta([1,0,2,1],false)).e.a,0,'recargada al acabar, el resultado');assert.equal(hay(),habia);});

test('/desempate: solo con perfil; las de la semana, con el desempate abierto, y para practicar, las de una semana ya cerrada',async()=>{
  for(const [m,q] of [['2026-12-07','vieja'],['2026-12-14','nueva']])sq.prepare('INSERT INTO desempate (semana,j) VALUES (?,?)').run(m,JSON.stringify([{q}]));
  const p=async(prac,t,n=1)=>{const T=Date.UTC(2026,11,...t),r=await srv.fetch(new Request(`https://x/desempate?${prac?'practica=1&':''}yo=p1`,n?{headers:{authorization:'Bearer '+await sesion('u'+n,T)}}:{}),env,{},()=>T),j=await r.json();return r.ok?j.preguntas.map(x=>x.q):r.status;};
  assert.deepEqual(await p(0,[19,18,59]),[],'sábado 19:59: cerrado');assert.deepEqual(await p(0,[19,19,0]),['nueva'],'sábado 20:00');
  assert.deepEqual(await p(0,[21,7,59]),['nueva'],'lunes 8:59');assert.deepEqual(await p(0,[21,8,0]),[],'lunes 9:00: cerrado');
  assert.deepEqual(await p(1,[20,12,0]),['vieja'],'practicar no enseña las de la semana en juego');assert.deepEqual(await p(1,[21,7,0]),['vieja']);assert.deepEqual(await p(1,[21,8,0]),['nueva']);
  assert.deepEqual(await p(0,[26,19,0]),['nueva'],'sin las de su semana, las últimas que haya');
  for(const k of [0,1]){assert.ok(await p(k,[19,19,0],0)>=401,'sin sesión');assert.ok(await p(k,[19,19,0],2)>=401,'con la sesión de otra persona');}});
test('/fotos: cada uno guarda la suya, se piden las de quien haga falta y no caben cosas que no sean una foto pequeña',async()=>{
  const F='data:image/jpeg;base64,'+'A'.repeat(4000),p=async(n,b,yo='p'+n)=>{const r=await srv.fetch(new Request('https://x/fotos',{method:'POST',headers:{authorization:'Bearer '+await sesion('u'+n,AHORA)},body:JSON.stringify({yo,...b})}),env,{},()=>AHORA);return r.ok?r.json():r.status;};
  assert.deepEqual(await p(1,{f:F}),{ok:true});assert.deepEqual(await p(2,{pids:['p1','p2','nadie']}),{fotos:{p1:F}});
  for(const f of ['data:image/svg+xml;base64,AAAA','https://malo/x.png','data:image/png;base64,A) url(x',F+'A'.repeat(3000)])assert.equal(await p(1,{f}),400);
  assert.equal(await p(2,{f:''},'p1'),403,'con el perfil de otro');assert.equal(await p(2,{de:'p1',f:''}),403,'solo el administrador quita la de otro');assert.equal(await p(2,{de:'p1',f:F}),403);
  assert.equal(await p(2,{pids:Array(201).fill('x')}),400);assert.deepEqual(await p(1,{f:''}),{ok:true});assert.deepEqual(await p(2,{pids:['p1']}),{fotos:{p1:''}},'quitada, no «no se sabe»: la de antes no vuelve');});

test('víspera y día del Open: sin tirada ni preguntas para todos, pero quien es nuevo tiene las suyas',async()=>{
  const {BIENVENIDA:B}=await import('../servidor/src/dia.js'),suelta=async ahora=>(await srv.fetch(new Request('https://x/dia/invitado'),env,{},()=>ahora)).json();
  for(const d of [29,30]){const V=Date.UTC(2027,0,d,11);await pide(1,'/tirada',{},{ahora:V,est:403});const v=await suelta(V);assert.equal(v.nuevo.dia,'2027-01-'+d);assert.equal(v.nuevo.ids[0],B[0]);}});
