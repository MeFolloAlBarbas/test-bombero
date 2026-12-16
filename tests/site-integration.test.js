import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read=name=>fs.readFileSync(path.join(root,name),'utf8');

test('Monkey es la pestaña #tarjetas y el repaso de las preguntas (Fallos, Parecidos, Erratas, Normas) se abre desde Hoy',()=>{
  const html=read('index.html');
  assert.match(html,/<a href="#tarjetas">Monkey<\/a>/);
  assert.match(html,/\['#tarjetas','Monkey'\]/);
  assert.match(html,/const REPASO=\[\['tj','Fallos'\],\['par','Parecidos'\],\['err','Erratas'\],\['nor','Normas'\]\]/);
  assert.match(html,/h\.startsWith\('repaso'\)/);
  assert.match(html,/import\('\.\/monkey\/main\.js(\?v=\d+)?'\)/);
  assert.match(html,/glosario-interno/);
  assert.match(html,/function glosarioHtml\(/);
  assert.ok(fs.existsSync(path.join(root,'glosario.json')));
});

test('la integración reutiliza la identidad existente y mantiene el CSS modular',()=>{
  const html=read('index.html'),main=read('monkey/main.js');
  assert.match(html,/window\.MonkeyContext=\(\)=>\(\{pid:PID\|\|lsGet\('pid'\)\|\|''/);
  assert.match(main,/const ctx=window\.MonkeyContext\?\.\(\)\|\|\{\};const user=scopedUser\(ctx\)/);
  assert.match(main,/const scopedUser=ctx=>`\$\{ctx\.scope\?ctx\.scope\+'_':''\}\$\{ctx\.pid\|\|ctx\.uid\|\|'local'\}`/,'Toledo debe usar una base local con prefijo propio');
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
  assert.match(html,/const OPO_APARTE=\['toledo','asturias'\]/);
  assert.doesNotMatch(main,/if\(ctx\.scope\)\{setSyncState\('off'\);return;\}/,'Toledo ya no tiene el sync apagado');
  const sync=read('monkey/sync.js');
  assert.match(sync,/const seg=rutaSync\(ctx\);const base=fs\.doc\(fdb,\.\.\.seg\)/,'Toledo no escribe en el espacio de Madrid');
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
  assert.ok(!sw.includes("'monkey/vendor/zstd/decoder.wasm'"),'decoder.wasm (2,5 MB) no se precarga para todos');
  assert.doesNotMatch(sw,/firebase-admin|serviceAccount|private_key/i);
});

test('Monkey registra el mismo Service Worker existente para habilitar la caché offline',async()=>{const fs=await import('node:fs');const main=fs.readFileSync(new URL('../monkey/main.js',import.meta.url),'utf8');const worker=fs.readFileSync(new URL('../firebase-messaging-sw.js',import.meta.url),'utf8');assert.match(main,/new URL\('\.\.\/firebase-messaging-sw\.js',import\.meta\.url\)/);assert.match(main,/serviceWorker\.register\(workerUrl/);assert.match(worker,/const APP_CACHE = 'tbm-app-shell-v11'/);assert.match(worker,/'monkey\/media-utils\.js'/);assert.match(worker,/notificationclick/);});

test('la biblioteca tiene Añadir con Importar mazo como primera acción y edición manual como acción secundaria',()=>{
  const main=read('monkey/main.js');
  assert.match(main,/data-action="add-menu"[^>]*aria-label="Añadir"[^>]*>.*data-action="import">Importar mazo/);
  assert.match(main,/data-action="create-card">Crear tarjeta/);
  assert.match(main,/data-action="save-card"/);
  assert.match(main,/type:isNew\?'create':'edit-note',entityType:isNew\?'card':'note'/);
  assert.match(main,/prepareNoteEdit\(/);
  assert.match(main,/tx=db\.transaction\(\['cards','notes','templates','operations','meta','media'\],'readwrite'\)/);
});

test('Añadir al reparto sube la versión del plan para que llegue al otro dispositivo',()=>{
  const main=read('monkey/main.js'),sync=read('monkey/sync.js');
  assert.match(main,/async function applyAddPlan\(r,extraDecks\)\{const p=cache\.settings\.loadPlan,today=todayKey\(\),now=Date\.now\(\);/);
  assert.match(main,/async function applyAddPlan[\s\S]*?createdAt:now,v:2,addedAt:now\}/,'los mazos nuevos deben nacer como versión posterior del reparto');
  assert.match(main,/today>p\.end\)\{await saveLoadPlan\(\{removed:true,createdAt:Date\.now\(\),v:2\}\)/,'al terminar el plazo el reparto también se retira con fecha nueva');
  assert.match(main,/if\(p\.v!==2\)\{await saveLoadPlan\(\{\.\.\.p,v:2,createdAt:Date\.now\(\)\}\);p=cache\.settings\.loadPlan;\}/,'los repartos antiguos se migran una sola vez');
  assert.match(sync,/const SETTINGS_KEYS=.*'loadPlan'/);
  assert.match(sync,/newerPlan\(cur,r\.s\?\.loadPlan\)/,'el plan sigue eligiéndose por su fecha en la sincronización');
  assert.match(sync,/local\.v===2&&remote\.v===2&&local\.start&&local\.start===remote\.start/,'los mazos añadidos en dos dispositivos se unen');
});

test('las versiones de aplicación, archivo de versión y caché del Service Worker permanecen alineadas',()=>{
  const html=read('index.html');
  const version=read('version.txt').trim();
  const sw=read('firebase-messaging-sw.js');
  assert.match(html,new RegExp(`const APPV='${version}'`));
  assert.match(html,new RegExp(`monkey/monkey\\.css\\?v=${version}`));
  assert.match(sw,/const APP_CACHE = 'tbm-app-shell-v11'/);
});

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
  assert.match(sw,/const response = isNavigation \? await fetch\(request\.url, \{cache: 'no-cache'/,'la página, sin la caché HTTP (10\/12)');assert.match(sw,/: await fetch\(request\);/);
  assert.match(sw,/cache\.add\(scoped\(f\)\)\.catch/);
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
  assert.match(fn,/renderFrame\(c\.frontHtml,c\.css,false,c\)/,'El enunciado usa el mismo render que al estudiar');
  assert.match(fn,/renderFrame\(shownBack\(c\),c\.css,false,c\)/,'La respuesta usa el mismo render que al estudiar');
  assert.match(fn,/data-action="preview-reveal">Mostrar respuesta</);
  assert.doesNotMatch(fn,/mk-ratings|data-action="answer"/,'No debe haber botones de Otra vez, Difícil o Bien');
}); 
test('la tarjeta buscada muestra un contador discreto de posición con el color de su estado',()=>{
  const m=read('monkey/main.js');
  const start=m.indexOf('function previewHTML()'),end=m.indexOf('function movePreview',start),fn=m.slice(start,end);
  assert.match(fn,/mk-session-line/,'El contador va en la misma zona que los del estudio');
  assert.match(fn,/mk-session-counts/);
  assert.match(fn,/previewList\.findIndex\(x=>x\.id===c\.id\)/);
  assert.match(fn,/previewList\.length\|\|1/);
  assert.match(fn,/c\.phase==='new'\?'new'/,'Nunca hecha: azul');
  assert.match(fn,/c\.phase==='learning'\|\|c\.phase==='relearning'/,'En aprendizaje: rojo');
  assert.match(fn,/c\.phase==='review'\?'review'/,'Aprendida: verde');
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
test('la lupa enseña el mismo directorio de mazos y al pulsar uno se recorren sus tarjetas',()=>{
  const m=read('monkey/main.js');
  assert.match(m,/function searchHTML\(\)\{treeSnapshot=buildTree\(/);
  assert.match(m,/treeRows\(treeSnapshot,0,'preview-deck'\)/);
  assert.match(m,/dirs\.hidden=q;/,'Al borrar la búsqueda vuelve a verse el directorio');
  assert.match(m,/case'preview-deck':openPreviewDeck\(id\)/);
  assert.match(m,/previewList=previewDeckCards\(id\)/);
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
test('el contador azul reparte el cupo con un pozo estable y baja al estudiar',()=>{
  const m=read('monkey/main.js');
  const start=m.indexOf('function dueCountsFor'),end=m.indexOf('\nasync function dailyCleanup',start),fn=m.slice(start,end);
  assert.match(fn,/const poolAll=all\+introAll/,'El pozo suma las nuevas restantes y las introducidas hoy');
  assert.match(fn,/quotaScope[^\n]*out\.new\+introScope/,'Cada mazo recibe su parte del cupo del pozo');
  assert.match(fn,/out\.new=Math\.max\(0,Math\.min\(out\.new,quotaScope-introScope\)\)/,'El azul descuenta las introducidas hoy');
});
test('las tarjetas se presentan como Monkey en móvil y como Anki en ordenador',()=>{
  const m=read('monkey/main.js');
  assert.match(m,/const CARD_MONKEY_LOOK=/);
  assert.match(m,/const CARD_ANKI_LOOK=/);
  assert.match(m,/function cardLookCss\(card,css\)/);
  assert.match(m,/matchMedia\('\(max-width:560px\)'\)/);
  assert.match(m,/renderFrame\(currentCard\.frontHtml,currentCard\.css,false,currentCard\)/);
  assert.match(m,/renderFrame\(c\.frontHtml,c\.css,false,c\)/);
});
test('Fallos oculta la barra de desplazamiento y admite dedo y flechas',()=>{
  const html=read('index.html');
  assert.match(html,/\.tj-face\{[^}]*scrollbar-width:none/);
  assert.match(html,/\.tj-face::-webkit-scrollbar\{display:none/);
  assert.match(html,/ArrowDown/);
  assert.match(html,/face\.scrollBy\(\{top:/);
  assert.match(html,/Math\.abs\(dy\)>10/,'Un gesto vertical no debe voltear la tarjeta');
});
test('el ranking corona al último ganador y acumula rayas por semanas ganadas',()=>{
  const html=read('index.html');
  assert.match(html,/function rankRows\(docs,m\)/);
  assert.match(html,/function winsInfo\(docs,cur,settled\)/);
  assert.match(html,/winsInfo\(docs,cur,dspCerrado\)/,'Las rayas solo cuentan semanas cerradas');
  assert.match(html,/if\(!L\.length\)return;/,'Una lectura vacía no borra los datos buenos');
  assert.equal((html.match(/collection\(F?S?\.?db,'ranking'\)/gi)||[]).length,1,'Solo el Panel lee la colección antigua: el ranking sale siempre de rk/todo');
  assert.match(html,/rkAll\.last=L/,'Se guarda la última lista buena del documento único');
  assert.match(html,/crown\.has\(r\.id\)\?' crowned'/);
  assert.match(html,/crown\.has\(r\.id\)\?CROWN:''/);
  assert.match(html,/tallyMarks\(nwin\)/);
  assert.match(html,/function tallyMarks\(n\)/);
  assert.match(html,/\.rkf \.ncell \.cr\{/);
  assert.match(html,/\.rkf \.tally\{/);
});
test('el ranking pinta tu fila al instante y no marca un envío fallido como enviado',()=>{
  const html=read('index.html');
  assert.match(html,/function withLocalRankRow\(docs,m\)/);
  assert.match(html,/pushRank\.flush\(\);[\s\S]{0,220}const localNow=\(\)=>/,'Al abrir el ranking se fuerza envio y se muestra la fila local');
  assert.match(html,/if\(RK\.docs\.length\|\|localNow\(\)\)\{drawRanking\(\);return\}/,'No se queda en "Cargando ranking" si ya hay datos locales');
  assert.match(html,/const docs=withLocalRankRow\(RK\.docs,m\)/);
  assert.match(html,/if\(server&&\(server\.resp\|\|0\)>\(local\.resp\|\|0\)\)return docs/);
  assert.match(html,/Promise\.all\(\[rkSet\(body\),legacy\]\)/);
  assert.match(html,/return pushRankNow\((true)?\)/);
  assert.match(html,/pushRank\._fail=true[\s\S]{0,220}pushRank\.busy=null[\s\S]{0,220}if\(failed\)\{pushRank\(\);return\}/);
  assert.match(html,/if\(e&&e\.code==='not-found'\)return fs\.setDoc[\s\S]{0,300}?throw e;/);
});
test('el ranking guarda el historial de semanas sin crecer con las respuestas antiguas',()=>{
  const html=read('index.html');
  const start=html.indexOf('function rkTrim'),end=html.indexOf('\n',start),fn=html.slice(start,end);
  assert.match(fn,/o\[k\]=k>=p\?v:\{neta:v\.neta,resp:v\.resp,ok:v\.ok/);
  assert.match(fn,/\.\.\.\(v\.des\?\{des:v\.des\}:\{\}\)/);
  assert.doesNotMatch(fn,/if\(w\[m\]\)o\[m\]=w\[m\];if\(w\[p\]\)o\[p\]=w\[p\]/,'Ya no se tiran las semanas anteriores');
});
test('al reimportar un mazo se borran sus generaciones anteriores (no crece el almacenamiento)',()=>{
  const a=read('monkey/anki-import.js');
  assert.match(a,/for\(const g of priorSourceGenerations\)if\(g!==record\.generation\)await cleanupStagedGeneration\(db,g,IMPORT_GENERATION_STORES\)/);
});
test('la tarjeta abierta desde Buscar se edita con E igual que en el estudio',()=>{
  const m=read('monkey/main.js');
  const start=m.indexOf('function previewHTML()'),end=m.indexOf('let hydrateRun=0;',start),fn=m.slice(start,end);
  assert.match(fn,/data-action="edit-current"/);
  assert.match(fn,/editableSides\(c\)/);
  assert.match(fn,/editorInlineHTML\(c\)/);
  assert.match(fn,/inlineEditBarHTML\(\)/);
  const ks=m.indexOf('function studyKey'),ke=m.indexOf('function onFrameMessage',ks),keys=m.slice(ks,ke);
  assert.match(keys,/view==='card'\)\{if\(!ctrl&&\(k==='e'\|\|k==='E'\)\)/,'E abre la edición en la tarjeta buscada');
  assert.match(m,/const sourceCard=inline\?\(view==='card'\?previewCard:currentCard\):editingCard/,'Guardar usa la tarjeta abierta');
  assert.match(m,/\(view==='study'\|\|view==='card'\)&&editing/,'Salir mientras se edita una tarjeta también avisa');
  assert.match(m,/storePastedImage\(new Uint8Array\(e\.data\.monkeyPasteImage\),view==='card'\?previewCard/,'Pegar una imagen usa la tarjeta abierta');
});
test('el autocorrector local tiene botón visible, Ctrl+7, revisión y guardado sin reiniciar repasos',()=>{
  const m=read('monkey/main.js'),sw=read('firebase-messaging-sw.js'),priv=read('privacidad.html');
  assert.match(m,/from '\.\/spell\.js\?v=\d+'/);
  assert.match(m,/Ctrl\+7 ortografía/);
  assert.match(m,/data-action="spell-editor"[^>]*>(?:\$\{ICON\.spell\})?(?:<span>)?Corregir ortografía/);
  assert.match(m,/data-action="spell-review">.{0,90}Revisar ortografía/);
  assert.match(m,/if\(mk&&e\.key==='7'\)/,'Ctrl+7 también funciona dentro de la tarjeta editable');
  assert.match(m,/monkeySpellRequest/,'El botón del editor en línea pide el texto al iframe');
  assert.match(m,/if\(view==='spell'\)v\.innerHTML=spellReviewHTML\(\)/);
  assert.match(m,/function restoreEditSnapshot\(/,'Deshacer una corrección no reinicia el progreso');
  assert.match(m,/prepareNoteEdit\(\{note,fields,tags:note\.tags\|\|\[\]/,'Guardar una corrección usa el flujo atómico de notas');
  assert.match(m,/type:'edit-note'/);
  assert.ok(sw.includes("'monkey/spell.js'"));
  assert.ok(sw.includes("'monkey/vendor/typo/typo.mjs'"));
  assert.match(sw,/woff2\?\|aff\|dic/,'El diccionario se guarda en la caché al usarlo por primera vez');
  assert.ok(fs.existsSync(path.join(root,'monkey/spell/es_ES.aff')));
  assert.ok(fs.existsSync(path.join(root,'monkey/spell/es_ES.dic')));
  assert.match(priv,/Typo\.js/);
  assert.match(priv,/LibreOffice\/Apache OpenOffice/);
  assert.match(priv,/no se envía a ningún servicio externo/);
});
test('la ortografía se avisa durante el estudio sin interrumpir el repaso',()=>{
  const m=read('monkey/main.js');
  assert.match(m,/function refreshStudySpell\(/);
  assert.match(m,/id="mk-study-spell"/);
  assert.match(m,/id="mk-study-spell-panel"/);
  assert.match(m,/data-action="study-spell"/);
  assert.match(m,/function applyStudySpellFix\(/);
  assert.match(m,/La tarjeta conserva su progreso/);
  assert.match(m,/if\(view==='study'\|\|view==='card'\)scheduleStudySpell\(\)/,'La tarjeta se revisa después de pintarse');
  assert.match(m,/function scheduleStudySpell\(/);
  assert.match(m,/new Worker\(spellWorkerUrl\(\),\{type:'module'\}\)/,'El análisis no debe bloquear el pase de tarjeta');
  assert.match(m,/function analyzeInSpellWorker\(/);
  assert.ok(fs.existsSync(path.join(root,'monkey/spell-worker.js')));
});
test('la revisión ortográfica corrige varias palabras de una vez y se deshace junto',()=>{
  const m=read('monkey/main.js');
  assert.match(m,/function spellGroups\(/);
  assert.match(m,/data-action="spell-fix-all"/);
  assert.match(m,/fixSpellGroups\(spellGroups\(\)\.filter\(g=>g\.safe\)\)/,'«Corregir todas» solo toca las seguras');
  assert.match(m,/data-action="spell-undo-fix"/);
  assert.match(m,/type:'edit-batch'/);
  assert.match(m,/function restoreEditBatchSnapshot\(/);
  assert.equal((m.slice(m.indexOf('async function fixWords('),m.indexOf('async function fixWords(')+4000).match(/db\.transaction\(/g)||[]).length>=1,true,'Se guarda en una sola transacción');
});
test('la revisión distingue correcciones seguras de dudas y también revisa las seguras',()=>{
  const m=read('monkey/main.js');
  const start=m.indexOf('function spellScanCard'),end=m.indexOf('\n',start),fn=m.slice(start,end);
  assert.match(fn,/spellAllIssues/,'La revisión global no se limita a las dudas ambiguas');
  assert.doesNotMatch(fn,/result\.pending/);
  assert.match(m,/lista\('Corrección segura',si/);
  assert.match(m,/lista\('Para decidir',no\)/);
  assert.match(m,/Quitar palabra repetida/);
});
test('la web enlaza Privacidad y se presenta bien al compartir',()=>{
  const html=read('index.html');
  assert.match(html,/<meta name="description" content="[^"]+"/);
  assert.match(html,/<link rel="canonical" href="https:\/\/mefolloalbarbas.github.io\/test-bombero\/">/);
  assert.match(html,/<meta property="og:image" content="[^"]+og-v4.jpg">/);
  assert.match(html,/<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html,/<link rel="preconnect" href="https:\/\/fonts.googleapis.com">/);
  // 11/12: Privacidad se enlaza en la entrada y bajo el pie de Inicio; el usuario quita el de «Sincronización y copias» de Monkey.
  assert.match(html,/href="privacidad.html"/);
  assert.doesNotMatch(read('monkey/main.js'),/href="privacidad.html"/);
  assert.ok(fs.existsSync(path.join(root,'img/og-v4.jpg')));
  const priv=read('privacidad.html');
  assert.match(priv,/prefers-color-scheme:dark/);
  assert.match(priv,/href="\.\/"/);
});
test('el acceso pide nombre y PIN con etiquetas y permite enseñar el PIN',()=>{
  const html=read('index.html');
  assert.match(html,/<label class="sr" for="nm">/);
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
  assert.match(html,/if\(!force&&Date\.now\(\)-t<10\*6e4\)return/,'la copia para el PIN debe esperar 10 min');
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

test('Toledo y Asturias ocultas por ahora (16/12)',()=>{
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/const OPO_OCULTAS=\['toledo','asturias'\]/);
  assert.match(html,/data-opo="toledo" aria-checked="false" hidden>/);
  assert.match(html,/data-opo="asturias" aria-checked="false" hidden>/);
  assert.match(html,/!OPO_OCULTAS\.includes\(v\)\?v:'madrid'/,'quien la tenía guardada vuelve a Madrid');
});
test('Fallos se agrupa en Legislación, CTE + Vehículos, Bomberil y Edificaciones',()=>{
  const html=read('index.html'),a=html.indexOf('const GRUPOS_FALLOS='),b=html.indexOf('\n',html.indexOf('const grupoFallo='));
  const [g,orden]=new Function(`${html.slice(a,b)}return [grupoFallo,Object.keys(GRUPOS_FALLOS)];`)();
  assert.deepEqual(orden,['Legislación','CTE + Vehículos','Bomberil','Edificaciones']);
  assert.deepEqual(['Procedimiento administrativo','Protección civil','CTE DB-SI','Vehículos','NRBQ','Técnicas de estabilización'].map(g),['Legislación','Legislación','CTE + Vehículos','CTE + Vehículos','Bomberil','Edificaciones']);});
test('la foto del ranking se amplía al tocarla y mantener pulsado sigue marcando favorito',()=>{
  const html=read('index.html');
  assert.match(html,/cara\(r\.id,r\.n,true\)/);
  assert.match(html,/if\(!larga\)foto\.setAttribute\('aria-pressed'/);
});
