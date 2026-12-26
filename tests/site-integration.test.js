import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read=name=>fs.readFileSync(path.join(root,name),'utf8');

test('Monkey es la pestaña #tarjetas y el repaso de las preguntas (guardadas, erratas, parecidos y normas) se abre desde Hoy',()=>{
  const html=read('index.html');
  assert.match(html,/<a href="#tarjetas">Monkey<\/a>/);
  assert.match(html,/\['#tarjetas','Monkey'\]/);
  assert.match(html,/const REPASO=\[\['tj','Guardadas','Guardada'\],\['err','Erratas','Errata'\],\['par',/);
  assert.match(html,/h\.startsWith\('repaso'\)/);
  assert.match(html,/import\('\.\/monkey\/main\.js(\?v=\d+)?'\)/);
  // El glosario se quitó el 22/12: Parecidos lleva sus palabras.
  const lab=JSON.parse(read('laboratorio.json'));assert.ok(lab.par.every(p=>p.v.length&&p.v.every(([a])=>a.length)));
});

test('la integración reutiliza la identidad existente y mantiene el CSS modular',()=>{
  const html=read('index.html'),main=read('monkey/main.js');
  assert.match(html,/window\.MonkeyContext=\(\)=>\(\{pid:PID\|\|lsGet\('pid'\)\|\|''/);
  assert.match(main,/const ctx=window\.MonkeyContext\?\.\(\)\|\|\{\};const user=scopedUser\(ctx\)/);
  assert.match(main,/const scopedUser=ctx=>`\$\{ctx\.scope\?ctx\.scope\+'_':''\}\$\{alumno\(ctx\)\?'alumno_':''\}\$\{ctx\.pid\|\|ctx\.uid\|\|'local'\}`/,'Toledo debe usar una base local con prefijo propio');
  assert.ok(fs.existsSync(path.join(root,'monkey/monkey.css')));
});

test('CPEIS Toledo comparte el motor de Monkey con almacenamiento separado y sin sync',()=>{
  const html=read('index.html'),main=read('monkey/main.js');
  assert.match(html,/toledo:\{id:'toledo',nombre:'CPEIS Toledo'/);
  assert.doesNotMatch(html,/#toledo\/laboratorio/,'Laboratorio de Toledo retirado por ahora');
  assert.doesNotMatch(html,/function toledoLaboratorio/);
  assert.match(html,/#toledo\/monkey/);
  assert.match(html,/#toledo\/territorio/);
  assert.match(html,/OPO_APARTE\.includes\(OPOID\)\?Object\.assign\(\{\},c,\{scope:OPOID\}\)/,'Toledo sincroniza con su propio espacio');
  assert.match(html,/const OPO_APARTE=\['toledo','asturias','bcm'\]/);
  assert.doesNotMatch(main,/if\(ctx\.scope\)\{setSyncState\('off'\);return;\}/,'Toledo ya no tiene el sync apagado');
  const sync=read('monkey/sync.js');
  assert.match(sync,/const seg=rutaSync\(ctx\);const base=fs\?fs\.doc\(fdb,\.\.\.seg\)/,'Toledo no escribe en el espacio de Madrid');
  {const nubeDe=new Function('window',/const nubeDe=.*/.exec(read('monkey/main.js'))[0]+'return nubeDe')({MonkeyNube:r=>r});
    assert.equal(nubeDe({})('/envio'),'/envio');assert.equal(nubeDe({scope:'bcm'})('/envio'),'/bcm/envio','la Comunidad de Madrid, en su espacio');assert.equal(nubeDe({scope:'toledo'}),null,'Toledo sigue en Firestore');}
  assert.match(html,/FS\.fs\.setDoc\(terrRef\(\),doc\)/,'10/12: Territorio se guarda como Monkey, en Firebase');
  assert.match(html,/CompressionStream\('gzip'\)/,'comprimido');
  assert.match(html,/'monkey',PID,'opos','toledo','territorio','estado'/,'en el espacio de Toledo de cada uno');
  const rules=read('firestore.rules');assert.match(rules,/match \/monkey\/\{pid\} \{[\s\S]*?match \/\{resto=\*\*\}/,'Las reglas cubren toda la rama monkey/{pid}');
  assert.match(html,/function setOpo\(id\)/);
  assert.match(html,/function syncOpoFromHash\(h\)/,'Los enlaces y marcadores antiguos deben seguir abriendo su oposición');
});

test('Territorio valida el paquete de datos y no crea tarjetas por sí solo',async()=>{
  const mod=await import('../monkey/territorio.js');
  const ok=mod.validateTerritorioPackage({
    schema:1,oposicion:'toledo',fuente:'Temario',
    entidades:[{id:'comarca-toledo',nombre:'Toledo',categoria:'comarca',geometria:{type:'Polygon',coordinates:[[[-4.1,39.8],[-4.0,39.8],[-4.0,39.9],[-4.1,39.9],[-4.1,39.8]]]},fuente:'Territorio - 01'}],
    ejercicios:[]
  });
  assert.equal(ok.ok,true,JSON.stringify(ok.errors));
  const bad=mod.validateTerritorioPackage({
    schema:1,oposicion:'madrid',entidades:[{id:'X',nombre:'',categoria:'inventada',geometria:{type:'Polygon',coordinates:[[[0,0],[1,1]]]}}]
  });
  assert.equal(bad.ok,false);
  assert.ok(bad.errors.some(e=>e.code==='oposicion'));
  assert.ok(bad.errors.some(e=>e.code==='id'));
  assert.ok(bad.errors.some(e=>e.code==='categoria'));
  assert.ok(bad.errors.some(e=>e.code==='anillo'));
  const html=read('index.html');
  assert.match(html,/import\('\.\/monkey\/territorio-app\.js\?v='\+APPV\)/,'Territorio abre el mapa interactivo');
  assert.match(html,/m\.mount\(el,\{usuario:NAME/);
  const app=read('monkey/territorio-app.js');
  assert.match(app,/temario\/toledo\/territorio\.json'/,'10/12: el mapa va sin cifrar');assert.match(app,/territorio-examen\.json\.enc/,'las preguntas del temario, cifradas');
  assert.match(app,/localStorage\.getItem\(CLAVE_LS\)/);assert.match(app,/const CLAVE_LS='temarioClave'/,'misma clave guardada que temario.html');
  assert.match(app,/© Instituto Geográfico Nacional/,'atribución del IGN');
  assert.doesNotMatch(app,/firestore|firebase/i,'Territorio no toca Firebase');
});

test('el único Service Worker conserva Firebase Messaging e incorpora los módulos Monkey',()=>{
  const sw=read('firebase-messaging-sw.js');
  assert.match(sw,/firebase-messaging-compat\.js/);
  assert.match(sw,/messaging\.onBackgroundMessage/);
  assert.match(sw,/notificationclick/);
  for(const name of ['monkey/main.js','monkey/core.js','monkey/storage.js','monkey/anki-import.js','monkey/anki-worker.js','monkey/backup.js','monkey/note-editor.js','monkey/territorio.js','monkey/territorio-app.js','monkey/territorio-app.css','monkey/zstd-decoder.js'])assert.ok(sw.includes(`'${name}'`),`Falta en la caché offline: ${name}`);
  for(const name of [...fs.readdirSync(path.join(root,'monkey')).filter(f=>f.endsWith('.js')).map(f=>'monkey/'+f),...[...read('index.html').matchAll(/src="([a-z-]+\.js)/g)].map(m=>m[1])])assert.ok(sw.includes(`'${name}'`),`Falta en la caché offline: ${name}`);
  assert.ok(!sw.includes("'monkey/vendor/zstd/decoder.wasm'"),'decoder.wasm (2,5 MB) no se precarga para todos');
  assert.doesNotMatch(sw,/firebase-admin|serviceAccount|private_key/i);
});

test('al responder una pregunta se quita su aviso, y solo el suyo (25/12)',async()=>{
  await import('../dia.js');const {HORAS,horas,abre}=globalThis.Dia,cod=read('index.html').match(/function quitaAviso\(\)\{[\s\S]*?\n\}/)[0],D='2026-12-28',con=hs=>Object.fromEntries(hs.map(h=>[h,{id:1}]));
  const quita=async(k,{e=[],bcm=null,n=12}={})=>{let fuera=false;const aviso={data:{k},close(){fuera=true}};
    new Function('navigator','S','HB','HOURS','hrs','abre',cod+';quitaAviso()')({serviceWorker:{getRegistration:async()=>({getNotifications:async()=>[aviso]})}},{daily:{[D]:con(e)}},{d:bcm&&{hoy:D,e:con(bcm)}},HORAS,()=>horas(Array(n)),abre);
    await new Promise(r=>setTimeout(r));return fuera;};
  assert.equal(await quita(D+'|14|',{e:[14]}),true);assert.equal(await quita(D+'|14|',{e:[13]}),false,'la de otra hora no vale');
  assert.equal(await quita(D+'|20|',{e:[20],n:13}),false,'falta la extra de las 20:00');assert.equal(await quita(D+'|20|',{e:[20,21],n:13}),true);
  assert.equal(await quita(D+'||',{e:HORAS.slice(1)}),false,'resumen: queda una');assert.equal(await quita(D+'||',{e:HORAS}),true);
  assert.equal(await quita(D+'|14|bcm',{e:[14]}),false,'la del Ayuntamiento no quita la de la Comunidad');assert.equal(await quita(D+'|14|bcm',{bcm:[14]}),true);
  assert.equal(await quita(undefined,{e:HORAS}),false,'Open y Hacienda no llevan k');
  assert.match(read('firebase-messaging-sw.js'),/k: d\.k/);assert.equal(read('scripts/avisos.mjs').split('k: clave(token)').length-1,4);
});
test('Monkey registra el mismo Service Worker existente para habilitar la caché offline',async()=>{const fs=await import('node:fs');const main=fs.readFileSync(new URL('../monkey/main.js',import.meta.url),'utf8');const worker=fs.readFileSync(new URL('../firebase-messaging-sw.js',import.meta.url),'utf8');assert.match(main,/new URL\('\.\.\/firebase-messaging-sw\.js',import\.meta\.url\)/);assert.match(main,/serviceWorker\.register\(workerUrl/);assert.match(worker,/const APP_CACHE = 'tbm-app-shell-v15'/);assert.match(worker,/'monkey\/media-utils\.js'/);assert.match(worker,/notificationclick/);});

test('las últimas búsquedas de Monkey no se mezclan entre oposiciones, ni si se cambia justo al buscar, y se borran a las 48 h (24/12)',()=>{
  const main=read('monkey/main.js'),cod=main.match(/const claveBuscadas=[\s\S]*?\},1200\);\}/)[0],guarda={},luego=[];let opo='';
  const M=new Function('scopeAhora','localStorage','setTimeout','clearTimeout','searchResults',`let searchQuery='';${cod};return {buscadas:()=>buscadas().map(x=>x.q),busca(q){searchQuery=q;apuntaBusqueda()}}`)(()=>opo,{getItem:k=>guarda[k]??null,setItem:(k,v)=>{guarda[k]=v}},f=>luego.push(f),()=>{},[1]),pasa=()=>luego.splice(0).forEach(f=>f());
  M.busca('bomba');pasa();M.busca('manguera');opo='bcm';pasa();   // se cambia de oposición antes de que se apunte
  assert.deepEqual(M.buscadas(),[]);M.busca('monóxido');pasa();assert.deepEqual(M.buscadas(),['monóxido']);
  opo='';assert.deepEqual(M.buscadas(),['manguera','bomba']);
  const L=JSON.parse(guarda['mk-buscadas']);L[1].t-=48*36e5;guarda['mk-buscadas']=JSON.stringify([...L,'antigua sin fecha']);
  assert.deepEqual(M.buscadas(),['manguera']);assert.equal(JSON.parse(guarda['mk-buscadas']).length,1,'las caducadas se borran, no solo se esconden');
});
test('Monkey va por apartados, los mismos en la fila del móvil y en el menú lateral, sin «Herramientas» (Pedro, 22/12)',()=>{
  const main=read('monkey/main.js'),lista=(t,n)=>[...new RegExp(`const ${n}=\\[(.*)\\];`).exec(t)[1].matchAll(/\['(\w+)'/g)].map(m=>m[1]);
  assert.deepEqual(lista(main,'SECS'),['library','search','tarjetas','plan','statistics','settings']);assert.deepEqual(lista(read('index.html'),'MK_LAT'),lista(main,'SECS'));
  assert.doesNotMatch(main,/tools-menu/);assert.match(main,/function tarjetasHTML.*\n.*'create-card'.*'create-deck'.*'import'.*'mnemo'/);
  assert.match(main,/data-action="save-card"/);
  assert.match(main,/prepareNoteEdit\(/);
});

test('el plan viaja entre dispositivos y gana el más reciente',()=>{
  const main=read('monkey/main.js'),sync=read('monkey/sync.js');
  assert.match(main,/loadPlan:\{v:3,modo:v\.modo,orden:v\.orden,fuera:\[\.\.\.v\.fuera\],createdAt:Date\.now\(\)\}/);
  assert.match(sync,/const SETTINGS_KEYS=.*'loadPlan'/);assert.match(sync,/planTrasSincronizar\(cache\.settings,r\.s,/);
});

test('las versiones de aplicación, archivo de versión y caché del Service Worker permanecen alineadas',()=>{
  const html=read('index.html');
  const version=read('version.txt').trim();
  assert.equal(version,'1','La versión la pone GitHub al publicar: en el repo es siempre 1. Para volver a dejarla así: sh scripts/version.sh 1');
  const sw=read('firebase-messaging-sw.js');
  assert.match(html,new RegExp(`const APPV='${version}'`));
  assert.match(html,new RegExp(`monkey/monkey\\.css\\?v=${version}`));
  assert.match(sw,/const APP_CACHE = 'tbm-app-shell-v15'/);
});

test('al publicar, la versión nueva llega a todos los archivos',{skip:process.platform==='win32'&&'usa sh y sed'},async()=>{
  const {execFileSync}=await import('node:child_process'),os=await import('node:os'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'version-'));
  fs.cpSync(path.join(root,'scripts'),path.join(tmp,'scripts'),{recursive:true});fs.cpSync(path.join(root,'monkey'),path.join(tmp,'monkey'),{recursive:true});
  for(const f of fs.readdirSync(root))if(/\.(html|js|css|txt)$/.test(f))fs.copyFileSync(path.join(root,f),path.join(tmp,f));
  execFileSync('sh',[path.join(tmp,'scripts/version.sh'),'123']);assert.equal(fs.readFileSync(path.join(tmp,'version.txt'),'utf8').trim(),'123');let n=0;
  for(const f of [...fs.readdirSync(tmp),...fs.readdirSync(path.join(tmp,'monkey')).map(x=>'monkey/'+x)])if(/\.(html|js)$/.test(f)){const t=fs.readFileSync(path.join(tmp,f),'utf8');assert.doesNotMatch(t,/\.js\?v=1['"]/,f+' se queda con la versión del repo');n+=t.split('?v=123').length-1;}
  assert.ok(n>60,'archivos con versión: '+n);
  // La huella por contenido: igual si nada cambia, y al tocar un archivo cambia la suya y la de quien lo carga, y ninguna más.
  const pon=()=>{execFileSync(process.execPath,[path.join(tmp,'scripts/version-contenido.mjs'),tmp]);const H={};for(const f of [...fs.readdirSync(tmp),...fs.readdirSync(path.join(tmp,'monkey')).map(x=>'monkey/'+x)])if(/\.(html|js)$/.test(f))for(const m of fs.readFileSync(path.join(tmp,f),'utf8').matchAll(/([a-z0-9-]+\.(?:js|css))\?v=(\w+)/g)){assert.equal(H[m[1]]??=m[2],m[2],`${m[1]}, con dos huellas`);assert.notEqual(m[2],'123',`${f}: ${m[1]} sin huella`)}return H};
  const cambia=(f,x)=>{fs.appendFileSync(path.join(tmp,f),x);execFileSync('sh',[path.join(tmp,'scripts/version.sh'),'123'])},H1=pon();fs.cpSync(path.join(root,'monkey'),path.join(tmp,'monkey'),{recursive:true});for(const f of fs.readdirSync(root))if(/\.(html|js|css)$/.test(f))fs.copyFileSync(path.join(root,f),path.join(tmp,f));
  cambia('index.html','<!-- otra -->');assert.deepEqual(pon(),H1,'solo la portada: nadie vuelve a bajar nada más');
  fs.cpSync(path.join(root,'monkey'),path.join(tmp,'monkey'),{recursive:true});for(const f of fs.readdirSync(root))if(/\.(html|js|css)$/.test(f))fs.copyFileSync(path.join(root,f),path.join(tmp,f));
  cambia('monkey/territorio-app.css','/* */');const H2=pon();assert.deepEqual(Object.keys(H1).filter(k=>H1[k]!==H2[k]),['territorio-app.js'],'su CSS hereda la versión del programa');
  fs.rmSync(tmp,{recursive:true});});
test('todos los recursos precargados por el Service Worker existen en el paquete',()=>{
  const sw=read('firebase-messaging-sw.js');
  const match=sw.match(/const APP_FILES = \[([\s\S]*?)\];/);
  assert.ok(match,'No se encuentra la lista de recursos offline.');
  const files=[...match[1].matchAll(/'([^']+)'/g)].map(x=>x[1]);
  assert.ok(files.length>=20,'El app shell debe cubrir los recursos esenciales.');
  for(const name of files)assert.ok(fs.existsSync(path.join(root,name)),`Falta el recurso precargado: ${name}`);
});

test('la lectura y análisis de Anki se ejecutan en un Web Worker modular',()=>{const main=read('monkey/main.js'),worker=read('monkey/anki-worker.js');assert.match(main,/new Worker\(new URL\('\.\/anki-worker\.js(\?v=\d+)?',import\.meta\.url\)/);assert.match(main,/worker\.terminate\(\)/);assert.match(worker,/analyzeAnkiFile\(data\.file/);});

// Regresiones encontradas al probar en Chrome real (2/12)
test('el ZIP se descomprime leyendo a la vez que se escribe (sin bloqueo por contrapresión en Chrome)',()=>{
  const z=read('monkey/zip-reader.js');
  assert.doesNotMatch(z,/await w\.write\(data\);await w\.close\(\);const reader/);
  assert.match(z,/const wp=w\.write\(data\)\.then\(\(\)=>w\.close\(\)\)/);
});
test('main.js define txDone y nunca cambia el srcdoc de un iframe ya cargado (tarjeta en blanco); medios como data:',()=>{
  const m=read('monkey/main.js');
  assert.match(m,/function txDone\(tx\)/);
  assert.doesNotMatch(m,/frame\.setAttribute\('srcdoc'/);
  assert.match(m,/const nf=frame\.cloneNode\(false\);nf\.setAttribute\('srcdoc',src\);nf\.classList\.add\('mk-swap'\);nf\.classList\.remove\('mk-incoming'\);frame\.after\(nf\)/);   // iframe nuevo encima, con fundido
  assert.match(m,/await blobToDataURL\(blob\)/);
});
test('dos .apkg de mazo exportados del mismo perfil de Anki no se sustituyen entre sí',()=>{
  assert.match(read('monkey/anki-import.js'),/:decks:\$\{usedDecks\}/);
});
test('el Service Worker sirve primero de la red (preguntas y calendario nunca salen desfasados)',()=>{
  const sw=read('firebase-messaging-sw.js');
  assert.doesNotMatch(sw,/'preguntas\.json'|'plan\.json'/);
  assert.match(sw,/const red = isNavigation \? fetch\(request\.url, \{cache: 'no-cache'/,'la página, sin la caché HTTP (10\/12)');assert.match(sw,/: fetch\(request\);/);
  assert.match(sw,/Promise\.race\(\[red,/,'red colgada (bloqueo del fútbol, 19/12): a los 6 s, lo guardado');assert.match(sw,/colgadaHasta = Date\.now\(\) \+ 60000/);
  assert.match(sw,/cache\.add\(scoped\(f\)\)\.catch/);
});
test('el Service Worker: lo que lleva ?v= sale de la caché sin pedirlo; con otra versión, de la red; lo demás, siempre de la red',async()=>{
  const vm=await import('node:vm'),W='https://web/',limpia=u=>u.split('?')[0],M=new Map(),oye={},pedidas=[];let red=true;
  const u=r=>typeof r==='string'?r:r.url,cache={async add(){},async match(r,o){const k=o?.ignoreSearch?[...M.keys()].find(k=>limpia(k)===limpia(u(r))):u(r);return M.get(k)?.clone();},
    async put(r,x){M.set(u(r),x);},async delete(r,o){for(const k of [...M.keys()])if(k===u(r)||o?.ignoreSearch&&limpia(k)===limpia(u(r)))M.delete(k);}};
  const self={registration:{scope:W},location:{origin:'https://web'},addEventListener:(t,f)=>{oye[t]=f;}};
  vm.runInNewContext(read('firebase-messaging-sw.js'),{self,URL,Response,Date,Promise,setTimeout:(f,n)=>setTimeout(f,n).unref(),caches:{open:async()=>cache,keys:async()=>[]},importScripts(){throw Error('sin red');},
    fetch:async r=>{if(!red)throw Error('sin red');pedidas.push(u(r));const x=new Response(u(r));Object.defineProperty(x,'type',{value:'basic'});return x;}});
  const pide=async(ruta,mode='cors')=>{let r;const esperas=[];oye.fetch({request:{method:'GET',url:W+ruta,mode,destination:''},respondWith:p=>{r=p;},waitUntil:p=>esperas.push(p)});const t=await (await r).text();await Promise.all(esperas);return t.replace(W,'');};
  await pide('dia.js?v=1');assert.equal(await pide('dia.js?v=1'),'dia.js?v=1');assert.equal(pedidas.length,1,'la segunda vez no se pide');
  assert.equal(await pide('dia.js?v=2'),'dia.js?v=2');assert.equal(pedidas.length,2,'versión nueva: de la red');assert.equal([...M.keys()].length,1,'y no se guardan las dos');
  await pide('laboratorio.json');await pide('laboratorio.json');assert.equal(pedidas.length,4,'sin ?v=, siempre de la red');
  await pide('index.html','navigate');await pide('index.html','navigate');assert.equal(pedidas.length,6,'la página, siempre de la red');
  red=false;assert.equal(await pide('laboratorio.json'),'laboratorio.json');assert.equal(await pide('index.html','navigate'),'index.html');assert.equal(await pide('dia.js?v=3'),'dia.js?v=2','sin red, lo que haya');
});
test('«El servidor no responde» solo sale si de verdad no responde por ninguna ruta, no por un fallo suelto (22/12)',async()=>{
  const vm=await import('node:vm'),h=read('index.html'),i=h.indexOf('let apiVia=null;'),src=h.slice(i,h.indexOf('\nlet BLOQ',i));
  const prueba=async vivo=>{const avisos=[],c=vm.createContext({API_URL:'https://srv',location:{hostname:'mefollolaviga.es'},navigator:{onLine:true},document:{hidden:false},AbortSignal,Promise,setTimeout:f=>setTimeout(f,0),aviso:t=>avisos.push(t),
    fetch:async u=>{if(!vivo(u))throw Error('red');return {ok:true};}});vm.runInContext(src,c);
    await assert.rejects(vm.runInContext("apiFetch('/datos')",c));await new Promise(r=>setTimeout(r,60));return avisos;};
  assert.deepEqual(await prueba(u=>u.endsWith('/salud')),[],'falla una petición, pero el servidor vive');
  assert.deepEqual(await prueba(u=>u==='/api/salud'),[],'bloqueado el directo, vive por la reserva');
  const a=await prueba(()=>false);assert.equal(a.length,1);assert.doesNotMatch(a[0],/LaLiga/);
});
test('la pantalla completa se pide también en el móvil, sin cambiar el aspecto',()=>{
  const m=read('monkey/main.js'),css=read('monkey/monkey.css');
  assert.doesNotMatch(m,/const req=coarse\?null:/,'El móvil ya no debe renunciar a la pantalla completa nativa');
  assert.match(m,/const req=root\.requestFullscreen\|\|root\.webkitRequestFullscreen/);
  assert.match(css,/#monkey-root:fullscreen,#monkey-root\[data-fs="1"\]\{background:var\(--bg\);color:var\(--ink\);overflow:auto;padding:18px max\(18px,calc\(\(100vw - 980px\)\/2\)\);box-sizing:border-box\}/,'El estilo de la pantalla completa sigue el modo día o noche (Pedro, 16/12)');
});
test('desde Buscar se abre una tarjeta aislada para ver enunciado y respuesta, sin valorarla',()=>{
  const m=read('monkey/main.js');
  assert.match(m,/function filaResultado\(c,T\)\{[\s\S]{0,900}data-action="preview-card"/);
  assert.match(m,/else if\(view==='card'\)swapStudyView\(v,previewHTML\(\)\)/);
  assert.match(m,/case'preview-card'/);
  assert.match(m,/case'preview-reveal'/);
  const start=m.indexOf('function previewHTML()'),end=m.indexOf('let hydrateRun=0;',start),fn=m.slice(start,end);
  assert.ok(start>=0&&end>start,'La vista de tarjeta aislada debe existir');
  assert.match(fn,/caraEstudio\(c,!previewRevealed\)/,'Enunciado y respuesta usan el mismo render que al estudiar');
  assert.match(fn,/data-action="preview-reveal">Mostrar respuesta</);
  assert.doesNotMatch(fn,/mk-ratings|data-action="answer"/,'No debe haber botones de Otra vez, Difícil o Bien');
}); 
test('la tarjeta buscada muestra un contador discreto de posición con el color de su estado',()=>{
  const m=read('monkey/main.js');
  const start=m.indexOf('function previewHTML()'),end=m.indexOf('function movePreview',start),fn=m.slice(start,end);
  assert.match(fn,/mk-est-cab/,'La misma cabecera que al estudiar');
  assert.match(fn,/mk-session-counts/);
  assert.match(fn,/previewList\.findIndex\(x=>x\.id===c\.id\)/);
  assert.match(fn,/previewList\.length\|\|1/);
  assert.match(fn,/const phase=classifyCard\(/,'el color, con la misma regla que los contadores');
  assert.match(fn,/<span><span class="\$\{phase\}">\$\{pos\}<\/span>\/\$\{total\}<\/span>/,'Solo el número de posición lleva color; la barra y el total no');
});
test('la tarjeta buscada permite recorrer las demás con flechas y deslizando el dedo',()=>{
  const m=read('monkey/main.js');
  assert.match(m,/function movePreview\(delta\)/);
  assert.match(m,/movePreview\(-1\)/);
  assert.match(m,/movePreview\(1\)/);
  assert.match(m,/monkeySwipe:dx<0\?1:-1/);
  assert.match(m,/\be\.data\?\.monkeySwipe&&view==='card'/);
  assert.match(m,/k==='ArrowLeft'\|\|k==='ArrowRight'/,'Las flechas deben funcionar también con el foco dentro de la tarjeta');
});
test('en la tarjeta buscada el espacio muestra y vuelve a ocultar la respuesta, sin cambiar el estudio normal',()=>{
  const m=read('monkey/main.js');
  const start=m.indexOf('function studyKey'),end=m.indexOf('function onFrameMessage',start),fn=m.slice(start,end);
  assert.match(fn,/previewRevealed=!previewRevealed/,'Espacio alterna la respuesta solo en la vista aislada');
  assert.match(fn,/k==='Enter'&&!ctrl\)k=' '/,'Intro hace lo mismo que el espacio');
  assert.match(fn,/else answerCurrent\('good'\)/,'En el estudio normal el espacio sigue marcando Bien tras revelar');
});
test('el buscador no enseña los mazos; las tarjetas de un mazo se ven desde su menú (Pedro, 22/12)',()=>{
  const m=read('monkey/main.js');
  assert.doesNotMatch(m.slice(m.indexOf('function searchHTML('),m.indexOf('function plain(')),/treeRows/);
  assert.match(m,/if\(choice==='ver'\)\{openPreviewDeck\(id\);return;\}/);assert.match(m,/previewList=previewDeckCards\(id\)/);
});
test('el resumen del día ya no muestra la mejor racha',()=>{
  const m=read('monkey/main.js');
  assert.doesNotMatch(m,/mejor racha/);
  const start=m.indexOf('function daySummaryHTML'),end=m.indexOf('\n',start),fn=m.slice(start,end);
  assert.match(fn,/tarjetas/);
  assert.match(fn,/aciertos/);
  assert.doesNotMatch(fn,/\bbest\b/,'Fuera el dato de mejor racha del resumen');
});
test('Difícil cuenta como fallo en el % de aciertos del informe',()=>{
  const m=read('monkey/main.js');
  const start=m.indexOf('function dayNumbers'),end=m.indexOf('\n',start),fn=m.slice(start,end);
  assert.match(fn,/r\.grade==='good'/,'Solo «Bien» suma como acierto');
  assert.doesNotMatch(fn,/grade!=='again'/,'Difícil ya no puede colarse como acierto');
});
test('las tarjetas se presentan como Monkey en móvil y como Anki en ordenador',()=>{
  const m=read('monkey/main.js');
  assert.match(m,/const CARD_MONKEY_LOOK=/);
  assert.match(m,/const CARD_ANKI_LOOK=/);
  assert.match(m,/function cardLookCss\(card,css\)/);
  assert.match(m,/matchMedia\('\(max-width:560px\)'\)/);
  assert.match(m,/function studyHTML\([\s\S]*?caraEstudio\(currentCard,/);
});
test('el ranking corona al último ganador y acumula rayas por semanas ganadas',()=>{
  const html=read('index.html');
  assert.match(html,/if\(!L\.length\)return;/,'Una lectura vacía no borra los datos buenos');
  assert.equal((html.match(/collection\(F?S?\.?db,'ranking'\)/gi)||[]).length,1,'Solo el Panel lee la colección antigua: el ranking sale siempre de rk/todo');
  assert.match(html,/rkAll\.last=L/,'Se guarda la última lista buena del documento único');
  assert.match(html,/corona\.has\(r\.id\)\?' crowned'/);
  assert.match(html,/corona\.has\(r\.id\)\?CROWN:''/);
  assert.match(html,/tallyMarks\(nwin\)/);
  assert.match(html,/function tallyMarks\(n\)/);
  assert.match(html,/\.rkf \.ncell \.cr\{/);
  assert.match(html,/\.rkf \.tally\{/);
});
test('el ranking pinta tu fila al instante y no marca un envío fallido como enviado',()=>{
  const html=read('index.html');
  assert.match(html,/pushRank\.flush\(\);[\s\S]{0,220}const localNow=\(\)=>/,'Al abrir el ranking se fuerza envio y se muestra la fila local');
  assert.match(html,/if\(RK\.docs\.length\|\|localNow\(\)\)\{drawRanking\(\);return\}/,'No se queda en "Cargando ranking" si ya hay datos locales');
  assert.match(html,/Promise\.all\(\[rkSet\(body\),legacy\]\)/);
  assert.match(html,/return pushRankNow\((true)?\)/);
  assert.match(html,/pushRank\._fail=true[\s\S]{0,220}pushRank\.busy=null[\s\S]{0,220}if\(failed\)\{pushRank\(\);return\}/);
  assert.match(html,/if\(e&&e\.code==='not-found'\)return fs\.setDoc[\s\S]{0,300}?throw e;/);
});
test('al reimportar un mazo se borran sus generaciones anteriores (no crece el almacenamiento)',()=>{
  const a=read('monkey/anki-import.js');
  assert.match(a,/for\(const g of priorSourceGenerations\)if\(g!==record\.generation\)await cleanupStagedGeneration\(db,g,IMPORT_GENERATION_STORES\)/);
});
test('la tarjeta abierta desde Buscar se edita con E igual que en el estudio',()=>{
  const m=read('monkey/main.js');
  const start=m.indexOf('function previewHTML()'),end=m.indexOf('let hydrateRun=0;',start),fn=m.slice(start,end);
  assert.match(fn,/masHTML\(c\)/,'Editar, en «···», como al estudiar');
  assert.match(fn,/editableSides\(c\)/);
  assert.match(fn,/editorInlineHTML\(c\)/);
  assert.match(fn,/inlineEditBarHTML\(\)/);
  const ks=m.indexOf('function studyKey'),ke=m.indexOf('function onFrameMessage',ks),keys=m.slice(ks,ke);
  assert.match(keys,/view==='card'\)\{if\(!ctrl&&\(k==='e'\|\|k==='E'\)\)/,'E abre la edición en la tarjeta buscada');
  assert.match(m,/const sourceCard=inline\?\(view==='card'\?previewCard:currentCard\):editingCard/,'Guardar usa la tarjeta abierta');
  assert.match(m,/\(view==='study'\|\|view==='card'\)&&editing/,'Salir mientras se edita una tarjeta también avisa');
  assert.match(m,/storePastedImage\(new Uint8Array\(e\.data\.monkeyPasteImage\),view==='card'\?previewCard/,'Pegar una imagen usa la tarjeta abierta');
});
test('Monkey ya no lleva corrector propio, pero el del navegador sigue activo al escribir (Pedro, 23/12)',()=>{
  const m=read('monkey/main.js');
  assert.doesNotMatch(m,/spell-|spell\.js|Ctrl\+7/);assert.doesNotMatch(read('firebase-messaging-sw.js'),/spell|typo/);assert.doesNotMatch(read('privacidad.html'),/Typo\.js/);
  assert.match(m,/contenteditable="true" spellcheck="true"/);assert.match(m,/f\.spellcheck=true/);
  assert.match(m,/u\.type==='edit-batch'/,'lo corregido antes de quitarlo aún se puede deshacer');
});
test('la web enlaza Privacidad y se presenta bien al compartir',()=>{
  const html=read('index.html');
  assert.match(html,/<meta name="description" content="[^"]+"/);
  assert.match(html,/<link rel="canonical" href="https:\/\/mefollolaviga.es\/">/);
  // 18/12: aviso «Instala la app» en Inicio, después de «Protege tu perfil» y antes de los avisos; no sale si ya está instalada.
  assert.match(html,/return instBox\(\)\|\|pushBox\(\);/);
  assert.match(html,/function instBox\(\)\{\n  if\(standalone\|\|/);
  // 18/12: la dirección vieja solo hace de puente: manda a mudanza.html, que lleva los datos a la nueva.
  // 24/12: ahora las viejas son mefolloalbarbas.es (con y sin www) y la de github.io. Cada uno pasa al salir de la pregunta de las 20:00 del 24/12, y todos desde esa medianoche.
  // Quien no tiene nada guardado, ya. Conserva ?i=, ?pago= y el #; sin red no redirige, y nunca en bucle.
  const redir=html.match(/<script>\/\* La web pasa a mefollolaviga.es[\s\S]*?\*\/([\s\S]*?)<\/script>/)[1],antes=Date.UTC(2026,11,24,19,5);
  const va=(hostname,{pathname='/',onLine=true,ls={},t=antes}={})=>{let a='';const window={};vm.runInNewContext(redir.replace(/seMuda\(\)$/,'window.seMuda()'),{window,navigator:{onLine},JSON,localStorage:{getItem:k=>ls[k]??null},Date:{now:()=>t,UTC:Date.UTC},location:{hostname,pathname,search:'?i=ABCDEF2',hash:'#open',replace:x=>{a=x}}});return a};
  const con=daily=>({'bm-test-v1-pid':'p1','bm-test-v1':JSON.stringify({daily})}),si='mudanza?i=ABCDEF2#open',B='mefolloalbarbas.es';
  for(const h of [B,'www.mefolloalbarbas.es','mefolloalbarbas.github.io']){assert.equal(va(h),si,h);assert.equal(va(h,{ls:con({'2026-12-24':{19:{a:0}},'2026-12-23':{20:{a:0}}})}),'','antes de responder la de las 20:00, no');
    assert.equal(va(h,{ls:con({'2026-12-24':{20:{a:null}}})}),si,'respondida, aunque sea en blanco');assert.equal(va(h,{ls:con({}),t:Date.UTC(2026,11,24,23)}),si,'desde medianoche, todos');assert.equal(va(h,{ls:con({}),t:Date.UTC(2026,11,24,23)-1}),'');}
  assert.equal(va(B,{ls:{...con({}),'bm-mudado-viga':'1'}}),si,'quien ya pasó');
  for(const o of [{onLine:false},{pathname:'/mudanza'}])assert.equal(va(B,{...o,t:Date.UTC(2026,11,25)}),'');assert.equal(va('mefollolaviga.es',{t:Date.UTC(2027,0,1)}),'');assert.equal(va('localhost'),'');
  assert.match(html,/function render\(\)\{\n  if\(seMuda\(\)\)return;/);
  assert.match(html,/function home\(\)\{\n  if\(seMuda\(\)\)return;/,'al salir de la pregunta desde Hoy se vuelve por home(), sin render()');
  for(const f of ['mudanza.html','traer.html'])assert.match(read(f),/<script src="mudanza.js"><\/script>/,f);
  assert.match(html,/<meta property="og:image" content="[^"]+og-v5.jpg">/);
  assert.match(html,/<meta name="twitter:card" content="summary_large_image">/);
  // 17/12: las letras van en la web (fuentes/): nada se pide a Google y están sin conexión.
  for(const f of ['index.html','temario.html','404.html','privacidad.html'])assert.doesNotMatch(read(f),/fonts\.(googleapis|gstatic)/,f);
  for(const [,f] of read('fuentes/fuentes.css').matchAll(/url\(([^)]+)\)/g))assert.ok(fs.existsSync(path.join(root,'fuentes',f)),f);
  // 11/12: Privacidad se enlaza en la entrada y bajo el pie de Inicio; el usuario quita el de «Sincronización y copias» de Monkey.
  assert.match(html,/href="privacidad.html"/);
  assert.doesNotMatch(read('monkey/main.js'),/href="privacidad.html"/);
  assert.ok(fs.existsSync(path.join(root,'img/og-v5.jpg')));
  const priv=read('privacidad.html');
  assert.match(priv,/:root:not\(\[data-theme=light\]\)\{color-scheme:dark/);for(const p of ['index.html','temario.html','404.html','privacidad.html'])assert.match(read(p),/var t='dark';try\{if\(localStorage.getItem\('bm-tema'\)==='light'\)t='light'\}/,p+': oscuro si no se ha elegido día');
  assert.match(priv,/href="\.\/"/);
});
test('el acceso pide nombre y PIN con etiquetas y permite enseñar el PIN',()=>{
  const html=read('index.html');
  assert.match(html,/<label class="[^>]*" for="nm">/);
  assert.match(html,/<label class="sr" for="pn">/);
  assert.match(html,/<input id="pn" type="password"/);
  assert.match(html,/id="sp"[^>]*> Mostrar PIN/);
  assert.match(html,/pn\.type=sp\.checked\?'text':'password'/);
  assert.match(html,/id="ne"[^>]*role="alert" aria-live="polite"/);
});
test('la app instalada tiene iconos maskable con zona segura y atajos',()=>{
  const manifest=JSON.parse(read('manifest.webmanifest'));
  const mask=manifest.icons.filter(i=>String(i.purpose).includes('maskable'));
  assert.equal(mask.length,2);
  for(const icon of mask)assert.ok(fs.existsSync(path.join(root,icon.src)),`Falta el icono maskable: ${icon.src}`);
  assert.ok(manifest.shortcuts.some(s=>s.url.endsWith('#inicio')));
  assert.ok(manifest.shortcuts.some(s=>s.url.endsWith('#tarjetas')));
  assert.ok(manifest.shortcuts.some(s=>s.url.endsWith('#ranking')));
});
test('el guardado en la nube sigue espaciado para no agotar las escrituras gratuitas',()=>{
  const html=read('index.html');
  // La espera de 2 minutos vive en progreso.js (probada en tests/progreso.test.js)
  assert.match(html,/cloudT=setTimeout\(flushCloud,Progreso\.ESPERA_NUBE\)/,'el perfil debe agrupar como máximo cada 2 min');
  assert.match(html,/pushRank\.t=setTimeout\(pushRankNow,Progreso\.ESPERA_NUBE\)/,'el ranking debe agrupar como máximo cada 2 min');
  assert.match(html,/visibilitychange[\s\S]*flushCloud\(\);pushRank\.flush\(\)/,'al ocultar la pestaña se debe guardar');
  assert.match(html,/addEventListener\('pagehide',\(\)=>\{flushCloud\(\);pushRank\.flush\(\)\}\)/,'al cerrar se debe guardar');
});

test('Bombero SEPA Asturias: oposición aparte con su Monkey (12/12)',()=>{
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/asturias:\{id:'asturias',nombre:'Bombero SEPA Asturias'/);
  assert.match(html,/data-opo="asturias"/,'aparece en el selector');
  assert.match(html,/#asturias\/monkey/);
  assert.match(html,/function asturiasRender/);
  assert.doesNotMatch(html,/go\(OPOID==='toledo'/,'la vuelta al inicio sale de OPOS[...].inicio');
});

test('la Comunidad de Madrid, solo a la vista del administrador (23/12)',()=>{
  const html=read('index.html'),f=html.match(/const opoOculta=(id=>\{.*?\});   \/\//)[1],con=(m,abierta=false)=>new Function('OPO_OCULTAS','LS','localStorage','BCM_ABIERTA','return '+f)(['toledo','asturias'],'L',{getItem:k=>m[k]??null},abierta);assert.equal(con({},true)('bcm'),false);assert.equal(con({},true)('toledo'),true);
  assert.equal(/BCM_ABIERTA=(true|false);/.exec(html)[1]==='true',/BCM_ABIERTA = "(si|no)"/.exec(read('servidor/wrangler.toml'))[1]==='si','se abre a la vez en la web y en el servidor');
  assert.equal(con({})('bcm'),true);assert.equal(con({'L-pid':'p1'})('bcm'),true);assert.equal(con({'L-pid':'p1','L-adm-si':'x|p2'})('bcm'),true);assert.equal(con({'L-pid':'p1','L-adm-si':'x|p1'})('bcm'),false);
  assert.match(html,/data-opo="bcm" aria-checked="false" hidden>/);
});
test('Toledo y Asturias ocultas por ahora (16/12); Toledo, solo a la vista del administrador (25/12)',()=>{
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const f=html.match(/const opoOculta=(id=>\{.*?\});   \/\//)[1],con=m=>new Function('OPO_OCULTAS','LS','localStorage','BCM_ABIERTA','return '+f)(['toledo','asturias'],'L',{getItem:k=>m[k]??null},false);
  for(const m of [{},{'L-pid':'p1'},{'L-pid':'p1','L-adm-si':'x|p2'},{'L-adm-si':'x|p1'}])assert.equal(con(m)('toledo'),true);
  assert.equal(con({'L-pid':'p1','L-adm-si':'x|p1'})('toledo'),false);assert.equal(con({'L-pid':'p1','L-adm-si':'x|p1'})('asturias'),true);assert.equal(con({})('madrid'),false);
  assert.match(html,/const OPO_OCULTAS=\['toledo','asturias'\]/);
  assert.match(html,/data-opo="toledo" aria-checked="false" hidden>/);
  assert.match(html,/data-opo="asturias" aria-checked="false" hidden>/);
  assert.match(html,/!opoOculta\(v\)\?v:'madrid'/,'quien la tenía guardada vuelve a Madrid');
});
test('la foto del ranking se amplía al tocarla y mantener pulsado sigue marcando favorito',()=>{
  const html=read('index.html');
  assert.match(html,/cara\(r\.id,r\.n,true\)/);
  assert.match(html,/if\(!larga\)foto\.setAttribute\('aria-pressed'/);
});

test('sin nube arriba: si algo falla, punto ámbar en Ajustes, que es donde está la sincronización (Pedro, 22/12)',()=>{
  const main=read('monkey/main.js');assert.doesNotMatch(main,/mk-cloud/);assert.match(main,/function setSyncState[^\n]*puntoAjustes\(\)/);assert.match(main,/function settingsHTML[\s\S]{0,600}filaSC\('backup'/);
});
test('index.html no declara dos funciones con el mismo nombre: la segunda pisaría a la primera sin avisar',()=>{
  const n=[...read('index.html').matchAll(/^(?:async )?function (\w+)\(/gm)].map(m=>m[1]);assert.ok(n.length>100);assert.deepEqual(n.filter((x,i)=>n.indexOf(x)!==i),[]);
});
