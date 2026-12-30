import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {webcrypto} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {descifrar,abrirPaquete,puntoEnGeom,puntoRotulo,indexar,crearTarjetas,aciertoMapa,tramos,trocear,
  contador,estadoVacio,siguiente,responder,disponible,claveEstado,resumen,rangoComarcas,compactar,expandir,fusionarEstados,colaFallos,masNuevas,entidad,enMapa,recorridoDe,tocarPaso,notaRecorrido,rumbo,crearSerie,tocarSerie,buscarEn,conAyuda,altitudEnOpciones,vecindad,loQueFallas,loDeHoy,crearLecciones,nivelRecorrido,etapas,barajar,notaExamen} from '../monkey/territorio-app.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;

// Paquete sintético con la misma forma que el real (el real va cifrado y no se lee en las pruebas).
const cuadro=(x,y,w=.1,h=.1)=>[[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]];
const pkg=()=>({schema:2,oposicion:'toledo',pendiente:[],
  comarcas:[{id:'com-a',nombre:'Comarca A',municipios:['mun-1','mun-2','mun-3']},{id:'com-b',nombre:'Comarca B',municipios:['mun-4']}],
  municipios:[{id:'mun-1',nombre:'Uno',comarca:'com-a',geom:cuadro(-4.0,39.8)},{id:'mun-2',nombre:'Dos',comarca:'com-a',geom:cuadro(-3.9,39.8)},
    {id:'mun-3',nombre:'Tres',comarca:'com-a',geom:cuadro(-3.8,39.8)},{id:'mun-4',nombre:'Cuatro',comarca:'com-b',geom:cuadro(-3.7,39.8)}],
  borde_comarcas:[],borde_provincia:[],
  rios:[{id:'rio-x',nombre:'Río X',corto:'X',margen:'principal',municipios:['mun-1','mun-2','mun-3','mun-4'],fuera:[],afluentes:[],afluentes_der:['Y'],afluentes_izq:[],embalses_txt:['E1'],nota:'Pasa por Dos.',geom:[[-4,39.85],[-3.6,39.85]]}],
  embalses:[{id:'emb-e1',nombre:'Embalse de E1',corto:'E1',rio:'rio-x',geom:cuadro(-3.95,39.82,.02,.02),centro:[-3.94,39.83]}],
  arroyos:[{id:'arr-x-a',nombre:'Arroyo A',destino:'rio-x',destino_txt:'X',tipo_destino:'rio',cara:'norte',municipios:['mun-1'],fuera:[],linda:[],nota:''}],
  lagunas:[{id:'lag-1',nombre:'Laguna Grande',municipio:'mun-2'},{id:'lag-2',nombre:'Laguna Chica',municipio:'mun-2'}],
  sierras:[{id:'sie-s',nombre:'Sierra S',municipios:['mun-3'],geom:cuadro(-3.79,39.81,.05,.05)}],sierras_sin_nombre:[],
  picos:[{id:'pic-a-1273',nombre:'Cumbre Alta',altitud:1273,sierra:'sie-s',municipios:['mun-3'],mnemo:'No FuMa',confundir:{con:'pic-b-1064',marca:'★'}},
         {id:'pic-b-1064',nombre:'Riscos de Palma',altitud:1064,sierra:'sie-s',municipios:['mun-3','mun-4'],mnemo:'SuCia',confundir:{con:'pic-a-1273',marca:'★'}}],
  carreteras:[{id:'via-a-9',nombre:'A-9',tipo:'autovia',sentido:'De oeste a este',recorrido:[{mun:'mun-1'},{mun:'mun-2',marca:true},{mun:'mun-4'}],fuera:[],geom:[[[-4,39.84],[-3.6,39.84]]],nudos:['nud-a-9-1']},
              {id:'via-n-9',nombre:'N-9',tipo:'nacional',sentido:'',recorrido:[{mun:'mun-2'},{mun:'mun-3'}],fuera:[],geom:[],nudos:[]}],
  nudos:[{id:'nud-a-9-1',via:'via-a-9',orden:1,enlace:['N-9'],municipios:['mun-2'],lugar:'Dos'}],
  puertos:[{id:'pue-p',nombre:'Puerto P',altitud:1023,municipio:'mun-1'}],
  examen:[{id:'exa-1',numero:1,pregunta:'¿Pregunta?',opciones:['a','b','c','d'],correcta:2,explicacion:'Porque c.',via:null}]
});

test('la geometría valida pulsaciones por los límites reales del polígono',()=>{
  const g=cuadro(-4,39.8);
  assert.equal(puntoEnGeom([-3.95,39.85],g),true);
  assert.equal(puntoEnGeom([-3.85,39.85],g),false,'cerca pero fuera no cuenta');
  const conHueco=[[cuadro(-4,39.8,.3,.3)[0][0],cuadro(-3.9,39.9,.1,.1)[0][0]]];
  assert.equal(puntoEnGeom([-3.85,39.95],conHueco),false,'un hueco (enclave) no pertenece al municipio');
  const p=puntoRotulo(g);assert.ok(puntoEnGeom(p,g),'el rótulo cae dentro');
});


test('los recorridos largos se parten en tramos ordenados por comarca, de 7 como mucho',()=>{
  const mc=new Map([['m1','A'],['m2','A'],['m3','B'],['m4','B'],['m5','C']]);
  const t=tramos([{mun:'m1'},{mun:'m2'},{mun:'m3'},{corte:true},{mun:'m4'},{mun:'m5'}],mc);
  assert.deepEqual(t.filter(x=>!x.corte).map(x=>[x.comarca,x.items.map(i=>i.n)]),[['A',[1,2]],['B',[3]],['B',[4]],['C',[5]]]);
  const largo=Array.from({length:20},(_,i)=>({mun:'m'+i}));const mc2=new Map(largo.map((x,i)=>[x.mun,i<16?'A':'B']));
  const p=trocear(largo,mc2);
  assert.ok(p.every(x=>x.items.length<=7),'ninguna tarjeta pasa de 7');
  assert.deepEqual(p.flatMap(x=>x.items.map(i=>i.n)),Array.from({length:20},(_,i)=>i+1),'se conserva el orden y no se pierde ninguno');
});

