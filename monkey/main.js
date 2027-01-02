import '../texto.js?v=1';
import {DEFAULT_CONFIG,topeDe,setTopeVerde,answerCard,previewAnswers,formatInterval,classifyCard,masteryIndex,localDayKey,DAY_MS,effectiveFactor,instantForDayStart,elapsedEffectiveDays,addEffectiveDays,dayNumber,keyFromDayNumber,diasDeEstudio,shiftEffective} from './core.js?v=1';
import {openMonkeyDB,avisoPestanas,getAll,repasosDesde,getAllPorTandas,getOne,putOne,cambiarFilas,guardarEdicion,deleteOne,listDeckTree,descendantDeckIds,getCardsForDeck,logOperation,recordIncident,softDeleteMany,undoDeleteMany,pruneOperations,storageEstimate,requestPersistentStorage,getMedia,putMedia,deleteMedia,withProfileLock,getAllEmpaquetado} from './storage.js?v=1';
import * as drive from './drive.js?v=1';
import {createSync} from './sync.js?v=1';
import {crearColeccion} from './coleccion.js?v=1';
import {crearHoy} from './hoy.js?v=1';
import {crearSesion} from './sesion.js?v=1';
import {crearTeatro} from './teatro.js?v=1';
import * as Comprobar from './comprobar.js?v=1';
import * as Plan from './plan.js?v=1';
import {BLOQUES,BLOQUES_BCM,crearArbol,idMazo,ordenDeBases,sinAlfa} from './arbol.js?v=1';
import {mazoOscuro,cssDeDia,htmlDeDia} from './colores.js?v=1';
import {ficha,fichaCss,letraFicha,cargaLetra} from './ficha.js?v=1';
import {datos as datosLarga,monta as montaLarga,tecla as teclaLarga,olvida as olvidaLarga,mitad} from './larga.js?v=1';
import {crearEnlaces} from './enlaces.js?v=1';
import {motor,estudioCss,EDITA_CSS} from './estudio.js?v=1';
import {atrasada,correrDias,countPending,estimateObservedCosts,rebalanceSchedule,safeAdvanceCandidates} from './planner.js?v=1';
import {buildIndex as mnBuild,searchDigits as mnSearch,CODE_TABLE as MN_CODE} from './mnemo.js?v=1';
import {prepararReparto,metaJulio,previsionCarga,fallosReales,visitas} from './reparto.js?v=1';
import {ola,lector} from './ola.js?v=1';
import {parseSearch,searchCards,parecidas,prepararTexto,normalizeSearch,sinMarca} from './search.js?v=1';
import {analyzeAnkiFile,stageAndActivateImport,recoverInterruptedImports,mediaIdentity,replaceFields,mapMediaRefs} from './anki-import.js?v=1';
import {prepareNoteEdit,findCardTemplate,renderFromTemplate} from './note-editor.js?v=1';
import {TIPOS,ORDEN_TIPOS,normalizar,esTipoMonkey,camposVacios,ordinales,nombreTarjeta,pintar,pintarEditable,ayudaCampo,limpiarCampo,faltaParaGuardar,convertir,leerZonas,gruposZonas,completarReverso,TOLERANCIA_DEFECTO} from './note-types.js?v=1';
import {exportMonkeyBackup,restoreMonkeyBackup,mergeActiveRows} from './backup.js?v=1';
import {sha256 as sha256hex} from './zip-reader.js?v=1';
import {sniffMediaBytes,EDITOR_MEDIA_MAX_BYTES,miaDe,encoge,MIAS} from './media-utils.js?v=1';
import {APARTADAS} from './apartadas.js?v=1';
import {abrirGuia} from './guia.js?v=1';
import {crearMazosAlDia} from './aldia.js?v=1';
import {crearTablas} from './tablas.js?v=1';
import {topeDia} from './abiertos.js?v=1';
import {pintaTemas} from './elige-tema.js?v=1';
import {ponerMazo,faltaTexto,mazosPuestos,revisarAlAbrir,heredar,mudadas,cerrado} from './plataforma.js?v=1';

// Si Monkey ya se ha cerrado (root = null), las búsquedas devuelven «nada» en vez de romper.
const $=(s,r=document)=>r?r.querySelector(s):null,$$=(s,r=document)=>r?[...r.querySelectorAll(s)]:[];
// Cada oposición usa su propia base local. El prefijo «toledo_» impide que sus mazos,
// tarjetas y repasos se mezclen con los de Madrid aunque compartan el mismo perfil.
// «Ver como alumno» (Pedro, 18/12): el administrador ve Monkey como alguien sin el temario, con la demo, en una colección aparte
// (otra base de datos) que no se sincroniza ni recibe sus mazos. Su Monkey de verdad no se toca.
// Administrador: el código del Panel en este dispositivo o, si no lo ha puesto aquí, que el servidor le trate como dueño de los mazos.
const esDueno=(ctx=window.MonkeyContext?.()||{})=>{if(ctx.admin)return true;try{return !!ctx.pid&&localStorage.getItem('mk-dueno')===ctx.pid;}catch{return false;}};
const alumno=(ctx=window.MonkeyContext?.()||{})=>{if(!esDueno(ctx))return false;try{return localStorage.getItem('mk-alumno')==='1';}catch{return false;}};
const scopeAhora=()=>window.MonkeyContext?.()?.scope||'';
const scopedUser=ctx=>`${ctx.scope?ctx.scope+'_':''}${alumno(ctx)?'alumno_':''}${ctx.pid||ctx.uid||'local'}`;
// La nube de Cloudflare guarda aparte Madrid y la Comunidad de Madrid (24/12); Toledo y Asturias siguen en Firestore.
const nubeDe=ctx=>{const n=window.MonkeyNube;return !n?null:!ctx.scope?n:ctx.scope==='bcm'?(ruta,datos)=>n('/bcm'+ruta,datos):null;};
// Lo que se envía a una nube sale siempre de su colección: si entretanto se ha abierto la de otra oposición, no se envía nada.
const suya=d=>({getDb:()=>d,getCache:()=>{if(d!==db)throw new Error('Ya está abierta otra colección.');return cacheEntera;}});
const esc=globalThis.Texto.esc;
const uid=()=>globalThis.crypto?.randomUUID?.()||`m-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const formatBytes=n=>{if(!Number.isFinite(n)||n<0)return '—';const units=['B','KB','MB','GB','TB'];let i=0,v=n;while(v>=1024&&i<units.length-1){v/=1024;i++;}return `${new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(v)} ${units[i]}`;};
let root=null,db=null,dbUser=null,rootObserver=null,view='library',deckId=null,deckName='',currentCard=null,revealed=false,busy=false,searchQuery='',searchResults=[],previewCard=null,previewRevealed=false,previewList=[],previewDeckName='',editing=false,importAbort=null,importState=null,objectUrls=[],keyHandler=null,editorSessionMediaIds=[];
let cache={decks:[],cards:[],apartadas:[],notes:[],templates:[],reviews:[],media:[],daily:[],tombstones:[],observedCosts:{reviewPerCard:1.15,newPerNewCard:3,shortStep:1},settings:{...DEFAULT_CONFIG},activeCollections:[]};let rootBound=false;

// La colección se lee una vez y se queda en memoria: al ir a Hoy y volver, Monkey está listo al momento (22/12; antes se leía entera cada vez).
// Se vuelve a leer si otra pestaña ha escrito (avisoPestanas) o si se salió a medias de una importación.
let datos=null;
function traeDatos(user){if(datos?.user===user&&!datos.vieja)return datos.p;const yo=datos={user};
  yo.p=(async()=>{if(!db||dbUser!==user){if(db)db.close();mediaUrlCache.clear();mediaUrlBytes=0;mediaByNameLen=-1;db=await openMonkeyDB(user);dbUser=user;avisoPestanas(db,()=>{if(datos)datos.vieja=true;});db.onclose=()=>{if(!root)db=datos=null;};/* el móvil puede cerrar la base en segundo plano */}
    await withProfileLock(db,'maintenance',()=>recoverInterruptedImports(db));await loadCache(true);historial=traerHistorial().catch(e=>console.warn('[Monkey] historial',e));})();
  yo.p.catch(()=>{if(datos===yo)datos=null;});return yo.p;}
// La web la llama al rato de abrirse, sin pintar nada: así, al entrar en Monkey, ya está leído.
export async function adelanta(){const ctx=window.MonkeyContext?.()||{};if(!root&&!datos&&ctx.pid){await traeDatos(scopedUser(ctx));if(!root)mazosAlDia.alDia().catch(e=>console.warn('[Monkey] mazos de la plataforma:',e));}}
// Para la mascota (1/1): de cada tarjeta, su número de Anki y las veces olvidada.
export async function mascotaCartas(){const ctx=window.MonkeyContext?.()||{};if(!ctx.pid)return null;if(!root)await traeDatos(scopedUser(ctx));return cache.cards.filter(c=>!c.deletedAt&&!c.conflict).map(c=>({id:c.id,s:String(c.sourceCardId||''),l:Number(c.lapses)||0}));}
// Enseña las que ha pedido, como al hojear un mazo: sin calificar ni mover el calendario.
async function veLista({ids,nombre}){const porId=new Map(cache.cards.map(c=>[c.id,c]));let L=ids.map(id=>porId.get(id)).filter(Boolean);const falta=L.filter(faltaTexto);
  if(falta.length)await mazosAlDia.trae(falta).catch(e=>console.warn('[Monkey] mascota',e));
  L=L.filter(c=>!faltaTexto(c));if(!L.length||!root)return;previewVolver='library';extVista=false;previewList=L;previewDeckName=nombre;previewCard=L[0];previewRevealed=false;editing=false;editingHtml=false;view='card';renderView();attachFrameBridge();}
export async function mount(target){
  navigator.serviceWorker?.ready.then(r=>r.active?.postMessage('monkey-abierto')).catch(()=>{});   // guarda las animaciones y las palabras para usarlas sin conexión
  if(root&&root!==target)unmount();root=target;const ctx=window.MonkeyContext?.()||{};const user=scopedUser(ctx);
  if(!letraFicha)cargaLetra();leeOrden();leeDemoDe();
  if(!(db&&dbUser===user))pintarFoto(user);
  // Register the existing site worker (the same file used by Firebase Messaging) so its app-shell cache is available offline.
  if('serviceWorker' in navigator){const workerUrl=new URL('../firebase-messaging-sw.js',import.meta.url);navigator.serviceWorker.register(workerUrl,{updateViaCache:'none'}).catch(e=>console.warn('[Monkey] No se pudo activar la caché offline:',e));}
  await traeDatos(user);if(root!==target){if(!target.isConnected)return;root=target;}/* se salió y se volvió mientras se leía */await migrarPlan();if(cache.settings.needsRecount)await recountEffective().catch(e=>console.warn('[Monkey] recuento',e));if(cache.settings.needsStrictCap){await capStrict().catch(e=>console.warn('[Monkey] tope estricto',e));await coleccion.ajustar({needsStrictCap:false});}if(!cache.settings.cap16V1){await capLongIntervals().catch(e=>console.warn('[Monkey] tope 16 días',e));await coleccion.ajustar({cap16V1:true});}if(cache.settings.needsRebalance)await rebalanceAll().catch(e=>console.warn('[Monkey] reparto',e));loadUndo();let resume=null;try{resume=sessionStorage.getItem(studyKey2());}catch(e){}view='library';empiezaCarga();startSyncWhenReady();dailyCleanup().catch(()=>{});cargarOrdenTemas().catch(e=>console.warn('[Monkey] orden de temas',e));requestPersistentStorage().catch(()=>{});render();{const p=window.MK_PENDIENTE;window.MK_PENDIENTE=null;if(p&&view==='library'){const b=[...root.querySelectorAll('[data-action]')].find(x=>x.dataset.action===p.a&&(x.dataset.id||'')===p.id);b?.click();}}{const l=window.MK_LISTA;window.MK_LISTA=null;if(l)veLista(l).catch(showError);}if(drive.configured())drive.load().then(ok=>{if(!ok||!root)return;if(view==='library'||view==='settings')renderView();driveWork().catch(driveFail);});if(resume&&(resume.startsWith('bloque:')||cache.decks.some(d=>d.id===resume&&!d.deletedAt)))startStudy(resume).catch(showError);window.MonkeyUnmount=unmount;window.MonkeyRoot=()=>root;
  if(typeof MutationObserver!=='undefined'&&!rootObserver){rootObserver=new MutationObserver(()=>{if(root&&!root.isConnected)unmount();});rootObserver.observe(document.documentElement,{childList:true,subtree:true});}
}
function unmount(){histPushed=false;ignorePop=0;if(sync){const s=sync;sync=null;s.flushNow().finally(()=>s.stop());}clearTimeout(syncWait);discardEditorMedia().catch(()=>{});if(waitTimer)clearTimeout(waitTimer);waitTimer=null;importAbort?.abort();if(importState&&datos)datos.vieja=true;importState=null;for(const u of objectUrls)URL.revokeObjectURL(u);objectUrls=[];if(root&&rootBound){root.removeEventListener('click',onClick);root.removeEventListener('change',onChange);root.removeEventListener('focusout',rememberEditorField);root.removeEventListener('dragover',onDragOver);root.removeEventListener('dragleave',onDragLeave);root.removeEventListener('drop',onDrop);root.removeEventListener('pointerdown',onDeckPointerDown);root.removeEventListener('contextmenu',onDeckContext);}rootBound=false;root=null;currentCard=null;sesion.cerrar();view='library';previewCard=null;previewRevealed=false;previewList=[];previewDeckName='';}
// Al abrir (rapido) se pinta con las respuestas del último día; el historial entero, que tardaba tanto como todo lo demás, llega justo
// después. Quien lo necesite completo («Tu plan») espera a «historial».
let historial=Promise.resolve();
async function traerHistorial(){const d=db,quieto=()=>new Promise(r=>window.requestIdleCallback?requestIdleCallback(r,{timeout:800}):setTimeout(r,50));
  for(;;){await quieto();if(d!==db)return;const v=d.tareasV,[base,gen,g]=await Promise.all([getAllPorTandas(d,'reviews'),getAllPorTandas(d,'generationReviews'),getOne(d,'meta','activeGenerationIds')]),a=await getOne(d,'meta','activeCollectionIds');if(d!==db)return;
    if(d.tareasV!==v){await new Promise(r=>setTimeout(r,3000));continue;}   // se ha respondido o deshecho mientras se leía: otra vez, pero no seguida: leer sin parar frenaba cada respuesta (22/12)
    const hoy=todayReviews(null).length;cache.reviews=mergeActiveRows(base,gen,{activeGens:new Set(g?.value||[]),activeIds:new Set(a?.value||[]),store:'reviews'});cache.historialCompleto=true;
    if(root&&(view==='statistics'||view==='library'&&todayReviews(null).length!==hoy))renderView();return;}}
async function loadCache(rapido=false){
  const [decks,cards,notes,media,daily,settings,active,activeGens,gd,gn,gc,gs,gDaily,tombstones,baseReviews,generatedReviews,baseTemplates,generatedTemplates]=await Promise.all([getAll(db,'decks'),getAll(db,'cards'),getAll(db,'notes'),getAll(db,'media'),getAll(db,'daily'),getOne(db,'settings','config'),getOne(db,'meta','activeCollectionIds'),getOne(db,'meta','activeGenerationIds'),getAll(db,'generationDecks'),getAllEmpaquetado(db,'generationNotes'),getAllEmpaquetado(db,'generationCards'),getAll(db,'generationSettings'),getAll(db,'generationDaily'),getAll(db,'tombstones'),
    rapido?repasosDesde(db,Date.now()-26*36e5):getAll(db,'reviews'),rapido?[]:getAll(db,'generationReviews'),getAll(db,'templates'),getAll(db,'generationTemplates')]);
  const ids=new Set(active?.value||[]),gens=new Set(activeGens?.value||[]),P=await mazosPuestos(db),demo=Object.keys(P).find(k=>P[k].demo),suyos=Object.keys(P).some(k=>k!==demo),
    sinAcceso=c=>!!cache.cerrado&&c.source==='anki'&&c.collectionId!==demo&&!!P[c.collectionId],aparte=c=>c.source==='anki'&&c.collectionId!==demo&&APARTADAS.has(String(c.sourceCardId))||sinAcceso(c);
  cache.cerrado=suyos?await cerrado(db):'';   // sin acceso a los mazos del temario se apartan: no se ven ni salen a estudiar, pero siguen guardados y sincronizando
  cache.decks=mergeActiveRows(decks,gd,{activeGens:gens,activeIds:ids,store:'decks'});cache.notes=mergeActiveRows(notes,gn,{activeGens:gens,activeIds:ids,store:'notes'});{const L=mergeActiveRows(cards,gc,{activeGens:gens,activeIds:ids,store:'cards'});cache.apartadas=L.filter(aparte);cache.cards=cache.apartadas.length?L.filter(c=>!aparte(c)):L;
    const quedan=new Set(cache.cards.filter(c=>!c.deletedAt).map(c=>c.deckId));cache.mazosAparte=new Set(cache.apartadas.map(c=>c.deckId).filter(id=>!quedan.has(id)));}
  cache.reviews=mergeActiveRows(baseReviews,generatedReviews,{activeGens:gens,activeIds:ids,store:'reviews'});cache.historialCompleto=!rapido;cache.templates=mergeActiveRows(baseTemplates,generatedTemplates,{activeGens:gens,activeIds:ids,store:'templates'});cache.media=media.filter(x=>!ids.size||ids.has(x.collectionId)||x.collectionId==='manual'||x.collectionId===MIAS);cache.driveFiles=(await getOne(db,'settings','driveFiles'))?.value||{};cache.driveLocal=(await getOne(db,'settings','driveLocal'))?.value||{applied:{},out:{},rm:{}};cache.tombstones=tombstones.filter(x=>!x.undone).sort((a,b)=>b.deletedAt-a.deletedAt);const dailyMap=new Map();for(const x of gDaily)if(gens.has(x.generation)&&(!ids.size||ids.has(x.collectionId)))dailyMap.set(x.day,x);for(const x of daily)dailyMap.set(x.day,x);cache.daily=[...dailyMap.values()].sort((a,b)=>a.day.localeCompare(b.day));const genConfig=gs.find(x=>gens.has(x.generation)&&x.key==='config');cache.settings=migrateSettings({...DEFAULT_CONFIG,...(settings?.value||genConfig?.value||{}),week:{...DEFAULT_CONFIG.week,...(settings?.value?.week||genConfig?.value?.week||{})}});cache.settings.capacityTarget=Infinity;cache.settings.capacityAdaptive=Infinity;topeVerde();/* sin tope de repasos (2/12) */cache.observedCosts=estimateObservedCosts(cache.daily,{weekFactors:cache.settings.week});cache.activeCollections=[...ids];
  cache.enOrden=suyos&&!!(await getOne(db,'settings','acceso'))?.value?.enOrden;   // los temas, en el mismo orden para todos (abiertos.js)
  cache.plataforma=new Set(Object.keys(P));cache.demo=demo||null;
  cache.remoteDaily=remoteDailySum((await getOne(db,'settings','syncDaily'))?.value);cache.otros=(await getOne(db,'settings','syncHistorial'))?.value||{};sync?.schedule();
  rutasTarjetas();
  empaquetarLuego();
}
// Las de Monkey y las apartadas: para sincronizar y poner al día los mazos, que si no las darían por perdidas.
let todasDe=null,todasL=[];function todasLasCartas(){if(!cache.apartadas.length)return cache.cards;if(todasDe!==cache.cards){todasDe=cache.cards;todasL=[...cache.cards,...cache.apartadas];}return todasL;}
const cacheEntera=Object.create(cache,{cards:{get:todasLasCartas}});
// Copia rápida de la colección: se rehace en un worker, a los 4 s de leer o cambiar la colección y al salir de la web. Antes la hacía la
// pantalla tras medio minuto en la biblioteca: si se entraba a estudiar no se rehacía, y abrir tardaba el doble (22/12).
let empaquetarT=0,empaquetador=null;
function empaquetarLuego(){clearTimeout(empaquetarT);empaquetarT=setTimeout(empaquetarYa,4000);}
function empaquetarYa(){clearTimeout(empaquetarT);if(!db||empaquetador||typeof Worker==='undefined')return;const w=empaquetador=new Worker(new URL('./empaqueta-worker.js?v=1',import.meta.url),{type:'module'}),fin=x=>{w.terminate();empaquetador=null;if(x)console.warn('[Monkey] copia rápida',x);};
  w.onmessage=e=>fin(e.data.error);w.onerror=e=>fin(e.message||'error');w.postMessage(db.name);}
const topeVerde=()=>setTopeVerde(maxGap());
// Ruta de mazos de cada tarjeta («Tema 18::Extensión»): depende de los nombres y del árbol de mazos.
function rutasTarjetas(){const deckById=new Map(cache.decks.map(d=>[d.id,d]));for(const c of cache.cards){const p=[];let d=deckById.get(c.deckId),guard=0;while(d&&guard++<30){p.unshift(d.name);d=deckById.get(d.parentId);}c.deckPath=p.join('::');c.deckName=c.deckPath;}}
// Temas, bloques, extensiones y qué entra al estudiar un mazo: monkey/arbol.js (tests/arbol.test.js). Tras cambiar mazos o tarjetas, arbol.rehacer().
const nomBloques=()=>scopeAhora()==='bcm'?BLOQUES_BCM:BLOQUES;
const arbol=crearArbol({cache,admin:()=>soyAdmin(),nombres:nomBloques}),{posTema,numTema,nombreFila,enPuerta,esDemo,bloques,nodoVisible,collectDesc,scopeCon,cartasDe,extDe,sinEnchufar,parDeTarjeta}=arbol;
// Lo que ya se ha contestado con «Ahora no» (unir extensiones, separar mazos) no se vuelve a ofrecer.
const dichoNo=k=>{try{return JSON.parse(localStorage.getItem(k)||'[]');}catch{return [];}},sugerenciasExt=()=>arbol.sugerencias(dichoNo('mk-ext-no')),mazosMezclados=()=>arbol.mazosMezclados(dichoNo('mk-sep-no'));
// Cambios de la biblioteca: memoria → pintar → guardar → sincronizar, en monkey/coleccion.js (tests/coleccion.test.js).
const coleccion=crearColeccion({cache,almacen:{guardar:(t,f)=>putOne(db,t,f),cambiar:(t,L)=>cambiarFilas(db,t,L),editar:e=>guardarEdicion(db,e),borrar:L=>softDeleteMany(db,L),recuperar:L=>undoDeleteMany(db,L)},derivar:t=>{if(t==='settings')return topeVerde();cache.cards=[...cache.cards];/* lista nueva: lo calculado con la anterior (el techo) ya no vale */if(t==='papelera')arbol.rehacer();else rutasTarjetas();},pintar:()=>renderView(),sincronizar:()=>sync?.schedule()});
// Lo que toca hoy: los límites del día y los números azul, rojo y verde, en monkey/hoy.js (tests/hoy.test.js). La lista de hoy la lleva monkey/sesion.js (tests/sesion.test.js) con esos mismos límites.
const deHoy=crearHoy({cache,arbol,hoy:()=>todayKey(),ampliada:()=>sesion.fila?.day===todayKey()&&sesion.fila?.extended>0,bcm:()=>scopeAhora()==='bcm',provisional:()=>nuevasSinPlan()});
const sesionDeVerdad=crearSesion({cache,base:()=>db,reglas:{...deHoy,vigente:f=>vigente(f),traer:(tareas,porId)=>traerTexto(tareas,porId)}});
// La demo se estudia con una sesión que no guarda nada (Pedro, 24/12: «es solo una demo de demostración, un teatrillo»). «sesion» es la que esté abierta.
const teatro=crearTeatro({cartas:ids=>cache.cards.filter(c=>ids.has(c.deckId)&&!c.deletedAt&&!c.conflict).sort((a,b)=>(a.sourceOrder??0)-(b.sourceOrder??0)),hoy:()=>todayKey(),traer:(tareas,porId)=>traerTexto(tareas,porId)});
let sesion=sesionDeVerdad;
const ICON={guia:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 1 1 3.700 2.400c-.8.4-1.200 1-1.200 1.900M12 16.800v.1"/></svg>',ajustes:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/></svg>',descargar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>',
  subir:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4"/><path d="m7 9 5-5 5 5"/><path d="M5 20h14"/></svg>',
  revisar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
plan:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V13M10 20V8M16 20V4M22 20V11"/></svg>',importar:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4 19.5h16"/></svg>',mazo:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 4 9 5-9 5-9-5 9-5ZM3 14l9 5 9-5"/></svg>',foto:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 5 5ZM4 16.5l4.8-4.8 3.5 3.5 2.7-2.7 4.8 4.5"/><path d="M15.5 9.2v.1"/></svg>',mas:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',cloudOk:'<svg class="c-ok" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 8a4.5 4.5 0 0 1 0 9.98"/><path d="m9 13 2.2 2.2L15.5 11"/></svg>',tools:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="3.5"/></svg>',code:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/><path d="m13.5 4-3 16"/></svg>',search:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',more:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/></svg>',plus:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',brain:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5.5c-.6-1.6-2-2.5-3.6-2.5C6.3 3 4.7 4.6 4.7 6.6c-1.5.5-2.6 2-2.6 3.7 0 1 .4 2 1 2.6-.6.7-1 1.6-1 2.6 0 2 1.5 3.6 3.4 3.8.5 1.6 2 2.7 3.7 2.7 1.5 0 2.8-.9 3.4-2.1"/><path d="M12 5.5c.6-1.6 2-2.5 3.6-2.5 2.1 0 3.7 1.6 3.7 3.6 1.5.5 2.6 2 2.6 3.7 0 1-.4 2-1 2.6.6.7 1 1.6 1 2.6 0 2-1.5 3.6-3.4 3.8-.5 1.6-2 2.7-3.7 2.7-1.5 0-2.8-.9-3.4-2.1"/><path d="M12 5.5v15.8M8.6 8.6c1 .2 1.8 1 2 2M4.9 12.9c1.2-.6 2.6-.4 3.6.4M15.4 8.6c-1 .2-1.8 1-2 2M19.1 12.9c-1.2-.6-2.6-.4-3.6.4M8.2 17.1c.8-.6 1.9-.7 2.8-.2M15.8 17.1c-.8-.6-1.9-.7-2.8-.2"/></svg>',sync:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 21v-5h-5"/></svg>',edit:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',undo:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',pausa:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/></svg>',trash:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>'};
// Apartados de Monkey (Pedro, 22/12: «me gustó la idea, quiero llevarla a cabo»), en vez del menú «Herramientas». En el móvil, esta fila; en el
// ordenador, bajo Monkey en el menú lateral (MkLateral, en index.html), que pulsa los botones de esta fila aunque no se vean.
const SECS=[['library','Mazos'],['plan','Plan'],['statistics','Cómo vas'],['tarjetas','Tarjetas'],['search','Buscar'],['settings','Ajustes']];
const secDe=()=>({library:'library',study:'library',card:previewVolver,search:'search',statistics:'statistics',plan:'plan',settings:'settings',transfer:'settings'})[view]||'tarjetas';
let secAntes='library',volverA='library';   // volverA: a dónde se vuelve al salir de crear una tarjeta
function secsHTML(){return `<nav class="mk-secs" aria-label="Apartados de Monkey">${SECS.map(([a,t])=>`<button data-action="sec" data-id="${a}"${a===secDe()?' aria-current="page"':''}${a==='settings'?` aria-label="${t}" title="${t}">${ICON.ajustes}`:`>${t}`}</button>`).join('')}</nav>`;}
// Marca el apartado abierto; al cambiar, la raya se desliza y el contenido entra por el lado al que se va.
function marcaSec(){const a=secDe(),L=[...root.querySelectorAll('.mk-secs button')],b=L.find(x=>x.dataset.id===a),de=L.find(x=>x.dataset.id===secAntes);for(const x of L)x===b?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current');window.MkLateral?.(a);
  if(a===secAntes)return;const d=L.indexOf(b)>L.indexOf(de)?1:-1;secAntes=a;if(view==='study'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const x=de?.getBoundingClientRect(),y=b?.getBoundingClientRect();if(x?.width&&y?.width)b.animate?.([{transform:`translateX(${x.left-y.left}px) scaleX(${x.width/y.width})`},{transform:'none'}],{duration:280,easing:'cubic-bezier(.3,.9,.3,1)',pseudoElement:'::after'});
  $('#mk-view',root)?.animate?.([{opacity:.2,transform:`translateX(${18*d}px)`},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.8,.3,1)'});}
// El nombre del mazo tocado viaja hasta la cabecera del estudio.
function viajaNombre(de){const t=$('.mk-est-cab strong',root),a=t?.getBoundingClientRect();if(!a?.width||matchMedia('(prefers-reduced-motion: reduce)').matches)return;t.animate?.([{transform:`translate(${de.left-a.left}px,${de.top+de.height/2-a.top-a.height/2}px)`},{transform:'none'}],{duration:320,easing:'cubic-bezier(.2,.8,.2,1)'});}
async function irA(a){if(view==='editor'||editing){await goHome();if(!root||view!=='library')return;}   // editando, goHome pregunta antes de salir
  if(view==='study'||view==='card')goLibrary();
  if(a==='library'){bloque=0;extOpen=null;goLibrary();}
  else if(a==='search'){if(view!=='search'){view='search';searchQuery='';buscaBloque=0;ponResultados([]);renderView();calentarBusqueda();if(esDueno()&&!alumno())llenarReserva(true);}$('#mk-search-q',root)?.focus();}
  else{view=a;renderView();if(a==='plan')abrirPlan($('.mk-plan-pag',root)).catch(showError);}
  scrollTo(0,0);}
function tarjetasHTML(){
  return `<h2 class="sr">Tarjetas</h2><div class="mk-sc-grupo">${filaSC('create-card',ICON.mas,'Crear tarjeta')}${filaSC('create-deck',ICON.mazo,'Crear mazo')}${filaSC('import',ICON.importar,'Importar mazo','De Anki o de una copia de Monkey')}</div><div class="mk-sc-grupo">${filaSC('mnemo',ICON.brain,'Reglas mnemotécnicas','Palabras para recordar cifras')}</div>`;}
function render(){if(!root)return;root.className='monkey-app';root.removeAttribute('aria-busy');root.innerHTML=`<div class="mk-top"><h2>Monkey</h2></div>${secsHTML()}<div class="mk-view" id="mk-view"></div><input id="mk-file" type="file" accept=".apkg,.colpkg,.monkey,application/zip" multiple hidden><input id="mk-restore" type="file" accept=".monkey,application/zip" hidden>`;
  if(!rootBound){root.addEventListener('load',e=>{if(e.target?.classList?.contains('mk-content-frame')){e.target.dataset.ready='1';if(view==='study'&&revealed&&lentoDe&&lentoDe===currentCard){lentoDe=null;e.target.contentWindow?.postMessage({monkeyLento:1},'*');}if(view==='study'&&!revealed)precargarSiguientes();/* hasta ahora no podía recibir imágenes */}},true);root.addEventListener('click',onClick);{let t0=null;root.addEventListener('touchstart',e=>{t0=e.touches.length===1&&e.target.closest?.('[data-preview-swipe]')&&!e.target.closest('button')?{x:e.touches[0].clientX,y:e.touches[0].clientY,t:Date.now()}:null;},{passive:true});root.addEventListener('touchend',e=>{const s0=t0;t0=null;if(!s0||e.touches.length||view!=='card'||editing)return;const p=e.changedTouches[0],dx=p.clientX-s0.x,dy=p.clientY-s0.y;if(Math.abs(dx)>=60&&Math.abs(dx)>=Math.abs(dy)*1.5&&Date.now()-s0.t<=800)movePreview(dx<0?1:-1);},{passive:true});}root.addEventListener('change',onChange);root.addEventListener('focusout',rememberEditorField);root.addEventListener('dragover',onDragOver);root.addEventListener('dragleave',onDragLeave);root.addEventListener('drop',onDrop);root.addEventListener('pointerdown',onDeckPointerDown);root.addEventListener('contextmenu',onDeckContext);if(!window.__mkKeys){window.__mkKeys=1;document.addEventListener('keydown',e=>{const t=e.target;if(!(e.ctrlKey||e.metaKey)||e.shiftKey||e.altKey||!t?.closest?.('[contenteditable=true]')||!root?.contains(t))return;const k=(e.key||'').toLowerCase();if(k!=='u'&&k!=='b'&&k!=='i')return;e.preventDefault();document.execCommand('styleWithCSS',false,false);document.execCommand(k==='u'?'underline':k==='b'?'bold':'italic');},true);document.addEventListener('keydown',e=>onKeyDown(e));window.addEventListener('message',e=>onFrameMessage(e));}rootBound=true;}
  renderView();
}
// Como Anki, sin pantallazo: la tarjeta que se ve no desaparece hasta que la nueva (respuesta o siguiente tarjeta) ya
// está cargada; entonces se cambia de golpe. El resto de la pantalla (números, barra, botones) se cambia al instante.
// Igual que Anki (una sola página que cambia de contenido): si la tarjeta visible ya está cargada y es del mismo tipo,
// se le manda el contenido nuevo y lo pinta en el acto, sin crear otra ventana ni recargar nada (0 pantallazos).
const sinNonce=t=>String(t||'').replace(/nonce(-|=")[0-9a-f]+/g,'');
function liveRender(frame,src){try{if(frame.dataset.src&&sinNonce(frame.dataset.src)===sinNonce(src))return true;   // ya está en pantalla
  const d=new DOMParser().parseFromString(src,'text/html');d.querySelectorAll('script').forEach(x=>x.remove());
  const card=view==='card'||view==='search'?previewCard:view==='editor'?editingCard:currentCard;frame.contentWindow.postMessage({monkeyRender:{styles:[...d.querySelectorAll('style')].map(x=>x.textContent),body:d.body.innerHTML,cls:d.body.className,pregunta:!(view==='card'?previewRevealed:revealed),lento:view==='study'&&revealed&&lentoDe===card&&!(lentoDe=null)},monkeyMedia:mediosListos(src,card)},'*');frame.dataset.src=src;return true;}catch(e){return false;}}
const canLive=(a,b)=>a&&b&&a.dataset.ready==='1'&&a.dataset.kind===b.dataset.kind;
const marcoVivo=()=>{const f=root&&$('.mk-card-area .mk-content-frame:not(.mk-leaving)',root);return f?.dataset.ready==='1'&&f.dataset.kind==='ro'?f:null;};
// Pinta solo la cara que toca, antes que los números, la barra y los botones (los pone renderView).
function pintaCara(){const f=marcoVivo(),c=currentCard;if(!f||!c||editing)return false;const t=document.createElement('template');t.innerHTML=caraEstudio(c,!revealed);const n=t.content.firstElementChild;if(!canLive(f,n)||!liveRender(f,n.getAttribute('srcdoc')))return false;pintaLarga();return true;}
// Destapar solo cambia la tarjeta y los botones: números y barra siguen igual, y volver a contarlos retrasaba la respuesta con mazos grandes.
let lentoDe=null;   // tarjeta recién destapada: su respuesta baja sola si no cabe. Solo las de las tres puertas, sin la demo (Pedro, 18/12)
// Al volver a este dispositivo (22/12): se mira la nube antes de seguir, por si la tarjeta que quedó en pantalla ya se ha respondido en otro.
// «vuelta»: esa espera; «Mostrar respuesta» la respeta como mucho 1,5 s, para no destapar una tarjeta que se va a quitar. Solo tras 2 minutos sin
// tocar: con 20 s, leer una tarjeta despacio ya contaba como haberse ido y la respuesta tardaba lo que la red (22/12). Entre 20 s y 2 minutos se
// destapa ya y se mira a la vez («mirando», 1,5 s como mucho): si esa tarjeta se respondió en otro, se cambia aunque esté destapada.
let vuelta=null,ultimoToque=Date.now(),destapando=false,mirando=false;
function alVolver(p){if(p)vuelta=p.finally(()=>{vuelta=null;});}
const toca=()=>{const t=Date.now(),rato=t-ultimoToque;ultimoToque=t;if(rato>120_000)alVolver(sync?.mirar());else if(rato>20_000&&sync?.mirar()){mirando=true;setTimeout(()=>{mirando=false;},1500);}};   // también desde onFrameMessage: lo que se toca dentro de la tarjeta no llega al documento
if(typeof document!=='undefined'&&!window.__mkVuelta){window.__mkVuelta=1;
  for(const e of ['pointerdown','keydown'])document.addEventListener(e,toca,{capture:true,passive:true});addEventListener('focus',toca);}
function mostrarRespuesta(){if(destapando)return;if(!vuelta)return destapa();
  const id=currentCard?.id;destapando=true;const b=$('.mk-reveal',root);if(b){b.classList.add('va');b.disabled=true;}
  Promise.race([vuelta,new Promise(r=>setTimeout(r,1500))]).finally(()=>{destapando=false;if(b){b.classList.remove('va');b.disabled=false;}if(view==='study'&&!revealed&&currentCard&&currentCard.id===id)destapa();});}
function destapa(){revealed=true;lentoDe=deMisMazos(currentCard,true)?currentCard:null;const m=$('.mk-study-controls',root);if(!m||!pintaCara()){renderView();return;}
  const l=notasListas;m.innerHTML=l?.c===currentCard&&Date.now()-l.t<6e5&&!busy?l.html:notasHTML();hydrateFrames();pintaMia();}
function swapStudyView(v,html){const tmp=document.createElement('div');tmp.innerHTML=html;
  const oldArea=v.querySelector('.mk-card-area'),newArea=tmp.querySelector('.mk-card-area'),oldFrame=oldArea?.querySelector('.mk-content-frame:not(.mk-leaving)'),newFrame=newArea?.querySelector('.mk-content-frame'),pOld=oldArea?.parentElement,pNew=newArea?.parentElement;
  if(!oldFrame||!newFrame||!pNew||(pOld!==v&&pNew===tmp)||(pOld===v&&pNew!==tmp)){v.innerHTML=html;return;}
  if(pOld!==v){if(pOld.parentElement!==v||pNew.parentElement!==tmp){v.innerHTML=html;return;}
    for(const n of [...v.childNodes])if(n!==pOld)n.remove();for(const n of [...tmp.childNodes]){if(n===pNew)break;v.insertBefore(n,pOld);}let after=false;for(const n of [...tmp.childNodes]){if(n===pNew){after=true;continue;}if(after)v.append(n);}pOld.className=pNew.className;}
  for(const n of [...pOld.childNodes])if(n!==oldArea)n.remove();for(const n of [...pNew.childNodes]){if(n===newArea)break;pOld.insertBefore(n,oldArea);}let after=false;for(const n of [...pNew.childNodes]){if(n===newArea){after=true;continue;}if(after)pOld.append(n);}
  oldArea.className=newArea.className;if(canLive(oldFrame,newFrame)&&liveRender(oldFrame,newFrame.getAttribute('srcdoc')||''))return;const box=oldFrame.parentElement;for(const f of box.querySelectorAll('.mk-content-frame.mk-leaving'))f.remove();
  oldFrame.classList.add('mk-leaving');newFrame.classList.add('mk-incoming');box.append(newFrame);
  const done=()=>{if(!newFrame.isConnected)return;oldFrame.remove();newFrame.classList.remove('mk-incoming');};newFrame.addEventListener('load',done,{once:true});setTimeout(done,600);}
function goLibrary(){splitReturn=null;discardEditorMedia().catch(showError);if(waitTimer)clearTimeout(waitTimer);view='library';currentCard=null;sesion.cerrar();previewCard=null;previewRevealed=false;previewList=[];previewDeckName='';editing=false;editingHtml=false;renderView();tocaMazos();}
// Botón «atrás» del móvil/navegador (3/12): dentro de Monkey vuelve a la pantalla anterior de Monkey (desde estudiar,
// a la biblioteca), en vez de salir de Monkey. Se guarda una sola entrada en el historial mientras no estás en la biblioteca.
let histPushed=false,ignorePop=0,closingByPop=false;
// Cierra una ventana de Monkey como si se pulsara Escape dentro de ella.
function closeSheetEsc(w){w.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));}
// Las ventanas de Monkey (menús, Repartir la carga…) ocupan su propia entrada: «atrás» las cierra sin salir de la pantalla.
function sheetHistory(w){try{const ae=document.activeElement;if(ae&&root?.contains(ae)&&ae.tagName==='BUTTON')ae.blur();}catch{}try{history.pushState({...(history.state||{}),mk:1,sheet:1},'');w.dataset.hist='1';}catch{}}
function sheetHistoryDone(w){try{if(w.dataset.hist&&!closingByPop&&history.state?.sheet){ignorePop++;history.back();}}catch{}}
function armHistory(){try{if(!root||ignorePop)return;const st=history.state,mk=!!(st&&st.mk);if(st&&(st.md||st.vict||st.nv||st.sheet))return; // hay una ventana de la web abierta encima
  if(view!=='library'||bloque||extOpen){if(!mk){history.pushState({mk:1},'');histPushed=true;}}
  else if(mk){if(histPushed){histPushed=false;ignorePop++;history.back();}else history.replaceState(null,'');}}catch{}}
function onPopState(e){if(ignorePop){ignorePop--;return;}const hs=root&&$('.mk-sheet-wrap[data-hist]',root);if(hs){closingByPop=true;try{closeSheetEsc(hs);}finally{closingByPop=false;}return;}if(!root||e.state?.mk){return;}histPushed=false;if(view==='library'){if(extOpen){extOpen=null;renderView();}else if(bloque){bloque=0;renderView();}return;}
  const stay=()=>{try{history.pushState({mk:1},'');histPushed=true;}catch{}};
  if(view==='card'&&!editing){previewCard=null;previewRevealed=false;previewList=[];previewDeckName='';editingHtml=false;view=previewVolver;renderView();if(history.state?.mk!==1)stay();return;}
  {const sw=$('.mk-sheet-wrap',root);if(sw){closeSheetEsc(sw);stay();return;}}
  // Editando: nunca se pierde nada por un «atrás» sin querer; se pregunta.
  if(view==='editor'||((view==='study'||view==='card')&&editing)){stay();const inline=view!=='editor';
    sheet({title:'¿Salir de la edición?',options:[{label:'Guardar',value:'save',primary:true},{label:'Salir sin guardar',value:'discard',danger:true},{label:'Seguir editando',value:null,quiet:true}]}).then(r=>{const v=r?.value;if(!v||!root)return;
      if(v==='save')$(inline?'[data-action=save-inline]':'[data-action=save-card]',root)?.click();
      else if(inline)$('[data-action=edit-current]',root)?.click();else ($('[data-action=cancel-edit]',root)||{click:goLibrary}).click();});return;}
  const back=$('.mk-view-head .mk-back',root);if(view!=='study'&&back&&back.dataset.action!=='library'){back.click();return;}
  if(isFs())toggleFullscreen(false);goLibrary();}
window.addEventListener('popstate',onPopState);
// En pantalla completa de verdad, el navegador sale con Esc antes de que la página lo vea. Durante toda la pantalla completa
// se «reserva» Esc (Keyboard Lock, Chrome/Edge) y lo gestiona Monkey: editando, deshace la edición y sigues en pantalla
// completa; estudiando, sale de ella. Se reserva una sola vez al entrar porque Chrome vuelve a enseñar su aviso «para salir
// de pantalla completa…» cada vez que se reserva o se suelta la tecla (3/12: al soltarla tras editar, el aviso reaparecía).
// (Mantener Esc pulsado siempre saca de la pantalla completa: lo garantiza el navegador.)
let escLocked=false;
// Esc se reserva al entrar en pantalla completa (toggleFullscreen) y no se toca mientras dura: cada lock/unlock hace que Chrome
// vuelva a enseñar su aviso. Aquí solo se suelta si ya no se está en pantalla completa.
function syncEscLock(){if(!escLocked)return;const fs=!!(root&&(document.fullscreenElement===root||document.webkitFullscreenElement===root));if(fs)return;escLocked=false;try{navigator.keyboard?.unlock?.();}catch{}}
// (12/12) Foto de la biblioteca: al abrir Monkey se enseña al instante la última biblioteca pintada (guardada en este navegador)
// mientras se lee toda la colección (~1,7 s con 6000 tarjetas en un móvil normal). Sin tocar hasta que llega la de verdad:
// render() cambia root.className y quita «mk-foto» (pointer-events:none). Una foto por base local (Madrid, Toledo, Asturias…).
const FOTO_MAX=400000;let fotoT=0;
const fotoKey=u=>`mk-foto2-${u||'local'}`;   // «2» desde el 22/12: las viejas llevan el menú «Herramientas»
function pintarFoto(user){try{if(!root||root.querySelector('#mk-view'))return;const h=localStorage.getItem(fotoKey(user));if(!h)return;root.className='monkey-app mk-foto';root.setAttribute('aria-busy','true');root.innerHTML=h;}catch{}}
function guardarFoto(){clearTimeout(fotoT);fotoT=setTimeout(()=>{try{if(!root||abriendo||view!=='library'||bloque||extOpen||root.classList.contains('mk-foto')||$('.mk-sheet-wrap',root)||$('.mk-progress-overlay:not([hidden])',root))return;const copia=root.cloneNode(true);copia.querySelector('.mk-toast')?.remove();for(const b of copia.querySelectorAll(ESTUDIAR)){b.classList.remove('mk-llena','mk-carga');b.removeAttribute('aria-disabled');b.textContent='Estudiar';}const h=copia.innerHTML;localStorage.removeItem(`mk-foto-${dbUser||'local'}`);if(h.length<FOTO_MAX)localStorage.setItem(fotoKey(dbUser),h);}catch{}},800);}
// Qué se ve, de fuera adentro: mazos, una puerta, una extensión, una tarjeta. Al entrar en algo, viene por la derecha; al volver, por la izquierda.
// Estudiar solo se funde (el nombre del mazo ya viaja) y entre tarjeta y tarjeta no hay nada: sale en el acto.
let hondo=0,hondoSec='library',estudiando=false;
function entraVista(){const n=view==='study'?4:view==='card'?3:view!=='library'?0:extOpen?2:bloque?1:0,s=secDe(),d=n-hondo;if(d&&s===hondoSec)window.entra?.($('#mk-view',root),n===4||hondo===4?0:d>0?28:-28);hondo=n;hondoSec=s;}
const enTarjeta=()=>view==='study'||view==='card';   // la tarjeta a pantalla entera: estudiándola o abierta desde Buscar o su mazo (Pedro, 25/12)
function renderView(){if(!root)return;/* al estudiar, el menú del ordenador se estrecha: sus iconos se deslizan a su sitio */if(enTarjeta()!==estudiando){estudiando=enTarjeta();if(window.mueveLateral)return window.mueveLateral(renderView);}/* poniendo mazos al día desde otra pestaña: sin esto se olvidaba el mazo que se estaba estudiando */if(view==='library')guardarFoto();else if(!deckDrag)quitarFantasmas();if(root){root.dataset.view=view;}queueMicrotask(syncEscLock);if(root)marcaSec();if(view!=='study'&&view!=='card'&&isFs())toggleFullscreen(false);rememberStudy();const v=$('#mk-view',root);if(!v)return;for(const u of objectUrls)URL.revokeObjectURL(u);objectUrls=[];if(view==='library'){v.innerHTML=libraryHTML();}else if(view==='study'){if(!currentCard&&cache.demo&&deckId&&deckId===mazoDemo()?.id){demoFin=true;return void goLibrary();}/* terminada la demo, a la biblioteca, donde el botón ya dice «Repetir demo» (Pedro, 18/12) */swapStudyView(v,studyHTML());pintaLarga();}else if(view==='card')swapStudyView(v,previewHTML());else if(view==='search'){v.innerHTML=searchHTML();hydrateFrames();}else if(view==='tarjetas')v.innerHTML=tarjetasHTML();else if(view==='plan')v.innerHTML='<h2 class="sr">Tu plan</h2><div class="mk-plan-pag" aria-busy="true"></div>';else if(view==='settings')v.innerHTML=settingsHTML();else if(view==='statistics'){v.innerHTML=statisticsHTML();ataDias();}else if(view==='editor')v.innerHTML=editorHTML();else if(view==='transfer'){v.innerHTML=transferHTML();paintSyncStats().catch(()=>{});}if((view==='study'&&currentCard)||(view==='card'&&previewCard)||(view==='editor'&&draft))hydrateFrames();if(view==='study'&&currentCard&&!revealed)precargarSiguientes();if(view==='editor'&&draft)bindCreador();if(view==='editor'||((view==='study'||view==='card')&&editing&&editingHtml))hydrateRich();pintaMia();puntoAjustes();if(abriendo&&view==='library')marcaAbriendo();pendingFlash=null;armHistory();entraVista();}
// Al desplegar o recoger un mazo, las filas de debajo se deslizan y las suyas entran en cascada.
function mueveFilas(cambia){const F=()=>[...root.querySelectorAll('.mk-deck-row,.mk-drop')],k=r=>r.dataset.deck||'',Y=new Map(F().map(r=>[k(r),r.getBoundingClientRect().top]));cambia();if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;let i=0;const o={duration:280,easing:'cubic-bezier(.16,1,.3,1)'};
  for(const [r,y] of F().map(r=>[r,r.getBoundingClientRect().top])){const y0=Y.get(k(r));if(Math.min(y,y0??y)>innerHeight)continue;if(y0===undefined)r.animate?.([{opacity:0,transform:'translateY(-10px)'},{opacity:1,transform:'none'}],{...o,duration:210,delay:Math.min(i++,8)*22,fill:'backwards'});else if(y0!==y)r.animate?.([{transform:`translateY(${y0-y}px)`},{transform:'none'}],o);}}
// Los mazos comprados, sin extensión ni opciones: «demasiada información y no van a hacer nada con ella» (Pedro, 30/12). Pedro y los mazos propios, como siempre.
const deVenta=d=>!soyAdmin()&&!!cache.plataforma?.has(d.collectionId);
function treeRows(nodes,depth=0,action='study-deck',ya=deHoy.recuento()){return nodes.filter(nodoVisible).map(d=>{const counts=deHoy.cuentas(scopeCon(d),null,ya);const kids=d.children.filter(nodoVisible);const expanded=expandedDecks.has(d.id);const venta=deVenta(d),ext=action==='study-deck'&&!venta?extDe(d.id):null;
  const izq=`<button class="mk-expand" data-action="expand" data-id="${esc(d.id)}" aria-label="${expanded?'Contraer':'Expandir'}" ${kids.length?'':'disabled'}>${kids.length?(expanded?'▾':'▸'):bloque&&action==='study-deck'?numTema(d):'·'}</button><button class="mk-deck-name" data-action="${action}" data-id="${esc(d.id)}">${esc(bloque&&action==='study-deck'?nombreFila(d):sinAlfa(d.name))}</button><div class="mk-counts">${!(counts.new+counts.learning+counts.review)&&!ya.si({deckId:d.id})?'Aún no toca':`<span class="new" title="">${counts.new}</span><span class="learning">${counts.learning}</span><span class="review">${counts.review}</span>`}</div>`;
  let pieza='';if(ext){const n=cartasDe(new Set([ext.id,...collectDesc(ext.id)])).length;pieza=`<button class="mk-ext" data-noswipe data-action="ext" data-id="${esc(ext.id)}"${extDesde&&extDesde.id===ext.id?` style="--desde:${extDesde.px}px"`:''} aria-label="${esc(`Extensión de ${sinAlfa(d.name)}: ${n} tarjetas, ${ext.extOn?'dentro del mazo':'fuera del mazo'}. Arrástrala hacia el mazo para meterla o hacia fuera para sacarla; púlsala para ver sus tarjetas.`)}"><span class="mk-ext-chip">+${n} ext.</span></button>`;}
  return `<div class="mk-deck-wrap"><div class="mk-deck-row${ext?' con-ext'+(ext.extOn?' ext-on':''):''}${ext&&extFlash===d.id?(ext.extOn?' ext-flash':' ext-suelta'):''}" data-deck="${esc(d.id)}" style="--depth:${depth}">${ext?`<div class="mk-par"><div class="mk-seg">${izq}</div>${pieza}</div>`:izq}${venta?'':`<button class="mk-more" data-action="deck-menu" data-id="${esc(d.id)}" aria-label="Opciones del mazo">⋯</button>`}${masteryLine(d,ya.porMazo)}</div>${expanded&&kids.length?`<div class="mk-children">${treeRows(kids,depth+1,action,ya)}</div>`:''}</div>`;}).join('');}
// Extensión (16/12, Pedro: «mosaico»): pantalla propia con cada tarjeta a la vista; al pulsar una se abre y se pasa con el dedo.
function extHTML(){const ext=cache.decks.find(d=>d.id===extOpen&&!d.deletedAt),main=ext&&cache.decks.find(d=>d.id===ext.extOf&&!d.deletedAt);if(!main)return '';
  const L=extCartas(ext.id),boton=(v,t)=>`<button data-action="ext-toggle" data-id="${esc(ext.id)}" data-v="${v}" aria-pressed="${!!ext.extOn===!!v}">${t}</button>`;
  return `<div class="mk-study-top mk-est-cab">${volverHTML('ext','Volver a los mazos')}<h2>${esc(sinAlfa(main.name))}, extensión</h2><span class="mk-cab-n">${L.length}</span></div>
  <div class="mk-x-donde" role="group" aria-label="Dónde está la extensión">${boton(1,'Dentro del mazo')}${boton('','Fuera')}</div>
  ${L.length?`<button class="mk-secondary mk-x-ir" data-action="study-deck" data-id="${esc(ext.id)}">Estudiar solo la extensión</button><div class="mk-mosaico">${L.map(c=>`<button data-action="preview-card" data-id="${esc(c.id)}"><b>${esc(corta(preguntaDe(c),120)||'Imagen')}</b><span>${esc(corta(respuestaDe(c),110))}</span></button>`).join('')}</div>`:'<div class="mk-empty"><h3>La extensión está vacía</h3></div>'}
  <button class="mk-quiet mk-x-sep" data-action="ext-unlink" data-id="${esc(ext.id)}">Separar del mazo</button>`;}
const extCartas=id=>cartasDe(new Set([id,...collectDesc(id)])),corta=(t,n)=>t.length>n?t.slice(0,n).replace(/\s+\S*$/,'')+'…':t;
// Texto de cada cara para las listas. En los mazos α, la pregunta va tras la cabecera («TEORÍA DEL FUEGO» y «Bloque / Sección»), que sobra aquí.
const lineas=h=>sinMarca(h||'').split(/<br\s*\/?>|<\/(?:div|p|li|tr|td|th|h\d)>/i).map(x=>decodeEntities(x.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim())).filter(Boolean);
function preguntaDe(c){const L=lineas(c.frontHtml);return (L.length>2&&L[0]===L[0].toUpperCase()&&/\S\s*\/\s*\S/.test(L[1])?L.slice(2):L).join(' ');}
function respuestaDe(c,sep=' '){const b=String(c.backHtml||''),k=b.search(/<hr[^>]*\bid\s*=\s*["']?answer/i);return lineas(k<0?b:b.slice(k)).join(sep);}
function decodeEntities(t){if(!t.includes('&'))return t;const e=decodeEntities.e||(decodeEntities.e=document.createElement('textarea'));e.innerHTML=t;return e.value.replace(/\s+/g,' ').trim();}
// ===== Extensiones (11/12) =====
let extOpen=null,extFlash=null,extDesde=null;
function sugerenciaHTML(){const L=sugerenciasExt();if(!L.length)return '';const t=L.length===1?`¿Unir «${esc(sinAlfa(L[0].ext.name))}» a «${esc(sinAlfa(L[0].main.name))}» como su extensión?`:`${L.length} mazos parecen extensiones de otros (${L.slice(0,3).map(x=>`«${esc(sinAlfa(x.ext.name))}»`).join(', ')}${L.length>3?'…':''}). ¿Unirlos a sus mazos?`;return `<div class="mk-ext-sug" role="status"><span>${t}</span><div><button class="mk-quiet" data-action="ext-sug-no">Ahora no</button><button class="mk-primary" data-action="ext-sug-yes">Unir</button></div></div>`;}

async function enchufar(extId,on){const e=cache.decks.find(x=>x.id===extId);if(!e)return;e.extOn=!!on;extFlash=e.extOf;const p=coleccion.guardar('decks',e);extDesde=null;setTimeout(()=>{extFlash=null;},1000);await p;}
async function unirExt(extId,mainId){const e=cache.decks.find(x=>x.id===extId);if(!e||extId===mainId)return;const prev=extDe(mainId),filas=[];if(prev&&prev.id!==extId){delete prev.extOf;delete prev.extOn;prev.extSuelta=Date.now();filas.push(prev);}e.extOf=mainId;e.extOn=false;delete e.extSuelta;filas.push(e);await coleccion.guardar('decks',filas);}
async function separarExt(extId){const e=cache.decks.find(x=>x.id===extId);if(!e)return;delete e.extOf;delete e.extOn;e.extOf=null;e.extOn=null;e.extSuelta=Date.now();/* separar viaja explícito: que falte la unión no la quita */if(extOpen===extId)extOpen=null;await coleccion.guardar('decks',e);}
// Pasar una tarjeta de mazo (conserva el progreso). movedDeckId manda sobre el mazo de la importación.
// Estudiando, al pasarla a la extensión (o si sale de lo que se estudia) viene la siguiente; «Deshacer» la trae de vuelta a la pantalla.
// Viendo una a una las de la extensión pasa lo mismo: la pasada sale de la lista y queda a la vista la siguiente. «puesto»: dónde estaba, para deshacer.
async function moverTarjeta(card,destId,{deshace=false,puesto=-1}={}){card=card&&cache.cards.find(x=>x.id===card.id);if(busy||!card||!destId||card.deckId===destId)return;
  const origen=card.deckId,dest=cache.decks.find(x=>x.id===destId),cambios={movedDeckId:destId,deckId:destId},actual=currentCard?.id===card.id?currentCard:null,ses=sesion.fila;
  const pasa=view==='study'&&(deshace?sesion.ambito.has(destId):!!actual&&(!!dest?.extOf||!sesion.ambito.has(destId)));
  if(view==='card'&&previewVolver==='library'&&!editing){
    if(deshace&&puesto>=0&&parDeTarjeta({deckId:destId})?.ext?.id===extOpen){previewList.splice(puesto,0,card);previewCard=card;previewRevealed=false;}
    else if(!deshace&&(puesto=previewList.findIndex(x=>x.id===card.id))>=0){previewList.splice(puesto,1);previewCard=previewList[puesto]||previewList[0]||null;previewRevealed=false;if(!previewCard)view='library';}}
  if(actual)Object.assign(actual,cambios);busy=pasa;
  try{await coleccion.cambiar('cards',card,cambios,{repintar:!pasa});if(actual)actual.revision=card.revision;await sesion.mudar(card,{primera:deshace});
    await logOperation(db,{type:'move-deck',entityType:'card',entityId:card.id,revision:card.revision});
    if(pasa&&view==='study'&&sesion.fila===ses){currentCard=null;revealed=false;await refreshSession();}
  }finally{if(pasa)busy=false;}
  if(!deshace)toast(dest?.extOf?`Pasada a «${sinAlfa(dest.name)}»`:`Devuelta a «${sinAlfa(dest?.name)||'su mazo'}»`,{action:'Deshacer',onAction:()=>moverTarjeta(card,origen,{deshace:true,puesto}).catch(showError)});}
// Un tema sin extensión publicada la estrena con la primera tarjeta que se le pasa. Id fijo (la misma en todos los dispositivos) y el nombre que
// tendría publicada: al importarla, cae en este mismo mazo.
async function extensionDe(d){const e=extDe(d.id);if(e)return e;const suyo=(await leerIndiceMazos())?.find(m=>String(m.id)===idMazo(d))?.mazo.split('::').pop()||d.name,name=`Extensión de ${suyo}`;
  const x={id:'ext:'+d.id,name,fullName:[...String(d.fullName||d.name).split('::').slice(0,-1),name].join('::'),parentId:d.parentId||null,order:d.order||0,source:'manual',collectionId:d.collectionId,contentRevision:1,extOf:d.id,extOn:false,deletedAt:null};
  await coleccion.guardar('decks',x,{repintar:false});return x;}
// Lápiz para apuntar qué mejorar de la tarjeta (solo el dueño; notas.js, 22/12).
const lapiz=c=>c?window.MonkeyNotas?.boton(esc(c.id))||'':'';
if(typeof window!=='undefined')window.MonkeyTarjeta=id=>{const c=cache.cards.find(x=>x.id===id);return c?{ref:`Tarjeta · ${sinAlfa(c.deckPath||cache.decks.find(d=>d.id===c.deckId)?.name||'')}`,ctx:`${preguntaDe(c)}\n= ${respuestaDe(c,'\n')}`}:null;};
const expandedDecks=new Set();
function libraryHTML(){arbol.rehacer(cache.decks.filter(d=>!d.deletedAt&&!isEmptyDefault(d)));
  if(extOpen){const h=extHTML();if(h)return h;extOpen=null;}
  const B=bloques(),temario=B.some(l=>l.some(enPuerta)),conTablas=temario&&scopeAhora()!=='bcm'&&!cache.cerrado;
  if(bloque===TABLAS&&conTablas)return `<div class="mk-study-top mk-est-cab">${volverHTML('bloque','Volver a los mazos')}<h2>Tablas</h2></div>${tablas.html()}`;
  if(bloque&&(!temario||!B[bloque]?.length))bloque=0;
  const ok=flashFor('library'),aviso=ok?`<p class="mk-done-title mk-b-ok" data-flash>${esc(ok)}</p>`:'';
  const pie=`<div class="mk-drop" data-dropzone><span>Arrastra aquí un .apkg o .colpkg</span></div>${sugerenciaHTML()}`,mezcla=mezclaHTML();
  if(bloque)return `<div class="mk-study-top mk-est-cab">${volverHTML('bloque','Volver a los mazos')}<h2>${nomBloques()[bloque]}</h2></div>${aviso}${mezcla}${totalHTML(bloque)}<div class="mk-deck-list">${treeRows(B[bloque])}</div>${pie}`;
  const rows=treeRows(temario?B[0]:arbol.sinTemario());
  // Quien no tiene los mazos del temario ve las tres puertas cerradas, con «Próximamente» (Pedro, 17/12). Solo en Madrid y, si hay mazos, cuando ya se sabe cuáles son del temario.
  // La Comunidad de Madrid, igual, con sus bloques y sus dibujos (puerta-c*). Mientras se descargan los mazos no salen cerradas: solo si el servidor ha dicho que no los tiene (sinMazos).
  const bcm=scopeAhora()==='bcm',puertas=temario||(bcm?alumno()||sinMazos():!window.MonkeyContext?.()?.scope&&(!rows||arbol.hayOrden()))?bajando&&!temario?bajandoHTML():`${temario||!veoDemo()?'':demoHTML()}<div class="mk-puertas${bcm?' comu':''}">${(P=>nomBloques().slice(1).map((_,k)=>k+1).map(i=>puertaHTML(i,temario?B[i].length:0,P?.[i])).join(''))(!temario&&veoDemo()&&puertasDemo())}</div>${conTablas?`<button class="mk-tb-ir" data-action="bloque" data-id="${TABLAS}"><b>Tablas</b><span aria-hidden="true">›</span></button>`:''}`:'';
  return `${alumno()?'<p class="mk-notice mk-alumno">Estás viendo Monkey y Test como un alumno sin acceso. Nada de esto toca tu Monkey. <button class="mk-link" data-action="alumno">Volver a mi Monkey</button></p>':''}${cerradoHTML()}${driveNoticeHTML()}${aviso}${mezcla}${puertas&&rows?caras(puertas,rows,temario):`${temario||rows?totalHTML(0):''}${puertas}${rows?`<div class="mk-deck-list">${rows}</div>`:''}`}${temario||rows||bajando?'':`${bcm&&!puertas&&!cache.cerrado?`<div class="mk-empty" role="status"><h3>Descargando los mazos</h3><p data-mazos>${esc(mazosAlDia.estado)||'La primera vez tarda un poco. Quédate en esta pantalla.'}</p></div>`:`<div class="mk-empty"><h3>${puertas?'Todavía no tienes mazos propios':'No hay mazos todavía'}</h3><button class="mk-primary" data-action="import">Importar mazo</button></div>`}`}${pie}`;}
// Con tus mazos y los de cada persona, dos caras como un cuaderno: el temario (las puertas) y «Tus mazos» (Pedro, 18/12).
// Quien solo tiene mazos suyos, igual: la demo, el precio y las puertas en «Temario», y se abre por los suyos (Pedro, 24/12).
let cara='';try{cara=localStorage.getItem('mk-cara')||'';}catch{}
// La hoja se da la vuelta: la cara de ahora gira hasta ponerse de canto, se cambia y la otra termina el giro.
function ponCara(id){if(root.querySelector('.mk-cara [aria-pressed=true]')?.dataset.id===id)return;const h=root.querySelector('.mk-hoja'),cambia=()=>{cara=id;try{localStorage.setItem('mk-cara',id)}catch{}renderView();root.querySelector('.mk-hoja')?.classList.add('entra');};
  if(!h||matchMedia('(prefers-reduced-motion: reduce)').matches)return cambia();root.querySelectorAll('.mk-cara button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.id===id)));
  let hecho=false;const fin=()=>{if(!hecho){hecho=true;cambia();}};h.classList.remove('entra');h.classList.add('sale');h.addEventListener('animationend',e=>{if(e.target===h)fin();});setTimeout(fin,400);}   // por si no llega el fin de la animación
function caras(puertas,rows,temario){const ya=cara||(temario?'temario':'propios'),t=ya==='temario',b=(id,x)=>`<button data-action="cara" data-id="${id}" aria-pressed="${ya===id}">${x}</button>`;
  return `<div class="mk-cara">${b('temario','Temario')}${b('propios','Tus mazos')}</div><div class="mk-hoja">${t?(temario?totalHTML(-1):'')+puertas:`${totalHTML(temario?-2:0)}<div class="mk-deck-list">${rows}</div>`}</div>`;}
// Pantalla principal por bloques del temario (Pedro, 16/12: «tres puertas»). bloque: 0 = las puertas; 1 a 3 = dentro de una.
// En las puertas solo entran los mazos de Pedro: los que da la plataforma y, en su cuenta, los suyos. Los de cada persona van fuera, en B[0],
// aunque se llamen como un tema (Pedro, 17/12: «ahí van a estar los que yo voy a vender»). Los de Pedro ajenos al temario, en Bomberil, detrás (16/12).
// Hasta abrirla a todos, la demo solo sale en el dispositivo que entró con «?demo» en la dirección (Pedro, 18/12: «quiero probar antes la demo entera»).
const DEMO_ABIERTA=true;try{if(new URLSearchParams(location.search).has('demo'))localStorage.setItem('mk-demo','1');}catch{}
const veoDemo=()=>{if(DEMO_ABIERTA||cache.demo||alumno())return true;try{return localStorage.getItem('mk-demo')==='1';}catch{return false;}};
const soyAdmin=()=>!!window.MonkeyContext?.()?.admin&&!alumno();
let bloque=0;
// Las tablas se abren como una puerta más: el mismo «volver», el mismo Escape y el mismo movimiento.
const TABLAS=9,tablas=crearTablas({pide:()=>window.MonkeyMazos('/tablas'),esc,pinta:()=>{if(root&&view==='library'&&bloque===TABLAS)renderView();}});
// La barra de «Estudiar» (Pedro, 30/12): se llena mientras Monkey sincroniza y pone los mazos al día, y hasta entonces no se estudia. Un toque
// antes de tiempo no se pierde: se abre al llenarse. Sin conexión, con un error o si no avanza, se suelta: nunca deja sin estudiar.
const ESTUDIAR='.mk-b-ir[data-action=study-deck]';
let carga=1,cargaT=0,cargaToca=null,cargaTexto='',cargaVez=0,cargaSuelta=false;
const cargaDice=id=>cargaToca===id?'Abriendo…':carga<1&&cargaTexto||'Estudiar';
// carga: hasta dónde se ha llegado. cargaP: lo que se ve, que va detrás con un muelle y no se para del todo entre un aviso y otro (Pedro, 30/12: «luz»).
let cargaP=1,cargaV=0,cargaT0=0,cargaR=0,cargaTope=0;
// La espera va por detrás, con el botón normal: la barra solo se ve si llegan mazos o si la nube tarda más de un segundo (Pedro, 31/12).
let cargaVe=false,cargaAviso=0;
function ensenaCarga(){clearTimeout(cargaAviso);if(cargaVe||carga>=1)return;cargaVe=true;cargaP=cargaV=0;cargaT0=performance.now();pintaCarga();mueveCarga();}
const cargaVa=()=>cargaVe&&cargaP<1,botonesCarga=()=>root?.querySelectorAll('#mk-view '+ESTUDIAR)||[];
function pintaCarga(){for(const b of botonesCarga()){b.classList.toggle('mk-carga',cargaVa());b.style.setProperty('--c',cargaP);if(carga<1)b.setAttribute('aria-disabled','true');else b.removeAttribute('aria-disabled');b.textContent=cargaDice(b.dataset.id);}}
function mueveCarga(antes=performance.now()){cancelAnimationFrame(cargaR);cargaR=requestAnimationFrame(t=>{if(!cargaVa())return;const dt=Math.min(.032,Math.max(.001,(t-antes)/1000)),k=carga<1?55:90,meta=carga<1?carga+.07*(1-Math.exp(-(t-cargaT0)/1100)):1.02;
  cargaV+=(k*(meta-cargaP)-2*Math.sqrt(k)*cargaV)*dt;cargaP=Math.min(1,Math.max(cargaP,cargaP+cargaV*dt));if(cargaP>.998)return llenaCarga();for(const b of botonesCarga())b.style.setProperty('--c',cargaP);mueveCarga(t);});}
// Lleno: el botón se hunde y salta, lo recorre un brillo y, si se había tocado, se abre.
function llenaCarga(){const vista=cargaVe;cargaVe=false;clearTimeout(cargaAviso);clearTimeout(cargaTope);cancelAnimationFrame(cargaR);cargaP=1;cargaV=0;pintaCarga();if(vista&&!document.hidden&&view==='library'&&!matchMedia('(prefers-reduced-motion:reduce)').matches){for(const b of botonesCarga()){b.classList.add('mk-llena');b.addEventListener('animationend',e=>{if(e.animationName==='mkFilo')b.classList.remove('mk-llena');});}if(navigator.userActivation?.hasBeenActive)navigator.vibrate?.(14);}
  const id=cargaToca;cargaToca=null;pintaCarga();if(id&&root&&view==='library'&&!estrenando&&!$('.mk-sheet-wrap',root)/* si hay una pregunta delante, primero ella */)startStudy(id).catch(showError);}
function empiezaCarga(){clearTimeout(cargaAviso);cargaVe=false;clearTimeout(cargaT);clearTimeout(cargaTope);cargaT=0;cargaToca=null;cargaTexto='';cargaSuelta=false;carga=cargaP=1;cargaV=0;const c=window.MonkeyContext?.()||{};
  if(c.pid&&!alumno()&&navigator.onLine!==false&&Date.now()-cargaVez>12e4){carga=.35;cargaAviso=setTimeout(ensenaCarga,1000);avanzaCarga(.4);}}   // al volver a la pestaña enseguida, sin espera
function avanzaCarga(x,ms=5000,texto=''){if(!root||carga>=1||x<=carga&&cargaT)return;/* sin avance no se alarga la espera */clearTimeout(cargaT);cargaT=setTimeout(()=>{cargaSuelta=true;acabaCarga();},ms);carga=Math.max(carga,Math.min(x,.97));cargaT0=performance.now();cargaTexto=texto;pintaCarga();mueveCarga();}
// Los mazos que se cambian con la biblioteca ya abierta también la llenan, desde el principio.
function cargaMazos(i,n){if(cargaSuelta||!root)return;if(carga>=1){if(view!=='library'||i>1)return;clearTimeout(cargaTope);carga=.05;cargaP=cargaV=0;}const de=Math.min(carga,.6);avanzaCarga(de+(1-de)*(i-.9)/n,15000,n>1?`Actualizando mazos: ${i} de ${n}`:'');ensenaCarga();}
function acabaCarga(){clearTimeout(cargaT);cargaT=0;if(carga>=1)return;carga=1;cargaVez=Date.now();if(!root||!cargaVe||matchMedia('(prefers-reduced-motion:reduce)').matches)return llenaCarga();
  clearTimeout(cargaTope);cargaTope=setTimeout(llenaCarga,900);pintaCarga();mueveCarga();}   // con la pestaña detrás no hay fotogramas: se acaba igual
const sumaC=c=>c.new+c.learning+c.review;
function totalHTML(n){const c=deHoy.cuentas(scopeCon('bloque:'+n)),libre=deHoy.descanso()&&!(sesion.fila?.day===todayKey()&&sesion.fila.extended>0);
  if(deHoy.pausa())return `<div class="mk-b-total libre"><b>Hoy descansas</b><span class="hoy">Las de hoy te salen ${diaDicho(shiftEffective(todayKey(),1,cache.settings.week))} y todo lo demás se corre un día</span><button class="mk-secondary mk-b-si" data-action="pausa-no">Al final sí estudio</button></div>`;
  return `<div class="mk-b-total${libre?' libre':''}"><b>${libre?'Hoy descansas':sumaC(c)}</b><span class="hoy">${libre?'':'para hoy'}</span><div class="mk-b-n">${libre?'':countsSpans(c)}</div><button class="mk-primary mk-b-ir${cargaVa()?' mk-carga':''}" data-action="study-deck" data-id="bloque:${n}"${cargaVa()?` style="--c:${cargaP}"`:''}${carga<1?' aria-disabled="true"':''}>${cargaDice('bloque:'+n)}</button>${n<=0&&!libre&&sumaC(c)?'<button class="mk-b-no" data-action="pausa-si">Hoy no estudio</button>':''}</div>`;}
// Acceso al pago (Pedro, 22/12): siempre debajo de la demo; en grande si ya la ha empezado, la acabe o la deje a medias. Abre la suscripción
// ahí mismo (window.abreSus, de index.html), con Tarjetas elegido.
const pagoDemo=grande=>window.abreSus?(grande?`<section class="mk-pg"><h3>Sigue con todo el temario</h3><p>Todos los mazos del temario en Monkey, y los de los temas nuevos sin pagar más.</p><p class="mk-pgp"><b>9,90&nbsp;€</b> al mes · IVA incluido · Baja cuando quieras</p><button type="button" class="mk-primary mk-b-ir" data-action="pagar">Ver planes</button></section>`
  :`<button type="button" class="mk-pga" data-action="pagar"><span>${window.susAbierta?.()?'Todos los mazos<small>Con las tarjetas de cada tema del temario</small>':'Todos los mazos<small>A la venta el 1 de enero</small>'}</span><b>9,90&nbsp;€/mes</b><span aria-hidden="true">›</span></button>`):'';
// Se acabó el acceso a los mazos del temario, o lleva 30 días sin conexión: están guardados, con su progreso (Pedro, 23/12).
const cerradoHTML=()=>!cache.cerrado?'':cache.cerrado==='conexion'?'<section class="mk-pg" role="status"><h3>Conéctate para seguir</h3><p>Llevas 30 días sin conexión. Tus mazos del temario y tu progreso están guardados y vuelven en cuanto te conectes.</p></section>'
  :`<section class="mk-pg" role="status"><h3>Tus mazos están guardados</h3><p>Ya no tienes acceso a los mazos del temario. Tu progreso se conserva: si vuelves, sigues donde lo dejaste.</p>${window.susAbierta?.()?'<button type="button" class="mk-primary mk-b-ir" data-action="pagar">Ver planes</button>':''}</section>`;
// Arriba, donde con el temario sale «Estudiar» (Pedro, 18/12), y con el mismo aspecto.
// Siempre entera: no guarda lo respondido, así que cada vez empieza de nuevo (Pedro, 24/12). Al acabarla, el botón dice «Repetir demo».
function demoHTML(){revisarDemo().catch(e=>console.warn('[Monkey] demo:',e));const n=cache.demo&&cache.cards.filter(c=>c.collectionId===cache.demo&&!c.deletedAt).length||Object.keys(demoDe||{}).length||80;
  return `<div class="mk-b-total mk-demo"><h3>Tarjetas que vuelven antes de que se te olviden</h3><p class="mk-b-n">Prueba <span>${n}</span> del temario.</p>${demoFin?'<p>Has terminado la demo.</p>':''}<button class="mk-primary mk-b-ir" data-action="demo">${demoFin?'Repetir demo':'Probar demo'}</button></div>`+pagoDemo(demoIda);}
// Recién pagado, mientras llegan los mazos: lo que hay en lugar de la demo y el precio, que parecía que no había pagado (Pedro, 1/1/2027).
let bajando=null;const sinTemario=()=>![...cache.plataforma||[]].some(k=>k!==cache.demo);
const bajandoHTML=()=>{const [i,n]=bajando;return `<div class="mk-b-total mk-demo mk-bajando"><h3>Ya son tuyos</h3><p class="mk-b-n">Bajando los mazos: ${i} de ${n}</p><div class="mk-bj" role="progressbar" aria-label="Bajando los mazos" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${i}"><i style="width:${i/n*100}%"></i></div><p class="mk-bj-q">Solo la primera vez. Quédate en esta pantalla.</p></div>`;};
function pintaBajando(i,n){if(!root||view!=='library'||!sinTemario())return;const ya=!!bajando;bajando=[i,n];const p=$('.mk-bajando',root);
  if(!ya||!p)return renderView();$('.mk-b-n',p).textContent=`Bajando los mazos: ${i} de ${n}`;$('.mk-bj',p).setAttribute('aria-valuenow',i);$('.mk-bj i',p).style.width=i/n*100+'%';}
// Si se publica otra versión de la demo (otra clave), la vieja va a la papelera y se pone la nueva. Una vez cada vez que se abre Monkey.
// Una vez por colección y apertura. Quien pulse «Probar demo» mientras se revisa espera a que acabe (Pedro, 18/12: «no me deja entrar»).
let demoRev=null,demoRevDe='',demoFin=false,demoIda=false;   // solo de esta visita. demoFin: la ha terminado · demoIda: ha respondido alguna
// Cada puerta, llena con las tarjetas de la demo que son suyas (Pedro, 18/12: «para que parezca más real»). El servidor dice de qué mazo viene cada una.
let demoDe=null;const claveDe=()=>'mk-demo-de'+(scopeAhora()?'-'+scopeAhora():''),leeDemoDe=()=>{demoDe=null;try{demoDe=JSON.parse(localStorage.getItem(claveDe())||'null');}catch{}};leeDemoDe();
// «Hoy el servidor ha dicho que no tiene los mazos», por oposición.
const claveNo=()=>'mk-mazos-no'+(scopeAhora()==='bcm'?'-bcm':''),sinMazos=()=>{if(!window.MonkeyContext?.()?.pid)return true;try{return localStorage.getItem(claveNo())===todayKey()+'|'+window.MonkeyContext?.()?.pid;}catch{return false;}};
function guardaDemoDe(demo){const de=demo?.de||null;if(JSON.stringify(de)===JSON.stringify(demoDe))return false;demoDe=de;try{localStorage.setItem(claveDe(),JSON.stringify(de));}catch{}return true;}
const puertaDemo=id=>arbol.bloqueDeAnki(demoDe?.[id]);
function puertasDemo(){if(!demoDe)return null;const P=nomBloques().map(()=>({new:0,learning:0,review:0}));for(const id in demoDe)P[puertaDemo(id)].new++;
  return P.map(x=>x.new?x:null);}   // una puerta sin tarjetas en la demo sigue con «Próximamente»
function revisarDemo(){if(!window.MonkeyMazos||!cache.demo&&demoDe)return Promise.resolve();if(demoRev&&demoRevDe===dbUser)return demoRev;demoRevDe=dbUser;
  return demoRev=(async()=>{const d=db,r=await servidorMazos().mazos();if(d!==db)return;if(guardaDemoDe(r.demo)&&view==='library')renderView();if(!cache.demo||!r.demo||(r.acceso&&!alumno()))return;
    // Misma versión con alguna tarjeta corregida: se corrige sola, como los demás mazos, sin perder lo estudiado (Pedro, 23/12). Con otra versión se cambia entera.
    const misma=r.demo.sk===cache.demo;if(misma&&(await mazosPuestos(d))[cache.demo]?.huella===r.demo.huella)return;
    const device=(await getOne(d,'meta','deviceId'))?.value||'device';if(!misma)await quitarDemo(d,device,{mazos:false});await ponDemo(d,r.demo,device);if(d!==db)return;if(view==='library')renderView();})()
    .catch(e=>{demoRev=null;throw e;});}
// La importación reutiliza el mazo «Demo» que ya hubiera, aunque esté en la papelera (de una versión anterior): se saca de ella.
async function ponDemo(d,info,device){await withProfileLock(d,'maintenance',()=>ponerMazo(d,servidorMazos(),info,todasLasCartas(),{deviceId:device}));if(d!==db)return;await loadCache();
  const ids=new Set(cache.cards.filter(c=>c.collectionId===cache.demo&&!c.deletedAt).map(c=>c.deckId)),muertos=cache.decks.filter(x=>x.deletedAt&&ids.has(x.id));
  if(muertos.length){await undoDeleteMany(d,muertos.map(x=>({entityType:'deck',id:x.id,revision:x.revision||0})),device);await loadCache();}}
const mazoDemo=()=>{if(!cache.demo)return null;const ids=new Set(cache.cards.filter(c=>c.collectionId===cache.demo&&!c.deletedAt).map(c=>c.deckId));return cache.decks.find(x=>ids.has(x.id)&&x.name==='Demo'&&!x.deletedAt)||null;};
// Abre la demo: si no está, la pone primero. Quien ya tiene los mazos la recibe por el camino de siempre.
async function probarDemo(b){if(b.disabled)return;b.disabled=true;demoFin=false;const texto=b.textContent,d=db;b.textContent='Cargando la demo…';
  try{await revisarDemo().catch(e=>console.warn('[Monkey] demo:',e));if(d!==db)return;let m=mazoDemo();
    if(!m){const r=await servidorMazos().mazos();if(d!==db)return;guardaDemoDe(r.demo);if(r.acceso&&!alumno()){try{localStorage.removeItem(claveNo());}catch{}await mazosAlDia.alDia();return;}
      if(!r.demo)throw new Error('La demo no está disponible ahora. Prueba dentro de un rato.');
      const device=(await getOne(d,'meta','deviceId'))?.value||'device';await ponDemo(d,r.demo,device);if(d!==db)return;m=mazoDemo();}
    if(m)await startStudy(m.id);else renderView();}
  finally{b.disabled=false;if(b.isConnected)b.textContent=texto;}}
// La mascota en dos posturas: «a» quieta; «b» con el ratón encima o el dedo puesto (Pedro, 24/12). Lo mueve monkey.css.
// Con la demo, cada puerta dice cuántas lleva y, al tocarla, se abre la demo entera (Pedro, 26/12).
function puertaHTML(n,hay,demo){const c=hay?deHoy.cuentas(scopeCon('bloque:'+n)):demo||null;
  return `<button class="mk-puerta p${n}" data-action="${hay||!demo?'bloque':'demo'}" data-id="${n}"${hay||demo?'':' disabled'}><span class="ic" aria-hidden="true">${['a','b'].map(p=>`<img class="${p}" src="img/puerta-${scopeAhora()==='bcm'?'c':''}${n}${p}.webp?v=1" alt="" width="742" height="280" decoding="async">`).join('')}</span><span class="tx"><b>${nomBloques()[n]}</b>${!hay&&demo?`<small class="mk-b-n"><span>${sumaC(c)}</span> tarjetas en la demo</small>`:c?`<span class="mk-b-n">${countsSpans(c)}</span>`:`<small>${cache.cerrado?'Guardado':'Próximamente'}</small>`}</span>${hay?`<strong>${sumaC(c)}</strong>`:demo?'<span class="va" aria-hidden="true">›</span>':''}</button>`;}
// El orden de los temas sale de temario/mazos/indice.json y se recuerda aquí. La Comunidad de Madrid (scope «bcm») tiene su propio índice.
const claveOrden=()=>'mk-orden-temas'+(scopeAhora()?'-'+scopeAhora()+'2':'');   // 2: desde el 24/12, la Comunidad de Madrid por bloques
function leeOrden(){let o={};try{o=JSON.parse(localStorage.getItem(claveOrden())||'{}')||{};}catch{}arbol.ponOrden(o);}leeOrden();
function mezclaHTML(){const L=mazosMezclados();if(!L.length)return '';const t=L.length===1?`«${esc(sinAlfa(L[0].d.name))}» junta ${L[0].n} temas. ¿Separarlo en un mazo por tema? Tu progreso se conserva.`:`${L.length} mazos juntan varios temas (${L.slice(0,3).map(x=>`«${esc(sinAlfa(x.d.name))}»`).join(', ')}${L.length>3?'…':''}). ¿Separarlos en un mazo por tema? Tu progreso se conserva.`;
  return `<div class="mk-ext-sug" role="status"><span>${t}</span><div><button class="mk-quiet" data-action="mezcla-no">Ahora no</button><button class="mk-primary" data-action="mezcla-si">Separar</button></div></div>`;}
async function separarMezclados(){const I=await leerIndiceMazos(),L=mazosMezclados();if(!I||!L.length)return;
  const {mazos,tarjetas,nuevos}=arbol.separar(L,I);
  // Primero los mazos y después las tarjetas, por la Colección (así se marcan y se envían). Las tareas de hoy las pasa a su mazo la Sesión al abrirse (recolocar).
  await coleccion.guardar('decks',mazos,{repintar:false});await coleccion.cambiarVarias('cards',tarjetas,{repintar:false});
  const p=cache.settings.loadPlan,cambia=l=>[...new Set(l.flatMap(id=>nuevos.get(id)||[id]))];
  if(p?.v===3&&[...p.fuera,...p.orden].some(id=>nuevos.has(id)))await coleccion.ajustar({loadPlan:{...p,fuera:cambia(p.fuera),orden:cambia(p.orden),createdAt:Date.now()}});
  await loadCache();renderView();toast('Listo: un mazo por tema');}
async function cargarOrdenTemas(){const I=await leerIndiceMazos();if(!I)return;const n=ordenDeBases(I);if(!arbol.ponOrden(n))return;
  try{localStorage.setItem(claveOrden(),JSON.stringify(n));}catch{}arbol.rehacer();if(view==='library')renderView();}
function currentDeckCards(){const ids=scopeCon(deckId);return cache.cards.filter(c=>ids.has(c.deckId)&&!c.suspended&&!c.orphan&&!c.conflict&&!c.deletedAt);}
const REVELAR='<button class="mk-reveal" data-action="reveal">Mostrar respuesta</button>';
// Botones de respuesta. Se guardan al pintar la pregunta para que al destapar no haya que calcular nada.
let notasListas=null;
function notasHTML(){const html=`${leechHTML(currentCard)}<div class="mk-ratings">${previewAnswers(currentCard,schedConfig(currentCard.id)).map(p=>`<button class="mk-rate ${p.grade}" data-action="answer" data-grade="${p.grade}"><span>${esc(p.display)}</span><b>${p.label}</b></button>`).join('')}</div>`;notasListas={c:currentCard,t:Date.now(),html};return html;}
// Se ha entrado en un tema que aún no se ha abierto: se dice cuáles tocan ahora.
function temaCerrado(){const a=deHoy.temasAbiertos(),D=a&&cache.decks.filter(d=>sesion.ambito.has(d.id)&&enPuerta(d));if(!D?.length||D.some(d=>a.ok.get(d.id)!==false))return '';
  const L=a.ahora.filter(d=>D.some(x=>arbol.bloqueDe(x)===arbol.bloqueDe(d))&&!d.extOf).slice(0,3).map(d=>sinAlfa(d.name));
  return `<h3>Este tema aún no toca</h3><p>Los temas se abren poco a poco. En «Tu plan» puedes elegir cuál va después.${L.length?` Ahora ${L.length===1?'toca':'tocan'} ${esc(new Intl.ListFormat('es').format(L))}.`:''}</p>`;}
function studyHTML(){
  if(!currentCard){if(!cartasDe(sesion.ambito).length)return `<div class="mk-study-top mk-est-cab">${studyBack()}<strong>${esc(sinAlfa(deckName))}</strong></div><div class="mk-empty"><h3>Este mazo está vacío</h3><button class="mk-primary" data-action="library">Volver a los mazos</button></div>`;
    if(sesion.tareas.length===0&&!sesion.proxima)return `<div class="mk-study-top mk-est-cab">${studyBack()}<strong>${esc(sinAlfa(deckName))}</strong>${fsButton()}</div>${finishBar()}<div class="mk-empty mk-fin">${deHoy.descanso()&&!(sesion.fila?.extended>0)?`<h3>Hoy es tu día de descanso</h3><p>${sesion.extras.length?'Tienes tarjetas sin terminar.':'No hay nada programado. Si te apetece estudiar, puedes adelantar repasos sin perjudicar el aprendizaje.'}</p>`:deHoy.empiezaEl()?`<h3>Las nuevas empiezan ${diaDicho(deHoy.empiezaEl())}</h3><div class="mk-extend"><button class="mk-secondary" data-action="empezar-ya">Empezar hoy</button></div>`:temaCerrado()||'<h3>Mazo completado</h3>'}${daySummaryHTML()}${extendHTML()}${extendRoom()>0?'':extrasHTML()/* con «Estudiar hoy», las pendientes van en ese botón */}<button class="mk-primary" data-action="library">Volver a los mazos</button></div>`;const sin=new Set(cache.cards.filter(faltaTexto).map(c=>c.id)),faltan=sesion.tareas.filter(t=>t.status==='pending'&&sin.has(t.cardId)).length;
    if(faltan)return `<div class="mk-study-top mk-est-cab">${studyBack()}<strong>${esc(sinAlfa(deckName))}</strong>${fsButton()}</div><div class="mk-empty"><h3>Faltan tarjetas por recibir</h3><p>${faltan===1?'La siguiente llegará':`Las ${faltan} siguientes llegarán`} cuando haya conexión.</p><button class="mk-secondary" data-action="refresh-session">Volver a intentarlo</button></div>`;
    return `<div class="mk-study-top mk-est-cab">${studyBack()}<strong>${esc(sinAlfa(deckName))}</strong>${fsButton()}</div><div class="mk-empty"><h3>Próximo paso pendiente</h3><p>${sesion.proxima?`Disponible a las ${new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',timeZone:cache.settings.timezone}).format(new Date(sesion.proxima.dueAt))}`:'La siguiente tarjeta todavía no ha alcanzado su vencimiento.'}</p>${extrasHTML()}<button class="mk-secondary" data-action="refresh-session">Actualizar</button></div>`;}
  const counts=newAwareCounts(),notas=notasHTML(),ed=editing&&!editingHtml?editableSides(currentCard):null,larga=esLarga(currentCard),cara=ed?caraEditar(currentCard,ed,revealed):caraEstudio(currentCard,!revealed),est=!!escena(currentCard);
  return `<div class="mk-study-top mk-est-cab">${studyBack()}<strong>${esc(sinAlfa(cache.decks.find(d=>d.id===currentCard.deckId)?.name||deckName))}</strong><div class="mk-marcha">${comboHTML()}${progressHTML(counts)}<div class="mk-session-counts">${countsSpans(counts)}</div></div><div class="mk-varia">${lapiz(currentCard)}</div><div class="mk-study-secondary"><button class="mk-icon mk-icon-sm mk-tem" data-action="temario" aria-label="Ver en el temario" title="Ver en el temario" disabled><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5C10 5 7 4.5 3 4.5V18c4 0 7 .5 9 2 2-1.500 5-2 9-2V4.500c-4 0-7 .5-9 2zM12 6.500V20"/></svg><b>Temario</b></button><button class="mk-icon mk-icon-sm" data-action="undo-answer" ${undoStack.length?'':'disabled'} aria-label="Deshacer la última respuesta (Ctrl+Z)" title="Deshacer (Ctrl+Z)">${ICON.undo}</button>${masHTML(currentCard)}</div></div><div class="mk-card-area${claseArea(est)}"><div class="mk-frame">${cara}</div></div>${editing&&editingHtml?editorInlineHTML():''}<div class="mk-study-controls">${editing&&!editingHtml?inlineEditBarHTML():larga?'':!revealed?REVELAR:notas}</div>`;
}
const volverHTML=(a,t)=>`<button class="mk-back" ${isFs()?'data-action="fullscreen" aria-label="Salir de pantalla completa"':`data-action="${a}" aria-label="${t}"`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>`;
// mk-editando: con el editor de campos debajo. mk-edita: se escribe sobre la propia tarjeta.
const claseArea=est=>(est?' mk-est':'')+(editing?editingHtml?' mk-editando':' mk-edita':'');
// Lo que no se usa en cada tarjeta, tras un solo botón (Pedro, 22/12). A la vista solo quedan deshacer y el lápiz.
function masHTML(c){const q=parDeTarjeta(c),p=q&&(q.enExt||!deVenta(q.mazo))?q:null,it=(a,t,k='',cl='')=>`<button class="mk-mi ${cl}" role="menuitem" data-action="${a}"><b>${t}</b>${k?`<kbd>${k}</kbd>`:''}</button>`;
  return `<div class="mk-mas"><button class="mk-icon mk-icon-sm" data-action="mas" aria-haspopup="menu" aria-expanded="false" aria-label="Más opciones de la tarjeta" title="Más opciones"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button><div class="mk-mas-m" role="menu" aria-label="Opciones de la tarjeta" hidden>${bloqueada(c)?'':it('edit-current','Editar','E')}${it('mia',laMia(c)?'Cambiar o quitar tu imagen':'Añadir tu imagen')}${p?it('move-card',p.enExt?'Devolver al mazo':'Pasar a la extensión','','mk-pasar'+(p.enExt?' en-ext':'')):''}${fsCabe()?it('fullscreen',isFs()?'Salir de pantalla completa':'Pantalla completa','F'):''}${it('delete-current','Eliminar','','mk-susp')}</div></div>`;}
function menuMas(abre){const w=root&&$('.mk-mas',root),m=w?.querySelector('.mk-mas-m');if(!m)return;const on=abre??m.hidden;m.hidden=!on;w.firstElementChild.setAttribute('aria-expanded',String(on));if(on)m.querySelector('button')?.focus({preventScroll:true});
  if(on&&!menuMas.ya){menuMas.ya=1;addEventListener('pointerdown',e=>{if(!e.target.closest?.('.mk-mas'))menuMas(false);},true);addEventListener('blur',()=>menuMas(false));/* el foco se va al marco de la tarjeta */
    addEventListener('keydown',e=>{const m=root&&$('.mk-mas-m:not([hidden])',root);if(!m)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();menuMas(false);$('.mk-mas>button',root)?.focus();return;}if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;e.preventDefault();const L=[...m.children],i=L.indexOf(document.activeElement);L[(i+(e.key==='ArrowDown'?1:-1)+L.length)%L.length].focus();},true);}}
let previewVolver='search',extVista=false;   // extVista: se ven las tarjetas de una extensión, abierta desde su mazo
function previewBack(){return volverHTML('back-search','Volver a '+(previewVolver==='search'?'Buscar':extVista?'la extensión':'los mazos'));}
function previewHTML(){
  const c=previewCard;
  if(!c)return `<div class="mk-study-top mk-est-cab">${previewBack()}<strong>${esc(sinAlfa(previewDeckName))}</strong>${fsButton()}</div><div class="mk-empty"><h3>No hay tarjetas en este mazo</h3></div>`;
  const ed=editing&&!editingHtml?editableSides(c):null;
  const cara=ed?caraEditar(c,ed,previewRevealed):caraEstudio(c,!previewRevealed);
  const phase=classifyCard({...c,suspended:false,buried:false})||'';
  const total=previewList.length||1,pos=Math.max(1,previewList.findIndex(x=>x.id===c.id)+1);
  return `<div class="mk-study-top mk-est-cab">${previewBack()}<strong>${esc(sinAlfa(cache.decks.find(d=>d.id===c.deckId)?.name||c.deckName||previewDeckName))}</strong><div class="mk-session-counts"><span><span class="${phase}">${pos}</span>/${total}</span></div><div class="mk-varia">${lapiz(c)}</div><div class="mk-study-secondary">${masHTML(c)}</div></div><div class="mk-card-area${claseArea(!!escena(c))}" data-noswipe data-preview-swipe><div class="mk-frame">${cara}</div></div>${editing&&editingHtml?editorInlineHTML(c):''}<div class="mk-study-controls">${editing&&!editingHtml?inlineEditBarHTML():previewRevealed?'':`<button class="mk-reveal" data-action="preview-reveal">Mostrar respuesta</button>`}</div>`;
}
function movePreview(delta){
  if(view!=='card'||previewList.length<2)return false;
  const i=previewList.findIndex(c=>c.id===previewCard?.id),next=((i<0?0:i)+delta+previewList.length)%previewList.length;
  previewCard=previewList[next];previewRevealed=false;editing=false;editingHtml=false;
  renderView();attachFrameBridge();const fr=$('.mk-card-area .mk-frame',root);if(fr)fr.classList.add(delta>0?'mk-entra-sig':'mk-entra-ant');return true;
}
function previewDeckCards(id){
  const ids=new Set([id,...collectDesc(id)]);
  return cache.cards.filter(c=>ids.has(c.deckId)&&!c.deletedAt&&!faltaTexto(c)).sort((a,b)=>((Number(a.dueAt)||Infinity)-(Number(b.dueAt)||Infinity))||((Number(a.createdAt)||0)-(Number(b.createdAt)||0)));
}
function deckFullName(id){const n=arbol.nodo(id);return n?.fullName||n?.name||cache.decks.find(d=>d.id===id)?.name||'';}
function openPreviewDeck(id){
  previewVolver='library';extVista=false;previewList=previewDeckCards(id);previewDeckName=deckFullName(id);
  previewCard=previewList[0]||null;previewRevealed=false;editing=false;editingHtml=false;view='card';
  renderView();if(previewCard)attachFrameBridge();
}
let hydrateRun=0;
async function hydrateFrames(){
  // Sustituye las referencias monkey-media: por data: URLs. En vez de cambiar el srcdoc de un iframe ya cargado
  // (Chrome lo deja en blanco), se crea un iframe nuevo con el contenido final y se cambia por el anterior.
  const run=++hydrateRun,card=view==='card'||view==='search'?previewCard:view==='editor'?editingCard:currentCard;
  for(const frame of $$('.mk-content-frame:not(.mk-leaving)',root)){try{const orig=frame.dataset.src||frame.getAttribute('srcdoc')||'';if(!/url\(\s*(&quot;|["'])?monkey-media:/i.test(orig))continue;let src=orig;for(const m of cache.media){if(m.collectionId&&card?.collectionId&&m.collectionId!==card.collectionId)continue;const token=`monkey-media:${encodeURIComponent(m.name)}`;if(!src.includes(token))continue;const dataUrl=await mediaDataUrl(m);if(!dataUrl)continue;src=src.split(token).join(dataUrl);}
    if(run!==hydrateRun||!frame.isConnected)return;if(src===orig)continue;if(frame.dataset.ready==='1'&&liveRender(frame,src))continue;const nf=frame.cloneNode(false);nf.setAttribute('srcdoc',src);nf.classList.add('mk-swap');nf.classList.remove('mk-incoming');frame.after(nf);   // la nueva (con imágenes) se carga encima, invisible, y se cambia de golpe al estar lista
    const sw=()=>{if(!nf.isConnected)return;nf.parentElement?.querySelectorAll('.mk-content-frame.mk-leaving').forEach(f=>f.remove());if(frame.isConnected)frame.remove();nf.classList.remove('mk-swap');};nf.addEventListener('load',sw,{once:true});setTimeout(sw,2500);}catch(e){console.warn('No se pudo cargar un medio',e);}}
  if(revealed)attachFrameBridge();
}
// Como Anki: el cuerpo lleva la clase «card» (para el CSS del mazo) y, en modo oscuro, «nightMode»; el fondo sigue el tema de la web.
// (8/12) Misma tarjeta, dos presentaciones: en móvil todas se ven como las creadas en Monkey (texto plano,
// sin la tipografía del mazo) y en ordenador como las importadas de Anki. Así no cambia el contenido, solo el aspecto.
const CARD_MONKEY_LOOK='html body,html body.card{font:17px/1.6 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif!important;margin:18px!important;text-align:left!important;color:#222}';
const CARD_ANKI_LOOK='html body,html body.card{font-family:arial,helvetica,sans-serif!important;font-size:20px!important;line-height:1.45!important;text-align:center!important}';
function cardLookCss(card,css){const mobile=typeof matchMedia==='function'&&matchMedia('(max-width:560px)').matches;
  if(mobile)return CARD_MONKEY_LOOK;   // móvil: tarjeta creada en Monkey para todas
  if(!card||card.source!=='anki'||!String(css||'').trim())return CARD_ANKI_LOOK;   // ordenador: las creadas en Monkey imitan a las importadas
  return '';}   // ordenador + importada con CSS propio: se respeta tal cual
// La ficha solo para las tarjetas de los mazos de las tres puertas (Pedro, 18/12).
// Quien compra los mazos no edita sus tarjetas ni copia el texto con facilidad; solo Pedro (Pedro, 18/12). Por el mazo del que vienen, también si se pasan a una extensión.
const bloqueada=c=>!!c&&!soyAdmin()&&(!!cache.plataforma?.has(c.collectionId)||deMisMazos(c)),noEditable=()=>toast('Las tarjetas del temario no se pueden editar');
// Una tarjeta pasada a la extensión de un tema sigue con la ficha, aunque la extensión se haya creado en el dispositivo (Pedro, 18/12).
const extPrincipal=c=>{const d=c&&cache.decks.find(x=>x.id===c.deckId);return d?.extOf?{deckId:d.extOf}:null;};
function deMisMazos(c,sinDemo){if(!sinDemo&&cache.demo&&c?.collectionId===cache.demo)return true;   // por la tarjeta: el mazo «Demo» puede venir de una versión anterior (Pedro, 19/12: se podían copiar y editar)
  let d=c&&cache.decks.find(x=>x.id===c.deckId);for(let i=0;d&&i<8;i++){if(enPuerta(d)||!sinDemo&&esDemo(d))return true;d=d.parentId&&cache.decks.find(x=>x.id===d.parentId);}return false;}
// Al estudiar una tarjeta de los mazos α, el marco lleva la ficha entera, también con la respuesta tapada: así se coloca antes de enseñarla y nada se mueve al destaparla (Pedro, 22/12).
function escena(c){if(!enTarjeta()||editingHtml||!c||!(deMisMazos(c)||deMisMazos(extPrincipal(c)))||/<(?:input|mk-)/i.test(c.frontHtml||''))return null;const h=ficha(shownBack(c));return h?.includes('<div class="r ')?h:null;}
// Tarjetas largas (larga.js): solo las de los mazos propios, y al estudiar. Al editarlas o en el buscador se ven como cualquier otra.
const esLarga=c=>view==='study'&&!editing&&!!escena(c)&&!!datosLarga(c);
// La larga va encima del marco, que sigue vivo debajo: así la siguiente sale en el acto y con su imagen ya preparada. Antes el marco se quitaba y,
// al acabar una larga, se esperaba a que se guardara la respuesta y a rehacerlo (Pedro, 24/12: «ha tardado mucho en cargar»).
const pintaLarga=()=>{const m=root&&$('.mk-card-area .mk-frame',root);if(!m)return;let n=$('.mk-larga',m);const si=!!currentCard&&esLarga(currentCard);m.classList.toggle('mk-con-larga',si);if(!si){n?.remove();return;}
  if(!n){n=document.createElement('div');n.className='mk-larga';m.append(n);if(document.activeElement?.tagName==='IFRAME')document.activeElement.blur();/* si no, el teclado se queda en el marco tapado */}
  const c=currentCard;if(!trucos)cargaTrucos().then(()=>{if(currentCard===c&&animaDe(c))pintaLarga();});
  montaLarga(n,c,{dibujo:animaDe(c)?(b,paso)=>{b.dataset.n=animaDe(c);verAnima(b,paso??(mitad(datosLarga(c))?2:0));}:null,mini:miniDe(animaDe(c)),pon:(g,largaMal)=>answerCurrent(g,{largaMal}).catch(showError),plazo:g=>previewAnswers(currentCard,schedConfig(currentCard.id)).find(p=>p.grade===g)?.display||''});};
const caraEstudio=(c,tapada)=>{const e=escena(c);return renderFrame(e||(tapada?c.frontHtml:shownBack(c)),c.css,false,c,e?'est espera'+(tapada?' tapado':'')+(view==='card'?' mirar':isLeech(c)?' fallona':'')+(animaDe(c)?' anima':''):'');};
// Al editar una de los mazos α, el mismo aspecto que al estudiarla: la pregunta arriba y la respuesta en su panel (Pedro, 25/12). Solo cambia el CSS: lo que se guarda es lo de siempre.
const caraEditar=(c,ed,dada)=>{const e=escena(c);return renderFrame(dada?ed.back:ed.front,ed.css,true,c,e?'st edita '+(/<div class="r (\w+)/.exec(e)?.[1]||''):'');};
// Dentro del marco: coloca la ficha con motor() cuando ya se conocen las letras y las medidas de sus imágenes; si una imagen no llega, no espera más de 1,2 s.
const ESCENA=`const TAM=new Map(),elige=(${motor})(TAM);let ficha0=null,turno=0,pintando=0;const caja=()=>document.querySelector('.st .cu')||document.scrollingElement;
const letras=Promise.race([Promise.all([300,400,500,600].map(p=>document.fonts.load(p+' 20px Barlow'))),new Promise(r=>setTimeout(r,400))]).catch(()=>{});
const mide=u=>TAM.has(u)?1:/^(blob|data):/.test(u)?new Promise(r=>{const i=new Image();i.onload=()=>{TAM.set(u,[i.naturalWidth||600,i.naturalHeight||400]);r()};i.onerror=r;i.src=u}):0;
const coloca=async()=>{const B=document.body;if(!B.classList.contains('est')){ficha0=null;return}ficha0=B.querySelector(':scope>.f')||ficha0;if(!ficha0)return;const yo=++turno,us=[...ficha0.querySelectorAll('img')].map(i=>i.getAttribute('src')||''),
pon=()=>{if(yo!==turno)return;ficha0.remove();let d=B.querySelector('.esc');if(!d){d=document.createElement('div');d.className='esc';B.prepend(d)}const y=caja().scrollTop;const tapa=B.classList.contains('tapado');B.classList.remove('tapado');/* tapada, el panel es más alto: se mide como destapada, para que nada se mueva */elige(ficha0,innerWidth,innerHeight,innerWidth<=640,d);B.classList.toggle('tapado',tapa);const v=document.createElement('button');v.className='ver';v.type='button';v.textContent='Mostrar respuesta';v.onclick=()=>parent.postMessage({monkeyKey:' '},'*');d.querySelector('.panel').append(v);B.classList.remove('espera');if(y&&!B.classList.contains('tapado'))caja().scrollTop=y};
if(coloca.ya&&us.every(u=>TAM.has(u)))return pon();const tarde=setTimeout(pon,1200);await letras;const L=us.map(mide);if(L.includes(0))return;/* faltan imágenes: cuando lleguen, medios() vuelve a llamar */await Promise.all(L);clearTimeout(tarde);coloca.ya=1;pon()};addEventListener('resize',()=>coloca());`;
function renderFrame(html,css='',editable=false,card=null,est=''){
  // El interior de la tarjeta sigue el modo elegido en la web; si no ha elegido, el del dispositivo (4.4, 16/12).
  const tema=document.documentElement.dataset.theme,noche=tema==='dark'?'all':tema==='light'?'not all':'(prefers-color-scheme:dark)';
  // Al editar no se aclara: lo que se guarda sale de la propia tarjeta.
  const fi=est?html:editable||!(deMisMazos(card)||deMisMazos(extPrincipal(card)))?null:ficha(html);if(fi)html=fi;
  const aclara=!(editable&&est)&&!matchMedia(noche).matches&&mazoOscuro(css);if(aclara&&!editable){html=htmlDeDia(html);css=cssDeDia(css);}
  const nonce=uid().replace(/-/g,''),sinCopia=!editable;const safe=sanitizeImportedHtml(html||'');// Al editar sobre fondo blanco, el amarillo, el celeste y el rosa de los mazos de Pedro no se leen: se ven con los tonos de día de la ficha (solo en pantalla, no en lo guardado).
  const tintas=editable&&!est&&!matchMedia(noche).matches&&!mazoOscuro(css)?'[style*="255, 255, 127"]{color:#7d5c00!important}[style*="170, 255, 255"]{color:#0a6580!important}[style*="255, 170, 255"]{color:#863a9b!important}':'';
  const style=String(css||'').replace(/<\/style/gi,'<\\/style')+(editable?EDIT_CSS+tintas:'');const look=cardLookCss(card,css);// Si la nota trae su propio color para la cloze (p. ej. el azul de Pedro, #aaffff), se respeta también en modo oscuro;
  // solo se cambia el azul por defecto de Anki, que no se lee sobre fondo oscuro.
  const cz=/\.cloze\s*\{[^}]*?color\s*:\s*([^;}!]+)/i.exec(String(css||'')),ownCloze=!!cz&&!/^(blue|#00f|#0000ff)$/i.test(cz[1].trim());const bridge=editable?EDIT_BRIDGE(nonce):`<script nonce="${nonce}">(()=>{${ESCENA}let pz=0;/* Pellizco (16/12): amplía como una foto hacia el punto señalado, sin recolocar el texto. */let fo=1,ex=0,ey=0;const marco=document.createElement('i');/* ocupa la pantalla: sin él una tarjeta corta no tendría sitio para desplazarse */const foto=(v,fx,fy)=>{if(Math.abs(ex-scrollX)>1)ex=scrollX;if(Math.abs(ey-scrollY)>1)ey=scrollY;/* posición exacta: el navegador la redondea */const b=document.body,f1=fo,cx=(fx+ex)/f1,cy=(fy+ey)/f1;fo=Math.min(5,Math.max(1,v));if(f1===1&&fo>1){const q=b.getBoundingClientRect(),x=(q.left+scrollX),y=(q.top+scrollY);b.style.transformOrigin=-x+'px '+-y+'px';marco.style.cssText='position:absolute;z-index:-1;pointer-events:none;left:'+-x+'px;top:'+-y+'px;width:'+innerWidth+'px;height:'+innerHeight+'px';b.append(marco);}b.style.transform=fo===1?'':'scale('+fo+')';document.documentElement.classList.toggle('amp',fo>1);if(fo===1)marco.remove();ex=Math.max(0,cx*fo-fx);ey=Math.max(0,cy*fo-fy);scrollTo(ex,ey);};const pts=new Map();let d0=0,z0=1;addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const [a,b]=[...pts.values()];d0=Math.hypot(a[0]-b[0],a[1]-b[1]);z0=fo;pz=1;}},true);addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2&&d0>8){const [a,b]=[...pts.values()];foto(z0*Math.hypot(a[0]-b[0],a[1]-b[1])/d0,(a[0]+b[0])/2,(a[1]+b[1])/2);}},true);const pe=e=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);if(pz){e.stopImmediatePropagation();if(!pts.size){pz=0;d0=0;}}};addEventListener('pointerup',pe,true);addEventListener('pointercancel',pe,true);let ts=null;addEventListener('touchstart',e=>{const t=e.touches[0];ts=e.touches.length===1?{x:t.clientX,y:t.clientY,t:Date.now(),sx:scrollX}:null;},{passive:true});addEventListener('touchend',e=>{const s=ts;ts=null;if(!s||pz||e.touches.length)return;const p=e.changedTouches[0],dx=(p.clientX-s.x),dy=(p.clientY-s.y);if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.5||Date.now()-s.t>800||Math.abs(scrollX-s.sx)>2)return;const sel=getSelection();if(sel&&String(sel).length)return;parent.postMessage({monkeySwipe:dx<0?1:-1},'*');},{passive:true});addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();foto(fo*Math.exp(-Math.max(-60,Math.min(60,e.deltaY))*(e.deltaMode?.05:.008)),e.clientX,e.clientY);},{passive:false});const MU=new Map(),MT=new Map(),MI=[];const medios=m=>{for(const k in (m||{})){if(!MU.has(k)){const u=URL.createObjectURL(m[k]);MU.set(k,u);MT.set(u,k);if(/^image/.test(m[k].type)){/* ya decodificada al salir: sin salto de altura */const i=new Image();i.src=u;i.decode().then(()=>{if(i.naturalWidth)TAM.set(u,[i.naturalWidth,i.naturalHeight])}).catch(()=>{});MI.push(i);if(MI.length>12)MI.shift();}}}const falta=new Set();let toca=0;for(const el of [document,ficha0].flatMap(x=>x?[...x.querySelectorAll('[src^="monkey-media:"],[poster^="monkey-media:"]')]:[])){for(const a of ['src','poster']){const v=el.getAttribute(a);if(!v||v.indexOf('monkey-media:')!==0)continue;const u=MU.get(v);if(u){toca=1;el.setAttribute(a,u);if(el.tagName==='SOURCE'&&el.parentElement&&el.parentElement.load)el.parentElement.load();}else falta.add(v);}}if(toca&&!pintando)coloca();return [...falta];};const pide=()=>{const f=medios({});if(f.length)parent.postMessage({monkeyNeedMedia:f},'*');};const vuelta=h=>{for(const [u,k] of MT)if(h.indexOf(u)>=0)h=h.split(u).join(k);return h;};{const ini=()=>{pide();coloca()};if(document.readyState==='loading')addEventListener('DOMContentLoaded',ini);else ini();}addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.monkeyMedia&&!e.data.monkeyRender){medios(e.data.monkeyMedia);const S=e.data.monkeySin;/* una imagen que no está: la tarjeta sale ya sin ella, en vez de quedarse en negro 1,2 s */if(S&&S.length){let q=0;for(const x of [document,ficha0])if(x)for(const i of x.querySelectorAll('img'))if(S.includes(i.getAttribute('src'))){i.remove();q=1}if(q)coloca()}}});document.addEventListener('load',e=>{const i=e.target;if(i.tagName==='IMG'){i.toggleAttribute('data-alta',i.naturalHeight>i.naturalWidth);i.toggleAttribute('data-apaisada',i.naturalWidth>1.5*i.naturalHeight);}},true);/* imágenes más altas que anchas (dibujos con leyenda, tablas largas): la ficha no las encoge ni las aplasta; las muy apaisadas no van al lado de la respuesta */let baja=false;/* respuesta que no cabe: tras un momento baja sola, despacio; cualquier toque, rueda o tecla la para (Pedro, 18/12) */let au=0;const auPara=()=>{if(au){cancelAnimationFrame(au);au=0}};['wheel','touchstart','pointerdown','keydown'].forEach(t=>addEventListener(t,auPara,{capture:true,passive:true}));const lento=()=>{auPara();if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;let t0=0,lt=0,C=caja(),y=C.scrollTop;const paso=t=>{if(!t0)t0=lt=t;const dt=Math.min(t-lt,50)/1000,e=t-t0;lt=t;if(e<1100){au=requestAnimationFrame(paso);return}const r=C.scrollHeight-C.clientHeight-y;if(fo>1||r<1){au=0;return}y+=Math.min(r,64*Math.min(1,(e-1100)/800)*Math.min(1,Math.max(.15,r/100))*dt);C.scrollTop=y;au=requestAnimationFrame(paso)};au=requestAnimationFrame(paso)};addEventListener('scroll',()=>{const b=caja().scrollTop>8||fo>1;if(b!==baja){baja=b;parent.postMessage({monkeyBaja:b},'*');}},{passive:true,capture:true});const foco=()=>setTimeout(()=>{const i=document.querySelector('[data-mk-type],[data-mk-write]');if(i)i.focus();},60);foco();addEventListener('input',e=>{const tg=e.target;if(tg&&tg.matches&&tg.matches('[data-mk-type],[data-mk-write]'))parent.postMessage({monkeyTyped:tg.value},'*');},true);addEventListener('keydown',e=>{if(!e.isTrusted)return;const k=e.key,c=e.ctrlKey||e.metaKey;{const tg=e.target;if(tg&&tg.matches&&tg.matches('input,textarea')){if(k==='Enter'&&!e.shiftKey&&tg.matches('[data-mk-type]')){e.preventDefault();parent.postMessage({monkeyTyped:tg.value,reveal:1},'*');}else if(k==='Escape')tg.blur();return;}}if(k===' '||(k==='Enter'&&!c&&!e.repeat&&!e.target.closest?.('a,button,summary'))||k==='1'||k==='2'||k==='3'||k==='ArrowLeft'||k==='ArrowRight'||(!c&&(k==='f'||k==='F'||k==='e'||k==='E'))||k==='Escape'||(c&&(k==='z'||k==='Z'))){if(k!=='Escape')e.preventDefault();parent.postMessage({monkeyKey:k,ctrl:c},'*');}},true);let lt=0,lx=0,ly=0,sx=0,sy=0,st=0;addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;sx=e.clientX;sy=e.clientY;st=Date.now();},true);addEventListener('pointerup',e=>{if(e.pointerType!=='touch')return;const dx=e.clientX-sx,dy=e.clientY-sy,dt=Date.now()-st;if(Math.abs(dx)>=50&&Math.abs(dx)>Math.abs(dy)*1.3&&dt<1000){lt=0;parent.postMessage({monkeySwipe:dx<0?1:-1},'*');return;}const t=Date.now();if(t-lt<330&&Math.abs(e.clientX-lx)<40&&Math.abs(e.clientY-ly)<40){lt=0;parent.postMessage({monkeyDbl:1},'*');}else{lt=t;lx=e.clientX;ly=e.clientY;parent.postMessage({monkeyTap:1},'*');}},true);addEventListener('message',e=>{if(e.source!==parent||!e.data)return;if(e.data.monkeyRender){const r=e.data.monkeyRender,st=document.querySelectorAll('style');r.styles.forEach((t,i)=>{if(st[i]&&st[i].textContent!==t)st[i].textContent=t;});document.body.className=r.cls;document.body.innerHTML=r.body;ficha0=null;pintando=1;if(e.data.monkeyMedia)medios(e.data.monkeyMedia);pide();pintando=0;coloca();if(r.pregunta){foto(1,0,0);auPara()}/* tarjeta nueva: sin la ampliación de la anterior (Pedro, 16/12); si ya está bajando sola, sigue */if(!au)scrollTo(0,0);foco();if(r.lento)lento()}if(e.data.monkeyLento)lento();if(typeof e.data.monkeyScroll==='number'){auPara();caja().scrollBy({top:e.data.monkeyScroll,behavior:'smooth'})};});})();<\/script>`;
  const csp=`default-src 'none'; img-src blob: data:; media-src blob: data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'`;
  return `<iframe class="mk-content-frame${aclara&&editable?' mk-osc':''}" data-kind="${editable?'ed':'ro'}" sandbox="allow-scripts" title="Contenido de tarjeta" srcdoc="${esc(`<!doctype html><html><head><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name=viewport content="width=device-width,initial-scale=1"><style>html{scrollbar-width:none${editable?'':';touch-action:pan-x pan-y'}}html::-webkit-scrollbar{display:none}body{font:17px/1.6 system-ui,sans-serif;color:#222;margin:18px;overflow-wrap:anywhere}img,video{max-width:100%;height:auto}.cloze{font-weight:700;color:#2764a5} ${style} ${look} ${'@media '+noche+'{html,body,body.card{background:transparent!important;color:#e9e9e9!important}'+(ownCloze?'':'.cloze{color:#8fc9cb}')+'}'}${fi?fichaCss(noche)+(est?estudioCss(noche)+(editable?EDITA_CSS:''):''):''}</style><style>${letraFicha}${sinCopia?'body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}input,textarea{-webkit-user-select:text;user-select:text}':''}</style>${sinCopia?`<script nonce="${nonce}">for(const t of ['copy','cut','contextmenu','dragstart'])addEventListener(t,e=>e.preventDefault(),true);<\/script>`:''}</head><body class="card${fi?' ficha':''}${est?' '+est:''}">${bridge.replace('(()=>{',"(()=>{if(matchMedia('"+noche+"').matches)document.body.classList.add('nightMode','night_mode');")}${safe}</body></html>`)}"></iframe>`;
}
function limpiaHtml(html){const doc=new DOMParser().parseFromString(`<body>${html}</body>`,'text/html');doc.querySelectorAll('script,iframe,frame,object,embed,form,base,link,noscript,template,meta[http-equiv],animate[attributeName$=href],set[attributeName$=href]').forEach(x=>x.remove());for(const el of doc.body.querySelectorAll('*')){for(const a of [...el.attributes]){if(/^on/i.test(a.name)||a.name==='srcdoc'||/^(?:(?:javascript|vbscript):|data:text\/html)/i.test(a.value.replace(/[\0-\x20]+/g,'')))el.removeAttribute(a.name);if(['href','src','xlink:href'].includes(a.name)&&/^\s*(?:https?:|\/\/)/i.test(a.value))el.removeAttribute(a.name);}}return doc.body.innerHTML;}
// Lo limpio se vuelve a leer y a limpiar hasta que ya no cambia: hay código preparado para parecer inofensivo la primera vez y despertar al volver a leerlo (25/12). Si no se queda quieto, sale como texto.
function sanitizeImportedHtml(html){let h=limpiaHtml(html);for(let i=0;i<5;i++){const otra=limpiaHtml(h);if(otra===h)return h;h=otra;}return esc(h);}
// (12/12) Se pintan los resultados de 100 en 100 (antes, miles de filas en cada letra: ~2 s en el móvil). «Ver todas» usa la lista completa.
const BUSCA_PAGINA=100;let buscaMostrados=BUSCA_PAGINA;
function masResultadosHTML(){const resto=searchResults.length-buscaMostrados;return resto>0?`<button class="mk-secondary mk-results-more" data-action="search-more">Mostrar ${Math.min(resto,BUSCA_PAGINA)} más · quedan ${resto}</button>`:'';}
// Resultados agrupados por tema (Pedro, 16/12). Las tarjetas de una extensión salen en el grupo de su mazo.
let buscaBloque=0,buscaGrupos=[],buscaParecidas=null;   // las palabras con las que se han buscado parecidas, si no había ninguna con todas
function agrupar(L){const porId=new Map(cache.decks.map(d=>[d.id,d])),G=new Map(),memo=new Map(),temario=cache.decks.some(enPuerta);
  const de=id=>{if(memo.has(id))return memo.get(id);let d=porId.get(id);const m=d?.extOf&&porId.get(d.extOf);if(m&&!m.deletedAt)d=m;let a=d,k=0;while(a&&posTema(a)===1e6&&k++<30)a=porId.get(a.parentId);
    const g={id:d?.id||'',num:a===d&&d?numTema(d):'·',nombre:sinAlfa(d?.name)||'Sin mazo',pos:a?posTema(a):1e6,bloque:!temario?0:a&&enPuerta(a)?Math.floor(posTema(a)/1000):soyAdmin()?1:0,L:[]},o=G.get(g.id)||g;G.set(g.id,o);memo.set(id,o);return o;};
  for(const c of L)de(c.deckId).L.push(c);
  if(buscaParecidas)return [...G.values()].filter(g=>g.L.length);   // la más parecida, primero
  return [...G.values()].filter(g=>g.L.length).sort((x,y)=>x.pos-y.pos||x.nombre.localeCompare(y.nombre,'es',{numeric:true}));}
function ponResultados(L){buscaGrupos=agrupar(L);if(buscaBloque&&!buscaGrupos.some(g=>g.bloque===buscaBloque))buscaBloque=0;
  searchResults=buscaGrupos.filter(g=>!buscaBloque||g.bloque===buscaBloque).flatMap(g=>g.L);previewCard=searchResults.find(c=>c.id===previewCard?.id)||searchResults[0]||null;}
const buscaAncho=()=>matchMedia('(min-width:1000px)').matches;
// Palabras buscadas, sin operadores ni campos, para señalarlas en el texto.
const buscaTerminos=()=>buscaParecidas||(searchQuery.replace(/-?\b[a-z]+:("[^"]*"|\S+)/gi,' ').match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>!/^(AND|OR|NOT)$/.test(t)&&(t.length>1||/\d/.test(t))).map(normalizeSearch);
function senala(texto,T){const t=texto.normalize('NFC'),n=normalizeSearch(t);if(!T.length||n.length!==t.length)return {html:esc(texto),hay:false};const m=new Uint8Array(t.length);let hay=false;
  for(const x of T)for(let i=n.indexOf(x);i>=0;i=n.indexOf(x,i+x.length)){m.fill(1,i,i+x.length);hay=true;}
  let h='';for(let i=0;i<t.length;){let j=i;while(j<t.length&&m[j]===m[i])j++;h+=m[i]?`<mark>${esc(t.slice(i,j))}</mark>`:esc(t.slice(i,j));i=j;}return {html:h,hay};}
function filaResultado(c,T){const q=senala(corta(preguntaDe(c),160)||'Imagen',T);let sub='';
  if(!q.hay&&T.length){const a=respuestaDe(c),k=Math.min(...T.map(x=>normalizeSearch(a).indexOf(x)).filter(x=>x>=0)),i=Math.max(0,k-30);if(Number.isFinite(k))sub=senala((i?'…':'')+corta(a.slice(i?a.indexOf(' ',i)+1:0),90),T).html;}
  const fase=c.phase==='new'?'new':classifyCard({...c,suspended:false,buried:false})||'learning';
  return `<div class="mk-fila${c.id===previewCard?.id?' sel':''}"><button data-action="preview-card" data-id="${esc(c.id)}"><i class="${fase}" aria-hidden="true"></i><span>${q.html}${sub?`<small>${sub}</small>`:''}</span></button>${c.deletedAt?`<button class="mk-quiet" data-action="restore-card" data-id="${esc(c.id)}">Restaurar</button>`:c.suspended?`<button class="mk-quiet" data-action="suspend-card" data-id="${esc(c.id)}">Reactivar</button>`:''}</div>`;}
function searchResultRows(){const T=buscaTerminos(),F=nomBloques().slice(1).map((_,k)=>k+1).map(b=>[b,buscaGrupos.filter(g=>g.bloque===b).reduce((n,g)=>n+g.L.length,0)]).filter(x=>x[1]),total=buscaGrupos.reduce((n,g)=>n+g.L.length,0);let quedan=buscaMostrados;
  if(!total)return `<div class="mk-empty"><h3>${buscaFalta()?'Ninguna de las descargadas coincide':'Ninguna tarjeta coincide'}</h3></div>`;
  const filtros=F.length>1?`<div class="mk-filtros" role="group" aria-label="Bloque">${[[0,total],...F].map(([b,n])=>`<button data-action="busca-bloque" data-id="${b}" aria-pressed="${b===buscaBloque}">${b?nomBloques()[b]:'Todas'} ${n}</button>`).join('')}</div>`:'';
  return (buscaParecidas?'<p class="mk-parecidas">Ninguna tiene todas esas palabras. Las más parecidas:</p>':'')+filtros+buscaGrupos.filter(g=>!buscaBloque||g.bloque===buscaBloque).map(g=>{if(quedan<=0)return '';const L=g.L.slice(0,quedan);quedan-=L.length;
    return `<section class="mk-grupo"><h3>${g.num==='·'?'':`<span>${g.num}</span>`}<b>${esc(g.nombre)}</b><em>${g.L.length}</em></h3><div>${L.map(c=>filaResultado(c,T)).join('')}</div></section>`;}).join('')+masResultadosHTML();}
// En el ordenador, la tarjeta elegida se ve entera al lado de la lista.
function buscaPanelHTML(){const c=previewCard;if(!searchQuery||!c||!buscaAncho())return '';
  return `<div class="mk-panel-cab"><span>${esc(String(c.deckPath||c.deckName||'').split('::').map(sinAlfa).pop())}</span>${c.deletedAt?'':`${bloqueada(c)?'':`<button class="mk-icon mk-icon-sm" data-action="preview-edit" aria-label="Editar" title="Editar">${ICON.edit}</button>`}<button class="mk-icon mk-icon-sm" data-action="delete-card" data-id="${esc(c.id)}" aria-label="Eliminar: va a la papelera" title="Eliminar">${ICON.trash}</button>`}</div><div class="mk-card-area"><div class="mk-frame">${renderFrame(shownBack(c),c.css,false,c)}</div></div>`;}
// Lo que el buscador aún no puede encontrar: mazos sin poner o tarjetas sin texto. Se dice; si no, parece que no existen (Pedro, 24/12).
function buscaFalta(){if(/^(Actualizando|Queda)/.test(mazosAlDia.estado))return mazosAlDia.estado;const n=cache.cards.filter(c=>faltaTexto(c)&&!c.deletedAt).length;
  if(n)return n===1?'Falta 1 tarjeta por descargar':`Faltan ${n.toLocaleString('es-ES')} tarjetas por descargar`;
  return esDueno()&&!alumno()&&(!scopeAhora()||scopeAhora()==='bcm')&&!cache.plataforma?.size?'Los mazos aún se están descargando':'';}
function pintaFalta(){const p=$('.mk-falta',root);if(p){const t=searchQuery?buscaFalta():'';p.textContent=t;p.hidden=!t;}}
// Han llegado tarjetas con el buscador abierto: se vuelve a buscar, y la lista solo se toca si cambia.
function refrescaBusqueda(){if(view!=='search'||!root||!searchQuery)return;const antes=searchResults.map(c=>c.id).join(),vacia=!antes;busca();if(vacia||searchResults.map(c=>c.id).join()!==antes)pintaBusqueda();else pintaFalta();}
function pintaBusqueda(){pintaFalta();const q=!!searchQuery,res=$('.mk-results',root),dirs=$('.mk-recientes',root),pan=$('.mk-panel',root);if(res){res.innerHTML=q?searchResultRows():'';res.hidden=!q;}if(dirs)dirs.hidden=q;$('.mk-busca',root)?.classList.toggle('dos',q&&!!searchResults.length);$('[data-action=busca-borra]',root)?.toggleAttribute('hidden',!q);pintaPanel(pan);}
function pintaPanel(pan=$('.mk-panel',root)){if(!pan)return;const h=buscaPanelHTML(),k=h?previewCard.id+':'+(previewCard.revision||0):'';if(pan.dataset.k===k)return;pan.dataset.k=k;pan.innerHTML=h;if(h)hydrateFrames();pintaMia();}
// Sin escribir nada, el buscador enseña las últimas búsquedas (22/12; antes, los mazos con sus contadores: Pedro no entendía qué hacían ahí). Cada oposición, las suyas, y a las 48 h se borran (24/12); las de antes, sin fecha, también.
const claveBuscadas=()=>'mk-buscadas'+(scopeAhora()?'-'+scopeAhora():''),buscadas=(k=claveBuscadas())=>{try{const L=JSON.parse(localStorage.getItem(k))||[],v=L.filter(x=>x.t>Date.now()-48*36e5);if(v.length<L.length)localStorage.setItem(k,JSON.stringify(v));return v;}catch{return [];}};
let apuntaT=0;function apuntaBusqueda(){clearTimeout(apuntaT);const q=searchQuery.trim(),k=claveBuscadas();if(q.length<3||!searchResults.length)return;
  apuntaT=setTimeout(()=>{try{localStorage.setItem(k,JSON.stringify([{q,t:Date.now()},...buscadas(k).filter(x=>!q.toLowerCase().startsWith(x.q.toLowerCase()))].slice(0,6)));}catch{}},1200);}
function searchHTML(){const q=!!searchQuery;
  return `<h2 class="sr">Buscar</h2><div class="mk-busca${q&&searchResults.length?' dos':''}"><div class="mk-campo">${ICON.search}<input class="mk-search-input" id="mk-search-q" value="${esc(searchQuery)}" placeholder="Buscar en tus tarjetas" aria-label="Buscar en tus tarjetas" autocomplete="off"><button data-action="busca-borra" aria-label="Borrar la búsqueda"${q?'':' hidden'}>×</button></div><div class="mk-search-hint" role="status"></div><p class="mk-falta" hidden></p><div class="mk-results"${q?'':' hidden'}>${q?searchResultRows():''}</div><div class="mk-recientes" role="group" aria-label="Últimas búsquedas"${q?' hidden':''}>${buscadas().map(x=>`<button type="button" data-action="busca-otra">${esc(x.q)}</button>`).join('')}</div><aside class="mk-panel" aria-label="Tarjeta">${buscaPanelHTML()}</aside></div>`;}
function plain(s){return String(s||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();}
// Configuración por bloques (12/12): «Tu plan», «Al estudiar» y «Avanzado» (cerrado). Cada cambio se guarda solo;
// los botones − / + esperan un momento antes de guardar para no recolocar las tarjetas en cada pulsación.
let cfgAdv=false,cfgPend=null,cfgT=null;
const cfgActual=()=>({...cache.settings,...(cfgPend||{})});
const cfgPaso=(v,dir,paso)=>dir>0?v+paso(v):v-paso(v-1);
function cfgLater(patch,ms=700){cfgPend={...(cfgPend||{}),...patch};clearTimeout(cfgT);cfgT=setTimeout(cfgFlush,ms);if(view==='settings')renderView();}
function cfgFlush(){clearTimeout(cfgT);const p=cfgPend;cfgPend=null;if(p)return ajustar(p).catch(showError);}
function hayTeclear(){return cache.cards.some(c=>!c.deletedAt&&/<mk-cmp /.test(c.backHtml||''));}
function settingsHTML(){const c=cfgActual(),tol={...TOLERANCIA_DEFECTO,...(c.typeTolerance||{})};
  return `<div class="mk-view-head mk-solo"><h2 class="sr">Ajustes</h2><span class="mk-cfg-ok" aria-live="polite"></span></div><div class="mk-cfg">
<div class="mk-sc-grupo">${filaSC('guia',ICON.guia,'Cómo funciona Monkey')}${filaSC('backup',ICON.sync,'Sincronización y copias',`<span class="mk-sync-sub">${syncCorto()}</span>`)}${esDueno()?filaSC('alumno',ICON.mazo,alumno()?'Volver a mi Monkey':'Ver como alumno',alumno()?'Tus mazos y tu progreso':'Sin el temario y con la demo'):''}</div>
<details class="mk-cfg-blk mk-cfg-adv" ${cfgAdv?'open':''}><summary data-action="cfg-adv">Avanzado</summary>
${hayTeclear()?`<div class="mk-cfg-row col"><b>Al teclear la respuesta, perdonar</b><div class="mk-cfg-chips">${[['mayusculas','Mayúsculas'],['tildes','Tildes'],['signos','Signos y espacios']].map(([k,n])=>`<button data-action="cfg-tol" data-id="${k}" class="${tol[k]?'on':''}" aria-pressed="${!!tol[k]}">${n}</button>`).join('')}</div></div>`:''}
<div class="mk-cfg-row col">${datesHTML(c)}</div></details>
${trashHTML()}</div>`;}
// Botones de la Configuración (12/12).
function accionCfg(a,b){const c=cfgActual(),id=b.dataset.id;
  switch(a){
    case'cfg-tol':{const t={...TOLERANCIA_DEFECTO,...(c.typeTolerance||{})};t[id]=!t[id];ajustar({typeTolerance:t}).catch(showError);return true;}
    case'cfg-adv':cfgAdv=!cfgAdv;return true;}
  return false;}
// Guarda un cambio de la Configuración y recoloca las tarjetas si hace falta (tope, semana o zona horaria).
async function ajustar(patch){const old=cache.settings,c={...old,...patch};
  const calendarChanged=('week' in patch||'timezone' in patch)&&(c.timezone!==old.timezone||[1,2,3,4,5,6,0].some(k=>Number(c.week?.[k]??1)!==Number(old.week?.[k]??1)));
  const before=maxGap();await coleccion.ajustar(calendarChanged?{...patch,calendarConfigVersion:(old.calendarConfigVersion||1)+1}:patch);
  if(calendarChanged||maxGap()!==before)await capStrict();
  if(calendarChanged)await rebalanceAll();
  if(view==='settings')renderView();savedFeedback();}
// Lo que cuenta en «Cómo vas»: sin las extensiones que no están metidas en su mazo, que no salen a estudiar (Pedro, 31/12).
const enEstudio=()=>{const no=sinEnchufar();return no.size?cache.cards.filter(c=>!no.has(c.deckId)):cache.cards;};
// Previsión de las estadísticas (9/12): modelo de carga esperada (reparto.js) con las nuevas que entrarán cada día.
function previsionStats(today){const week={...cache.settings.week},pd=deHoy.cupo(today)!=null?deHoy.mazosDelPlan():null;
  const nuevasDia=day=>{const f=effectiveFactor(day,week);if(f<=0)return 0;let q=deHoy.cupo(day);
    if(q==null){const g=cache.settings.globalNewLimit;if(g!=null)q=Math.ceil(g*f);else{const ds=cache.decks.filter(d=>!d.deletedAt&&cache.cards.some(c=>c.deckId===d.id&&c.phase==='new'));const ls=ds.map(deHoy.limiteDeMazo);q=ls.length&&ls.every(v=>v!=null)?Math.ceil(ls.reduce((a,b)=>a+b,0)*f):null;}}
    if(day===today&&q!=null)q=Math.max(0,q-deHoy.empezadasHoy());return q;};
  const L=enEstudio(),cards=pd?L.filter(c=>c.phase!=='new'||pd.has(c.deckId)):L;
  try{return previsionCarga({cards,today,days:16,config:cache.settings,fail:failRates(),nuevasDia});}catch(e){console.warn('[Monkey] previsión',e);return [];}}
// «Cómo vas» (1/1/2027): solo los mazos por debajo del 90 % de aciertos al repasar en 30 días, con sus tarjetas falladas para releerlas; los demás, plegados.
// Una extensión metida en su mazo cuenta con él. Con menos de 20 repasos no dice nada. Ámbar 80–89 %, rojo menos.
function comoVasHTML(now){const desde=now-30*DAY_MS,carta=new Map(),porId=new Map(cache.decks.map(d=>[d.id,d]));
  for(const c of enEstudio())carta.set(c.id,c);
  const acc=new Map();for(const r of visitas(cache.reviews,{desde,timezone:cache.settings.timezone})){const c=r.fromPhase!=='new'&&carta.get(r.cardId);if(!c)continue;const id=porId.get(c.deckId)?.extOf||c.deckId,a=acc.get(id)||{n:0,ok:0,mal:new Map()};acc.set(id,a);a.n++;
    if(r.grade!=='again')a.ok++;else if(!c.deletedAt)a.mal.set(c,(a.mal.get(c)||0)+1);}
  const filas=[...acc].filter(([,a])=>a.n>=20).map(([id,a])=>({nombre:sinAlfa(nombreMazo(porId.get(id))||'Mazo'),p:Math.round(a.ok/a.n*100),mal:[...a.mal].sort((x,y)=>y[1]-x[1]).map(x=>x[0])})).sort((a,b)=>a.p-b.p);
  if(!filas.length)return '';
  const flojos=filas.filter(x=>x.p<90),resto=filas.slice(flojos.length),pct=x=>`<strong class="${x.p>=90?'bien':x.p>=80?'medio':'flojo'}">${x.p} %</strong>`;
  return `<section class="mk-stat-section mk-comovas"><h3>Donde más fallas</h3>${flojos.map(x=>`<details><summary><span>${esc(x.nombre)}<small>${x.mal.length===1?'1 tarjeta fallada':`${x.mal.length} tarjetas falladas`}</small></span>${pct(x)}</summary><ul>${x.mal.map(c=>`<li><b>${esc(preguntaDe(c)||'Imagen')}</b><p>${esc(respuestaDe(c)||'Imagen')}</p></li>`).join('')}</ul></details>`).join('')||'<p>Ningún mazo por debajo del 90 %</p>'}${resto.length?`<details class="mk-cv-resto"><summary><span>${flojos.length?(resto.length===1?'Otro mazo':`Otros ${resto.length} mazos`):(resto.length===1?'1 mazo':`${resto.length} mazos`)}, del ${resto[0].p} % para arriba</span></summary><ul>${resto.map(x=>`<li><span>${esc(x.nombre)}</span>${pct(x)}</li>`).join('')}</ul></details>`:''}</section>`;}
// «Cómo vas» (22/12): solo lo que dice algo a quien estudia. Fuera el dominio, R/H, regularidad, carga teórica y las distribuciones.
function statisticsHTML(){
  const now=Date.now(),timezone=cache.settings.timezone||'Europe/Madrid',today=localDayKey(now,timezone),eligible=enEstudio().filter(c=>!c.deletedAt&&!c.suspended&&!c.orphan&&!c.conflict),mil=n=>Math.round(n).toLocaleString('es-ES',{useGrouping:'always'});
  const empezadas=eligible.filter(c=>c.phase!=='new').length,verdes=eligible.filter(c=>classifyCard(c)==='review').length;
  const overdue=eligible.filter(c=>c.phase!=='new'&&!deHoy.espera(c)&&(c.dueKind==='short'?(Number(c.dueAt)||Infinity)<=now:atrasada(c.dueDay,today,cache.settings.week))).length;
  const dailyMap=new Map(cache.daily.map(d=>[d.day,d])),byDay=new Map();for(const r of cache.reviews){const key=localDayKey(Number(r.answeredAt)||0,timezone);const x=byDay.get(key)||{n:0,mal:0};x.n++;if(r.grade==='again')x.mal++;byDay.set(key,x);}
  const recent=[];const [yy,mm,dd]=today.split('-').map(Number);for(let n=0;n<14;n++){const day=new Date(Date.UTC(yy,mm-1,dd-n)).toISOString().slice(0,10),x=byDay.get(day)||{n:0,mal:0},d=dailyMap.get(day)||{};
    recent.push({day,total:Math.max(x.n,Number(d.responses)||0)+(cache.remoteDaily?.[day]||0),nuevas:Number(d.newIntroduced)||0,p:x.n?Math.round((x.n-x.mal)/x.n*100):null});}
  // Un solo gráfico: lo hecho hasta hoy y lo que viene (Pedro, 30/12, «la ola»). Cada día: hechas, nuevas, rojas y verdes.
  const prev=previsionStats(today);diasVas=recent.slice(1).reverse().map(x=>({day:x.day,p:[x.total,0,0,0],lee:x.total?[x.nuevas?`${mil(x.nuevas)} nuevas`:'',x.p==null?'':`${x.p} % bien`].filter(Boolean).join(' y '):''}));diasVas.hoy=diasVas.length;
  for(const [i,d] of (prev.length?prev:[{day:today,nuevas:0,rojas:0,verdes:0,total:0}]).entries())diasVas.push({day:d.day,falta:true,p:[i?0:recent[0].total,d.nuevas,d.rojas,d.verdes],lee:[!i&&recent[0].total?`${mil(recent[0].total)} hechas`:'',...[[d.nuevas,'nuevas'],[d.rojas,'rojas'],[d.verdes,'verdes']].map(([n,t])=>Math.round(n)?`${mil(n)} ${t}`:'')].filter(Boolean).join(', ')});
  const suma=d=>d.p.reduce((a,x)=>a+x,0),mx=Math.max(1,...diasVas.map(suma)),corto=d=>new Date(d.day+'T12:00:00Z').toLocaleDateString('es-ES',{day:'numeric',month:'short',timeZone:'UTC'}),rojas=empezadas-verdes,nuevas=eligible.length-empezadas;
  return `<h2 class="sr">Cómo vas</h2>
  <div class="mk-cifra"><b>${mil(verdes)}<small>bien sabidas</small></b><span>De ${mil(eligible.length)} tarjetas</span></div>
  <div class="mk-tira" aria-hidden="true">${[['v',verdes],['r',rojas],['q',nuevas]].map(([k,n])=>n?`<i class="${k}" style="flex-grow:${n}"></i>`:'').join('')}</div>
  <div class="mk-cifras">${[[rojas,'Aprendiendo','r'],[nuevas,'Sin empezar','q'],[overdue,'Atrasadas'],[recent.slice(0,7).reduce((n,x)=>n+x.total,0),'Respuestas en 7 días']].map(([n,t,k])=>`<div><b>${mil(n)}</b><span>${k?`<i class="${k}"></i>`:''}${t}</span></div>`).join('')}</div>
  <section class="mk-stat-section"><h3>Lo hecho y lo que viene</h3><div class="mk-cifra mk-cifra2"><b></b><span></span></div>
    <div class="mk-dias" aria-label="Tarjetas por día" aria-valuemax="${diasVas.length-1}">${diasVas.map(d=>{const n=suma(d);return `<div${d.falta?'':' class="ya"'}>${n<.5?'<u></u>':`<p style="height:${n/mx*100}%">${d.p.map((x,j)=>x?`<i class="${'hnrv'[j]}" style="flex-grow:${x}"></i>`:'').join('')}</p>`}</div>`;}).join('')}</div>
    <div class="mk-rep-axis mk-dias-eje" style="--hoy:${(diasVas.hoy+.5)/diasVas.length*100}%"><span>${corto(diasVas[0])}</span><b>Hoy</b><span>${corto(diasVas.at(-1))}</span></div>
    <div class="mk-ley"><span><i class="h"></i>Hechas</span><span><i class="n"></i>Nuevas</span><span><i class="r"></i>Rojas</span><span><i class="v"></i>Verdes</span></div></section>
  ${comoVasHTML(now)}${leechListHTML()}`;
}
let diasVas=[];
function ataDias(){const caja=$('.mk-dias',root),c=$('.mk-cifra2',root);if(!caja)return;const D=diasVas,mil=n=>Math.round(n).toLocaleString('es-ES',{useGrouping:'always'}),leer=i=>{const d=D[i],n=d.p.reduce((a,x)=>a+x,0),t=i===D.hoy?'Hoy':new Date(d.day+'T12:00:00Z').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).replace(/^./,x=>x.toUpperCase()),l=`${t}${d.lee?`: ${d.lee}`:''}`;
    caja.querySelector('.ve')?.classList.remove('ve');caja.children[i].classList.add('ve');c.firstElementChild.innerHTML=n<.5?(d.falta&&i!==D.hoy?'Descanso':'0'):`${mil(n)}<small>${d.falta?'tarjetas':'respuestas'}</small>`;c.lastElementChild.textContent=l;caja.setAttribute('aria-valuetext',`${l}. ${mil(n)}`);};
  lector(caja,()=>D.length,leer,{fijo:D.hoy});leer(D.hoy);}
// Sincronización y copias (19/12, Pedro: «profesional y visualmente sencillo»): arriba el estado con un solo botón; debajo, las acciones
// como filas de lista (icono, nombre y una línea), agrupadas en tarjetas.
const filaSC=(accion,icono,titulo,linea='',fin='')=>`<button class="mk-mi mk-sc-fila" data-action="${accion}"><span class="mk-mi-ic">${icono}</span><span class="mk-mi-tx"><b data-label>${titulo}</b>${linea?`<small>${linea}</small>`:''}</span>${fin?`<span class="mk-sc-fin">${fin}</span>`:`<svg class="mk-sc-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`}</button>`;
function transferHTML(){return `<div class="mk-view-head mk-est-cab">${volverHTML('settings','Volver a Ajustes')}<h2>Sincronización y copias</h2></div><div class="mk-transfer mk-sc">${syncInfoHTML()}<p class="mk-sc-nota" data-mazos${mazosAlDia.estado?'':' hidden'}>${esc(mazosAlDia.estado)}</p>
  <div class="mk-sc-grupo">${filaSC('export-backup',ICON.descargar,'Exportar copia','Mazos, imágenes y progreso en un archivo .monkey')}${filaSC('choose-restore',ICON.subir,'Restaurar copia')}</div>
  <details class="mk-sc-mal"><summary>Si algo va mal</summary><div class="mk-sc-grupo">${filaSC('comprobar',ICON.revisar,'Comprobar colección','Arregla tarjetas con menos progreso que su historial')}${filaSC('volver-a',ICON.undo,'Volver a como estaba…','Deshace lo respondido desde una hora')}${filaSC('completa',ICON.sync,'Sincronización completa','Subir todo lo de aquí o bajar todo lo de la nube')}</div></details>
  ${driveSettingsHTML()}<div id="mk-transfer-status"></div></div>`;}
// ===== Crear y editar con tipos de nota (9/12, MASTER §5.2) =====
// La tarjeta se edita tal como se estudia: el mismo marco y el mismo aspecto, y se escribe directamente sobre ella.
let draft=null,typedAnswer=null,typedFor=null;
const mkNames=c=>cache.media.filter(m=>!m.collectionId||!c?.collectionId||m.collectionId===c.collectionId).map(m=>m.name).filter(Boolean);
function lastTipo(){try{const t=localStorage.getItem('mk-last-type');return esTipoMonkey(t)?t:'mk-basic';}catch{return 'mk-basic';}}
function abrirBorrador({tipo,campos,tags=[],card,nuevo,volver='library',ord=0}){draft={tipo,campos:{...camposVacios(tipo),...normalizar(tipo,campos)},tags:[...tags],lado:'q',ord,modo:'editar',nuevo,volver,ioGrupo:1,ioSel:null,ioUrl:null};editingCard=card;editingNewCard=nuevo;
  if(TIPOS[tipo].io)cargarImagenIO().catch(()=>{});}
async function cargarImagenIO(){const d=draft;if(!d)return;const m=/src=["']?([^"'>\s]+)/i.exec(d.campos.Imagen||'');if(!m)return;let name=m[1];try{name=decodeURIComponent(name.replace(/^monkey-media:/,''));}catch{}
  const row=cache.media.find(x=>x.name===name);if(!row)return;const blob=await getMedia(db,row.id);if(!blob||draft!==d)return;if(d.ioUrl)URL.revokeObjectURL(d.ioUrl);d.ioUrl=URL.createObjectURL(blob);if(view==='editor')renderView();}
function creadorFrame(){const d=draft,c=editingCard,names=mkNames(c),css=pintar(d.tipo,{},0).css;
  const mark=(k,v)=>`<mk-f data-f="${esc(k)}" data-ph="${esc(ayudaCampo(k))}">${v}</mk-f>`;
  return renderFrame(mapMediaRefs(pintarEditable(d.tipo,d.campos,d.ord,d.lado,mark),names),css,true,c);}
function ordsHTML(){const d=draft,os=ordinales(d.tipo,d.campos);if(os.length<2)return '';if(!os.includes(d.ord))d.ord=os[0];
  return `<div class="mk-cr-ords" role="group" aria-label="Tarjeta que se ve">${os.map(o=>`<button type="button" data-action="cr-ord" data-ord="${o}" aria-pressed="${o===d.ord}">${esc(nombreTarjeta(d.tipo,o))}</button>`).join('')}</div>`;}
function ioEditorHTML(){const d=draft,zs=leerZonas(d.campos.Zonas),g=d.ioGrupo||1,grupos=[...new Set([...gruposZonas(zs),g])].sort((a,b)=>a-b);
  return `<div class="mk-io-tool"><div class="mk-io-bar"><label class="mk-file-btn"><span>${d.campos.Imagen?'Cambiar imagen':'Elegir imagen'}</span><input type="file" hidden accept="image/png,image/jpeg,image/gif,image/webp" data-io-img></label>
    <div class="mk-cr-seg sm" role="group" aria-label="Grupo de la zona">${grupos.map(n=>`<button type="button" data-action="io-grupo" data-g="${n}" aria-pressed="${n===g}" class="io-g${n%6}">${n}</button>`).join('')}<button type="button" data-action="io-grupo" data-g="${Math.max(0,...grupos)+1}" data-nuevo="1" aria-label="Grupo nuevo" title="Grupo nuevo">+</button></div>
    <button type="button" class="mk-tbtn" data-action="io-borrar"${d.ioSel==null?' disabled':''}>${ICON.trash}<span>Borrar zona</span></button>
    <div class="mk-cr-seg sm" role="group" aria-label="Al estudiar"><button type="button" data-action="io-modo" data-m="todas" aria-pressed="${d.campos.Modo!=='una'}">Ocultar todas</button><button type="button" data-action="io-modo" data-m="una" aria-pressed="${d.campos.Modo==='una'}">Solo la preguntada</button></div></div>
    <div class="mk-io-ed">${d.ioUrl?`<div class="mk-io-in" data-io-ed><img src="${esc(d.ioUrl)}" alt="" draggable="false">${zs.map((z,i)=>`<div class="mk-io-zr io-g${z.g%6}${i===d.ioSel?' sel':''}" data-i="${i}" style="left:${z.x*100}%;top:${z.y*100}%;width:${z.w*100}%;height:${z.h*100}%"><span>${z.g}</span></div>`).join('')}</div>`:`<p class="mk-muted">${d.campos.Imagen?'Cargando la imagen…':'Elige una imagen para empezar.'}</p>`}</div>
    <div class="mk-io-fields"><label>Encabezado<div class="mk-rich" contenteditable="true" data-io-f="Encabezado" data-ph="Opcional">${sanitizeImportedHtml(d.campos.Encabezado||'')}</div></label><label>Extra (se ve al responder)<div class="mk-rich" contenteditable="true" data-io-f="Extra" data-ph="Opcional">${sanitizeImportedHtml(d.campos.Extra||'')}</div></label></div>
    <p class="mk-muted">Arrastra sobre la imagen para tapar una zona. Las zonas del mismo grupo forman una tarjeta. Toca una zona para elegirla y cambiarle el grupo o borrarla.</p></div>`;}
function creadorExtrasHTML(){const d=draft,t=TIPOS[d.tipo];
  if(d.tipo==='mk-basic-optrev')return `<label class="mk-cr-switch"><input type="checkbox" data-cr-flag="Invertida"${d.campos.Invertida?' checked':''}><span>Crear también la tarjeta invertida (respuesta → pregunta)</span></label>`;
  if(t.cloze)return `<div class="mk-cr-tools"><button type="button" class="mk-tbtn" data-action="cr-cloze" data-n="nuevo" title="Ctrl+Mayús+C"><span>Ocultar en un hueco nuevo</span></button><button type="button" class="mk-tbtn" data-action="cr-cloze" data-n="mismo" title="Ctrl+Mayús+Alt+C"><span>Ocultar en el mismo hueco</span></button><span class="mk-cr-hint">Selecciona texto en la tarjeta. Cada número de hueco es una tarjeta.</span></div>`;
  if(t.teclear)return `<p class="mk-muted mk-cr-note">Al estudiar tecleas la respuesta y se corrige letra a letra. Qué se ignora (mayúsculas, tildes, signos) se elige en Configuración.</p>`;
  if(t.escribir)return `<p class="mk-muted mk-cr-note">Al estudiar escribes tu respuesta; al mostrarla ves las dos juntas y los términos clave que has incluido.</p>`;
  if(t.anidada)return `<div class="mk-cr-tools"><button type="button" class="mk-tbtn mk-an-btn" data-action="cr-cloze" data-n="mismo" title="Anidar en esta tarjeta (Ctrl+Mayús+Alt+C)"><code>[...]</code><span>En esta tarjeta</span></button><button type="button" class="mk-tbtn mk-an-btn" data-action="cr-cloze" data-n="nuevo" title="Anidar en otra tarjeta (Ctrl+Mayús+C)"><code>[...]+</code><span>En otra tarjeta</span></button><span class="mk-cr-hint">Selecciona lo que quieres anidar. Al estudiar se ven resueltas las tarjetas anteriores y ocultas las siguientes.</span></div>`;
  return '';}
function creadorHTML(){const d=draft,c=editingCard,t=TIPOS[d.tipo],io=t.io&&d.modo==='editar';
  const deckSel=d.nuevo?`<label class="mk-cr-field mk-cr-deck"><span class="sr-only">Mazo</span><select id="mk-edit-deck">${cache.decks.filter(x=>!x.deletedAt&&(!isEmptyDefault(x)||x.id===c.deckId)).sort((a,b)=>(a.fullName||a.name).localeCompare(b.fullName||b.name,'es')).map(x=>`<option value="${esc(x.id)}" ${x.id===c.deckId?'selected':''}>${esc(sinAlfa(x.fullName||x.name).split('::').join(' › '))}</option>`).join('')}</select></label>`:'';
  const tipos=ORDEN_TIPOS.map(id=>`<button type="button" class="mk-cr-tipo" data-action="cr-tipo" data-tipo="${id}" aria-pressed="${id===d.tipo}"><b>${esc(TIPOS[id].nombre)}</b><span>${esc(TIPOS[id].resumen)}</span></button>`).join('');
  const lados=io?'':`<div class="mk-cr-seg" role="group" aria-label="Cara"><button type="button" data-action="cr-lado" data-lado="q" aria-pressed="${d.lado==='q'}">Pregunta</button><button type="button" data-action="cr-lado" data-lado="a" aria-pressed="${d.lado==='a'}">Respuesta</button></div>`;
  return `<div class="mk-view-head mk-est-cab">${volverHTML('cancel-edit',d.volver==='library'?'Volver a los mazos':d.volver==='tarjetas'?'Volver a Tarjetas':'Volver')}<h2>${d.nuevo?'Crear tarjeta':'Editar tarjeta'}</h2></div>
  <div class="mk-creator"><div class="mk-cr-top">${d.nuevo?'<span class="mk-cr-w">En</span>':''}${deckSel}<span class="mk-cr-w">${d.nuevo?'de tipo':'Tipo'}</span><details class="mk-cr-field mk-cr-tipos"${d.abrirTipos?' open':''}><summary aria-label="Tipo de tarjeta: ${esc(t.nombre)}"><b>${esc(t.nombre)}</b></summary><div class="mk-cr-grid">${tipos}</div></details></div>
  <div class="mk-cr-bar">${lados}<span class="mk-cr-ords-w">${ordsHTML()}</span></div>
  ${io?ioEditorHTML():`<div class="mk-card-area"><div class="mk-frame">${creadorFrame()}</div></div>`}
  ${creadorExtrasHTML()}
  <div class="mk-cr-foot"><label class="mk-cr-tags"><span aria-hidden="true">#</span><input id="mk-tags" value="${esc(d.tags.join(' '))}" placeholder="Etiquetas, separadas por espacios" aria-label="Etiquetas"></label></div>${inlineEditBarHTML('cancel-edit','save-card','')}</div>`;}
function refrescarOrds(){const w=$('.mk-cr-ords-w',root);if(w&&draft)w.innerHTML=ordsHTML();}
function leerCamposSueltos(){const d=draft;if(!d)return;for(const el of $$('[data-io-f]',root))d.campos[el.dataset.ioF]=limpiarCampo(el.innerHTML);const t=$('#mk-tags',root);if(t)d.tags=t.value.trim().split(/\s+/).filter(Boolean);}
async function cambiarTipo(nuevo){const d=draft;if(!d||!esTipoMonkey(nuevo))return;d.abrirTipos=false;if(nuevo===d.tipo){renderView();return;}leerCamposSueltos();
  const conv=convertir(d.tipo,nuevo,d.campos);
  if(conv.perdidos.length&&(await sheet({title:`Cambiar a «${TIPOS[nuevo].nombre}»`,text:`Este tipo no tiene sitio para: ${conv.perdidos.join(', ')}. Ese contenido se perderá.`,options:[{label:'Cambiar igualmente',value:'ok',danger:true},{label:'Cancelar',value:null,quiet:true}]}))?.value!=='ok')return;
  d.tipo=nuevo;d.campos=conv.campos;d.ord=0;d.lado='q';d.ioSel=null;if(TIPOS[nuevo].io)cargarImagenIO().catch(()=>{});renderView();}
function bindCreador(){const d=draft;if(!d)return;
  $('[data-cr-flag]',root)?.addEventListener('change',e=>{d.campos[e.target.dataset.crFlag]=e.target.checked?'1':'';refrescarOrds();});
  $('.mk-cr-tipos',root)?.addEventListener('toggle',e=>{d.abrirTipos=e.target.open;});
  for(const el of $$('[data-io-f]',root))el.addEventListener('input',()=>{d.campos[el.dataset.ioF]=limpiarCampo(el.innerHTML);});
  const file=$('[data-io-img]',root);file?.addEventListener('change',async()=>{const f=file.files?.[0];if(!f)return;try{const bytes=new Uint8Array(await f.arrayBuffer());const {name,blob}=await storePastedImage(bytes,editingCard);d.campos.Imagen=`<img src="${name}">`;if(d.ioUrl)URL.revokeObjectURL(d.ioUrl);d.ioUrl=URL.createObjectURL(blob);d.campos.Zonas='[]';d.ioSel=null;renderView();}catch(e){showError(e);}});
  const ed=$('[data-io-ed]',root),img=ed?.querySelector('img');if(!ed||!img)return;
  let ini=null,caja=null;const pos=e=>{const r=img.getBoundingClientRect();return [Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),Math.min(1,Math.max(0,(e.clientY-r.top)/r.height))];};
  ed.addEventListener('pointerdown',e=>{const z=e.target.closest('.mk-io-zr');if(z){const i=Number(z.dataset.i);d.ioSel=d.ioSel===i?null:i;const zs=leerZonas(d.campos.Zonas);d.ioGrupo=zs[d.ioSel]?.g||d.ioGrupo;renderView();return;}
    if(e.button>0)return;e.preventDefault();ed.setPointerCapture(e.pointerId);ini=pos(e);caja=document.createElement('div');caja.className=`mk-io-zr io-g${(d.ioGrupo||1)%6} nueva`;ed.append(caja);});
  ed.addEventListener('pointermove',e=>{if(!ini||!caja)return;const p=pos(e),x=Math.min(ini[0],p[0]),y=Math.min(ini[1],p[1]),w=Math.abs(p[0]-ini[0]),h=Math.abs(p[1]-ini[1]);Object.assign(caja.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});});
  const fin=e=>{if(!ini)return;const p=pos(e),x=Math.min(ini[0],p[0]),y=Math.min(ini[1],p[1]),w=Math.abs(p[0]-ini[0]),h=Math.abs(p[1]-ini[1]);ini=null;caja?.remove();caja=null;
    if(w<.01||h<.01)return;const zs=leerZonas(d.campos.Zonas),r=v=>Math.round(v*10000)/10000;zs.push({x:r(x),y:r(y),w:r(w),h:r(h),g:d.ioGrupo||1});d.campos.Zonas=JSON.stringify(zs);d.ioSel=null;renderView();};
  ed.addEventListener('pointerup',fin);ed.addEventListener('pointercancel',()=>{ini=null;caja?.remove();caja=null;});}
function accionCreador(a,b){const d=draft;if(!d)return false;
  switch(a){
    case'cr-tipo':cambiarTipo(b.dataset.tipo).catch(showError);return true;
    case'cr-lado':leerCamposSueltos();d.lado=b.dataset.lado==='a'?'a':'q';renderView();return true;
    case'cr-ord':leerCamposSueltos();d.ord=Number(b.dataset.ord)||0;renderView();return true;
    case'cr-cloze':{const f=$('.mk-content-frame[data-kind=ed]',root);f?.contentWindow?.postMessage({monkeyCloze:b.dataset.n==='mismo'?'mismo':'nuevo'},'*');return true;}
    case'io-grupo':{const g=Math.max(1,Number(b.dataset.g)||1);d.ioGrupo=g;const zs=leerZonas(d.campos.Zonas);if(b.dataset.nuevo)d.ioSel=null;else if(d.ioSel!=null&&zs[d.ioSel]){zs[d.ioSel].g=g;d.campos.Zonas=JSON.stringify(zs);}renderView();return true;}
    case'io-borrar':{const zs=leerZonas(d.campos.Zonas);if(d.ioSel!=null){zs.splice(d.ioSel,1);d.campos.Zonas=JSON.stringify(zs);d.ioSel=null;}renderView();return true;}
    case'io-modo':d.campos.Modo=b.dataset.m==='una'?'una':'todas';renderView();return true;
  }return false;}
async function guardarBorrador(){const d=draft,c=editingCard;if(!d||!c)return;leerCamposSueltos();
  const falta=faltaParaGuardar(d.tipo,d.campos);if(falta)throw new Error(falta);
  let deck=null;if(d.nuevo){const id=$('#mk-edit-deck',root)?.value;deck=cache.decks.find(x=>x.id===id&&!x.deletedAt);if(!deck)throw new Error('Selecciona un mazo válido antes de guardar.');try{localStorage.setItem('mk-last-deck',deck.id);localStorage.setItem('mk-last-type',d.tipo);}catch{}}
  const r=await guardarNotaMonkey({tipo:d.tipo,campos:d.campos,tags:d.tags,card:c,nuevo:d.nuevo,deck});if(!r)return;
  if(d.nuevo){if(splitReturn){const back=splitReturn;splitReturn=null;draft=null;editingCard=null;editingNewCard=false;await startStudy(back);return;}
    toast(r.cards.length>1?`Guardadas ${r.cards.length} tarjetas. Escribe la siguiente.`:'Guardada. Escribe la siguiente.');
    const tipo=d.tipo;abrirBorrador({tipo,campos:{},tags:d.tags,card:{id:uid(),noteId:uid(),deckId:deck.id,collectionId:deck.collectionId||'manual',source:'manual',frontHtml:'',backHtml:'',tags:[],revision:0,contentRevision:0},nuevo:true});renderView();return;}
  const volver=d.volver,id=c.id;if(d.ioUrl)URL.revokeObjectURL(d.ioUrl);draft=null;editingCard=null;editing=false;editingHtml=false;
  const upd=cache.cards.find(x=>x.id===id&&!x.deletedAt)||r.cards[0]||null;
  if(volver==='study'){currentCard=upd||currentCard;view='study';}else if(volver==='card'){previewCard=upd||previewCard;if(previewCard)previewList=previewList.map(x=>x.id===previewCard.id?previewCard:x);view='card';}else view='library';
  renderView();toast('Cambios guardados');}
async function salirBorrador(){const d=draft;await discardEditorMedia().catch(()=>{});if(d?.ioUrl)URL.revokeObjectURL(d.ioUrl);draft=null;editingCard=null;editingNewCard=false;
  if(splitReturn){const back=splitReturn;splitReturn=null;await startStudy(back);return;}view=['study','card','tarjetas'].includes(d?.volver)?d.volver:'library';renderView();}
/** Guarda una nota de un tipo de Monkey: crea las tarjetas que falten, actualiza las que ya hay (conservan su progreso)
 *  y manda a la papelera, tras confirmarlo, las que la nota ya no genera. */
async function guardarNotaMonkey({tipo,campos,tags,card,nuevo,deck}){
  const names=mkNames(card),t=TIPOS[tipo],now=Date.now(),prior=nuevo?null:cache.notes.find(n=>n.id===card.noteId);
  const hermanas=nuevo?[]:cache.cards.filter(x=>x.noteId===card.noteId&&!x.deletedAt),quiero=ordinales(tipo,campos);
  const sobran=hermanas.filter(x=>!quiero.includes(Number(x.ordinal)||0));
  if(sobran.length){const conProg=sobran.filter(x=>x.phase&&x.phase!=='new').length;
    if((await sheet({title:sobran.length===1?'Se quitará una tarjeta':`Se quitarán ${sobran.length} tarjetas`,text:`${sobran.map(x=>nombreTarjeta(tipo,Number(x.ordinal)||0)).join(', ')} ya no ${sobran.length===1?'sale':'salen'} de esta nota${conProg?` y ${conProg===1?'tiene':'tienen'} progreso`:''}. Irán a la papelera y podrás recuperarlas.`,options:[{label:'Guardar',value:'ok',primary:true},{label:'Cancelar',value:null,quiet:true}]}))?.value!=='ok')return null;}
  const deckId=nuevo?deck.id:card.deckId,collectionId=nuevo?(deck.collectionId||'manual'):(card.collectionId||'manual');
  const limpios=Object.fromEntries(Object.entries(campos).map(([k,v])=>[k,limpiarCampo(v)]));
  const note={...(prior||{id:card.noteId,source:'manual',createdAt:now}),sourceGuid:prior?.sourceGuid||card.noteId,modelId:tipo,modelName:t.nombre,fields:limpios,tags:[...tags],deckId:prior?.deckId||deckId,deckIds:prior?.deckIds||[deckId],revision:(prior?.revision||0)+1,contentRevision:(prior?.contentRevision||0)+1,localContentOverride:true,updatedAt:now};
  const cards=quiero.map((ord,i)=>{const previa=hermanas.find(x=>(Number(x.ordinal)||0)===ord),base=previa||(nuevo&&i===0?{...card}:{id:uid()}),p=pintar(tipo,limpios,ord);
    const out={...base,noteId:note.id,ordinal:ord,deckId:previa?base.deckId:deckId,collectionId:previa?(base.collectionId||collectionId):collectionId,source:'manual',modelId:tipo,noteType:t.nombre,cardType:nombreTarjeta(tipo,ord),templateName:nombreTarjeta(tipo,ord),templateId:`${tipo}:${ord}`,
      frontHtml:mapMediaRefs(p.frontHtml,names),backHtml:mapMediaRefs(p.backHtml,names),css:p.css,fields:{...limpios},tags:[...tags],revision:(base.revision||0)+1,contentRevision:(base.contentRevision||0)+1,localContentOverride:true};
    if(!previa)Object.assign(out,{createdAt:now,firstAnsweredAt:null,phase:'new',stepIndex:null,nominalInterval:0,dueAt:0,dueDay:null,dueKind:'new',suspended:false,orphan:false,conflict:false,sourceOrder:now+i});
    return out;});
  const mediaRows=(await Promise.all(editorSessionMediaIds.map(id=>getOne(db,'media',id)))).filter(Boolean);
  await coleccion.editar({cartas:cards,notas:[note],medios:mediaRows.map(m=>({...m,editorTemp:false})),registros:[{type:nuevo?'create':'edit-note',entityType:nuevo?'card':'note',entityId:nuevo?cards[0]?.id:note.id,revision:note.revision,payload:{tipo,tarjetas:cards.length,quitadas:sobran.length}}]});
  await coleccion.borrar(sobran.map(x=>({entityType:'card',id:x.id})),{repintar:false});
  const saved=editorSessionMediaIds.splice(0);if(saved.length)driveQueueMedia(saved).catch(e=>console.warn('[Monkey] Drive',e));
  return {cards,sobran,note};}

function editorHTML(){if(draft&&editingCard)return creadorHTML();const c=editingCard; if(!c)return libraryHTML();return `<div class="mk-view-head mk-est-cab">${studyBack()}<h2>${editingNewCard?'Crear tarjeta':'Editar tarjeta'}</h2></div>${editFieldsHTML(c)}`;}
let editingCard=null,editingNewCard=false,recentDeleteBatch=[];
// Preguntas anidadas (cloze) importadas antes del 3/12: la respuesta revelada no llevaba <span class="cloze">, así que no
// salía con el color de la nota (el azul de Pedro). Se vuelve a pintar desde los campos al mostrarla.
const backFix=new Map();
function shownBack(c){if(c&&/<mk-(cmp|write) /.test(c.backHtml||'')){const n=noteForCard(c);return mapMediaRefs(completarReverso(c.backHtml,n.fields||{},view==='study'?(typedFor===c.id?(typedAnswer||''):''):(typedFor===c.id&&typedAnswer!=null?typedAnswer:null),{...TOLERANCIA_DEFECTO,...(cache.settings.typeTolerance||{})}),mkNames(c));}
  if(!c||/class=["']?cloze/.test(c.backHtml||'')||!/\{\{c\d+::/.test(Object.values(noteForCard(c).fields||{}).join(' ')))return c?.backHtml||'';
  const k=c.id+':'+(c.contentRevision||0);if(backFix.has(k))return backFix.get(k);let out=c.backHtml||'';
  try{const note=noteForCard(c),tpl=findCardTemplate(c,note,cache.templates);if(tpl&&Number(tpl.modelType)===1)out=renderFromTemplate(c,note,tpl,cache.media.filter(m=>!m.collectionId||!c.collectionId||m.collectionId===c.collectionId).map(m=>m.name).filter(Boolean)).backHtml;}catch(e){}
  backFix.set(k,out);return out;}
let notasIdx={de:null,m:null};   // con miles de notas, buscarlas una a una costaba más que corregirlas
function noteForCard(c){if(notasIdx.de!==cache.notes)notasIdx={de:cache.notes,m:new Map(cache.notes.map(n=>[n.id,n]))};return notasIdx.m.get(c.noteId)||{id:c.noteId,fields:c.fields||{Front:c.frontHtml||'',Back:c.backHtml||''},tags:c.tags||[],modelId:c.modelId,modelName:c.noteType||'Básica',source:c.source||'manual'};}
function templateForCard(c){const note=noteForCard(c);return findCardTemplate(c,note,cache.templates);}
// Campos editables como texto con formato (como en Anki): negrita con Ctrl+B, cursiva Ctrl+I, subrayado Ctrl+U.
// «HTML» cambia ese campo al código, para quien lo necesite.
function editorFieldsHTML(c){const note=noteForCard(c);let fields=Object.entries(note.fields||{});if(!fields.length)fields=[['Front',c.frontHtml||''],['Back',c.backHtml||'']];
  const label=n=>({Front:'Parte delantera',Back:'Reverso'})[n]||n;
  return fields.map(([name,value])=>`<div class="mk-rich-field"><div class="mk-rich-head"><span>${esc(label(name))}</span><button type="button" class="mk-quiet" data-action="toggle-html" data-f="${esc(name)}">HTML</button></div><div class="mk-rich" contenteditable="true" spellcheck="true" data-note-field="${esc(name)}" data-rich="1">${richFromField(value,c)}</div></div>`).join('')+'<p class="mk-muted mk-rich-hint">Ctrl+B negrita · Ctrl+I cursiva · Ctrl+U subrayado</p>';}
function richFromField(v,c){const names=cache.media.filter(m=>!m.collectionId||!c?.collectionId||m.collectionId===c.collectionId).map(m=>m.name).filter(Boolean);return sanitizeImportedHtml(mapMediaRefs(String(v??''),names));}
// Lo que se guarda: el HTML del campo, con las imágenes otra vez por su nombre de archivo.
function fieldValue(el){if(el.dataset.rich!=='1')return el.value;const c=el.cloneNode(true);for(const m of c.querySelectorAll('[data-mk-orig]')){m.setAttribute('src',m.dataset.mkOrig);m.removeAttribute('data-mk-orig');}
  return unhydrate(c.innerHTML).replace(/<br>$/,'');}
async function hydrateRich(){for(const el of $$('.mk-rich [src^="monkey-media:"]',root)){const token=el.getAttribute('src'),name=decodeURIComponent(token.slice(13)),m=cache.media.find(x=>x.name===name);if(!m)continue;const blob=await getMedia(db,m.id).catch(()=>null);if(!blob)continue;el.dataset.mkOrig=name;el.setAttribute('src',URL.createObjectURL(blob));}}
function toggleFieldHtml(name){const box=$$('[data-note-field]',root).find(x=>x.dataset.noteField===name);if(!box)return;
  if(box.dataset.rich==='1'){const ta=document.createElement('textarea');ta.dataset.noteField=name;ta.rows=Math.min(12,Math.max(4,Math.ceil(fieldValue(box).length/80)));ta.value=fieldValue(box);box.replaceWith(ta);ta.focus();}
  else{const div=document.createElement('div');div.className='mk-rich';div.contentEditable='true';div.spellcheck=true;div.dataset.noteField=name;div.dataset.rich='1';div.innerHTML=richFromField(box.value,view==='card'?previewCard:view==='study'?currentCard:editingCard);box.replaceWith(div);hydrateRich();div.focus();}}
function templateEditorHTML(c){const t=templateForCard(c);if(!t)return '';const affected=cache.cards.filter(card=>{if(card.deletedAt)return false;const n=cache.notes.find(x=>x.id===card.noteId);return String(n?.modelId)===String(t.sourceModelId)&&(!t.collectionId||!card.collectionId||card.collectionId===t.collectionId);}).length;return `<details class="mk-template-editor"><summary>Plantilla «${esc(t.templateName||c.templateName||'Tarjeta')}» · hasta ${affected} tarjetas afectadas</summary><label>Pregunta (HTML / plantilla)<textarea data-template-field="qfmt">${esc(t.qfmt||'')}</textarea></label><label>Respuesta (HTML / plantilla)<textarea data-template-field="afmt">${esc(t.afmt||'')}</textarea></label><label>CSS compartido<textarea data-template-field="css">${esc(t.css||'')}</textarea></label><p class="mk-muted">Los cambios se aplican a las tarjetas generadas por este tipo de nota dentro de esta colección. El progreso de aprendizaje se conserva.</p></details>`;}
function mediaPickerHTML(){return `<label class="mk-file-btn"><span>Adjuntar imagen, audio o vídeo</span><input type="file" hidden data-media-picker multiple accept="image/png,image/jpeg,image/gif,image/webp,audio/mpeg,audio/ogg,audio/wav,video/mp4,video/webm"></label><p class="mk-muted">Se inserta en el último campo en el que has escrito.</p>`;}
function editFieldsHTML(c){const deckOptions=editingNewCard?`<label>Mazo<select id="mk-edit-deck">${cache.decks.filter(d=>!d.deletedAt&&(!isEmptyDefault(d)||d.id===c.deckId)).sort((a,b)=>(a.fullName||a.name).localeCompare(b.fullName||b.name,'es')).map(d=>`<option value="${esc(d.id)}" ${d.id===c.deckId?'selected':''}>${esc(sinAlfa(d.fullName||d.name).split('::').join(' › '))}</option>`).join('')}</select></label>`:'';return `<div class="mk-editor">${deckOptions}<h3>Campos de la nota</h3>${editorFieldsHTML(c)}${mediaPickerHTML()}<label>Etiquetas<input id="mk-tags" value="${esc((noteForCard(c).tags||c.tags||[]).join(' '))}"></label>${templateEditorHTML(c)}<div class="mk-row"><button class="mk-primary" data-action="save-card">Guardar</button><button class="mk-secondary" data-action="cancel-edit">Cancelar</button></div></div>`;}
function editorInlineHTML(card=currentCard){return `<div class="mk-inline-editor"><h3>Editar nota</h3>${editorFieldsHTML(card)}${mediaPickerHTML()}<label>Etiquetas<input id="mk-tags" value="${esc((noteForCard(card).tags||[]).join(' '))}"></label>${templateEditorHTML(card)}${inlineEditBarHTML('cancel-inline','save-inline','','')}</div>`;}
function onClick(e){if(suppressClick){e.preventDefault();return;}const b=e.target.closest('[data-action]');if(!b)return;if(b.dataset.action==='mas'){menuMas();return;}menuMas(false);const a=b.dataset.action,id=b.dataset.id;if(view==='editor'&&draft&&accionCreador(a,b))return;if(a.startsWith('cfg-')&&accionCfg(a,b))return;if(cfgPend)cfgFlush();switch(a){case'import':$('#mk-file',root).click();break;case'guia':guia().catch(showError);break;case'sec':irA(id).catch(showError);break;case'search':case'statistics':case'settings':irA(a).catch(showError);break;case'search-more':{buscaMostrados+=BUSCA_PAGINA;const r=$('.mk-results',root);if(r)r.innerHTML=searchResultRows();break;}case'busca-borra':searchQuery='';ponResultados([]);pintaBusqueda();{const i=$('#mk-search-q',root);i.value='';i.focus();}break;case'busca-bloque':buscaBloque=Number(id)||0;buscaMostrados=BUSCA_PAGINA;ponResultados(buscaGrupos.flatMap(g=>g.L));pintaBusqueda();break;case'preview-edit':previewList=searchResults.slice();previewDeckName='';previewRevealed=true;previewVolver='search';view='card';renderView();$('[data-action=edit-current]',root)?.click();break;case'preview-card':{const c=cache.cards.find(x=>x.id===id);if(!c)break;if(view==='search'&&buscaAncho()){previewCard=c;for(const f of root.querySelectorAll('.mk-fila'))f.classList.toggle('sel',f.contains(b));pintaPanel();break;}previewVolver=view;extVista=view==='library'&&!!extOpen;previewList=view==='library'&&extOpen?extCartas(extOpen):searchResults.slice();previewDeckName='';previewCard=c;previewRevealed=false;editing=false;editingHtml=false;view='card';renderView();attachFrameBridge();break;}case'preview-reveal':previewRevealed=true;renderView();attachFrameBridge();break;case'back-search':previewCard=null;previewRevealed=false;previewList=[];previewDeckName='';editing=false;editingHtml=false;view=previewVolver;renderView();break;case'reparto':irA('plan').catch(showError);break;case'mnemo':openMnemo().catch(showError);break;case'leech-ok':ackLeech(currentCard).then(()=>renderView()).catch(showError);break;case'leech-edit':ackLeech(currentCard).then(()=>{$('[data-action=edit-current]',root)?.click();}).catch(showError);break;case'leech-split':splitLeech().catch(showError);break;case'add-date':{const k=$('#mk-date',root)?.value,v=Number($('#mk-date-kind',root)?.value);if(!/^\d{4}-\d{2}-\d{2}$/.test(k||'')){showError(new Error('Elige una fecha.'));break;}if(k<todayKey()){showError(new Error('Elige hoy o una fecha futura.'));break;}setDayOverride(k,v).catch(showError);break;}case'pausa-si':case'pausa-no':if(!b.disabled){b.disabled=true;pausaHoy(a==='pausa-si',b).catch(showError).finally(()=>{b.disabled=false;});}break;case'del-date':setDayOverride(id,null).catch(showError);break;case'backup':view='transfer';renderView();break;case'library':goLibrary();break;case'bloque':bloque=Number(id)||0;renderView();scrollTo(0,0);break;case'cara':ponCara(id);break;case'tablas-tema':{const f=$('.mk-tb-t',root).scrollLeft;tablas.pon(id);renderView();const t=$('.mk-tb-t',root),x=t?.querySelector('[aria-pressed=true]');if(x){t.scrollLeft=f;t.scrollTo({left:x.offsetLeft-t.offsetLeft-(t.clientWidth-x.offsetWidth)/2,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});x.focus({preventScroll:true});}break;}case'tablas-fila':{const ya=b.classList.contains('on');b.parentElement.querySelector('.on')?.classList.remove('on');b.classList.toggle('on',!ya);break;}case'tablas-otra':tablas.otra();renderView();break;case'demo':probarDemo($('.mk-demo [data-action=demo]',root)||b).catch(showError);break;case'pagar':window.abreSus?.('mazos');break;case'alumno':{const t=root;try{alumno()?localStorage.removeItem('mk-alumno'):localStorage.setItem('mk-alumno','1');}catch{}unmount();mount(t).catch(showError);break;}case'expand':e.stopPropagation();expandedDecks.has(id)?expandedDecks.delete(id):expandedDecks.add(id);mueveFilas(renderView);break;case'study-deck':{if((carga<1||cargaVa())&&b.matches(ESTUDIAR)){cargaToca=id;pintaCarga();break;}const de=b.matches('.mk-deck-name')&&b.getBoundingClientRect();startStudy(id).then(()=>{if(de)viajaNombre(de);}).catch(showError);break;}case'busca-otra':{const i=$('#mk-search-q',root);searchQuery=i.value=b.textContent;buscarAhora();break;}case'preview-deck':openPreviewDeck(id);break;case'deck-menu':deckMenu(id);break;case'ext':extOpen=id||null;renderView();scrollTo(0,0);break;case'ext-toggle':{const e2=cache.decks.find(x=>x.id===id);if(e2&&!!e2.extOn!==!!b.dataset.v)enchufar(id,!e2.extOn).catch(showError);break;}case'ext-unlink':separarExt(id).catch(showError);break;case'mezcla-si':b.disabled=true;separarMezclados().catch(showError);break;case'mezcla-no':{try{localStorage.setItem('mk-sep-no',JSON.stringify([...dichoNo('mk-sep-no'),...mazosMezclados().map(x=>x.d.id)]));}catch{}renderView();break;}case'ext-sug-yes':(async()=>{for(const x of sugerenciasExt())await unirExt(x.ext.id,x.main.id);toast('Extensiones unidas: arrástralas hacia su mazo para enchufarlas');})().catch(showError);break;case'ext-sug-no':{const no=dichoNo('mk-ext-no');for(const x of sugerenciasExt())no.push(x.ext.id);try{localStorage.setItem('mk-ext-no',JSON.stringify(no));}catch{}renderView();break;}case'move-card':{const mc=view==='card'?previewCard:currentCard,pr=parDeTarjeta(mc);if(pr)(async()=>moverTarjeta(mc,pr.enExt?pr.mazo.id:(await extensionDe(pr.mazo)).id))().catch(showError);break;}case'reveal':mostrarRespuesta();break;case'answer':answerCurrent(b.dataset.grade).catch(showError);break;case'refresh-session':refreshSession().catch(showError);break;case'empezar-ya':empezarYa().catch(showError);break;case'study-extra':studyExtra().catch(showError);break;case'extend-day':extendDay(Number(b.dataset.amount),!!b.dataset.adelanto).catch(showError);break;case'mia':hojaMia().catch(showError);break;case'temario':{const c=tarjetaVista(),v=c&&enlaces.de(c,enlaceOp());if(v&&b.ariaBusy!=='true'){b.ariaBusy='true';Promise.resolve(window.abreTemario?.(v,()=>tarjetaVista()===c&&revealed)).finally(()=>{b.ariaBusy='false';});}break;}case'mia-ver':verMia(b);break;case'anima':verAnima(b);break;case'edit-current':{{const cc=view==='card'?previewCard:currentCard,nn=cc&&noteForCard(cc);if(!editing&&bloqueada(cc)){noEditable();break;}if(!editing&&nn&&TIPOS[nn.modelId]?.io){editCard(cc.id,view);break;}}if(editing)discardEditorMedia().catch(showError);editing=!editing;const card=view==='card'?previewCard:currentCard;editingHtml=editing&&!editableSides(card);renderView();if(view==='card')attachFrameBridge();break;}case'inline-save':askFrameSave();break;case'edit-html':editingHtml=true;renderView();break;case'delete-current':eliminarTarjeta(view==='card'?previewCard:currentCard).catch(showError);break;case'edit-card':editCard(id);break;case'create-card':volverA=view==='tarjetas'?view:'library';createCard().catch(showError);break;case'delete-card':eliminarTarjeta(cache.cards.find(c=>c.id===id)).catch(showError);break;case'purge-card':purgeFromTrash('card',id).catch(showError);break;case'suspend-card':toggleSuspend(cache.cards.find(c=>c.id===id)).catch(showError);break;case'save-card':if(editorSessionMediaIds.length)drivePrime();(draft?guardarBorrador():saveEditedCard()).catch(showError);break;case'drive-sync':drive.requestToken().then(()=>{renderView();return driveWork();}).catch(driveFail);break;case'drive-lista':driveLista();break;case'drive-copias-no':driveCopiasNo().catch(showError);break;case'drive-off':drive.disconnect();renderView();toast('Google Drive desconectado en este dispositivo');break;case'cancel-edit':if(draft){salirBorrador().catch(showError);break;}discardEditorMedia().catch(showError);editingCard=null;editingNewCard=false;if(splitReturn){const back=splitReturn;splitReturn=null;startStudy(back).catch(showError);break;}view='library';renderView();break;case'save-inline':if(editorSessionMediaIds.length)drivePrime();saveInlineEdit().catch(showError);break;case'cancel-inline':discardEditorMedia().catch(showError);editing=false;editingHtml=false;renderView();break;case'cancel-import':importAbort?.abort();break;case'comprobar':comprobarColeccion().catch(showError);break;case'completa':sincronizacionCompleta().catch(showError);break;case'export-backup':exportBackup().catch(showError);break;case'choose-restore':$('#mk-restore',root).click();break;case'undo-delete':undoDeleted(id).catch(showError);break;case'undo-batch':undoDeleteBatch().catch(showError);break;case'restore-tombstone':coleccion.recuperar([{entityType:b.dataset.type,id}]).catch(showError);break;case'restore-card':undoDeleted(id).then(()=>{setFlash('trash','Tarjeta recuperada ✓');renderView();}).catch(showError);break;case'volver-a':(async()=>{if(!sync){toast('La sincronización aún no está conectada');return;}const h=new Date(Date.now()-36e5),p2=n=>String(n).padStart(2,'0');const v=await askText({title:'Volver a como estaba',text:'Las tarjetas que respondiste hoy después de esa hora vuelven a como estaban, en todos tus dispositivos. Mazos, notas y ajustes no cambian.',value:`${p2(h.getHours())}:${p2(h.getMinutes())}`,type:'time',okText:'Volver'});if(!v)return;const [hh,mm]=v.split(':').map(Number),cut=new Date();cut.setHours(hh,mm,0,0);if(cut.getTime()>Date.now()){toast('Esa hora aún no ha llegado');return;}busyBtn('[data-action=volver-a]','Volviendo…');let n;try{n=await sync.volverA(cut.getTime());}catch(e){const b=$('[data-action=volver-a]',root);if(b){b.disabled=false;($('[data-label]',b)||b).textContent=b.dataset.orig||'Volver a como estaba…';}throw e;}undoStack=[];guardaUndo();toast(n===1?'1 tarjeta ha vuelto a como estaba':`${n} tarjetas han vuelto a como estaban`);setTimeout(()=>location.reload(),1500);})().catch(showError);break;case'resync':(async()=>{if(!sync){toast('La sincronización aún no está conectada');return;}setSyncState('syncing');busyBtn('[data-action=resync]','Sincronizando…');try{await sync.resync();}catch(e){const b=$('[data-action=resync]',root);if(b){b.disabled=false;($('[data-label]',b)||b).textContent=b.dataset.orig||'Sincronizar';}throw e;}await loadCache();renderView();flashBtn('[data-action=resync]','Sincronizado ✓');mazosAlDia.pronto();try{localStorage.removeItem(claveNo());}catch{}})().catch(showError);break;case'fullscreen':toggleFullscreen();break;case'undo-answer':undoLastAnswer().catch(showError);break;case'create-deck':createDeck().catch(showError);break;case'toggle-html':toggleFieldHtml(b.dataset.f);break;case'purge-deck':purgeFromTrash('deck',id).catch(showError);break;case'purge-cards':purgeFromTrash('cards').catch(showError);break;case'purge-all':purgeFromTrash('all').catch(showError);break;case'restore-deck':restoreDeck(id).catch(showError);break;case'restore-cards':restoreLooseCards().catch(showError);break;}}
let lastEditorField='Front';
function rememberEditorField(e){if(e.target?.matches?.('[data-note-field]'))lastEditorField=e.target.dataset.noteField||'Front';}
async function attachEditorMedia(files){
  const card=view==='card'?previewCard:view==='study'?currentCard:editingCard;if(!card)throw new Error('No hay una nota abierta para adjuntar archivos.');
  const prepared=[];let total=0;
  for(const file of files){if(file.size<1||file.size>EDITOR_MEDIA_MAX_BYTES)throw new Error(`Tamaño no permitido para ${file.name}. El máximo es 64 MB por archivo.`);const bytes=new Uint8Array(await file.arrayBuffer()),format=sniffMediaBytes(bytes);total+=bytes.length;const name=`monkey-${uid().replace(/-/g,'').slice(0,12)}.${format.ext}`,identity=await mediaIdentity(card.collectionId||'manual',name,bytes);prepared.push({file,bytes,format,name,id:identity.id,sha256:identity.sha256});}
  const estimate=await storageEstimate();if(estimate?.quota&&Number.isFinite(estimate.usage)&&estimate.quota-estimate.usage<total+Math.max(1024**2,Math.ceil(total*.1)))throw new Error('No hay espacio suficiente para guardar los archivos multimedia.');
  const inserted=[],created=[];
  try{
    for(const item of prepared){const blob=new Blob([item.bytes],{type:item.format.mime});await putMedia(db,{id:item.id,blob,mime:item.format.mime,name:item.name,sha256:item.sha256,collectionId:card.collectionId||'manual'});created.push(item.id);cache.media.push({id:item.id,name:item.name,mime:item.format.mime,size:item.bytes.length,collectionId:card.collectionId||'manual',pending:false});const html=item.format.tag==='image'?`<img src="${item.name}" alt="">`:item.format.tag==='audio'?`<audio controls src="${item.name}"></audio>`:`<video controls src="${item.name}"></video>`;inserted.push(html);}
    const fields=$$('[data-note-field]',root),target=fields.find(x=>x.dataset.noteField===lastEditorField)||fields[0];if(!target)throw new Error('No hay un campo de nota disponible para insertar el archivo.');const addition=inserted.join('\n');if(target.dataset.rich==='1'){target.insertAdjacentHTML('beforeend',richFromField(addition,card));await hydrateRich();}else target.value=`${target.value}${target.value?'\n':''}${addition}`;lastEditorField=target.dataset.noteField;target.focus();target.setSelectionRange?.(target.value.length,target.value.length);editorSessionMediaIds.push(...created);
  }catch(error){for(const id of created){await deleteMedia(db,id).catch(()=>{});cache.media=cache.media.filter(m=>m.id!==id);}throw error;}
}
async function discardEditorMedia(){const ids=editorSessionMediaIds.splice(0);for(const id of ids){await deleteMedia(db,id).catch(()=>{});cache.media=cache.media.filter(m=>m.id!==id);}}
function onChange(e){if(e.target?.matches?.('[data-media-picker]')&&e.target.files?.length){const files=[...e.target.files];e.target.value='';attachEditorMedia(files).catch(showError);return;}if(e.target.id==='mk-file'&&e.target.files?.[0]){const fs=[...e.target.files];e.target.value='';const bk=fs.find(f=>/\.monkey$/i.test(f.name));if(bk)restoreFile(bk).catch(showError);else importFiles(fs).catch(showError);}if(e.target.id==='mk-restore'&&e.target.files?.[0]){const f=e.target.files[0];e.target.value='';restoreFile(f).catch(showError);}}
function onDragOver(e){if(e.dataTransfer?.types?.includes('Files')){e.preventDefault();$('.mk-drop',root)?.classList.add('active');}}
function onDragLeave(e){if(!root.contains(e.relatedTarget))$('.mk-drop',root)?.classList.remove('active');}
function onDrop(e){if(!e.dataTransfer?.files?.length)return;e.preventDefault();$('.mk-drop',root)?.classList.remove('active');importFiles([...e.dataTransfer.files]).catch(showError);}
function onKeyDown(e){if(!root||!root.isConnected||e.defaultPrevented)return;
  if(e.target?.matches?.('input,textarea,select,[contenteditable=true]')||$('.mk-sheet-wrap',root)||document.querySelector('dialog[open]'))return;
  if(view==='library'&&e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();irA('search').catch(showError);return;}
  if(view==='library'&&e.key==='Escape'&&(bloque||extOpen)){e.preventDefault();goHome().catch(showError);return;}
  if(view!=='study'&&view!=='card')return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){const f=$('.mk-content-frame',root);if(f){e.preventDefault();f.contentWindow?.postMessage({monkeyScroll:e.key==='ArrowDown'?90:-90},'*');}return;}
  if(editing&&!editingHtml&&e.key==='Escape'){e.preventDefault();editEscape();return;}
  // Intro sobre un botón o enlace elegido con el tabulador lo pulsa, como siempre; mantenido, no responde tarjetas de seguido.
  if(e.key==='Enter'&&(e.repeat||e.target?.matches?.(':is(a,button,summary):focus-visible')))return;
  if(studyKey(e.key,e.ctrlKey||e.metaKey))e.preventDefault();}
// Atajos: espacio o Intro = mostrar respuesta; 1/2/3 = Otra vez/Difícil/Bien; E = editar la tarjeta; F = pantalla completa;
// Ctrl+Z = deshacer la última respuesta (varias veces).
// Espacio o Intro: muestra la respuesta y, con la respuesta a la vista, marca «Bien» (como en Anki).
// Esc al estudiar (Pedro, 16/12): cierra lo que haya abierto encima y, si no hay nada, vuelve a la biblioteca como «‹».
function escEstudio(){if(!busy)goLibrary();return true;}
function studyKey(k,ctrl){if(k==='Enter'&&!ctrl)k=' ';if((view!=='study'&&view!=='card')||editing)return false;if(!ctrl&&(k==='f'||k==='F')){toggleFullscreen();return true;}if(k==='Escape'&&isFs()){toggleFullscreen(false);return true;}if(view==='card'){if(!ctrl&&(k==='e'||k==='E')){if(bloqueada(previewCard)){noEditable();return true;}editing=true;editingHtml=!editableSides(previewCard);renderView();attachFrameBridge();return true;}if(k===' '){previewRevealed=!previewRevealed;renderView();attachFrameBridge();return true;}if(k==='ArrowLeft'){return movePreview(-1);}if(k==='ArrowRight'){return movePreview(1);}return false;}if(k==='Escape')return escEstudio();if(ctrl&&(k==='z'||k==='Z')){undoLastAnswer().catch(showError);return true;}if(!currentCard)return false;if(!ctrl&&(k==='e'||k==='E')){if(bloqueada(currentCard)){noEditable();return true;}editing=true;editingHtml=!editableSides(currentCard);renderView();return true;}if(esLarga(currentCard)&&!ctrl&&teclaLarga($('.mk-larga',root),k))return true;if(k===' '){if(!revealed)mostrarRespuesta();else answerCurrent('good').catch(showError);return true;}if(revealed&&['1','2','3'].includes(k)){answerCurrent(({1:'again',2:'hard',3:'good'})[k]).catch(showError);return true;}return false;}
function onFrameMessage(e){if(root&&typeof e.data?.monkeyBaja==='boolean'){const f=$$('.mk-card-area .mk-content-frame',root).find(f=>f.contentWindow===e.source);if(f)f.closest('.mk-card-area').toggleAttribute('data-baja',e.data.monkeyBaja);return;}
  if(root&&e.data&&Array.isArray(e.data.monkeyNeedMedia)&&[...root.querySelectorAll('.mk-content-frame')].some(f=>f.contentWindow===e.source)){const card=view==='card'||view==='search'?previewCard:view==='editor'?editingCard:currentCard,src=e.source;mediosPara(e.data.monkeyNeedMedia.slice(0,200),card).then(m=>{try{src.postMessage({monkeyMedia:m,monkeySin:e.data.monkeyNeedMedia.filter(t=>!m[t])},'*');}catch{}}).catch(()=>{});return;}
  if(root&&e.data&&(typeof e.data.monkeyTyped==='string')&&[...root.querySelectorAll('.mk-content-frame[data-kind=ro]')].some(f=>f.contentWindow===e.source)){const c=view==='card'?previewCard:currentCard;typedAnswer=e.data.monkeyTyped;typedFor=c?.id||null;if(e.data.reveal)studyKey(' ',false);return;}
  if(root&&draft&&view==='editor'&&e.data&&(e.data.monkeyFields||e.data.monkeyEdit)&&[...root.querySelectorAll('.mk-content-frame[data-kind=ed]')].some(f=>f.contentWindow===e.source)){const put=fs=>{for(const [k,v] of Object.entries(fs||{}))draft.campos[k]=limpiarCampo(reCloze(unhydrate(v)));};if(e.data.monkeyFields){put(e.data.monkeyFields);refrescarOrds();}else if(e.data.monkeyEdit==='save'){put(e.data.fields);guardarBorrador().catch(showError);}return;}
  // (12/12) Deslizar con un dedo sobre la tarjeta al ver un mazo: izquierda = siguiente, derecha = anterior.
  if(root&&(e.data?.monkeySwipe===1||e.data?.monkeySwipe===-1)&&[...root.querySelectorAll('.mk-content-frame[data-kind=ro]')].some(f=>f.contentWindow===e.source)){if(view==='card'&&!editing)movePreview(e.data.monkeySwipe);return;}
  if(root&&e.data?.monkeyPasteImage&&editing&&[...root.querySelectorAll('.mk-content-frame[data-kind=ed]')].some(f=>f.contentWindow===e.source)){const src=e.source;(async()=>{const {name,blob}=await storePastedImage(new Uint8Array(e.data.monkeyPasteImage),view==='card'?previewCard:view==='study'?currentCard:editingCard);const url=await blobToDataURL(blob);mediaBack.set(url,`monkey-media:${encodeURIComponent(name)}`);src.postMessage({monkeyInsertImage:url},'*');})().catch(showError);return;}if(root&&(e.data?.monkeyDbl||e.data?.monkeyTap)&&[...root.querySelectorAll('.mk-content-frame')].some(f=>f.contentWindow===e.source)){if(e.data.monkeyDbl){if(view==='study'||view==='card')toggleFullscreen();}else fsResume();return;}if(root&&e.data?.monkeySwipe&&view==='card'&&[...root.querySelectorAll('.mk-content-frame')].some(f=>f.contentWindow===e.source)){movePreview(e.data.monkeySwipe>0?1:-1);return;}if(root&&e.data?.monkeyEdit&&[...root.querySelectorAll('.mk-content-frame')].some(f=>f.contentWindow===e.source)){onInlineEdit(e.data);return;}if(!root||!e.data||typeof e.data.monkeyKey!=='string')return;if(![...root.querySelectorAll('.mk-content-frame')].some(f=>f.contentWindow===e.source))return;toca();studyKey(e.data.monkeyKey,!!e.data.ctrl);}
function attachFrameBridge(){} // las teclas de la tarjeta llegan por postMessage (ver onFrameMessage)
let abriendo=null;   // mientras se abre el estudio, lo que trabaja en segundo plano espera
// Sin bloqueo entre dispositivos (19/12, como Anki): se puede estudiar en dos a la vez.
async function startStudy(id){if(pausando)await pausando;if(deHoy.pausa()&&id!==mazoDemo()?.id){toast('Hoy descansas. Si cambias de idea, toca «Al final sí estudio»');return;}const p=abriendo=abrirEstudio(id);if(view==='library')marcaAbriendo();try{await p;}finally{if(abriendo===p){abriendo=null;if(view==='library')renderView();}}}
// El botón o la fila tocada dicen que se está abriendo (Pedro, 22/12: «no te deja darle a estudiar, y el usuario eso no lo sabe»). Igual en fotoMonkey (index.html).
function marcaAbriendo(){const b=$$('#mk-view [data-action=study-deck]',root).find(x=>x.dataset.id===deckId);if(!b)return;(b.closest('.mk-deck-row')||b).classList.add('mk-pendiente');if(b.matches('.mk-b-ir'))b.textContent='Abriendo…';}
async function abrirEstudio(id){lastBarGroup='';celebrate=null;finishedGroup=null;deckId=id;const d=cache.decks.find(x=>x.id===id);deckName=d?.fullName||d?.name||(id.startsWith('bloque:')?({'-1':'Temario','-2':'Tus mazos'})[id.slice(7)]||nomBloques()[Number(id.slice(7))]:'Mazo');
  if(!arbol.raices.length)arbol.rehacer();
  sesion.cerrar();sesion=id===mazoDemo()?.id?teatro:sesionDeVerdad;await sesion.abrir(scopeCon(id));
  await nextTask();if(!currentCard)await refreshExtraAvailability();view='study';revealed=false;editing=false;renderView();if(currentCard){attachFrameBridge();refreshExtraAvailability().catch(()=>{});}
  await scheduleWaitingRefresh();
}
function currentDeckCardsFor(id){const ids=new Set([id,...collectDesc(id)]);return cache.cards.filter(c=>ids.has(c.deckId));}
// La tarjeta que toca ahora. «nota»: la que se acaba de poner. Si ya has destapado la tarjeta adelantada, sigue destapada.
async function nextTask(nota=null){currentCard=await sesion.siguiente(nota,adelanto);revealed=revealed&&!!currentCard&&currentCard.id===adelanto;}
// Mazos del temario: cuándo se preguntan, el texto por tandas, la reserva y qué se hace si el servidor falla, en monkey/aldia.js (tests/aldia.test.js). Aquí, lo que se ve y lo que se guarda.
const servidorMazos=()=>{const q=scopeAhora()==='bcm'?'?opo=bcm':'';return window.MonkeyMazos?{mazos:()=>window.MonkeyMazos(q),lista:sk=>window.MonkeyMazos('/lista?sk='+sk),tarjetas:(sk,ids)=>window.MonkeyMazos('/tarjetas',{sk,ids,v:2,temas:cache.settings.temas}),paquete:p=>window.MonkeyMazos.paquete(p)}:null;};
const mazosAlDia=crearMazosAlDia({cache,deHoy,arbol,base:()=>db,servidor:servidorMazos,todas:todasLasCartas,
  persona:()=>{const c=window.MonkeyContext?.()||{};return {id:window.MonkeyContext?.()?.pid,puede:!!c.pid&&!!nubeDe(c)&&dbUser===scopedUser(c)&&!navigator.connection?.saveData,lista:!!c.fs};},
  fuera:()=>!!scopeAhora()&&scopeAhora()!=='bcm'||alumno(),
  marca:()=>{const k=claveNo();return {leer:()=>{try{return localStorage.getItem(k);}catch{return null;}},poner:v=>{try{localStorage.setItem(k,v);}catch{}}};},
  turno:(d,f)=>withProfileLock(d,'maintenance',f),
  pantalla:{abierta:()=>root,libre:()=>(view==='library'||view==='search')&&!busy,   // buscando tampoco se estudia nada: los mazos pueden seguir llegando
    // Solo en «Sincronización y copias»: en la cabecera parecía que los mazos se actualizaban una y otra vez (Pedro, 23/12, 22:23).
    estado:t=>{for(const e of root?.querySelectorAll('[data-mazos]')||[]){e.textContent=t;e.hidden=!t;}if(view==='search')pintaFalta();},
    paso:(i,n)=>{cargaMazos(i,n);pintaBajando(i,n);},acaba:()=>{acabaCarga();cargaSuelta=false;const quedo=bajando&&sinTemario();bajando=null;if(quedo&&root&&view==='library')renderView();},dice:t=>toast(t),tope:t=>{if(view==='study')toast(t);},
    fotos:L=>{const hay=new Set(cache.media.map(m=>m.id));cache.media.push(...L.filter(m=>!hay.has(m.id)));},textos:misma=>{empaquetarLuego();if(misma)refrescaBusqueda();}},
  antes:async deviceId=>{const ctx=window.MonkeyContext?.()||{};await traeDatos(dbUser);await traeProgreso(ctx,deviceId);},
  asienta:{acceso:asientaAcceso,mazos:asientaMazos},
  enteros:si=>{mazosEnteros=si;if(si)estrenarMazos().catch(e=>console.warn('[Monkey] estreno:',e));}});
const {tocaMazos,traerTexto,llenarReserva}=mazosAlDia;
// Sin Monkey abierto, lo estudiado en otros dispositivos se trae con una sincronización suelta.
async function traeProgreso(ctx,deviceId){let bien=false;const s=createSync({...suya(db),ctx:{...ctx,nube:nubeDe(ctx)},deviceId,reload:loadCache,onStatus:x=>{bien=x==='ok';},onRemote:onRemoteChanges});
  try{await s.start();if(!bien)throw new Error('No se ha podido traer el progreso.');await s.flushNow();}finally{s.stop();}}
async function asientaAcceso({acceso,todo,enOrden}){const d=db;if(todo)try{localStorage.setItem('mk-dueno',window.MonkeyContext?.()?.pid||'');}catch{}
  if(!acceso&&window.MonkeyContext?.()?.pid&&root&&view==='library')renderView();
  if(((cache.cerrado||'')!==(acceso?'':'acceso')||acceso&&!!cache.enOrden!==enOrden)&&[...cache.plataforma||[]].some(k=>k!==cache.demo)){await loadCache();if(d!==db)return;arbol.rehacer();if(root&&view==='library')renderView();}}
async function asientaMazos(d,device,{hechos,acceso}){const quitada=acceso&&cache.demo?await quitarDemo(d,device):false;if(!hechos.length&&!quitada)return;
  await loadCache();await sync?.applyPending().catch(e=>console.warn('[Monkey]',e));await loadCache();await pasarEstudio(mudadas(todasLasCartas(),cache.plataforma));await capLongIntervals().catch(e=>console.warn('[Monkey] tope 16 días',e));const n=hechos.filter(h=>h.nuevas===h.n),sks=new Set(n.map(h=>h.sk));
  for(const x of sugerenciasExt())if(sks.has(x.ext.collectionId))await unirExt(x.ext.id,x.main.id);   // la extensión llega ya unida a su mazo
  arbol.rehacer();if(root&&view==='library')renderView();refrescaBusqueda();const suma=k=>hechos.reduce((x,h)=>x+(h.nuevas===h.n?0:h[k]),0),dice=(k,u,v)=>{const c=suma(k);return c?`${c.toLocaleString('es-ES')} ${c===1?u:v}`:'';},t=[dice('nuevas','nueva','nuevas'),dice('cambiadas','corregida','corregidas'),dice('retiradas','retirada','retiradas')].filter(Boolean).join(', ');
  if(n.length||t)toast(n.length?(n.length===1?`Ya tienes el mazo ${n[0].nombre.replace(/ α$/,'')}`:`Ya tienes ${n.length} mazos nuevos`):`Mazos al día: ${t}`);}
if(typeof addEventListener==='function')addEventListener('online',mazosAlDia.sinPausa);
// Mazos recién comprados: «Tu plan» si aún no lo tiene (sin él tocan todas las nuevas) y si empieza hoy. Quien compra por la noche no quiere
// las de hoy (Pedro, 24/12). Una vez por persona: se espera a tener sus ajustes de la nube, y a quien ya los estudia no se le pregunta.
// Con los mazos del temario nadie se queda sin plan: si cierra «Tu plan» sin guardar, se le pone el que proponía (Pedro, 25/12: le tocaban 6.882 hoy).
let estrenando=false,preguntado=false,mazosEnteros=false;
async function estrenarMazos(){const puede=()=>root&&view==='library'&&!alumno()&&syncState==='ok'&&!$('.mk-sheet-wrap',root),suya=c=>!c.deletedAt&&cache.plataforma?.has(c.collectionId)&&c.collectionId!==cache.demo;
  if(estrenando||!mazosEnteros||!puede())return;const L=cache.cards.filter(suya);
  if(!L.length)return;if(preguntado||cache.settings.empieza||L.some(c=>c.lastAnsweredAt))return planInicial();
  estrenando=preguntado=true;try{await preguntaEstreno();}finally{estrenando=false;}}   // una vez por visita: si se cierra sin contestar, no insiste
async function preguntaEstreno(){const d=db;
  // Quien estrena Monkey, primero la explicación, que acaba con su plan ya hecho. Si la cierra, el plan se pone igual (Pedro, 30/12).
  // Por dónde empieza se escoge dentro; saltársela es quedarse con lo recomendado (Pedro, 1/1).
  if(!cache.settings.schedulerChosen){const temas=deHoy.porElegir()?{}:null,r=await guia(true,temas);if(d!==db)return;if(temas){await coleccion.ajustar({temas});llenarReserva(false).catch(()=>{});}if(r==='cambiar')await abrirPlan();await new Promise(r=>setTimeout(r,250));}
  if(d!==db)return;await planInicial();if(!root||view!=='library')return;if(deHoy.porElegir())await eligeInicio();if(d!==db||!root||view!=='library')return;renderView();
  if(deHoy.descanso())return;const hoy=todayKey(),sig=shiftEffective(hoy,1,cache.settings.week),dia=diaDicho(sig);
  const r=await sheet({title:'¿Empiezas a estudiar hoy?',text:`Si prefieres empezar ${dia}, hoy no te saldrán tarjetas nuevas.`,options:[{label:'Sí, hoy',value:hoy,primary:true},{label:`No, ${dia}`,value:sig}]});
  if(r){await coleccion.ajustar({empieza:r.value});if(root&&view==='library')renderView();}}
// A quien se ha puesto sus propios límites no se le toca nada.
// El servidor no da más nuevas del temario al día (servidor/src/mazos.js). El dueño no tiene tope.
const topeNuevas=()=>cache.plataforma?.size&&!esDueno()?topeDia(todayKey()):Infinity;
// Quien estrena los mazos del temario empieza con techo: sin él, en la semana más cargada le saldrían unas 1.270 al día (Pedro, 31/12).
const techoInicial=()=>{const s=cache.settings;return s.techoDia==null&&!s.schedulerChosen&&topeNuevas()<Infinity?800:Number(s.techoDia)||0;};
function planPropuesto(){const mazos=datosMazos(),ids=mazosDentro(mazos),week=semanaInicial();
  return {mazos,ids,week,n:Math.min(topeNuevas(),nuevasPara(cache.cards.filter(c=>ids.has(c.deckId)&&esNueva(c)).length,metaJulio(),week))};}
async function guia(estreno=false,temas=null){const a=deHoy.temasAbiertos(),ahora=a?.ahora.filter(d=>!d.extOf)||[],luego=a?.luego()||[],van=Math.max(1,7-ahora.length),T=L=>L.map(d=>({nombre:sinAlfa(d.name),bloque:nomBloques()[arbol.bloqueDe(d)]}));let plan=null;
  if(estreno){const {ids,week,n}=planPropuesto(),r=prepararPlan(ids,{week})(n,techoInicial()),L=[1,2,3,4,5,6,0].filter(d=>Number(week[d]??1)>0);
    plan={n,semana:r.semana,fin:r.fin&&fmtFin(r.fin),julio:!!r.fin&&r.fin<=metaJulio(),dias:L.length===7?'Todos':L.length===6&&!L.includes(0)?'De lunes a sábado':`${L.length} a la semana`};}
  return abrirGuia(root,{config:cache.settings,max:maxGap(),plan,elige:temas&&(host=>ponTemas(host,temas)),temas:a&&{ahora:T(ahora),luego:T(luego.slice(0,van)),quedan:Math.max(0,luego.length-van)},abre:sheetHistory,cierra:sheetHistoryDone});}
const tienePlan=()=>!!deHoy.plan()||cache.settings.globalNewLimit!=null||cache.decks.some(d=>!d.deletedAt&&deHoy.limiteDeMazo(d)!=null);
// Con el temario y aún sin plan (falta un mazo, no se ha sincronizado o no ha vuelto a la portada): las nuevas al día que le propondría, con lo que ya ha llegado.
let sinPlan={};
function nuevasSinPlan(){if(alumno()||![...cache.plataforma||[]].some(k=>k!==cache.demo)||tienePlan())return null;const k=todayKey();
  if(sinPlan.k!==k||sinPlan.de!==cache.cards||sinPlan.n!==cache.cards.length)sinPlan={k,de:cache.cards,n:cache.cards.length,nuevas:planPropuesto().n};return sinPlan.nuevas;}
async function planInicial(){if(tienePlan())return;
  const {mazos,week,n}=planPropuesto();
  await guardarPlan({week,n,tope:maxGap(),techo:techoInicial(),modo:'vez',orden:mazos.map(m=>m.id),fuera:new Set()});
  if(root&&view==='library')renderView();toast(`${n===1?'1 tarjeta nueva':`${n.toLocaleString('es-ES')} tarjetas nuevas`} al día. Puedes cambiarlo en «Tu plan»`);}
async function empezarYa(){await coleccion.ajustar({empieza:todayKey()});await startStudy(deckId);}
// Con el temario ya dado, la demo sobra: va a la papelera y lo estudiado en ella pasa a las mismas tarjetas del temario (mudadas).
async function quitarDemo(d,device,{mazos=true}={}){const sk=cache.demo,fila=(entityType,L)=>L.filter(x=>x.collectionId===sk&&!x.deletedAt).map(x=>({entityType,id:x.id,revision:x.revision||0}));
  await softDeleteMany(d,[...fila('card',cache.cards),...(mazos?fila('deck',cache.decks):[])],device);const P=await mazosPuestos(d);delete P[sk];await putOne(d,'settings',{key:'plataforma',value:P});cache.demo=null;return true;}
// Lo estudiado (y la imagen propia) de una tarjeta que cambia de mazo pasa a la nueva.
async function pasarEstudio(P){if(!P.length)return;await coleccion.editar({cartas:P.map(heredar)});
  const de=new Map(P.map(x=>[x.de.id,x.a.id]));let fotos=0;for(const [k,f] of Object.entries(cache.driveFiles))if(!f.del&&de.has(f.tj)){cache.driveFiles[k]={...f,tj:de.get(f.tj),t:Date.now()};fotos++;}if(fotos)await saveDriveFiles();}
// Como Anki: la siguiente tarjeta sale en el acto y la respuesta se guarda a la vez. «adelanto» es la tarjeta enseñada mientras se guarda;
// nextTask() decide igual que siempre y, si eligiera otra, manda. Lo que se responda mientras tanto espera en «enCola».
let adelanto=null,enCola=null;
async function answerCurrent(grade,mas={}){if(busy&&adelanto&&(revealed||esLarga(currentCard))){enCola=[grade,mas];return;}if(busy||!currentCard||!sesion.fila)return;
  const ses=sesion.fila,card0=currentCard;typedAnswer=null;typedFor=null;busy=true;root?.querySelectorAll('.mk-rate').forEach(b=>b.disabled=true);try{
    const guarda=sesion.responder(grade,card0,{config:schedConfig(card0.id),...mas});guarda.catch(()=>{});
    const prev=editing?null:sesion.prevista(card0,grade);if(prev){currentCard=prev;revealed=false;if(pintaCara()){adelanto=prev.id;const g=curGroup();root.querySelectorAll('.mk-session-counts>span').forEach(s=>s.classList.toggle('cur',s.classList.contains(g)));const h=$('.mk-progress>i',root);if(h)h.className='g-'+g;/* el subrayado azul/rojo/verde y la barra cambian a la vez que la tarjeta */const m=$('.mk-study-controls',root);if(m)m.innerHTML=esLarga(prev)?'':REVELAR;$('.mk-mia',root)?.remove();}else{currentCard=card0;revealed=true;}}
    const r=await guarda;
    if(r.enOtroSitio){await loadCache();if(sesion.fila===ses&&view==='study')await nextTask(grade==='again'?'good':grade);adelanto=enCola=null;busy=false;renderView();return;}   // vale la respuesta del otro dispositivo; se sigue sin más (Pedro, 22/12: el aviso no se entendía)
    if(r.teatro)demoIda=true;else sync?.schedule();if(r.teatro);else if(r.repetida)await loadCache();else{noteAnswer(grade,r.guardado);apilaDeshacer({...r.deshacer,combo:prevCombo});}
    if(sesion.fila!==ses||view!=='study'){adelanto=enCola=null;busy=false;if(view==='library')renderView();return;}   // has salido mientras se guardaba
    if(!adelanto){currentCard=null;revealed=false;}
    await nextTask(grade);if(!currentCard)await refreshExtraAvailability();const cola=currentCard&&currentCard.id===adelanto?enCola:null;adelanto=enCola=null;busy=false;renderView();if(cola){answerCurrent(...cola).catch(showError);return;}
    scheduleWaitingRefresh().then(f=>{if(f&&currentCard)return refreshExtraAvailability(f);}).catch(()=>{});
  }catch(e){if(adelanto){currentCard=card0;revealed=true;}adelanto=enCola=null;busy=false;await recordIncident(db,'answer-save-failed',localDayKey(Date.now(),cache.settings.timezone)).catch(()=>{});renderView();throw e;}}
let waitTimer=null;async function scheduleWaitingRefresh(){if(waitTimer)clearTimeout(waitTimer);if(view!=='study')return;const filas=await sesion.mirarEsperas();if(!filas||view!=='study')return;/* has salido mientras se leía */
  const next=sesion.proxima;if(!currentCard)renderView();if(next){const delay=Math.max(500,Math.min(60000,next.dueAt-Date.now()));waitTimer=setTimeout(async()=>{if(view!=='study'||!sesion.fila)return;if(currentCard){await sesion.activar();updateSessionCounters();}else{await nextTask();renderView();if(currentCard)attachFrameBridge();}scheduleWaitingRefresh();},delay);}return filas;}
// Como en Anki: se subraya, con su color, el número del grupo al que pertenece la tarjeta que tienes delante.
function curGroup(){return currentCard?classifyCard(currentCard,todayKey())||'':'';}   // la misma regla que cuenta los grupos (16/12)
function countsSpans(c){const g=curGroup();return ['new','learning','review'].map(k=>`<span class="${k}${g===k?' cur':''}">${c[k]}</span>`).join('');}
function updateSessionCounters(){const c=newAwareCounts();const n=$('.mk-session-counts',root);if(n)n.innerHTML=countsSpans(c);const pb=$('.mk-progress',root);if(pb){pb.outerHTML=progressHTML(c);}}
const refreshExtraAvailability=(filas=null)=>sesion.buscarExtras(deckId?currentDeckCardsFor(deckId):[],filas);
async function studyExtra(){if(!await sesion.estudiarExtras())return;await nextTask();renderView();if(currentCard)attachFrameBridge();await scheduleWaitingRefresh();}
async function refreshSession(){await nextTask();await refreshExtraAvailability();renderView();if(currentCard)attachFrameBridge();await scheduleWaitingRefresh();}
function analyzeAnkiFileInWorker(file,{signal,timezone,onProgress}){
  if(typeof Worker==='undefined')return analyzeAnkiFile(file,{signal,timezone,onProgress});
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./anki-worker.js?v=1',import.meta.url),{type:'module'});let settled=false;
    const finish=(fn,value)=>{if(settled)return;settled=true;signal?.removeEventListener('abort',abort);worker.terminate();fn(value);};
    const abort=()=>finish(reject,new DOMException('Importación cancelada','AbortError'));
    if(signal?.aborted){abort();return;}signal?.addEventListener('abort',abort,{once:true});
    worker.onmessage=event=>{const message=event.data||{};if(message.type==='progress'){try{onProgress?.(message.progress)}catch{};return;}if(message.type==='result')finish(resolve,message.result);else if(message.type==='error'){const error=new Error(message.message||'Error al analizar el paquete.');error.name=message.name||'Error';finish(reject,error);}};
    worker.onerror=event=>finish(reject,new Error(event.message||'Ha fallado el trabajador de importación.'));
    try{worker.postMessage({type:'analyze',file,timezone});}catch(error){finish(reject,error);}
  });
}

// Varios archivos a la vez (2/12): se importan uno detrás de otro; cada uno con su ventana, y «Siguiente» pasa al próximo.
// Saltar uno no corta la tanda (16/12): los demás siguen, y el resumen final dice cuáles se han quedado sin cargar.
let impNext=null,impLote=[],impTanda=false,impParar=false;
async function importFiles(files){const ok=files.filter(f=>/\.(apkg|colpkg)$/i.test(f.name));if(!ok.length){showError(new Error('Selecciona archivos .apkg o .colpkg.'));return;}
  impLote=[];impTanda=ok.length>1;impParar=false;const hechos=[],fuera=f=>impLote.push({dest:f.name.replace(/\.\w+$/,''),n:0,w:[],fuera:true});
  for(let i=0;i<ok.length;i++){impNext=ok[i+1]?.name||null;const st=await importFile(ok[i]);if(st==='done')hechos.push(ok[i]);else fuera(ok[i]);
    await new Promise(res=>{const t=setInterval(()=>{if(!root||!$('#mk-import-progress',root)){clearInterval(t);res();}},150);});
    if(!root)return;if(impParar)ok.slice(i+1).forEach(fuera);if(!impParar&&impNext)continue;
    if(st!=='done'&&hechos.length){importState={file:'',percent:100};showImportProgress();importState=null;impResumen(impLote);}break;}
  impNext=null;impLote=[];impTanda=false;if(!hechos.length)return;
  // La primera vez, después de importar (ya se sabe cuántas tarjetas hay), sale «Tu plan». Luego, los mazos nuevos entran solos.
  if(!cache.settings.schedulerChosen&&cache.cards.some(c=>!c.deletedAt)&&await abrirPlan()&&root)renderView();}
async function importFile(file){
  if(importState)throw new Error('Ya hay una importación en curso.');importAbort=new AbortController();importState={file:file.name,percent:0,message:'Leyendo el archivo…'};showImportProgress();
  if(driveBusy){impProgress('Esperando a que termine Google Drive…');while(driveBusy)await new Promise(r=>setTimeout(r,300));impProgress('Leyendo el archivo…');}
  let done=false;
  try{const result=await withProfileLock(db,'maintenance',async()=>{const analysis=await analyzeAnkiFileInWorker(file,{signal:importAbort.signal,timezone:cache.settings.timezone,onProgress:updateImportProgress});
    const choice=await impChoose(analysis);if(!choice)throw new DOMException('Importación cancelada','AbortError');
    let mode=choice.target===''&&analysis.collectionType==='collection'?'new':'merge';if(choice.target)retargetAnalysis(analysis,choice.target);
    impProgress('Importando…');
    const estimate=await storageEstimate();if(estimate?.quota&&Number.isFinite(estimate.usage)){const required=analysis.estimatedUncompressedBytes+Math.max(Math.ceil(analysis.estimatedUncompressedBytes*.2),32*1024**2),free=Math.max(0,estimate.quota-estimate.usage);if(free<required)throw new Error(`No hay espacio suficiente en este dispositivo. Libre: ${formatBytes(free)}; hace falta: ${formatBytes(required)}. No se ha cambiado nada.`);}
    const imported=await stageAndActivateImport(db,analysis,{mode,signal:importAbort.signal,onProgress:updateImportProgress,replaceEdited:!!choice.replaceEdited});await revisarAlAbrir(db,analysis.sourceKey);return {imported,analysis,choice,mode};});
    await loadCache();await restoreImported(result.imported.generation).catch(e=>console.warn('[Monkey] recuperar importadas',e));await capLongIntervals().catch(e=>console.warn('[Monkey] tope 16 días',e));importState=null;arbol.rehacer();renderView();sync?.applyPending().catch(e=>console.warn('[Monkey]',e));requestPersistentStorage().catch(()=>{});
    driveQueueApkg(file,result.analysis,result.choice,result.mode).catch(e=>console.warn('[Monkey] Drive',e));
    done=true;impDone(result);return 'done';
  }catch(e){importState=null;const cancelled=e?.name==='AbortError';if(!cancelled)await recordIncident(db,'import-failed',localDayKey(Date.now(),cache.settings.timezone)).catch(()=>{});renderView();
    if(cancelled){closeImport();return 'cancelled';}done=true;impError(e);return 'error';}
  finally{importAbort=null;if(!done)closeImport();}
}
// ---- Ventana de importación (2/12): todo en un solo sitio, paso a paso: leer → elegir → importar → listo ----
function showImportProgress(){closeImport();const n=document.createElement('div');n.id='mk-import-progress';n.className='mk-progress-overlay';n.innerHTML=`<div class="mk-imp" role="dialog" aria-modal="true" aria-label="Importar mazo"><div class="mk-imp-file"><span class="mk-imp-ico">${ICON_DECK}</span><div><b>${esc(importState.file)}</b><small id="mk-imp-sub">Archivo de Anki</small></div></div><div id="mk-imp-body"></div></div>`;root.append(n);impProgress('Leyendo el archivo…');}
function closeImport(){if(root)$('#mk-import-progress',root)?.remove();}
function impBody(html){const b=$('#mk-imp-body',root);if(b)b.innerHTML=html;return b;}
function impProgress(msg){const b=impBody(`<p class="mk-imp-msg" id="mk-progress-message">${esc(msg)}</p><div class="mk-progress-track"><i id="mk-progress-bar" style="width:${importState?.percent||0}%"></i></div><div class="mk-imp-row"><span id="mk-progress-percent" class="mk-muted">${importState?.percent||0} %</span><button class="mk-quiet" data-imp="cancel">${impTanda?'Saltar':'Cancelar'}</button></div>`);
  b?.querySelector('[data-imp=cancel]')?.addEventListener('click',()=>importAbort?.abort());}
function updateImportProgress(p){if(!importState||!root)return;importState={...importState,...p};const m=$('#mk-progress-message',root),b=$('#mk-progress-bar',root),n=$('#mk-progress-percent',root);if(m&&p.message)m.textContent=friendlyPhase(p);if(b)b.style.width=`${p.percent||0}%`;if(n)n.textContent=`${Math.round(p.percent||0)} %`;}
function friendlyPhase(p){const t=String(p.message||'');if(/verific/i.test(t))return 'Comprobando que todo está bien…';if(/Preparando \d/.test(t))return t.replace('Preparando','Guardando').replace('elementos','elementos');if(/complet/i.test(t))return 'Casi listo…';return t;}
// Resumen del archivo y elección del mazo de destino.
function impChoose(analysis){return new Promise(resolve=>{
  const ids=new Set(analysis.cards.map(c=>c.id)),known=new Map(cache.cards.filter(c=>!c.deletedAt).map(c=>[c.id,c])),existing=[...ids].filter(id=>known.has(id)).length,fresh=ids.size-existing;
  const notaEd=new Set(cache.notes.filter(n=>n.localContentOverride).map(n=>n.id)),edited=[...ids].filter(id=>{const c=known.get(id);return c&&(c.localContentOverride||notaEd.has(c.noteId));}).length;
  const studied=[...ids].filter(id=>{const c=known.get(id);return c&&c.phase&&c.phase!=='new';}).length,withCards=new Set(analysis.cards.map(c=>c.deckId)),fileDecks=(analysis.decks||[]).filter(d=>withCards.has(d.id));
  const tally={};for(const id of ids){const c=known.get(id);if(c)tally[c.deckId]=(tally[c.deckId]||0)+1;}const top=Object.entries(tally).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const mine=cache.decks.filter(d=>!d.deletedAt&&!isEmptyDefault(d)),label=d=>(d.fullName||d.name).split('::').join(' › ');
  const already=mine.find(d=>d.id===top),ownName=fileDecks.length===1?fileDecks[0].name:fileDecks.length>1?`${fileDecks.length} mazos, como en Anki`:'Su mazo';
  const opts=[];if(already)opts.push({v:already.id,t:label(already),s:'Donde ya están'});
  const ownExists=mine.some(d=>fileDecks.some(f=>f.id===d.id));if(!(already&&fileDecks.some(f=>f.id===already.id)))opts.push({v:'',t:ownName,s:ownExists?'Su mazo de Anki':'Mazo nuevo, con el nombre de Anki'});
  for(const d of [...mine].sort((a,b)=>label(a).localeCompare(label(b),'es')))if(d.id!==already?.id&&!fileDecks.some(f=>f.id===d.id))opts.push({v:d.id,t:label(d),s:''});
  const chips=[`<span><b>${ids.size.toLocaleString('es-ES')}</b> tarjetas</span>`];if(existing)chips.push(`<span><b>${fresh.toLocaleString('es-ES')}</b> ${fresh===1?'nueva':'nuevas'}</span><span><b>${existing.toLocaleString('es-ES')}</b> ya las tienes${studied?` (${studied.toLocaleString('es-ES')} con progreso, se conserva)`:''}</span>`);
  if(analysis.media?.length)chips.push(`<span><b>${analysis.media.length.toLocaleString('es-ES')}</b> imágenes y audios</span>`);
  const sub=$('#mk-imp-sub',root);if(sub)sub.textContent=fileDecks.length===1?`Mazo «${sinAlfa(fileDecks[0].name)}»`:fileDecks.length?`${fileDecks.length} mazos`:'Archivo de Anki';
  const b=impBody(`<div class="mk-imp-chips">${chips.join('')}</div>${opts.length===1?`<p class="mk-imp-q">Irán a «${esc(opts[0].t)}»${opts[0].s?` <small class="mk-muted">· ${esc(opts[0].s.charAt(0).toLowerCase()+opts[0].s.slice(1))}</small>`:''}</p><input type="radio" name="mk-imp-dest" value="${esc(opts[0].v)}" checked hidden>`:`<p class="mk-imp-q">¿En qué mazo las meto?</p><div class="mk-imp-opts" role="radiogroup">${opts.map((o,i)=>`<label class="mk-imp-opt${i===0?' on':''}"><input type="radio" name="mk-imp-dest" value="${esc(o.v)}" ${i===0?'checked':''}><span class="mk-imp-dot"></span><span class="mk-imp-t">${esc(o.t)}${o.s?`<small>${esc(o.s)}</small>`:''}</span></label>`).join('')}</div>`}
    ${edited?`<label class="mk-imp-rep"><input type="checkbox" id="mk-imp-rep" checked><span>Sustituir también ${edited===1?'la que editaste':`las ${edited.toLocaleString('es-ES')} que editaste`} a mano<small>Su progreso se conserva</small></span></label>`:''}
    <div class="mk-imp-actions">${impNext?'<button class="mk-quiet mk-imp-todo" data-imp="todo">Cancelar todo</button>':''}<button class="mk-secondary" data-imp="cancel">${impTanda?'Saltar':'Cancelar'}</button><button class="mk-primary" data-imp="go">Importar${impTanda?'':ids.size===1?' 1 tarjeta':` ${ids.size.toLocaleString('es-ES')} tarjetas`}</button></div>`);
  b.querySelectorAll('input[name=mk-imp-dest]').forEach(r=>r.addEventListener('change',()=>{b.querySelectorAll('.mk-imp-opt').forEach(l=>l.classList.toggle('on',l.contains(r)&&r.checked));}));
  b.querySelector('[data-imp=cancel]').onclick=()=>resolve(null);b.querySelector('[data-imp=todo]')?.addEventListener('click',()=>{impParar=true;resolve(null);});b.querySelector('[data-imp=go]').onclick=()=>{drivePrime();resolve({target:b.querySelector('input[name=mk-imp-dest]:checked')?.value??'',replaceEdited:!!b.querySelector('#mk-imp-rep')?.checked});};b.querySelector('[data-imp=go]').focus();});}
function impDone(result){const c=result.imported.counts,n=c.cards||0,ad=c.added??n,kp=c.kept||0,names=(result.analysis.decks||[]).filter(x=>!/^default$/i.test(x.name||'')).map(x=>x.name);
  const deckId=result.choice?.target||result.analysis.cards[0]?.deckId,deck=cache.decks.find(d=>d.id===deckId),dest=deck?sinAlfa(deck.fullName||deck.name).split('::').join(' › '):(names[0]||'tu mazo'),w=result.analysis.warnings||[];
  // Varios archivos (12/12): sin ventana por cada uno; al terminar el último, un solo resumen.
  if(impNext){impLote.push({deck,dest,n,w});closeImport();return;}
  if(impLote.length){impResumen([...impLote,{deck,dest,n,w}]);return;}
  const sub=$('#mk-imp-sub',root);if(sub)sub.textContent='Importación completada';
  const b=impBody(`<div class="mk-imp-done"><span class="mk-imp-check">${ICON_CHECK}</span><b>Listo: ${esc(dest)}</b><p>${ad===n&&!kp?`${n.toLocaleString('es-ES')} tarjetas importadas`:`${ad.toLocaleString('es-ES')} nuevas añadidas${n-ad>0?` · ${(n-ad).toLocaleString('es-ES')} actualizadas`:''}${kp?` · ${kp.toLocaleString('es-ES')} que ya tenías, intactas`:''}`}${c.replaced?` · ${c.replaced.toLocaleString('es-ES')} ${c.replaced===1?'editada':'editadas'} a mano, ${c.replaced===1?'sustituida':'sustituidas'}`:''}</p>${w.length?`<button class="mk-quiet" data-imp="warn">Ver ${w.length===1?'1 aviso':w.length+' avisos'}</button>`:''}</div>
    ${drive.configured()&&!drive.isOn()?`<p class="mk-imp-drive">¿Lo quieres también en tus otros dispositivos, con sus imágenes? <button class="mk-quiet" data-imp="drive">Conectar Google Drive</button></p>`:''}<div class="mk-imp-actions">${impNext?`<button class="mk-primary" data-imp="close">Siguiente: ${esc(impNext)}</button>`:`<button class="mk-secondary" data-imp="close">Cerrar</button>${deck?`<button class="mk-primary" data-imp="study">Estudiar ahora</button>`:''}`}</div>`);
  b.querySelector('[data-imp=drive]')?.addEventListener('click',e=>{const btn=e.currentTarget;drive.requestToken().then(()=>{btn.closest('p').textContent='Google Drive conectado: se está subiendo para tus otros dispositivos.';return driveWork();}).catch(driveFail);});
  b.querySelector('[data-imp=close]').onclick=closeImport;b.querySelector('[data-imp=study]')?.addEventListener('click',()=>{closeImport();startStudy(deck.id).catch(showError);});
  b.querySelector('[data-imp=warn]')?.addEventListener('click',()=>sheet({title:'Avisos de la importación',text:w.join('\n'),options:[{label:'Entendido',value:'ok',primary:true}]}));b.querySelector('[data-imp=study],[data-imp=close]')?.focus();}
function impResumen(L){L=[...L].sort((a,b)=>!!b.fuera-!!a.fuera);const tot=L.reduce((a,x)=>a+x.n,0),w=L.flatMap(x=>x.w.map(t=>`${x.dest}: ${t}`)),deck=L.find(x=>x.deck)?.deck,f=$('.mk-imp-file b',root),sub=$('#mk-imp-sub',root);
  const si=L.filter(x=>!x.fuera).length;if(f)f.textContent=`${si} ${si===1?'mazo importado':'mazos importados'}${si<L.length?` · ${L.length-si} sin cargar`:''}`;if(sub)sub.textContent=`${tot.toLocaleString('es-ES')} tarjetas en total`;
  const b=impBody(`<div class="mk-imp-done"><span class="mk-imp-check">${ICON_CHECK}</span><b>Listo</b></div><ul class="mk-imp-lote">${L.map(x=>`<li><span>${esc(x.dest)}</span><b${x.fuera?' class="fuera"':''}>${x.fuera?'Sin cargar':x.n.toLocaleString('es-ES')}</b></li>`).join('')}</ul>${w.length?`<p class="mk-imp-avisos">${w.length===1?'1 aviso':w.length+' avisos'} · <button class="mk-quiet" data-imp="warn">Ver cuáles</button></p>`:''}
    ${drive.configured()&&!drive.isOn()?`<p class="mk-imp-drive">¿También en tus otros dispositivos? <button class="mk-quiet" data-imp="drive">Conectar Google Drive</button></p>`:''}<div class="mk-imp-actions"><button class="mk-secondary" data-imp="close">Cerrar</button>${deck?`<button class="mk-primary" data-imp="study">Estudiar ahora</button>`:''}</div>`);
  b.querySelector('[data-imp=drive]')?.addEventListener('click',e=>{const btn=e.currentTarget;drive.requestToken().then(()=>{btn.closest('p').textContent='Google Drive conectado: se está subiendo para tus otros dispositivos.';return driveWork();}).catch(driveFail);});
  b.querySelector('[data-imp=close]').onclick=closeImport;b.querySelector('[data-imp=study]')?.addEventListener('click',()=>{closeImport();startStudy(deck.id).catch(showError);});
  b.querySelector('[data-imp=warn]')?.addEventListener('click',()=>sheet({title:'Avisos de la importación',text:w.join('\n'),options:[{label:'Entendido',value:'ok',primary:true}]}));b.querySelector('[data-imp=study],[data-imp=close]')?.focus({preventScroll:true});}
function impError(e){const sub=$('#mk-imp-sub',root);if(sub)sub.textContent='No se ha podido importar';const b=impBody(`<p class="mk-imp-msg mk-error-text">${esc(e?.message||String(e))}</p><p class="mk-muted">Tu colección no se ha modificado.</p><div class="mk-imp-actions"><button class="mk-primary" data-imp="close">${impNext?`Siguiente: ${esc(impNext)}`:'Cerrar'}</button></div>`);b.querySelector('[data-imp=close]').onclick=closeImport;}
const ICON_DECK='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="6" width="13" height="15" rx="2"/><path d="M8 3h10a2 2 0 0 1 2 2v12"/></svg>';
const ICON_CHECK='<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function showError(e){console.error('[Monkey]',e);const msg=e?.message||String(e);const el=root?($('#mk-transfer-status',root)||$('#mk-view',root)):null;if(el){let n=$('.mk-error',el);if(!n){n=document.createElement('p');n.className='mk-error';el.prepend(n);}n.textContent=msg;}else toast(msg);}
// Exportar un mazo (con sus submazos) a Anki: notas, plantillas, imágenes y progreso, en un .apkg que abre Anki.
async function exportDeckToAnki(id){const d=cache.decks.find(x=>x.id===id);if(!d)return;const ids=new Set([id,...collectDesc(id)]),puestos=await mazosPuestos(db);
  const {exportApkg}=await import('./anki-export.js?v=1');
  const r=await exportApkg({deckIds:ids,decks:cache.decks.filter(x=>!x.deletedAt),cards:cache.cards.filter(c=>!puestos[c.collectionId]),notes:cache.notes||[],templates:cache.templates||[],media:cache.media||[],getMedia:mid=>getMedia(db,mid),today:todayKey()});
  if(!r.cards){toast(cache.cards.some(c=>ids.has(c.deckId)&&puestos[c.collectionId])?'Los mazos de la plataforma no se exportan. Tu progreso ya se guarda solo.':'Ese mazo no tiene tarjetas que exportar');return;}
  const url=URL.createObjectURL(r.blob),a=document.createElement('a');a.href=url;a.download=`${String(d.name).replace(/[\\/:*?"<>|]+/g,'_')}.apkg`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  toast(`Listo: ${r.cards} tarjetas${r.media?`, ${r.media} imágenes o audios`:''}. Ábrelo con Anki (Archivo → Importar).`,{ms:6000});}
async function deckMenu(id){const d=cache.decks.find(x=>x.id===id);if(!d)return;const pick=await sheet({title:sinAlfa(d.fullName||d.name),options:[{label:'Ver sus tarjetas',value:'ver'},{label:'Cambiar nombre',value:'2'},...(d.extOf?[{label:'Separar de su mazo principal',value:'x2'}]:extDe(d.id)?[]:[{label:'Usar como extensión de…',value:'x1'}]),...(deHoy.plan()?[]:[{label:'Tarjetas nuevas al día',value:'1'}]),{label:'Subir en la lista',value:'4'},{label:'Bajar en la lista',value:'5'},{label:'Exportar a Anki (.apkg)',value:'6'},{label:'Eliminar mazo',value:'3',danger:true},{label:'Cancelar',value:null,quiet:true}]});const choice=pick?.value;if(choice==='ver'){openPreviewDeck(id);return;}if(choice==='x2'){separarExt(d.id).catch(showError);return;}if(choice==='x1'){const ops=cache.decks.filter(x=>!x.deletedAt&&x.id!==d.id&&!x.extOf&&!extDe(x.id)&&!collectDesc(d.id).includes(x.id)).sort((a,b)=>(a.fullName||a.name).localeCompare(b.fullName||b.name,'es'));if(!ops.length){toast('No hay otro mazo al que unirlo');return;}const m=await sheet({title:`«${sinAlfa(d.name)}» será la extensión de…`,options:[...ops.map(x=>({label:(x.fullName||x.name).split('::').join(' › '),value:x.id})),{label:'Cancelar',value:null,quiet:true}]});if(m?.value)unirExt(d.id,m.value).catch(showError);return;}if(choice==='6'){exportDeckToAnki(id).catch(showError);return;}if(choice==='1'){const v=await askText({title:'Tarjetas nuevas al día',text:`Para «${sinAlfa(d.name)}». Déjalo vacío para no poner límite${cache.settings.globalNewLimit!=null?` (se usará el general: ${cache.settings.globalNewLimit})`:' (entran todas)'}.`,value:String(deHoy.limiteDeMazo(d)??''),type:'number',placeholder:cache.settings.globalNewLimit!=null?String(cache.settings.globalNewLimit):'Todas'});if(v===null)return;d.newLimit=v===''?null:Math.max(0,Number(v)||0);d.newLimitUser=v!=='';coleccion.guardar('decks',d).catch(showError);}else if(choice==='2'){const v=await askText({title:'Cambiar nombre',value:d.name,placeholder:'Nombre del mazo'});if(v?.trim()){d.name=v.trim();moveDeck(d,d.parentId,d.order??0).catch(showError);}}else if(choice==='3'){(async()=>{const ids=new Set([id,...collectDesc(id)]),gone=cache.cards.filter(x=>ids.has(x.deckId));recentDeleteBatch=[...gone.map(x=>({type:'card',id:x.id})),...[...ids].map(x=>({type:'deck',id:x}))];const work=coleccion.borrar([...gone.map(c=>({entityType:'card',id:c.id})),...[...ids].map(x=>({entityType:'deck',id:x}))]);toast(`«${sinAlfa(d.name)}» eliminado`,{action:'Deshacer',onAction:()=>work.then(undoDeleteBatch).then(()=>toast(`«${sinAlfa(d.name)}» recuperado`)).catch(showError)});await work;})().catch(showError);}else if(choice==='4'||choice==='5'){(async()=>{const siblings=cache.decks.filter(x=>!x.deletedAt&&(x.parentId||null)===(d.parentId||null)).sort((a,b)=>(a.order||0)-(b.order||0));const i=siblings.findIndex(x=>x.id===id),j=i+(choice==='4'?-1:1);if(j<0||j>=siblings.length)return;const a=siblings[i],b=siblings[j],[aOrder,bOrder]=[a.order||0,b.order||0];a.order=bOrder;b.order=aOrder;await coleccion.guardar('decks',[a,b]);})().catch(showError);}}
// Suspender desde el estudio (11/12): pasa a la siguiente y deja deshacer desde el aviso
async function eliminarTarjeta(c){if(!c)return;
  if((await sheet({title:'¿Eliminar esta tarjeta?',text:'Va a la papelera con su progreso. Puedes recuperarla cuando quieras.',options:[{label:'Eliminar',value:'ok',danger:true},{label:'Cancelar',value:null,quiet:true}]}))?.value!=='ok')return;
  await coleccion.borrar([{entityType:'card',id:c.id}],{repintar:false});searchResults=searchResults.filter(x=>x.id!==c.id);for(const g of buscaGrupos)g.L=g.L.filter(x=>x.id!==c.id);if(view==='card'){previewCard=null;previewList=[];view=previewVolver;}if(view==='search')ponResultados(buscaGrupos.flatMap(g=>g.L));if(view==='study'){currentCard=null;await nextTask();}renderView();
  toast('Está en la papelera',{action:'Deshacer',onAction:()=>undoDeleted(c.id).catch(showError)});}
async function toggleSuspend(card){if(!card)return;await coleccion.cambiar('cards',card,{suspended:!card.suspended},{repintar:false});await logOperation(db,{type:card.suspended?'suspend':'unsuspend',entityType:'card',entityId:card.id,revision:card.revision});if(view==='study'){currentCard=null;await nextTask();}renderView();}
function editCard(id,volver='library'){const card=cache.cards.find(c=>c.id===id);if(!card)return;if(bloqueada(card)){noEditable();return;}const note=noteForCard(card);
  if(esTipoMonkey(note.modelId)){abrirBorrador({tipo:note.modelId,campos:note.fields||{},tags:note.tags||[],card,nuevo:false,volver,ord:Number(card.ordinal)||0});view='editor';renderView();return;}
  draft=null;editingCard=card;editingNewCard=false;view='editor';renderView();}
async function saveEditedCard(){await saveNoteEditor(false);}
async function saveInlineEdit(){await saveNoteEditor(true);}
async function saveNoteEditor(inline,fieldOverride=null){
  const sourceCard=inline?(view==='card'?previewCard:currentCard):editingCard;if(!sourceCard)return;
  const isNew=!inline&&editingNewCard,priorNote=cache.notes.find(n=>n.id===sourceCard.noteId),baseNote=priorNote||noteForCard(sourceCard),fields={...(baseNote.fields||{})};
  if(fieldOverride)Object.assign(fields,fieldOverride);else for(const el of $$('[data-note-field]',root))fields[el.dataset.noteField]=fieldValue(el);
  if(!Object.keys(fields).length){fields.Front=sourceCard.frontHtml||'';fields.Back=sourceCard.backHtml||'';}
  const tagEl=$('#mk-tags',root),tags=tagEl?(tagEl.value||'').trim().split(/\s+/).filter(Boolean):[...(baseNote.tags||[])];
  const template=findCardTemplate(sourceCard,baseNote,cache.templates),templateFields=Object.fromEntries($$('[data-template-field]',root).map(el=>[el.dataset.templateField,el.value]));
  const templateChanges=template&&Object.keys(templateFields).some(k=>templateFields[k]!==template[k])?templateFields:null;
  const siblings=isNew?[sourceCard]:cache.cards.filter(c=>c.noteId===sourceCard.noteId&&!c.deletedAt);
  // Para poder deshacer la edición con Ctrl+Z: cómo estaban la nota y sus tarjetas antes de guardar.
  const editBefore=isNew||templateChanges?null:{type:'edit',noteBefore:structuredClone(baseNote),cardsBefore:siblings.map(c=>structuredClone(c)),cardId:sourceCard.id,sessionId:sesion.fila?.id};
  if(templateChanges){const affectedCount=cache.cards.filter(card=>{const n=cache.notes.find(x=>x.id===card.noteId);return !card.deletedAt&&String(n?.modelId)===String(template.sourceModelId)&&(!template.collectionId||!card.collectionId||card.collectionId===template.collectionId);}).length;if(!inline&&(await sheet({title:'Cambio en la plantilla',text:`La plantilla pertenece al tipo de nota completo y puede afectar a ${affectedCount} tarjetas. El contenido se regenerará sin reiniciar su progreso. ¿Guardar?`,options:[{label:'Guardar igualmente',value:'ok',primary:true},{label:'Cancelar',value:null,quiet:true}]}))?.value!=='ok')return;}
  let deck=null;
  if(isNew){const deckId=$('#mk-edit-deck',root)?.value;try{localStorage.setItem('mk-last-deck',deckId||'');}catch{}deck=cache.decks.find(d=>d.id===deckId&&!d.deletedAt);if(!deck)throw new Error('Selecciona un mazo válido antes de guardar.');sourceCard.deckId=deck.id;sourceCard.collectionId=deck.collectionId||'manual';sourceCard.source='manual';sourceCard.noteType='Básica';sourceCard.cardType='Básica';sourceCard.templateId='manual-basic';sourceCard.templateName='Básica';sourceCard.createdAt=Date.now();sourceCard.firstAnsweredAt=null;sourceCard.phase='new';sourceCard.stepIndex=null;sourceCard.nominalInterval=0;sourceCard.dueAt=0;sourceCard.dueDay=null;sourceCard.dueKind='new';sourceCard.suspended=false;sourceCard.orphan=false;sourceCard.conflict=false;}
  const note=isNew?{id:sourceCard.noteId,source:'manual',sourceGuid:sourceCard.noteId,modelId:'manual-basic',modelName:'Básica',createdAt:Date.now(),deckId:deck.id,deckIds:[deck.id]}:baseNote;
  const prepared=prepareNoteEdit({note,fields,tags,cards:isNew?[sourceCard]:cache.cards,notes:isNew?[note]:cache.notes,templates:cache.templates,mediaNames:cache.media.filter(m=>!m.collectionId||!sourceCard.collectionId||m.collectionId===sourceCard.collectionId).map(m=>m.name).filter(Boolean),templateId:template?.id||null,templateChanges});
  const cardsToSave=isNew?[{...sourceCard,...prepared.cards[0],fields:{...fields},tags:[...tags],localContentOverride:true}]:prepared.cards;
  if(isNew&&!cardsToSave.length){const c={...sourceCard,frontHtml:fields.Front||'',backHtml:fields.Back||'',fields:{...fields},tags:[...tags]};cardsToSave.push(c);}
  const mediaRows=(await Promise.all(editorSessionMediaIds.map(id=>getOne(db,'media',id)))).filter(Boolean);   // la fila completa (con el archivo), no la copia resumida de la caché
  await coleccion.editar({cartas:isNew?cardsToSave.slice(0,1):cardsToSave,notas:[prepared.note],plantillas:prepared.templates,medios:mediaRows.map(m=>({...m,editorTemp:false})),
    registros:[{type:isNew?'create':'edit-note',entityType:isNew?'card':'note',entityId:isNew?sourceCard.id:prepared.note.id,revision:isNew?cardsToSave[0].revision:prepared.note.revision,payload:{fields:Object.keys(fields),templateId:templateChanges?template?.id||null:null,affectedCards:cardsToSave.length}}]});
  const savedMedia=editorSessionMediaIds.splice(0);if(savedMedia.length)driveQueueMedia(savedMedia).catch(e=>console.warn('[Monkey] Drive',e));if(isNew){editingCard=null;editingNewCard=false;if(splitReturn){const back=splitReturn;splitReturn=null;await startStudy(back);return;}view='library';renderView();return;}
  if(editBefore)apilaDeshacer(editBefore);
  editing=false;editingHtml=false;if(inline){const updated=cache.cards.find(c=>c.id===sourceCard.id)||null;if(view==='card'){previewCard=updated;if(previewCard)previewList=previewList.map(c=>c.id===previewCard.id?previewCard:c);renderView();attachFrameBridge();}else{currentCard=await tarjetaAlDia(sourceCard.id);renderView();}}else{editingCard=null;view='library';renderView();}
}
// Cada día de la semana: estudio (1) o descanso (0).
const WD_NAMES={1:'Lunes',2:'Martes',3:'Miércoles',4:'Jueves',5:'Viernes',6:'Sábado',0:'Domingo'};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// ===== Tarjetas que fallas mucho (3/12) =====
// A los 6 fallos en repaso (y luego cada 6 más), al ver la respuesta sale un aviso discreto con tres salidas.
const LEECH=6;
const leechCount=c=>Number(c?.reviewFailures)||0;
function isLeech(c){const n=leechCount(c);return n>=LEECH&&n-(Number(c.leechAck)||0)>=LEECH;}
function leechHTML(c){if(!c||!isLeech(c))return '';return `<div class="mk-leech" role="status"><span class="mk-leech-text">Esta tarjeta la has fallado ${leechCount(c)} veces</span><span class="mk-leech-acts">${bloqueada(c)?'':'<button data-action="leech-edit">Reescribir</button><button data-action="leech-split">Partir en dos</button>'}<button class="quiet" data-action="leech-ok">Seguir</button></span></div>`;}
async function ackLeech(c){if(!c)return;const stored=cache.cards.find(x=>x.id===c.id)||c;const leechAck=c.leechAck=leechCount(stored);await coleccion.cambiar('cards',stored,{leechAck},{repintar:false});}
// «Partir en dos»: abre «Crear tarjeta» en el mismo mazo con el contenido de esta, para quedarte con una parte en cada una.
let splitReturn=null;
async function splitLeech(){const c=currentCard;if(!c)return;if(bloqueada(c)){noEditable();return;}await ackLeech(c);splitReturn=deckId;
  const back=String(c.backHtml||''),cut=back.search(/<hr[^>]*id=["']?answer["']?[^>]*>/i);
  abrirBorrador({tipo:'mk-basic',campos:{Anverso:c.frontHtml||'',Reverso:cut>=0?back.slice(cut).replace(/^<hr[^>]*>/i,''):back},tags:c.tags||[],card:{id:uid(),noteId:uid(),deckId:c.deckId,collectionId:c.collectionId||'manual',source:'manual',frontHtml:'',backHtml:'',tags:[],revision:0,contentRevision:0},nuevo:true,volver:volverA});view='editor';renderView();}
function leechListHTML(){const list=enEstudio().filter(c=>!c.deletedAt&&leechCount(c)>=LEECH).sort((a,b)=>leechCount(b)-leechCount(a)).slice(0,50);
  if(!list.length)return '';return `<section class="mk-stat-section"><h3>Tarjetas que más fallas</h3><ul class="mk-leech-list">${list.map(c=>`<li><span>${esc(plain(c.frontHtml)||'(Sin pregunta)').slice(0,90)}</span><small>${leechCount(c)} fallos</small><button class="mk-link" data-action="edit-card" data-id="${esc(c.id)}">Editar</button></li>`).join('')}</ul></section>`;}
// ===== Palabras para números (3/12): el código del método Campayo, para cuando se atasca un dato de una tarjeta =====
let mnIndex=null,mnLoading=null;
function mnLoad(){if(mnIndex)return Promise.resolve(mnIndex);if(!mnLoading)mnLoading=fetch(new URL('./mnemo-palabras.json',import.meta.url)).then(r=>{if(!r.ok)throw new Error('No se ha podido cargar la lista de palabras.');return r.json();}).then(w=>mnIndex=mnBuild(w)).finally(()=>{mnLoading=null;});return mnLoading;}
async function openMnemo(){if(!root)return;$('.mk-sheet-wrap',root)?.remove();
  const w=document.createElement('div');w.className='mk-sheet-wrap';
  w.innerHTML=`<div class="mk-sheet mk-mn" role="dialog" aria-modal="true" aria-label="Reglas mnemotécnicas"><h3>Reglas mnemotécnicas</h3>
    <input class="mk-sheet-input mk-mn-in" inputmode="tel" autocomplete="off" placeholder="Cifras · espacio para partir" aria-label="Cifras (con espacios para partirlas a mano)">
    <div class="mk-mn-code">${MN_CODE.map(([d,l])=>`<span><b>${d}</b>${l}</span>`).join('')}</div>
    <div class="mk-mn-res" aria-live="polite"></div>
    <p class="mk-mn-foot">Palabras: <a href="https://github.com/hermitdave/FrequencyWords" target="_blank" rel="noopener">FrequencyWords</a> (Hermit Dave), <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" target="_blank" rel="noopener">CC BY-SA 4.0</a></p>
    <div class="mk-rep-actions"><button type="button" class="quiet" data-r="close">Cerrar</button></div></div>`;
  const inp=w.querySelector('.mk-mn-in'),res=w.querySelector('.mk-mn-res');let timer=null,shown=40;
  const chips=(ws,limit)=>ws.slice(0,limit).map(x=>`<button type="button" class="mk-mn-w">${esc(x)}</button>`).join('');
  const draw=()=>{// Cifras y separadores: espacio (o . , - / * # del teclado de teléfono) para partir a mano (3/12).
    let v=inp.value.replace(/[^\d]+/g,' ').replace(/^ /,'');let n=0;v=[...v].filter(ch=>ch===' '||++n<=20).join('');if(inp.value!==v)inp.value=v;
    const groups=v.split(' ').filter(Boolean),d=groups.join('');
    if(!d){res.innerHTML='';return;}
    if(!mnIndex){res.innerHTML='<p class="mk-muted">Cargando palabras…</p>';mnLoad().then(draw).catch(e=>{res.innerHTML=`<p class="mk-rep-err">${esc(e.message)}</p>`;});return;}
    if(groups.length>1){let h='<div class="mk-mn-sec"><div class="mk-mn-h">Partido a mano</div><div class="mk-mn-split">';
      for(const g of groups){const ws=mnIndex.get(g)||[];
        if(ws.length){h+=`<div class="mk-mn-part"><span class="mk-mn-d">${esc(g)}</span><span class="mk-mn-ws">${chips(ws,shown>40?400:12)}</span></div>`;continue;}
        const sp=mnSearch(g,mnIndex,{maxSplits:1,perChunk:4}).splits[0];
        h+=`<div class="mk-mn-part"><span class="mk-mn-d">${esc(g)}</span><span class="mk-mn-ws">${sp?`<span class="mk-mn-none">Sin palabra entera. Partido:</span>${sp.map(p=>`<span class="mk-mn-sub">${esc(p.digits)}</span>${chips(p.words,4)}`).join('')}`:'<span class="mk-mn-none">Sin palabras</span>'}</span></div>`;}
      h+='</div>'+(groups.some(g=>(mnIndex.get(g)||[]).length>12)&&shown<=40?'<button type="button" class="mk-link mk-mn-more">Ver más</button>':'')+'</div>';
      res.innerHTML=h;return;}
    const r=mnSearch(d,mnIndex,{maxSplits:5,perChunk:8});let h='';
    if(r.exact.length)h+=`<div class="mk-mn-sec"><div class="mk-mn-h">${esc(d)} · ${r.exact.length===1?'1 palabra':r.exact.length.toLocaleString('es-ES')+' palabras'}</div><div class="mk-mn-ws">${chips(r.exact,shown)}</div>${r.exact.length>shown?`<button type="button" class="mk-link mk-mn-more">Ver más</button>`:''}</div>`;
    else h+=`<p class="mk-muted">Ninguna palabra para ${esc(d)} entero.</p>`;
    if(r.splits.length&&(r.exact.length<12||d.length>=4))h+=`<div class="mk-mn-sec"><div class="mk-mn-h">Partido en trozos</div>${r.splits.map(sp=>`<div class="mk-mn-split">${sp.map(p=>`<div class="mk-mn-part"><span class="mk-mn-d">${esc(p.digits)}</span><span class="mk-mn-ws">${chips(p.words,6)}</span></div>`).join('')}</div>`).join('')}</div>`;
    res.innerHTML=h;};
  const done=()=>{document.removeEventListener('keydown',key,true);sheetHistoryDone(w);w.classList.remove('in');setTimeout(()=>w.remove(),200);};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();done();}};
  w.addEventListener('click',e=>{if(e.target===w){done();return;}if(e.target.closest('[data-r=close]')){done();return;}
    if(e.target.closest('.mk-mn-more')){shown=400;draw();return;}
    const c=e.target.closest('.mk-mn-w');if(c){const word=c.textContent;navigator.clipboard?.writeText(word).catch(()=>{});c.classList.add('mk-saved');c.textContent=word+' ✓';setTimeout(()=>{if(c.isConnected){c.textContent=word;c.classList.remove('mk-saved');}},1200);}});
  inp.addEventListener('input',()=>{shown=40;clearTimeout(timer);timer=setTimeout(draw,120);});
  document.addEventListener('keydown',key,true);root.append(w);sheetHistory(w);mnLoad().catch(()=>{});requestAnimationFrame(()=>{w.classList.add('in');inp.focus();});}
// ===== Tu plan (17/12; antes, «Repartir la carga», el límite de nuevas y la configuración guiada) =====
// Un solo sitio para todo: cuántas nuevas al día (globalNewLimit, fijas), semana, máximo entre repasos, techo y mazos. loadPlan (v3)
// guarda lo que no es un número: {fuera: mazos que no se estudian, modo: 'vez'|'seguido', orden}. La fecha final no se guarda: sale de
// las nuevas, y si un día no se estudia, se retrasa (Pedro, 17/12). Los mazos que se importan después entran solos.
// Fallos reales de los últimos 30 días (si hay bastantes respuestas); si no, valores típicos.
const failRates=()=>fallosReales(Comprobar.todas(cache.reviews,cache.otros),{desde:Date.now()-30*DAY_MS,timezone:cache.settings.timezone});
const ayer=()=>keyFromDayNumber(dayNumber(todayKey())-1);
const esNueva=(c,t=todayKey())=>c.phase==='new'&&!c.conflict&&!!classifyCard(c,t);
// Nuevas al día para tener «quedan» empezadas en esa fecha.
const nuevasPara=(quedan,fecha,week)=>Plan.nuevasPara(quedan,fecha,week,{hechas:deHoy.empezadasHoy(),ayer:ayer()});
// Lo anterior al 17/12 pasa al plan una sola vez: un reparto activo, con su misma fecha final; un límite de nuevas, con su número. Con
// límites propios en algún mazo no se toca nada hasta que la persona guarde su plan.
async function migrarPlan(){const p=cache.settings.loadPlan,s=cache.settings;if(p?.v===3)return;
  const activo=p&&!p.removed&&p.end>=todayKey(),base={v:3,modo:'vez',orden:[],fuera:[],createdAt:Date.now()};
  if(activo){const dentro=Array.isArray(p.decks)?new Set(p.decks):null,no=sinEnchufar(),vivos=cache.decks.filter(d=>!d.deletedAt&&!no.has(d.id)),fuera=dentro?vivos.filter(d=>!dentro.has(d.id)).map(d=>d.id):[],entra=new Set(vivos.map(d=>d.id).filter(id=>!fuera.includes(id)));
    await coleccion.ajustar({globalNewLimit:nuevasPara(cache.cards.filter(c=>entra.has(c.deckId)&&esNueva(c)).length,p.end,s.week),loadPlan:{...base,modo:p.modo==='seguido'?'seguido':'vez',orden:p.orden||[],fuera}});}
  else if(s.globalNewLimit!=null&&!cache.decks.some(d=>!d.deletedAt&&deHoy.limiteDeMazo(d)!=null))await coleccion.ajustar({loadPlan:base});}
// Resumen para Configuración.
const nombreMazo=d=>String(d?.name||'').split('::').pop().trim();
function extParaMazo(d){const e=extDe(d.id);if(e)return e;const s=sugerenciasExt().find(x=>x.main.id===d.id);return s?s.ext:null;}
const enchufada=(x,id)=>x.extOf===id&&!!x.extOn;
function datosMazos(){const today=todayKey(),nuevas=new Map();for(const c of cache.cards)if(c.phase==='new'&&classifyCard(c,today))nuevas.set(c.deckId,(nuevas.get(c.deckId)||0)+1);
  const orden=arbol.enOrden(true),porId=new Map(cache.decks.filter(d=>!d.deletedAt).map(d=>[d.id,d]));
  const mazos=orden.map(id=>porId.get(id)).filter(d=>d&&!d.extOf&&!/^extensi[oó]n\s+de\s/i.test(nombreMazo(d))&&(nuevas.get(d.id)||0)>0)
    .map(d=>{const e=extParaMazo(d);return {id:d.id,nombre:nombreMazo(d),nuevas:nuevas.get(d.id)||0,ext:e?{id:e.id,nuevas:nuevas.get(e.id)||0,on:enchufada(e,d.id)}:null};});
  return mazos;}
const campoTope=()=>cache.settings.scheduler==='fsrs'?'fsrsMaxInterval':'maxInterval',LIMITE_PLAN='2028-09-30';// tope de Pedro (16/12)
const prepararPlan=(deckIds,{week=cache.settings.week,tope=maxGap()}={})=>prepararReparto({cards:cache.cards,today:todayKey(),config:{...cache.settings,week,[campoTope()]:tope},fail:failRates(),introducedToday:deHoy.empezadasHoy(),deckIds});
// La primera vez se propone solo el domingo libre (Pedro, 16/12).
const semanaInicial=()=>cache.settings.schedulerChosen?cache.settings.week:{...cache.settings.week,0:0};
// Sin mazos suyos, null (no se sabe). Si el índice trae «temasTotal», manda ese número.
const TEMAS_TOTAL=40;let indiceMazos=null,indiceDe='';
async function leerIndiceMazos(){const f=scopeAhora()==='bcm'?'indice-bcm':'indice';if(indiceDe!==f){indiceMazos=null;indiceDe=f;}try{if(!indiceMazos){const res=await fetch(new URL(`temario/mazos/${f}.json`,location.href),{cache:'no-cache'});if(!res.ok)return null;indiceMazos=await res.json();}}catch{return null;}
  return Array.isArray(indiceMazos)?indiceMazos:indiceMazos?.mazos||[];}
async function temarioImportado(){const I=await leerIndiceMazos();if(!I)return null;
  const lista=I.filter(m=>m.tipo==='principal'),orden=ordenDeBases(I);
  const tengo=new Set(cache.decks.filter(d=>!d.deletedAt&&cache.cards.some(c=>c.deckId===d.id&&!c.deletedAt)).map(posTema));
  const temas=new Set(lista.filter(m=>tengo.has(orden['#'+m.id])).map(m=>m.tema||m.mazo));if(!temas.size)return null;
  const total=Number(indiceMazos?.temasTotal)||TEMAS_TOTAL;return {tengo:temas.size,total,completo:temas.size>=Math.ceil(total*.8)};}
// Tarjetas al día que la persona dice que puede hacer (12/12; antes se preguntaba en minutos: 1 h ≈ 400 tarjetas).
function tarjetasDia(){const t=Number(cache.settings.tarjetasDia);if(t>0)return t;const m=Number(cache.settings.minutosDia);return m>0?Math.round(m/60*400):null;}
// Los mazos que entran en el plan: sin las extensiones desenchufadas ni los que se dejan fuera.
function mazosDentro(mazos,fuera=[]){const no=sinEnchufar(),ids=new Set(cache.decks.filter(d=>!d.deletedAt&&!no.has(d.id)).map(d=>d.id));for(const m of mazos)if(m.ext&&!m.ext.on)ids.delete(m.ext.id);for(const id of fuera)ids.delete(id);return ids;}
// Guarda el plan. Los mazos «Extensión de X» sueltos se unen al suyo, desenchufados: no se estudian hasta que se enchufan.
async function guardarPlan(v){const s=cache.settings,antes=maxGap(),cambia=[1,2,3,4,5,6,0].some(k=>Number(v.week[k]??1)!==Number(s.week?.[k]??1));
  for(const m of datosMazos())if(m.ext&&cache.decks.find(d=>d.id===m.ext.id).extOf!==m.id)await unirExt(m.ext.id,m.id);
  await coleccion.ajustar({week:v.week,globalNewLimit:v.n,[campoTope()]:v.tope,techoDia:v.techo,...(v.temas&&{temas:v.temas}),schedulerChosen:true,calendarConfigVersion:(s.calendarConfigVersion||1)+(cambia?1:0),loadPlan:{v:3,modo:v.modo,orden:v.orden,fuera:[...v.fuera],createdAt:Date.now()}});
  if(cambia||maxGap()!==antes)await capStrict();if(cambia)await rebalanceAll();
  await loadCache();await sesion.completarNuevas(todayKey()).catch(()=>{});sync?.schedule?.();}
// Pantalla «Tu plan»: nuevas al día y fecha final son el mismo mando visto de dos formas. El gráfico va por semanas y llega hasta que la
// carga se estabiliza. Devuelve true si se guarda.
// En «sitio», como página (sin velo ni Cancelar: Guardar se enciende al cambiar algo); sin él, como ventana, al importar por primera vez.
// Temas (elige-tema.js): mismo dibujo en «Tu plan» y el primer día.
const ponTemas=(host,temas,cambia)=>pintaTemas(host,{filas:t=>deHoy.filasTemas(t),temas,cambia,esc,nombre:m=>sinAlfa(m.nombre),titulo:k=>{const n=k.replace('bcm-','');return n==='nuevos'?`${nomBloques()[1]} · manuales de 2026`:nomBloques()[n];}});
// Quien estrena: por dónde empieza, con lo recomendado ya puesto. Cerrar es quedarse con ello.
function eligeInicio(){return new Promise(resolve=>{$('.mk-sheet-wrap',root)?.remove();const temas={},w=document.createElement('div');w.className='mk-sheet-wrap';
  w.innerHTML='<div class="mk-sheet mk-rep" role="dialog" aria-modal="true" aria-label="¿Por dónde empiezas?" data-noswipe><h3>¿Por dónde empiezas?</h3><div></div><div class="mk-sheet-options"><button type="button" class="primary">Empezar</button></div></div>';
  ponTemas($('.mk-sheet>div',w),temas);
  const done=async()=>{document.removeEventListener('keydown',key,true);sheetHistoryDone(w);w.classList.remove('in');setTimeout(()=>w.remove(),200);await coleccion.ajustar({temas});llenarReserva(false).catch(()=>{});resolve();};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();done();}};
  $('.mk-sheet-options button',w).onclick=done;w.addEventListener('click',e=>{if(e.target===w)done();});document.addEventListener('keydown',key,true);root.append(w);sheetHistory(w);requestAnimationFrame(()=>w.classList.add('in'));});}
async function abrirPlan(sitio=null){await historial;if(sitio&&!sitio.isConnected)return false;if(!root)return false;$('.mk-sheet-wrap',root)?.remove();const s=cache.settings,p=deHoy.plan(),today=todayKey(),fs=s.scheduler==='fsrs',temario=await temarioImportado();if(!root||sitio&&!sitio.isConnected)return false;let tocado=!sitio;
  const fmt=n=>Math.round(n).toLocaleString('es-ES',{useGrouping:'always'}),todos=datosMazos(),conExtension=m=>!!m.ext?.on,elige=cache.enOrden?todos.filter(m=>!enPuerta(cache.decks.find(d=>d.id===m.id))):todos,mazos=todos;   // en orden, los del temario no se quitan ni se ordenan
  const v={temas:{...s.temas},week:{...semanaInicial()},tope:maxGap(),techo:techoInicial(),modo:p?.modo||'vez',orden:p?.orden.length?p.orden:mazos.map(m=>m.id),fuera:new Set((p?.fuera||[]).filter(id=>!cache.enOrden||elige.some(m=>m.id===id||m.ext?.id===id)))};
  let ultimoTecho=v.techo||tarjetasDia()||800,plan=null,last=null,sem=[],cuadro=0,espera=0;
  const dentro=()=>mazosDentro(mazos,v.fuera);
  const cuantas=()=>{const ids=dentro();return cache.cards.filter(c=>ids.has(c.deckId)&&esNueva(c,today)).length;};
  v.n=s.globalNewLimit??nuevasPara(cuantas(),metaJulio(),v.week);
  const paso=(k,txt)=>`<div class="mk-cfg-step"><button type="button" data-${k}="-1" aria-label="${txt}: menos">−</button><output data-v="${k}"></output><button type="button" data-${k}="1" aria-label="${txt}: más">+</button></div>`;
  const w=sitio||document.createElement('div');if(!sitio)w.className='mk-sheet-wrap';w.removeAttribute('aria-busy');
  w.innerHTML=`<div class="${sitio?'':'mk-sheet '}mk-rep mk-plan" ${sitio?'':'role="dialog" aria-modal="true" '}aria-label="Tu plan" data-noswipe>${sitio?'':'<div class="mk-rep-cab"><h3>Tu plan</h3></div>'}
    <label class="mk-cifra mk-plan-fecha"><b><span data-v="semana">&nbsp;</span><small data-v="uni"></small></b><span data-v="cual">&nbsp;</span><input type="date" min="${today}" max="${LIMITE_PLAN}" aria-label="Fecha para tenerlas todas dentro"></label>
    <div class="mk-ola" aria-label="Tarjetas al día, por semanas"></div><div class="mk-rep-axis"></div>
    <div class="mk-ley"><span><i class="n"></i>Nuevas</span><span><i class="v"></i>Repasos</span><span data-v="libre" hidden><i class="m"></i>Sin techo</span></div>
    <div class="mk-rep-err" role="alert" hidden></div>
    <div class="mk-mandos">
      <div class="mk-mando"><b>Nuevas al día</b>${paso('n','Nuevas')}<input class="mk-rep-barra" type="range" min="1" aria-label="Nuevas al día"></div>
      <div class="mk-mando"><b>Techo al día</b>${paso('techo','Techo')}<input class="mk-rep-barra" data-barra="techo" type="range" step="50" aria-label="Techo al día"><small data-v="esperan" aria-live="polite"></small></div>
      <div class="mk-mando"><b>Días de estudio</b><div class="mk-plan-sem">${[1,2,3,4,5,6,0].map(d=>`<button type="button" data-wd="${d}">${'DLMXJVS'[d]}</button>`).join('')}</div></div>
      <div class="mk-mando"><b>Máximo sin repasar</b>${paso('tope','Días')}</div></div>
    ${elige.length>(cache.enOrden?0:1)?`<details class="mk-plan-mazos"><summary class="mk-cfg-row"><b>Mazos</b><span data-v="mazos"></span></summary>
      ${cache.enOrden?'<p class="mk-muted">Los del temario se abren poco a poco. Aquí eliges los tuyos.</p>':`<div class="mk-cfg-seg" role="group">${[['vez','Pocos a la vez'],['seguido','Uno detrás de otro']].map(([k,t])=>`<button type="button" data-modo="${k}">${t}</button>`).join('')}</div>`}
      ${elige.map(m=>`<button type="button" class="mk-plan-mazo" role="switch" data-mazo="${esc(m.id)}"><span>${esc(sinAlfa(m.nombre))}</span><small>${fmt(m.nuevas+(conExtension(m)?m.ext.nuevas:0))}</small><i aria-hidden="true"></i></button>`).join('')}</details>`:''}
    ${cache.enOrden?'<div class="mk-temas"></div>':''}
    <div class="mk-rep-actions">${sitio?'':'<button type="button" class="quiet" data-r="cancel">Cancelar</button>'}<button type="button" class="primary" data-r="apply" disabled>Guardar</button></div></div>`;
  const q=x=>w.querySelector(x),val=(k,t)=>{const o=q(`[data-v="${k}"]`);if(o)o.textContent=t;},barra=q('.mk-rep-barra'),barraT=q('[data-barra=techo]'),lleno=b=>b.style.setProperty('--p',(b.value-b.min)/(b.max-b.min||1)),cal=q('.mk-plan-fecha input'),err=q('.mk-rep-err'),apply=q('[data-r=apply]');
  const mandos=()=>{v.n=Math.min(v.n,topeNuevas());barra.max=Math.min(topeNuevas(),Math.max(Number(barra.max)||0,200,v.n));barra.value=v.n;lleno(barra);
    // En la barra del techo, el final es «Sin techo».
    barraT.min=Math.min(200,v.techo||200);barraT.max=Math.max(2000,v.techo)+50;barraT.value=v.techo||barraT.max;barraT.setAttribute('aria-valuetext',v.techo?fmt(v.techo):'Sin techo');lleno(barraT);val('n',fmt(v.n));val('tope',`${v.tope} días`);val('techo',v.techo?fmt(v.techo):'Sin techo');
    for(const b of w.querySelectorAll('[data-wd]')){const on=Number(v.week[b.dataset.wd]??1)>0;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',`${WD_NAMES[b.dataset.wd]}: ${on?'estudio':'descanso'}`);}
    for(const b of w.querySelectorAll('[data-modo]')){b.classList.toggle('on',b.dataset.modo===v.modo);b.setAttribute('aria-pressed',b.dataset.modo===v.modo);}
    let n=0;for(const b of w.querySelectorAll('[data-mazo]')){const on=!v.fuera.has(b.dataset.mazo);n+=on;b.classList.toggle('on',on);b.setAttribute('aria-checked',on);}
    val('mazos',`${n===elige.length?'Todos':`${n} de ${elige.length}`}${n>1&&!cache.enOrden?v.modo==='vez'?', pocos a la vez':', uno detrás de otro':''}`);};
  const calcular=()=>{if(!plan)return;const r=last=plan(v.n,v.techo),julio=metaJulio();
    // Cuánto pasan de su plazo, en el peor momento (Pedro, 30/12): el máximo de días solo se cumple si no hay cola.
    const e=r.demora.espera;val('esperan',!v.techo?'Cada día salen todas las que tocan':!e?'Ninguna tendrá que esperar':`Las que mejor te sabes esperan hasta ${e===1?'1 día':`${e} días`} más`);
    cal.value=r.fin||'';cal.disabled=!r.fresh;const tarde=r.fresh>0&&!(r.fin<=julio)&&(!temario||temario.completo);q('.mk-plan-fecha').classList.toggle('warn',tarde);
    // Que se junten unos días mientras entran las nuevas no importa si al acabarlas se recupera (Pedro, 30/12). A los 10 días de pasar su plazo, repartirTecho ya las saca a la fuerza.
    const aviso=r.demora.pico>10||r.demora.fin>5?'Muchas esperarán demasiado y las irás olvidando. Baja las nuevas o sube el techo.':tarde?`Para julio deberías sabértelo casi todo: harían falta ${fmt(nuevasPara(r.fresh,julio,v.week))} nuevas al día.`:'';
    err.textContent=aviso;err.hidden=!aviso;
    sem=[];for(let i=0;i+7<=r.series.length;i+=7){const t=r.series.slice(i,i+7).filter(x=>x.factor>0),m=k=>t.reduce((a,x)=>a+x[k],0)/(t.length||1);sem.push({day:r.series[i].day,nuevas:m('nuevas'),repasos:m('repasos'),libre:t.reduce((a,x)=>a+(x.libre??x.nuevas+x.repasos),0)/(t.length||1)});}
    const mes=k=>new Date(k+'T12:00:00Z').toLocaleDateString('es-ES',{month:'short',timeZone:'UTC'}).replace('.','');
    // En tenue, lo que tocaría sin techo; la marca, el día en que entra la última nueva.
    const pasa=sem.some(x=>x.libre>x.nuevas+x.repasos+1);q('[data-v=libre]').hidden=!pasa;
    chart.pon(sem.map(x=>x.nuevas+x.repasos),sem.map(x=>x.repasos),{sobre:sem.map(x=>Math.max(x.libre,x.nuevas+x.repasos)),techo:pasa?v.techo:0,marca:r.fresh&&r.fin?{en:Math.min(1,(dayNumber(r.fin)-dayNumber(today))/7/Math.max(1,sem.length-1)),texto:fmtDay(r.fin).split(', ').pop()}:null});leer(leida);
    q('.mk-rep-axis').innerHTML=[0,1/3,2/3,1].map(f=>`<span>${mes(sem[Math.round(f*(sem.length-1))].day)}</span>`).join('');apply.disabled=!tocado;};
  // En grande, el día en que están todas dentro (Pedro, 31/12) o, con el dedo en la ola, lo que toca esa semana.
  const enGrande=k=>new Date(k+'T12:00:00Z').toLocaleDateString('es-ES',{day:'numeric',month:'long',timeZone:'UTC'})+(dayNumber(k)-dayNumber(today)>180?' de '+k.slice(0,4):'');
  let leida=null;const leer=i=>{const y=sem[leida=i],n=y&&Math.round(y.nuevas),r=last;if(!r)return;
    const al=`hasta ${fmt(v.techo?Math.min(v.techo,r.semana):r.semana)} al día`,t=y?`Semana del ${fmtFin(y.day).split(', ').pop()}: ${n?`${fmt(n)} nuevas y `:''}${fmt(y.repasos)} repasos`:r.fresh?`Todas dentro, ${al}`:al[0].toUpperCase()+al.slice(1);
    val('semana',y?fmt(y.nuevas+y.repasos):!r.fresh?'Todas dentro':r.fin?enGrande(r.fin):'Después de 2029');val('uni',y?'al día':r.fresh?'›':'');val('cual',t);caja.setAttribute('aria-valuetext',t);},caja=q('.mk-ola'),chart=ola(caja,leer);
  const pinta=()=>{mandos();if(!cuadro)cuadro=requestAnimationFrame(()=>{cuadro=0;calcular();});};
  // Semana, máximo y mazos cambian los repasos futuros: se vuelve a preparar, esperando un momento por si se sigue tocando.
  const rehacer=(ms=250)=>{mandos();apply.disabled=true;clearTimeout(espera);espera=setTimeout(()=>{if(!w.isConnected)return;try{plan=prepararPlan(dentro(),{week:v.week,tope:v.tope});calcular();}catch(x){console.warn('[Monkey] plan',x);err.textContent='No se ha podido calcular el plan.';err.hidden=false;}},ms);};
  if(cache.enOrden)ponTemas(q('.mk-temas'),v.temas,()=>{apply.disabled=false;});
  return new Promise(resolve=>{
    const done=ok=>{clearTimeout(espera);cancelAnimationFrame(cuadro);document.removeEventListener('keydown',key,true);sheetHistoryDone(w);w.classList.remove('in');setTimeout(()=>w.remove(),200);resolve(ok);};
    const key=x=>{if(x.key==='Escape'){x.preventDefault();done(false);}};
    if(sitio){const t=()=>{tocado=true;w.classList.add('tocado');apply.textContent='Guardar';};w.addEventListener('input',t,true);w.addEventListener('change',t,true);w.addEventListener('click',x=>{const d=x.target.closest('button')?.dataset;if(d&&!d.r)t();},true);}
    barra.addEventListener('input',()=>{v.n=+barra.value;pinta();});
    barraT.addEventListener('input',()=>{v.techo=+barraT.value===+barraT.max?0:+barraT.value;if(v.techo)ultimoTecho=v.techo;pinta();});
    cal.addEventListener('change',()=>{if(cal.value&&last?.fresh){v.n=nuevasPara(last.fresh,cal.value<today?today:cal.value,v.week);pinta();}else calcular();});
    cal.addEventListener('click',()=>{try{cal.showPicker();}catch{/* sin selector propio: el campo se abre solo */}});
    w.addEventListener('click',x=>{if(x.target===w)return sitio||done(false);const b=x.target.closest('button');if(!b)return;const D=b.dataset;
      if(D.n){v.n=Math.max(1,v.n+D.n*(v.n+Number(D.n)<20?1:5));pinta();}
      else if(D.tope){v.tope=Math.max(2,Math.min(fs?3650:60,cfgPaso(v.tope,Number(D.tope),y=>y<30?1:y<90?5:30)));rehacer();}
      else if(D.techo){const d=Number(D.techo);if(!v.techo){if(d<0)v.techo=ultimoTecho;}else if(d>0&&v.techo>=+barraT.max-50)v.techo=0;else ultimoTecho=v.techo=Math.max(Math.min(200,v.techo),v.techo+d*50);pinta();}
      else if(D.wd){const y={...v.week,[D.wd]:Number(v.week[D.wd]??1)>0?0:1};if([1,2,3,4,5,6,0].some(k=>Number(y[k]??1)>0)){v.week=y;rehacer();}else toast('Deja al menos un día de estudio');}
      else if(D.modo){v.modo=D.modo;mandos();}
      else if(D.mazo){const m=mazos.find(y=>y.id===D.mazo),fuera=!v.fuera.has(m.id);for(const id of [m.id,m.ext?.id])if(id)fuera?v.fuera.add(id):v.fuera.delete(id);rehacer();}
      else if(D.r==='cancel')done(false);
      else if(D.r==='apply'){apply.disabled=true;guardarPlan(v).then(()=>{if(!sitio)return done(true);tocado=false;apply.textContent='Guardado ✓';}).catch(y=>{apply.disabled=false;showError(y);});}});
    if(!sitio){document.addEventListener('keydown',key,true);root.append(w);sheetHistory(w);requestAnimationFrame(()=>w.classList.add('in'));}mandos();rehacer(40);});}
// Días sueltos (3/12): fechas concretas que cambian el tipo de día (Navidad, un viaje…). Se aplican al momento.
const DAY_KIND={0:'Descanso',1:'Estudio'};
function upcomingDates(c=cache.settings){const t=todayKey();return Object.entries(c.week?.dates||{}).filter(([k])=>k>=t).sort(([a],[b])=>a<b?-1:1);}
// Una fecha final a más de medio año lleva el año, para que no se confunda (16/12).
function fmtFin(k){return fmtDay(k)+(dayNumber(k)-dayNumber(todayKey())>180?' '+k.slice(0,4):'');}
function fmtDay(k){return new Date(k+'T12:00:00Z').toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});}
function datesHTML(c){const list=upcomingDates(c);return `<div class="mk-dates"><span class="mk-dates-title">Días sueltos</span><div class="mk-dates-add"><input id="mk-date" type="date" min="${todayKey()}" aria-label="Fecha"><select id="mk-date-kind" aria-label="Tipo de día"><option value="0">Descanso</option><option value="1">Estudio</option></select><button class="mk-secondary" data-action="add-date">Añadir</button></div>${list.length?`<ul class="mk-dates-list">${list.map(([k,v])=>`<li><span>${fmtDay(k)}</span><span class="mk-muted">${DAY_KIND[v>0?1:0]}</span><button class="mk-icon-btn" data-action="del-date" data-id="${k}" aria-label="Quitar ${fmtDay(k)}">×</button></li>`).join('')}</ul>`:''}</div>`;}
// Un descanso suelto en un día de estudio se guarda como -1: es una pausa y corre las fechas (planner.js, correrDias). Los pasados se guardan un tiempo, porque los plazos se cuentan en días de estudio.
async function setDayOverride(day,val,alMomento){const t=todayKey(),antes=cache.settings.week,viejo=keyFromDayNumber(dayNumber(t)-90),dates=Object.fromEntries(Object.entries(antes?.dates||{}).filter(([k])=>k>=viejo));
  const corrida=dates[day]===-1,pausa=val===0&&effectiveFactor(day,{...antes,dates:null})>0;if(pausa&&corrida)return;
  if(val==null)delete dates[day];else dates[day]=pausa?-1:val;
  const week={...cache.settings.week};if(Object.keys(dates).length)week.dates=dates;else delete week.dates;
  if(Object.entries(week).filter(([k])=>k!=='dates').every(([,v])=>Number(v)===0)){showError(new Error('Deja al menos un día de estudio en la semana.'));return;}
  const va=coleccion.ajustar({week,calendarConfigVersion:(cache.settings.calendarConfigVersion||1)+1});alMomento?.();await va;   // ajustar ya ha cambiado la memoria: se puede pintar sin esperar a que se guarde
  if(pausa||corrida){try{await coleccion.cambiarVarias('cards',correrDias(cache.cards,day,week,pausa?1:-1,{today:t,timezone:cache.settings.timezone}),{repintar:false});}catch(e){await coleccion.ajustar({week:antes});renderView();throw e;}}
  else{await capStrict();await rebalanceAll();}
  sync?.schedule?.();if(!alMomento||view!=='library')renderView();}
// «Hoy no estudio», en la portada. Antes de tener lo de los otros dispositivos no se mueve nada. La pantalla cambia al tocar y las fechas se corren por detrás
// (Pedro, 31/12: «que al darle se vea que le has dado»); lo que se toque mientras tanto espera su turno.
let pausando=null;
async function pausaHoy(si,b){if(carga<1||cargaVa()){toast('Un momento: Monkey se está poniendo al día');return;}
  if(pausando){b.classList.add('mk-pendiente');await pausando;}navigator.vibrate?.(14);
  const p=setDayOverride(todayKey(),si?0:null,()=>{if(view!=='library')return;const n=$('.mk-b-total>b',root)?.textContent;renderView();const x=$('.mk-b-total',root);x?.parentElement.classList.remove('mk-correse','mk-regresa');x?.parentElement.classList.add('mk-pausa',si?'mk-correse':'mk-regresa');
    // Al parar, el número se va hacia mañana y una luz cruza «Hoy descansas»; al volver, regresa por donde se fue y el botón salta. Lo de las puertas, detrás.
    if(si&&n)x?.insertAdjacentHTML('beforeend',`<i class="mk-se-va" aria-hidden="true">${esc(n)}</i>`);if(!si)$(ESTUDIAR,root)?.classList.add('mk-llena');setTimeout(()=>{x?.parentElement?.classList.remove('mk-pausa','mk-correse','mk-regresa');x?.querySelector('.mk-se-va')?.remove();},1500);$(si?'[data-action=pausa-no]':ESTUDIAR,root)?.focus({preventScroll:true});}),fin=p.catch(()=>{}).then(()=>{if(pausando===fin)pausando=null;});pausando=fin;await p;}
// Confirmación al guardar (3/12): el propio botón dice «Guardado» un momento, sin mensajes flotantes.
function savedFeedback(){const e=$('.mk-cfg-ok',root);if(!e)return;e.textContent='Guardado ✓';e.classList.add('on');clearTimeout(savedFeedback.t);savedFeedback.t=setTimeout(()=>{if(e.isConnected)e.classList.remove('on');},1800);}
// El botón pulsado confirma la acción un momento (verde con ✓) y vuelve a su texto.
function flashBtn(sel,text,ms=1800){const b=$(sel,root);if(!b)return;const orig=b.dataset.orig||b.innerHTML;b.dataset.orig=orig;b.disabled=false;b.textContent=text;b.classList.add('mk-saved');clearTimeout(b._ft);b._ft=setTimeout(()=>{if(b.isConnected){b.innerHTML=orig;b.classList.remove('mk-saved');}},ms);}
function busyBtn(sel,text){const b=$(sel,root);if(!b)return;const t=$('[data-label]',b)||b;b.dataset.orig=b.dataset.orig||t.textContent;b.disabled=true;t.textContent=text;}
// Cuando el botón desaparece al terminar (recuperar, eliminar, restaurar), la confirmación sale en su sitio un momento.
let doneFlash=null;
function setFlash(where,text,ms=2200){doneFlash={where,text,until:Date.now()+ms};clearTimeout(setFlash.t);setFlash.t=setTimeout(()=>{doneFlash=null;root?.querySelectorAll('[data-flash]').forEach(e=>{if(e.dataset.restore!=null){e.textContent=e.dataset.restore;e.removeAttribute('data-flash');e.classList.remove('mk-done-title');}else e.remove();});},ms);}
function flashFor(where){return doneFlash&&doneFlash.where===where&&Date.now()<doneFlash.until?doneFlash.text:null;}
async function exportBackup(){const blob=await withProfileLock(db,'maintenance',()=>exportMonkeyBackup(db,{conPlataforma:soyAdmin()}));const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Monkey-${localDayKey()}.monkey`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function restoreFile(file){const choice=(await sheet({title:'Restaurar copia',text:'¿Qué hago con los datos de la copia?',options:[{label:'Añadirlos a lo que ya tengo',value:'new',primary:true},{label:'Sustituir todo lo de este dispositivo',value:'replace',danger:true},{label:'Cancelar',value:null,quiet:true}]}))?.value;if(!choice)return;const mode=choice;if(mode==='replace'&&(await sheet({title:'¿Sustituir todo?',text:'Se cambiarán los mazos, el progreso, la configuración y las estadísticas de Monkey de este dispositivo por los de la copia. Solo se hace si la copia está completa.',options:[{label:'Sustituir',value:'ok',danger:true},{label:'Cancelar',value:null,quiet:true}]}))?.value!=='ok')return;const r=await withProfileLock(db,'maintenance',()=>restoreMonkeyBackup(db,file,{mode}));await loadCache();if(root){setFlash('library',mode==='new'?`Copia añadida ✓ · ${r.restoredCards} tarjetas`:`Copia restaurada ✓ · ${r.restoredCards} tarjetas`,3000);view='library';renderView();}}
const undoDeleted=id=>coleccion.recuperar([{entityType:'card',id}]);
async function undoDeleteBatch(){const b=recentDeleteBatch;recentDeleteBatch=[];await coleccion.recuperar(b.map(x=>({entityType:x.type,id:x.id})));}
async function createDeck(){const name=await askText({title:'Mazo nuevo',placeholder:'Nombre del mazo',okText:'Crear'});if(!name?.trim())return;const collectionId=cache.activeCollections[0]||'manual',d={id:uid(),name:name.trim(),fullName:name.trim(),parentId:null,order:cache.decks.length,source:'manual',collectionId,revision:1,contentRevision:1};
  if(!cache.activeCollections.length){await putOne(db,'meta',{key:'activeCollectionIds',value:[collectionId]});cache.activeCollections=[collectionId];}   // primer mazo de una colección vacía
  await coleccion.guardar('decks',d);await logOperation(db,{type:'create',entityType:'deck',entityId:d.id,revision:d.revision,payload:{name:d.name,parentId:null}});
  if(soyAdmin()&&bloques().some(l=>l.some(enPuerta)))toast(`«${sinAlfa(d.name)}» creado. Saldrá en Bomberil con su primera tarjeta`);}
async function createCard(){const all=cache.decks.filter(d=>!d.deletedAt),decks=all.filter(d=>!isEmptyDefault(d)).length?all.filter(d=>!isEmptyDefault(d)):all;if(!decks.length)throw new Error('Crea primero un mazo para guardar la tarjeta.');let last='';try{last=localStorage.getItem('mk-last-deck')||'';}catch{}const pick=decks.find(d=>d.id===(deckId||last))||decks.find(d=>d.id===last)||decks[0];const id=uid(),tipo=lastTipo();abrirBorrador({tipo,campos:{},card:{id,noteId:uid(),deckId:pick.id,collectionId:pick.collectionId||'manual',source:'manual',frontHtml:'',backHtml:'',tags:[],revision:0,contentRevision:0},nuevo:true,volver:volverA});view='editor';renderView();}
let buscaT=0;document.addEventListener('input',e=>{if(e.target?.id==='mk-search-q'&&root?.contains(e.target)){searchQuery=e.target.value;clearTimeout(buscaT);buscaT=setTimeout(()=>buscarAhora(),searchResults.length>2000?140:70);}});
// Al abrir el buscador, el texto de las tarjetas se prepara en trozos de 150 sin bloquear la pantalla (1,4 s de una vez con 6000 tarjetas).
function calentarBusqueda(){let i=0;const paso=()=>{if(view!=='search')return;const fin=Math.min(cache.cards.length,i+150);for(;i<fin;i++)prepararTexto(cache.cards[i]);if(i<cache.cards.length)setTimeout(paso,0);};setTimeout(paso,60);}
function busca(){const q=searchQuery,L=cache.cards.filter(c=>!faltaTexto(c));let R=[],fallo=null;buscaParecidas=null;
  if(q)try{R=searchCards(L,q,{timezone:cache.settings.timezone});}catch(e){fallo=e;}   // una pregunta pegada lleva «:» o paréntesis, que aquí son operadores
  if(q&&!R.length){const p=parecidas(L,q);if(p.cartas.length){R=p.cartas;buscaParecidas=p.palabras;fallo=null;}}
  ponResultados(R);return fallo;}
function buscarAhora(){buscaMostrados=BUSCA_PAGINA;if(view!=='search'||!root)return;const fallo=busca();pintaBusqueda();if(!fallo)apuntaBusqueda();$('.mk-search-hint',root).textContent=fallo?fallo.message:'';}

// Faltaba en main.js (lo usa activateDueTasks): espera a que termine una transacción IndexedDB.
function txDone(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(tx.error||new Error("Transacción IndexedDB fallida"));});}


// ---- Pegar imágenes con Ctrl+V y cambiarles el tamaño (3/12) ----
// Guarda la imagen pegada como un archivo más de la nota (igual que «Adjuntar imagen») y devuelve su nombre.
async function storePastedImage(bytes,card){if(!card)throw new Error('No hay una nota abierta.');if(bytes.length<1||bytes.length>EDITOR_MEDIA_MAX_BYTES)throw new Error('La imagen es demasiado grande (máximo 64 MB).');
  const format=sniffMediaBytes(bytes);if(format.tag!=='image')throw new Error('Lo que hay en el portapapeles no es una imagen.');
  const name=`monkey-${uid().replace(/-/g,'').slice(0,12)}.${format.ext}`,identity=await mediaIdentity(card.collectionId||'manual',name,bytes),blob=new Blob([bytes],{type:format.mime});
  await putMedia(db,{id:identity.id,blob,mime:format.mime,name,sha256:identity.sha256,collectionId:card.collectionId||'manual'});
  cache.media.push({id:identity.id,name,mime:format.mime,size:bytes.length,collectionId:card.collectionId||'manual',pending:false});editorSessionMediaIds.push(identity.id);return {name,blob};}
// ---- Tu imagen en la tarjeta (16/12): una foto o un esquema propio que sale en la esquina al ver la respuesta y crece al tocarla ----
const laMia=c=>c?miaDe(cache.driveFiles,c.id):null,tarjetaVista=()=>view==='study'?currentCard:view==='card'||view==='search'?previewCard:null;
let miaUrl='',miaK='';
// Dibujo para recordar el número de una norma: sale en el mismo sitio si la persona no ha puesto su imagen. Tarjeta (id de Anki) -> archivo de img/normas.
let trucos=null,animas={};const traeJson=u=>fetch(new URL(u,import.meta.url),{cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({})),cargaTrucos=()=>Promise.all([traeJson('./trucos.json'),traeJson('./animaciones.json')]).then(([t,a])=>{trucos=t;animas=a;}),trucoDe=c=>c?.source==='anki'&&trucos?.[c.sourceCardId]||'',
// Animación de un mecanismo (animacion.js): una franja encima de los botones, a la vista y sin tapar la tarjeta (Pedro, 31/12); en el buscador, en la esquina. La tarjeta no carga nada más hasta que se toca.
animaDe=c=>c?.source==='anki'&&animas[c.sourceCardId]||'',miniDe=an=>new URL(`../img/anim/${an.replace('-bcm','')}.webp`,import.meta.url).href;
// «Ver en el temario»: solo con la respuesta a la vista y si la tarjeta tiene su trozo. El hueco está siempre: al dar la vuelta no se mueve nada.
const enlaces=crearEnlaces(u=>fetch(new URL(u,import.meta.url),{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(u);return r.json();})),enlaceOp=()=>({bcm:scopeAhora()==='bcm',demo:demoDe});
function pintaTemario(){const b=root&&$('.mk-tem',root),c=b&&tarjetaVista();if(!b)return;const se=c?.source==='anki'&&view==='study'&&revealed&&!editing,o=enlaceOp();if(se&&enlaces.falta(c,o))enlaces.trae(c,o).then(()=>{if(tarjetaVista()===c)pintaTemario();});b.disabled=!(se&&enlaces.de(c,o));}
async function pintaMia(){pintaTemario();const c=tarjetaVista(),area=root&&$('.mk-card-area',root),se=c&&!editing&&(view==='search'||(view==='study'?revealed:previewRevealed)),an=se?animaDe(c):'',f=se&&!an?laMia(c):null,t=se&&!f&&!an?trucoDe(c):'',vieja=root&&$('.mk-mia',root),k=an?c.id+'|a:'+an:f?c.id+'|'+f.key:t?c.id+'|t:'+t:'',pie=an&&view!=='search'&&$('.mk-study-controls',root);
  if(vieja&&(vieja.dataset.k!==k||vieja.parentElement!==(pie||area)))vieja.remove();else if(vieja)return;miaK=k;/* con la tarjeta ya a la vista: se vuelve a pintar, con el hueco de la franja */if(c&&!trucos)return cargaTrucos().then(()=>{if(!editing&&view!=='search'&&animaDe(tarjetaVista()))renderView();else pintaMia();});if(!k||!area)return;
  if(an){const b=document.createElement('button'),i=new Image();b.type='button';b.className='mk-mia mk-anima';b.dataset.k=k;b.dataset.action='anima';b.dataset.n=an;b.setAttribute('aria-label','Ver cómo funciona, por pasos');i.alt='';i.src=miniDe(an);b.append(i);if(pie){b.insertAdjacentHTML('beforeend','<b>Ver cómo funciona</b>');pie.prepend(b);}else area.append(b);return;}
  if(t){const b=document.createElement('button'),i=new Image();b.type='button';b.className='mk-mia mk-truco';b.dataset.k=k;b.dataset.action='mia-ver';b.setAttribute('aria-label','Ampliar el dibujo para recordarlo');i.alt='';i.onerror=()=>b.remove();i.src=new URL(`../img/normas/${t}.webp`,import.meta.url).href;b.append(i);area.append(b);return;}
  const m=cache.media.find(x=>x.id===f.key.slice(2))||cache.media.find(x=>x.name===f.name),blob=m&&await mediaBlob(m).catch(()=>null);   // por nombre: al restaurar una copia cambia el id
  if(miaK!==k||!area.isConnected||$('.mk-mia',area)||(!blob&&!f.id))return;const b=document.createElement('button');b.type='button';b.className='mk-mia';b.dataset.k=k;
  if(blob){if(miaUrl)URL.revokeObjectURL(miaUrl);miaUrl=URL.createObjectURL(blob);b.dataset.action='mia-ver';b.setAttribute('aria-label','Ampliar tu imagen');const i=new Image();i.alt='';i.src=miaUrl;b.append(i);}
  else{b.dataset.action='drive-sync';b.classList.add('falta');b.title='Traer tu imagen de Google Drive';b.setAttribute('aria-label',b.title);b.innerHTML=ICON.foto;}
  area.append(b);}
async function verAnima(b,paso=0){if($('.mk-sheet-wrap',root))return;const w=document.createElement('div');w.className='mk-sheet-wrap mk-an';w.tabIndex=-1;w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-label','Cómo funciona, por pasos');let para=null,cerrada=false;
  const fin=()=>{if(cerrada)return;cerrada=true;document.removeEventListener('keydown',key,true);sheetHistoryDone(w);w.classList.remove('in');setTimeout(()=>{para?.();w.remove();},200);if(b.isConnected)b.focus({preventScroll:true});};
  const key=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();fin();}else if(e.key==='Tab'){const L=[...w.querySelectorAll('button,input')],i=L.indexOf(document.activeElement);if(L.length){e.preventDefault();L[(i+(e.shiftKey?-1:1)+L.length)%L.length].focus();}}else if(/^Arrow(Left|Right)$/.test(e.key)&&e.target.type!=='range'){e.preventDefault();para?.paso(e.key==='ArrowRight'?1:-1);}};
  w.onclick=e=>{if(e.target===w||e.target.closest('.an-x'))fin();};document.addEventListener('keydown',key,true);root.append(w);sheetHistory(w);w.focus({preventScroll:true});requestAnimationFrame(()=>w.classList.add('in'));
  try{const m=await import('./animacion.js?v=1');para=await m.anima(b.dataset.n,w);if(cerrada)para();else if(paso)para.paso?.(paso);}catch{if(cerrada)return;fin();toast('No se ha podido abrir. Comprueba la conexión.');}}
// Crece desde la esquina hasta ocupar la pantalla. Se cierra tocando, con Escape, espacio o Intro, o con el botón atrás.
function verMia(b){const src=b.querySelector('img');if(!src||$('.mk-sheet-wrap',root))return;const w=document.createElement('div'),img=new Image();w.className='mk-sheet-wrap mk-mia-ver';w.tabIndex=-1;w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');const mia=!!laMia(tarjetaVista());w.setAttribute('aria-label',`${mia?'Tu imagen ampliada':'Dibujo para recordarlo'}. Toca para cerrar`);img.alt=mia?'Tu imagen':'Dibujo para recordar la norma';img.src=src.src;w.append(img);
  const pie=document.createElement('div');pie.innerHTML='<button type="button">Cambiar</button><button type="button">Quitar</button>';const [cambia,quita]=pie.children,c=tarjetaVista();if(!mia){cambia.textContent='Poner la mía';quita.hidden=true;}w.append(pie);
  pie.onclick=e=>{e.stopPropagation();const x=e.target.closest('button');if(!x)return;fin();setTimeout(()=>{const f=laMia(c);if(x===cambia)hojaMia(true).catch(showError);else if(f)quitaMia(c,f).catch(showError);},220);};   // tras el cierre, para que el paso atrás del historial no cierre la hoja nueva
  const quieto=matchMedia('(prefers-reduced-motion:reduce)').matches,vuela=inv=>{const a=b.getBoundingClientRect(),z=img.getBoundingClientRect();if(quieto||!z.width||!b.isConnected)return null;
    const de={transform:`translate(${a.left+a.width/2-z.left-z.width/2}px,${a.top+a.height/2-z.top-z.height/2}px) scale(${Math.max(a.width/z.width,a.height/z.height)})`,opacity:.3},L=[de,{transform:'none',opacity:1}];return img.animate(inv?L.reverse():L,{duration:inv?180:260,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});};
  const fin=()=>{document.removeEventListener('keydown',key,true);sheetHistoryDone(w);vuela(true);w.classList.remove('in');b.style.visibility='';setTimeout(()=>w.remove(),200);if(b.isConnected)b.focus({preventScroll:true});};
  const key=e=>{if(e.key==='Tab'){e.preventDefault();e.stopPropagation();(document.activeElement===cambia&&!quita.hidden?quita:cambia).focus();}else if(e.key!=='Escape'&&pie.contains(e.target))e.stopPropagation();else if(['Escape',' ','Enter'].includes(e.key)){e.preventDefault();e.stopPropagation();fin();}};
  w.onclick=fin;document.addEventListener('keydown',key,true);root.append(w);sheetHistory(w);w.focus({preventScroll:true});
  (img.decode?.()||Promise.resolve()).catch(()=>{}).then(()=>{if(!w.isConnected)return;w.classList.add('in');vuela(false);b.style.visibility='hidden';});}
async function hojaMia(cambia=false){const c=tarjetaVista();if(!c||busy||editing)return;const hay=laMia(c),tactil=matchMedia('(pointer:coarse)').matches;
  const elige=()=>{const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.onchange=()=>{const f=inp.files[0];if(f)guardaMia(f,c).catch(showError);};inp.click();};
  if(tactil&&(!hay||cambia))return elige();   // en el móvil solo se coge de la galería (Pedro, 16/12)
  const pega=e=>{const f=[...(e.clipboardData?.items||[])].find(i=>i.kind==='file'&&i.type.startsWith('image/'))?.getAsFile();if(!f)return;e.preventDefault();const w=$('.mk-sheet-wrap',root);if(w)closeSheetEsc(w);guardaMia(f,c).catch(showError);};
  document.addEventListener('paste',pega);
  const x=await sheet({title:cambia?'Cambiar tu imagen':hay?'Tu imagen':'Añadir tu imagen',text:'Sale al ver la respuesta de esta tarjeta. Solo la ves tú.',options:[{label:tactil?'Elegir de la galería':'Elegir una imagen',value:'archivo',primary:(!hay||cambia)&&!tactil},...(!tactil&&navigator.clipboard?.read?[{label:'Pegar',value:'pegar'}]:[]),...(hay&&!cambia?[{label:'Quitar la imagen',value:'quitar',danger:true}]:[]),{label:'Cancelar',value:null,quiet:true}]});
  document.removeEventListener('paste',pega);const v=x?.value;if(!v)return;
  if(v==='quitar')return quitaMia(c,hay);
  if(v==='pegar'){let f=null;try{for(const i of await navigator.clipboard.read()){const t=i.types.find(t=>t.startsWith('image/'));if(t){f=await i.getType(t);break;}}}catch{throw new Error('El navegador no ha dejado leer lo copiado. Prueba con «Elegir».');}
    if(!f){toast('No hay ninguna imagen copiada.');return;}return guardaMia(f,c);}
  elige();}
// Se reduce antes de guardarla (lado largo de 1.600 px) y se sube al Drive de cada uno si lo tiene conectado.
async function guardaMia(file,c){if(file.size>EDITOR_MEDIA_MAX_BYTES)throw new Error('La imagen es demasiado grande (máximo 64 MB).');
  let bmp;try{bmp=await createImageBitmap(file);}catch{throw new Error('No se ha podido abrir esa imagen. Prueba con una en JPG o PNG.');}
  const [w,h]=encoge(bmp.width,bmp.height),cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);g.imageSmoothingQuality='high';g.drawImage(bmp,0,0,w,h);bmp.close();
  const saca=(t,q)=>new Promise(ok=>cv.toBlob(ok,t,q));let blob=await saca('image/webp',.82);if(blob?.type!=='image/webp')blob=await saca('image/jpeg',.84);if(!blob)throw new Error('No se ha podido preparar la imagen.');   // Safari no sabe crear WebP
  const est=await storageEstimate();if(est?.quota&&est.quota-(est.usage||0)<blob.size+1024**2)throw new Error('No queda espacio en este dispositivo para guardar la imagen.');
  const bytes=new Uint8Array(await blob.arrayBuffer()),name=`mia-${uid().replace(/-/g,'').slice(0,12)}.${blob.type==='image/webp'?'webp':'jpg'}`,{id,sha256}=await mediaIdentity(MIAS,name,bytes),antes=laMia(c);
  await putMedia(db,{id,blob,mime:blob.type,name,sha256,collectionId:MIAS});cache.media.push({id,name,mime:blob.type,size:blob.size,collectionId:MIAS,pending:false});
  cache.driveFiles['m:'+id]={tj:c.id,t:Math.max(Date.now(),(antes?.t||0)+1)};await driveQueueMedia([id]);if(antes)await borraMia(antes.key);
  renderView();if(view==='search')pintaMia();
  const ya=drive.isOn();toast(ya?'Imagen guardada. Saldrá con la respuesta.':'Guardada solo en este dispositivo.',ya?{}:{action:'Usar Google Drive',onAction:()=>drive.requestToken().then(()=>driveWork()).catch(driveFail),ms:9000});}
async function quitaMia(c,f){const ficha=cache.driveFiles[f.key];cache.driveFiles[f.key]={...ficha,del:1,t:Date.now()};await saveDriveFiles();renderView();let vuelve=false;
  toast('Imagen quitada',{action:'Deshacer',ms:8000,onAction:async()=>{vuelve=true;cache.driveFiles[f.key]={...ficha,t:Date.now()};await saveDriveFiles();renderView();}});
  setTimeout(()=>{if(!vuelve)borraMia(f.key).catch(e=>console.warn('[Monkey] imagen',e));},9000);}
async function borraMia(key){const f=cache.driveFiles[key];if(!f)return;const id=key.slice(2);delete cache.driveLocal.out[key];if(f.id){cache.driveLocal.rm[key]=f.id;cache.driveFiles[key]={k:'m',tj:f.tj,del:1,t:Date.now()};}else delete cache.driveFiles[key];
  await saveDriveFiles();await saveDriveLocal();await deleteMedia(db,id).catch(()=>{});mediaBlobCache.delete(id);cache.media=cache.media.filter(m=>m.id!==id);if(f.id){sync?.schedule();driveWork().catch(driveFail);}}
// Al pulsar una imagen dentro de lo editable sale un marco con un tirador en la esquina: arrastrando se cambia el ancho
// (el alto sigue la proporción). Supr o Retroceso con la imagen marcada la quita. Se usa en la página y dentro de la tarjeta.
function setupImgResize(doc,sel){let cur=null;const box=doc.createElement('div'),h=doc.createElement('div'),lab=doc.createElement('div');
  box.setAttribute('style','position:absolute;z-index:98;border:2px solid #8fcbcb;border-radius:3px;pointer-events:none;box-sizing:border-box');
  h.setAttribute('style','position:absolute;right:-8px;bottom:-8px;width:16px;height:16px;border-radius:4px;background:#8fcbcb;cursor:nwse-resize;pointer-events:auto;touch-action:none');
  lab.setAttribute('style','position:absolute;right:0;top:-24px;font:12px system-ui,sans-serif;color:#111;background:#8fcbcb;border-radius:4px;padding:1px 6px;white-space:nowrap');
  box.append(h,lab);const win=doc.defaultView;
  const place=()=>{if(!cur||!cur.isConnected){hide();return;}const r=cur.getBoundingClientRect();box.style.left=(r.left+win.scrollX)+'px';box.style.top=(r.top+win.scrollY)+'px';box.style.width=r.width+'px';box.style.height=r.height+'px';lab.textContent=Math.round(r.width)+' px';};
  const hide=()=>{cur=null;box.remove();};
  doc.addEventListener('click',e=>{const im=e.target&&e.target.closest?e.target.closest(sel):null;if(im&&im.closest('[contenteditable=true]')){cur=im;if(!box.isConnected)doc.body.append(box);place();}else if(!box.contains(e.target))hide();},true);
  doc.addEventListener('keydown',e=>{if(!cur||!box.isConnected)return;if(e.key==='Escape'){hide();return;}if((e.key==='Delete'||e.key==='Backspace')&&doc.getSelection().isCollapsed){e.preventDefault();e.stopPropagation();cur.remove();hide();}},true);
  h.addEventListener('pointerdown',e=>{if(!cur)return;e.preventDefault();e.stopPropagation();h.setPointerCapture(e.pointerId);const x0=e.clientX,w0=cur.getBoundingClientRect().width;
    const mv=ev=>{const w=Math.max(24,Math.round(w0+ev.clientX-x0));cur.style.width=w+'px';cur.style.height='auto';cur.removeAttribute('width');cur.removeAttribute('height');place();};
    const up=()=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);h.removeEventListener('pointercancel',up);};
    h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up);});
  win.addEventListener('resize',place);win.addEventListener('scroll',place,true);}
if(typeof document!=='undefined'&&!window.__mkImgResize){window.__mkImgResize=1;setupImgResize(document,'.mk-rich img');}
// Fluidez (9/12): cada imagen se convierte a data: URL una sola vez y se guarda en memoria (con tope de tamaño).
// Así la tarjeta se pinta completa a la primera, sin crear un segundo marco al llegar las imágenes.
const mediaUrlCache=new Map();let mediaUrlBytes=0,mediaByName=null,mediaByNameLen=-1;const MEDIA_URL_MAX=64e6;
function mediaPorNombre(name,card){if(mediaByNameLen!==cache.media.length){mediaByName=new Map();for(const m of cache.media){const k=m.name;if(!mediaByName.has(k))mediaByName.set(k,[]);mediaByName.get(k).push(m);}mediaByNameLen=cache.media.length;}
  const rows=mediaByName.get(name)||[];return rows.find(m=>!m.collectionId||!card?.collectionId||m.collectionId===card.collectionId)||null;}
function tokensMedia(html){const out=new Set();for(const m of String(html||'').matchAll(/monkey-media:([^"'\s)>]+)/g))out.add(m[1]);return [...out];}
async function mediaDataUrl(m){const hit=mediaUrlCache.get(m.id);if(hit){mediaUrlCache.delete(m.id);mediaUrlCache.set(m.id,hit);return hit;}
  const blob=await getMedia(db,m.id);if(!blob)return null;const url=await blobToDataURL(blob);mediaUrlCache.set(m.id,url);mediaUrlBytes+=url.length;mediaBack.set(url,`monkey-media:${encodeURIComponent(m.name)}`);
  while(mediaUrlBytes>MEDIA_URL_MAX&&mediaUrlCache.size>1){const [k,v]=mediaUrlCache.entries().next().value;mediaUrlCache.delete(k);mediaUrlBytes-=v.length;mediaBack.delete(v);}return url;}
function mediosEnMemoria(html,card){let src=String(html||'');for(const tok of tokensMedia(src)){let name=tok;try{name=decodeURIComponent(tok);}catch{}const m=mediaPorNombre(name,card),url=m&&mediaUrlCache.get(m.id);if(url)src=src.split(`monkey-media:${tok}`).join(url);}return src;}
// Los marcos de las tarjetas reciben las imágenes como archivos (Blob) y crean sus propios enlaces blob:. El HTML de la
// tarjeta solo lleva la referencia «monkey-media:…», así no se arrastran megas de texto en cada cambio de cara.
const mediaBlobCache=new Map();const MEDIA_BLOB_MAX=400;
async function mediaBlob(m){const hit=mediaBlobCache.get(m.id);if(hit){mediaBlobCache.delete(m.id);mediaBlobCache.set(m.id,hit);return hit;}const b=await getMedia(db,m.id);if(!b)return null;mediaBlobCache.set(m.id,b);while(mediaBlobCache.size>MEDIA_BLOB_MAX)mediaBlobCache.delete(mediaBlobCache.keys().next().value);return b;}
const nombreToken=tok=>{try{return decodeURIComponent(tok);}catch{return tok;}};
/** {«monkey-media:x»: Blob} de las referencias de `html` que ya están en memoria (para mandarlas junto al contenido). */
function mediosListos(html,card){const out={};for(const tok of tokensMedia(html)){const m=mediaPorNombre(nombreToken(tok),card),b=m&&mediaBlobCache.get(m.id);if(b)out[`monkey-media:${tok}`]=b;}return out;}
async function mediosPara(tokens,card){const out={};for(const t of tokens){const tok=String(t).replace(/^monkey-media:/,''),m=mediaPorNombre(nombreToken(tok),card);if(!m)continue;const b=await mediaBlob(m).catch(()=>null);if(b)out[`monkey-media:${tok}`]=b;}return out;}
async function precargarMedios(htmls,card){for(const html of htmls)await mediosPara(tokensMedia(html),card);}
// Mientras se mira la pregunta: se preparan la respuesta y las próximas tarjetas de la sesión.
let precargaRun=0;function precargarSiguientes(){const run=++precargaRun,c=currentCard;if(!c)return;const go=async()=>{if(run!==precargaRun)return;const manda=async x=>{const h=x.frontHtml+x.backHtml;await precargarMedios([h],x);if(run!==precargaRun)return;const m=mediosListos(h,x);if(Object.keys(m).length)marcoVivo()?.contentWindow.postMessage({monkeyMedia:m},'*');};await manda(c);
    const ids=new Set([sesion.prevista(c)?.id,...sesion.tareas.filter(t=>t.status==='pending'&&t.cardId!==c.id).slice(0,3).map(t=>t.cardId)]);for(const id of ids){if(run!==precargaRun)return;const n=cache.cards.find(x=>x.id===id);if(n)await manda(n);}};
  (window.requestIdleCallback||(f=>setTimeout(f,60)))(()=>{go().catch(()=>{});});}
function blobToDataURL(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});}

// ---- Avisos y menús propios (2/12): sustituyen a alert/confirm/prompt del navegador ----
function toast(msg,{action,onAction,ms=6000}={}){if(!root)return;$('.mk-toast',root)?.remove();const t=document.createElement('div');t.className='mk-toast';t.setAttribute('role','status');t.innerHTML=`<span></span>${action?'<button type="button"></button>':''}`;t.querySelector('span').textContent=msg;root.append(t);/* estudiando: el aviso va justo encima de los botones, sin taparlos */if(view==='study'){const c=$('.mk-study-controls',root)?.getBoundingClientRect();if(c&&c.top<innerHeight)t.style.bottom=`${Math.max(18,Math.round(innerHeight-c.top+10))}px`;}const close=()=>{t.classList.remove('in');setTimeout(()=>t.remove(),250);};const timer=setTimeout(close,ms);if(action){const b=t.querySelector('button');b.textContent=action;if(action==='Deshacer'){b.style.setProperty('--ms',ms+'ms');b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" pathLength="1"/></svg>');}b.onclick=()=>{clearTimeout(timer);close();onAction?.();};}requestAnimationFrame(()=>t.classList.add('in'));}
// Lo que no se puede deshacer se confirma manteniendo pulsado. Con teclado basta Intro; un toque corto (o un lector de pantalla) pide otro.
function mantener(b,ya){let t=0,corto=0;const para=()=>{clearTimeout(t);b.classList.remove('va');};b.classList.add('mk-mant');
  b.onpointerdown=e=>{if(e.button)return;b.classList.add('va');t=setTimeout(()=>{para();ya();},900);};b.onpointerup=b.onpointerleave=b.onpointercancel=para;b.oncontextmenu=e=>e.preventDefault();
  b.onclick=e=>{if(!e.detail||corto&&Date.now()-corto>400)return ya();if(!corto){corto=Date.now();b.textContent='Toca otra vez para eliminar';}};}
function sheet({title='',text='',options=[],input=null}={}){return new Promise(resolve=>{if(!root)return resolve(null);$('.mk-sheet-wrap',root)?.remove();const w=document.createElement('div');w.className='mk-sheet-wrap';w.innerHTML=`<div class="mk-sheet" role="dialog" aria-modal="true">${title?'<h3></h3>':''}${text?'<p class="mk-sheet-text"></p>':''}${input?'<input class="mk-sheet-input">':''}<div class="mk-sheet-options">${options.map((o,i)=>`<button type="button" data-i="${i}" class="${o.danger?'danger':''}${o.primary?' primary':''}${o.quiet?' quiet':''}"></button>`).join('')}</div></div>`;
  if(title)w.querySelector('h3').textContent=title;if(text)w.querySelector('.mk-sheet-text').textContent=text;const inp=w.querySelector('.mk-sheet-input');if(inp){inp.value=input.value||'';inp.placeholder=input.placeholder||'';if(input.type)inp.type=input.type;if(input.type==='number'){inp.inputMode='numeric';inp.min='0';}}
  w.querySelectorAll('.mk-sheet-options button').forEach(b=>{const o=options[+b.dataset.i];b.textContent=o.label;const ya=()=>done({value:o.value,input:inp?inp.value:undefined});if(o.mantener)mantener(b,ya);else b.onclick=ya;});
  const done=v=>{document.removeEventListener('keydown',key,true);sheetHistoryDone(w);w.classList.remove('in');setTimeout(()=>w.remove(),200);resolve(v);};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();done(null);}else if(e.key==='Enter'&&inp&&document.activeElement===inp){e.preventDefault();const p=options.find(o=>o.primary);if(p)done({value:p.value,input:inp.value});}};
  w.addEventListener('click',e=>{if(e.target===w)done(null);});document.addEventListener('keydown',key,true);root.append(w);sheetHistory(w);requestAnimationFrame(()=>{w.classList.add('in');if(inp){inp.focus();inp.select();}});});}
async function askText({title,text='',value='',placeholder='',type='text',okText='Guardar'}){const r=await sheet({title,text,input:{value,placeholder,type},options:[{label:okText,value:'ok',primary:true},{label:'Cancelar',value:null,quiet:true}]});return r?.value==='ok'?r.input:null;}
// Anki trae siempre un mazo «Default»; si está vacío no se enseña (Anki hace lo mismo).
function isEmptyDefault(d){return /^(default|predeterminado)$/i.test(d.name||'')&&!d.parentId&&!cache.cards.some(c=>c.deckId===d.id&&!c.deletedAt)&&!cache.decks.some(x=>x.parentId===d.id&&!x.deletedAt);}

// Papelera (en ⋯ Configuración): mazos eliminados con sus tarjetas, y tarjetas sueltas.
function trashGroups(){const deckT=cache.tombstones.filter(t=>t.entityType==='deck');const deckIds=new Set(deckT.map(t=>t.entityId));const porId=new Map(cache.cards.map(c=>[c.id,c]));/* buscarlas una a una en toda la colección tardaba más de 1 s con miles en la papelera */const loose=cache.tombstones.filter(t=>t.entityType==='card'&&!deckIds.has(porId.get(t.entityId)?.deckId));return {deckT,deckIds,loose,porId};}
// Una tarjeta suelta: de qué mazo es, pregunta y respuesta, con los botones debajo (Pedro, 16/12: no se leían en el móvil ni se veía la tarjeta)
function trashCarta(t,porId){const c=porId.get(t.entityId)||{};return `<div class="mk-trash-row mk-trash-carta"><span><small>${esc(String(c.deckPath||'Tarjeta').split('::').map(sinAlfa).pop())}</small><b>${esc(preguntaDe(c)||'Imagen')}</b><p>${esc(respuestaDe(c,'\n')||'Imagen')}</p></span><div class="mk-trash-btns"><button class="mk-secondary" data-action="restore-card" data-id="${esc(t.entityId)}">Recuperar</button><button class="mk-danger-quiet" data-action="purge-card" data-id="${esc(t.entityId)}">Eliminar</button></div></div>`;}
function trashHTML(){const {deckT,loose,porId}=trashGroups(),carta=t=>trashCarta(t,porId),f=flashFor('trash'),fl=f?`<p class="mk-done" data-flash>${esc(f)}</p>`:'';if(!deckT.length&&!loose.length)return f?`<section class="mk-trash" data-flash><h3>Papelera</h3><p class="mk-done">${esc(f)}</p></section>`:'';
  return `<section class="mk-trash"><h3>Papelera</h3>${deckT.map(t=>{const d=cache.decks.find(x=>x.id===t.entityId);const n=cache.cards.filter(c=>c.deckId===t.entityId&&c.deletedAt).length;return `<div class="mk-trash-row"><span><b>${esc(sinAlfa(d?.name||'Mazo'))}</b><small>${n===1?'1 tarjeta':n+' tarjetas'}</small></span><div class="mk-trash-btns"><button class="mk-secondary" data-action="restore-deck" data-id="${esc(t.entityId)}">Recuperar</button><button class="mk-danger-quiet" data-action="purge-deck" data-id="${esc(t.entityId)}">Eliminar</button></div></div>`;}).join('')}${loose.length>1?`<div class="mk-trash-row"><span><b>Tarjetas</b><small>${loose.length}</small></span><div class="mk-trash-btns"><button class="mk-secondary" data-action="restore-cards">Recuperar</button><button class="mk-danger-quiet" data-action="purge-cards">Eliminar</button></div></div><details class="mk-trash-lista"><summary>Verlas una a una</summary>${loose.slice(0,100).map(carta).join('')}</details>`:loose.map(carta).join('')}${deckT.length+(loose.length?1:0)>1?`<button class="mk-danger-quiet mk-trash-all" data-action="purge-all">Vaciar papelera</button>`:''}${fl}</section>`;}
// El mazo y sus submazos, también los que están en la papelera (por su mazo padre: los nombres completos pueden haber quedado antiguos).
function conSubmazos(id){const ids=new Set([id]);let n;do{n=ids.size;for(const x of cache.decks)if(ids.has(x.parentId))ids.add(x.id);}while(ids.size>n);return ids;}
async function restoreDeck(id){const d=cache.decks.find(x=>x.id===id),ids=conSubmazos(id);
  await coleccion.recuperar([...[...ids].map(x=>({entityType:'deck',id:x})),...cache.cards.filter(c=>ids.has(c.deckId)&&c.deletedAt).map(c=>({entityType:'card',id:c.id}))],{repintar:false});setFlash('trash',`«${sinAlfa(d?.name)||'Mazo'}» recuperado ✓`);renderView();}
async function restoreLooseCards(){const {loose}=trashGroups();await coleccion.recuperar(loose.map(t=>({entityType:'card',id:t.entityId})),{repintar:false});setFlash('trash',loose.length===1?'Tarjeta recuperada ✓':`${loose.length} tarjetas recuperadas ✓`);renderView();}

// Deshacer respuestas (Ctrl+Z o el botón ↶): devuelve la tarjeta, la tarea y el día a como estaban antes de responder.
let undoStack=[];
// El historial de deshacer y el mazo que se estaba estudiando sobreviven a una recarga de la página (misma pestaña).
const undoKey=()=>`mk-undo-${dbUser}`,studyKey2=()=>`mk-study-${dbUser}`;
const jsonOut=(k,v)=>v===Infinity?'__inf':v===-Infinity?'__-inf':v,jsonIn=(k,v)=>v==='__inf'?Infinity:v==='__-inf'?-Infinity:v;
// Se guarda después de pintar (o al salir de la página) y cada entrada se convierte a texto una sola vez: con 100 eran 1 MB por respuesta.
const undoTxt=new WeakMap(),undoJson=u=>{let t=undoTxt.get(u);if(!t)undoTxt.set(u,t=JSON.stringify(u,jsonOut));return t;};
let undoT=0;function saveUndo(){clearTimeout(undoT);undoT=setTimeout(guardaUndo,400);}
if(typeof addEventListener==='function')addEventListener('pagehide',()=>{if(undoT)guardaUndo();});
function guardaUndo(){clearTimeout(undoT);undoT=0;try{let s=undoStack;while(s.length){try{sessionStorage.setItem(undoKey(),'['+s.map(undoJson).join(',')+']');return;}catch(e){s=s.slice(Math.ceil(s.length/2));}}sessionStorage.removeItem(undoKey());}catch(e){}}
function loadUndo(){try{const v=JSON.parse(sessionStorage.getItem(undoKey())||'[]',jsonIn);undoStack=Array.isArray(v)?v:[];}catch(e){undoStack=[];}}
function rememberStudy(){try{view==='study'&&deckId?sessionStorage.setItem(studyKey2(),deckId):sessionStorage.removeItem(studyKey2());}catch(e){}}
// La tarjeta que se estudia, con el progreso guardado y el texto vigente (la copia de cache.cards puede ir por detrás en el progreso).
const tarjetaAlDia=async id=>vigente(await getOne(db,'cards',id))||cache.cards.find(c=>c.id===id)||null;
const apilaDeshacer=u=>{undoStack.push(u);if(undoStack.length>100)undoStack.shift();saveUndo();};
// Deshacer una edición, o varias hechas de una vez (u.entries): vuelve el contenido; el progreso no se toca. La versión del
// texto avanza también al deshacer: shownBack guarda por versión lo que ya ha pintado.
async function restoreEdit(u){const notas=new Map(),cartas=new Map(),ahora=new Map(cache.cards.map(c=>[c.id,c]));
  for(const x of u.entries||[u]){if(x.noteBefore)notas.set(x.noteBefore.id,{...x.noteBefore,revision:(x.noteBefore.revision||0)+2});for(const c of x.cardsBefore||[]){const n=ahora.get(c.id)||c;cartas.set(c.id,{...n,...pickContent(c),contentRevision:(n.contentRevision||0)+1});}}
  await coleccion.editar({cartas:[...cartas.values()],notas:[...notas.values()]});}
let deshaciendo=false,porDeshacer=0;   // los toques seguidos que llegan mientras se deshace una
async function undoLastAnswer(){if(deshaciendo){porDeshacer++;return;}if(busy)return;deshaciendo=true;try{do await deshaceUna();while(porDeshacer&&porDeshacer--);}finally{deshaciendo=false;porDeshacer=0;}}
async function deshaceUna(){let u=undoStack[undoStack.length-1];if(!u)return;
  if(u.type==='edit'){if(view!=='study'&&view!=='card')return;undoStack.pop();saveUndo();busy=true;try{await restoreEdit(u);if(currentCard)currentCard=await tarjetaAlDia(currentCard.id)||currentCard;busy=false;renderView();}catch(e){busy=false;undoStack.push(u);saveUndo();throw e;}return;}
  if(u.type==='edit-batch'){if(view!=='study'&&view!=='card')return;undoStack.pop();saveUndo();busy=true;try{await restoreEdit(u);if(currentCard)currentCard=await tarjetaAlDia(currentCard.id)||currentCard;busy=false;renderView();}catch(e){busy=false;undoStack.push(u);saveUndo();throw e;}return;}
  if(view!=='study'||!sesion.fila)return;if(u.sessionId!==sesion.fila.id){undoStack=undoStack.filter(x=>x.type==='edit');saveUndo();return;}undoStack.pop();saveUndo();busy=true;
  try{const vuelta=await sesion.deshacer(u);if(!vuelta){undoStack=undoStack.filter(x=>x.type==='edit');saveUndo();busy=false;renderView();toast('No se deshace: después la contestaste en otro dispositivo');return;}olvidaLarga();currentCard=vuelta;if(u.combo)Object.assign(combo,u.combo);revealed=false;editing=false;busy=false;renderView();sync?.schedule();
  }catch(e){busy=false;undoStack.push(u);saveUndo();throw e;}}

// El límite de nuevas que traen los mazos de Anki no se aplica (2/12): solo cuenta el que pongas tú en Monkey.
function migrateSettings(c){let toca=false;if(c.desiredRetention!=null&&c.desiredRetention!==.9){c.desiredRetention=.9;toca=true;}/* sin elegir retención (Pedro, 17/12) */if(!c.modeEffV1){c.modeEffV1=true;if(c.calendarMode!=='effective'&&c.calendarMode!=='strict'){c.calendarMode='effective';}toca=true;}if(!c.noCapV1){c.noCapV1=true;c.capacityTarget=Infinity;c.capacityAdaptive=Infinity;c.needsRebalance=true;toca=true;}if(c.globalNewLimit===20&&!c.newLimitV2&&c.loadPlan?.v!==3){c.globalNewLimit=null;c.newLimitV2=true;toca=true;}if(!c.strictV1){c.strictV1=true;c.calendarMode='strict';c.maxInterval=16;c.needsStrictCap=true;toca=true;}if(toca&&db)putOne(db,'settings',{key:'config',value:c}).catch(()=>{});return c;}
// Arrastrar un mazo encima de otro lo convierte en submazo (como en Anki). Soltarlo fuera de cualquier mazo lo saca al nivel principal.
// Ratón: basta con arrastrar. Táctil: mantener pulsado medio segundo y arrastrar.
let deckDrag=null,suppressClick=false;
function onDeckPointerDown(e){if(!deckDrag)quitarFantasmas();if(view!=='library'||e.button>0)return;const pz=e.target.closest('.mk-ext');if(pz){extDragStart(e,pz);return;}const row=e.target.closest('.mk-deck-row');if(!row||e.target.closest('.mk-more,.mk-expand,.mk-ext-panel'))return;const id=row.dataset.deck,touch=e.pointerType!=='mouse';
  const st={id,row,x:e.clientX,y:e.clientY,active:false,ghost:null,target:null,timer:null,pid:e.pointerId};deckDrag=st;
  // (12/12) Táctil: mantener pulsado solo «arma» el arrastre (vibra); la etiqueta que sigue al dedo sale al mover. Soltar sin mover es un
  // toque normal (abre el mazo). Antes, un toque algo largo empezaba un arrastre que se comía el toque y podía dejar la etiqueta flotando.
  if(touch)st.timer=setTimeout(()=>{if(deckDrag===st){st.armed=true;navigator.vibrate?.(15);}},450);
  const move=ev=>{if(ev.pointerId!==st.pid)return;const dx=ev.clientX-st.x,dy=ev.clientY-st.y;if(!st.active){if(touch){if(!st.armed){if(Math.hypot(dx,dy)>10){clearTimeout(st.timer);cleanup();}return;}if(Math.hypot(dx,dy)<6)return;}else if(Math.hypot(dx,dy)<6)return;startDeckDrag(st,ev.clientX,ev.clientY);}ev.preventDefault();moveDeckDrag(st,ev.clientX,ev.clientY);};
  const up=ev=>{if(ev.pointerId!==st.pid)return;clearTimeout(st.timer);const was=st.active;cleanup();if(was){suppressClick=true;setTimeout(()=>suppressClick=false,0);finishDeckDrag(st,ev.type==='pointercancel').catch(showError);}};
  const block=ev=>{if(st.active||st.armed)ev.preventDefault();};
  const cleanup=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);removeEventListener('touchmove',block);if(deckDrag===st)deckDrag=null;};
  addEventListener('pointermove',move,{passive:false});addEventListener('pointerup',up);addEventListener('pointercancel',up);addEventListener('touchmove',block,{passive:false});}
function quitarFantasmas(){for(const g of document.querySelectorAll('.mk-drag-ghost'))g.remove();}
function startDeckDrag(st,x,y){quitarFantasmas();st.active=true;st.row.classList.add('mk-dragging');const g=document.createElement('div');g.className='mk-drag-ghost';g.textContent=st.row.querySelector('.mk-deck-name')?.textContent||'';document.body.append(g);st.ghost=g;moveDeckDrag(st,x,y);}
function moveDeckDrag(st,x,y){st.ghost.style.transform=`translate(${x+12}px,${y+10}px)`;const el=document.elementFromPoint(x,y),row=el?.closest?.('.mk-deck-row');const banned=new Set([st.id,...collectDesc(st.id)]);
  root.querySelectorAll('.mk-drop-target').forEach(r=>r.classList.remove('mk-drop-target'));root.classList.remove('mk-drop-top');
  if(row&&root.contains(row)&&!banned.has(row.dataset.deck)){row.classList.add('mk-drop-target');st.target=row.dataset.deck;}
  else if(!row){st.target='';root.classList.add('mk-drop-top');}else st.target=null;}
async function finishDeckDrag(st,cancel){st.ghost?.remove();st.row.classList.remove('mk-dragging');root.querySelectorAll('.mk-drop-target').forEach(r=>r.classList.remove('mk-drop-target'));root.classList.remove('mk-drop-top');
  if(cancel||st.target==null)return;const d=cache.decks.find(x=>x.id===st.id);if(!d)return;const newParent=st.target||null;if((d.parentId||null)===newParent)return;
  const prev={parentId:d.parentId||null,order:d.order||0};await moveDeck(d,newParent);const parent=cache.decks.find(x=>x.id===newParent);
  void 0;}
async function moveDeck(d,parentId,order){if(!d)return;const siblings=cache.decks.filter(x=>(x.parentId||null)===(parentId||null)&&x.id!==d.id);d.parentId=parentId||null;d.order=order??(siblings.length?Math.max(...siblings.map(x=>x.order||0))+1:0);
  const names=new Map();const walk=n=>{for(const x of n){names.set(x.id,x.fullName);walk(x.children);}};walk(arbol.rehacer());
  const moved=[d.id,...collectDesc(d.id)],filas=[];for(const id of moved){const x=cache.decks.find(y=>y.id===id);if(!x)continue;x.fullName=names.get(id)||x.name;x.parts=x.fullName.split('::');filas.push(x);}
  if(parentId)expandedDecks.add(parentId);await coleccion.guardar('decks',filas);}
// Arrastrar la pieza de la extensión: hacia el mazo la enchufa, hacia fuera la desenchufa; un toque abre su lista.
function extDragStart(e,pz){const id=pz.dataset.id,ext=cache.decks.find(x=>x.id===id);if(!ext)return;const x0=e.clientX,y0=e.clientY;let dx=0,off=0,mov=false;try{pz.setPointerCapture(e.pointerId);}catch{}
  const mv=ev=>{dx=ev.clientX-x0;if(!mov&&Math.abs(dx)>5&&Math.abs(dx)>1.5*Math.abs(ev.clientY-y0))mov=true;if(mov){const lim=ext.extOn?[0,8]:[-8,0];pz.style.transition='none';off=Math.max(lim[0],Math.min(lim[1],dx));pz.style.setProperty('--hueco',`${(ext.extOn?0:8)+off}px`);const row=pz.closest('.mk-deck-row');row?.classList.toggle('ext-casi',!ext.extOn&&dx<-10);row?.classList.toggle('ext-casi-fuera',ext.extOn&&dx>24);}};
  // pointercancel = el navegador se queda el gesto para bajar por la página: nunca enchufa ni desenchufa (16/12).
  const up=ev=>{if(ev.type==='pointercancel'||!mov)dx=0;pz.removeEventListener('pointermove',mv);pz.removeEventListener('pointerup',up);pz.removeEventListener('pointercancel',up);const on=!ext.extOn&&dx<-10,offf=ext.extOn&&dx>24;if(!on&&!offf){pz.style.transition='';pz.style.removeProperty('--hueco');}pz.closest('.mk-deck-row')?.classList.remove('ext-casi','ext-casi-fuera');if(!mov)return;suppressClick=true;setTimeout(()=>{suppressClick=false;},0);// Se queda donde la sueltas: la pieza nueva sale desde ese punto y solo recorre lo que falte hasta su sitio (8 px de hueco).
  if(on){extDesde={id,px:Math.round(off+8)};enchufar(id,true).catch(showError);}else if(offf){extDesde={id,px:Math.round(off-8)};enchufar(id,false).catch(showError);}};
  pz.addEventListener('pointermove',mv);pz.addEventListener('pointerup',up);pz.addEventListener('pointercancel',up);}
function onDeckContext(e){if(view==='library'&&e.target.closest?.('.mk-deck-row'))e.preventDefault();}

// ---- Calendario semanal (2/12) ----
// Carga de cada día (tarjetas que ya vencen ese día) para repartir los repasos al programarlos.
function dueLoadMap(excludeId){const m={};for(const c of cache.cards){if(c.id===excludeId||c.deletedAt||c.suspended||c.phase==='new'||c.dueKind==='short'||!c.dueDay)continue;m[c.dueDay]=(m[c.dueDay]||0)+1;}return m;}
function schedConfig(excludeId){return {...cache.settings,dueLoad:dueLoadMap(excludeId)};}
function todayKey(){return localDayKey(Date.now(),cache.settings.timezone);}
// Reparte las fechas ya programadas (al empezar a usar el reparto y cada vez que cambias la jornada del sábado o el domingo).
// Tarjetas que vienen de Anki con intervalos largos (2/12): ninguna puede quedar a más de 16 días de estudio de su último repaso.
// Si Anki la tenía para dentro de 60 días, sale el día en que se cumplen 16 desde que la viste (hoy, si ya han pasado); el intervalo queda en 16 como máximo.
const MAX_GAP=16;
// Ninguna tarjeta programada puede quedar a más de «tope» días de su último repaso: de estudio en Monkey (16/12), de calendario en FSRS.
// Si se pasa (o cae en descanso), se adelanta al último día de estudio que cumpla el tope (hoy, si ya no hay otro).
async function capStrict(){const tz=cache.settings.timezone,week=cache.settings.week,today=todayKey(),tn=dayNumber(today),MAX=maxGap(),changes=[];
  for(const c of cache.cards){if(c.deletedAt||c.phase==='new'||c.dueKind!=='calendar'||!c.dueDay)continue;const longI=(c.nominalInterval||0)>MAX||(c.frozenInterval||0)>MAX;
    const cur=dayNumber(c.dueDay),last=c.lastAnsweredAt?dayNumber(localDayKey(c.lastAnsweredAt,tz)):tn-Math.max(0,(c.nominalInterval||0)-(cur-tn)),limit=Math.max(dayNumber(shiftEffective(keyFromDayNumber(last),MAX,week)),c.catchUp&&dayNumber(c.catchUp)>=cur?dayNumber(c.catchUp):0);
    let target=null;if(cur>tn&&(cur>limit||effectiveFactor(c.dueDay,week)<=0)){let d=Math.min(cur,limit);while(d>tn&&effectiveFactor(keyFromDayNumber(d),week)<=0)d--;target=keyFromDayNumber(Math.max(d,tn));}
    if(target||longI)changes.push([c,target,last]);}
  if(!changes.length)return 0;
  await coleccion.cambiarVarias('cards',changes.map(([c,target,last])=>{const x={};if(target){x.dueDay=target;x.dueAt=instantForDayStart(target,tz);x.dueGap=diasDeEstudio(keyFromDayNumber(last),target,week);}
    if((c.nominalInterval||0)>MAX)x.nominalInterval=MAX;if((c.frozenInterval||0)>MAX)x.frozenInterval=MAX;return [c,x];}),{repintar:false});await loadCache();await rebalanceAll().catch(e=>console.warn('[Monkey] reparto',e));sync?.schedule();return changes.length;}
async function capLongIntervals(){const tz=cache.settings.timezone,week=cache.settings.week,today=todayKey(),tn=dayNumber(today),changes=[];
  if(isStrict())return capStrict();
  for(const c of cache.cards){if(c.deletedAt||c.phase==='new')continue;const longI=(c.nominalInterval||0)>MAX_GAP||(c.frozenInterval||0)>MAX_GAP;
    let target=null;if(c.dueKind==='calendar'&&c.dueDay&&c.dueDay>today){
      const last=c.lastAnsweredAt?localDayKey(c.lastAnsweredAt,tz):null,elapsed=last?elapsedEffectiveDays(c.lastAnsweredAt,Date.now(),week,tz):Math.max(0,(c.nominalInterval||0)-(dayNumber(c.dueDay)-tn));
      const t=addEffectiveDays(today,Math.max(0,MAX_GAP-elapsed),week);if(c.dueDay>t)target=t;}
    if(target||longI)changes.push([c,target]);}
  if(!changes.length)return 0;
  await coleccion.cambiarVarias('cards',changes.map(([c,target])=>{const x={};if(target){x.dueDay=target;x.dueAt=instantForDayStart(target,tz);x.dueGap=MAX_GAP;}
    if((c.nominalInterval||0)>MAX_GAP)x.nominalInterval=MAX_GAP;if((c.frozenInterval||0)>MAX_GAP)x.frozenInterval=MAX_GAP;return [c,x];}),{repintar:false});await loadCache();await rebalanceAll().catch(e=>console.warn('[Monkey] reparto',e));sync?.schedule();return changes.length;}
const isStrict=()=>cache.settings.calendarMode==='strict'||cache.settings.scheduler==='fsrs',maxGap=()=>cache?.settings?topeDe(cache.settings):16;
async function rebalanceAll(){const tz=cache.settings.timezone,changes=rebalanceSchedule(cache.cards,todayKey(),cache.settings.week,{strict:isStrict(),estudio:true,max:maxGap(),timezone:tz});
  if(changes.length){const by=new Map(cache.cards.map(c=>[c.id,c]));await coleccion.cambiarVarias('cards',changes.filter(ch=>by.has(ch.id)).map(ch=>{const c=by.get(ch.id),dueAt=instantForDayStart(ch.dueDay,tz);
    return [c,{dueDay:ch.dueDay,dueAt,dueGap:!c.lastAnsweredAt?null:diasDeEstudio(localDayKey(c.lastAnsweredAt,tz),ch.dueDay,cache.settings.week)}];}),{repintar:false});}
  if(cache.settings.needsRebalance)await coleccion.ajustar({needsRebalance:false});if(changes.length)await loadCache();return changes.length;}
// «Estudiar hoy»: en un día de descanso, adelanta repasos que ya están casi maduros (≥ 85 % de su intervalo).
function extendRoom(){const f=effectiveFactor(todayKey(),cache.settings.week);return Math.max(0,Math.round((1-f-(sesion.fila?.extended||0))*100)/100);}
// Qué se añade: repasos casi maduros (los más maduros primero) y, como en un día normal, nuevas según tu límite.
// share = parte de lo que queda por ampliar hoy (descanso: media = la mitad, entera = todo; sábado a media: completar = todo).
function extendPlan(amount){const scope=sesion.ambito.size?currentDeckCardsFor(deckId):cache.cards,today=todayKey(),inSession=new Set(sesion.tareas.map(t=>t.cardId));
  const room=extendRoom(),share=room>0?Math.min(1,amount/room):0;if(!share)return {pend:sesion.extras,nuevas:[],adelanto:[]};
  const ripe=safeAdvanceCandidates(scope,today,{timezone:cache.settings.timezone,excludeIds:[...inSession],semana:cache.settings.week});
  const nuevas=deHoy.nuevasAlAmpliar(scope,amount,room,cache.cards.filter(c=>c.phase==='new'&&inSession.has(c.id)));
  // Primero lo que ya tocaba y está sin terminar. Adelantar repasos (verdes) va aparte: juntos en un botón, salían verdes sin pedirlas (Pedro, 27/12).
  return {pend:sesion.extras,nuevas,adelanto:ripe.slice(0,Math.ceil(ripe.length*share))};}
function extendHTML(){const room=extendRoom();if(room<=0||!sesion.fila)return '';const {pend,nuevas,adelanto}=extendPlan(room),p=pend.length,n=nuevas.length;
  const boton=(texto,x)=>`<button class="mk-secondary" data-action="extend-day" data-amount="${room}"${x}>${texto}</button>`,
    hoy=[p&&`${p} pendiente${p===1?'':'s'}`,n&&`${n} nueva${n===1?'':'s'}`].filter(Boolean).join(' + '),
    btns=(hoy?boton(`Estudiar hoy · ${hoy}`,''):'')+(adelanto.length?boton(`Adelantar repasos · ${adelanto.length}`,' data-adelanto="1"'):'');
  return btns?`<div class="mk-extend">${btns}</div>`:'<p class="mk-muted">Ahora mismo no hay repasos que se puedan adelantar sin perjudicar el aprendizaje.</p>';}
async function extendDay(amount,adelantar){if(!sesion.fila||!(amount>0))return;const P=extendPlan(amount),cand=adelantar?P.adelanto:[...P.pend,...P.nuevas];if(!cand.length){toast('No hay repasos que adelantar ahora mismo');return;}
  await sesion.ampliar(cand,amount);await nextTask();renderView();if(currentCard)attachFrameBridge();}

// ---- Sincronización entre dispositivos (ver sync.js) ----
let sync=null,syncWait=null,syncState='off',syncTries=0;
function remoteDailySum(v){const out={};for(const [k,x] of Object.entries(v||{})){const day=k.split('|')[0];out[day]=(out[day]||0)+(Number(x?.r)||0);}return out;}
// Firebase arranca a la vez que la web: se espera a que esté lista (y a que hayas entrado con tu nombre y PIN).
function startSyncWhenReady(){clearTimeout(syncWait);if(sync||!root)return;if(alumno())return setSyncState('off');const ctx=window.MonkeyContext?.()||{};
  // Si Monkey se abrió antes de saber quién eres (base «local») y ahora ya se sabe, se vuelve a abrir con tus datos.
  if(ctx.pid&&dbUser&&dbUser!==scopedUser(ctx)){const t=root;mount(t).catch(showError);return;}
  if(!ctx.fs||!ctx.db||!ctx.pid||(dbUser&&dbUser!==scopedUser(ctx))){setSyncState(ctx.pid?'waiting':'off');syncWait=setTimeout(startSyncWhenReady,syncTries++<120?5000:60000);return;}
  (async()=>{await mazosAlDia.fondo?.catch(()=>{});if(!root||sync)return;const deviceId=(await getOne(db,'meta','deviceId'))?.value||'device';if(abriendo)await abriendo.catch(()=>{});   // si ya se ha tocado «Estudiar», primero la tarjeta: sincronizar a la vez la retrasaba hasta 2 s (22/12)
    // 23/12: todos en la nube de Cloudflare (desde el 18/12, solo la cuenta de Pedro). Si no responde, se reintenta: nunca se vuelve a Firestore.
    const nube=nubeDe(ctx);
    sync=createSync({...suya(db),ctx:nube?{...ctx,nube}:ctx,deviceId,reload:loadCache,onStatus:setSyncState,onRemote:onRemoteChanges});await sync.start();if(nube)historial.then(()=>cuadraHoy()).catch(e=>console.warn('[Monkey] comprobación con la nube:',e));})().catch(e=>{console.warn('[Monkey] sincronización:',e);setSyncState('error');}).then(()=>mazosAlDia.va?.catch(()=>{})).then(()=>mazosAlDia.alDia()).catch(e=>console.warn('[Monkey] mazos de la plataforma:',e));}
// Si tras sincronizar la nube tiene tarjetas estudiadas que aquí salen como nuevas (como el aviso de Anki cuando no cuadra), se pregunta.
async function siNoCuadra(x){const n=x?.faltan||0;if(!n||!sync)return;
  const pick=await sheet({title:'Este dispositivo y la nube no cuadran',text:`En la nube hay ${n===1?'1 tarjeta estudiada':n+' tarjetas estudiadas'} que aquí ${n===1?'sale':'salen'} como ${n===1?'nueva':'nuevas'}.`,
    options:[{label:'Recuperar de la nube',value:'nube',primary:true},{label:'Dejar lo de aquí',value:'aqui'}]});
  if(pick?.value==='nube'){const k=await sync.recuperar();await loadCache();renderView();toast(k===1?'1 tarjeta recuperada':k+' tarjetas recuperadas');}else if(pick?.value==='aqui')sync.dejarAqui();}
// Una vez al día, con la nube de Cloudflare: la comprobación completa (lee la foto entera, ~1 fila por tarjeta estudiada).
async function cuadraHoy(){const k='mk-cuadra-'+(dbUser||'');let hoy=todayKey();try{if(localStorage.getItem(k)===hoy)return;}catch{}
  const x=await sync.resync();/* si ha traído algo, onRemoteChanges ya lo ha puesto en memoria */try{localStorage.setItem(k,hoy);}catch{}await siNoCuadra(x);}
// Comprobar colección (19/12, como «Comprobar base de datos» de Anki): las tarjetas con menos progreso que su historial se rehacen con él,
// por la Colección (así se guardan y se envían a los demás dispositivos). Reglas en monkey/comprobar.js.
async function comprobarColeccion(){await historial;const otros=(await getOne(db,'settings','syncHistorial'))?.value||{};
  const L=Comprobar.atrasadas(cache.cards.filter(c=>!esDemo(c)),Comprobar.historial(cache.reviews,otros),cache.settings),n=L.length;   // la demo es un simulacro: no se comprueba
  if(!n){toast('Todo en orden: ninguna tarjeta tiene menos progreso que su historial');return;}
  const pick=await sheet({title:'Comprobar colección',text:`${n===1?'1 tarjeta tiene':n+' tarjetas tienen'} menos progreso que su historial de respuestas. Se ${n===1?'puede':'pueden'} rehacer con ese historial; las fechas que movió el reparto no se recuperan.`,
    options:[{label:'Arreglar',value:'ok',primary:true},{label:'Ahora no',value:'no'}]});
  if(pick?.value!=='ok')return;await coleccion.cambiarVarias('cards',L,{repintar:false});await loadCache();renderView();toast(n===1?'1 tarjeta arreglada':n+' tarjetas arregladas');}
// Sincronización completa (19/12, como la de Anki): elegir a mano quién manda cuando algo no cuadra. Con confirmación, porque afecta a todos.
async function sincronizacionCompleta(){if(!sync){toast('La sincronización aún no está conectada');return;}
  const pick=await sheet({title:'Sincronización completa',text:'Para cuando este dispositivo y los demás no cuadran. Lo estudiado con la misma última respuesta nunca se pierde.',
    options:[{label:'Subir lo de este dispositivo',value:'subir'},{label:'Bajar lo de la nube',value:'bajar'},{label:'Cancelar',value:'no',quiet:true}]});
  const v=pick?.value;if(v!=='subir'&&v!=='bajar')return;
  const ok=await sheet({title:v==='subir'?'¿Subir lo de este dispositivo?':'¿Bajar lo de la nube?',text:v==='subir'?'Lo de la nube y lo de tus otros dispositivos pasa a ser lo de este.':'Lo de este dispositivo pasa a ser lo de la nube.',
    options:[{label:v==='subir'?'Subir':'Bajar',value:'si',primary:true},{label:'Cancelar',value:'no',quiet:true}]});
  if(ok?.value!=='si')return;setSyncState('syncing');try{await sync.completa(v);await loadCache();renderView();setSyncState('ok');toast(v==='subir'?'Subido: lo de este dispositivo está en la nube':'Bajado: este dispositivo tiene lo de la nube');}
  catch(e){setSyncState('error');throw e;}}
window.MonkeySyncNow=()=>sync?.flushNow();
// Pestaña «Monkey» pulsada estando ya en Monkey: a la biblioteca. Si estás editando, primero pregunta.
async function goHome(){if(!root)return;{const sw=$('.mk-sheet-wrap',root);if(sw)closeSheetEsc(sw);}if(view==='library'){if(extOpen){extOpen=null;renderView();}else if(bloque){bloque=0;renderView();}return;}
  const leave=()=>{if(isFs())toggleFullscreen(false);editing=false;editingHtml=false;editingCard=null;editingNewCard=false;draft=null;goLibrary();};
  if(view==='editor'||((view==='study'||view==='card')&&editing)){const inline=view!=='editor';
    const r=await sheet({title:'¿Salir de la edición?',options:[{label:'Guardar',value:'save',primary:true},{label:'Salir sin guardar',value:'discard',danger:true},{label:'Seguir editando',value:null,quiet:true}]});
    if(!r?.value||!root)return;if(r.value==='save'){if(draft&&!inline){await guardarBorrador();return;}await saveNoteEditor(inline);}else await discardEditorMedia().catch(()=>{});leave();return;}
  leave();}
window.MonkeyHome=()=>{goHome().catch(showError);};
function setSyncState(st,err){if(st==='error'&&/permission|denied|insufficient/i.test(String(err?.code||err?.message||'')))st='denied';syncState=st;if(root)root.dataset.sync=st;const el=$('#mk-sync-state',root);if(el)el.textContent=syncStateText();puntoAjustes();if(st==='ok')avanzaCarga(.6);else if(st!=='syncing'&&st!=='waiting')acabaCarga();if(st==='ok')estrenarMazos().catch(e=>console.warn('[Monkey] estreno:',e));}
// Punto ámbar en Ajustes si no se sincroniza o faltan mazos por subir a Drive; el motivo, dentro, en «Sincronización y copias».
function puntoAjustes(){if(!root)return;const mal=syncState==='error'||syncState==='denied',pend=root.dataset.drivePend==='1',t='Ajustes'+(mal?': no se está sincronizando':pend?': faltan mazos por subir a Google Drive':'');root.dataset.aviso=mal||pend?'1':'';
  for(const b of document.querySelectorAll('.mk-secs [data-id=settings],.mk-lat [data-sec=settings]'))b.setAttribute('aria-label',t);const sub=$('.mk-sync-sub',root);if(sub)sub.textContent=syncCorto();}
function syncCorto(){return {ok:root?.dataset.drivePend==='1'?'Faltan mazos por subir a Google Drive':'Al día',syncing:'Sincronizando…',waiting:'Conectando…',error:'Sin conexión: se guarda en este dispositivo',denied:'Aún no está activada',off:'Sin activar: entra con tu nombre y PIN'}[syncState]||'';}
function syncStateText(){return {ok:'Sincronizado',syncing:'Sincronizando…',error:'Sin conexión: se enviará en cuanto vuelva',denied:'La sincronización aún no está activada en el servidor',waiting:'Conectando…',off:'Entra con tu nombre y PIN para sincronizar'}[syncState]||'';}
function syncInfoHTML(){return `<div class="mk-sc-estado"><span class="mk-sync-dot"></span><span class="mk-sc-tx"><b id="mk-sync-state">${syncStateText()}</b><small id="mk-sync-stats"></small></span><button class="mk-sc-ahora" data-action="resync">Sincronizar</button></div>`;}
// ---- Google Drive (2/12): los .apkg importados y las imágenes añadidas aquí viajan solos a tus otros dispositivos ----
// Cada archivo se sube una vez a la carpeta oculta de la app en tu Drive; su id viaja por la sincronización (f:…) y los demás dispositivos lo descargan e importan.
let driveBusy=false,driveMsg='';
const saveDriveFiles=()=>putOne(db,'settings',{key:'driveFiles',value:cache.driveFiles}),saveDriveLocal=()=>putOne(db,'settings',{key:'driveLocal',value:cache.driveLocal});
function drivePending(){const L=cache.driveLocal||{applied:{},out:{},rm:{}},F=cache.driveFiles||{};
  return {down:Object.entries(F).filter(([k,v])=>v&&v.id&&!v.del&&!L.applied[k]&&!(v.k==='a'&&cache.plataforma?.has(v.src)))/* los de la plataforma llegan solos */.sort((a,b)=>(a[1].t||0)-(b[1].t||0)),up:Object.keys(L.out||{}).filter(k=>F[k]&&!F[k].del&&!F[k].id),rm:Object.keys(L.rm||{})};}
// Pide el permiso de Google dentro del clic, si va a hacer falta (el navegador solo deja abrir la ventana de Google en un clic).
function drivePrime(){if(drive.configured()&&drive.isOn()&&!drive.hasToken())drive.requestToken().then(()=>driveWork()).catch(()=>{});}
function driveFail(e){console.warn('[Monkey] Google Drive:',e);if(e?.code==='no-token'){if(view==='library')renderView();return;}toast(e?.message||'No se ha podido sincronizar con Google Drive');if(view==='library')renderView();}
function driveNote(msg){driveMsg=msg;const el=root&&$('#mk-drive-note',root);if(el)el.textContent=msg||'Sincronizando con Google Drive…';else if(msg&&view==='library')renderView();}
async function driveQueueApkg(file,analysis,choice,mode){if(!drive.configured())return;const bytes=new Uint8Array(await file.arrayBuffer()),key='a:'+(await sha256hex(bytes)).slice(0,40),cur=cache.driveFiles[key];
  cache.driveLocal.applied[key]=1;
  if(cur?.id&&!cur.del&&choice?.replaceEdited&&!cur.re){cur.re=1;await saveDriveFiles();}
  if(!(cur?.id&&!cur.del)){cache.driveFiles[key]={k:'a',name:file.name,src:analysis.sourceKey,tg:choice?.target||'',mode,size:bytes.length,...(choice?.replaceEdited?{re:1}:{})};await putOne(db,'settings',{key:'driveBlob:'+key,value:new Blob([bytes],{type:'application/octet-stream'})});cache.driveLocal.out[key]=1;await saveDriveFiles();}
  await saveDriveLocal();if(view==='library')renderView();await driveWork().catch(driveFail);}
async function driveQueueMedia(ids){if(!drive.configured())return;for(const id of ids){const m=await getOne(db,'media',id);if(!m)continue;const key='m:'+id;if(cache.driveFiles[key]?.id)continue;cache.driveFiles[key]={...cache.driveFiles[key],k:'m',name:m.name,mime:m.mime,col:m.collectionId||'manual',sha:m.sha256||'',size:m.size||0};cache.driveLocal.applied[key]=1;cache.driveLocal.out[key]=1;}
  await saveDriveFiles();await saveDriveLocal();await driveWork().catch(driveFail);}
// Al eliminar para siempre un mazo importado, su archivo se borra también del Drive (y ningún dispositivo nuevo lo volverá a traer).
async function driveForget(cols){if(!cols.length||!cache.driveFiles)return;let n=0;for(const [k,f] of Object.entries(cache.driveFiles))if(f.k==='a'&&!f.del&&cols.includes(f.src)){if(f.id)cache.driveLocal.rm[k]=f.id;delete cache.driveLocal.out[k];await deleteOne(db,'settings','driveBlob:'+k).catch(()=>{});cache.driveFiles[k]={k:'a',name:f.name,src:f.src,del:1,t:Date.now()};n++;}
  if(!n)return;await saveDriveFiles();await saveDriveLocal();sync?.schedule();driveWork().catch(driveFail);}
async function driveReplay(file,f){await withProfileLock(db,'maintenance',async()=>{const ac=new AbortController(),analysis=await analyzeAnkiFileInWorker(file,{signal:ac.signal,timezone:cache.settings.timezone,onProgress:()=>{}});
  if(f.tg)retargetAnalysis(analysis,f.tg);await stageAndActivateImport(db,analysis,{mode:f.mode||'merge',signal:ac.signal,onProgress:()=>{},replaceEdited:!!f.re});await revisarAlAbrir(db,analysis.sourceKey);});}
async function driveWork(){if(alumno())return;if(!drive.configured()||!drive.isOn()||!drive.hasToken()||driveBusy||importState||!db)return;const {down,up,rm}=drivePending();if(!down.length&&!up.length&&!rm.length)return;
  driveBusy=true;let uploaded=0,decks=0,media=0;
  try{
    for(const k of rm){await drive.remove(cache.driveLocal.rm[k]);delete cache.driveLocal.rm[k];await saveDriveLocal();}
    for(const k of up){const f=cache.driveFiles[k];driveNote(f.k==='a'?`Subiendo «${sinAlfa(f.name)}» a tu Google Drive…`:'Subiendo imágenes a tu Google Drive…');
      const blob=f.k==='a'?(await getOne(db,'settings','driveBlob:'+k))?.value:await getMedia(db,k.slice(2)).catch(()=>null);
      if(!blob){delete cache.driveLocal.out[k];delete cache.driveFiles[k];await saveDriveFiles();await saveDriveLocal();continue;}
      const id=await drive.upload(blob,{name:f.k==='a'?`mazo-${k.slice(2,14)}-${f.name}`:`media-${f.name}`,props:{k:f.k}});
      cache.driveFiles[k]={...f,id,t:Date.now()};delete cache.driveLocal.out[k];await saveDriveFiles();await saveDriveLocal();if(f.k==='a')await deleteOne(db,'settings','driveBlob:'+k).catch(()=>{});uploaded++;}
    if(uploaded)sync?.schedule();
    for(const [k,f] of down){driveNote(f.k==='a'?`Trayendo «${sinAlfa(String(f.name||'mazo').replace(/\.(apkg|colpkg)$/i,''))}» de tu Google Drive…`:'Trayendo imágenes de tu Google Drive…');const blob=await drive.download(f.id);
      if(f.k==='a'){await driveReplay(new File([blob],f.name||'mazo.apkg'),f);decks++;}
      else{const id=k.slice(2);if(!(await getOne(db,'media',id))){const mime=f.mime||blob.type||'application/octet-stream';await putMedia(db,{id,blob:new Blob([blob],{type:mime}),mime,name:f.name,sha256:f.sha||'',collectionId:f.col||'manual'});}media++;}
      cache.driveLocal.applied[k]=1;await saveDriveLocal();}
    if(decks){await loadCache();arbol.rehacer();await sync?.applyPending().catch(e=>console.warn('[Monkey]',e));await loadCache();await capLongIntervals().catch(e=>console.warn('[Monkey] tope 16 días',e));}
    if(decks||media)await loadCache();
  }finally{driveBusy=false;driveMsg='';}
  if(decks||media){if(view==='study'){renderView();if(currentCard)attachFrameBridge();}else if(view==='library')renderView();}else if(view==='library')renderView();
  if(decks)toast(decks===1?'Mazo traído de tu Google Drive, con tu progreso':`${decks} mazos traídos de tu Google Drive, con tu progreso`);
  const p=drivePending();if(p.down.length||p.up.length||p.rm.length)setTimeout(()=>driveWork().catch(driveFail),1000);}
const tengoMazo=f=>cache.cards.some(c=>c.collectionId===f.src&&!c.deletedAt);
function driveLista(){const n=f=>String(f.name||'mazo').replace(/\.(apkg|colpkg)$/i,'').replace(/ \(\d+\)$/,'').replace(/ α$/,''),L=[...new Set(drivePending().down.filter(([,f])=>f.k==='a'&&!tengoMazo(f)).map(([,f])=>n(f)))].sort((a,b)=>a.localeCompare(b,'es'));
  return sheet({title:'No están en este dispositivo',text:L.join('\n'),options:[{label:'Cerrar',value:null,quiet:true}]});}
async function driveCopiasNo(){for(const [k,f] of drivePending().down)if(f.k==='a'&&tengoMazo(f))cache.driveLocal.applied[k]=1;await saveDriveLocal();renderView();}
// Sin Drive conectado no se pide conectarlo aquí: está en Ajustes, con lo que falte por traer (Pedro, 24/12: «no quiero que esté ahí todo el rato»).
function driveNoticeHTML(){if(root)root.dataset.drivePend='';if(!drive.configured())return '';if(driveBusy)return `<p class="mk-notice mk-drive-notice" id="mk-drive-note">${esc(driveMsg||'Sincronizando con Google Drive…')}</p>`;
  const {down,up}=drivePending(),btn=label=>`<button class="mk-secondary" data-action="drive-sync">${label}</button>`,nm=f=>`«${esc(sinAlfa(String(f.name||'mazo').replace(/\.(apkg|colpkg)$/i,'')))}»`;
  if(down.length&&drive.isOn()){const mz=down.filter(([,f])=>f.k==='a'),sin=mz.filter(([,f])=>!tengoMazo(f)),a=[...new Set((sin.length?sin:mz).map(([,f])=>nm(f)))],n=down.length;   // con varios mazos, solo cuántos: la lista entera llenaba la pantalla
    // Otra copia de un mazo que ya está aquí (importado a mano en los dos sitios, o una versión anterior) no es un mazo que falte.
    if(down.every(([,f])=>f.k==='a'&&tengoMazo(f)))return `<p class="mk-erratas mk-drive"><span><b>${a.length===1?a[0]:a.length+' mazos'}</b> que ya tienes, también en tu Drive</span><button data-action="drive-sync">Traer</button><button class="x" data-action="drive-copias-no" aria-label="No hace falta: cerrar el aviso">×</button></p>`;
    const what=a.length?`${a.length===1?`<b>${a[0]}</b>`:`<button class="mk-cuales" data-action="drive-lista" title="Ver cuáles son"><b>${a.length} mazos</b></button>`} en otro dispositivo`:`<b>${n===1?'1 imagen':n+' imágenes'}</b> en otro dispositivo`;
    return `<p class="mk-erratas mk-drive"><span>${what}</span><button data-action="drive-sync">Traer aquí</button></p>`;}
  if(up.length&&!(drive.isOn()&&drive.hasToken())){if(root)root.dataset.drivePend='1';return '';const a=up.map(k=>cache.driveFiles[k]).filter(f=>f.k==='a');
    return `<div class="mk-notice mk-drive-notice"><span>${a.length?`${[...new Set(a.map(nm))].join(', ')} aún no está en tu Google Drive`:'Hay imágenes nuevas que aún no están en tu Google Drive'}: tus otros dispositivos no lo tienen.</span>${btn(drive.isOn()?'Subir ahora':'Conectar Google Drive')}</div>`;}
  return '';}
function driveSettingsHTML(){if(!drive.configured())return '';const on=drive.isOn(),falta=on?[]:drivePending().down.map(([,f])=>f).filter(f=>f.k!=='a'||!tengoMazo(f)),mz=falta.filter(f=>f.k==='a').length,im=falta.length-mz,
  hay=[mz?`${mz} ${mz===1?'mazo':'mazos'}`:'',im?`${im} ${im===1?'imagen':'imágenes'}`:''].filter(Boolean).join(' y ');
  return `<div class="mk-sc-grupo">${filaSC(on?'drive-off':'drive-sync',ICON.cloudOk,'Google Drive',on?'Los mazos que importes pasan solos a tus otros dispositivos':hay?`Tienes allí ${hay} que aquí no están`:'Para que los mazos que importes pasen solos a tus otros dispositivos (misma cuenta en todos)',on?'Desconectar':'Conectar')}</div>`;}
// Cambios llegados de otro dispositivo: recargar y ajustar la lista de hoy (lo ya respondido allí sale de la lista; lo que vence entra).
// Si solo cambian unas tarjetas, se leen esas: mientras se relee la colección entera, guardar una respuesta espera (22/12). Devuelve false si hay que releer todo.
async function traerCambiadas(r){if(r.decks||r.notes||r.settings||r.files||r.touched.size>300)return false;const d=db,ids=[...r.touched],filas=await Promise.all(ids.map(id=>getOne(d,'cards',id))),en=new Map(cache.cards.map((c,i)=>[c.id,i]));
  if(d!==db||filas.some((f,i)=>{const c=cache.cards[en.get(ids[i])];return !f||!c||!!f.deletedAt!==!!c.deletedAt||(f.movedDeckId||null)!==(c.movedDeckId||null);}))return false;
  const L=[...cache.cards];for(const f of filas){const i=en.get(f.id),c=L[i];L[i]={...vigente(f),deckId:c.deckId,deckPath:c.deckPath,deckName:c.deckName};}cache.cards=L;return true;}
async function onRemoteChanges(r){if(!await traerCambiadas(r)){await loadCache();await migrarPlan();}if(r.files){driveWork().catch(driveFail);if(view==='library')renderView();}if(!arbol.raices.length||view==='library')arbol.rehacer();await sesion.conciliar(r.touched);
  // Con la respuesta ya a la vista no se cambia la tarjeta delante de quien la lee: al calificarla se verá que ya estaba hecha y se pasa a la siguiente.
  if(view==='study'){if(!currentCard||(r.touched.has(currentCard.id)&&(!revealed||mirando&&!busy))){await nextTask();renderView();if(currentCard)attachFrameBridge();}}
  else if(view==='library'||view==='settings'||view==='statistics'||view==='transfer')renderView();
  if(view==='study')scheduleWaitingRefresh().catch(()=>{});}   // conciliar ha cambiado la lista de hoy: se relee ya, para no esperarla al responder
if(typeof document!=='undefined'&&!window.__mkSyncHide){window.__mkSyncHide=1;const hide=()=>{if(document.visibilityState==='hidden'){empaquetarYa();const s=sync;s?.flushNow().finally(()=>{if(document.visibilityState==='hidden')s?.pause?.();});}else{alVolver(sync?.resume?.());tocaMazos();}};document.addEventListener('visibilitychange',hide);addEventListener('pagehide',()=>sync?.flushNow());addEventListener('online',()=>{sync?.mirar(0);});}

function newAwareCounts(){if(sesion===teatro)return teatro.cuentas();const ids=sesion.ambito.size?sesion.ambito:new Set(cache.decks.map(d=>d.id)),c=deHoy.cuentas(ids,null,null,true);for(const t of sesion.tareas)if(t.status==='pending'&&t.kind==='advanced')c.review++;return c;}
async function dailyCleanup(){const last=(await getOne(db,'settings','cleanupDay'))?.value;const today=todayKey();if(last===today)return;await pruneOperations(db);await deleteOne(db,'settings','spellLimpias');/* restos del corrector, quitado el 23/12 */await putOne(db,'settings',{key:'cleanupDay',value:today});}

// ---- Edición directa sobre la tarjeta (2/12) ----
// Con el lápiz, cada campo de la nota se vuelve editable en la propia tarjeta: pulsas donde quieras, escribes y Ctrl+Enter guarda.
let editingHtml=false;const mediaBack=new Map();
const EDIT_CSS='#mk-fmt{position:fixed;z-index:99;display:flex;gap:4px;padding:5px;border-radius:10px;background:#262626;border:1px solid rgba(255,255,255,.14);box-shadow:0 6px 20px rgba(0,0,0,.45)}#mk-fmt button{font:700 15px system-ui,sans-serif;min-width:34px;height:32px;border:0;border-radius:7px;background:#333;cursor:pointer}#mk-fmt button:last-child{color:#ddd;font-weight:400}mk-f{cursor:text;border-radius:3px;outline:none;transition:background .15s}mk-f:hover{background:rgba(143,203,203,.08)}mk-f:focus{background:rgba(143,203,203,.16);outline:none;caret-color:#8fcbcb}mk-f:empty{display:inline-block;min-width:7em}mk-f:empty::before{content:attr(data-ph);opacity:.42;pointer-events:none}.cloze[data-cloze]::after{content:attr(data-cloze);font-size:.6em;vertical-align:super;margin-left:1px;opacity:.65;font-weight:400}';
const EDIT_BRIDGE=nonce=>`<script nonce="${nonce}">(()=>{let fs=[];const orig=new Map();const MU=new Map(),MT=new Map();const medios=m=>{for(const k in (m||{})){if(!MU.has(k)){const u=URL.createObjectURL(m[k]);MU.set(k,u);MT.set(u,k);}}const falta=new Set();for(const el of document.querySelectorAll('[src^="monkey-media:"],[poster^="monkey-media:"]')){for(const a of ['src','poster']){const v=el.getAttribute(a);if(!v||v.indexOf('monkey-media:')!==0)continue;const u=MU.get(v);if(u){el.setAttribute(a,u);if(el.tagName==='SOURCE'&&el.parentElement&&el.parentElement.load)el.parentElement.load();}else falta.add(v);}}return [...falta];};const pide=()=>{const f=medios({});if(f.length)parent.postMessage({monkeyNeedMedia:f},'*');};const vuelta=h=>{for(const [u,k] of MT)if(h.indexOf(u)>=0)h=h.split(u).join(k);return h;};if(document.readyState==='loading')addEventListener('DOMContentLoaded',pide);else pide();addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.monkeyMedia&&!e.data.monkeyRender)medios(e.data.monkeyMedia);});const init=()=>{fs=[...document.querySelectorAll('mk-f')];fs.forEach(f=>{f.contentEditable='true';f.spellcheck=true;orig.set(f,f.innerHTML);});};if(document.readyState==='loading')addEventListener('DOMContentLoaded',init);else init();let ti=0;const send=()=>{clearTimeout(ti);parent.postMessage({monkeyFields:Object.fromEntries(fs.map(f=>[f.dataset.f,vuelta(f.innerHTML)]))},'*');};addEventListener('input',()=>{clearTimeout(ti);ti=setTimeout(send,120);},true);addEventListener('focusout',send,true);let lr=null;document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&!s.isCollapsed){const a=s.getRangeAt(0),n=a.commonAncestorContainer,el=n.nodeType===1?n:n.parentElement;if(el&&el.closest('mk-f'))lr=a.cloneRange();}});const cloze=modo=>{const s=getSelection();const r=s.rangeCount&&!s.isCollapsed?s.getRangeAt(0):lr;if(!r||r.collapsed)return;const n=r.commonAncestorContainer,el=n.nodeType===1?n:n.parentElement,host=el&&el.closest('mk-f');if(!host)return;host.focus();s.removeAllRanges();s.addRange(r);const ns=[...document.querySelectorAll('span.cloze[data-cloze]')].map(x=>+x.dataset.cloze||0),mx=ns.length?Math.max.apply(null,ns):0,num=modo==='mismo'?Math.max(1,mx):mx+1;const d=document.createElement('div');d.append(r.cloneContents());document.execCommand('insertHTML',false,'<span class="cloze" data-cloze="'+num+'">'+d.innerHTML+'</span>');lr=null;send();};addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.monkeyCloze)cloze(e.data.monkeyCloze);});addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(e.key==='C'||e.key==='c')){e.preventDefault();cloze(e.altKey?'mismo':'nuevo');}},true);setTimeout(()=>{if(fs.length&&!fs.some(f=>f.textContent.trim()||f.querySelector('img')))fs[0].focus();},120);
const collect=()=>{const out={},changed={};for(const f of fs){const k=f.dataset.f,v=vuelta(f.innerHTML);if(v!==vuelta(orig.get(f)||'')){out[k]=v;changed[k]=1;}}return out;};
addEventListener('keydown',e=>{if(!e.isTrusted)return;const mk=e.ctrlKey||e.metaKey,lk=(e.key||'').toLowerCase();if(mk&&!e.shiftKey&&!e.altKey&&(lk==='u'||lk==='b'||lk==='i')){e.preventDefault();document.execCommand('styleWithCSS',false,false);document.execCommand(lk==='u'?'underline':lk==='b'?'bold':'italic');return;}if(mk&&e.key==='Enter'){e.preventDefault();parent.postMessage({monkeyEdit:'save',fields:collect()},'*');}else if(e.key==='Escape'){e.preventDefault();esc();}},true);const esc=()=>parent.postMessage({monkeyEdit:Object.keys(collect()).length?'dirty':'cancel'},'*');addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.monkeyEscape)esc();});
const FC=[['rgb(255, 255, 127)','amarillo'],['rgb(170, 255, 255)','azul'],['rgb(255, 170, 255)','morado']];const bar=document.createElement('div');bar.id='mk-fmt';FC.forEach(([c,n])=>{const b=document.createElement('button');b.type='button';b.textContent='N';b.title='Negrita en '+n;b.style.color=c;b.dataset.c=c;bar.append(b);});const x=document.createElement('button');x.type='button';x.textContent='Aa';x.title='Quitar negrita y color';x.dataset.c='';bar.append(x);${fmtRango.toString()};const fmt=c=>fmtRango(c,'mk-f');bar.addEventListener('pointerdown',e=>e.preventDefault());bar.addEventListener('mousedown',e=>e.preventDefault());bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;fmt(b.dataset.c);place();});const place=()=>{const s=getSelection();const a=s.rangeCount&&!s.isCollapsed?s.getRangeAt(0):null;const inF=a&&(a.commonAncestorContainer.nodeType===1?a.commonAncestorContainer:a.commonAncestorContainer.parentElement)?.closest('mk-f');if(!inF){bar.remove();return;}if(!bar.isConnected)document.body.append(bar);const r=a.getBoundingClientRect();const top=r.top>52?r.top-46:r.bottom+8;bar.style.top=top+'px';bar.style.left=Math.max(6,Math.min(innerWidth-bar.offsetWidth-6,r.left+r.width/2-bar.offsetWidth/2))+'px';};document.addEventListener('selectionchange',place);let pr=null;addEventListener('paste',e=>{const it=[...(e.clipboardData&&e.clipboardData.items||[])].find(i=>i.kind==='file'&&String(i.type).indexOf('image/')===0);if(it){e.preventDefault();const s=getSelection();pr=s.rangeCount?s.getRangeAt(0).cloneRange():null;it.getAsFile().arrayBuffer().then(b=>parent.postMessage({monkeyPasteImage:b},'*',[b]));return;}const t=e.clipboardData?.getData('text/plain');if(t==null)return;e.preventDefault();document.execCommand('insertText',false,t);},true);addEventListener('message',e=>{if(e.source!==parent||!e.data||!e.data.monkeyInsertImage)return;const s=getSelection(),sc=pr&&pr.startContainer,host=sc&&(sc.nodeType===1?sc:sc.parentElement).closest('mk-f');if(host)host.focus();if(pr){s.removeAllRanges();s.addRange(pr);}const html='<img src="'+e.data.monkeyInsertImage+'" alt="">';if(!document.execCommand('insertHTML',false,html)&&host)host.insertAdjacentHTML('beforeend',html);pr=null;});(${setupImgResize.toString()})(document,'mk-f img');
addEventListener('message',e=>{if(e.source!==parent||!e.data)return;if(e.data.monkeyRender){const r=e.data.monkeyRender,st=document.querySelectorAll('style');r.styles.forEach((t,i)=>{if(st[i]&&st[i].textContent!==t)st[i].textContent=t;});document.body.className=r.cls;document.body.innerHTML=r.body;if(e.data.monkeyMedia)medios(e.data.monkeyMedia);pide();scrollTo(0,0);orig.clear();init();}if(e.data.monkeyCollect)parent.postMessage({monkeyEdit:'save',fields:collect()},'*');if(typeof e.data.monkeyScroll==='number')scrollBy({top:e.data.monkeyScroll,behavior:'smooth'});});})();<\/script>`;
// Delantera y reverso con cada campo envuelto en <mk-f data-f="Campo">. Las notas cloze se editan con el editor de HTML.
function editableSides(card){if(!card)return null;const note=noteForCard(card),fields=note.fields||{};if(!Object.keys(fields).length)return null;
  if(esTipoMonkey(note.modelId)){if(TIPOS[note.modelId].io)return null;const names=mkNames(card),ord=Number(card.ordinal)||0,mark=(k,v)=>`<mk-f data-f="${esc(k)}" data-ph="${esc(ayudaCampo(k))}">${v}</mk-f>`;
    return {front:mapMediaRefs(pintarEditable(note.modelId,fields,ord,'q',mark),names),back:mapMediaRefs(pintarEditable(note.modelId,fields,ord,'a',mark),names),css:pintar(note.modelId,{},0).css};}let tpl=findCardTemplate(card,note,cache.templates);
  // Preguntas anidadas (cloze, 3/12): también se editan en la tarjeta. Cada hueco se enseña revelado como
  // <span class="cloze" data-cloze="N"> y al guardar vuelve a {{cN::…}}. La oclusión de imagen sigue en el editor de campos.
  const cloze=tpl&&Number(tpl.modelType)===1;if(cloze&&Object.values(fields).some(v=>/image-occlusion:/i.test(v||'')))return null;
  const toSpans=v=>String(v??'').replace(/\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/gis,(m,n,t,h)=>`<span class="cloze" data-cloze="${n}"${h?` data-hint="${esc(h)}"`:''}>${t}</span>`);
  const marked=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,`<mk-f data-f="${esc(k)}">${cloze?toSpans(v):(v??'')}</mk-f>`]));
  if(cloze)tpl={...tpl,qfmt:String(tpl.qfmt||'').replace(/\{\{cloze:([^}]+)\}\}/g,'{{$1}}'),afmt:String(tpl.afmt||'').replace(/\{\{cloze:([^}]+)\}\}/g,'{{$1}}')};
  const names=cache.media.filter(m=>!m.collectionId||!card.collectionId||m.collectionId===card.collectionId).map(m=>m.name).filter(Boolean);
  if(tpl){const front=replaceFields(tpl.qfmt||'{{Front}}',marked,'',(Number(card.ordinal)||0),false),back=replaceFields(tpl.afmt||'{{Back}}',marked,front,(Number(card.ordinal)||0),true);
    if(!front.includes('<mk-f')&&!back.includes('<mk-f'))return null;return {front:mapMediaRefs(front,names),back:mapMediaRefs(back,names),css:mapMediaRefs(tpl.css||card.css||'',names)};}
  return {front:mapMediaRefs(marked.Front||'',names),back:mapMediaRefs(`${marked.Front||''}<hr id="answer">${marked.Back||''}`,names),css:card.css||''};}
function inlineEditBarHTML(no='cancel-inline',si='inline-save',esc='<span>Esc</span>',intro='<span>Ctrl+Enter</span>'){return `<div class="mk-inline-bar mk-ratings"><button type="button" class="mk-rate" data-action="${no}"><b>Cancelar</b>${esc}</button><button type="button" class="mk-rate good" data-action="${si}"><b>Guardar</b>${intro}</button></div>`;}
function askFrameSave(){const f=$('.mk-content-frame',root);f?.contentWindow?.postMessage({monkeyCollect:1},'*');}
function unhydrate(html){let out=String(html);for(const [url,token] of mediaBack)if(out.includes(url))out=out.split(url).join(token);return out.replace(/monkey-media:([^"'\s)>]+)/g,(m,n)=>{try{return decodeURIComponent(n);}catch{return n;}});}
// Huecos editados en la tarjeta (<span data-cloze="N">) → {{cN::texto}} (o {{cN::texto::pista}}).
function reCloze(html){if(!/data-cloze=/.test(html||''))return html;const d=new DOMParser().parseFromString(`<div id="r">${html}</div>`,'text/html'),r=d.getElementById('r');
  for(const el of [...r.querySelectorAll('span[data-cloze]')].reverse()){const n=el.getAttribute('data-cloze'),h=el.getAttribute('data-hint');const inner=el.innerHTML;
    if(!inner.replace(/<[^>]*>|&nbsp;|\s/g,'')){el.remove();continue;}el.outerHTML=`{{c${n}::${inner}${h?'::'+h:''}}}`;}
  return r.innerHTML;}
// Esc en modo edición (3/12): sin cambios sale; con cambios avisa en el botón y un segundo Esc sale sin guardar.
let escArmed=0;
function editEscape(){if(escArmed&&Date.now()-escArmed<3000){escArmed=0;editing=false;editingHtml=false;discardEditorMedia().catch(()=>{});renderView();return;}
  const f=[...root.querySelectorAll('.mk-content-frame[data-kind=ed]')].pop();if(f)f.contentWindow?.postMessage({monkeyEscape:1},'*');else{editing=false;renderView();}}
async function onInlineEdit(d){if(!editing)return;if(d.monkeyEdit==='cancel'){escArmed=0;editing=false;editingHtml=false;discardEditorMedia().catch(()=>{});renderView();return;}
  if(d.monkeyEdit==='dirty'){if(escArmed&&Date.now()-escArmed<3000){escArmed=0;editing=false;editingHtml=false;discardEditorMedia().catch(()=>{});renderView();return;}escArmed=Date.now();flashBtn('[data-action=inline-save]','Esc otra vez: salir sin guardar',3000);return;}
  if(d.monkeyEdit==='save'){const fields=Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,reCloze(unhydrate(v)).replace(/<br>$/,'')]));if(!Object.keys(fields).length){editing=false;renderView();void 0;return;}
    try{await saveNoteEditor(true,fields);void 0;}catch(e){showError(e);}}}
// Al deshacer una edición se recupera solo el contenido (el progreso de estudio se queda como esté).
// La fila de «cards» guarda el progreso y una copia del texto del día en que se estudió por primera vez: tras importar una versión
// nueva, ese texto está viejo. El que vale es el de cache.cards, ya mezclado con la importación (16/12: salía la tarjeta antigua al
// deshacer y al volver a los 15 minutos).
function vigente(fila){const c=fila&&cache.cards.find(x=>x.id===fila.id);return c?{...fila,...pickContent(c),templateId:c.templateId,cardType:c.cardType}:fila;}
function pickContent(c){const o={};for(const k of ['frontHtml','backHtml','css','fields','tags','localContentOverride','contentRevision','templateName','noteType'])if(k in c)o[k]=c[k];return o;}

// ---- Pantalla completa (2/12): botón arriba a la derecha o tecla F; se sale con Esc, con el botón o con «‹». ----
const FS_ICON={on:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  off:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'};
function isFs(){return !!root&&(document.fullscreenElement===root||document.webkitFullscreenElement===root||root.dataset.fs==='1');}
// En el móvil, estudiando ya no se ve la cabecera ni la barra: la pantalla completa solo aporta si esconde la barra del navegador.
// Con la app instalada o sin esa función (iPhone) no cambia nada, así que no se ofrece (4.9, 16/12).
const fsCabe=()=>isFs()||!matchMedia('(pointer:coarse)').matches||!matchMedia('(display-mode:standalone)').matches&&!navigator.standalone&&!!(root?.requestFullscreen||root?.webkitRequestFullscreen);
function fsButton(){const on=isFs();if(!fsCabe())return '';return `<button class="mk-icon mk-fs-btn" data-action="fullscreen" aria-label="${on?'Salir de pantalla completa (Esc)':'Pantalla completa (F)'}" title="${on?'Salir de pantalla completa (Esc)':'Pantalla completa (F)'}">${on?FS_ICON.off:FS_ICON.on}</button>`;}
const studyBack=()=>volverHTML('library','Volver a los mazos');
// Pantalla completa que sobrevive a cambiar de app en el móvil: el navegador la quita al salir; Monkey la mantiene
// ocupando toda la ventana y, al primer toque al volver, la vuelve a pedir de verdad.
let fsWanted=false,fsResumePending=false,hiddenAt=0;
function fsResume(){if(!fsResumePending||!root||root.dataset.fs!=='1')return;const req=root.requestFullscreen||root.webkitRequestFullscreen;if(!req)return;fsResumePending=false;
  Promise.resolve(req.call(root,{navigationUI:'hide'})).then(()=>{delete root.dataset.fs;document.documentElement.classList.remove('mk-fs-lock');}).catch(()=>{});}
async function toggleFullscreen(want){if(!root)return;const on=isFs(),go=want??!on;if(go===on)return;fsWanted=go;fsResumePending=false;
  // En el ordenador y en el móvil se pide la pantalla completa real del navegador. En Android/Chrome
  // oculta barras y pestañas; si el navegador no la permite (iPhone), se usa una capa que ocupa toda la ventana.
  // Esc se reserva para Monkey ANTES de entrar: así Chrome enseña su aviso una sola vez al pulsar F y no vuelve a salir al editar; Esc lo gestiona
  // Monkey (editando deshace la edición; estudiando, sale) y mantener pulsado Esc sigue sacando, como en Chrome.
  if(go){const req=root.requestFullscreen||root.webkitRequestFullscreen;let ok=false;
    if(req){try{if(navigator.keyboard?.lock){await navigator.keyboard.lock(['Escape']);escLocked=true;}}catch{escLocked=false;}
      try{await req.call(root,{navigationUI:'hide'});ok=true;}catch{if(escLocked){try{navigator.keyboard.unlock();}catch{}escLocked=false;}}}
    if(!ok){root.dataset.fs='1';document.documentElement.classList.add('mk-fs-lock');}}   // iPhone y navegadores sin pantalla completa: ocupa toda la ventana
  else{if(root.dataset.fs==='1'){delete root.dataset.fs;document.documentElement.classList.remove('mk-fs-lock');}else{const ex=document.exitFullscreen||document.webkitExitFullscreen;try{await ex?.call(document);}catch{}}if(escLocked){try{navigator.keyboard?.unlock?.();}catch{}escLocked=false;}}
  renderView();}
if(typeof document!=='undefined'&&!window.__mkFsEv){window.__mkFsEv=1;
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=Date.now();});
  document.addEventListener('pointerdown',()=>fsResume(),true);
  const onFs=()=>{const real=document.fullscreenElement===root||document.webkitFullscreenElement===root;
    if(!real&&fsWanted&&root&&root.dataset.fs!=='1'){const check=()=>{if(document.hidden||Date.now()-hiddenAt<1500){root.dataset.fs='1';document.documentElement.classList.add('mk-fs-lock');fsResumePending=true;}else fsWanted=false;if(root&&(view==='study'||view==='card'))renderView();};
      if(document.hidden)check();else setTimeout(check,500);return;}
    if(root&&(view==='study'||view==='card'))renderView();};document.addEventListener('fullscreenchange',onFs);document.addEventListener('webkitfullscreenchange',onFs);}
async function paintSyncStats(){const el=$('#mk-sync-stats',root);if(!el||!sync)return;const st=await sync.stats(),t=x=>x?new Date(x).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}):'—';
  el.textContent=`${st.progress.toLocaleString('es-ES')} tarjetas · enviado ${t(st.lastSent)} · recibido ${t(st.lastRecv)}${st.pending?` · ${st.pending.toLocaleString('es-ES')} esperan su mazo`:''}`;}
// Si importas un mazo que antes habías borrado (aquí o en otro dispositivo), vuelve: importar es pedirlo de nuevo.
// Las tarjetas recuperan su progreso anterior; las nuevas del archivo entran como nuevas.
async function restoreImported(generation){if(!generation)return;const genIds=new Set((await getAll(db,'generationCards')).filter(r=>r.generation===generation).map(r=>r.id));const cards=cache.cards.filter(c=>genIds.has(c.id)&&c.deletedAt),gd=new Set(cache.decks.filter(d=>d.generation===generation).map(d=>d.id));
  const used=new Set(cache.cards.filter(c=>genIds.has(c.id)).map(c=>c.deckId)),decks=[];for(const id of used){let d=cache.decks.find(x=>x.id===id);const seen=new Set();while(d&&!seen.has(d.id)){seen.add(d.id);if(d.deletedAt)decks.push(d);d=d.parentId?cache.decks.find(x=>x.id===d.parentId):null;}}
  for(const d of cache.decks)if(gd.has(d.id)&&d.deletedAt&&!decks.includes(d)&&used.has(d.id))decks.push(d);
  if(!cards.length&&!decks.length)return;const items=[...decks.map(d=>({entityType:'deck',id:d.id})),...cards.map(c=>({entityType:'card',id:c.id}))];await undoDeleteMany(db,items);
  // Por si alguna no tenía su registro de borrado: se quita la marca directamente.
  await loadCache();const left=[...cache.cards.filter(c=>genIds.has(c.id)&&c.deletedAt).map(c=>['cards',c]),...cache.decks.filter(d=>decks.some(x=>x.id===d.id)&&d.deletedAt).map(d=>['decks',d])];
  // deletedAt null (no ausente): así anula también la marca que pueda traer la importación. Por la Colección: se marca y se envía.
  if(left.length){for(const st of ['decks','cards'])await coleccion.cambiarVarias(st,left.filter(x=>x[0]===st).map(([,x])=>[x,{deletedAt:null}]),{repintar:false});await loadCache();}
  arbol.rehacer();sync?.schedule();}
// Menú «+» (Crear mazo / Crear tarjeta): se abre y se cierra con el mismo botón, con Esc o pulsando fuera.
// Barra de formato al seleccionar texto en el editor: negrita + amarillo / azul / morado, o quitar negrita y color.
// Colores y marcado exactos de las tarjetas de Pedro en Anki (3/12): <b> + <span style="color: rgb(255, 255, 127);"> (azul 170,255,255; morado 255,170,255).
// Negrita de color / quitar formato sobre la selección, sin execCommand (10/12: con la primera palabra de un campo a veces
// la sacaba de su línea o no hacía nada). Se usa igual en el editor completo (.mk-rich) y en la edición sobre la tarjeta (mk-f).
function fmtRango(c,hostSel){const esF=n=>n&&n.nodeType===1&&(/^(B|STRONG|FONT)$/.test(n.tagName)||(n.tagName==='SPAN'&&/color/i.test(n.getAttribute('style')||'')));
  const s=getSelection();if(!s.rangeCount||s.isCollapsed)return false;const r=s.getRangeAt(0),el=x=>x.nodeType===1?x:x.parentElement;
  const host=el(r.commonAncestorContainer)?.closest(hostSel);if(!host)return false;
  const vacio=n=>!n.textContent&&!(n.querySelector&&n.querySelector('img,br,video,audio'));
  const frag=r.extractContents();frag.querySelectorAll('b,strong,font,span').forEach(x=>{if(esF(x))x.replaceWith(...x.childNodes);});
  let nodo;if(c){nodo=document.createElement('span');nodo.setAttribute('style','color: '+c+';');const b=document.createElement('b');b.append(frag);nodo.append(b);}else{nodo=document.createElement('mk-tmp');nodo.append(frag);}
  r.insertNode(nodo);
  for(let p=nodo.parentNode;p&&p!==host&&esF(p);p=nodo.parentNode){const tras=p.cloneNode(false);while(nodo.nextSibling)tras.append(nodo.nextSibling);p.after(nodo);nodo.after(tras);if(vacio(tras))tras.remove();if(vacio(p))p.remove();}
  let a=nodo,z=nodo;if(!c){a=nodo.firstChild;z=nodo.lastChild;nodo.replaceWith(...nodo.childNodes);}
  host.querySelectorAll('b,strong,font,span').forEach(x=>{if(esF(x)&&vacio(x))x.remove();});host.normalize();
  if(a&&a.isConnected&&z&&z.isConnected){const nr=document.createRange();nr.setStartBefore(a);nr.setEndAfter(z);s.removeAllRanges();s.addRange(nr);}
  host.dispatchEvent(new Event('input',{bubbles:true}));return true;}
const FMT_COLORS=[['rgb(255, 255, 127)','amarillo'],['rgb(170, 255, 255)','azul'],['rgb(255, 170, 255)','morado']];let fmtBar=null;
function fmtApply(c){fmtRango(c,'.mk-rich');}
function fmtPlace(){if(!root)return;const s=getSelection(),r=s.rangeCount&&!s.isCollapsed?s.getRangeAt(0):null,el=r&&(r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer:r.commonAncestorContainer.parentElement),ed=el?.closest?.('.mk-rich');
  if(!ed||!root.contains(ed)||ed.getAttribute('contenteditable')!=='true'){fmtBar?.remove();return;}
  if(!fmtBar){fmtBar=document.createElement('div');fmtBar.className='mk-fmt';fmtBar.innerHTML=FMT_COLORS.map(([c,n])=>`<button type="button" data-c="${c}" title="Negrita en ${n}" style="color:${c}">N</button>`).join('')+'<button type="button" data-c="" title="Quitar negrita y color">Aa</button>';
    const keep=e=>e.preventDefault();fmtBar.addEventListener('pointerdown',keep);fmtBar.addEventListener('mousedown',keep);fmtBar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;fmtApply(b.dataset.c);fmtPlace();});}
  if(!fmtBar.isConnected)document.body.append(fmtBar);const rc=r.getBoundingClientRect(),top=rc.top>52?rc.top-46:rc.bottom+8;fmtBar.style.top=top+'px';fmtBar.style.left=Math.max(6,Math.min(innerWidth-fmtBar.offsetWidth-6,rc.left+rc.width/2-fmtBar.offsetWidth/2))+'px';}
if(typeof document!=='undefined'&&!window.__mkFmtEv){window.__mkFmtEv=1;document.addEventListener('selectionchange',()=>fmtPlace());}

// ---- Eliminar para siempre desde la Papelera (2/12) ----
// Borra del todo las tarjetas (también su historial de respuestas) y los mazos; no se puede deshacer.
async function purgeFromTrash(kind,id){const {deckT,loose}=trashGroups();let deckIds=new Set(),cardIds=new Set(),label='';
  const addDeck=did=>{for(const x of conSubmazos(did))if(x===did||cache.decks.find(y=>y.id===x)?.deletedAt)deckIds.add(x);};
  if(kind==='deck'){addDeck(id);label=`«${sinAlfa(cache.decks.find(x=>x.id===id)?.name)||'Mazo'}»`;}
  if(kind==='card'){cardIds.add(id);label='esta tarjeta';}
  if(kind==='cards'||kind==='all'){for(const t of loose)cardIds.add(t.entityId);label=label||(loose.length===1?'1 tarjeta':`${loose.length} tarjetas`);}
  if(kind==='all'){for(const t of deckT)addDeck(t.entityId);label='todo lo que hay en la papelera';}
  for(const c of cache.cards)if(deckIds.has(c.deckId)&&c.deletedAt)cardIds.add(c.id);
  const n=cardIds.size,ok=await sheet({title:'Eliminar para siempre',text:`Se eliminará ${label}${n?` (${n===1?'1 tarjeta':n.toLocaleString('es-ES')+' tarjetas'} con su progreso${Object.values(cache.driveFiles).some(f=>f.tj&&!f.del&&cardIds.has(f.tj))?' y sus imágenes añadidas':''})`:''}. No se podrá recuperar.`,options:[{label:'Mantén pulsado para eliminar',value:'ok',danger:true,mantener:true},{label:'Cancelar',value:null,quiet:true}]});
  if(ok?.value!=='ok')return;
  // Primero se envía que está borrada: si no, otro dispositivo la devolvería. Sin red, Firestore espera para siempre: 4 s como mucho.
  if(sync)await Promise.race([sync.flushNow(),new Promise(r=>setTimeout(r,4000))]);
  await purgeEntities(deckIds,cardIds);await loadCache();arbol.rehacer();setFlash('trash',kind==='all'?'Papelera vaciada ✓':'Eliminado para siempre ✓');renderView();}
async function purgeEntities(deckIds,cardIds){
  for(const [key,f] of Object.entries(cache.driveFiles))if(f.tj&&!f.del&&cardIds.has(f.tj))await borraMia(key);   // la foto añadida a la tarjeta, también en Drive
  const purgedCols=new Set([...cache.cards.filter(c=>cardIds.has(c.id)).map(c=>c.collectionId),...cache.decks.filter(d=>deckIds.has(d.id)).map(d=>d.collectionId)].filter(Boolean)),aliveCols=new Set(cache.cards.filter(c=>!cardIds.has(c.id)).map(c=>c.collectionId));
  const noteIds=new Set();for(const c of cache.cards)if(cardIds.has(c.id)&&c.noteId)noteIds.add(c.noteId);for(const c of cache.cards)if(!cardIds.has(c.id)&&c.noteId)noteIds.delete(c.noteId);   // notas que se quedan sin tarjetas
  const gen={generationCards:cardIds,generationDecks:deckIds,generationNotes:noteIds},genKeys={};
  for(const [st,ids] of Object.entries(gen)){if(!ids.size)continue;genKeys[st]=(await getAll(db,st)).filter(r=>ids.has(r.id)).map(r=>r.key);}
  const reviews=cardIds.size?(await getAll(db,'reviews')).filter(r=>cardIds.has(r.cardId)).map(r=>r.id):[];
  const stores=['cards','decks','notes','tombstones','reviews','tasks','generationCards','generationDecks','generationNotes'],tx=db.transaction(stores,'readwrite');
  for(const id of cardIds){tx.objectStore('cards').delete(id);tx.objectStore('tombstones').delete('card:'+id);}
  for(const id of deckIds){tx.objectStore('decks').delete(id);tx.objectStore('tombstones').delete('deck:'+id);}
  for(const id of noteIds){tx.objectStore('notes').delete(id);tx.objectStore('tombstones').delete('note:'+id);}
  for(const id of reviews)tx.objectStore('reviews').delete(id);
  for(const [st,keys] of Object.entries(genKeys))for(const k of keys)tx.objectStore(st).delete(k);
  const ts=tx.objectStore('tasks').getAll();ts.onsuccess=()=>{for(const t of ts.result)if(cardIds.has(t.cardId))tx.objectStore('tasks').delete(t.id);};
  await txDone(tx);
  await sync?.forget([...[...cardIds].map(i=>'c:'+i),...[...deckIds].map(i=>'d:'+i),...[...noteIds].map(i=>'n:'+i)]);
  await driveForget([...purgedCols].filter(c=>!aliveCols.has(c))).catch(e=>console.warn('[Monkey] Drive',e));}
// Paso a «solo cuentan los días de estudio» (2/12): las fechas ya programadas se alargan saltando los días de descanso que tenían dentro.
async function recountEffective(){if(isStrict())return coleccion.ajustar({needsRecount:false});const tz=cache.settings.timezone,week=cache.settings.week,today=todayKey(),changes=[];
  for(const c of cache.cards){if(c.deletedAt||c.phase==='new'||c.dueKind!=='calendar'||!c.dueDay||!c.lastAnsweredAt||c.dueDay<=today)continue;const last=localDayKey(c.lastAnsweredAt,tz),gap=Number.isFinite(c.dueGap)&&c.dueGap>0?c.dueGap:Math.max(1,dayNumber(c.dueDay)-dayNumber(last));
    const due=addEffectiveDays(last,gap,week);if(due!==c.dueDay)changes.push([c,due,gap]);}
  if(changes.length)await coleccion.cambiarVarias('cards',changes.map(([c,due,gap])=>[c,{dueDay:due,dueAt:instantForDayStart(due,tz),dueGap:gap}]),{repintar:false});
  await coleccion.ajustar({needsRecount:false,needsRebalance:true});await loadCache();}

// ---- Motivación, en limpio (2/12): racha de aciertos, progreso de los repasos de hoy, resumen del día, racha de días y dominio ----
// Una tarjeta está «dominada» cuando ya va por el tope que elija la persona (16 días de fábrica).
const dominada=()=>maxGap();
let combo={n:0,best:0,day:''},prevCombo=null,lastMilestone=0;
function comboDay(){const d=todayKey();if(combo.day!==d){let saved=null;try{saved=JSON.parse(localStorage.getItem('mk-combo')||'null');}catch{}combo=saved?.day===d?saved:{n:0,best:0,day:d};}return combo;}
// Racha de tarjetas respondidas seguidas (cuenta cualquier respuesta, también «Otra vez»); se corta tras 10 min sin responder.
function noteAnswer(grade,r){const c=comboDay();prevCombo={...c};const now=Date.now();if(c.t&&now-c.t>10*6e4)c.n=0;c.t=now;c.n++;if(c.n>c.best)c.best=c.n;try{localStorage.setItem('mk-combo',JSON.stringify(c));}catch{}
  const hito=c.n>0&&c.n%50===0;if(hito)flashAt=Date.now();   // cada 50 respondidas seguidas, siempre igual
  
}   // los estímulos van por tarjetas respondidas, no por aciertos (2/12)
let pendingFlash=null,flashAt=0;   // el destello dura 1,5 s aunque la pantalla se vuelva a pintar entretanto
function comboHTML(){const c=comboDay();if(c.n<3)return '<span class="mk-combo" aria-hidden="true"></span>';const hit=Date.now()-flashAt<1500;return `<span class="mk-combo${hit?' hit':''}" title="Tarjetas respondidas seguidas, sin parar más de 10 min (mejor de hoy: ${c.best})">${c.n} seguidas</span>`;}
// Se llama en cada pantalla: primero se descarta por la hora (barato); calcular el día de todo el historial tardaba 0,2 s con 20.000 respuestas.
function todayReviews(scope){const day=todayKey(),tz=cache.settings.timezone,now=Date.now();return cache.reviews.filter(r=>{const t=Number(r.answeredAt)||0;return Math.abs(now-t)<26*36e5&&localDayKey(t,tz)===day&&(!scope||scope.has(cache.cards.find(c=>c.id===r.cardId)?.deckId));});}
// Barra fina del trabajo de hoy: lo hecho (también las nuevas) frente a lo hecho + rojas y verdes pendientes. Hitos al 25, 50, 75 y 100 %.
// Tres barras, una por grupo (azul nuevas, roja aprendizaje, verde repaso): cada una se llena con lo respondido hoy de ese grupo
// frente a lo respondido + lo que queda pendiente de ese grupo. Si una azul pasa a roja, la roja crece en pendientes y baja un poco.
const GROUP_OF={new:'new',learning:'learning',relearning:'learning',review:'review'},GROUP_NAME={new:'Azules',learning:'Rojas',review:'Verdes'};
// (3/12) Al terminar un bloque (rojas, verdes o azules) su barra se queda llena un momento y una franja de luz la recorre de
// izquierda a derecha, como una barra de experiencia; luego pasa a la del bloque siguiente. Sin texto.
let lastBarGroup='',celebrate=null,celebrateAt=0,celebrateTimer=0,finishedGroup=null;const CELEBRATE_MS=1900;
// Las barras son del submazo de la tarjeta que tienes delante (no del total de mazos que estés estudiando).
// Barra de progreso de la sesión (3/12): avanza con las tarjetas TERMINADAS por hoy del grupo de la tarjeta actual, en todo
// lo que estás estudiando (los mismos números de arriba). Una tarjeta cuenta cuando ya no está en ese grupo para hoy (una
// azul empezada, una roja o verde que no vuelve hoy): pulsar «Otra vez» en una roja no la hace avanzar. Encima, el mazo de la tarjeta que se ve (si estudias un mazo con submazos).
function finishBar(){const h=progressHTML(newAwareCounts());return finishedGroup?h:'';}
function progressHTML(counts){const scope=sesion.ambito.size?sesion.ambito:null,day=todayKey(),tz=cache.settings.timezone;
  const first=new Map(),done=sesion===teatro?teatro.hechas():{new:0,learning:0,review:0};
  if(sesion!==teatro)for(const r of todayReviews(scope).sort((a,b)=>(a.answeredAt||0)-(b.answeredAt||0)))if(!first.has(r.cardId))first.set(r.cardId,r.fromGroup||GROUP_OF[r.fromPhase]||'review');
  if(first.size)for(const c of cache.cards){const g=first.get(c.id);if(!g)continue;const k=classifyCard(c,day);const due=!k||k==='new'?null:c.dueKind==='short'?(c.dueAt?localDayKey(c.dueAt,tz):day):c.dueDay;if(k===g&&due&&due<=day)continue;done[g]++;}
  const cg=curGroup(),now=Date.now();
  // Se dispara una sola vez por bloque (lastBarGroup pasa a cg, también a '' al acabar el mazo: antes, en la pantalla final, cada
  // repintado volvía a lanzar el relleno). Al acabar el mazo la barra se queda llena y brillando suave mientras sigas ahí.
  if(lastBarGroup&&lastBarGroup!==cg&&!(counts?.[lastBarGroup])&&done[lastBarGroup]>0){celebrate=lastBarGroup;celebrateAt=now;if(!cg)finishedGroup=celebrate;clearTimeout(celebrateTimer);celebrateTimer=setTimeout(()=>{celebrate=null;if(view==='study'&&currentCard)updateSessionCounters();},CELEBRATE_MS);}
  lastBarGroup=cg;if(cg)finishedGroup=null;
  const dg=celebrate&&now-celebrateAt<CELEBRATE_MS?celebrate:!cg&&finishedGroup?finishedGroup:null;
  if(dg)return `<div class="mk-progress"><div class="mk-pbar g-${dg} done${!cg?' keep':''}" style="--d:${-(now-celebrateAt)}ms" title="${GROUP_NAME[dg]}: terminadas"><i style="width:100%"></i></div></div>`;
  // Lo hecho hoy, del color de la tarjeta que tienes delante; detrás, en gris, lo que queda (Pedro, 22/12).
  const queda=['new','learning','review'].map(g=>[g,counts?.[g]||0]).filter(x=>x[1]),hecho=done.new+done.learning+done.review;
  return `<div class="mk-progress" role="img" aria-label="${hecho} terminadas hoy; quedan ${queda.map(([g,n])=>n+' '+GROUP_NAME[g].toLowerCase()).join(', ')||'0'}"><i class="g-${cg}" style="flex-grow:${hecho}"></i><i style="flex-grow:${queda.reduce((a,x)=>a+x[1],0)}"></i></div>`;}
function dayNumbers(){const rs=todayReviews(null),n=rs.length+(cache.remoteDaily?.[todayKey()]||0),ok=rs.filter(r=>r.grade==='good').length;/* Difícil también cuenta como fallo en el % de aciertos (8/12) */let t=0;const ts=rs.map(r=>Number(r.answeredAt)).sort((a,b)=>a-b);for(let i=1;i<ts.length;i++){const g=ts[i]-ts[i-1];if(g<5*60e3)t+=g;}
  const dom=rs.filter(r=>(r.intervalMs||0)>=dominada()*DAY_MS&&r.fromPhase!=='new').length;return {n,ok:rs.length?Math.round(100*ok/rs.length):0,min:Math.round(t/60e3),dom};}
// De lo respondido en otro dispositivo solo llega cuántas son: con eso, el % y los minutos de aquí engañarían (Pedro, 16/12: «357 tarjetas, 11 %, 0 min»).
const diaDicho=k=>dayNumber(k)===dayNumber(todayKey())+1?'mañana':'el '+new Date(k+'T12:00:00Z').toLocaleDateString('es-ES',{weekday:'long',timeZone:'UTC'});
// Las que tocan hoy y no han salido: cuántas, para cuándo se quedan, por qué, y un botón para hacerlas ya (Pedro, 24/12).
function extrasHTML(){const L=sesion.extras,n=L.length;if(!n)return '';const hoy=todayKey(),sig=shiftEffective(hoy,1,cache.settings.week),techo=deHoy.esperan(),her=deHoy.hermanas(),porTecho=!!techo&&L.every(c=>techo.has(c.id)),mas=!!techo&&n===100;   // con techo se ofrecen de 100 en 100 (sesion.js)
  const cuando=porTecho?'otro día':diaDicho(sig),por=porTecho?`Pasan de tu techo de ${cache.settings.techoDia} al día`:L.every(c=>her.has(c.id))?'Hoy ya has visto su pareja':'';
  return `<div class="mk-quedan"><div><b>${mas?'Quedan más':n===1?'Queda 1':`Quedan ${n}`} para ${cuando}</b>${por?`<span>${por}</span>`:''}</div><button class="mk-secondary" data-action="study-extra">${mas?'Hacer 100':n===1?'Hacerla':'Hacerlas'} ahora</button></div>`;}
function daySummaryHTML(){const d=dayNumbers(),fuera=cache.remoteDaily?.[todayKey()]>0;if(!d.n)return '';return `<div class="mk-day-summary"><div><b>${d.n.toLocaleString('es-ES')}</b><span>tarjetas</span></div>${fuera?'':`<div><b>${d.ok} %</b><span>aciertos</span></div>${d.min?`<div><b>${d.min}</b><span>min</span></div>`:''}`}${d.dom&&!fuera?`<div><b>${d.dom}</b><span>en el tope</span></div>`:''}</div>`;}
// Racha de días de estudio: los días de descanso no la rompen; hoy cuenta en cuanto respondes la primera.
function studyStreak(){const tz=cache.settings.timezone,week=cache.settings.week,days=new Set();for(const d of cache.daily)if((d.responses||0)>0)days.add(d.day);for(const [d,n] of Object.entries(cache.remoteDaily||{}))if(n>0)days.add(d);for(const r of cache.reviews)days.add(localDayKey(Number(r.answeredAt)||0,tz));
  let k=todayKey(),n=0;if(days.has(k))n++;for(let i=0;i<800;i++){k=keyFromDayNumber(dayNumber(k)-1);if(effectiveFactor(k,week)<=0)continue;if(days.has(k))n++;else break;}return n;}
function dayBadgeHTML(){const all=new Set(cache.decks.map(d=>d.id)),c=deHoy.cuentas(all),done=todayReviews(null).length+(cache.remoteDaily?.[todayKey()]||0),total=done+c.learning+c.review,p=total?done/total:0,streak=studyStreak();
  const R=8,L=2*Math.PI*R;return `<span class="mk-day-badge" title="Hoy: ${done} hechas, quedan ${total-done} rojas y verdes${streak?` · ${streak} días seguidos estudiando`:''}"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="${R}" class="bg"/><circle cx="10" cy="10" r="${R}" class="fg${p>=1&&total?' full':''}${p>0?'':' zero'}" stroke-dasharray="${(p*L).toFixed(2)} ${L.toFixed(2)}" transform="rotate(-90 10 10)"/></svg>${streak?`<span>racha de ${streak} ${streak===1?'día':'días'}</span>`:''}</span>`;}
// Línea finísima bajo cada mazo: parte que ya está en el tope de 16 días.
function masteryLine(d,porMazo){const ids=new Set([d.id,...collectDesc(d)]),domN=dominada();let tot=0,dom=0;for(const id of ids)for(const c of porMazo.get(id)||[]){if(c.deletedAt||c.suspended)continue;tot++;if(c.phase==='review'&&(c.nominalInterval||0)>=domN)dom++;}
  if(!tot)return '';const p=dom/tot;return `<span class="mk-mastery" title="${Math.round(p*100)} % en el tope de ${dominada()} días (${dom.toLocaleString('es-ES')} de ${tot.toLocaleString('es-ES')})"><i style="width:${(p*100).toFixed(2)}%"></i></span>`;}
if(typeof document!=='undefined'&&!window.__mkRichPaste){window.__mkRichPaste=1;document.addEventListener('paste',e=>{const img=[...(e.clipboardData?.items||[])].find(i=>i.kind==='file'&&/^image\//.test(i.type));const ta=e.target?.closest?.('textarea[data-note-field]');if(ta&&img){e.preventDefault();const file=img.getAsFile(),a=ta.selectionStart,z=ta.selectionEnd;(async()=>{const {name}=await storePastedImage(new Uint8Array(await file.arrayBuffer()),view==='study'?currentCard:editingCard);const tag=`<img src="${name}" alt="">`;ta.setRangeText(tag,a,z,'end');ta.focus();})().catch(showError);return;}const el=e.target?.closest?.('.mk-rich');if(!el)return;if(img){e.preventDefault();const file=img.getAsFile(),sl=getSelection(),rg=sl.rangeCount&&el.contains(sl.getRangeAt(0).startContainer)?sl.getRangeAt(0).cloneRange():null;(async()=>{const {name,blob}=await storePastedImage(new Uint8Array(await file.arrayBuffer()),view==='study'?currentCard:editingCard);const html=`<img src="${URL.createObjectURL(blob)}" data-mk-orig="${esc(name)}" alt="">`;el.focus();const s2=getSelection();if(rg){s2.removeAllRanges();s2.addRange(rg);}if(!document.execCommand('insertHTML',false,html))el.insertAdjacentHTML('beforeend',html);await hydrateRich();})().catch(showError);return;}const t=e.clipboardData?.getData('text/plain');if(t==null)return;e.preventDefault();document.execCommand('insertText',false,t);},true);}
// (3/12) Quitado a petición del usuario el aviso «N hoy · esta tanda de 50 en X min» que salía cada 50 tarjetas.

// ---- Destino de la importación (2/12) ----
function retargetAnalysis(analysis,deckId){if(analysis.decks?.some(d=>d.id===deckId))return;   // es uno de los mazos del propio archivo: se deja como viene
  analysis.cards=analysis.cards.map(c=>({...c,deckId,filteredDeckId:null}));analysis.notes=analysis.notes.map(n=>({...n,deckId,deckIds:[deckId]}));analysis.decks=[];}