test('las tarjetas cubren todos los datos con identificadores estables y respuestas estructuradas',()=>{
  const P=pkg(),T=crearTarjetas(P),ids=T.map(t=>t.id);
  assert.equal(new Set(ids).size,ids.length,'sin identificadores repetidos');
  assert.deepEqual(crearTarjetas(pkg()).map(t=>t.id),ids,'los identificadores no cambian entre ejecuciones');
  for(const id of ['com-cuantas','com-loc:com-a','mun-loc:mun-1','rio-loc:rio-x','rio-afl:rio-x','rio-emb:rio-x','emb-loc:emb-e1','emb-rio:emb-e1',
    'sie-loc:sie-s','sie-pic:sie-s','pic-alt:pic-a-1273','pic-mun:pic-b-1064','pic-sie:pic-a-1273','pic-par:pic-a-1273','pue:pue-p','lag-mun:lag-1','mun-lag:mun-2',
    'arr-des:arr-x-a','via-loc:via-a-9','via-rec:via-a-9','via-nud:via-a-9','mun-via:mun-2','exa:exa-1'])assert.ok(ids.includes(id),'falta '+id);
  assert.ok(ids.some(id=>id.startsWith('rio-mun:rio-x')),'recorrido del río');
  // ninguna respuesta es una lista de nombres seguidos: van en bloques
  for(const t of T.filter(t=>t.modo!=='mapa')){assert.ok(Array.isArray(t.r)&&t.r.length,`${t.id} sin bloques`);assert.ok(!('respuesta' in t))}
  const ruta=T.find(t=>t.id.startsWith('rio-mun:')).r.find(b=>b.k==='ruta');assert.ok(ruta.items.every(x=>Number.isInteger(x.n)),'recorrido numerado');
  const alt=T.find(t=>t.id==='pic-alt:pic-a-1273').r[0];assert.equal(alt.k,'cifra');assert.equal(alt.regla,undefined,'sin reglas mnemotécnicas (10/12)');
  const sie=T.find(t=>t.id==='sie-pic:sie-s').r[0];assert.equal(sie.k,'tabla');assert.equal(sie.filas[0][1],'1273 m','de más alto a más bajo');
  const mv=T.find(t=>t.id==='mun-via:mun-2').r[0];assert.equal(mv.k,'grupos');assert.deepEqual(mv.grupos.map(g=>g.t),['Autovías y autopistas','Nacionales']);
  const ex=T.find(t=>t.id==='exa:exa-1');assert.equal(ex.modo,'test');assert.equal(ex.correcta,2);
});

test('las respuestas de mapa se aceptan solo en el elemento correcto',()=>{
  const T=crearTarjetas(pkg());
  const com=T.find(t=>t.id==='com-loc:com-a');assert.equal(aciertoMapa(com,'mun-2'),true,'cualquier municipio de la comarca');assert.equal(aciertoMapa(com,'mun-4'),false);
  const mun=T.find(t=>t.id==='mun-loc:mun-1');assert.equal(aciertoMapa(mun,'mun-1'),true);assert.equal(aciertoMapa(mun,'mun-2'),false);assert.equal(aciertoMapa(mun,null),false);
  const pic=T.find(t=>t.id==='pic-mun:pic-b-1064');assert.equal(aciertoMapa(pic,'mun-4'),true,'pico entre dos municipios: vale cualquiera');
  const rio=T.find(t=>t.id==='rio-loc:rio-x');assert.equal(rio.capa,'rio');assert.equal(aciertoMapa(rio,'rio-x'),true);
});

test('la ruta va de más a menos: primero comarcas, luego sus municipios, y los repasos vencidos primero',()=>{
  const T=crearTarjetas(pkg());let s=estadoVacio(),t0=Date.UTC(2026,11,9,9);
  const n1=siguiente(T,s,{ahora:t0});assert.equal(n1.tarjeta.nivel,1);assert.equal(n1.tipo,'nueva');
  assert.equal(disponible(T.find(t=>t.id==='mun-loc:mun-1'),s),false,'sin conocer la comarca no salen sus municipios');
  s=responder(s,'com-loc:com-a','good',t0);
  assert.equal(disponible(T.find(t=>t.id==='mun-loc:mun-1'),s),true);
  assert.equal(disponible(T.find(t=>t.id==='mun-loc:mun-4'),s),false,'la otra comarca aún no');
  assert.equal(rangoComarcas(s).get('com-a'),0);
  s=responder(s,'com-loc:com-a','again',t0+1000);
  assert.equal(disponible(T.find(t=>t.id==='mun-loc:mun-1'),s),false,'si se falla la comarca, se frena lo que depende de ella');
  // (9/12) Lo fallado no hace esperar: va a la cola de fallos, después de las nuevas, y no sale seguido de su hermana.
  const sig=siguiente(T,s,{ahora:t0+2000,excluir:'com-loc:com-a'});assert.equal(sig.tipo,'nueva');assert.notEqual(sig.tarjeta.id.split(':')[1],'com-a','la hermana (com-nom:com-a) no sale justo después');
  const cola=siguiente(T,s,{ahora:t0+2000,soloCola:true});assert.equal(cola.tipo,'cola');assert.equal(cola.tarjeta.id,'com-loc:com-a','la cola no espera los 15 minutos');
});

test('los repasos se guardan con el motor de Monkey y respetan el tope de nuevas',()=>{
  const T=crearTarjetas(pkg());let s=estadoVacio();const t0=Date.UTC(2026,11,9,9);
  s=responder(s,'com-nom:com-a','good',t0);
  const c=s.cartas['com-nom:com-a'];assert.equal(c.phase,'review');assert.equal(c.nominalInterval,1);assert.ok(c.fsrsS>0);assert.ok(c.dueAt>t0);assert.equal(c.totalResponses,1);
  assert.equal(s.nuevas.n,1);assert.equal(s.log.length,1);
  assert.equal(siguiente(T,s,{ahora:t0,limite:1}).tipo,'limite');
  const r=resumen(T,s,t0);assert.equal(r.vistas,1);assert.equal(r.total,T.length);
  assert.throws(()=>responder(s,'x','easy',t0),/Valoración no válida/,'no hay botón Fácil');
});

test('el progreso de Toledo se guarda aparte del de Madrid y por usuario',()=>{
  assert.equal(claveEstado('Pedro Prueba'),'bm-toledo-territorio-pedro_prueba');
  assert.notEqual(claveEstado('Ana'),claveEstado('Pedro Prueba'));
  assert.ok(!claveEstado('x').startsWith('bm-test-v1'),'no comparte la clave de Madrid');
});

test('10/12: el mapa va sin cifrar (sin contraseña); solo las preguntas tipo examen siguen cifradas',async()=>{
  const {abrirExamen,PAQUETE_URL,EXAMEN_URL}=await import('../monkey/territorio-app.js');
  const pk=JSON.parse(fs.readFileSync(PAQUETE_URL,'utf8'));assert.equal(pk.oposicion,'toledo');assert.equal(pk.municipios.length,204);
  assert.deepEqual(pk.examen,[],'las preguntas del temario no van en claro');assert.ok(pk.picos.every(p=>!('mnemo' in p)),'sin reglas mnemotécnicas');
  const enc=fs.readFileSync(EXAMEN_URL);assert.equal(enc.subarray(0,8).toString(),'Salted__','examen cifrado como el temario');
  assert.ok(!fs.existsSync('temario/toledo/territorio.json.enc'),'ya no hay paquete cifrado del mapa');
  const tmp=fs.mkdtempSync('/tmp/terr-');fs.writeFileSync(tmp+'/e.json',JSON.stringify({oposicion:'toledo',examen:[{id:'q1'}]}));
  execFileSync('openssl',['enc','-aes-256-cbc','-pbkdf2','-iter','200000','-salt','-pass','pass:prueba','-in',tmp+'/e.json','-out',tmp+'/e.enc']);
  const buf=fs.readFileSync(tmp+'/e.enc'),ab=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length);
  assert.equal((await abrirExamen(ab,'prueba'))[0].id,'q1');await assert.rejects(abrirExamen(ab,'otra'),/clave/);
  fs.rmSync(tmp,{recursive:true,force:true});
});

test('el índice relaciona cada municipio con todo lo que pasa por él',()=>{
  const ix=indexar(pkg()),rel=ix.enMun.get('mun-2');
  for(const id of ['rio-x','lag-1','lag-2','via-a-9','via-n-9','nud-a-9-1'])assert.ok(rel.includes(id),'falta '+id);
  assert.ok(ix.enMun.get('mun-1').includes('pue-p'));
});

test('sincronización: compactar y expandir conservan el progreso', ()=>{
  const s={v:1,cartas:{a:{id:'a',phase:'review',lastAnsweredAt:10,recentHistory:[1,2,3,4,5,6,7],extra:'fuera'}},log:[{id:'a',t:10,g:'good'}],nuevas:{dia:'2026-12-09',n:3},config:{nuevas:10,t:5}};
  const r=expandir(compactar(s));
  assert.equal(r.cartas.a.phase,'review');assert.equal(r.cartas.a.recentHistory.length,5);assert.equal(r.cartas.a.extra,undefined);
  assert.deepEqual(r.nuevas,{dia:'2026-12-09',n:3});assert.equal(r.config.nuevas,10);
  assert.equal(expandir('no es json'),null);assert.equal(expandir('{"v":2,"c":{}}'),null);
});

test('sincronización: al fusionar gana la respuesta más reciente de cada tarjeta', ()=>{
  const a={v:1,cartas:{x:{id:'x',lastAnsweredAt:100,phase:'review'},y:{id:'y',lastAnsweredAt:50}},log:[{id:'x',t:100},{id:'y',t:50}],nuevas:{dia:'2026-12-09',n:2},config:{nuevas:10,t:1}};
  const b={v:1,cartas:{x:{id:'x',lastAnsweredAt:90,phase:'learning'},z:{id:'z',lastAnsweredAt:70}},log:[{id:'x',t:90},{id:'y',t:50},{id:'z',t:70}],nuevas:{dia:'2026-12-09',n:5},config:{nuevas:20,t:9}};
  const f=fusionarEstados(a,b);
  assert.equal(f.cartas.x.phase,'review');assert.ok(f.cartas.y&&f.cartas.z);
  assert.equal(f.log.length,4,'el historial se une sin repetir');assert.deepEqual(f.log.map(e=>e.t),[50,70,90,100]);
  assert.equal(f.nuevas.n,5);assert.equal(f.config.nuevas,20);
  const g=fusionarEstados({...a,nuevas:{dia:'2026-12-10',n:1}},b);assert.deepEqual(g.nuevas,{dia:'2026-12-10',n:1},'el día más reciente manda');
  assert.equal(fusionarEstados(a,null),a);
});

test('cola de fallos: de peor a mejor, y se llega a ella al acabar las nuevas', ()=>{
  const T=crearTarjetas(pkg());let s=estadoVacio();const t0=Date.UTC(2026,11,9,9);
  s=responder(s,'com-loc:com-a','again',t0);s=responder(s,'com-loc:com-b','again',t0+1000);s=responder(s,'com-loc:com-b','again',t0+2000);
  const q=colaFallos(T,s,t0+3000);assert.deepEqual(q.map(t=>t.id),['com-loc:com-b','com-loc:com-a'],'primero la que más veces has fallado hoy');
  const r=siguiente(T,s,{ahora:t0+3000,limite:0});assert.equal(r.tipo,'cola','sin nuevas, sale la cola');assert.equal(r.tarjeta.id,'com-loc:com-b');
  s=responder(s,'com-loc:com-b','good',t0+4000);assert.ok(!colaFallos(T,s,t0+5000).some(t=>t.id==='com-loc:com-b'),'acertada, sale de la cola');
});

test('al acabar las nuevas del día se puede seguir con más', ()=>{
  const T=crearTarjetas(pkg());let s=estadoVacio();const t0=Date.UTC(2026,11,9,9);
  s=responder(s,'com-cuantas:toledo','good',t0);
  assert.equal(siguiente(T,s,{ahora:t0+1000,limite:1}).tipo,'limite');
  s=masNuevas(s,5,t0+1000);const r=siguiente(T,s,{ahora:t0+2000,limite:1});assert.equal(r.tipo,'nueva');
  s=responder(s,r.tarjeta.id,'good',t0+3000);assert.equal(s.nuevas.extra,5,'las extra se conservan al responder');
  assert.equal(entidad('com-loc:com-a'),'com-a');
});

test('9/12 noche: comarcas con capa propia, sin pantalla de elegir en Toledo y sin la sección de la regla',()=>{
  const T=crearTarjetas(pkg());const com=T.find(t=>t.id==='com-loc:com-a');assert.equal(com.capa,'comarca');
  const js=fs.readFileSync(new URL('../monkey/territorio-app.js',import.meta.url),'utf8');
  assert.ok(!js.includes('Regla mnemotécnica de las altitudes'),'sin la sección de la regla en Esquemas');
  assert.ok(js.includes('EXAMEN_URL'),'el mapa sin cifrar y el examen aparte (10/12)');
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.ok(!html.includes('Elige una herramienta'),'Toledo entra directo en Territorio');
  assert.ok(html.includes("inicio:'#toledo/territorio'"));
});

test('3 tarjetas nuevas de altitud al día, repartidas y desde el principio',async()=>{
  const {siguiente,responder,disponible,esAltitud,ALTITUD_DIA,marcarVista}=await import('../monkey/territorio-app.js');
  assert.equal(ALTITUD_DIA,3);
  const P=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8')),T=crearTarjetas(P),L=crearLecciones(P,T);
  assert.ok(T.filter(esAltitud).every(t=>disponible(t,{cartas:{}})),'disponibles desde el principio');
  let S=estadoVacio();const sitios=[];
  for(let n=0,v=0;n<20&&v<200;v++){const r=siguiente(T,S,{limite:20,lecciones:L});if(r.tipo==='mira'){S=marcarVista(S,r.leccion.id);continue}if(!r.tarjeta)break;if(r.tipo==='nueva'){n++;if(esAltitud(r.tarjeta))sitios.push(n)}S=responder(S,r.tarjeta.id,'good')}
  assert.equal(sitios.length,3);assert.ok(sitios[0]>1&&sitios[1]-sitios[0]>2&&sitios[2]-sitios[1]>2,sitios.join());
});

test('10/12: ruta por bloques: todas las tarjetas en un bloque, «mira» antes de cada uno y el siguiente solo al acertar',async()=>{
  const m=await import('../monkey/territorio-app.js');
  const T=crearTarjetas(pkg()),L=m.crearLecciones(pkg(),T);
  const en=L.flatMap(l=>l.tarjetas);assert.equal(new Set(en).size,en.length,'cada tarjeta en un solo bloque');
  assert.deepEqual(T.filter(t=>!m.esAltitud(t)&&(m.TERR_EXAMEN||!t.examen)&&!en.includes(t.id)).map(t=>t.id),[],'ninguna se queda fuera');
  assert.ok(L.filter(l=>l.mira.tipo==='mun').every(l=>l.tarjetas.length<=5),'bloques de 5 municipios como mucho');
  let S={v:1,cartas:{},log:[]};
  let r=m.siguiente(T,S,{limite:50,lecciones:L});assert.equal(r.tipo,'mira','primero se mira el bloque');assert.equal(r.leccion.id,L[0].id);
  S=m.marcarVista(S,L[0].id);r=m.siguiente(T,S,{limite:50,lecciones:L});assert.ok(L[0].tarjetas.includes(r.tarjeta.id),'luego salen sus tarjetas');
  // se falla una: el bloque siguiente no aparece hasta acertarla
  const [primera,...resto]=L[0].tarjetas;S=m.responder(S,primera,'again');for(const id of resto)S=m.responder(S,id,'good');
  r=m.siguiente(T,S,{limite:50,lecciones:L});assert.equal(r.tarjeta?.id,primera,'antes del bloque siguiente, la fallada');
  S=m.responder(S,primera,'good');r=m.siguiente(T,S,{limite:50,lecciones:L});
  assert.equal(m.leccionHecha(L[0],S),true);if(L[1])assert.ok(r.tipo==='mira'&&r.leccion.id===L[1].id||m.esAltitud(r.tarjeta),'ya sale el siguiente');
  // los bloques vistos viajan con la sincronización
  const S2=m.expandir(m.compactar(S));assert.ok(S2.lp[L[0].id]);
  assert.ok(m.fusionarEstados({v:1,cartas:{},log:[],lp:{a:1}},{v:1,cartas:{},log:[],lp:{b:2}}).lp.b===2);
});

test('10/12: reiniciar el progreso borra también lo que llegue de otros dispositivos',async()=>{
  const m=await import('../monkey/territorio-app.js');
  const T=crearTarjetas(pkg()),t0=Date.now()-864e5;
  let viejo={v:1,cartas:{},log:[]};viejo=m.responder(viejo,T[0].id,'good',t0);viejo=m.marcarVista(viejo,'L-com-1',t0);
  const nuevo=m.reiniciarEstado(viejo,t0+1000);
  const f=m.fusionarEstados(viejo,nuevo);assert.deepEqual(Object.keys(f.cartas),[],'lo de antes del reinicio no vuelve');assert.ok(!f.lp?.['L-com-1']);
  let despues=m.responder(nuevo,T[1].id,'good',t0+2000);
  const g=m.fusionarEstados(m.expandir(m.compactar(viejo)),m.expandir(m.compactar(despues)));assert.deepEqual(Object.keys(g.cartas),[T[1].id],'lo de después sí se queda');assert.equal(g.reinicio,t0+1000);
});

// 11/12: el almacén de Territorio se prueba con destinos de nube falsos (antes solo se podía buscar texto en el código).
function relojFalso(){let t=1e12,id=0;const cola=new Map();return {ahora:()=>t,esperar:(f,ms)=>{cola.set(++id,{f,at:t+ms});return id},cancelar:i=>cola.delete(i),
  avanzar:async ms=>{t+=ms;for(const [i,x] of [...cola])if(x.at<=t){cola.delete(i);x.f()}await new Promise(r=>setTimeout(r,0))},pendientes:()=>cola.size}}
function nubeFalsa(inicial=null){let doc=inicial;const oyentes=new Set();return {escritos:0,leer:async()=>doc,escribir:async function(d){doc=d;this.escritos++;oyentes.forEach(f=>f(d))},
  escuchar:fn=>{oyentes.add(fn);return ()=>oyentes.delete(fn)},get doc(){return doc}}}

test('11/12: almacén · lo que llega de otro dispositivo se lee y se fusiona (la causa del fallo del 10/12)',async()=>{
  const m=await import('../monkey/territorio-app.js');const T=crearTarjetas(pkg());
  const otro=m.responder(m.estadoVacio(),T[0].id,'good',Date.now()-1000);
  const nube=nubeFalsa({e:m.compactar(otro),t:1});let cambios=0;
  const A=m.crearAlmacen({estado:m.estadoVacio(),nube,alCambiar:()=>cambios++,reloj:relojFalso()});
  await A.leerNube();
  assert.deepEqual(Object.keys(A.estado().cartas),[T[0].id]);assert.equal(cambios,1);assert.equal(A.infoNube().estado,'ok');
});

test('11/12: almacén · cada cambio se guarda en el dispositivo y se sube a los 8 s, agrupando',async()=>{
  const m=await import('../monkey/territorio-app.js');const T=crearTarjetas(pkg());
  const nube=nubeFalsa(),reloj=relojFalso();const guardados=[];
  const A=m.crearAlmacen({estado:m.estadoVacio(),nube,guardar:s=>guardados.push(s),reloj});
  A.cambiar(s=>m.responder(s,T[0].id,'good'));A.cambiar(s=>m.responder(s,T[1].id,'again'));
  assert.equal(guardados.length,2);assert.equal(nube.escritos,0);
  await reloj.avanzar(m.ESPERA_SUBIDA-1);assert.equal(nube.escritos,0);
  await reloj.avanzar(1);assert.equal(nube.escritos,1,'dos respuestas, una sola subida');
  assert.deepEqual(Object.keys(m.expandir(nube.doc.e).cartas).sort(),[T[0].id,T[1].id].sort());
});

test('11/12: almacén · reiniciar sube ya y gana a lo viejo que vuelva de otro dispositivo',async()=>{
  const m=await import('../monkey/territorio-app.js');const T=crearTarjetas(pkg());
  const viejo=m.responder(m.estadoVacio(),T[0].id,'good',Date.now()-5000);
  const nube=nubeFalsa(),reloj=relojFalso();
  const A=m.crearAlmacen({estado:viejo,nube,reloj});
  await A.cambiar(s=>m.reiniciarEstado(s),{subir:'ya'});
  assert.equal(nube.escritos,1);assert.deepEqual(Object.keys(A.estado().cartas),[]);
  A.escucharNube();await nube.escribir({e:m.compactar(viejo),t:2});
  assert.deepEqual(Object.keys(A.estado().cartas),[],'lo de antes del reinicio no vuelve');
  A.dejarDeEscuchar();
});

test('11/12: almacén · sin nube guarda en el dispositivo y lo dice; con error lo cuenta',async()=>{
  const m=await import('../monkey/territorio-app.js');
  const A=m.crearAlmacen({estado:m.estadoVacio(),reloj:relojFalso()});
  await A.leerNube();assert.equal(A.infoNube().hay,false);
  const mala={leer:async()=>{throw new Error('sin conexión')},escribir:async()=>{throw new Error('sin conexión')}};
  const B=m.crearAlmacen({estado:m.estadoVacio(),nube:mala,reloj:relojFalso()});
  await B.leerNube();assert.equal(B.infoNube().estado,'error');assert.equal(B.infoNube().error,'sin conexión');
});

test('25/12: sin «¿a qué comarca pertenece…?»: lo que hubiera guardado de esas tarjetas no estorba',()=>{
  const T=crearTarjetas(pkg()),ayer=Date.now()-864e5;assert.ok(!T.some(t=>t.id.startsWith('mun-com:')));
  const s={v:1,log:[],cartas:{'mun-com:mun-1':{id:'mun-com:mun-1',phase:'review',lastGrade:'again',dueAt:ayer,lastAnsweredAt:ayer}}};
  assert.equal(contador(T,s).repasos,0);assert.ok(!siguiente(T,s).tarjeta?.id.startsWith('mun-com:'));
});

// ---------- 25/12: contestar en el mapa, recorridos, series y buscador ----------
test('una pregunta con una sola respuesta que está en el mapa se contesta tocándola',()=>{
  const P=pkg(),T=crearTarjetas(P),by=indexar(P).by,t=id=>T.find(x=>x.id===id);
const c=enMapa(t('pic-alt:pic-a-1273'),by);assert.equal(c.modo,'pregunta');
  const r=enMapa(t('emb-rio:emb-e1'),by);assert.equal(r.capa,'rio');assert.deepEqual(r.ok,['rio-x']);
  assert.equal(enMapa(t('emb-rio:emb-e1'),by,()=>false).modo,'pregunta','sin trazado se queda como estaba');
  assert.equal(enMapa(t('pic-alt:pic-a-1273'),by).modo,'pregunta');assert.equal(t('emb-rio:emb-e1').modo,'pregunta','la tarjeta original no se toca');
});
test('un recorrido se toca en orden; al segundo fallo en un paso se enseña y se sigue',()=>{
  const T=crearTarjetas(pkg()),r=recorridoDe(T.find(t=>t.id.startsWith('rio-mun:')));assert.equal(r.orden,true);assert.equal(r.ids[0],'mun-1');
  assert.equal(recorridoDe(T.find(t=>t.id==='rio-emb:rio-x')),null);
  let p={orden:true,ids:['a','b','c'],i:0,intento:0,fallos:0},q;
  ({r:p,que:q}=tocarPaso(p,'a'));assert.equal(q,'bien');
  ({r:p,que:q}=tocarPaso(p,'c'));assert.equal(q,'despues');assert.equal(p.i,1);
  ({r:p,que:q}=tocarPaso(p,'a'));assert.equal(q,'antes','lo ya dicho no cuenta como fallo');assert.equal(p.i,1);
  ({r:p,que:q}=tocarPaso(p,'c'));assert.equal(q,'enseña');assert.equal(p.i,2);assert.equal(p.fallos,1,'dos toques malos en un paso son un fallo');
  ({r:p,que:q}=tocarPaso(p,'z'));assert.equal(q,'mal');({r:p,que:q}=tocarPaso(p,'c'));assert.equal(q,'bien');assert.equal(p.i,3);
  assert.deepEqual([0,1,2].map(notaRecorrido),['good','hard','again']);
});
test('las series piden cada elemento una vez y separan lo fallado',()=>{
  let s=crearSerie(['a','b','c'],()=>0);assert.deepEqual([...s.cola].sort(),['a','b','c']);const [x,y,z]=s.cola;
  s=tocarSerie(s,true);s=tocarSerie(s,false);assert.equal(s.cola[0],y,'no se pasa sin acertar');s=tocarSerie(s,true);s=tocarSerie(s,true);
  assert.deepEqual(s.limpias,[x,z]);assert.deepEqual(s.falladas,[y]);assert.equal(s.cola.length,0);assert.equal(tocarSerie(s,true),s);
});
test('el rumbo y el buscador',()=>{
  assert.equal(rumbo([-4,39.8],[-4,40]),'22 km al norte');assert.match(rumbo([-4,39.8],[-4.2,39.8]),/^17 km al oeste$/);assert.equal(rumbo([-4,39.8],[-4,39.8]),'');
  const todas=[...indexar(pkg()).by.values()];assert.equal(buscarEn(todas,'rio x')[0].id,'rio-x','sin tildes ni mayúsculas');
  assert.equal(buscarEn(todas,'chica')[0].id,'lag-2');assert.deepEqual(buscarEn(todas,'  '),[]);assert.ok(!buscarEn(todas,'n-9').some(e=>e.cat==='nudo'));
});
test('en el paquete real todo lo que se pide señalar se puede señalar',()=>{
  const P=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8')),by=indexar(P).by;
  const hay=id=>{const e=by.get(id);return e.cat==='comarca'||e.cat==='municipio'||(e.cat==='embalse'?e.centro?.length===2:e.geom?.length>0)};
  for(const t of crearTarjetas(P).map(t=>enMapa(t,by,hay)))if(t.modo==='mapa')assert.ok(t.ok.length&&t.ok.every(hay),t.id);
});

// ---------- 25/12, segunda parte: con ayuda y luego de memoria, conjuntos, vecinos y lo que se confunde ----------
const REAL=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8'));
test('un conjunto se toca en cualquier orden; un arroyo, primero adónde va',()=>{
  let r={ids:['a','b','c'],orden:false,i:0,intento:0,fallos:0},q;
  ({r,que:q}=tocarPaso(r,'c'));assert.equal(q,'bien');({r,que:q}=tocarPaso(r,'c'));assert.equal(q,'antes');assert.equal(r.fallos,0);
  ({r,que:q}=tocarPaso(r,'z'));({r,que:q}=tocarPaso(r,'a'));({r,que:q}=tocarPaso(r,'b'));assert.equal(r.i,3);assert.equal(r.fallos,1);
  const by=indexar(REAL).by,T=crearTarjetas(REAL),arr=T.filter(t=>t.id.startsWith('arr-des:'));
  for(const t of arr){const rec=recorridoDe(t),m=enMapa(t,by);assert.ok(rec||m.modo==='mapa',t.id);const d=by.get(rec?rec.ids[0]:m.ok[0]);assert.ok(d.cat==='rio'||d.cat==='embalse',t.id)}
  for(const t of T.filter(t=>t.id.startsWith('mun-via:'))){const rec=recorridoDe(t);assert.equal(rec.orden,false);assert.ok(rec.ids.every(id=>by.get(id).cat==='carretera'))}
});
test('altitud con ayuda: cuatro cifras distintas de picos reales y una sola buena; después, de memoria',()=>{
  const by=indexar(REAL).by;
  for(const t of crearTarjetas(REAL).filter(t=>t.id.startsWith('pic-alt:'))){const o=altitudEnOpciones(t,by,REAL.picos);assert.equal(new Set(o.opciones).size,4,t.id);assert.equal(o.opciones[o.correcta],`${by.get(t.ent).altitud} m`);assert.equal(o.id,t.id)}
  assert.equal(conAyuda(undefined),true);assert.equal(conAyuda({phase:'review',lastGrade:'good',nominalInterval:2}),true);assert.equal(conAyuda({phase:'review',lastGrade:'good',nominalInterval:3}),false);assert.equal(conAyuda({phase:'review',lastGrade:'again',nominalInterval:8}),true);
});
test('vecinos: es mutuo y todos los municipios tienen alguno',()=>{
  const V=vecindad(REAL),id=n=>REAL.municipios.find(m=>m.nombre===n).id;for(const [a,l] of V){assert.ok(l.length,a);for(const b of l)assert.ok(V.get(b).includes(a))}
  assert.ok(V.get(id('Maqueda')).includes(id('Quismondo')));assert.ok(!V.get(id('Maqueda')).includes(id('Ocaña')));
});
test('lo que más fallas: con lo que se toca por error detrás; el historial lo guarda y viaja a la nube',()=>{
  const by=indexar(REAL).by,[a,b,c]=REAL.municipios.map(m=>m.id),t0=Date.parse('2026-12-25T10:00:00+01:00');let s=estadoVacio();
  s=responder(s,'mun-loc:'+a,'again',t0,{},b);s=responder(s,'mun-loc:'+c,'good',t0+1e3);
  assert.deepEqual(loQueFallas(s,by),[a,b]);assert.deepEqual(loDeHoy(s,by,t0+2e3),[a,c]);assert.deepEqual(loDeHoy(s,by,t0+864e5),[]);
  assert.deepEqual(loQueFallas(expandir(compactar(s)),by),[a,b]);assert.equal('x' in s.log[1],false);
});
test('si solo queda la que se acaba de fallar, vuelve a salir: no dice «Al día»',()=>{
  const P=pkg(),T=crearTarjetas(P),L=crearLecciones(P,T),t0=Date.now();let s=estadoVacio();
  for(const t of T)s=responder(s,t.id,'good',t0-864e5*3);for(const id in s.cartas)s.cartas[id]={...s.cartas[id],dueAt:t0+9e8};
  s=responder(s,'com-loc:'+P.comarcas[0].id,'again',t0);const r=siguiente(T,s,{ahora:t0,lecciones:L,excluir:'com-loc:'+P.comarcas[0].id});
  assert.equal(r.tipo,'cola');assert.equal(r.tarjeta.id,'com-loc:'+P.comarcas[0].id);
});
test('un recorrido largo va por etapas de 3 a 5, y sube de nivel con su plazo',()=>{
  const mc=indexar(REAL).munCom,largos=[...REAL.rios.map(r=>r.municipios.map(mun=>({mun}))),...REAL.carreteras.map(v=>(v.recorrido||[]).filter(x=>x.mun))].filter(x=>x.length>4);assert.ok(largos.length>10);
  for(const l of largos){const E=etapas(l,mc);assert.deepEqual(E.flat(),l,'ni falta ni se repite ninguno');for(const e of E)assert.ok(e.length>=3&&e.length<=5,String(e.length))}
  const c=n=>({phase:'review',lastGrade:'good',nominalInterval:n});assert.deepEqual([undefined,c(2),c(3),c(7),c(8),{...c(16),lastGrade:'again'}].map(nivelRecorrido),[1,1,2,2,3,1]);
  let r={ids:['a','b'],orden:true,cad:true,i:1,intento:0,fallos:0},q;({r,que:q}=tocarPaso(r,'z'));({r,que:q}=tocarPaso(r,'y'));assert.equal(q,'mal','en cadena se sigue hasta acertar');assert.equal(r.fallos,1);({r,que:q}=tocarPaso(r,'b'));assert.equal(r.i,2);
});

// 25/12, tercera vuelta
test('un municipio nuevo se busca en su comarca; con 3 días de plazo, en toda la provincia',async()=>{
  const {comarcaAyuda,conAyuda}=await import('../monkey/territorio-app.js');const P=JSON.parse(await (await import('node:fs/promises')).readFile('temario/toledo/territorio.json','utf8'));
  const by=indexar(P).by,T=crearTarjetas(P),t=T.find(t=>t.id.startsWith('mun-loc:')&&t.comarcas[0]==='com-la-jara'),una=T.find(t=>t.id.startsWith('mun-loc:')&&t.comarcas[0]==='com-talavera');
  assert.equal(comarcaAyuda(t,by,conAyuda(null)),'com-la-jara');assert.equal(comarcaAyuda(t,by,conAyuda({phase:'review',lastGrade:'good',nominalInterval:3})),null);
  assert.equal(comarcaAyuda(una,by,true),null,'una comarca de un solo municipio daría la respuesta');
  assert.equal(comarcaAyuda(T.find(t=>t.id.startsWith('com-loc:')),by,true),null);
});
test('los nombres ayudan: el apellido dice la comarca, con los que se salen; y los parecidos existen',async()=>{
  const {apellidos,PARECIDOS,crearLecciones}=await import('../monkey/territorio-app.js');const P=JSON.parse(await (await import('node:fs/promises')).readFile('temario/toledo/territorio.json','utf8'));
  const A=apellidos(P),nom=new Map(P.municipios.map(m=>[m.id,m.nombre])),de=a=>A.find(x=>x.a===a);
  assert.equal(de('de la Jara').com,'com-la-jara');assert.deepEqual(de('de la Jara').fuera,[]);
  assert.deepEqual(de('de los Montes').fuera.map(x=>nom.get(x)),['San Pablo de los Montes']);assert.equal(de('de Toledo'),undefined,'mitad y mitad no enseña nada');
  const hay=new Set(nom.values());for(const n of PARECIDOS.flat())assert.ok(hay.has(n),n);
  const T=crearTarjetas(P),L=crearLecciones(P,T);assert.ok(L.every(l=>l.tarjetas.length<=12),'ningún bloque de más de 12');assert.equal(new Set(L.map(l=>l.id)).size,L.length);
  assert.ok(T.every(t=>!/tramo|municipios pasa/.test(t.pregunta)));
});
test('los repasos se mezclan: no dos seguidos del mismo tipo si hay de otro',()=>{
  const c=(id,d)=>({id,phase:'review',lastGrade:'good',nominalInterval:9,dueKind:'long',dueAt:d,lastAnsweredAt:1}),t=id=>({id,nivel:1,comarcas:[]});
  const T=['mun-loc:a','mun-loc:b','rio-loc:c'].map(t),s={v:1,log:[],cartas:Object.fromEntries(T.map((x,i)=>[x.id,c(x.id,i+1)]))};
  assert.equal(siguiente(T,s,{excluir:'mun-loc:a'}).tarjeta.id,'rio-loc:c');assert.equal(siguiente(T.slice(0,2),s,{excluir:'mun-loc:a'}).tarjeta.id,'mun-loc:b');
});

// 25/12, cuarta vuelta
test('examen: preguntas de lo ya visto, con cuatro opciones distintas y una sola buena',async()=>{
  const {crearExamen,entidad}=await import('../monkey/territorio-app.js');const P=JSON.parse(await (await import('node:fs/promises')).readFile('temario/toledo/territorio.json','utf8'));
  const {by,enMun}=indexar(P),de=new Map(P.municipios.map(m=>[m.nombre,m])),todo=new Set(crearTarjetas(P).map(t=>entidad(t.id)));let s=1;const azar=()=>(s=s*16807%2147483647)/2147483647;const tipos=new Set();
  for(let k=0;k<60;k++){const E=crearExamen(P,todo,20,azar);assert.equal(E.length,20);assert.equal(new Set(E.map(x=>x.id)).size,20);
    for(const x of E){const e=by.get(x.id),bien=x.ops[x.ok];tipos.add(x.q.split(' ').slice(0,3).join(' '));assert.equal(new Set(x.ops).size,4,x.q);
      if(/no pasa/.test(x.q))for(const o of x.ops)assert.equal((enMun.get(de.get(o).id)||[]).includes(x.id),o!==bien,x.q+' '+o);
      else if(/término/.test(x.q))assert.deepEqual(e.municipios,[de.get(bien).id]);
      else if(/^con:/.test(x.cartas[0]))assert.equal(bien,P.consorcio.preguntas.find(q=>q.id===x.id).ops[0]);
      else if(/a qué parque|A qué parque/.test(x.q))assert.ok(P.parques.find(p=>p.nombre===bien).municipios.includes(x.id),x.q);
      else if(/está (el embalse|la presa)/i.test(x.q)&&/municipio/.test(x.q))assert.equal(bien,by.get(e.municipio).nombre);
      else if(/altitud/.test(x.q))assert.equal(bien,e.altitud+' m');
      else assert.equal(bien,by.get(e.cat==='municipio'?e.comarca:e.cat==='embalse'?e.rio:e.cat==='pico'?e.sierra:e.cat==='laguna'?e.municipio:e.destino).nombre,x.q)}}
  assert.ok(tipos.size>=7);
  const pocos=new Set(P.municipios.slice(0,30).map(m=>m.id));assert.ok(crearExamen(P,pocos,20,azar).every(x=>pocos.has(x.id)),'solo de lo visto');
});
test('al acertar, el aviso recuerda otro dato de lo mismo',async()=>{
  const {datoDe}=await import('../monkey/territorio-app.js');const P=JSON.parse(await (await import('node:fs/promises')).readFile('temario/toledo/territorio.json','utf8'));
  const by=indexar(P).by,d=id=>datoDe(crearTarjetas(P).find(t=>t.id===id),by);
  assert.equal(d('rio-loc:rio-alberche'),'Afluente del Tajo por la derecha');assert.equal(d('mun-loc:'+P.municipios.find(m=>m.nombre==='Yuncos').id),'La Sagra');assert.match(d(crearTarjetas(P).find(t=>t.id.startsWith('pic-mun:')&&by.get(t.ent).sierra).id),/ · \d+ m$/);
});

// 25/12, quinta vuelta
test('un río que solo pasa por un municipio se contesta tocándolo',async()=>{
  const P=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8')),by=indexar(P).by,T=crearTarjetas(P).filter(t=>/^(rio-mun|via-rec):/.test(t.id)&&t.r[0].items.length===1);
  assert.ok(T.length);for(const t of T){const m=enMapa(t,by);assert.equal(m.modo,'mapa');assert.deepEqual(m.ok,[t.r[0].items[0].mun]);assert.match(t.pregunta,/por qué municipio pasa/)}
});

// 25/12, sexta vuelta
test('cada pregunta del examen lleva la tarjeta que pregunta lo mismo, para que lo fallado vuelva',async()=>{
  const {crearExamen}=await import('../monkey/territorio-app.js');const P=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8')),T=crearTarjetas(P),ids=new Set(T.map(t=>t.id));let s=3;const azar=()=>(s=s*16807%2147483647)/2147483647;
  for(let k=0;k<40;k++)for(const x of crearExamen(P,new Set(T.map(t=>entidad(t.id))),20,azar))assert.ok(x.cartas.some(c=>ids.has(c)),x.q);
});
test('progreso por temas: suma todas las tarjetas; y los días que faltan de nuevas',async()=>{
  const {progresoTemas,diasDeNuevas,estadoVacio}=await import('../monkey/territorio-app.js');const P=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8')),T=crearTarjetas(P),L=crearLecciones(P,T),R=progresoTemas(L,T,estadoVacio());
  assert.equal(R.reduce((a,x)=>a+x.total,0),T.length);assert.ok(R.every(x=>x.aprendidas===0));
  assert.equal(diasDeNuevas(T,estadoVacio(),20),Math.max(Math.ceil(T.length/20),Math.ceil(P.picos.length/3)));assert.equal(diasDeNuevas(T,estadoVacio(),1000),Math.ceil(P.picos.length/3),'las altitudes, a 3 al día');
  assert.equal(diasDeNuevas(T,{cartas:Object.fromEntries(T.map(t=>[t.id,{}]))}),0);
});
test('dos lagunas con el mismo nombre: valen los dos municipios, y el enunciado concuerda',()=>{
  const P=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8')),T=crearTarjetas(P).filter(t=>t.id.startsWith('lag-mun:')),por=new Map();
  for(const t of T){assert.doesNotMatch(t.pregunta,/la navazo|la La /);if(por.has(t.pregunta))assert.deepEqual([...t.ok].sort(),[...por.get(t.pregunta)].sort(),t.pregunta);por.set(t.pregunta,t.ok)}
  assert.ok(T.some(t=>t.ok.length===2));
});

// 25/12, séptima vuelta: Tema 1 y lo que preguntaron en el examen de 2026
test('parques: todos los municipios tienen el suyo menos Toledo capital, y solo Casarrubios está en dos',()=>{
  const P=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8')),n=new Map();for(const p of P.parques)for(const m of p.municipios)n.set(m,(n.get(m)||0)+1);
  assert.deepEqual(P.parques.map(p=>p.municipios.length),[17,44,22,30,27,21,12,31]);
  assert.deepEqual(P.municipios.filter(m=>!n.has(m.id)).map(m=>m.nombre),['Toledo']);assert.deepEqual(P.municipios.filter(m=>n.get(m.id)>1).map(m=>m.nombre),['Casarrubios del Monte']);
  const T=crearTarjetas(P),de=new Map(P.parques.flatMap(p=>p.municipios.map(m=>[m,p.nombre]))),nom=new Map(P.municipios.map(m=>[m.nombre,m.id]));
  for(const t of T.filter(t=>t.id.startsWith('mun-par:')))assert.equal(t.ops[0],de.get(t.ent));
  // regla y excepciones dan el parque de cualquier municipio
  const regla=new Map(T.filter(t=>t.id.startsWith('com-par:')).map(t=>[t.ent,t.ops[0]])),exc=new Map(T.filter(t=>t.id.startsWith('mun-par:')).map(t=>[t.ent,t.ops[0]]));
  for(const m of P.municipios)if(n.get(m.id)===1)assert.equal(exc.get(m.id)||regla.get(m.comarca),de.get(m.id),m.nombre);
  assert.equal(de.get(nom.get('Yepes')),'P7 Villarrubia de Santiago');
});
test('medios: cuatro opciones distintas, barajadas sin perder la buena, y las cuentas cuadran con el examen de 2026',()=>{
  const P=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8')),T=crearTarjetas(P).filter(t=>t.ops);assert.ok(T.length>90);
  for(const t of T){assert.equal(t.ops.length,4,t.id);assert.equal(new Set(t.ops).size,4,t.id);const b=barajar(t);assert.equal(b.opciones[b.correcta],t.ops[0])}
  const f=k=>P.consorcio.temas.find(x=>x.id===k).filas,v=x=>Number(f('vehiculos').find(y=>y[0].startsWith(x))[1]);assert.equal(v('BRP')+v('BUP')+v('BNL'),20);
  const g=f('personal'),s=i=>Number(g[0][i])+Number(g[1][i])+Number(g[2][i])+5*Number(g[3][i]);assert.equal(s(1)+s(2)+s(3),301);
  for(const l of crearLecciones(P,crearTarjetas(P)))assert.ok(l.tarjetas.length<=12,l.id);
});
test('lo que faltaba del examen de 2026 está: Pulgar, Candelaria, arroyo del Chorro, Cazalegas y Castro',()=>{
  const P=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8')),nom=new Map(P.municipios.map(m=>[m.id,m.nombre])),x=(k,n)=>P[k].find(e=>e.nombre===n);
  assert.equal(x('picos','Cerro del Pulgar').altitud,888);assert.equal(x('picos','Cerro Candelaria').altitud,861);assert.equal(nom.get(x('arroyos','Arroyo del Chorro').municipios[0]),'Los Navalucillos');
  assert.equal(nom.get(x('embalses','Embalse de Castro').municipio),'Villamuelas');const c=x('embalses','Embalse de Cazalegas').municipios.map(m=>nom.get(m));assert.ok(c.includes('San Román de los Montes')&&c.includes('Castillo de Bayuela'));
});
test('nota del examen: cada fallo quita un tercio',()=>{assert.equal(notaExamen(22,0),22);assert.equal(notaExamen(22,3),18);assert.equal(notaExamen(4,4),0)});

// 25/12, octava vuelta: los cerros, collados y puertos del mapa provincial oficial
test('picos en su punto: dentro de su término, sin ids repetidos, y los que se llaman igual se distinguen',()=>{
  const P=JSON.parse(fs.readFileSync('temario/toledo/territorio.json','utf8')),mun=new Map(P.municipios.map(m=>[m.id,m])),T=crearTarjetas(P),ids=T.map(t=>t.id);
  assert.equal(new Set(ids).size,ids.length);assert.ok(P.picos.filter(p=>p.punto).length>170);
  // en el borde se admiten 250 m: el contorno del mapa de la web es más simple que el oficial
  const K=v=>[v[0]*85.4,v[1]*111],alBorde=(p,g)=>Math.min(...g.flat().flatMap(r=>r.slice(1).map((b,i)=>{const [x,y]=K(p),[ax,ay]=K(r[i]),[bx,by]=K(b),L=(bx-ax)**2+(by-ay)**2,t=L?Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(y-ay)*(by-ay))/L)):0;return Math.hypot(x-ax-t*(bx-ax),y-ay-t*(by-ay))})));
  for(const p of P.picos)if(p.punto)assert.ok(p.municipios.some(m=>puntoEnGeom(p.punto,mun.get(m).geom)||alBorde(p.punto,mun.get(m).geom)<.25),p.nombre);
  const q=T.filter(t=>t.id.startsWith('pic-alt:')).map(t=>t.pregunta);assert.equal(new Set(q).size,q.length,'cada pregunta de altitud es distinta');
  const sin=new Set(P.picos.filter(p=>!p.sierra).map(p=>'pic-mun:'+p.id)),L=crearLecciones(P,T).filter(l=>l.grupo==='Cerros y puertos');
  assert.ok(L.every(l=>l.tarjetas.length<=5));assert.equal(L.flatMap(l=>l.tarjetas).length,sin.size);
});

test('30/12: un repaso solo sale en verde pasado el 70 % del plazo máximo; antes, en rojo, como en Monkey',()=>{
  const T=crearTarjetas(pkg()),ayer=Date.now()-864e5,c=(t,dias)=>[t.id,{id:t.id,phase:'review',lastGrade:'good',nominalInterval:dias,dueAt:ayer,lastAnsweredAt:ayer-dias*864e5}];
  const x=contador(T,{v:1,log:[],cartas:Object.fromEntries([c(T[0],2),c(T[1],12)])});assert.equal(x.fallos,1);assert.equal(x.repasos,1);
});
