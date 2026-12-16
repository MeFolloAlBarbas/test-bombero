import '../texto.js?v=1797101773';
import {DEFAULT_CONFIG,setTopeVerde,answerCard,previewAnswers,formatInterval,classifyCard,countDeckCards,masteryIndex,localDayKey,nextEffectiveDay,DAY_MS,effectiveFactor,instantForDayStart,elapsedEffectiveDays,addEffectiveDays,dayNumber,keyFromDayNumber,orderTaskQueue,deferTask,respondidaTrasTarea,tareaCaducada} from './core.js?v=1797460545';
import {openMonkeyDB,getAll,getOne,putOne,deleteOne,listDeckTree,descendantDeckIds,getCardsForDeck,saveAnswerAtomic,createDailySession,getSessionTasks,pendientesDe,getTasksForSession,closePriorSessions,addTaskIfMissing,logOperation,markIntroducedAtomic,recordIncident,softDelete,undoDelete,softDeleteMany,undoDeleteMany,pruneOperations,storageEstimate,requestPersistentStorage,getMedia,putMedia,deleteMedia,withProfileLock,getAllEmpaquetado,empaquetar} from './storage.js?v=1797460545';
import * as drive from './drive.js?v=1797460545';
import {createSync} from './sync.js?v=1797460545';
import {crearColeccion,marcarCambio} from './coleccion.js?v=1797460545';
import {mazoOscuro,cssDeDia,htmlDeDia} from './colores.js?v=1797460545';
import {allocateDay,repartirTecho,countPending,buildForecast,estimateObservedCosts,rebalanceSchedule,safeAdvanceCandidates,typicalDayLoad} from './planner.js?v=1797460545';
import {buildIndex as mnBuild,searchDigits as mnSearch,CODE_TABLE as MN_CODE} from './mnemo.js?v=1797460545';
import {prepararReparto,diasQueCaben,semanaMasCargada,countStudyDays,studySpan,previsionCarga} from './reparto.js?v=1797460545';
import {abrirGuiado,abrirPlanMazos} from './guiado.js?v=1797460545';
import {parseSearch,searchCards,prepararTexto,normalizeSearch} from './search.js?v=1797460545';
import {analyzeAnkiFile,stageAndActivateImport,recoverInterruptedImports,mediaIdentity,replaceFields,mapMediaRefs} from './anki-import.js?v=1797460545';
import {prepareNoteEdit,findCardTemplate,renderFromTemplate} from './note-editor.js?v=1797460545';
import {TIPOS,ORDEN_TIPOS,normalizar,esTipoMonkey,camposVacios,ordinales,nombreTarjeta,pintar,pintarEditable,ayudaCampo,limpiarCampo,faltaParaGuardar,convertir,leerZonas,gruposZonas,completarReverso,TOLERANCIA_DEFECTO} from './note-types.js?v=1797460545';
import {exportMonkeyBackup,restoreMonkeyBackup,mergeActiveRows} from './backup.js?v=1797460545';
import {sha256 as sha256hex} from './zip-reader.js?v=1797460545';
import {sniffMediaBytes,EDITOR_MEDIA_MAX_BYTES,miaDe,encoge,MIAS} from './media-utils.js?v=1797460545';
import {analyzeHtml,analyzeFields,apariciones,applyCorrections,correctFields,groupIssues,loadSpell,BASE_WHITELIST,tokenizeHtml,setVocabulario,contarVocabulario} from './spell.js?v=1797460545';
import {ponerseAlDia,rellenar,faltaTexto,mazosPuestos,revisarAlAbrir} from './plataforma.js?v=1797460545';

// Si Monkey ya se ha cerrado (root = null), las búsquedas devuelven «nada» en vez de romper.
const $=(s,r=document)=>r?r.querySelector(s):null,$$=(s,r=document)=>r?[...r.querySelectorAll(s)]:[];
// Cada oposición usa su propia base local. El prefijo «toledo_» impide que sus mazos,
// tarjetas y repasos se mezclen con los de Madrid aunque compartan el mismo perfil.
const scopedUser=ctx=>`${ctx.scope?ctx.scope+'_':''}${ctx.pid||ctx.uid||'local'}`;
const esc=globalThis.Texto.esc;
const uid=()=>globalThis.crypto?.randomUUID?.()||`m-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const formatBytes=n=>{if(!Number.isFinite(n)||n<0)return '—';const units=['B','KB','MB','GB','TB'];let i=0,v=n;while(v>=1024&&i<units.length-1){v/=1024;i++;}return `${new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(v)} ${units[i]}`;};
let root=null,db=null,dbUser=null,rootObserver=null,view='library',deckId=null,deckName='',session=null,currentDeckScope=new Set(),sessionTasks=[],currentTask=null,currentCard=null,revealed=false,busy=false,searchQuery='',searchResults=[],previewCard=null,previewRevealed=false,previewList=[],previewDeckName='',editing=false,importAbort=null,importState=null,objectUrls=[],keyHandler=null,editorSessionMediaIds=[];
let cache={decks:[],cards:[],notes:[],templates:[],reviews:[],media:[],daily:[],tombstones:[],observedCosts:{reviewPerCard:1.15,newPerNewCard:3,shortStep:1},settings:{...DEFAULT_CONFIG},activeCollections:[]};let rootBound=false;
// Autocorrector local: panel del editor, revisión desde Buscar y términos ignorados por dispositivo.
let spellEditorUndo=null,spellEditorBusy=false,spellIgnores=null;
let spellReview={items:[],open:'',filter:'',loading:false,error:'',token:0,busy:false,hechas:0};
// Aviso discreto de ortografía en la tarjeta que se está estudiando. No modifica nada
// hasta que el usuario elige una sugerencia.
let spellStudy={cardId:null,items:[],open:false,token:0,cache:new Map()};
// El análisis de la tarjeta que se estudia se hace en un worker: el diccionario (680 KB) y
// las sugerencias son costosos y no deben bloquear el pase a la siguiente tarjeta.
let spellWorker=null,spellWorkerSeq=0,spellWorkerFailed=false,studySpellTimer=null;
const spellWorkerPending=new Map();

export async function mount(target){
  if(root&&root!==target)unmount();root=target;const ctx=window.MonkeyContext?.()||{};const user=scopedUser(ctx);
  if(!(db&&dbUser===user))pintarFoto(user);
  if(!db||dbUser!==user){if(db)db.close();deviceIdMemo=null;mediaUrlCache.clear();mediaUrlBytes=0;mediaByNameLen=-1;db=await openMonkeyDB(user);dbUser=user;}
  // Register the existing site worker (the same file used by Firebase Messaging) so its app-shell cache is available offline.
  if('serviceWorker' in navigator){const workerUrl=new URL('../firebase-messaging-sw.js',import.meta.url);navigator.serviceWorker.register(workerUrl,{updateViaCache:'none'}).catch(e=>console.warn('[Monkey] No se pudo activar la caché offline:',e));}
  await withProfileLock(db,'maintenance',()=>recoverInterruptedImports(db));await loadCache();if(cache.settings.needsRecount)await recountEffective().catch(e=>console.warn('[Monkey] recuento',e));if(cache.settings.needsStrictCap){await capStrict().catch(e=>console.warn('[Monkey] tope estricto',e));await coleccion.ajustar({needsStrictCap:false});}if(!cache.settings.cap16V1){await capLongIntervals().catch(e=>console.warn('[Monkey] tope 16 días',e));await coleccion.ajustar({cap16V1:true});}if(cache.settings.needsRebalance)await rebalanceAll().catch(e=>console.warn('[Monkey] reparto',e));loadUndo();let resume=null;try{resume=sessionStorage.getItem(studyKey2());}catch(e){}view='library';startSyncWhenReady();dailyCleanup().catch(()=>{});cargarOrdenTemas().catch(e=>console.warn('[Monkey] orden de temas',e));pintarErratas();setTimeout(()=>{const f=()=>contarErratas().catch(e=>console.warn('[Monkey] erratas',e));window.requestIdleCallback?requestIdleCallback(f,{timeout:20000}):f();},6000);requestPersistentStorage().catch(()=>{});render();{const p=window.MK_PENDIENTE;window.MK_PENDIENTE=null;if(p&&view==='library'){const b=[...root.querySelectorAll('[data-action]')].find(x=>x.dataset.action===p.a&&(x.dataset.id||'')===p.id);b?.click();}}if(cache.settings.loadPlan)setTimeout(()=>refreshLoadPlan().then(()=>{if(root&&view==='library')renderView();}).catch(e=>console.warn('[Monkey] plan de carga',e)),50);if(drive.configured())drive.load().then(ok=>{if(!ok||!root)return;if(view==='library'||view==='settings')renderView();driveWork().catch(driveFail);});if(resume&&(resume.startsWith('bloque:')||cache.decks.some(d=>d.id===resume&&!d.deletedAt)))startStudy(resume).catch(showError);window.MonkeyUnmount=unmount;window.MonkeyRoot=()=>root;
  if(typeof MutationObserver!=='undefined'&&!rootObserver){rootObserver=new MutationObserver(()=>{if(root&&!root.isConnected)unmount();});rootObserver.observe(document.documentElement,{childList:true,subtree:true});}
}
function unmount(){histPushed=false;ignorePop=0;if(sync){const s=sync;sync=null;leaseActive=false;s.releaseLease().catch(()=>{});s.flushNow().finally(()=>s.stop());}clearTimeout(syncWait);discardEditorMedia().catch(()=>{});clearTimeout(plataformaT);if(waitTimer)clearTimeout(waitTimer);waitTimer=null;waitingTask=null;importAbort?.abort();importState=null;for(const u of objectUrls)URL.revokeObjectURL(u);objectUrls=[];if(root&&rootBound){root.removeEventListener('click',onClick);root.removeEventListener('change',onChange);root.removeEventListener('focusout',rememberEditorField);root.removeEventListener('dragover',onDragOver);root.removeEventListener('dragleave',onDragLeave);root.removeEventListener('drop',onDrop);root.removeEventListener('pointerdown',onDeckPointerDown);root.removeEventListener('contextmenu',onDeckContext);}rootBound=false;root=null;currentCard=null;currentTask=null;session=null;sessionTasks=[];currentDeckScope=new Set();view='library';previewCard=null;previewRevealed=false;previewList=[];previewDeckName='';}
async function loadCache(){
  const [decks,cards,notes,media,daily,settings,active,activeGens,gd,gn,gc,gs,gDaily,tombstones]=await Promise.all([getAll(db,'decks'),getAll(db,'cards'),getAll(db,'notes'),getAll(db,'media'),getAll(db,'daily'),getOne(db,'settings','config'),getOne(db,'meta','activeCollectionIds'),getOne(db,'meta','activeGenerationIds'),getAll(db,'generationDecks'),getAllEmpaquetado(db,'generationNotes'),getAllEmpaquetado(db,'generationCards'),getAll(db,'generationSettings'),getAll(db,'generationDaily'),getAll(db,'tombstones')]);
  const [baseReviews,generatedReviews,baseTemplates,generatedTemplates]=await Promise.all([getAll(db,'reviews'),getAll(db,'generationReviews'),getAll(db,'templates'),getAll(db,'generationTemplates')]);
  const ids=new Set(active?.value||[]),gens=new Set(activeGens?.value||[]);
  cache.decks=mergeActiveRows(decks,gd,{activeGens:gens,activeIds:ids,store:'decks'});cache.notes=mergeActiveRows(notes,gn,{activeGens:gens,activeIds:ids,store:'notes'});cache.cards=mergeActiveRows(cards,gc,{activeGens:gens,activeIds:ids,store:'cards'});cache.reviews=mergeActiveRows(baseReviews,generatedReviews,{activeGens:gens,activeIds:ids,store:'reviews'});cache.templates=mergeActiveRows(baseTemplates,generatedTemplates,{activeGens:gens,activeIds:ids,store:'templates'});cache.media=media.filter(x=>!ids.size||ids.has(x.collectionId)||x.collectionId==='manual'||x.collectionId===MIAS);cache.driveFiles=(await getOne(db,'settings','driveFiles'))?.value||{};cache.driveLocal=(await getOne(db,'settings','driveLocal'))?.value||{applied:{},out:{},rm:{}};cache.tombstones=tombstones.filter(x=>!x.undone).sort((a,b)=>b.deletedAt-a.deletedAt);const dailyMap=new Map();for(const x of gDaily)if(gens.has(x.generation)&&(!ids.size||ids.has(x.collectionId)))dailyMap.set(x.day,x);for(const x of daily)dailyMap.set(x.day,x);cache.daily=[...dailyMap.values()].sort((a,b)=>a.day.localeCompare(b.day));const genConfig=gs.find(x=>gens.has(x.generation)&&x.key==='config');cache.settings=migrateSettings({...DEFAULT_CONFIG,...(settings?.value||genConfig?.value||{}),week:{...DEFAULT_CONFIG.week,...(settings?.value?.week||genConfig?.value?.week||{})}});cache.settings.capacityTarget=Infinity;cache.settings.capacityAdaptive=Infinity;topeVerde();/* sin tope de repasos (2/12) */cache.observedCosts=estimateObservedCosts(cache.daily,{weekFactors:cache.settings.week});cache.activeCollections=[...ids];
  cache.remoteDaily=remoteDailySum((await getOne(db,'settings','syncDaily'))?.value);sync?.schedule();
  rutasTarjetas();
  clearTimeout(empaquetarT);empaquetarT=setTimeout(()=>{const f=()=>{if(db)empaquetar(db).catch(e=>console.warn('[Monkey] copia rápida',e));};window.requestIdleCallback?requestIdleCallback(f,{timeout:15000}):f();},4000);
}
let empaquetarT=0;
const topeVerde=()=>setTopeVerde(cache.settings.scheduler==='fsrs'?cache.settings.fsrsMaxInterval:cache.settings.maxInterval);
// Ruta de mazos de cada tarjeta («Tema 18::Extensión»): depende de los nombres y del árbol de mazos.
function rutasTarjetas(){const deckById=new Map(cache.decks.map(d=>[d.id,d]));for(const c of cache.cards){const p=[];let d=deckById.get(c.deckId),guard=0;while(d&&guard++<30){p.unshift(d.name);d=deckById.get(d.parentId);}c.deckPath=p.join('::');c.deckName=c.deckPath;}}
// Cambios de la biblioteca: memoria → pintar → guardar → sincronizar, en monkey/coleccion.js (tests/coleccion.test.js).
const coleccion=crearColeccion({cache,almacen:{guardar:(t,f)=>putOne(db,t,f)},derivar:t=>{if(t==='decks')rutasTarjetas();else if(t==='settings')topeVerde();},pintar:()=>renderView(),sincronizar:()=>sync?.schedule()});
const ICON={foto:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 5 5ZM4 16.5l4.8-4.8 3.5 3.5 2.7-2.7 4.8 4.5"/><path d="M15.5 9.2v.1"/></svg>',mas:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',cloudOk:'<svg class="c-ok" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 8a4.5 4.5 0 0 1 0 9.98"/><path d="m9 13 2.2 2.2L15.5 11"/></svg>',cloudSpin:'<svg class="c-spin" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4h-4"/></svg>',cloudErr:'<svg class="c-err" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 8a4.5 4.5 0 0 1 0 9.98"/><path d="M12 10v3.5M12 16.5h.01"/></svg>',tools:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="3.5"/></svg>',code:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/><path d="m13.5 4-3 16"/></svg>',search:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',spell:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 16 5-12 5 12"/><path d="M6 12h6"/><path d="m14 19 2.5 2.5L21 17"/></svg>',ring:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="13.5" rx="8.5" ry="6"/><ellipse cx="12" cy="13.5" rx="5" ry="3"/><path d="m10 4.5 2-2 2 2-2 2.5z"/></svg>',more:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/></svg>',plus:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',brain:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5.5c-.6-1.6-2-2.5-3.6-2.5C6.3 3 4.7 4.6 4.7 6.6c-1.5.5-2.6 2-2.6 3.7 0 1 .4 2 1 2.6-.6.7-1 1.6-1 2.6 0 2 1.5 3.6 3.4 3.8.5 1.6 2 2.7 3.7 2.7 1.5 0 2.8-.9 3.4-2.1"/><path d="M12 5.5c.6-1.6 2-2.5 3.6-2.5 2.1 0 3.7 1.6 3.7 3.6 1.5.5 2.6 2 2.6 3.7 0 1-.4 2-1 2.6.6.7 1 1.6 1 2.6 0 2-1.5 3.6-3.4 3.8-.5 1.6-2 2.7-3.7 2.7-1.5 0-2.8-.9-3.4-2.1"/><path d="M12 5.5v15.8M8.6 8.6c1 .2 1.8 1 2 2M4.9 12.9c1.2-.6 2.6-.4 3.6.4M15.4 8.6c-1 .2-1.8 1-2 2M19.1 12.9c-1.2-.6-2.6-.4-3.6.4M8.2 17.1c.8-.6 1.9-.7 2.8-.2M15.8 17.1c-.8-.6-1.9-.7-2.8-.2"/></svg>',sync:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 21v-5h-5"/></svg>',edit:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',undo:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',pausa:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/></svg>',trash:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>'};
// Menú de herramientas (9/12): un solo botón que despliega cada función con su nombre.
function toggleToolsMenu(open){const btn=$('.mk-menu-btn',root),menu=$('.mk-menu',root);if(!btn||!menu)return;const on=open??btn.getAttribute('aria-expanded')!=='true';btn.setAttribute('aria-expanded',String(on));menu.classList.toggle('open',on);
  if(on){requestAnimationFrame(()=>menu.querySelector('.mk-mi')?.focus({preventScroll:true}));if(!toggleToolsMenu.bound){toggleToolsMenu.bound=true;document.addEventListener('pointerdown',ev=>{const w=$('.mk-menu-wrap',root);if(w&&!w.contains(ev.target))toggleToolsMenu(false);},true);document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&$('.mk-menu.open',root)){toggleToolsMenu(false);$('.mk-menu-btn',root)?.focus();}const m=$('.mk-menu.open',root);if(!m||(ev.key!=='ArrowDown'&&ev.key!=='ArrowUp'))return;ev.preventDefault();const its=[...m.querySelectorAll('.mk-mi')],i=its.indexOf(document.activeElement);its[(i+(ev.key==='ArrowDown'?1:-1)+its.length)%its.length]?.focus();});}}}
function render(){if(!root)return;root.className='monkey-app';root.removeAttribute('aria-busy');root.innerHTML=`<div class="mk-top"><h2 class="sr">Monkey</h2><div class="mk-actions"><button class="mk-cloud" data-action="backup" aria-label="Sincronización y copias" title="Sincronización y copias">${ICON.cloudOk}${ICON.cloudSpin}${ICON.cloudErr}</button><button class="mk-cab mk-home-search" data-action="search" aria-label="Buscar en tus tarjetas" title="Buscar en tus tarjetas (/)">${ICON.search}</button><button class="mk-cab mk-ring" data-action="reparto" aria-label="Repartir la carga" title="Repartir la carga"><img src="img/anillo.png" alt="" width="28" height="22" draggable="false"></button><div class="mk-add-wrap"><button class="mk-cab mk-add" data-action="add-menu" aria-expanded="false" aria-label="Añadir" title="Añadir">${ICON.mas}</button><div class="mk-pop" hidden><button data-action="import">Importar mazo</button><button data-action="create-deck">Crear mazo</button><button data-action="create-card">Crear tarjeta</button></div></div><div class="mk-menu-wrap"><button class="mk-menu-btn" data-action="tools-menu" aria-haspopup="menu" aria-expanded="false" aria-controls="mk-menu" aria-label="Herramientas">${ICON.tools}<span>Herramientas</span><svg class="mk-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="mk-menu" id="mk-menu" role="menu" aria-label="Herramientas de Monkey"><span class="mk-mi-grp" aria-hidden="true">Tus tarjetas</span><button class="mk-mi mk-tool" role="menuitem" data-action="spell-review"><span class="mk-mi-ic">${ICON.spell}</span><span class="mk-mi-tx"><b>Revisar ortografía</b></span><span class="mk-mi-badge" data-erratas hidden></span></button><button class="mk-mi" role="menuitem" data-action="mnemo"><span class="mk-mi-ic">${ICON.brain}</span><span class="mk-mi-tx"><b>Reglas mnemotécnicas</b></span></button><span class="mk-mi-grp" aria-hidden="true">Ajustes</span><button class="mk-mi" role="menuitem" data-action="settings"><span class="mk-mi-ic">${ICON.more}</span><span class="mk-mi-tx"><b>Configuración</b></span></button><button class="mk-mi" role="menuitem" data-action="backup"><span class="mk-mi-ic">${ICON.sync}</span><span class="mk-mi-tx"><b>Sincronización y copias</b><small class="mk-sync-sub">${syncCorto()}</small></span></button></div></div></div></div><div class="mk-view" id="mk-view"></div><input id="mk-file" type="file" accept=".apkg,.colpkg,.monkey,application/zip" multiple hidden><input id="mk-restore" type="file" accept=".monkey,application/zip" hidden>`;
  if(!rootBound){root.addEventListener('load',e=>{if(e.target?.classList?.contains('mk-content-frame')){e.target.dataset.ready='1';if(view==='study'&&!revealed)precargarSiguientes();/* hasta ahora no podía recibir imágenes */}},true);root.addEventListener('click',onClick);{let t0=null;root.addEventListener('touchstart',e=>{t0=e.touches.length===1&&e.target.closest?.('[data-preview-swipe]')&&!e.target.closest('button')?{x:e.touches[0].clientX,y:e.touches[0].clientY,t:Date.now()}:null;},{passive:true});root.addEventListener('touchend',e=>{const s0=t0;t0=null;if(!s0||e.touches.length||view!=='card'||editing)return;const p=e.changedTouches[0],dx=p.clientX-s0.x,dy=p.clientY-s0.y;if(Math.abs(dx)>=60&&Math.abs(dx)>=Math.abs(dy)*1.5&&Date.now()-s0.t<=800)movePreview(dx<0?1:-1);},{passive:true});}root.addEventListener('change',onChange);root.addEventListener('focusout',rememberEditorField);root.addEventListener('dragover',onDragOver);root.addEventListener('dragleave',onDragLeave);root.addEventListener('drop',onDrop);root.addEventListener('pointerdown',onDeckPointerDown);root.addEventListener('contextmenu',onDeckContext);if(!window.__mkKeys){window.__mkKeys=1;document.addEventListener('keydown',e=>{const t=e.target;if(!(e.ctrlKey||e.metaKey)||e.shiftKey||e.altKey||!t?.closest?.('[contenteditable=true]')||!root?.contains(t))return;const k=(e.key||'').toLowerCase();if(k==='7'){e.preventDefault();runEditorSpellcheck().catch(showError);return;}if(k!=='u'&&k!=='b'&&k!=='i')return;e.preventDefault();document.execCommand('styleWithCSS',false,false);document.execCommand(k==='u'?'underline':k==='b'?'bold':'italic');},true);document.addEventListener('keydown',e=>onKeyDown(e));window.addEventListener('message',e=>onFrameMessage(e));}rootBound=true;}
  renderView();
}
// Como Anki, sin pantallazo: la tarjeta que se ve no desaparece hasta que la nueva (respuesta o siguiente tarjeta) ya
// está cargada; entonces se cambia de golpe. El resto de la pantalla (números, barra, botones) se cambia al instante.
// Igual que Anki (una sola página que cambia de contenido): si la tarjeta visible ya está cargada y es del mismo tipo,
// se le manda el contenido nuevo y lo pinta en el acto, sin crear otra ventana ni recargar nada (0 pantallazos).
const sinNonce=t=>String(t||'').replace(/nonce(-|=")[0-9a-f]+/g,'');
function liveRender(frame,src){try{if(frame.dataset.src&&sinNonce(frame.dataset.src)===sinNonce(src))return true;   // ya está en pantalla
  const d=new DOMParser().parseFromString(src,'text/html');d.querySelectorAll('script').forEach(x=>x.remove());
  const card=view==='card'||view==='search'?previewCard:view==='editor'?editingCard:currentCard;frame.contentWindow.postMessage({monkeyRender:{styles:[...d.querySelectorAll('style')].map(x=>x.textContent),body:d.body.innerHTML,cls:d.body.className,pregunta:!(view==='card'?previewRevealed:revealed)},monkeyMedia:mediosListos(src,card)},'*');frame.dataset.src=src;return true;}catch(e){return false;}}
const canLive=(a,b)=>a&&b&&a.dataset.ready==='1'&&a.dataset.kind===b.dataset.kind&&a.classList.contains('mk-dark')===b.classList.contains('mk-dark');
const marcoVivo=()=>{const f=root&&$('.mk-card-area .mk-content-frame:not(.mk-leaving)',root);return f?.dataset.ready==='1'&&f.dataset.kind==='ro'?f:null;};
// Pinta solo la cara que toca, antes que los números, la barra y los botones (los pone renderView).
function pintaCara(){const f=marcoVivo(),c=currentCard;if(!f||!c||editing)return false;const t=document.createElement('template');t.innerHTML=renderFrame(revealed?shownBack(c):c.frontHtml,c.css,false,c);const n=t.content.firstElementChild;return canLive(f,n)&&liveRender(f,n.getAttribute('srcdoc'));}
// Destapar solo cambia la tarjeta y los botones: números y barra siguen igual, y volver a contarlos retrasaba la respuesta con mazos grandes.
function mostrarRespuesta(){revealed=true;const m=$('.mk-study-controls',root);if(!m||!pintaCara()){renderView();return;}
  const l=notasListas;m.innerHTML=l?.c===currentCard&&Date.now()-l.t<6e5&&!busy?l.html:notasHTML();hydrateFrames();pintaMia();scheduleStudySpell();}
function swapStudyView(v,html){const tmp=document.createElement('div');tmp.innerHTML=html;
  const oldArea=v.querySelector('.mk-card-area'),newArea=tmp.querySelector('.mk-card-area'),oldFrame=oldArea?.querySelector('.mk-content-frame:not(.mk-leaving)'),newFrame=newArea?.querySelector('.mk-content-frame'),pOld=oldArea?.parentElement,pNew=newArea?.parentElement;
  if(!oldFrame||!newFrame||!pNew||(pOld!==v&&pNew===tmp)||(pOld===v&&pNew!==tmp)){v.innerHTML=html;return;}
  if(pOld!==v){if(pOld.parentElement!==v||pNew.parentElement!==tmp){v.innerHTML=html;return;}
    for(const n of [...v.childNodes])if(n!==pOld)n.remove();for(const n of [...tmp.childNodes]){if(n===pNew)break;v.insertBefore(n,pOld);}let after=false;for(const n of [...tmp.childNodes]){if(n===pNew){after=true;continue;}if(after)v.append(n);}pOld.className=pNew.className;}
  for(const n of [...pOld.childNodes])if(n!==oldArea)n.remove();for(const n of [...pNew.childNodes]){if(n===newArea)break;pOld.insertBefore(n,oldArea);}let after=false;for(const n of [...pNew.childNodes]){if(n===newArea){after=true;continue;}if(after)pOld.append(n);}
  oldArea.className=newArea.className;if(canLive(oldFrame,newFrame)&&liveRender(oldFrame,newFrame.getAttribute('srcdoc')||''))return;const box=oldFrame.parentElement;for(const f of box.querySelectorAll('.mk-content-frame.mk-leaving'))f.remove();
  oldFrame.classList.add('mk-leaving');newFrame.classList.add('mk-incoming');box.append(newFrame);
  const done=()=>{if(!newFrame.isConnected)return;oldFrame.remove();newFrame.classList.remove('mk-incoming');};newFrame.addEventListener('load',done,{once:true});setTimeout(done,600);}
function goLibrary(){splitReturn=null;discardEditorMedia().catch(showError);if(waitTimer)clearTimeout(waitTimer);waitingTask=null;if(leaseActive){leaseActive=false;sync?.releaseLease().catch(()=>{});}view='library';currentCard=null;currentTask=null;session=null;sessionTasks=[];currentDeckScope=new Set();previewCard=null;previewRevealed=false;previewList=[];previewDeckName='';editing=false;editingHtml=false;renderView();}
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
  if(view==='spell'){spellReview.token++;spellReview.loading=false;view='search';renderView();stay();return;}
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
const fotoKey=u=>`mk-foto-${u||'local'}`;
function pintarFoto(user){try{if(!root||root.querySelector('#mk-view'))return;const h=localStorage.getItem(fotoKey(user));if(!h)return;root.className='monkey-app mk-foto';root.setAttribute('aria-busy','true');root.innerHTML=h;}catch{}}
function guardarFoto(){clearTimeout(fotoT);fotoT=setTimeout(()=>{try{if(!root||view!=='library'||bloque||extOpen||root.classList.contains('mk-foto')||$('.mk-sheet-wrap',root)||$('.mk-menu.open',root)||$('.mk-progress-overlay:not([hidden])',root))return;const copia=root.cloneNode(true);copia.querySelector('.mk-toast')?.remove();const h=copia.innerHTML;if(h.length<FOTO_MAX)localStorage.setItem(fotoKey(dbUser),h);}catch{}},800);}
function renderView(){if(view==='library')guardarFoto();else if(!deckDrag)quitarFantasmas();$('.mk-ring',root)?.classList.toggle('on',planActive());if(root){root.dataset.view=view;for(const t of root.querySelectorAll('.mk-tool'))t.setAttribute('aria-pressed',String((t.dataset.action==='search'&&view==='search')||(t.dataset.action==='spell-review'&&view==='spell')));}if(view!=='editor'&&!(editing&&(view==='study'||view==='card')))spellEditorUndo=null;queueMicrotask(syncEscLock);if(view!=='study'&&view!=='card'&&isFs())toggleFullscreen(false);rememberStudy();const v=$('#mk-view',root);if(!v)return;for(const u of objectUrls)URL.revokeObjectURL(u);objectUrls=[];if(view==='library'){v.innerHTML=libraryHTML();window.Ascii?.puertas(v);}else if(view==='study')swapStudyView(v,studyHTML());else if(view==='card')swapStudyView(v,previewHTML());else if(view==='search'){v.innerHTML=searchHTML();hydrateFrames();}else if(view==='spell')v.innerHTML=spellReviewHTML();else if(view==='settings')v.innerHTML=settingsHTML();else if(view==='statistics')v.innerHTML=statisticsHTML();else if(view==='editor')v.innerHTML=editorHTML();else if(view==='transfer'){v.innerHTML=transferHTML();paintSyncStats().catch(()=>{});paintConflicts().catch(()=>{});}if((view==='study'&&currentCard)||(view==='card'&&previewCard)||(view==='editor'&&draft))hydrateFrames();if(view==='study'&&currentCard&&!revealed)precargarSiguientes();if(view==='editor'&&draft)bindCreador();if(view==='editor'||((view==='study'||view==='card')&&editing&&editingHtml))hydrateRich();if(view==='study'||view==='card')scheduleStudySpell();pintaMia();pendingFlash=null;armHistory();}
function treeRows(nodes,depth=0,action='study-deck'){return nodes.filter(nodoVisible).map(d=>{const counts=dueCountsFor(conExt([d.id,...collectDesc(d)]));const kids=d.children.filter(nodoVisible);const expanded=expandedDecks.has(d.id);const ext=action==='study-deck'?extDe(d.id):null;
  const izq=`<button class="mk-expand" data-action="expand" data-id="${esc(d.id)}" aria-label="${expanded?'Contraer':'Expandir'}" ${kids.length?'':'disabled'}>${kids.length?(expanded?'▾':'▸'):bloque&&action==='study-deck'?numTema(d):'·'}</button><button class="mk-deck-name" data-action="${action}" data-id="${esc(d.id)}">${esc(bloque&&action==='study-deck'?nombreFila(d):d.name)}</button><div class="mk-counts"><span class="new" title="">${counts.new}</span><span class="learning">${counts.learning}</span><span class="review">${counts.review}</span></div>`;
  let pieza='';if(ext){const n=cartasDe(new Set([ext.id,...collectDesc(ext.id)])).length;pieza=`<button class="mk-ext" data-noswipe data-action="ext" data-id="${esc(ext.id)}"${extDesde&&extDesde.id===ext.id?` style="--desde:${extDesde.px}px"`:''} aria-label="${esc(`Extensión de ${d.name}: ${n} tarjetas, ${ext.extOn?'dentro del mazo':'fuera del mazo'}. Arrástrala hacia el mazo para meterla o hacia fuera para sacarla; púlsala para ver sus tarjetas.`)}"><span class="mk-ext-chip">+${n} ext.</span></button>`;}
  return `<div class="mk-deck-wrap"><div class="mk-deck-row${ext?' con-ext'+(ext.extOn?' ext-on':''):''}${ext&&extFlash===d.id?(ext.extOn?' ext-flash':' ext-suelta'):''}" data-deck="${esc(d.id)}" style="--depth:${depth}">${ext?`<div class="mk-par"><div class="mk-seg">${izq}</div>${pieza}</div>`:izq}<button class="mk-more" data-action="deck-menu" data-id="${esc(d.id)}" aria-label="Opciones del mazo">⋯</button>${masteryLine(d)}</div>${expanded&&kids.length?`<div class="mk-children">${treeRows(kids,depth+1,action)}</div>`:''}</div>`;}).join('');}
// Extensión (16/12, Pedro: «mosaico»): pantalla propia con cada tarjeta a la vista; al pulsar una se abre y se pasa con el dedo.
function extHTML(){const ext=cache.decks.find(d=>d.id===extOpen&&!d.deletedAt),main=ext&&cache.decks.find(d=>d.id===ext.extOf&&!d.deletedAt);if(!main)return '';
  const L=extCartas(ext.id),boton=(v,t)=>`<button data-action="ext-toggle" data-id="${esc(ext.id)}" data-v="${v}" aria-pressed="${!!ext.extOn===!!v}">${t}</button>`;
  return `<div class="mk-b-cab"><button class="mk-back" data-action="ext" data-id="">‹ Volver</button></div><div class="mk-x-cab"><h2>${esc(sinAlfa(main.name))}, extensión</h2><span>${L.length}</span></div>
  <div class="mk-x-donde" role="group" aria-label="Dónde está la extensión">${boton(1,'Dentro del mazo')}${boton('','Fuera')}</div>
  ${L.length?`<button class="mk-secondary mk-x-ir" data-action="study-deck" data-id="${esc(ext.id)}">Estudiar solo la extensión</button><div class="mk-mosaico">${L.map(c=>`<button data-action="preview-card" data-id="${esc(c.id)}"><b>${esc(corta(preguntaDe(c),120)||'Imagen')}</b><span>${esc(corta(respuestaDe(c),110))}</span></button>`).join('')}</div>`:'<div class="mk-empty"><h3>La extensión está vacía</h3></div>'}
  <button class="mk-quiet mk-x-sep" data-action="ext-unlink" data-id="${esc(ext.id)}">Separar del mazo</button>`;}
const extCartas=id=>cartasDe(new Set([id,...collectDesc(id)])),sinAlfa=n=>String(n||'').replace(/\s*α$/,''),corta=(t,n)=>t.length>n?t.slice(0,n).replace(/\s+\S*$/,'')+'…':t;
// Texto de cada cara para las listas. En los mazos α, la pregunta va tras la cabecera («TEORÍA DEL FUEGO» y «Bloque / Sección»), que sobra aquí.
const lineas=h=>String(h||'').split(/<br\s*\/?>|<\/(?:div|p|li|tr|td|th|h\d)>/i).map(x=>decodeEntities(x.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim())).filter(Boolean);
function preguntaDe(c){const L=lineas(c.frontHtml);return (L.length>2&&L[0]===L[0].toUpperCase()&&/\S\s*\/\s*\S/.test(L[1])?L.slice(2):L).join(' ');}
function respuestaDe(c){const b=String(c.backHtml||''),k=b.search(/<hr[^>]*\bid\s*=\s*["']?answer/i);return lineas(k<0?b:b.slice(k)).join(' ');}
function decodeEntities(t){if(!t.includes('&'))return t;const e=decodeEntities.e||(decodeEntities.e=document.createElement('textarea'));e.innerHTML=t;return e.value.replace(/\s+/g,' ').trim();}
// ===== Extensiones (11/12): un mazo puede ser extensión de otro (d.extOf = id del principal). d.extOn = enchufada:
// sus tarjetas entran en el estudio y en los números del principal. No depende del nombre; el nombre solo sugiere.
let extOpen=null,extFlash=null,extDesde=null;
const extDe=mainId=>cache.decks.find(d=>!d.deletedAt&&d.extOf===mainId&&d.id!==mainId)||null;
const extOculta=d=>!!(d.extOf&&cache.decks.some(m=>m.id===d.extOf&&!m.deletedAt));
function nodoVisible(n){if(extOculta(n))return false;if(!(n.children||[]).length)return true;if(n.children.some(nodoVisible))return true;return cache.cards.some(c=>c.deckId===n.id&&!c.deletedAt);}
function conExt(ids){const s=new Set(ids);for(const id of [...s]){const e=extDe(id);if(e&&e.extOn){s.add(e.id);for(const x of collectDesc(e.id))s.add(x);}}return s;}
function scopeCon(id){return conExt([id,...collectDesc(id)]);}
function cartasDe(ids){return cache.cards.filter(c=>ids.has(c.deckId)&&!c.deletedAt);}
function sugerenciasExt(){let no=[];try{no=JSON.parse(localStorage.getItem('mk-ext-no')||'[]');}catch{}const vivos=cache.decks.filter(d=>!d.deletedAt);const out=[];for(const d of vivos){if(d.extOf||no.includes(d.id))continue;const m=/^extensi[oó]n\s+de\s+(.+)$/i.exec(d.name||'');if(!m)continue;const nom=m[1].trim().toLowerCase();const main=vivos.find(x=>x.id!==d.id&&!x.extOf&&(x.name||'').trim().toLowerCase()===nom&&!extDe(x.id));if(main)out.push({ext:d,main});}return out;}
function sugerenciaHTML(){const L=sugerenciasExt();if(!L.length)return '';const t=L.length===1?`¿Unir «${esc(L[0].ext.name)}» a «${esc(L[0].main.name)}» como su extensión?`:`${L.length} mazos parecen extensiones de otros (${L.slice(0,3).map(x=>`«${esc(x.ext.name)}»`).join(', ')}${L.length>3?'…':''}). ¿Unirlos a sus mazos?`;return `<div class="mk-ext-sug" role="status"><span>${t}</span><div><button class="mk-quiet" data-action="ext-sug-no">Ahora no</button><button class="mk-primary" data-action="ext-sug-yes">Unir</button></div></div>`;}

async function enchufar(extId,on){const e=cache.decks.find(x=>x.id===extId);if(!e)return;e.extOn=!!on;extFlash=e.extOf;marcarCambio(e);const p=coleccion.guardar('decks',e);extDesde=null;setTimeout(()=>{extFlash=null;},1000);await p;}
async function unirExt(extId,mainId){const e=cache.decks.find(x=>x.id===extId);if(!e||extId===mainId)return;const prev=extDe(mainId),filas=[];if(prev&&prev.id!==extId){delete prev.extOf;delete prev.extOn;filas.push(marcarCambio(prev));}e.extOf=mainId;e.extOn=false;filas.push(marcarCambio(e));await coleccion.guardar('decks',filas);}
async function separarExt(extId){const e=cache.decks.find(x=>x.id===extId);if(!e)return;delete e.extOf;delete e.extOn;e.extOf=null;e.extOn=null;if(extOpen===extId)extOpen=null;await coleccion.guardar('decks',marcarCambio(e));}
// Pasar una tarjeta de mazo (conserva el progreso). movedDeckId manda sobre el mazo de la importación.
async function moverTarjeta(card,destId,{aviso=true}={}){if(!card||!destId||card.deckId===destId)return;const origen=card.deckId;card.movedDeckId=destId;card.deckId=destId;card.revision=(card.revision||0)+1;await putOne(db,'cards',card);await logOperation(db,{type:'move-deck',entityType:'card',entityId:card.id,revision:card.revision});const dest=cache.decks.find(x=>x.id===destId);await loadCache();if(currentCard&&currentCard.id===card.id){currentCard=cache.cards.find(x=>x.id===card.id)||currentCard;}renderView();if(aviso){const ext=dest&&dest.extOf;toast(ext?`Pasada a «${dest.name}»`:`Devuelta a «${dest?.name||'su mazo'}»`,{action:'Deshacer',onAction:()=>{const c=cache.cards.find(x=>x.id===card.id);if(c)moverTarjeta(c,origen,{aviso:false}).catch(showError);}});}}
// Par mazo ↔ extensión de una tarjeta: {mazo, ext, enExt} o null
function parDeTarjeta(c){if(!c)return null;const d=cache.decks.find(x=>x.id===c.deckId);if(!d)return null;if(d.extOf){const m=cache.decks.find(x=>x.id===d.extOf&&!x.deletedAt);return m?{mazo:m,ext:d,enExt:true}:null;}const e=extDe(d.id);return e?{mazo:d,ext:e,enExt:false}:null;}
function pasarHTML(c=currentCard){const p=parDeTarjeta(c);if(!p)return '';const t=p.enExt?`Esta tarjeta está en la extensión. Pulsa para devolverla a «${p.mazo.name}».`:`Esta tarjeta está en «${p.mazo.name}». Pulsa para pasarla a su extensión.`;return `<button class="mk-pasar${p.enExt?' en-ext':''}" data-action="move-card" aria-label="${esc(t)}" title="${esc(t)}"><span class="mk-pasar-par" aria-hidden="true"><span class="pz-m">Mazo</span><span class="pz-e">Ext.</span><i></i></span></button>`;}
const expandedDecks=new Set();function collectDesc(d){if(d?.suelto)return [];if(typeof d==='string'&&d.startsWith('bloque:'))return idsBloque(Number(d.slice(7)));const out=[];const walk=x=>{for(const c of x.children||[]){out.push(c.id);walk(c);}};const all=treeSnapshot||[];const target=typeof d==='string'?d:d?.id;const find=n=>{for(const x of n){if(x.id===target)return x;const y=find(x.children||[]);if(y)return y;}return null;};const node=find(all);if(node)walk(node);return out;}let treeSnapshot=[];
function libraryHTML(){treeSnapshot=buildTree(cache.decks.filter(d=>!d.deletedAt&&!isEmptyDefault(d)));
  if(extOpen){const h=extHTML();if(h)return h;extOpen=null;}
  const B=bloques(),temario=B.some(l=>l.some(d=>posTema(d)<1e6));if(bloque&&(!temario||!B[bloque].length))bloque=0;
  const ok=flashFor('library'),aviso=ok?`<p class="mk-done-title mk-b-ok" data-flash>${esc(ok)}</p>`:'';
  const pie=`<div class="mk-drop" data-dropzone><span>Arrastra aquí un .apkg o .colpkg</span></div>${sugerenciaHTML()}`,mezcla=mezclaHTML();
  if(bloque)return `<div class="mk-b-cab"><button class="mk-back" data-action="bloque" data-id="0">‹ Monkey</button></div>${aviso}${mezcla}${totalHTML(bloque,BLOQUES[bloque])}<div class="mk-deck-list">${treeRows(B[bloque])}</div>${pie}`;
  const rows=temario?'':treeRows(treeSnapshot);
  return `${erratasHTML()}${driveNoticeHTML()}${aviso}${mezcla}${temario||rows?totalHTML(0,''):''}${temario?`<div class="mk-puertas">${[1,2,3].map(i=>puertaHTML(i,B[i].length)).join('')}</div>`:rows?`<div class="mk-deck-list">${rows}</div>`:`<div class="mk-empty"><h3>No hay mazos todavía</h3><button class="mk-primary" data-action="import">Importar mazo</button></div>`}${pie}`;}
// Pantalla principal por bloques del temario (Pedro, 16/12: «tres puertas»). bloque: 0 = las puertas; 1 a 3 = dentro de una.
// Los mazos de fuera del temario van en Bomberil, detrás de los temas (Pedro, 16/12).
// «bloque:N» vale como identificador de mazo para estudiar (collectDesc); «bloque:0» son todos.
const BLOQUES=['Monkey','Bomberil','Legislación','Edificaciones'];let bloque=0;
function bloques(){const B=BLOQUES.map(()=>[]),tiene=d=>posTema(d)<1e6||d.children.some(tiene);
  const mira=d=>{if(!nodoVisible(d))return;if(posTema(d)<1e6)B[Math.floor(posTema(d)/1000)].push(d);
    else if(d.children.some(tiene)){if(cache.cards.some(c=>c.deckId===d.id&&!c.deletedAt))B[1].push({...d,children:[],suelto:true});d.children.forEach(mira);}   // la carpeta del temario: sus tarjetas sueltas, aparte
    else if(extDe(d.id)||cartasDe(scopeCon(d.id)).length)B[1].push(d);};   // uno propio y vacío no sale (Pedro, 16/12: «Edificaciones», vacío, dentro de Bomberil)
  treeSnapshot.forEach(mira);B[1].sort((x,y)=>posTema(x)-posTema(y));return B;}
function idsBloque(n){const out=[],anda=d=>{if(extOculta(d))return;out.push(d.id);d.children.forEach(anda);};bloques().forEach((l,i)=>{if(!n||n===i)l.forEach(anda);});return out;}
const sumaC=c=>c.new+c.learning+c.review;
function totalHTML(n,titulo){const c=dueCountsFor(scopeCon('bloque:'+n));
  return `<div class="mk-b-total">${titulo?`<h2>${titulo}</h2>`:''}<b>${sumaC(c)}</b><span class="hoy">para hoy</span><div class="mk-b-n">${countsSpans(c)}</div><button class="mk-primary mk-b-ir" data-action="study-deck" data-id="bloque:${n}">Estudiar</button></div>`;}
function puertaHTML(n,hay){const c=hay?dueCountsFor(scopeCon('bloque:'+n)):null;
  return `<button class="mk-puerta" data-action="bloque" data-id="${n}"${hay?'':' disabled'}><span class="ic" aria-hidden="true"><canvas data-puerta="${n}"></canvas></span><span class="tx"><b>${BLOQUES[n]}</b>${c?`<span class="mk-b-n">${countsSpans(c)}</span>`:'<small>Sin mazos todavía</small>'}</span>${c?`<strong>${sumaC(c)}</strong>`:''}</button>`;}
function flattenDeckTree(nodes){return nodes.flatMap(d=>[d.id,...flattenDeckTree(d.children||[])]);}
// Los mazos del temario van por bloques y en el orden de las bases (temario/mazos/indice.json); los demás, detrás y como siempre.
let ordenTemas={};try{ordenTemas=JSON.parse(localStorage.getItem('mk-orden-temas')||'{}')||{};}catch{}
const claveMazo=x=>String(x||'').split('::').pop().trim().toLowerCase(),idMazo=d=>/^anki-deck:[^:]+:(\d+)$/.exec(d.id||'')?.[1],posTema=d=>ordenTemas[claveMazo(d.name)]??ordenTemas['#'+idMazo(d)]??temaCartas.get(d.id)??1e6;
// Un mazo con el nombre cambiado («20. ACS») se reconoce por su id de Anki o, si se importó dentro de otro, por el de sus tarjetas:
// el tema más repetido, si al menos la mitad son del temario (Pedro, 16/12: salían como mazos ajenos, al final de Bomberil).
let temaCartas=new Map();
function temasPorCartas(cards,orden){const M=new Map();for(const c of cards){if(c.deletedAt)continue;let g=M.get(c.deckId);if(!g)M.set(c.deckId,g={n:0,si:0,por:new Map()});g.n++;const p=orden['#'+c.sourceDeckId];if(p!=null){g.si++;g.por.set(p,(g.por.get(p)||0)+1);}}
  const out=new Map();for(const [id,g] of M)if(g.si&&g.si*2>=g.n)out.set(id,[...g.por].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0][0]);return out;}
// Mazos que juntan varios temas porque sus .apkg se importaron dentro de uno solo (p. ej. «Edificaciones»). Lo pasado a mano no cuenta.
function mazosMezclados(){let no=[];try{no=JSON.parse(localStorage.getItem('mk-sep-no')||'[]');}catch{}const M=new Map();
  for(const c of cache.cards){const p=ordenTemas['#'+c.sourceDeckId];if(p==null||c.deletedAt||c.movedDeckId)continue;let g=M.get(c.deckId);if(!g)M.set(c.deckId,g={temas:new Set(),por:new Map()});g.temas.add(Math.floor(p/2));const k=String(c.sourceDeckId);if(!g.por.has(k))g.por.set(k,[]);g.por.get(k).push(c);}
  return cache.decks.filter(d=>!d.deletedAt&&!no.includes(d.id)&&M.get(d.id)?.temas.size>1).map(d=>({d,por:M.get(d.id).por,n:M.get(d.id).temas.size}));}
function mezclaHTML(){const L=mazosMezclados();if(!L.length)return '';const t=L.length===1?`«${esc(L[0].d.name)}» junta ${L[0].n} temas. ¿Separarlo en un mazo por tema? Tu progreso se conserva.`:`${L.length} mazos juntan varios temas (${L.slice(0,3).map(x=>`«${esc(x.d.name)}»`).join(', ')}${L.length>3?'…':''}). ¿Separarlos en un mazo por tema? Tu progreso se conserva.`;
  return `<div class="mk-ext-sug" role="status"><span>${t}</span><div><button class="mk-quiet" data-action="mezcla-no">Ahora no</button><button class="mk-primary" data-action="mezcla-si">Separar</button></div></div>`;}
// Cada tarjeta vuelve al mazo de su .apkg, con el mismo id que tendría importado aparte: reimportarlo o separarlo en otro dispositivo no duplica nada.
async function separarMezclados(){const I=await leerIndiceMazos(),nombre=new Map((I||[]).map(m=>[String(m.id),String(m.mazo).split('::').pop()])),L=mazosMezclados();if(!I||!L.length)return;
  const filas=new Map(),movidas=[],vacios=[],nuevos=new Map();
  for(const {d,por} of L){const dest=new Map();
    for(const [sid,cs] of por){const pos=ordenTemas['#'+sid],id=`anki-deck:${cs[0].id.split(':')[1]}:${sid}`;
      let m=idMazo(d)===sid?d:filas.get(id)||cache.decks.find(x=>!x.deletedAt&&x.id!==d.id&&!L.some(y=>y.d===x)&&posTema(x)===pos);
      if(!m)m={...(cache.decks.find(x=>x.id===id)||{id,order:d.order||0,source:'anki',sourceId:sid,collectionId:cs[0].collectionId,contentRevision:1}),name:nombre.get(sid),parentId:d.parentId||null,deletedAt:null};
      if(m===d)m.name=nombre.get(sid);
      filas.set(m.id,marcarCambio(m));dest.set(sid,m);
      if(m!==d)for(const c of cs){c.movedDeckId=c.deckId=m.id;c.revision=(c.revision||0)+1;movidas.push(c);}}
    for(const [sid,m] of dest){const p=ordenTemas['#'+sid];if(p%2<1||m.extOf)continue;const main=[...dest].find(([k])=>ordenTemas['#'+k]===p-1)?.[1];if(main&&!extDe(main.id)){m.extOf=main.id;m.extOn=por.get(sid).some(c=>c.phase&&c.phase!=='new');}}
    nuevos.set(d.id,[...dest.values()].map(m=>m.id));
    if(![...dest.values()].includes(d)&&!cache.cards.some(c=>c.deckId===d.id&&!c.deletedAt)&&!cache.decks.some(x=>!x.deletedAt&&(x.parentId===d.id||x.extOf===d.id)))vacios.push({entityType:'deck',id:d.id,revision:d.revision});}
  const tareas=await getTasksForSession(db,`${todayKey()}:__global__`),de=new Map(movidas.map(c=>[c.id,c.deckId])),tx=db.transaction(['decks','cards','tasks'],'readwrite');
  for(const m of filas.values())tx.objectStore('decks').put(m);for(const c of movidas)tx.objectStore('cards').put(c);
  for(const t of tareas)if(de.has(t.cardId))tx.objectStore('tasks').put({...t,deckId:de.get(t.cardId)});
  await txComplete(tx);if(vacios.length)await softDeleteMany(db,vacios);
  const p=cache.settings.loadPlan,cambia=l=>[...new Set(l.flatMap(id=>nuevos.get(id)||[id]))];
  if(Array.isArray(p?.decks)&&p.decks.some(id=>nuevos.has(id)))await saveLoadPlan({...p,decks:cambia(p.decks),orden:cambia(p.orden||[]),createdAt:Date.now()});
  await loadCache();renderView();toast('Listo: un mazo por tema');}
async function cargarOrdenTemas(){const I=await leerIndiceMazos();if(!I)return;const n=ordenDeBases(I);if(JSON.stringify(n)===JSON.stringify(ordenTemas))return;
  ordenTemas=n;try{localStorage.setItem('mk-orden-temas',JSON.stringify(n));}catch{}treeSnapshot=buildTree(cache.decks);if(view==='library')renderView();}
// Tres bloques (Pedro, 16/12): Bomberil (el resto, con Teoría del Fuego primero), Legislación (bloque I y, al final, el Reglamento: II-29)
// y Edificaciones (II-11 a II-14). Dentro de cada uno, el orden de las bases.
function ordenDeBases(I){const o={};for(const m of I){const t=/^Bloque (I+) - Tema(s?) (\d+)/.exec(m.tema||'');if(!t)continue;const esp=t[1]==='II',n=Number(t[3]),ley=!esp||n===29,edif=esp&&n>=11&&n<=14;
  const p=(ley?2:edif?3:1)*1000+n*2+(m.tipo==='extension'?1:0)+(t[2]?.5:0);o[claveMazo(m.mazo||m.nombre)]=p;if(m.id)o['#'+m.id]=p;   /* ,5: el mazo es de dos temas seguidos (4 y 5) */}return o;}
// El número ya va delante: si el nombre también lo lleva («20. ACS»), sobra.
function nombreFila(d){const n=sinAlfa(d.name);return n.replace(/^(\d+)\.\s+(?=\S)/,(t,k)=>k===String(numTema(d))?'':t);}
function numTema(d){const p=posTema(d)%1000,n=Math.floor(p/2);return posTema(d)<1e6?(p%1?`${n}-${n+1}`:n):'·';}
function buildTree(decks){temaCartas=temasPorCartas(cache.cards,ordenTemas);const byId=new Map(decks.map(d=>[d.id,{...d,children:[]} ]));const roots=[];for(const d of byId.values()){const p=byId.get(d.parentId);if(p)p.children.push(d);else roots.push(d);}const sort=(a,prefix='')=>{a.sort((x,y)=>posTema(x)-posTema(y)||(x.order??0)-(y.order??0)||x.name.localeCompare(y.name,'es'));for(const d of a){d.fullName=prefix?`${prefix}::${d.name}`:d.name;sort(d.children,d.fullName);}};sort(roots);return roots;}
function currentDeckCards(){const ids=scopeCon(deckId);return cache.cards.filter(c=>ids.has(c.deckId)&&!c.suspended&&!c.orphan&&!c.conflict&&!c.deletedAt);}
const REVELAR='<button class="mk-reveal" data-action="reveal">Mostrar respuesta</button>';
// Botones de respuesta. Se guardan al pintar la pregunta para que al destapar no haya que calcular nada.
let notasListas=null;
function notasHTML(){const html=`${leechHTML(currentCard)}<div class="mk-ratings">${previewAnswers(currentCard,schedConfig(currentCard.id)).map(p=>`<button class="mk-rate ${p.grade}" data-action="answer" data-grade="${p.grade}" ${busy&&!adelanto?'disabled':''}><span>${esc(p.display)}</span><b>${p.label}</b></button>`).join('')}</div>`;notasListas={c:currentCard,t:Date.now(),html};return html;}
function studyHTML(){
  if(!currentCard){if(!cartasDe(currentDeckScope).length)return `<div class="mk-study-top">${studyBack()}<strong>${esc(deckName)}</strong></div><div class="mk-empty"><h3>Este mazo está vacío</h3><button class="mk-primary" data-action="library">Volver a la biblioteca</button></div>`;
    if(sessionTasks.length===0&&!waitingTask)return `<div class="mk-study-top">${studyBack()}<strong>${esc(deckName)}</strong>${fsButton()}</div>${finishBar()}<div class="mk-empty">${restDayToday()&&!(session?.extended>0)?'<h3>Hoy es tu día de descanso</h3><p>No hay nada programado. Si te apetece estudiar, puedes adelantar repasos sin perjudicar el aprendizaje.</p>':'<h3>Mazo completado por hoy</h3><p>No quedan tarjetas pendientes en la lista de hoy para este mazo.</p>'}${daySummaryHTML()}${extendHTML()}${extraAvailable.length?`<button class="mk-secondary" data-action="study-extra">Estudiar pendientes extra (${extraAvailable.length})</button>`:''}<button class="mk-primary" data-action="library">Volver a la biblioteca</button></div>`;const sin=new Set(cache.cards.filter(faltaTexto).map(c=>c.id)),faltan=sessionTasks.filter(t=>t.status==='pending'&&sin.has(t.cardId)).length;
    if(faltan)return `<div class="mk-study-top">${studyBack()}<strong>${esc(deckName)}</strong>${fsButton()}</div><div class="mk-empty"><h3>Faltan tarjetas por recibir</h3><p>${faltan===1?'La siguiente llegará':`Las ${faltan} siguientes llegarán`} cuando haya conexión.</p><button class="mk-secondary" data-action="refresh-session">Volver a intentarlo</button></div>`;
    return `<div class="mk-study-top">${studyBack()}<strong>${esc(deckName)}</strong>${fsButton()}</div><div class="mk-empty"><h3>Próximo paso pendiente</h3><p>${waitingTask?`Disponible a las ${new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',timeZone:cache.settings.timezone}).format(new Date(waitingTask.dueAt))}`:'La siguiente tarjeta todavía no ha alcanzado su vencimiento.'}</p>${extraAvailable.length?`<button class="mk-secondary" data-action="study-extra">Estudiar pendientes extra (${extraAvailable.length})</button>`:''}<button class="mk-secondary" data-action="refresh-session">Actualizar</button></div>`;}
  const counts=newAwareCounts(),notas=notasHTML();const ed=editing&&!editingHtml?editableSides(currentCard):null;const front=ed?renderFrame(ed.front,ed.css,true,currentCard):renderFrame(currentCard.frontHtml,currentCard.css,false,currentCard);const back=ed?renderFrame(ed.back,ed.css,true,currentCard):renderFrame(shownBack(currentCard),currentCard.css,false,currentCard);
  return `<div class="mk-study-top">${studyBack()}<strong>${esc(deckName)}</strong><div class="mk-study-secondary">${undoStack.length?`<button class="mk-icon mk-icon-sm" data-action="undo-answer" aria-label="Deshacer la última respuesta (Ctrl+Z)" title="Deshacer (Ctrl+Z)">${ICON.undo}</button>`:''}${miaBoton(currentCard)}<button class="mk-icon mk-icon-sm" data-action="edit-current" aria-label="Editar (E)" title="Editar (E)">${ICON.edit}</button><button class="mk-icon mk-icon-sm mk-susp" data-action="delete-current" aria-label="Eliminar la tarjeta: va a la papelera" title="Eliminar">${ICON.trash}</button>${studySpellSlotHTML()}${pasarHTML()}</div>${fsButton()}</div><div class="mk-session-line"><div class="mk-session-counts">${countsSpans(counts)}</div>${comboHTML()}</div>${progressHTML(counts)}<div class="mk-card-area"><div class="mk-frame">${revealed?back:front}</div></div>${studySpellPanelHTML()}${editing&&editingHtml?editorInlineHTML():''}<div class="mk-study-controls">${editing&&!editingHtml?inlineEditBarHTML():!revealed?REVELAR:notas}</div>`;
}
let previewVolver='search';
function previewBack(){return isFs()?'<button class="mk-back" data-action="fullscreen" aria-label="Salir de pantalla completa">‹</button>':'<button class="mk-back" data-action="back-search">‹ '+(previewVolver==='search'?'Buscar':'Extensión')+'</button>';}
function previewHTML(){
  const c=previewCard;
  if(!c)return `<div class="mk-study-top">${previewBack()}<strong>${esc(previewDeckName)}</strong>${fsButton()}</div><div class="mk-empty"><h3>No hay tarjetas en este mazo</h3></div>`;
  const ed=editing&&!editingHtml?editableSides(c):null;
  const front=ed?renderFrame(ed.front,ed.css,true,c):renderFrame(c.frontHtml,c.css,false,c),back=ed?renderFrame(ed.back,ed.css,true,c):renderFrame(shownBack(c),c.css,false,c);
  const phase=c.phase==='new'?'new':(c.phase==='learning'||c.phase==='relearning')?'learning':c.phase==='review'?'review':'';
  const total=previewList.length||1,pos=Math.max(1,previewList.findIndex(x=>x.id===c.id)+1);
  return `<div class="mk-study-top">${previewBack()}<strong>${esc(c.deckPath||c.deckName||previewDeckName)}</strong><div class="mk-study-secondary">${miaBoton(c)}<button class="mk-icon mk-icon-sm" data-action="edit-current" aria-label="Editar (E)" title="Editar (E)" ${editing?'aria-pressed="true"':''}>${ICON.edit}</button>${studySpellSlotHTML()}<button class="mk-icon mk-icon-sm" data-action="delete-card" data-id="${esc(c.id)}" aria-label="Eliminar la tarjeta: va a la papelera" title="Eliminar">${ICON.trash}</button>${pasarHTML(c)}</div>${fsButton()}</div><div class="mk-session-line"><div class="mk-session-counts"><span><span class="${phase}">${pos}</span>/${total}</span></div></div><div class="mk-card-area" data-noswipe data-preview-swipe><div class="mk-frame">${previewRevealed?back:front}</div></div>${studySpellPanelHTML()}${editing&&editingHtml?editorInlineHTML(c):''}<div class="mk-study-controls">${editing&&!editingHtml?inlineEditBarHTML():previewRevealed?'':`<button class="mk-reveal" data-action="preview-reveal">Mostrar respuesta</button>`}</div>`;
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
function deckFullName(id){
  const find=nodes=>{for(const d of nodes){if(d.id===id)return d.fullName||d.name;const r=find(d.children||[]);if(r)return r;}return '';};
  return find(treeSnapshot)||cache.decks.find(d=>d.id===id)?.name||'';
}
function openPreviewDeck(id){
  previewVolver='search';previewList=previewDeckCards(id);previewDeckName=deckFullName(id);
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
function renderFrame(html,css='',editable=false,card=null){
  const dark=cache?.settings?.cardTheme==='dark';
  // El interior de la tarjeta sigue el modo elegido en la web; solo en «Automático», el del dispositivo (4.4, 16/12).
  const tema=document.documentElement.dataset.theme,noche=tema==='dark'?'all':tema==='light'?'not all':'(prefers-color-scheme:dark)';
  // Al editar no se aclara: lo que se guarda sale de la propia tarjeta.
  const aclara=!dark&&!matchMedia(noche).matches&&mazoOscuro(css);if(aclara&&!editable){html=htmlDeDia(html);css=cssDeDia(css);}
  const nonce=uid().replace(/-/g,'');const safe=sanitizeImportedHtml(html||'');const style=String(css||'').replace(/<\/style/gi,'<\\/style')+(editable?EDIT_CSS:'');const look=cardLookCss(card,css);// Si la nota trae su propio color para la cloze (p. ej. el azul de Pedro, #aaffff), se respeta también en modo oscuro;
  // solo se cambia el azul por defecto de Anki, que no se lee sobre fondo oscuro.
  const cz=/\.cloze\s*\{[^}]*?color\s*:\s*([^;}!]+)/i.exec(String(css||'')),ownCloze=!!cz&&!/^(blue|#00f|#0000ff)$/i.test(cz[1].trim());const bridge=editable?EDIT_BRIDGE(nonce):`<script nonce="${nonce}">(()=>{let pz=0;/* Pellizco (16/12): amplía como una foto hacia el punto señalado, sin recolocar el texto. */let fo=1,ex=0,ey=0;const marco=document.createElement('i');/* ocupa la pantalla: sin él una tarjeta corta no tendría sitio para desplazarse */const foto=(v,fx,fy)=>{if(Math.abs(ex-scrollX)>1)ex=scrollX;if(Math.abs(ey-scrollY)>1)ey=scrollY;/* posición exacta: el navegador la redondea */const b=document.body,f1=fo,cx=(fx+ex)/f1,cy=(fy+ey)/f1;fo=Math.min(5,Math.max(1,v));if(f1===1&&fo>1){const q=b.getBoundingClientRect(),x=(q.left+scrollX),y=(q.top+scrollY);b.style.transformOrigin=-x+'px '+-y+'px';marco.style.cssText='position:absolute;z-index:-1;pointer-events:none;left:'+-x+'px;top:'+-y+'px;width:'+innerWidth+'px;height:'+innerHeight+'px';b.append(marco);}b.style.transform=fo===1?'':'scale('+fo+')';if(fo===1)marco.remove();ex=Math.max(0,cx*fo-fx);ey=Math.max(0,cy*fo-fy);scrollTo(ex,ey);};const pts=new Map();let d0=0,z0=1;addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const [a,b]=[...pts.values()];d0=Math.hypot(a[0]-b[0],a[1]-b[1]);z0=fo;pz=1;}},true);addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2&&d0>8){const [a,b]=[...pts.values()];foto(z0*Math.hypot(a[0]-b[0],a[1]-b[1])/d0,(a[0]+b[0])/2,(a[1]+b[1])/2);}},true);const pe=e=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);if(pz){e.stopImmediatePropagation();if(!pts.size){pz=0;d0=0;}}};addEventListener('pointerup',pe,true);addEventListener('pointercancel',pe,true);let ts=null;addEventListener('touchstart',e=>{const t=e.touches[0];ts=e.touches.length===1?{x:t.clientX,y:t.clientY,t:Date.now(),sx:scrollX}:null;},{passive:true});addEventListener('touchend',e=>{const s=ts;ts=null;if(!s||pz||e.touches.length)return;const p=e.changedTouches[0],dx=(p.clientX-s.x),dy=(p.clientY-s.y);if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.5||Date.now()-s.t>800||Math.abs(scrollX-s.sx)>2)return;const sel=getSelection();if(sel&&String(sel).length)return;parent.postMessage({monkeySwipe:dx<0?1:-1},'*');},{passive:true});addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();foto(fo*Math.exp(-Math.max(-60,Math.min(60,e.deltaY))*(e.deltaMode?.05:.008)),e.clientX,e.clientY);},{passive:false});const MU=new Map(),MT=new Map(),MI=[];const medios=m=>{for(const k in (m||{})){if(!MU.has(k)){const u=URL.createObjectURL(m[k]);MU.set(k,u);MT.set(u,k);if(/^image/.test(m[k].type)){/* ya decodificada al salir: sin salto de altura */const i=new Image();i.src=u;i.decode().catch(()=>{});MI.push(i);if(MI.length>12)MI.shift();}}}const falta=new Set();for(const el of document.querySelectorAll('[src^="monkey-media:"],[poster^="monkey-media:"]')){for(const a of ['src','poster']){const v=el.getAttribute(a);if(!v||v.indexOf('monkey-media:')!==0)continue;const u=MU.get(v);if(u){el.setAttribute(a,u);if(el.tagName==='SOURCE'&&el.parentElement&&el.parentElement.load)el.parentElement.load();}else falta.add(v);}}return [...falta];};const pide=()=>{const f=medios({});if(f.length)parent.postMessage({monkeyNeedMedia:f},'*');};const vuelta=h=>{for(const [u,k] of MT)if(h.indexOf(u)>=0)h=h.split(u).join(k);return h;};if(document.readyState==='loading')addEventListener('DOMContentLoaded',pide);else pide();addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.monkeyMedia&&!e.data.monkeyRender)medios(e.data.monkeyMedia);});let baja=false;addEventListener('scroll',()=>{const b=scrollY>8||fo>1;if(b!==baja){baja=b;parent.postMessage({monkeyBaja:b},'*');}},{passive:true});const foco=()=>setTimeout(()=>{const i=document.querySelector('[data-mk-type],[data-mk-write]');if(i)i.focus();},60);foco();addEventListener('input',e=>{const tg=e.target;if(tg&&tg.matches&&tg.matches('[data-mk-type],[data-mk-write]'))parent.postMessage({monkeyTyped:tg.value},'*');},true);addEventListener('keydown',e=>{if(!e.isTrusted)return;const k=e.key,c=e.ctrlKey||e.metaKey;{const tg=e.target;if(tg&&tg.matches&&tg.matches('input,textarea')){if(k==='Enter'&&!e.shiftKey&&tg.matches('[data-mk-type]')){e.preventDefault();parent.postMessage({monkeyTyped:tg.value,reveal:1},'*');}else if(k==='Escape')tg.blur();return;}}if(k===' '||(k==='Enter'&&!c&&!e.repeat&&!e.target.closest?.('a,button,summary'))||k==='1'||k==='2'||k==='3'||k==='ArrowLeft'||k==='ArrowRight'||(!c&&(k==='f'||k==='F'||k==='e'||k==='E'))||k==='Escape'||(c&&(k==='z'||k==='Z'))){if(k!=='Escape')e.preventDefault();parent.postMessage({monkeyKey:k,ctrl:c},'*');}},true);let lt=0,lx=0,ly=0,sx=0,sy=0,st=0;addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;sx=e.clientX;sy=e.clientY;st=Date.now();},true);addEventListener('pointerup',e=>{if(e.pointerType!=='touch')return;const dx=e.clientX-sx,dy=e.clientY-sy,dt=Date.now()-st;if(Math.abs(dx)>=50&&Math.abs(dx)>Math.abs(dy)*1.3&&dt<1000){lt=0;parent.postMessage({monkeySwipe:dx<0?1:-1},'*');return;}const t=Date.now();if(t-lt<330&&Math.abs(e.clientX-lx)<40&&Math.abs(e.clientY-ly)<40){lt=0;parent.postMessage({monkeyDbl:1},'*');}else{lt=t;lx=e.clientX;ly=e.clientY;parent.postMessage({monkeyTap:1},'*');}},true);addEventListener('message',e=>{if(e.source!==parent||!e.data)return;if(e.data.monkeyRender){const r=e.data.monkeyRender,st=document.querySelectorAll('style');r.styles.forEach((t,i)=>{if(st[i])st[i].textContent=t;});document.body.className=r.cls;document.body.innerHTML=r.body;if(e.data.monkeyMedia)medios(e.data.monkeyMedia);pide();if(r.pregunta)foto(1,0,0);/* tarjeta nueva: sin la ampliación de la anterior (Pedro, 16/12) */scrollTo(0,0);foco();}if(typeof e.data.monkeyScroll==='number')scrollBy({top:e.data.monkeyScroll,behavior:'smooth'});});})();<\/script>`;
  const csp=`default-src 'none'; img-src blob: data:; media-src blob: data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'`;
  return `<iframe class="mk-content-frame${dark?' mk-dark':''}${aclara&&editable?' mk-osc':''}" data-kind="${editable?'ed':'ro'}" sandbox="allow-scripts" title="Contenido de tarjeta" srcdoc="${esc(`<!doctype html><html><head><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name=viewport content="width=device-width,initial-scale=1"><style>html{scrollbar-width:none${editable?'':';touch-action:pan-x pan-y'}}html::-webkit-scrollbar{display:none}body{font:17px/1.6 system-ui,sans-serif;color:#222;margin:18px;overflow-wrap:anywhere}img,video{max-width:100%;height:auto}.cloze{font-weight:700;color:#2764a5} ${style} ${look} ${dark?'html,body,body.card{background:#1f1f1f!important;color:#e9e9e9!important}'+(ownCloze?'':'.cloze{color:#8fc9cb}'):'@media '+noche+'{html,body,body.card{background:transparent!important;color:#e9e9e9!important}'+(ownCloze?'':'.cloze{color:#8fc9cb}')+'}'}</style></head><body class="card">${bridge.replace('(()=>{',"(()=>{if("+dark+"||matchMedia('"+noche+"').matches)document.body.classList.add('nightMode','night_mode');")}${safe}</body></html>`)}"></iframe>`;
}
function sanitizeImportedHtml(html){const doc=new DOMParser().parseFromString(`<body>${html}</body>`,'text/html');doc.querySelectorAll('script,iframe,object,embed,form,base,meta[http-equiv]').forEach(x=>x.remove());for(const el of doc.body.querySelectorAll('*')){for(const a of [...el.attributes]){if(/^on/i.test(a.name)||a.name==='srcdoc'||/^(javascript|vbscript):/i.test(a.value.trim()))el.removeAttribute(a.name);if(['href','src','xlink:href'].includes(a.name)&&/^https?:/i.test(a.value))el.removeAttribute(a.name);}}return doc.body.innerHTML;}
// (12/12) Se pintan los resultados de 100 en 100 (antes, miles de filas en cada letra: ~2 s en el móvil). «Ver todas» usa la lista completa.
const BUSCA_PAGINA=100;let buscaMostrados=BUSCA_PAGINA;
function masResultadosHTML(){const resto=searchResults.length-buscaMostrados;return resto>0?`<button class="mk-secondary mk-results-more" data-action="search-more">Mostrar ${Math.min(resto,BUSCA_PAGINA)} más · quedan ${resto}</button>`:'';}
// Resultados agrupados por tema (Pedro, 16/12). Las tarjetas de una extensión salen en el grupo de su mazo.
let buscaBloque=0,buscaGrupos=[];
function agrupar(L){const porId=new Map(cache.decks.map(d=>[d.id,d])),G=new Map(),memo=new Map(),temario=cache.decks.some(d=>posTema(d)<1e6);
  const de=id=>{if(memo.has(id))return memo.get(id);let d=porId.get(id);const m=d?.extOf&&porId.get(d.extOf);if(m&&!m.deletedAt)d=m;let a=d,k=0;while(a&&posTema(a)===1e6&&k++<30)a=porId.get(a.parentId);
    const g={id:d?.id||'',num:a===d&&d?numTema(d):'·',nombre:sinAlfa(d?.name)||'Sin mazo',pos:a?posTema(a):1e6,bloque:!temario?0:a?Math.floor(posTema(a)/1000):1,L:[]},o=G.get(g.id)||g;G.set(g.id,o);memo.set(id,o);return o;};
  for(const c of L)de(c.deckId).L.push(c);
  return [...G.values()].filter(g=>g.L.length).sort((x,y)=>x.pos-y.pos||x.nombre.localeCompare(y.nombre,'es',{numeric:true}));}
function ponResultados(L){buscaGrupos=agrupar(L);if(buscaBloque&&!buscaGrupos.some(g=>g.bloque===buscaBloque))buscaBloque=0;
  searchResults=buscaGrupos.filter(g=>!buscaBloque||g.bloque===buscaBloque).flatMap(g=>g.L);if(!searchResults.some(c=>c.id===previewCard?.id))previewCard=searchResults[0]||null;}
const buscaAncho=()=>matchMedia('(min-width:1000px)').matches;
// Palabras buscadas, sin operadores ni campos, para señalarlas en el texto.
const buscaTerminos=()=>(searchQuery.replace(/-?\b[a-z]+:("[^"]*"|\S+)/gi,' ').match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>!/^(AND|OR|NOT)$/.test(t)&&(t.length>1||/\d/.test(t))).map(normalizeSearch);
function senala(texto,T){const t=texto.normalize('NFC'),n=normalizeSearch(t);if(!T.length||n.length!==t.length)return {html:esc(texto),hay:false};const m=new Uint8Array(t.length);let hay=false;
  for(const x of T)for(let i=n.indexOf(x);i>=0;i=n.indexOf(x,i+x.length)){m.fill(1,i,i+x.length);hay=true;}
  let h='';for(let i=0;i<t.length;){let j=i;while(j<t.length&&m[j]===m[i])j++;h+=m[i]?`<mark>${esc(t.slice(i,j))}</mark>`:esc(t.slice(i,j));i=j;}return {html:h,hay};}
function filaResultado(c,T){const q=senala(corta(preguntaDe(c),160)||'Imagen',T);let sub='';
  if(!q.hay&&T.length){const a=respuestaDe(c),k=Math.min(...T.map(x=>normalizeSearch(a).indexOf(x)).filter(x=>x>=0)),i=Math.max(0,k-30);if(Number.isFinite(k))sub=senala((i?'…':'')+corta(a.slice(i?a.indexOf(' ',i)+1:0),90),T).html;}
  const fase=c.phase==='new'?'new':classifyCard({...c,suspended:false,buried:false})||'learning';
  return `<div class="mk-fila${c.id===previewCard?.id?' sel':''}"><button data-action="preview-card" data-id="${esc(c.id)}"><i class="${fase}" aria-hidden="true"></i><span>${q.html}${sub?`<small>${sub}</small>`:''}</span></button>${c.deletedAt?`<button class="mk-quiet" data-action="restore-card" data-id="${esc(c.id)}">Restaurar</button>`:c.suspended?`<button class="mk-quiet" data-action="suspend-card" data-id="${esc(c.id)}">Reactivar</button>`:''}</div>`;}
function searchResultRows(){const T=buscaTerminos(),F=[1,2,3].map(b=>[b,buscaGrupos.filter(g=>g.bloque===b).reduce((n,g)=>n+g.L.length,0)]).filter(x=>x[1]),total=buscaGrupos.reduce((n,g)=>n+g.L.length,0);let quedan=buscaMostrados;
  if(!total)return '<div class="mk-empty"><h3>Ninguna tarjeta coincide</h3></div>';
  const filtros=F.length>1?`<div class="mk-filtros" role="group" aria-label="Bloque">${[[0,total],...F].map(([b,n])=>`<button data-action="busca-bloque" data-id="${b}" aria-pressed="${b===buscaBloque}">${b?BLOQUES[b]:'Todas'} ${n}</button>`).join('')}</div>`:'';
  return filtros+buscaGrupos.filter(g=>!buscaBloque||g.bloque===buscaBloque).map(g=>{if(quedan<=0)return '';const L=g.L.slice(0,quedan);quedan-=L.length;
    return `<section class="mk-grupo"><h3>${g.num==='·'?'':`<span>${g.num}</span>`}<b>${esc(g.nombre)}</b><em>${g.L.length}</em></h3><div>${L.map(c=>filaResultado(c,T)).join('')}</div></section>`;}).join('')+masResultadosHTML();}
// En el ordenador, la tarjeta elegida se ve entera al lado de la lista.
function buscaPanelHTML(){const c=previewCard;if(!searchQuery||!c||!buscaAncho())return '';
  return `<div class="mk-panel-cab"><span>${esc(String(c.deckPath||c.deckName||'').split('::').map(sinAlfa).pop())}</span>${c.deletedAt?'':`<button class="mk-icon mk-icon-sm" data-action="preview-edit" aria-label="Editar" title="Editar">${ICON.edit}</button><button class="mk-icon mk-icon-sm" data-action="delete-card" data-id="${esc(c.id)}" aria-label="Eliminar: va a la papelera" title="Eliminar">${ICON.trash}</button>`}</div><div class="mk-card-area"><div class="mk-frame">${renderFrame(shownBack(c),c.css,false,c)}</div></div>`;}
function pintaBusqueda(){const q=!!searchQuery,res=$('.mk-results',root),dirs=$('.mk-busca>.mk-deck-list',root),pan=$('.mk-panel',root);if(res){res.innerHTML=q?searchResultRows():'';res.hidden=!q;}if(dirs)dirs.hidden=q;$('.mk-busca',root)?.classList.toggle('dos',q&&!!searchResults.length);$('[data-action=busca-borra]',root)?.toggleAttribute('hidden',!q);pintaPanel(pan);}
function pintaPanel(pan=$('.mk-panel',root)){if(!pan)return;const h=buscaPanelHTML(),k=h?previewCard.id+':'+(previewCard.revision||0):'';if(pan.dataset.k===k)return;pan.dataset.k=k;pan.innerHTML=h;if(h)hydrateFrames();pintaMia();}
function searchHTML(){treeSnapshot=buildTree(cache.decks.filter(d=>!d.deletedAt&&!isEmptyDefault(d)));const q=!!searchQuery;
  return `<div class="mk-b-cab"><button class="mk-back" data-action="library">‹ Monkey</button></div><div class="mk-busca${q&&searchResults.length?' dos':''}"><div class="mk-campo">${ICON.search}<input class="mk-search-input" id="mk-search-q" value="${esc(searchQuery)}" placeholder="Buscar en tus tarjetas" aria-label="Buscar en tus tarjetas" autocomplete="off"><button data-action="busca-borra" aria-label="Borrar la búsqueda"${q?'':' hidden'}>×</button></div><div class="mk-search-hint" role="status"></div><div class="mk-results"${q?'':' hidden'}>${q?searchResultRows():''}</div><div class="mk-deck-list"${q?' hidden':''}>${treeRows(treeSnapshot,0,'preview-deck')}</div><aside class="mk-panel" aria-label="Tarjeta">${buscaPanelHTML()}</aside></div>`;}
function plain(s){return String(s||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();}
// Configuración por bloques (12/12): «Tu plan», «Al estudiar» y «Avanzado» (cerrado). Cada cambio se guarda solo;
// los botones − / + esperan un momento antes de guardar para no recolocar las tarjetas en cada pulsación.
let cfgAdv=false,cfgPend=null,cfgT=null;
const cfgActual=()=>({...cache.settings,...(cfgPend||{})});
const cfgPaso=(v,dir,paso)=>dir>0?v+paso(v):v-paso(v-1);
function cfgLater(patch,ms=700){cfgPend={...(cfgPend||{}),...patch};clearTimeout(cfgT);cfgT=setTimeout(cfgFlush,ms);if(view==='settings')renderView();}
function cfgFlush(){clearTimeout(cfgT);const p=cfgPend;cfgPend=null;if(p)return ajustar(p).catch(showError);}
function hayTeclear(){return cache.cards.some(c=>!c.deletedAt&&/<mk-cmp /.test(c.backHtml||''));}
function finNuevas(q,week){const n=cache.cards.filter(c=>c.phase==='new'&&!c.deletedAt&&!c.suspended).length;if(!q||!n)return '';let got=0;const t0=dayNumber(todayKey());
  for(let d=0;d<1100;d++){const k=keyFromDayNumber(t0+d);got+=Math.ceil(q*effectiveFactor(k,week));if(got>=n)return new Date(k+'T12:00:00Z').toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).replace('.','');}return '';}
function settingsHTML(){const c=cfgActual(),fs=c.scheduler==='fsrs',tope=fs?Math.round(Number(c.fsrsMaxInterval)||365):Math.round(Number(c.maxInterval)||16),pq=planQuota(todayKey()),nl=c.globalNewLimit,fin=pq==null&&nl!=null?finNuevas(nl,c.week):'',tol={...TOLERANCIA_DEFECTO,...(c.typeTolerance||{})};
  const step=(act,val,unit='',label='')=>`<div class="mk-cfg-step"><button data-action="${act}" data-d="-1" aria-label="Menos ${label}">−</button><output>${val}${unit?`<span>${unit}</span>`:''}</output><button data-action="${act}" data-d="1" aria-label="Más ${label}">+</button></div>`;
  const seg=(act,opts,cur)=>`<div class="mk-cfg-seg" role="group">${opts.map(([v,l])=>`<button data-action="${act}" data-id="${v}" class="${String(cur)===String(v)?'on':''}" aria-pressed="${String(cur)===String(v)}">${l}</button>`).join('')}</div>`;
  const dia=v=>v>=1?'f':v>0?'h':'r';
  return `<div class="mk-view-head"><button class="mk-back" data-action="library">‹ Biblioteca</button><h2>Configuración</h2><span class="mk-cfg-ok" aria-live="polite"></span></div><div class="mk-cfg">
<section class="mk-cfg-blk"><h3>Tu plan</h3>
<div class="mk-cfg-row col"><b>Método</b>${seg('cfg-sched',[['monkey','Monkey'],['fsrs','FSRS de Anki']],fs?'fsrs':'monkey')}<small>${fs?'Aprende de tus respuestas y te saca cada tarjeta justo antes de que la olvides.':'Cada acierto sube la tarjeta un escalón y cada fallo la baja unos pocos, sin volver al principio.'}</small></div>
${fs?`<div class="mk-cfg-row col"><span class="l"><b>Retención</b><small>Cuántas quieres recordar al repasarlas.</small></span>${seg('cfg-ret',[['0.9','90 %'],['0.95','95 %']],Number(c.desiredRetention)===.95?'0.95':'0.9')}</div>`:''}
<div class="mk-cfg-row"><span class="l"><b>Cada tarjeta vuelve</b><small>como mucho a los ${tope} días, contando los descansos</small></span>${step('cfg-tope',tope,'días','días')}</div>
<div class="mk-cfg-row"><span class="l"><b>Nuevas al día</b><small>${pq!=null?'Las marca «Repartir la carga».':nl==null?'Todas las que haya.':fin?`Terminas las nuevas el ${fin}`:''}</small></span>${pq!=null?`<span class="mk-cfg-val">${pq}</span>`:step('cfg-new',nl==null?'Todas':nl,'','nuevas')}</div>
<div class="mk-cfg-row"><span class="l"><b>Techo al día</b><small>${Number(c.techoDia)>0?'Si tocan más, esperan las que mejor te sabes, aunque pasen del máximo.':'Te salen todas las que tocan.'}</small></span>${step('cfg-techo',Number(c.techoDia)>0?c.techoDia:'Sin techo','','tarjetas')}</div>
<div class="mk-cfg-row col"><span class="l"><b>Tu semana</b><small>Toca un día para cambiarlo.</small></span><div class="mk-cfg-week">${[1,2,3,4,5,6,0].map(d=>{const v=Number(c.week?.[d]??1);return `<button data-action="cfg-wd" data-id="${d}" class="${dia(v)}" aria-label="${WD_NAMES[d]}: ${v>=1?'jornada entera':v>0?'media jornada':'descanso'}"><i></i>${'DLMXJVS'[d]}</button>`;}).join('')}</div><div class="mk-cfg-leg"><span class="f"><i></i>Entera</span><span class="h"><i></i>Media</span><span class="r"><i></i>Descanso</span></div></div>
<label class="mk-cfg-row"><b>Examen</b><input id="mk-exam" type="date" value="${esc(c.examDate||'')}" min="${todayKey()}"></label>
<button class="mk-cfg-ask" data-action="guiado">Configurar con preguntas</button></section>
<section class="mk-cfg-blk"><h3>Al estudiar</h3>
<label class="mk-cfg-row"><span class="l"><b>Vibrar al responder</b><small>Solo en este dispositivo.</small></span><input id="mk-vibra" class="mk-cfg-sw" type="checkbox" ${vibraOn()?'checked':''}></label>
<div class="mk-cfg-row col"><b>Fondo de las tarjetas</b>${seg('cfg-theme',[['auto','Como la web'],['dark','Siempre oscuro']],c.cardTheme==='dark'?'dark':'auto')}</div></section>
<details class="mk-cfg-blk mk-cfg-adv" ${cfgAdv?'open':''}><summary data-action="cfg-adv">Avanzado</summary>
<div class="mk-cfg-row"><span class="l"><b>Mínimo de nuevas con atraso</b><small>Las que entran aunque vayas retrasado.</small></span>${step('cfg-minnew',c.minimumNewWithBacklog||0,'','mínimo')}</div>
${hayTeclear()?`<div class="mk-cfg-row col"><b>Al teclear la respuesta, perdonar</b><div class="mk-cfg-chips">${[['mayusculas','Mayúsculas'],['tildes','Tildes'],['signos','Signos y espacios']].map(([k,n])=>`<button data-action="cfg-tol" data-id="${k}" class="${tol[k]?'on':''}" aria-pressed="${!!tol[k]}">${n}</button>`).join('')}</div></div>`:''}
<div class="mk-cfg-row col">${datesHTML(c)}</div>
<label class="mk-cfg-row"><b>Zona horaria</b><input id="mk-timezone" value="${esc(c.timezone)}"></label></details>
<button class="mk-cfg-blk mk-cfg-link" data-action="statistics">Estadísticas <span>›</span></button>
${trashHTML()}</div>`;}
// Botones de la Configuración (12/12).
function accionCfg(a,b){const c=cfgActual(),fs=c.scheduler==='fsrs',d=Number(b.dataset.d)||0,id=b.dataset.id;
  switch(a){
    case'cfg-sched':if((id==='fsrs')!==fs)ajustar({scheduler:id,schedulerChosen:true,...(id==='fsrs'&&!c.fsrsMaxInterval?{fsrsMaxInterval:Math.round(Number(c.maxInterval)||16)}:{})}).catch(showError);return true;
    case'cfg-ret':ajustar({desiredRetention:Number(id)}).catch(showError);return true;
    case'cfg-theme':ajustar({cardTheme:id==='dark'?'dark':'auto'}).catch(showError);return true;
    case'cfg-tol':{const t={...TOLERANCIA_DEFECTO,...(c.typeTolerance||{})};t[id]=!t[id];ajustar({typeTolerance:t}).catch(showError);return true;}
    case'cfg-tope':{const k=fs?'fsrsMaxInterval':'maxInterval',v=Math.round(Number(c[k])||(fs?365:16)),n=Math.max(2,Math.min(fs?3650:60,cfgPaso(v,d,x=>x<30?1:x<90?5:30)));if(n!==v)cfgLater({[k]:n});return true;}
    case'cfg-new':{const v=c.globalNewLimit,n=v==null?20:Math.max(0,Math.min(100000,cfgPaso(Number(v)||0,d,x=>x<20?1:5)));cfgLater({globalNewLimit:n});return true;}
    case'cfg-techo':{const v=Number(c.techoDia)||0,n=!v?(d>0?tarjetasDia()||800:0):Math.max(0,Math.min(5000,v+d*50));if(n!==v)cfgLater({techoDia:n<50?0:n});return true;}
    case'cfg-minnew':{const v=Number(c.minimumNewWithBacklog)||0,n=Math.max(0,Math.min(100,v+d));if(n!==v)cfgLater({minimumNewWithBacklog:n});return true;}
    case'cfg-wd':{const w={...(c.week||{})},v=Number(w[id]??1);w[id]=v>=1?.5:v>0?0:1;if([1,2,3,4,5,6,0].every(k=>Number(w[k]??1)===0)){showError(new Error('Deja al menos un día de estudio en la semana.'));return true;}cfgLater({week:w},900);return true;}
    case'cfg-adv':cfgAdv=!cfgAdv;return true;}
  return false;}
// Guarda un cambio de la Configuración y recoloca las tarjetas si hace falta (tope, método, semana o zona horaria).
async function ajustar(patch){const old=cache.settings,c={...old,...patch};
  const calendarChanged=('week' in patch||'timezone' in patch)&&(c.timezone!==old.timezone||[1,2,3,4,5,6,0].some(k=>Number(c.week?.[k]??1)!==Number(old.week?.[k]??1)));
  const before=maxGap();await coleccion.ajustar(calendarChanged?{...patch,calendarConfigVersion:(old.calendarConfigVersion||1)+1}:patch);
  if(calendarChanged||maxGap()!==before||c.scheduler!==old.scheduler)await capStrict();
  if(calendarChanged){await rebalanceAll();if(c.loadPlan)await refreshLoadPlan(true);}
  if(view==='settings')renderView();savedFeedback();}
// Previsión de las estadísticas (9/12): modelo de carga esperada (reparto.js) con las nuevas que entrarán cada día.
function previsionStats(today){const week={...cache.settings.week},pd=planQuota(today)!=null?planDecks():null;
  const nuevasDia=day=>{const f=effectiveFactor(day,week);if(f<=0)return 0;let q=planQuota(day);
    if(q==null){const g=cache.settings.globalNewLimit;if(g!=null)q=Math.ceil(g*f);else{const ds=cache.decks.filter(d=>!d.deletedAt&&cache.cards.some(c=>c.deckId===d.id&&c.phase==='new'));const ls=ds.map(deckLimitOf);q=ls.length&&ls.every(v=>v!=null)?Math.ceil(ls.reduce((a,b)=>a+b,0)*f):null;}}
    if(day===today&&q!=null)q=Math.max(0,q-introducedToday());return q;};
  const cards=pd?cache.cards.filter(c=>c.phase!=='new'||pd.has(c.deckId)):cache.cards;
  try{return previsionCarga({cards,today,days:16,config:cache.settings,fail:failRates(),nuevasDia});}catch(e){console.warn('[Monkey] previsión',e);return [];}}
// «Cómo vas» (12/12): un color por mazo según cuánto aciertas al repasar (últimos 30 días; las extensiones cuentan con su mazo).
// Verde 90 % o más, ámbar 80–89 %, rojo menos; con menos de 20 repasos, sin color. Los que más flojean, primero.
function comoVasHTML(now){const desde=now-30*DAY_MS,mazoDe=new Map(),porId=new Map(cache.decks.map(d=>[d.id,d]));
  for(const c of cache.cards){const d=porId.get(c.deckId);mazoDe.set(c.id,d?.extOf||c.deckId);}
  const acc=new Map();for(const r of cache.reviews||[]){if(!(Number(r.answeredAt)>=desde)||r.fromPhase==='new')continue;const id=mazoDe.get(r.cardId);if(!id)continue;const a=acc.get(id)||[0,0];a[0]++;if(r.grade!=='again')a[1]++;acc.set(id,a);}
  const filas=[...acc].map(([id,[n,ok]])=>({nombre:nombreMazo(porId.get(id))||'Mazo',n,p:Math.round(ok/n*100)})).sort((a,b)=>(a.n<20)-(b.n<20)||a.p-b.p);
  if(!filas.length)return '';
  return `<section class="mk-comovas"><h3>Cómo vas</h3><ul>${filas.map(x=>{const t=x.n<20?'poco':x.p>=90?'bien':x.p>=80?'medio':'flojo';return `<li class="${t}"><span class="mk-cv-n">${esc(x.nombre)}</span><i class="mk-cv-bar"><b style="width:${x.n<20?0:x.p}%"></b></i><strong>${x.n<20?'—':x.p+' %'}</strong></li>`;}).join('')}</ul></section>`;}
function statisticsHTML(){
  const now=Date.now(),timezone=cache.settings.timezone||'Europe/Madrid',today=localDayKey(now,timezone),activeCards=cache.cards.filter(c=>!c.deletedAt),eligible=activeCards.filter(c=>!c.suspended&&!c.orphan&&!c.conflict),stats=eligible.map(c=>masteryIndex(c)),avg=stats.length?Math.round(stats.reduce((n,x)=>n+x.value,0)/stats.length):50;
  const phases={new:0,learning:0,review:0};for(const c of eligible){const p=classifyCard(c);if(p)phases[p]++;}
  const overdue=eligible.filter(c=>c.phase!=='new'&&!espera(c)&&(c.dueKind==='short'?(Number(c.dueAt)||Infinity)<=now:!!c.dueDay&&c.dueDay<today)).length;
  const intervals=[{label:'Sin intervalo',test:v=>v<=0},{label:'Menos de 1 día',test:v=>v>0&&v<1},{label:'1–3 días',test:v=>v>=1&&v<=3},{label:'4–7 días',test:v=>v>=4&&v<=7},{label:'8–16 días',test:v=>v>=8&&v<=16},{label:'17–30 días',test:v=>v>=17&&v<=30},{label:'Más de 30 días',test:v=>v>30}].map(x=>({...x,count:eligible.filter(c=>x.test(Number(c.nominalInterval)||0)).length}));
  const masteryBands=[{label:'0–19',min:0,max:19},{label:'20–39',min:20,max:39},{label:'40–59',min:40,max:59},{label:'60–79',min:60,max:79},{label:'80–100',min:80,max:100}].map(b=>({...b,count:stats.filter(x=>x.value>=b.min&&x.value<=b.max).length}));
  const limits=Object.fromEntries(cache.decks.map(d=>[d.id,deckLimitOf(d)]));if(!treeSnapshot.length)treeSnapshot=buildTree(cache.decks);
  const forecast=buildForecast({cards:cache.cards,startDay:today,days:16,config:cache.settings,deckLimits:limits,deckPriority:flattenDeckTree(treeSnapshot),observedCosts:cache.observedCosts}),todayPlan=forecast[0]||{tasks:[],deferred:[],remaining:0,theoreticalLoadCost:0};
  const dailyMap=new Map(cache.daily.map(d=>[d.day,d]));const byDay=new Map();for(const r of cache.reviews){const key=localDayKey(Number(r.answeredAt)||0,timezone);if(!key||key<'2000-01-01')continue;const x=byDay.get(key)||{responses:0,again:0,hard:0,good:0,cards:new Set()};x.responses++;x.cards.add(r.cardId);if(r.grade==='again')x.again++;else if(r.grade==='hard')x.hard++;else if(r.grade==='good')x.good++;byDay.set(key,x);}
  const dayKeys=[];const [yy,mm,dd]=today.split('-').map(Number);for(let n=29;n>=0;n--){const d=new Date(Date.UTC(yy,mm-1,dd-n));dayKeys.push(d.toISOString().slice(0,10));}
  const dailyRows=dayKeys.map(day=>{const x=byDay.get(day)||{responses:0,again:0,hard:0,good:0,cards:new Set()},stored=dailyMap.get(day)||{};const distinct=new Set([...x.cards,...(stored.distinctCards||[])]);return {day,responses:Math.max(x.responses,Number(stored.responses)||0)+(cache.remoteDaily?.[day]||0),distinct:distinct.size,newIntroduced:Number(stored.newIntroduced)||0,again:x.again,hard:x.hard,good:x.good};});
  const recent=dailyRows.slice(-14),maxResponses=Math.max(1,...recent.map(x=>x.responses)),totalResponses=cache.reviews.length||cache.cards.reduce((n,c)=>n+(c.totalResponses||0),0),distinctReviewed=new Set(cache.reviews.map(r=>r.cardId)).size,newIntroduced=cache.daily.reduce((n,d)=>n+(Number(d.newIntroduced)||0),0),longResponses=cache.daily.reduce((n,d)=>n+(Number(d.longResponses)||0),0),avgRecent=stats.length?Math.round(stats.reduce((n,x)=>n+x.recent,0)/stats.length*100):50,avgHistorical=stats.length?Math.round(stats.reduce((n,x)=>n+x.historical,0)/stats.length*100):50,avgTrend=stats.length?Math.round(stats.reduce((n,x)=>n+x.trend,0)/stats.length*100):0,avgRegularity=stats.length?Math.round(stats.reduce((n,x)=>n+x.regularity,0)/stats.length*100):100;
  const intervalsHTML=intervals.map(x=>`<div class="mk-stat-bar-row"><span>${esc(x.label)}</span><i><b style="width:${eligible.length?Math.round(x.count/eligible.length*100):0}%"></b></i><strong>${x.count.toLocaleString('es-ES')}</strong></div>`).join('');
  const masteryHTML=masteryBands.map(x=>`<div class="mk-stat-bar-row"><span>${x.label}</span><i><b style="width:${eligible.length?Math.round(x.count/eligible.length*100):0}%"></b></i><strong>${x.count.toLocaleString('es-ES')}</strong></div>`).join('');
  const historyHTML=recent.map(x=>`<div class="mk-history-row"><span>${esc(x.day.slice(5))}</span><b>${x.responses}</b><small>${x.distinct} tarjetas · ${x.newIntroduced} nuevas · ${x.again}/${x.hard}/${x.good}</small><i><b style="width:${Math.round(x.responses/maxResponses*100)}%"></b></i></div>`).join('');
  const prev=previsionStats(today),pmx=Math.max(1,...prev.map(d=>d.total)),r0=n=>Math.round(n).toLocaleString('es-ES');
  const forecastHTML=prev.map((d,i)=>{const h=v=>`${(v/pmx*100).toFixed(1)}%`,lbl=i===0?'hoy':new Date(d.day+'T12:00:00Z').toLocaleDateString('es-ES',{weekday:'narrow',day:'numeric',timeZone:'UTC'});
    return `<div class="mk-fc-d${d.factor<=0?' rest':''}" title="${fmtDay(d.day)}: ${d.factor<=0?'descanso':`${r0(d.total)} tarjetas (${r0(d.nuevas)} nuevas, ${r0(d.rojas)} rojas, ${r0(d.verdes)} verdes)`}"><b>${d.factor<=0?'–':r0(d.total)}</b><div class="mk-fc-col"><i class="v" style="height:${h(d.verdes)}"></i><i class="r" style="height:${h(d.rojas)}"></i><i class="n" style="height:${h(d.nuevas)}"></i></div><span>${lbl}</span></div>`;}).join('');
  return `<div class="mk-view-head"><button class="mk-back" data-action="settings">‹ Configuración</button><h2>Estadísticas</h2></div>
  ${comoVasHTML(now)}<div class="mk-stat-grid"><div><b>${activeCards.length.toLocaleString('es-ES')}</b><span>Tarjetas</span></div><div><b>${avg}</b><span>Dominio medio</span></div><div><b>${phases.new}</b><span>Nuevas</span></div><div><b>${phases.learning}</b><span>Aprendizaje</span></div><div><b>${phases.review}</b><span>Revisión</span></div><div><b>${totalResponses.toLocaleString('es-ES')}</b><span>Respuestas</span></div><div><b>${distinctReviewed.toLocaleString('es-ES')}</b><span>Tarjetas repasadas</span></div><div><b>${newIntroduced.toLocaleString('es-ES')}</b><span>Nuevas introducidas</span></div><div><b>${overdue.toLocaleString('es-ES')}</b><span>Atrasadas</span></div><div><b>${longResponses.toLocaleString('es-ES')}</b><span>Respuestas de revisión</span></div><div><b>${avgRecent}</b><span>Reciente (R)</span></div><div><b>${avgHistorical}</b><span>Histórico (H)</span></div><div><b>${avgTrend>0?'+':''}${avgTrend}</b><span>Tendencia (R − H)</span></div><div><b>${avgRegularity}</b><span>Regularidad</span></div><div><b>${Math.round(todayPlan.theoreticalLoadCost||0)}</b><span>Carga teórica estimada</span></div></div>
  <section class="mk-stat-section"><h3>Actividad · últimos 14 días</h3><div class="mk-history">${historyHTML}</div><p class="mk-muted">En cada fila: respuestas · tarjetas distintas · nuevas introducidas · Otra vez / Difícil / Bien.</p></section>
  <div class="mk-stat-columns"><section class="mk-stat-section"><h3>Distribución de intervalos</h3><div class="mk-stat-bars">${intervalsHTML}</div></section><section class="mk-stat-section"><h3>Distribución del dominio</h3><div class="mk-stat-bars">${masteryHTML}</div></section></div>
  <section class="mk-stat-section"><h3>Previsión de 16 días</h3><div class="mk-fc">${forecastHTML}</div><div class="mk-rep-legend mk-fc-leg"><span><i class="n"></i>Nuevas</span><span><i class="r"></i>Rojas</span><span><i class="v"></i>Verdes</span></div><p class="mk-muted">Tarjetas distintas que tocarán cada día. Cuenta las que ya tienes programadas, las nuevas que entrarán (según tu reparto o tu límite) y los repasos que irán generando, con tu porcentaje real de fallos de los últimos 30 días.</p></section>
  ${leechListHTML()}<p class="mk-muted">El dominio se calcula con el historial permanente disponible y no modifica los intervalos del algoritmo. Las tarjetas suspendidas, huérfanas o en conflicto se excluyen de la distribución operativa.</p>`;
}
function transferHTML(){return `<div class="mk-view-head"><button class="mk-back" data-action="library">‹ Biblioteca</button><h2>Sincronización y copias</h2></div><div class="mk-transfer">${syncInfoHTML()}<div id="mk-conflicts"></div><h3 class="mk-sub">Copia de seguridad</h3><p class="mk-muted">Por si acaso: guarda en un archivo <code>.monkey</code> todo lo de este dispositivo (mazos, imágenes y progreso) y podrás restaurarlo cuando quieras.</p><button class="mk-primary" data-action="export-backup">Exportar copia</button><button class="mk-secondary" data-action="choose-restore">Restaurar copia</button><div id="mk-transfer-status"></div></div>`;}
// ===== Crear y editar con tipos de nota (9/12, MASTER §5.2) =====
// La tarjeta se edita tal como se estudia: el mismo marco y el mismo aspecto, y se escribe directamente sobre ella.
let draft=null,typedAnswer=null,typedFor=null,deviceIdMemo=null;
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
    <div class="mk-io-fields"><label>Encabezado<div class="mk-rich" contenteditable="true" data-io-f="Encabezado" data-ph="Opcional">${d.campos.Encabezado||''}</div></label><label>Extra (se ve al responder)<div class="mk-rich" contenteditable="true" data-io-f="Extra" data-ph="Opcional">${d.campos.Extra||''}</div></label></div>
    <p class="mk-muted">Arrastra sobre la imagen para tapar una zona. Las zonas del mismo grupo forman una tarjeta. Toca una zona para elegirla y cambiarle el grupo o borrarla.</p></div>`;}
function creadorExtrasHTML(){const d=draft,t=TIPOS[d.tipo];
  if(d.tipo==='mk-basic-optrev')return `<label class="mk-cr-switch"><input type="checkbox" data-cr-flag="Invertida"${d.campos.Invertida?' checked':''}><span>Crear también la tarjeta invertida (respuesta → pregunta)</span></label>`;
  if(t.cloze)return `<div class="mk-cr-tools"><button type="button" class="mk-tbtn" data-action="cr-cloze" data-n="nuevo" title="Ctrl+Mayús+C"><span>Ocultar en un hueco nuevo</span></button><button type="button" class="mk-tbtn" data-action="cr-cloze" data-n="mismo" title="Ctrl+Mayús+Alt+C"><span>Ocultar en el mismo hueco</span></button><span class="mk-cr-hint">Selecciona texto en la tarjeta. Cada número de hueco es una tarjeta.</span></div>`;
  if(t.teclear)return `<p class="mk-muted mk-cr-note">Al estudiar tecleas la respuesta y se corrige letra a letra. Qué se ignora (mayúsculas, tildes, signos) se elige en Configuración.</p>`;
  if(t.escribir)return `<p class="mk-muted mk-cr-note">Al estudiar escribes tu respuesta; al mostrarla ves las dos juntas y los términos clave que has incluido.</p>`;
  if(t.anidada)return `<div class="mk-cr-tools"><button type="button" class="mk-tbtn mk-an-btn" data-action="cr-cloze" data-n="mismo" title="Anidar en esta tarjeta (Ctrl+Mayús+Alt+C)"><code>[...]</code><span>En esta tarjeta</span></button><button type="button" class="mk-tbtn mk-an-btn" data-action="cr-cloze" data-n="nuevo" title="Anidar en otra tarjeta (Ctrl+Mayús+C)"><code>[...]+</code><span>En otra tarjeta</span></button><span class="mk-cr-hint">Selecciona lo que quieres anidar. Al estudiar se ven resueltas las tarjetas anteriores y ocultas las siguientes.</span></div>`;
  return '';}
function creadorHTML(){const d=draft,c=editingCard,t=TIPOS[d.tipo],io=t.io&&d.modo==='editar';
  const deckSel=d.nuevo?`<label class="mk-cr-field mk-cr-deck"><span class="sr-only">Mazo</span><select id="mk-edit-deck">${cache.decks.filter(x=>!x.deletedAt&&(!isEmptyDefault(x)||x.id===c.deckId)).sort((a,b)=>(a.fullName||a.name).localeCompare(b.fullName||b.name,'es')).map(x=>`<option value="${esc(x.id)}" ${x.id===c.deckId?'selected':''}>${esc((x.fullName||x.name).split('::').join(' › '))}</option>`).join('')}</select></label>`:'';
  const tipos=ORDEN_TIPOS.map(id=>`<button type="button" class="mk-cr-tipo" data-action="cr-tipo" data-tipo="${id}" aria-pressed="${id===d.tipo}"><b>${esc(TIPOS[id].nombre)}</b><span>${esc(TIPOS[id].resumen)}</span></button>`).join('');
  const lados=io?'':`<div class="mk-cr-seg" role="group" aria-label="Cara"><button type="button" data-action="cr-lado" data-lado="q" aria-pressed="${d.lado==='q'}">Pregunta</button><button type="button" data-action="cr-lado" data-lado="a" aria-pressed="${d.lado==='a'}">Respuesta</button></div>`;
  return `<div class="mk-view-head"><button class="mk-back" data-action="cancel-edit">‹ ${d.volver==='library'?'Biblioteca':'Volver'}</button><h2>${d.nuevo?'Crear tarjeta':'Editar tarjeta'}</h2></div>
  <div class="mk-creator"><div class="mk-cr-top">${d.nuevo?'<span class="mk-cr-w">En</span>':''}${deckSel}<span class="mk-cr-w">${d.nuevo?'de tipo':'Tipo'}</span><details class="mk-cr-field mk-cr-tipos"${d.abrirTipos?' open':''}><summary aria-label="Tipo de tarjeta: ${esc(t.nombre)}"><b>${esc(t.nombre)}</b></summary><div class="mk-cr-grid">${tipos}</div></details></div>
  <div class="mk-cr-bar">${lados}<span class="mk-cr-ords-w">${ordsHTML()}</span></div>
  ${io?ioEditorHTML():`<div class="mk-card-area"><div class="mk-frame">${creadorFrame()}</div></div>`}
  ${creadorExtrasHTML()}
  <div class="mk-cr-foot"><label class="mk-cr-tags"><span aria-hidden="true">#</span><input id="mk-tags" value="${esc(d.tags.join(' '))}" placeholder="Etiquetas, separadas por espacios" aria-label="Etiquetas"></label>
  <div class="mk-cr-actions"><button type="button" class="mk-icon mk-icon-sm" data-action="spell-editor" title="Corregir ortografía (Ctrl+7)" aria-label="Corregir ortografía">${ICON.spell}</button><button type="button" class="mk-secondary" data-action="cancel-edit">Cancelar</button><button type="button" class="mk-primary" data-action="save-card" title="Ctrl+Enter">Guardar</button></div></div></div>`;}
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
  if(splitReturn){const back=splitReturn;splitReturn=null;await startStudy(back);return;}view=d?.volver==='study'||d?.volver==='card'?d.volver:'library';renderView();}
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
  const device=(await getOne(db,'meta','deviceId'))?.value||'device',opId=`${device}:${uid()}`,tx=db.transaction(['cards','notes','operations','meta','media'],'readwrite');
  for(const x of cards)tx.objectStore('cards').put(x);tx.objectStore('notes').put(note);for(const m of mediaRows)tx.objectStore('media').put({...m,editorTemp:false});
  const seq=tx.objectStore('meta').get('operationSequence');seq.onsuccess=()=>{const sequence=(seq.result?.value||0)+1;tx.objectStore('meta').put({key:'operationSequence',value:sequence});tx.objectStore('operations').put({operationId:opId,sequence,deviceId:device,type:nuevo?'create':'edit-note',entityType:nuevo?'card':'note',entityId:nuevo?cards[0]?.id:note.id,revision:note.revision,createdAt:now,payload:{tipo,tarjetas:cards.length,quitadas:sobran.length}});};
  await txComplete(tx);if(sobran.length)await softDeleteMany(db,sobran.map(x=>({entityType:'card',id:x.id,revision:x.revision||0})),device);
  const saved=editorSessionMediaIds.splice(0);if(saved.length)driveQueueMedia(saved).catch(e=>console.warn('[Monkey] Drive',e));
  await loadCache();sync?.schedule?.();return {cards,sobran,note};}

function editorHTML(){if(draft&&editingCard)return creadorHTML();const c=editingCard; if(!c)return libraryHTML();return `<div class="mk-view-head"><button class="mk-back" data-action="library">‹ Biblioteca</button><h2>${editingNewCard?'Crear tarjeta':'Editar tarjeta'}</h2></div>${editFieldsHTML(c)}`;}
let editingCard=null,editingNewCard=false,extraAvailable=[],recentDeleteBatch=[];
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
  return fields.map(([name,value])=>`<div class="mk-rich-field"><div class="mk-rich-head"><span>${esc(label(name))}</span><button type="button" class="mk-quiet" data-action="toggle-html" data-f="${esc(name)}">HTML</button></div><div class="mk-rich" contenteditable="true" spellcheck="true" data-note-field="${esc(name)}" data-rich="1">${richFromField(value,c)}</div></div>`).join('')+'<p class="mk-muted mk-rich-hint">Ctrl+B negrita · Ctrl+I cursiva · Ctrl+U subrayado · Ctrl+7 ortografía</p><div id="mk-spell-panel" class="mk-spell-panel" hidden></div>';}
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
function editFieldsHTML(c){const deckOptions=editingNewCard?`<label>Mazo<select id="mk-edit-deck">${cache.decks.filter(d=>!d.deletedAt&&(!isEmptyDefault(d)||d.id===c.deckId)).sort((a,b)=>(a.fullName||a.name).localeCompare(b.fullName||b.name,'es')).map(d=>`<option value="${esc(d.id)}" ${d.id===c.deckId?'selected':''}>${esc((d.fullName||d.name).split('::').join(' › '))}</option>`).join('')}</select></label>`:'';return `<div class="mk-editor">${deckOptions}<h3>Campos de la nota</h3>${editorFieldsHTML(c)}${mediaPickerHTML()}<label>Etiquetas<input id="mk-tags" value="${esc((noteForCard(c).tags||c.tags||[]).join(' '))}"></label>${templateEditorHTML(c)}<div class="mk-row"><button class="mk-tbtn mk-spell-btn" data-action="spell-editor" title="Corregir ortografía (Ctrl+7)">${ICON.spell}<span>Corregir ortografía</span><kbd>Ctrl+7</kbd></button><button class="mk-primary" data-action="save-card">Guardar</button><button class="mk-secondary" data-action="cancel-edit">Cancelar</button></div></div>`;}
function editorInlineHTML(card=currentCard){return `<div class="mk-inline-editor"><h3>Editar nota</h3>${editorFieldsHTML(card)}${mediaPickerHTML()}<label>Etiquetas<input id="mk-tags" value="${esc((noteForCard(card).tags||[]).join(' '))}"></label>${templateEditorHTML(card)}<button class="mk-tbtn mk-spell-btn" data-action="spell-editor" title="Corregir ortografía (Ctrl+7)">${ICON.spell}<span>Corregir ortografía</span><kbd>Ctrl+7</kbd></button><button class="mk-primary" data-action="save-inline">Guardar cambios</button><button class="mk-secondary" data-action="cancel-inline">Cancelar</button></div>`;}
function onClick(e){if(suppressClick){e.preventDefault();return;}const b=e.target.closest('[data-action]');if(!b)return;if(b.dataset.action==='tools-menu'){toggleToolsMenu();return;}if(b.closest('.mk-menu'))toggleToolsMenu(false);const a=b.dataset.action,id=b.dataset.id;if(view==='editor'&&draft&&accionCreador(a,b))return;if(a.startsWith('cfg-')&&accionCfg(a,b))return;if(cfgPend)cfgFlush();switch(a){case'import':closeAddMenu();$('#mk-file',root).click();break;case'search':if(view==='search'){view='library';renderView();break;}view='search';searchQuery='';buscaBloque=0;ponResultados([]);renderView();$('#mk-search-q',root)?.focus();calentarBusqueda();break;case'search-more':{buscaMostrados+=BUSCA_PAGINA;const r=$('.mk-results',root);if(r)r.innerHTML=searchResultRows();break;}case'busca-borra':searchQuery='';ponResultados([]);pintaBusqueda();{const i=$('#mk-search-q',root);i.value='';i.focus();}break;case'busca-bloque':buscaBloque=Number(id)||0;buscaMostrados=BUSCA_PAGINA;ponResultados(buscaGrupos.flatMap(g=>g.L));pintaBusqueda();break;case'preview-edit':previewList=searchResults.slice();previewDeckName='';previewRevealed=true;previewVolver='search';view='card';renderView();$('[data-action=edit-current]',root)?.click();break;case'preview-card':{const c=cache.cards.find(x=>x.id===id);if(!c)break;if(view==='search'&&buscaAncho()){previewCard=c;for(const f of root.querySelectorAll('.mk-fila'))f.classList.toggle('sel',f.contains(b));pintaPanel();break;}previewVolver=view;previewList=view==='library'&&extOpen?extCartas(extOpen):searchResults.slice();previewDeckName='';previewCard=c;previewRevealed=false;editing=false;editingHtml=false;view='card';renderView();attachFrameBridge();break;}case'preview-reveal':previewRevealed=true;renderView();attachFrameBridge();break;case'back-search':previewCard=null;previewRevealed=false;previewList=[];previewDeckName='';editing=false;editingHtml=false;view=previewVolver;renderView();break;case'settings':view=view==='settings'?'library':'settings';renderView();break;case'reparto':parkedNew().n?openReparto():openReparto();break;case'mnemo':openMnemo().catch(showError);break;case'leech-ok':ackLeech(currentCard).then(()=>renderView()).catch(showError);break;case'leech-edit':ackLeech(currentCard).then(()=>{$('[data-action=edit-current]',root)?.click();}).catch(showError);break;case'leech-split':splitLeech().catch(showError);break;case'add-date':{const k=$('#mk-date',root)?.value,v=Number($('#mk-date-kind',root)?.value);if(!/^\d{4}-\d{2}-\d{2}$/.test(k||'')){showError(new Error('Elige una fecha.'));break;}if(k<todayKey()){showError(new Error('Elige hoy o una fecha futura.'));break;}setDayOverride(k,v).catch(showError);break;}case'del-date':setDayOverride(id,null).catch(showError);break;case'statistics':view='statistics';renderView();break;case'guiado':abrirConfigGuiada().then(ok=>{if(ok){renderView();savedFeedback();}}).catch(showError);break;case'backup':view=view==='transfer'?'library':'transfer';renderView();break;case'library':goLibrary();break;case'bloque':bloque=Number(id)||0;renderView();scrollTo(0,0);break;case'expand':e.stopPropagation();expandedDecks.has(id)?expandedDecks.delete(id):expandedDecks.add(id);renderView();break;case'study-deck':b.classList.add('mk-pendiente');startStudy(id).catch(showError).finally(()=>b.classList.remove('mk-pendiente'));break;case'preview-deck':openPreviewDeck(id);break;case'deck-menu':deckMenu(id);break;case'ext':extOpen=id||null;renderView();scrollTo(0,0);break;case'ext-toggle':{const e2=cache.decks.find(x=>x.id===id);if(e2&&!!e2.extOn!==!!b.dataset.v)enchufar(id,!e2.extOn).catch(showError);break;}case'ext-unlink':separarExt(id).catch(showError);break;case'mezcla-si':b.disabled=true;separarMezclados().catch(showError);break;case'mezcla-no':{let no=[];try{no=JSON.parse(localStorage.getItem('mk-sep-no')||'[]');}catch{}try{localStorage.setItem('mk-sep-no',JSON.stringify([...no,...mazosMezclados().map(x=>x.d.id)]));}catch{}renderView();break;}case'ext-sug-yes':(async()=>{for(const x of sugerenciasExt())await unirExt(x.ext.id,x.main.id);toast('Extensiones unidas: arrástralas hacia su mazo para enchufarlas');})().catch(showError);break;case'ext-sug-no':{let no=[];try{no=JSON.parse(localStorage.getItem('mk-ext-no')||'[]');}catch{}for(const x of sugerenciasExt())no.push(x.ext.id);try{localStorage.setItem('mk-ext-no',JSON.stringify(no));}catch{}renderView();break;}case'move-card':{const mc=view==='card'?previewCard:currentCard,pr=parDeTarjeta(mc);if(pr)moverTarjeta(mc,pr.enExt?pr.mazo.id:pr.ext.id).catch(showError);break;}case'reveal':mostrarRespuesta();break;case'answer':answerCurrent(b.dataset.grade).catch(showError);break;case'refresh-session':refreshSession().catch(showError);break;case'study-extra':studyExtra().catch(showError);break;case'extend-day':extendDay(Number(b.dataset.amount)).catch(showError);break;case'mia':hojaMia().catch(showError);break;case'mia-ver':verMia(b);break;case'edit-current':{{const cc=view==='card'?previewCard:currentCard,nn=cc&&noteForCard(cc);if(!editing&&nn&&TIPOS[nn.modelId]?.io){editCard(cc.id,view);break;}}if(editing)discardEditorMedia().catch(showError);editing=!editing;const card=view==='card'?previewCard:currentCard;editingHtml=editing&&!editableSides(card);renderView();if(view==='card')attachFrameBridge();break;}case'inline-save':askFrameSave();break;case'edit-html':editingHtml=true;renderView();break;case'delete-current':eliminarTarjeta(currentCard).catch(showError);break;case'edit-card':editCard(id);break;case'create-card':closeAddMenu();createCard().catch(showError);break;case'delete-card':eliminarTarjeta(cache.cards.find(c=>c.id===id)).catch(showError);break;case'purge-card':purgeFromTrash('card',id).catch(showError);break;case'suspend-card':toggleSuspend(cache.cards.find(c=>c.id===id)).catch(showError);break;case'save-card':if(editorSessionMediaIds.length)drivePrime();(draft?guardarBorrador():saveEditedCard()).catch(showError);break;case'drive-sync':drive.requestToken().then(()=>{renderView();return driveWork();}).catch(driveFail);break;case'drive-lista':driveLista();break;case'drive-copias-no':driveCopiasNo().catch(showError);break;case'drive-off':drive.disconnect();renderView();toast('Google Drive desconectado en este dispositivo');break;case'cancel-edit':if(draft){salirBorrador().catch(showError);break;}discardEditorMedia().catch(showError);editingCard=null;editingNewCard=false;if(splitReturn){const back=splitReturn;splitReturn=null;startStudy(back).catch(showError);break;}view='library';renderView();break;case'save-inline':if(editorSessionMediaIds.length)drivePrime();saveInlineEdit().catch(showError);break;case'spell-editor':if(draft&&view==='editor'){askFrameSpell();break;}runEditorSpellcheck().catch(showError);break;case'spell-close':{const p=$('#mk-spell-panel',root);if(p)p.hidden=true;break;}case'spell-undo':undoEditorSpellcheck().catch(showError);break;case'spell-editor-fix':applyEditorSpellFix(b.dataset.f,b.dataset.word,b.dataset.repl).catch(showError);break;case'spell-review':spellDesde=view==='spell'?spellDesde:view;openSpellReview();break;case'erratas-close':erratasGuardar({cerrado:erratasLeer().n});renderView();break;case'spell-review-exit':backFromSpellReview();break;case'spell-open':spellReview.open=spellReview.open===b.dataset.k?'':b.dataset.k;renderView();$$('.mk-orto-pal',root).find(x=>x.dataset.k===b.dataset.k)?.focus({preventScroll:true});break;case'spell-fix':fixSpellGroups(spellGroups().filter(g=>g.k===b.dataset.k),b.dataset.repl).catch(showError);break;case'spell-fix-all':fixSpellGroups(spellGroups().filter(g=>g.safe)).catch(showError);break;case'spell-undo-fix':undoSpellFix().catch(showError);break;case'spell-own':{const f=$('.mk-orto .mk-spell-own',root);if(f){f.hidden=!f.hidden;b.setAttribute('aria-expanded',String(!f.hidden));if(!f.hidden)f.querySelector('input').select();}break;}case'spell-ignore':{const g=spellGroups().find(g=>g.k===b.dataset.k);if(g&&!spellReview.busy)ignoreSpellGroup(g);break;}case'spell-rescan':openSpellReview(spellReview.filter,true,true);break;case'study-spell':spellStudy.open=!spellStudy.open;paintStudySpell();break;case'study-spell-fix':applyStudySpellFix(id,b.dataset.f,b.dataset.word,b.dataset.repl).catch(showError);break;case'study-spell-ignore':ignoreStudySpellItem(id,b.dataset.f,b.dataset.word);break;case'cancel-inline':discardEditorMedia().catch(showError);editing=false;editingHtml=false;renderView();break;case'cancel-import':importAbort?.abort();break;case'export-backup':exportBackup().catch(showError);break;case'choose-restore':$('#mk-restore',root).click();break;case'undo-delete':undoDeleted(id).catch(showError);break;case'undo-batch':undoDeleteBatch().catch(showError);break;case'restore-tombstone':undoDelete(db,b.dataset.type,id).then(loadCache).then(renderView).catch(showError);break;case'restore-card':undoDelete(db,'card',id).then(loadCache).then(renderView).catch(showError);break;case'conflict-local':case'conflict-remote':(async()=>{if(!sync)return;const ok=await sync.resolveConflict(id,a==='conflict-remote'?'remote':'local');if(ok){await loadCache();await sync.flushNow();renderView();toast('Conflicto resuelto');}})().catch(showError);break;case'resync':(async()=>{if(!sync){toast('La sincronización aún no está conectada');return;}setSyncState('syncing');busyBtn('[data-action=resync]','Sincronizando…');try{await sync.resync();}catch(e){const b=$('[data-action=resync]',root);if(b){b.disabled=false;b.textContent=b.dataset.orig||'Sincronizar ahora';}throw e;}await loadCache();renderView();flashBtn('[data-action=resync]','Sincronizado ✓');})().catch(showError);break;case'fullscreen':toggleFullscreen();break;case'undo-answer':undoLastAnswer().catch(showError);break;case'add-menu':toggleAddMenu();break;case'create-deck':closeAddMenu();createDeck().catch(showError);break;case'toggle-html':toggleFieldHtml(b.dataset.f);break;case'purge-deck':purgeFromTrash('deck',id).catch(showError);break;case'purge-cards':purgeFromTrash('cards').catch(showError);break;case'purge-all':purgeFromTrash('all').catch(showError);break;case'restore-deck':restoreDeck(id).catch(showError);break;case'restore-cards':restoreLooseCards().catch(showError);break;}}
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
function onChange(e){if(e.target?.id==='mk-spell-deck'){spellReview.filter=e.target.value;spellReview.open='';renderView();return;}if(e.target?.id==='mk-exam'){const v=e.target.value;if(!v||v>=todayKey())ajustar({examDate:v||null}).catch(showError);return;}if(e.target?.id==='mk-timezone'){const z=e.target.value.trim()||'Europe/Madrid';try{new Intl.DateTimeFormat('en',{timeZone:z});}catch{showError(new Error('Zona horaria no válida (por ejemplo, Europe/Madrid).'));return;}if(z!==cache.settings.timezone)ajustar({timezone:z}).catch(showError);return;}if(e.target?.id==='mk-vibra'){try{localStorage.setItem('mk-vibra',e.target.checked?'1':'0');}catch{}if(e.target.checked)vibra([10]);return;}if(e.target?.matches?.('[data-media-picker]')&&e.target.files?.length){const files=[...e.target.files];e.target.value='';attachEditorMedia(files).catch(showError);return;}if(e.target.id==='mk-file'&&e.target.files?.[0]){const fs=[...e.target.files];e.target.value='';const bk=fs.find(f=>/\.monkey$/i.test(f.name));if(bk)restoreFile(bk).catch(showError);else importFiles(fs).catch(showError);}if(e.target.id==='mk-restore'&&e.target.files?.[0]){const f=e.target.files[0];e.target.value='';restoreFile(f).catch(showError);}}
function onDragOver(e){if(e.dataTransfer?.types?.includes('Files')){e.preventDefault();$('.mk-drop',root)?.classList.add('active');}}
function onDragLeave(e){if(!root.contains(e.relatedTarget))$('.mk-drop',root)?.classList.remove('active');}
function onDrop(e){if(!e.dataTransfer?.files?.length)return;e.preventDefault();$('.mk-drop',root)?.classList.remove('active');importFiles([...e.dataTransfer.files]).catch(showError);}
function onKeyDown(e){if(!root||!root.isConnected||e.defaultPrevented)return;
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key==='7'&&root.contains(e.target)){
    if(view==='spell'){e.preventDefault();openSpellReview(spellReview.filter,true);return;}
    if(view==='editor'||editing||$('[data-note-field]',root)){e.preventDefault();runEditorSpellcheck().catch(showError);return;}
  }
  if(e.target?.matches?.('input,textarea,select,[contenteditable=true]')||$('.mk-sheet-wrap',root))return;
  if(view==='library'&&e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();$('.mk-home-search',root)?.click();return;}
  if(view==='library'&&e.key==='Escape'&&(bloque||extOpen)&&!$('.mk-menu.open',root)){e.preventDefault();goHome().catch(showError);return;}
  if(view==='spell'){if(e.key==='Escape'){e.preventDefault();backFromSpellReview();}return;}
  if(view!=='study'&&view!=='card')return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){const f=$('.mk-content-frame',root);if(f){e.preventDefault();f.contentWindow?.postMessage({monkeyScroll:e.key==='ArrowDown'?90:-90},'*');}return;}
  if(editing&&!editingHtml&&e.key==='Escape'){e.preventDefault();editEscape();return;}
  // Intro sobre un botón o enlace elegido con el tabulador lo pulsa, como siempre; mantenido, no responde tarjetas de seguido.
  if(e.key==='Enter'&&(e.repeat||e.target?.matches?.(':is(a,button,summary):focus-visible')))return;
  if(studyKey(e.key,e.ctrlKey||e.metaKey))e.preventDefault();}
// Atajos: espacio o Intro = mostrar respuesta; 1/2/3 = Otra vez/Difícil/Bien; E = editar la tarjeta; F = pantalla completa;
// Ctrl+Z = deshacer la última respuesta (varias veces).
// Espacio o Intro: muestra la respuesta y, con la respuesta a la vista, marca «Bien» (como en Anki).
// Esc al estudiar (Pedro, 16/12): cierra lo que haya abierto encima y, si no hay nada, vuelve a la biblioteca como «‹ Biblioteca».
function escEstudio(){if($('.mk-menu.open',root))return false;if(spellStudy.open)$('.mk-spell-chip',root)?.click();else if(!busy)goLibrary();return true;}
function studyKey(k,ctrl){if(k==='Enter'&&!ctrl)k=' ';if((view!=='study'&&view!=='card')||editing)return false;if(!ctrl&&(k==='f'||k==='F')){toggleFullscreen();return true;}if(k==='Escape'&&isFs()){toggleFullscreen(false);return true;}if(view==='card'){if(!ctrl&&(k==='e'||k==='E')){editing=true;editingHtml=!editableSides(previewCard);renderView();attachFrameBridge();return true;}if(k===' '){previewRevealed=!previewRevealed;renderView();attachFrameBridge();return true;}if(k==='ArrowLeft'){return movePreview(-1);}if(k==='ArrowRight'){return movePreview(1);}return false;}if(k==='Escape')return escEstudio();if(ctrl&&(k==='z'||k==='Z')){undoLastAnswer().catch(showError);return true;}if(!currentCard)return false;if(!ctrl&&(k==='e'||k==='E')){editing=true;editingHtml=!editableSides(currentCard);renderView();return true;}if(k===' '){if(!revealed)mostrarRespuesta();else answerCurrent('good').catch(showError);return true;}if(revealed&&['1','2','3'].includes(k)){answerCurrent(({1:'again',2:'hard',3:'good'})[k]).catch(showError);return true;}return false;}
function onFrameMessage(e){if(root&&typeof e.data?.monkeyBaja==='boolean'){const f=$$('.mk-card-area .mk-content-frame',root).find(f=>f.contentWindow===e.source);if(f)f.closest('.mk-card-area').toggleAttribute('data-baja',e.data.monkeyBaja);return;}
  if(root&&e.data&&Array.isArray(e.data.monkeyNeedMedia)&&[...root.querySelectorAll('.mk-content-frame')].some(f=>f.contentWindow===e.source)){const card=view==='card'||view==='search'?previewCard:view==='editor'?editingCard:currentCard,src=e.source;mediosPara(e.data.monkeyNeedMedia.slice(0,200),card).then(m=>{try{src.postMessage({monkeyMedia:m},'*');}catch{}}).catch(()=>{});return;}
  if(root&&e.data&&(typeof e.data.monkeyTyped==='string')&&[...root.querySelectorAll('.mk-content-frame[data-kind=ro]')].some(f=>f.contentWindow===e.source)){const c=view==='card'?previewCard:currentCard;typedAnswer=e.data.monkeyTyped;typedFor=c?.id||null;if(e.data.reveal)studyKey(' ',false);return;}
  if(root&&draft&&view==='editor'&&e.data&&(e.data.monkeyFields||e.data.monkeyEdit)&&[...root.querySelectorAll('.mk-content-frame[data-kind=ed]')].some(f=>f.contentWindow===e.source)){const put=fs=>{for(const [k,v] of Object.entries(fs||{}))draft.campos[k]=limpiarCampo(reCloze(unhydrate(v)));};if(e.data.monkeyFields){put(e.data.monkeyFields);refrescarOrds();}else if(e.data.monkeyEdit==='save'){put(e.data.fields);guardarBorrador().catch(showError);}return;}
  // (12/12) Deslizar con un dedo sobre la tarjeta al ver un mazo: izquierda = siguiente, derecha = anterior.
  if(root&&(e.data?.monkeySwipe===1||e.data?.monkeySwipe===-1)&&[...root.querySelectorAll('.mk-content-frame[data-kind=ro]')].some(f=>f.contentWindow===e.source)){if(view==='card'&&!editing)movePreview(e.data.monkeySwipe);return;}
  if(root&&e.data?.monkeySpell&&[...root.querySelectorAll('.mk-content-frame[data-kind=ed]')].some(f=>f.contentWindow===e.source)){spellCorrectFrame(e.source,e.data.fields||{}).catch(showError);return;}if(root&&e.data?.monkeyPasteImage&&editing&&[...root.querySelectorAll('.mk-content-frame[data-kind=ed]')].some(f=>f.contentWindow===e.source)){const src=e.source;(async()=>{const {name,blob}=await storePastedImage(new Uint8Array(e.data.monkeyPasteImage),view==='card'?previewCard:view==='study'?currentCard:editingCard);const url=await blobToDataURL(blob);mediaBack.set(url,`monkey-media:${encodeURIComponent(name)}`);src.postMessage({monkeyInsertImage:url},'*');})().catch(showError);return;}if(root&&(e.data?.monkeyDbl||e.data?.monkeyTap)&&[...root.querySelectorAll('.mk-content-frame')].some(f=>f.contentWindow===e.source)){if(e.data.monkeyDbl){if(view==='study'||view==='card')toggleFullscreen();}else fsResume();return;}if(root&&e.data?.monkeySwipe&&view==='card'&&[...root.querySelectorAll('.mk-content-frame')].some(f=>f.contentWindow===e.source)){movePreview(e.data.monkeySwipe>0?1:-1);return;}if(root&&e.data?.monkeyEdit&&[...root.querySelectorAll('.mk-content-frame')].some(f=>f.contentWindow===e.source)){onInlineEdit(e.data);return;}if(!root||!e.data||typeof e.data.monkeyKey!=='string')return;if(![...root.querySelectorAll('.mk-content-frame')].some(f=>f.contentWindow===e.source))return;studyKey(e.data.monkeyKey,!!e.data.ctrl);}
function attachFrameBridge(){} // las teclas de la tarjeta llegan por postMessage (ver onFrameMessage)
// El bloqueo entre dispositivos se pide a la vez que se prepara la sesión: esperar a la red antes de enseñar la tarjeta era lo que más tardaba.
// Si resulta que lo tiene otro dispositivo, se sale con el aviso de siempre (sin cortar una respuesta ni una edición a medias).
function pedirTurno(){if(!sync||leaseActive)return null;const s=sync;leaseActive=true;return s.acquireLease().then(libre=>({s,libre}));}
function aplicarTurno({s,libre}){if(sync!==s||!leaseActive){if(libre)s.releaseLease();return;}if(libre)return;
  if(busy||editing||view==='editor'){setTimeout(()=>aplicarTurno({s,libre}),300);return;}
  leaseActive=false;goLibrary();showError(new Error('Esta cuenta está estudiando en otro dispositivo. Termina allí (o espera 5 minutos sin actividad) y vuelve a intentarlo.'));}
async function startStudy(id){const turno=pedirTurno();try{await abrirEstudio(id);}finally{turno?.then(aplicarTurno).catch(showError);}}
async function abrirEstudio(id){lastBarGroup='';celebrate=null;finishedGroup=null;lastAnsweredCardId=null;lastAnsweredGrade=null;
  waitingTask=null;deckId=id;const d=cache.decks.find(x=>x.id===id);deckName=d?.fullName||d?.name||(id.startsWith('bloque:')?BLOQUES[Number(id.slice(7))]:'Mazo');
  currentDeckScope=scopeCon(id);
  const day=localDayKey(Date.now(),cache.settings.timezone),globalSessionId=`${day}:__global__`;
  if(!treeSnapshot.length)treeSnapshot=buildTree(cache.decks);
  const existing=await getOne(db,'sessions',globalSessionId);
  if(existing){session=existing;}
  else{
    await closePriorSessions(db,day);
    // Build one shared plan for the whole collection: the daily capacity is not multiplied by opening more decks.
    const limits=Object.fromEntries(cache.decks.map(x=>[x.id,deckLimitOf(x)]));
    const priority=flattenDeckTree(treeSnapshot);
    const pd=planQuota(day)!=null?planDecks():null,pool=(pd?cache.cards.filter(c=>c.phase!=='new'||pd.has(c.deckId)):cache.cards).filter(c=>!c.conflict&&!espera(c));
    const planned=allocateDay({cards:pool,day,config:newCfg(day),deckLimits:planQuota(day)!=null?{}:limits,deckPriority:planSeq()?planOrden(priority):priority,observedCosts:cache.observedCosts,proportionalNew:planQuota(day)!=null?(planSeq()?'seq':true):false});
    // Con «todas las nuevas», no se crean miles de tareas de golpe: se van añadiendo de NEW_BATCH en NEW_BATCH (los contadores muestran todas).
    if(newCfg(day).globalNewLimit==null){let n=0;planned.tasks=planned.tasks.filter(t=>t.kind!=='new'||n++<NEW_BATCH);}
    await commitPlanDates(cache.cards,planned,day);
    session=await createDailySession(db,{deckId:'__global__',day,tasks:planned.tasks,capacity:planned.capacity,theoreticalLoadCost:planned.theoreticalLoadCost});
    const e=conTecho()?.esperan;if(e?.size){session.esperan=[...e];await putOne(db,'sessions',session);}
  }
  await reponerEsperas();await topUpNewCards(day);
  await nextTask();if(!currentCard)await refreshExtraAvailability();view='study';revealed=false;editing=false;renderView();if(currentCard){attachFrameBridge();refreshExtraAvailability().catch(()=>{});}
  await scheduleWaitingRefresh();
}
// Marca el día planificado de las tarjetas asignadas (una sola transacción; antes era una escritura y una operación por tarjeta).
async function commitPlanDates(cards,plan,day){
  const assigned=new Set(plan.tasks.map(t=>t.cardId)),deferred=new Set(plan.deferred||[]),next=nextEffectiveDay(day,cache.settings.week),changes=[];
  for(const c of cards){let target=c.plannedDay??null;if(assigned.has(c.id))target=day;else if(deferred.has(c.id))target=next;else if(target&&target<day&&c.dueDay&&c.dueDay>day)target=null;if(target!==(c.plannedDay??null))changes.push([c,target]);}
  if(!changes.length)return;const tx=db.transaction('cards','readwrite'),st=tx.objectStore('cards'),now=Date.now();
  for(const [c,target] of changes){const q=st.get(c.id);q.onsuccess=()=>{const base=q.result||{...c};base.previousPlannedDay=base.plannedDay??null;base.plannedDay=target;base.planDateChangedAt=now;base.revision=(base.revision||0)+1;st.put(base);};c.plannedDay=target;c.revision=(c.revision||0)+1;}
  await txDone(tx);
}
function currentDeckCardsFor(id){const ids=new Set([id,...collectDesc(id)]);return cache.cards.filter(c=>ids.has(c.deckId));}
function txComplete(tx){return new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Transacción IndexedDB fallida'));});}
// Lista de hoy ya leída: se lee con la tarjeta en pantalla para no esperarla al responder. Vale solo si nadie ha escrito en «tasks» desde entonces
// (db.tareasV, en storage.js: cuenta cualquier escritura); si no, se vuelve a leer.
let tareasListas=null;
async function leerTareas(){const s=session.id,v=db.tareasV,filas=await getTasksForSession(db,s);if(v===db.tareasV)tareasListas={s,v,filas};return filas;}
function tareasAlDia(){const t=tareasListas;tareasListas=null;return t&&t.s===session?.id&&t.v===db.tareasV?t.filas:null;}
async function activateDueTasks(filas=null){if(!session)return;const all=filas||await getTasksForSession(db,session.id),now=Date.now(),toca=all.filter(t=>t.sessionId===session?.id&&t.status==='waiting'&&t.dueAt<=now);
  if(toca.length){const tx=db.transaction('tasks','readwrite');for(const t of toca){t.status='pending';t.kind='short';t.order=-1;tx.objectStore('tasks').put(t);}await txDone(tx);}if(session)sessionTasks=pendientesDe(all,[...currentDeckScope]);return all;}
async function nextTask(filas=null){filas=await activateDueTasks(filas);if((newCfg().globalNewLimit==null||planQuota(todayKey())!=null)&&sessionTasks.filter(t=>t.kind==='new'&&t.status==='pending').length<10){if(await topUpNewCards(undefined,filas)){filas=await getTasksForSession(db,session.id);sessionTasks=pendientesDe(filas,[...currentDeckScope]);}}const capNew=newCapReached();if(capNew){const extra=filas.filter(t=>t.status==='pending'&&t.kind==='new');if(extra.length){for(const t of extra)await deleteOne(db,'tasks',t.id);sessionTasks=await getSessionTasks(db,session.id,[...currentDeckScope]);}}
  // (3/12) Tareas caducadas: la tarjeta ya se respondió después de crear la tarea (en otro dispositivo, que sincroniza, o por
  // otra tarea) y ya no le toca hoy. Antes salía igualmente, como roja, sin contar en el rojo: el contador se quedaba quieto.
  const porId=new Map(cache.cards.map(c=>[c.id,c])),now0=Date.now(),today0=todayKey(),stale=t=>tareaCaducada(porId.get(t.cardId),t,now0,today0);
  const fuera=t=>{const c=porId.get(t.cardId);return !!c&&!!(c.deletedAt||c.suspended||faltaTexto(c)||enEspera(t,c));};   // eliminada o suspendida: se salta, pero si se recupera vuelve a tocar
  await traerTexto(sessionTasks,porId);
  const pending=[];for(const t of sessionTasks){if(fuera(t)||t.status!=='pending'||(t.dueAt&&t.dueAt>now0)||(capNew&&t.kind==='new'))continue;if(stale(t)){t.status='done';t.stale=true;await putOne(db,'tasks',t);continue;}pending.push(t);}
  // «Otra vez» manda esa tarjeta al final también si quedara otra tarea pendiente suya (por ejemplo, de otra sesión).
  const ordered=lastAnsweredGrade==='again'?deferTask(pending,lastAnsweredCardId):pending;
  let task=ordered[0]||null;
  // (3/12) Si no queda nada por hacer ahora, las que vuelven más tarde HOY (pasos de 15 min, Difícil…) salen ya, sin esperar:
  // si te toca hoy, la haces hoy. La más próxima primero.
  if(!task){const all=await getTasksForSession(db,session.id),tz0=cache.settings.timezone;
    const cand=orderTaskQueue(all.filter(t=>!fuera(t)&&t.sessionId===session.id&&(t.status==='waiting'||(t.status==='pending'&&t.dueAt>now0))&&(!currentDeckScope.size||currentDeckScope.has(t.deckId))&&t.dueAt&&localDayKey(t.dueAt,tz0)<=today0),{lastCardId:lastAnsweredCardId,lastGrade:lastAnsweredGrade});
    for(const t of cand){if(stale(t)){t.status='done';t.stale=true;await putOne(db,'tasks',t);continue;}t.status='pending';t.kind='short';t.order=-1;await putOne(db,'tasks',t);task=t;break;}}if(!task){currentTask=null;currentCard=null;revealed=false;const all=await getTasksForSession(db,session.id),unfinished=all.some(t=>t.sessionId===session.id&&(t.status==='pending'||t.status==='waiting'));if(!unfinished&&session.status!=='completed'){session.status='completed';session.completedAt=Date.now();await putOne(db,'sessions',session);}return;}currentTask=task;currentCard=cache.cards.find(c=>c.id===task.cardId)||await getOne(db,'cards',task.cardId);if(!currentCard){task.status='done';await putOne(db,'tasks',task);return nextTask();}if(currentCard.conflict){task.status='done';task.conflict=true;await putOne(db,'tasks',task);return nextTask();}const baseCard=await getOne(db,'cards',currentCard.id);if(!baseCard)await putOne(db,'cards',currentCard);if(currentCard.phase==='new'&&!currentCard.introducedDay){await markIntroducedAtomic(db,currentCard.id,localDayKey(Date.now(),cache.settings.timezone),(await getOne(db,'meta','deviceId'))?.value||'device');currentCard=vigente(await getOne(db,'cards',currentCard.id))||currentCard;}
  revealed=revealed&&currentCard.id===adelanto;}   // si ya has destapado la tarjeta adelantada, sigue destapada
// Mazos de la plataforma (monkey/plataforma.js): el texto llega por tandas. Se espera solo si falta el de la siguiente tarjeta; si a las
// que vienen detrás les queda poco, se adelanta sin esperar.
let trayendo=null;
const apiMazos={mazos:()=>window.MonkeyMazos(''),lista:sk=>window.MonkeyMazos('/lista?sk='+sk),tarjetas:(sk,ids)=>window.MonkeyMazos('/tarjetas',{sk,ids}),imagen:u=>window.MonkeyMazos.imagen(u)};
function pideTexto(cards){if(trayendo||!window.MonkeyMazos||!cards.length)return trayendo;const d=db;
  return trayendo=rellenar(d,apiMazos,cards.slice(0,60),new Map(cache.notes.map(n=>[n.id,n]))).then(r=>{if(d===db)cache.media.push(...r.fotos);if(r.tope)toast('Hoy ya has recibido 700 tarjetas nuevas. Mañana, más.');return r;}).finally(()=>{trayendo=null;});}
async function traerTexto(tareas,porId){const vienen=tareas.filter(t=>t.status==='pending').slice(0,80).map(t=>porId.get(t.cardId)).filter(c=>c&&!c.deletedAt&&!c.suspended),i=vienen.findIndex(faltaTexto);if(i<0||i>25)return;
  const p=pideTexto(vienen.filter(faltaTexto));if(i>0||!p){p?.catch(()=>{});return;}
  try{await p;if(faltaTexto(vienen[0]))await pideTexto(vienen.filter(faltaTexto));}catch(e){toast(e.message||'No se han podido traer las tarjetas.');}}
// Al abrir: deja los mazos en la versión oficial. Solo en la biblioteca, para no cambiar nada bajo la tarjeta que se estudia.
let plataformaT=0;
async function alDiaPlataforma(){clearTimeout(plataformaT);if(!root||!db||!window.MonkeyMazos||window.MonkeyContext?.()?.scope)return;if(view!=='library'||busy){plataformaT=setTimeout(()=>alDiaPlataforma().catch(()=>{}),60000);return;}
  const d=db,device=(await getOne(d,'meta','deviceId'))?.value||'device',{hechos}=await withProfileLock(d,'maintenance',()=>ponerseAlDia(d,apiMazos,cache.cards,{deviceId:device}));if(d!==db)return;
  if(hechos.length){await loadCache();await sync?.applyPending().catch(e=>console.warn('[Monkey]',e));await loadCache();await capLongIntervals().catch(e=>console.warn('[Monkey] tope 16 días',e));const n=hechos.filter(h=>h.nuevas),sks=new Set(n.map(h=>h.sk));
    for(const x of sugerenciasExt())if(sks.has(x.ext.collectionId))await unirExt(x.ext.id,x.main.id);   // la extensión llega ya unida a su mazo
    treeSnapshot=buildTree(cache.decks);if(root&&view==='library')renderView();const c=hechos.reduce((x,h)=>x+h.cambiadas+h.retiradas,0);
    toast(n.length?(n.length===1?`Ya tienes el mazo ${n[0].nombre.replace(/ α$/,'')}`:`Ya tienes ${n.length} mazos nuevos`):c?`Mazos al día: ${c} ${c===1?'tarjeta corregida':'tarjetas corregidas'}`:'Mazos al día');}
  // Para poder estudiar sin conexión: los repasos que tocan ya (estudiados en otro dispositivo) y las primeras nuevas.
  const hoy=todayKey(),falta=cache.cards.filter(c=>faltaTexto(c)&&!c.deletedAt&&!c.suspended);await pideTexto([...falta.filter(c=>c.phase!=='new').sort((a,b)=>(a.dueDay||hoy)<(b.dueDay||hoy)?-1:1),...falta.filter(c=>c.phase==='new')]);}
// Como Anki: la siguiente tarjeta sale en el acto y la respuesta se guarda a la vez. «adelanto» es la tarjeta enseñada mientras se guarda;
// nextTask() decide igual que siempre y, si eligiera otra, manda. Lo que se responda mientras tanto espera en «enCola».
let adelanto=null,enCola=null;
function siguientePrevista(filas){if(!filas||editing)return null;const now=Date.now(),day=todayKey(),cap=newCapReached();if(filas.some(t=>t.status==='waiting'&&t.dueAt<=now))return null;
  for(const t of pendientesDe(filas,[...currentDeckScope])){if(t.id===currentTask.id||t.cardId===currentCard.id||(t.dueAt&&t.dueAt>now)||(cap&&t.kind==='new'))continue;
    const c=cache.cards.find(x=>x.id===t.cardId);if(!c||c.conflict||faltaTexto(c))return null;if(c.deletedAt||c.suspended||enEspera(t,c)||tareaCaducada(c,t,now,day))continue;return {task:t,card:c};}
  return null;}
async function answerCurrent(grade){if(busy&&adelanto&&revealed){enCola=grade;return;}if(busy||!currentCard||!currentTask)return;
  const ses=session,card0=currentCard,task0=currentTask,filas=tareasAlDia(),v0=db.tareasV;typedAnswer=null;typedFor=null;busy=true;root?.querySelectorAll('.mk-rate').forEach(b=>b.disabled=true);try{
    const uDay=localDayKey(Date.now(),cache.settings.timezone),lee=Promise.all([deviceIdMemo?null:getOne(db,'meta','deviceId'),getOne(db,'cards',card0.id),getOne(db,'daily',uDay)]);lee.catch(()=>{});
    const prev=siguientePrevista(filas);if(prev){currentCard=prev.card;currentTask=prev.task;revealed=false;if(pintaCara()){adelanto=prev.card.id;const m=$('.mk-study-controls',root);if(m)m.innerHTML=REVELAR;$('.mk-mia',root)?.remove();}else{currentCard=card0;currentTask=task0;revealed=true;}}
    const [devRow,cardRow,dailyRow]=await lee;if(!deviceIdMemo)deviceIdMemo=devRow?.value||'device';const device=deviceIdMemo;const opId=`${device}:${uid()}`;
    // La fila puede haber cambiado con la tarjeta en pantalla (reparto de fechas, sincronización, otra pestaña). Si no se ha respondido
    // en otro sitio, se sigue con la fila al día; antes fallaba siempre y no se podía pasar de esa tarjeta.
    let card=card0;if(cardRow&&(cardRow.revision||0)!==(card.revision||0)){
      if((cardRow.lastAnsweredAt||0)!==(card.lastAnsweredAt||0)){await loadCache();task0.status='done';await putOne(db,'tasks',task0);adelanto=enCola=null;await nextTask();busy=false;renderView();toast('Esa tarjeta ya la has respondido en otro sitio.');return;}
      card=vigente(cardRow);}
    const before={card:structuredClone(cardRow||card),task:structuredClone(task0),day:uDay,daily:dailyRow,sessionId:ses.id,opId};const r=await saveAnswerAtomic(db,{cardId:card.id,grade,sessionId:ses.id,taskId:task0.id,answeredAt:Date.now(),config:schedConfig(card.id),deviceId:device,operationId:opId,expectedRevision:card.revision||0});
    sync?.schedule();if(r.duplicate){await loadCache();}else{r.card=vigente(r.card);if(r.review)cache.reviews.push(r.review);noteAnswer(grade,r);undoStack.push({...before,combo:prevCombo,waitingId:`${before.sessionId}:${r.card.id}:${r.card.dueAt}`});if(undoStack.length>100)undoStack.shift();saveUndo();const idx=cache.cards.findIndex(c=>c.id===card.id);if(idx>=0)cache.cards[idx]=r.card;else cache.cards.push(r.card);{const i=cache.daily.findIndex(d=>d.day===r.daily.day);if(i>=0)cache.daily[i]=r.daily;else{cache.daily.push(r.daily);cache.daily.sort((a,b)=>a.day<b.day?-1:1);}}cache.observedCosts=estimateObservedCosts(cache.daily,{weekFactors:cache.settings.week});
      if(filas){const i=filas.findIndex(t=>t.id===r.task?.id);if(i>=0)filas[i]=r.task;if(r.vuelve)filas.push(r.vuelve);}}
    if(session!==ses||view!=='study'){adelanto=enCola=null;busy=false;if(view==='library')renderView();return;}   // has salido mientras se guardaba
    lastAnsweredCardId=card.id;lastAnsweredGrade=grade;if(!adelanto){currentTask=null;currentCard=null;revealed=false;}
    const vale=filas&&!r.duplicate&&db.tareasV===v0+1;await nextTask(vale?filas:null);if(vale&&db.tareasV===v0+1)tareasListas={s:ses.id,v:db.tareasV,filas};   // solo ha escrito esta respuesta: la lista sigue valiendo para la siguiente
    lastAnsweredGrade=null;if(!currentCard)await refreshExtraAvailability();const cola=revealed&&currentCard?.id===adelanto?enCola:null;adelanto=enCola=null;busy=false;renderView();if(cola){answerCurrent(cola).catch(showError);return;}
    scheduleWaitingRefresh().then(f=>{if(f&&currentCard)return refreshExtraAvailability(f);}).catch(()=>{});
  }catch(e){if(adelanto){currentCard=card0;currentTask=task0;revealed=true;}adelanto=enCola=null;busy=false;await recordIncident(db,'answer-save-failed',localDayKey(Date.now(),cache.settings.timezone)).catch(()=>{});renderView();throw e;}}
let waitTimer=null,waitingTask=null,lastAnsweredCardId=null,lastAnsweredGrade=null;async function scheduleWaitingRefresh(){if(waitTimer)clearTimeout(waitTimer);if(!session||view!=='study'){waitingTask=null;return;}const all=await leerTareas();if(!session||view!=='study')return;/* has salido mientras se leía */const next=all.filter(t=>t.sessionId===session.id&&t.status==='waiting'&&(!currentDeckScope.size||currentDeckScope.has(t.deckId))).sort((a,b)=>a.dueAt-b.dueAt)[0];waitingTask=next||null;if(!currentCard)renderView();if(next){const delay=Math.max(500,Math.min(60000,next.dueAt-Date.now()));waitTimer=setTimeout(async()=>{if(view!=='study'||!session)return;const hadCard=!!currentCard;await activateDueTasks();if(!hadCard){await nextTask();renderView();if(currentCard)attachFrameBridge();}else{sessionTasks=await getSessionTasks(db,session.id,[...currentDeckScope]);updateSessionCounters();}scheduleWaitingRefresh();},delay);}}
// Como en Anki: se subraya, con su color, el número del grupo al que pertenece la tarjeta que tienes delante.
function curGroup(){return currentCard?classifyCard(currentCard,todayKey())||'':'';}   // la misma regla que cuenta los grupos (16/12)
function countsSpans(c){const g=curGroup();return ['new','learning','review'].map(k=>`<span class="${k}${g===k?' cur':''}">${c[k]}</span>`).join('');}
function updateSessionCounters(){const c=newAwareCounts();const n=$('.mk-session-counts',root);if(n)n.innerHTML=countsSpans(c);const pb=$('.mk-progress',root);if(pb){$('.mk-pdeck',root)?.remove();pb.outerHTML=progressHTML(c);}}
async function refreshExtraAvailability(filas=null){
  if(!session||!deckId){extraAvailable=[];return;}const allTasks=filas||await getTasksForSession(db,session.id),used=new Set(allTasks.map(t=>t.cardId)),today=localDayKey(Date.now(),cache.settings.timezone),now=Date.now();
  extraAvailable=currentDeckCardsFor(deckId).filter(c=>!used.has(c.id)&&!c.suspended&&!c.orphan&&!c.conflict&&!c.deletedAt&&!(c.buried&&(!c.buriedUntilDay||c.buriedUntilDay>=today))&&c.phase!=='new'&&(c.dueKind==='short'?(c.dueAt||Infinity)<=now:!!c.dueDay&&c.dueDay<=today));
  if(conTecho())extraAvailable=extraAvailable.slice(0,100);// con techo, las que esperan se ofrecen de 100 en 100
}
async function studyExtra(){if(!extraAvailable.length)return;for(const c of extraAvailable){extrasHoy.add(c.id);const task={id:`${session.id}:extra:${c.id}:${Date.now()}`,sessionId:session.id,cardId:c.id,deckId:c.deckId,category:classifyCard(c),originCategory:classifyCard(c),kind:'extra',dueAt:c.dueAt||0,dueDay:c.dueDay||null,order:Date.now(),status:'pending',createdAt:Date.now()};await putOne(db,'tasks',task);}extraAvailable=[];session.status='active';delete session.completedAt;await putOne(db,'sessions',session);await nextTask();renderView();if(currentCard)attachFrameBridge();await scheduleWaitingRefresh();}
async function refreshSession(){await nextTask();await refreshExtraAvailability();renderView();if(currentCard)attachFrameBridge();await scheduleWaitingRefresh();}
function analyzeAnkiFileInWorker(file,{signal,timezone,onProgress}){
  if(typeof Worker==='undefined')return analyzeAnkiFile(file,{signal,timezone,onProgress});
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./anki-worker.js?v=1797460545',import.meta.url),{type:'module'});let settled=false;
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
  // 12/12: el cuestionario sale DESPUÉS de importar (ya se sabe cuántas tarjetas hay). La primera vez: con un mazo de temario.html,
  // el formulario de tus mazos; con otro, la configuración guiada. Después, con un mazo de temario.html, se ofrece el formulario.
  const alfa=hechos.some(f=>/ α\.apkg$/i.test(f.name)),hay=cache.cards.some(c=>!c.deletedAt);if(!hay)return;
  if(!cache.settings.schedulerChosen){if(alfa)abrirFormularioMazos().catch(showError);else abrirConfigGuiada().then(v=>{if(v)renderView();}).catch(showError);}
  else if(alfa){const a=(await sheet({title:'Tus mazos',text:'¿Preparamos cómo vas a estudiarlos?',options:[{label:'Sí',value:'yes',primary:true},{label:'Ahora no',value:null,quiet:true}]}))?.value;if(a)abrirFormularioMazos().catch(showError);}}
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
    await loadCache();await restoreImported(result.imported.generation).catch(e=>console.warn('[Monkey] recuperar importadas',e));await capLongIntervals().catch(e=>console.warn('[Monkey] tope 16 días',e));importState=null;treeSnapshot=buildTree(cache.decks);renderView();sync?.applyPending().catch(e=>console.warn('[Monkey]',e));requestPersistentStorage().catch(()=>{});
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
  const sub=$('#mk-imp-sub',root);if(sub)sub.textContent=fileDecks.length===1?`Mazo «${fileDecks[0].name}»`:fileDecks.length?`${fileDecks.length} mazos`:'Archivo de Anki';
  const b=impBody(`<div class="mk-imp-chips">${chips.join('')}</div>${opts.length===1?`<p class="mk-imp-q">Irán a «${esc(opts[0].t)}»${opts[0].s?` <small class="mk-muted">· ${esc(opts[0].s.charAt(0).toLowerCase()+opts[0].s.slice(1))}</small>`:''}</p><input type="radio" name="mk-imp-dest" value="${esc(opts[0].v)}" checked hidden>`:`<p class="mk-imp-q">¿En qué mazo las meto?</p><div class="mk-imp-opts" role="radiogroup">${opts.map((o,i)=>`<label class="mk-imp-opt${i===0?' on':''}"><input type="radio" name="mk-imp-dest" value="${esc(o.v)}" ${i===0?'checked':''}><span class="mk-imp-dot"></span><span class="mk-imp-t">${esc(o.t)}${o.s?`<small>${esc(o.s)}</small>`:''}</span></label>`).join('')}</div>`}
    ${edited?`<label class="mk-imp-rep"><input type="checkbox" id="mk-imp-rep" checked><span>Sustituir también ${edited===1?'la que editaste':`las ${edited.toLocaleString('es-ES')} que editaste`} a mano<small>Su progreso se conserva</small></span></label>`:''}
    <div class="mk-imp-actions">${impNext?'<button class="mk-quiet mk-imp-todo" data-imp="todo">Cancelar todo</button>':''}<button class="mk-secondary" data-imp="cancel">${impTanda?'Saltar':'Cancelar'}</button><button class="mk-primary" data-imp="go">Importar${impTanda?'':ids.size===1?' 1 tarjeta':` ${ids.size.toLocaleString('es-ES')} tarjetas`}</button></div>`);
  b.querySelectorAll('input[name=mk-imp-dest]').forEach(r=>r.addEventListener('change',()=>{b.querySelectorAll('.mk-imp-opt').forEach(l=>l.classList.toggle('on',l.contains(r)&&r.checked));}));
  b.querySelector('[data-imp=cancel]').onclick=()=>resolve(null);b.querySelector('[data-imp=todo]')?.addEventListener('click',()=>{impParar=true;resolve(null);});b.querySelector('[data-imp=go]').onclick=()=>{drivePrime();resolve({target:b.querySelector('input[name=mk-imp-dest]:checked')?.value??'',replaceEdited:!!b.querySelector('#mk-imp-rep')?.checked});};b.querySelector('[data-imp=go]').focus();});}
function impDone(result){const c=result.imported.counts,n=c.cards||0,ad=c.added??n,kp=c.kept||0,names=(result.analysis.decks||[]).filter(x=>!/^default$/i.test(x.name||'')).map(x=>x.name);
  const deckId=result.choice?.target||result.analysis.cards[0]?.deckId,deck=cache.decks.find(d=>d.id===deckId),dest=deck?(deck.fullName||deck.name).split('::').join(' › '):(names[0]||'tu mazo'),w=result.analysis.warnings||[];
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
  const {exportApkg}=await import('./anki-export.js?v=1797460545');
  const r=await exportApkg({deckIds:ids,decks:cache.decks.filter(x=>!x.deletedAt),cards:cache.cards.filter(c=>!puestos[c.collectionId]),notes:cache.notes||[],templates:cache.templates||[],media:cache.media||[],getMedia:mid=>getMedia(db,mid),today:todayKey()});
  if(!r.cards){toast(cache.cards.some(c=>ids.has(c.deckId)&&puestos[c.collectionId])?'Los mazos de la plataforma no se exportan. Tu progreso ya se guarda solo.':'Ese mazo no tiene tarjetas que exportar');return;}
  const url=URL.createObjectURL(r.blob),a=document.createElement('a');a.href=url;a.download=`${String(d.name).replace(/[\\/:*?"<>|]+/g,'_')}.apkg`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  toast(`Listo: ${r.cards} tarjetas${r.media?`, ${r.media} imágenes o audios`:''}. Ábrelo con Anki (Archivo → Importar).`,{ms:6000});}
async function deckMenu(id){const d=cache.decks.find(x=>x.id===id);if(!d)return;const pick=await sheet({title:d.fullName||d.name,options:[{label:'Cambiar nombre',value:'2'},...(d.extOf?[{label:'Separar de su mazo principal',value:'x2'}]:extDe(d.id)?[]:[{label:'Usar como extensión de…',value:'x1'}]),{label:'Tarjetas nuevas al día',value:'1'},{label:'Subir en la lista',value:'4'},{label:'Bajar en la lista',value:'5'},{label:'Exportar a Anki (.apkg)',value:'6'},{label:'Eliminar mazo',value:'3',danger:true},{label:'Cancelar',value:null,quiet:true}]});const choice=pick?.value;if(choice==='x2'){separarExt(d.id).catch(showError);return;}if(choice==='x1'){const ops=cache.decks.filter(x=>!x.deletedAt&&x.id!==d.id&&!x.extOf&&!extDe(x.id)&&!collectDesc(d.id).includes(x.id)).sort((a,b)=>(a.fullName||a.name).localeCompare(b.fullName||b.name,'es'));if(!ops.length){toast('No hay otro mazo al que unirlo');return;}const m=await sheet({title:`«${d.name}» será la extensión de…`,options:[...ops.map(x=>({label:(x.fullName||x.name).split('::').join(' › '),value:x.id})),{label:'Cancelar',value:null,quiet:true}]});if(m?.value)unirExt(d.id,m.value).catch(showError);return;}if(choice==='6'){exportDeckToAnki(id).catch(showError);return;}if(choice==='1'){const v=await askText({title:'Tarjetas nuevas al día',text:`Para «${d.name}». Déjalo vacío para no poner límite${cache.settings.globalNewLimit!=null?` (se usará el general: ${cache.settings.globalNewLimit})`:' (entran todas)'}.`,value:String(deckLimitOf(d)??''),type:'number',placeholder:cache.settings.globalNewLimit!=null?String(cache.settings.globalNewLimit):'Todas'});if(v===null)return;d.newLimit=v===''?null:Math.max(0,Number(v)||0);d.newLimitUser=v!=='';d.revision=(d.revision||0)+1;d.localContentOverride=true;putOne(db,'decks',d).then(loadCache).then(renderView);}else if(choice==='2'){const v=await askText({title:'Cambiar nombre',value:d.name,placeholder:'Nombre del mazo'});if(v?.trim()){d.name=v.trim();const parent=cache.decks.find(x=>x.id===d.parentId);d.fullName=parent?`${parent.fullName||parent.name}::${d.name}`:d.name;d.revision=(d.revision||0)+1;d.localContentOverride=true;putOne(db,'decks',d).then(loadCache).then(renderView);}}else if(choice==='3'){(async()=>{const ids=new Set([id,...collectDesc(id)]),gone=cache.cards.filter(x=>ids.has(x.deckId));recentDeleteBatch=[...gone.map(x=>({type:'card',id:x.id})),...[...ids].map(x=>({type:'deck',id:x}))];cache.decks=cache.decks.filter(x=>!ids.has(x.id));cache.cards=cache.cards.filter(x=>!ids.has(x.deckId));treeSnapshot=buildTree(cache.decks);renderView();const work=softDeleteMany(db,[...gone.map(c=>({entityType:'card',id:c.id,revision:c.revision})),...[...ids].map(x=>({entityType:'deck',id:x}))]);toast(`«${d.name}» eliminado`,{action:'Deshacer',onAction:()=>work.then(undoDeleteBatch).then(()=>toast(`«${d.name}» recuperado`)).catch(showError)});await work;await loadCache();if(view==='library')renderView();})().catch(showError);}else if(choice==='4'||choice==='5'){(async()=>{const siblings=cache.decks.filter(x=>(x.parentId||null)===(d.parentId||null)).sort((a,b)=>(a.order||0)-(b.order||0));const i=siblings.findIndex(x=>x.id===id),j=i+(choice==='4'?-1:1);if(j<0||j>=siblings.length)return;const a=siblings[i],b=siblings[j],[aOrder,bOrder]=[a.order||0,b.order||0];a.order=bOrder;b.order=aOrder;a.revision=(a.revision||0)+1;b.revision=(b.revision||0)+1;a.localContentOverride=true;b.localContentOverride=true;await putOne(db,'decks',a);await putOne(db,'decks',b);await loadCache();treeSnapshot=buildTree(cache.decks);renderView();})();}}
// Suspender desde el estudio (11/12): pasa a la siguiente y deja deshacer desde el aviso
async function eliminarTarjeta(c){if(!c)return;
  if((await sheet({title:'¿Eliminar esta tarjeta?',text:'Va a la papelera con su progreso. Puedes recuperarla cuando quieras.',options:[{label:'Eliminar',value:'ok',danger:true},{label:'Cancelar',value:null,quiet:true}]}))?.value!=='ok')return;
  await softDeleteMany(db,[{entityType:'card',id:c.id,revision:c.revision}]);await loadCache();searchResults=searchResults.filter(x=>x.id!==c.id);for(const g of buscaGrupos)g.L=g.L.filter(x=>x.id!==c.id);if(view==='card'){previewCard=null;previewList=[];view=previewVolver;}if(view==='search')ponResultados(buscaGrupos.flatMap(g=>g.L));if(view==='study'){currentCard=null;await nextTask();}renderView();
  toast('Está en la papelera',{action:'Deshacer',onAction:()=>undoDeleted(c.id).catch(showError)});}
async function toggleSuspend(card){if(!card)return;card.suspended=!card.suspended;card.revision=(card.revision||0)+1;await putOne(db,'cards',card);await logOperation(db,{type:card.suspended?'suspend':'unsuspend',entityType:'card',entityId:card.id,revision:card.revision});await loadCache();if(view==='study'){currentCard=null;await nextTask();}renderView();}
function editCard(id,volver='library'){const card=cache.cards.find(c=>c.id===id);if(!card)return;const note=noteForCard(card);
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
  const editBefore=isNew||templateChanges?null:{type:'edit',noteBefore:structuredClone(baseNote),cardsBefore:siblings.map(c=>structuredClone(c)),cardId:sourceCard.id,sessionId:session?.id};
  if(templateChanges){const affectedCount=cache.cards.filter(card=>{const n=cache.notes.find(x=>x.id===card.noteId);return !card.deletedAt&&String(n?.modelId)===String(template.sourceModelId)&&(!template.collectionId||!card.collectionId||card.collectionId===template.collectionId);}).length;if(!inline&&(await sheet({title:'Cambio en la plantilla',text:`La plantilla pertenece al tipo de nota completo y puede afectar a ${affectedCount} tarjetas. El contenido se regenerará sin reiniciar su progreso. ¿Guardar?`,options:[{label:'Guardar igualmente',value:'ok',primary:true},{label:'Cancelar',value:null,quiet:true}]}))?.value!=='ok')return;}
  let deck=null;
  if(isNew){const deckId=$('#mk-edit-deck',root)?.value;try{localStorage.setItem('mk-last-deck',deckId||'');}catch{}deck=cache.decks.find(d=>d.id===deckId&&!d.deletedAt);if(!deck)throw new Error('Selecciona un mazo válido antes de guardar.');sourceCard.deckId=deck.id;sourceCard.collectionId=deck.collectionId||'manual';sourceCard.source='manual';sourceCard.noteType='Básica';sourceCard.cardType='Básica';sourceCard.templateId='manual-basic';sourceCard.templateName='Básica';sourceCard.createdAt=Date.now();sourceCard.firstAnsweredAt=null;sourceCard.phase='new';sourceCard.stepIndex=null;sourceCard.nominalInterval=0;sourceCard.dueAt=0;sourceCard.dueDay=null;sourceCard.dueKind='new';sourceCard.suspended=false;sourceCard.orphan=false;sourceCard.conflict=false;}
  const note=isNew?{id:sourceCard.noteId,source:'manual',sourceGuid:sourceCard.noteId,modelId:'manual-basic',modelName:'Básica',createdAt:Date.now(),deckId:deck.id,deckIds:[deck.id]}:baseNote;
  const prepared=prepareNoteEdit({note,fields,tags,cards:isNew?[sourceCard]:cache.cards,notes:isNew?[note]:cache.notes,templates:cache.templates,mediaNames:cache.media.filter(m=>!m.collectionId||!sourceCard.collectionId||m.collectionId===sourceCard.collectionId).map(m=>m.name).filter(Boolean),templateId:template?.id||null,templateChanges});
  const cardsToSave=isNew?[{...sourceCard,...prepared.cards[0],fields:{...fields},tags:[...tags],localContentOverride:true}]:prepared.cards;
  if(isNew&&!cardsToSave.length){const c={...sourceCard,frontHtml:fields.Front||'',backHtml:fields.Back||'',fields:{...fields},tags:[...tags]};cardsToSave.push(c);}
  const mediaRows=(await Promise.all(editorSessionMediaIds.map(id=>getOne(db,'media',id)))).filter(Boolean);   // la fila completa (con el archivo), no la copia resumida de la caché
  const device=(await getOne(db,'meta','deviceId'))?.value||'device',now=Date.now(),opId=`${device}:${uid()}`,tx=db.transaction(['cards','notes','templates','operations','meta','media'],'readwrite');
  if(isNew)tx.objectStore('cards').put(cardsToSave[0]);else for(const c of cardsToSave)tx.objectStore('cards').put(c);
  tx.objectStore('notes').put(prepared.note);for(const t of prepared.templates)tx.objectStore('templates').put(t);for(const m of mediaRows)tx.objectStore('media').put({...m,editorTemp:false});
  const seq=tx.objectStore('meta').get('operationSequence');seq.onsuccess=()=>{const sequence=(seq.result?.value||0)+1;tx.objectStore('meta').put({key:'operationSequence',value:sequence});tx.objectStore('operations').put({operationId:opId,sequence,deviceId:device,type:isNew?'create':'edit-note',entityType:isNew?'card':'note',entityId:isNew?sourceCard.id:prepared.note.id,revision:isNew?cardsToSave[0].revision:prepared.note.revision,createdAt:now,payload:{fields:Object.keys(fields),templateId:templateChanges?template?.id||null:null,affectedCards:cardsToSave.length}});};
  await txComplete(tx);const savedMedia=editorSessionMediaIds.splice(0);if(savedMedia.length)driveQueueMedia(savedMedia).catch(e=>console.warn('[Monkey] Drive',e));if(isNew){editingCard=null;editingNewCard=false;await loadCache();if(splitReturn){const back=splitReturn;splitReturn=null;await startStudy(back);return;}view='library';renderView();return;}
  if(editBefore){undoStack.push(editBefore);if(undoStack.length>100)undoStack.shift();saveUndo();}
  editing=false;editingHtml=false;await loadCache();if(inline){const updated=cache.cards.find(c=>c.id===sourceCard.id)||null;if(view==='card'){previewCard=updated;if(previewCard)previewList=previewList.map(c=>c.id===previewCard.id?previewCard:c);renderView();attachFrameBridge();}else{currentCard=updated;renderView();}}else{editingCard=null;view='library';renderView();}
}
// Cada día de la semana: jornada entera (cuenta 1 día en los intervalos), media jornada (0,5) o descanso (0).
const WD_NAMES={1:'Lunes',2:'Martes',3:'Miércoles',4:'Jueves',5:'Viernes',6:'Sábado',0:'Domingo'};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// ===== Tarjetas que fallas mucho (3/12) =====
// A los 6 fallos en repaso (y luego cada 6 más), al ver la respuesta sale un aviso discreto con tres salidas.
const LEECH=6;
const leechCount=c=>Number(c?.reviewFailures)||0;
function isLeech(c){const n=leechCount(c);return n>=LEECH&&n-(Number(c.leechAck)||0)>=LEECH;}
function leechHTML(c){if(!c||!isLeech(c))return '';return `<div class="mk-leech" role="status"><span class="mk-leech-text">Esta tarjeta la has fallado ${leechCount(c)} veces</span><span class="mk-leech-acts"><button data-action="leech-edit">Reescribir</button><button data-action="leech-split">Partir en dos</button><button class="quiet" data-action="leech-ok">Seguir</button></span></div>`;}
async function ackLeech(c){if(!c)return;const stored=cache.cards.find(x=>x.id===c.id)||c;stored.leechAck=leechCount(stored);stored.revision=(stored.revision||0)+1;c.leechAck=stored.leechAck;await putOne(db,'cards',stored);sync?.schedule?.();}
// «Partir en dos»: abre «Crear tarjeta» en el mismo mazo con el contenido de esta, para quedarte con una parte en cada una.
let splitReturn=null;
async function splitLeech(){const c=currentCard;if(!c)return;await ackLeech(c);splitReturn=deckId;
  const back=String(c.backHtml||''),cut=back.search(/<hr[^>]*id=["']?answer["']?[^>]*>/i);
  abrirBorrador({tipo:'mk-basic',campos:{Anverso:c.frontHtml||'',Reverso:cut>=0?back.slice(cut).replace(/^<hr[^>]*>/i,''):back},tags:c.tags||[],card:{id:uid(),noteId:uid(),deckId:c.deckId,collectionId:c.collectionId||'manual',source:'manual',frontHtml:'',backHtml:'',tags:[],revision:0,contentRevision:0},nuevo:true});view='editor';renderView();}
function leechListHTML(){const list=cache.cards.filter(c=>!c.deletedAt&&leechCount(c)>=LEECH).sort((a,b)=>leechCount(b)-leechCount(a)).slice(0,50);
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
// ===== Repartir la carga (3/12) =====
// El plan se guarda en ajustes (loadPlan) y se recalcula solo cada día con lo que quede por empezar, hasta su último día.
// Empezada ese día de verdad: al enseñarla se le pone la fecha, pero si se deshace vuelve a ser nueva y no gasta cupo (16/12).
const empezada=(c,day)=>c.introducedDay===day&&c.phase!=='new';
function introducedToday(){const t=todayKey();return cache.cards.filter(c=>empezada(c,t)).length;}
function planQuota(day=todayKey()){const p=cache?.settings?.loadPlan;if(!p||!p.end||day>p.end||day<(p.start||day))return null;
  return (day===p.computedFor?(p.todayBase||0):0)+(Number(p.quota?.[day])||0);}
// Techo de tarjetas al día (16/12): las que hoy esperan y las nuevas que caben. Se guarda mientras no cambien las tarjetas ni los ajustes.
let techoHoy=null;const extrasHoy=new Set();
function conTecho(){const s=cache.settings;if(!(Number(s.techoDia)>0)||restDayToday())return null;const day=todayKey(),q=planQuota(day),k=[day,s.techoDia,q,s.globalNewLimit,s.maxInterval,s.fsrsMaxInterval,s.scheduler,s.examDate,effectiveFactor(day,s.week)].join('|');
  if(techoHoy?.k!==k||techoHoy.cards!==cache.cards){const no=sinEnchufar(),f=effectiveFactor(day,s.week);techoHoy={k,cards:cache.cards,...repartirTecho({cards:no.size?cache.cards.filter(c=>!no.has(c.deckId)):cache.cards,day,config:s,nuevas:q??(s.globalNewLimit==null?null:Math.ceil(s.globalNewLimit*f))})};}
  return techoHoy;}
const espera=c=>!!conTecho()?.esperan.has(c.id)&&!extrasHoy.has(c.id);
// Si el techo sube o se quita con el día empezado, las que esperaban vuelven a la lista de hoy.
// Tareas creadas antes de poner el techo: se saltan (no se dan por hechas) si la tarjeta hoy espera.
const enEspera=(t,c)=>(t.kind==='due'||t.kind==='overdue')&&espera(c);
async function reponerEsperas(){if(!session?.esperan?.length)return;const e=conTecho()?.esperan,vuelven=session.esperan.filter(id=>!e?.has(id));if(!vuelven.length)return;
  const day=todayKey(),porId=new Map(cache.cards.map(c=>[c.id,c])),all=await getTasksForSession(db,session.id),hay=new Set(all.map(t=>t.cardId));let order=Math.max(0,...all.map(t=>t.order??0))+1;
  const tx=db.transaction(['tasks','sessions'],'readwrite');for(const id of vuelven){const c=porId.get(id);if(!c||hay.has(id)||!c.dueDay||c.dueDay>day||!classifyCard(c,day))continue;const cat=classifyCard(c,day);
    tx.objectStore('tasks').put({id:`${session.id}:${id}:${c.dueAt||c.dueDay}`,sessionId:session.id,cardId:id,deckId:c.deckId,category:cat,originCategory:cat,kind:'due',dueAt:c.dueAt||0,dueDay:c.dueDay,order:order++,day,status:'pending',createdAt:Date.now()});}
  session.esperan=session.esperan.filter(id=>e?.has(id));tx.objectStore('sessions').put(session);await txDone(tx);}
function newCfg(day=todayKey()){const q=planQuota(day);if(q==null){const t=cache.settings.globalNewLimit==null&&day===todayKey()?conTecho():null;return t?{...cache.settings,globalNewLimit:(t.nuevas+introducedToday())/(effectiveFactor(day,cache.settings.week)||1)}:cache.settings;}const f=effectiveFactor(day,cache.settings.week);return {...cache.settings,globalNewLimit:f>0?q/f:0};}
function newCapReached(){const q=planQuota(todayKey());return q!=null&&introducedToday()>=q;}
// Fallos reales de los últimos 30 días (si hay bastantes respuestas); si no, valores típicos.
function failRates(){const since=Date.now()-30*DAY_MS,acc={new:[0,0],learning:[0,0],review:[0,0]};
  for(const r of cache.reviews||[]){if(!(r.answeredAt>=since))continue;const k=r.fromPhase==='new'?'new':r.fromPhase==='review'?'review':'learning';acc[k][0]++;if(r.grade==='again')acc[k][1]++;}
  const pick=(k,def)=>acc[k][0]>=150?Math.min(.6,Math.max(.01,acc[k][1]/acc[k][0])):def;return {new:pick('new',.3),learning:pick('learning',.1),review:pick('review',.06)};}
// Mazos que cubre el reparto activo (null = todos; los repartos anteriores al 3/12 no lo guardaban). Los mazos que se
// importan después quedan aparcados (sin nuevas) hasta que termine el reparto o se vuelva a repartir.
function planDecks(){const p=cache?.settings?.loadPlan;if(!p||!Array.isArray(p.decks)||p.end<todayKey())return null;return new Set(p.decks);}
// Una atrasada movida por un reparto y aún sin estudiar vuelve a su fecha original (para recalcular o deshacer).
const unpackFrom=s=>{const [dueDay,dueAt,dueKind]=String(s||'').split('|');return {dueDay:dueDay||null,dueAt:Number(dueAt)||0,dueKind:dueKind||'calendar'};};
const movedByPlan=c=>!!(c.catchFrom&&c.catchUp&&c.catchUp===c.dueDay);
function cardsBeforePlan(){return cache.cards.map(c=>movedByPlan(c)?{...c,...unpackFrom(c.catchFrom),catchUp:undefined}:c);}
// Cada preparar… lee las tarjetas una vez y devuelve la función (días, ¿de estudio?) → reparto, que sale en un instante (16/12).
const prepararPlan=o=>prepararReparto({cards:cache.cards,today:todayKey(),config:cache.settings,costs:cache.observedCosts||{},fail:failRates(),overdue:false,introducedToday:introducedToday(),...o});
const planDesdeCero=techo=>prepararPlan({cards:cardsBeforePlan(),overdue:!techo/* con techo, las atrasadas esperan su turno: no se reparten */,deckIds:mazosDelReparto()});// al abrir la ventana: todo, como si no hubiera reparto
// Las extensiones sin enchufar (y sus submazos) no cuentan en el reparto: no se estudian hasta que se enchufan (16/12).
function sinEnchufar(){const out=new Set(cache.decks.filter(d=>!d.extOn&&extOculta(d)).map(d=>d.id));for(let n=-1;n!==out.size;){n=out.size;for(const d of cache.decks)if(out.has(d.parentId))out.add(d.id);}return out;}
function mazosDelReparto(){const no=sinEnchufar();return new Set(cache.decks.filter(d=>!d.deletedAt&&!no.has(d.id)).map(d=>d.id));}
const saveLoadPlan=p=>coleccion.ajustar({loadPlan:p||{removed:true,createdAt:Date.now()}});
async function refreshLoadPlan(force=false){let p=cache.settings.loadPlan;if(!p||p.removed||!p.end)return;const today=todayKey();
  // Los repartos hechos antes del arreglo no subieron createdAt al añadir mazos: se les da versión nueva una sola vez
  // para que el otro dispositivo acepte también los mazos que ya se añadieron desde el móvil (14/12).
  if(p.v!==2){await saveLoadPlan({...p,v:2,createdAt:Date.now()});p=cache.settings.loadPlan;}
  if(today>p.end){await saveLoadPlan({removed:true,createdAt:Date.now(),v:2});return;}
  if(!force&&p.computedFor===today)return;
  const r=prepararPlan({deckIds:planDecks()})(dayNumber(p.end)-dayNumber(today)+1);if(!r.ok)return;
  await saveLoadPlan({...p,computedFor:today,quota:r.quota,todayBase:introducedToday()});}
async function applyLoadPlan(r,extra={}){const today=todayKey(),tz=cache.settings.timezone;
  if(r.moves.length){const byId=new Map(r.moves.map(m=>[m.id,m.day]));const tx=db.transaction('cards','readwrite'),st=tx.objectStore('cards');
    for(const c of cache.cards){const day=byId.get(c.id);if(!day)continue;const q=st.get(c.id);q.onsuccess=()=>{const b=q.result||structuredClone(c);if(!movedByPlan(b))b.catchFrom=`${b.dueDay||''}|${b.dueAt||0}|${b.dueKind||''}`;b.dueDay=day;b.dueAt=instantForDayStart(day,tz);b.dueKind='calendar';b.catchUp=day;b.plannedDay=null;b.revision=(b.revision||0)+1;st.put(b);};}
    await txDone(tx);
    if(session){const later=new Set(r.moves.filter(m=>m.day>today).map(m=>m.id)),all=await getTasksForSession(db,session.id);const borra=db.transaction('tasks','readwrite');for(const t of all)if(t.status==='pending'&&later.has(t.cardId))borra.objectStore('tasks').delete(t.id);await txDone(borra);sessionTasks=await getSessionTasks(db,session.id,[...currentDeckScope]);}}
  await saveLoadPlan({start:today,end:r.end,days:r.days,computedFor:today,quota:r.quota,todayBase:introducedToday(),createdAt:Date.now(),v:2,decks:extra.decks||[...mazosDelReparto()],modo:extra.modo==='seguido'?'seguido':'vez',orden:extra.orden||[]});
  await loadCache();if(session)await topUpNewCards(today).catch(()=>{});sync?.schedule?.();}
// Quitar el reparto: las nuevas vuelven a tu límite normal y las atrasadas que movió y aún no has estudiado vuelven a su
// fecha de antes (las ya estudiadas siguen su curso).
async function undoLoadPlan(){const back=cache.cards.filter(movedByPlan);
  if(back.length){const tx=db.transaction('cards','readwrite'),st=tx.objectStore('cards');
    for(const c of back){const q=st.get(c.id);q.onsuccess=()=>{const b=q.result||structuredClone(c);if(!movedByPlan(b))return;Object.assign(b,unpackFrom(b.catchFrom));delete b.catchUp;delete b.catchFrom;b.plannedDay=null;b.revision=(b.revision||0)+1;st.put(b);};}
    await txDone(tx);}
  await saveLoadPlan(null);await loadCache();
  if(session&&back.length){const today=todayKey(),all=await getTasksForSession(db,session.id),have=new Set(all.filter(t=>t.status==='pending').map(t=>t.cardId));let order=Math.max(0,...all.map(t=>t.order??0))+1;
    for(const c0 of back){const c=cache.cards.find(x=>x.id===c0.id);if(!c||have.has(c.id)||!classifyCard(c,today))continue;const due=c.dueKind==='short'?localDayKey(c.dueAt||Date.now(),cache.settings.timezone):c.dueDay;if(!due||due>today)continue;
      await putOne(db,'tasks',{id:`${session.id}:undo:${c.id}:${Date.now()}`,sessionId:session.id,cardId:c.id,deckId:c.deckId,category:classifyCard(c,today),originCategory:classifyCard(c,today),kind:'extra',dueAt:c.dueAt||0,dueDay:c.dueDay||null,order:order++,status:'pending',createdAt:Date.now()});}
    sessionTasks=await getSessionTasks(db,session.id,[...currentDeckScope]);}
  sync?.schedule?.();}
// Reparto «uno detrás de otro» (11/12): orden de los mazos guardado en el reparto; los que no estén, detrás.
function planSeq(){const p=cache?.settings?.loadPlan;return !!(p&&p.modo==='seguido'&&p.end>=todayKey());}
function planOrden(base){const o=cache?.settings?.loadPlan?.orden||[];return [...new Set([...o,...base])];}
// ===== Formulario de tus mazos (11/12) =====
// Qué mazos, a la vez o uno detrás de otro, extensiones, tiempo, días y examen; el plan sale del reparto real (planLoad).
const nombreMazo=d=>String(d?.name||'').split('::').pop().trim();
function extParaMazo(d){const e=extDe(d.id);if(e)return e;const s=sugerenciasExt().find(x=>x.main.id===d.id);return s?s.ext:null;}
function datosMazos(){const today=todayKey(),nuevas=new Map();for(const c of cache.cards)if(c.phase==='new'&&classifyCard(c,today))nuevas.set(c.deckId,(nuevas.get(c.deckId)||0)+1);
  const orden=flattenDeckTree(buildTree(cache.decks)),porId=new Map(cache.decks.filter(d=>!d.deletedAt).map(d=>[d.id,d]));
  const mazos=orden.map(id=>porId.get(id)).filter(d=>d&&!d.extOf&&!/^extensi[oó]n\s+de\s/i.test(nombreMazo(d))&&(nuevas.get(d.id)||0)>0)
    .map(d=>{const e=extParaMazo(d);return {id:d.id,nombre:nombreMazo(d),nuevas:nuevas.get(d.id)||0,ext:e?{id:e.id,nuevas:nuevas.get(e.id)||0}:null};});
  return {mazos,tarjetas:tarjetasDia(),semana:cache.settings.week,examen:cache.settings.examDate&&cache.settings.examDate>today?cache.settings.examDate:''};}
// Se guarda por mazos, máximo y semana: en «Tu plan» se prueban muchas fechas seguidas.
const semanaDe=e=>({...e.semana,...(cache.settings.week?.dates?{dates:cache.settings.week.dates}:{})});
let planesMazos=new Map();
function planDeMazos(e){const k=JSON.stringify([e.decks,e.ext,e.tope,e.semana,!!e.techo]);if(planesMazos.has(k))return planesMazos.get(k);const p=prepararMazos(e);planesMazos.set(k,p);return p;}
function prepararMazos(e){const week=semanaDe(e),ids=new Set(e.decks);
  if(e.ext)for(const id of e.decks){const d=cache.decks.find(x=>x.id===id),x=d&&extParaMazo(d);if(x)ids.add(x.id);}
  return prepararPlan({cards:cardsBeforePlan(),config:{...cache.settings,week,...(e.tope?{[campoTope()]:e.tope}:{})},overdue:!e.techo,deckIds:ids});}
const campoTope=()=>cache.settings.scheduler==='fsrs'?'fsrsMaxInterval':'maxInterval',LIMITE_REPARTO='2028-09-30';
// Para cada número de tarjetas al día, en cuántos días se pueden empezar todas con ese máximo entre repasos (null = no caben).
// Es lo que enseña la pregunta «¿Cuántas tarjetas al día puedes hacer?» (Pedro, 16/12).
function opcionesDeCarga(e,tope,cargas){const plan=planDeMazos({...e,tope}),t0=dayNumber(todayKey()),max=Math.max(365,dayNumber(LIMITE_REPARTO)-t0+1);
  const m=new Map(diasQueCaben(plan,cargas,max).map(([n,d])=>[n,d&&{dias:d,fin:keyFromDayNumber(t0+d-1)}]));
  m.minimo=semanaMasCargada(plan(max));return m;}// minimo: lo que harían falta al día aun acabando lo más tarde posible
function cuantasTienen(e){const ids=new Set(e.decks),today=todayKey();if(e.ext)for(const d of cache.decks)if(ids.has(d.id)){const x=extParaMazo(d);if(x)ids.add(x.id);}return cache.cards.filter(c=>ids.has(c.deckId)&&classifyCard(c,today)).length;}
function calcularPlanMazos(e){const t0=dayNumber(todayKey()),r=planDeMazos(e)(e.dias||Math.max(365,dayNumber(LIMITE_REPARTO)-t0+1),false,e.techo||0);if(!r.ok)return {ok:false,techo:r.reason==='techo'};
  const en=r.series.slice(0,r.span),fin=[...en].reverse().find(x=>x.nuevas>0)?.day||r.end;
  return {ok:true,r,series:r.series,span:r.span,fin,hoy:en[0].factor>0?en[0]:null,semana:semanaMasCargada(r),noCabe:!e.dias,exceso:r.exceso,cartas:cuantasTienen(e),metodo:cache.settings.scheduler};}
// Mando «Nuevas al día» de «Tu plan»: entre qué valores se llega a la meta, y cuántos días dura el reparto con cada uno.
function ritmoMazos(e,meta){const r=planDeMazos(e)(e.dias||1,false,0),week=semanaDe(e),t0=dayNumber(todayKey()),tope=Math.max(365,dayNumber(LIMITE_REPARTO)-t0+1),J=[0];
  for(let d=0;d<tope;d++)J.push(J[d]+effectiveFactor(keyFromDayNumber(t0+d),week));
  const N=r.fresh,ultimo=Math.min(tope,Math.max(dayNumber(meta)-t0+1,e.dias||tope)),al=d=>Math.max(1,N/Math.max(.5,J[d])),n=Math.round(al(e.dias||tope)),min=Math.min(n,Math.ceil(al(ultimo)));
  return {n,min,max:Math.max(min,Math.min(N,Math.max(2*n,Math.ceil(al(Math.ceil(ultimo*.3)))))),dias:x=>{const d=J.findIndex(j=>j>=N/x-1e-9);return d>0?d:ultimo;}};}
async function abrirFormularioMazos(){planesMazos=new Map();const datos=datosMazos();if(!datos.mazos.length){toast('No hay mazos con tarjetas sin empezar');return;}
  datos.temario=await temarioImportado();datos.tope=cache.settings.schedulerChosen?maxGap():null;datos.techo=Number(cache.settings.techoDia)>0;const e=await abrirPlanMazos(root,datos,{plan:calcularPlanMazos,opciones:opcionesDeCarga,ritmo:ritmoMazos});if(!e)return;const antes=maxGap();
  const week={...e.semana,...(cache.settings.week?.dates?{dates:cache.settings.week.dates}:{})},calendarChanged=[1,2,3,4,5,6,0].some(k=>Number(week[k])!==Number(cache.settings.week?.[k]??1));
  await coleccion.ajustar({week,...(e.tope?{[campoTope()]:e.tope}:{}),tarjetasDia:e.tarjetas,techoDia:e.techo||0,examDate:e.examen||cache.settings.examDate||null,schedulerChosen:true,calendarConfigVersion:(cache.settings.calendarConfigVersion||1)+(calendarChanged?1:0)});
  if(calendarChanged||maxGap()!==antes)await capStrict();if(calendarChanged)await rebalanceAll();
  const ids=[...e.decks];
  for(const id of e.decks){const d=cache.decks.find(x=>x.id===id),x=d&&extParaMazo(d);if(!x)continue;
    if(e.ext){if(x.extOf!==id)await unirExt(x.id,id);await enchufar(x.id,true);ids.push(x.id);}else if(x.extOf===id&&x.extOn)await enchufar(x.id,false);}
  planesMazos=new Map();const res=calcularPlanMazos(e);planesMazos=new Map();if(!res.ok){showError(new Error('No se ha podido calcular el plan.'));return;}
  await applyLoadPlan(res.r,{decks:ids,modo:e.modo,orden:e.decks});renderView();toast('Plan listo');}
// Cuánto del temario de Pedro tiene importado (12/12): el temario son 40 temas (Pedro). Se cuentan los temas distintos de sus mazos
// principales «α» de temario.html que la persona tiene (campo «tema» de temario/mazos/indice.json). Con 32 o más (80 %), «completo».
// Sin mazos suyos, null (no se sabe). Si el índice trae «temasTotal», manda ese número.
const TEMAS_TOTAL=40;let indiceMazos=null;
async function leerIndiceMazos(){try{if(!indiceMazos){const res=await fetch(new URL('temario/mazos/indice.json',location.href),{cache:'no-cache'});if(!res.ok)return null;indiceMazos=await res.json();}}catch{return null;}
  return Array.isArray(indiceMazos)?indiceMazos:indiceMazos?.mazos||[];}
async function temarioImportado(){const I=await leerIndiceMazos();if(!I)return null;
  const lista=I.filter(m=>m.tipo==='principal'),orden=ordenDeBases(I);
  const tengo=new Set(cache.decks.filter(d=>!d.deletedAt&&cache.cards.some(c=>c.deckId===d.id&&!c.deletedAt)).map(posTema));
  const temas=new Set(lista.filter(m=>tengo.has(orden['#'+m.id])).map(m=>m.tema||m.mazo));if(!temas.size)return null;
  const total=Number(indiceMazos?.temasTotal)||TEMAS_TOTAL;return {tengo:temas.size,total,completo:temas.size>=Math.ceil(total*.8)};}
// Tarjetas al día que la persona dice que puede hacer (12/12; antes se preguntaba en minutos: 1 h ≈ 400 tarjetas).
function tarjetasDia(){const t=Number(cache.settings.tarjetasDia);if(t>0)return t;const m=Number(cache.settings.minutosDia);return m>0?Math.round(m/60*400):null;}
function planActive(){const p=cache?.settings?.loadPlan;return !!(p&&p.end>=todayKey());}
// ===== Añadir mazos a un reparto en marcha (9/12) =====
// Los mazos que entran después de repartir no se quedan esperando: se suman al reparto sin rehacerlo. Lo que ya tenías
// sigue igual (las atrasadas movidas no se tocan) y las nuevas se reparten encima, rellenando primero los días más ligeros.
// La fecha final la elige la persona en la misma ventana de «Repartir la carga»; al abrirla sale la del reparto (16/12).
// Las extensiones desenchufadas no cuentan (16/12): se enchufan cuando la persona quiere, y entonces sí se avisa.
function parkedNew(){const pd=planDecks();if(!pd)return {n:0,decks:[]};const t=todayKey(),by=new Map(),fuera=sinEnchufar();
  for(const c of cache.cards)if(c.phase==='new'&&!pd.has(c.deckId)&&!fuera.has(c.deckId)&&!c.conflict&&classifyCard(c,t))by.set(c.deckId,(by.get(c.deckId)||0)+1);
  return {n:[...by.values()].reduce((a,b)=>a+b,0),decks:[...by.keys()]};}
function planConMazos(extraDecks=[]){return prepararPlan({deckIds:new Set([...(planDecks()||[]),...extraDecks])});}
async function applyAddPlan(r,extraDecks){const p=cache.settings.loadPlan,today=todayKey(),now=Date.now();
  // El reparto modificado debe nacer como versión nueva: si conserva el createdAt del plan que ya hay en el otro
  // dispositivo, newerPlan se queda con su copia y los mazos añadidos aquí no aparecen allí (14/12).
  await saveLoadPlan({...p,end:r.end,days:r.days,computedFor:today,quota:r.quota,todayBase:introducedToday(),decks:[...new Set([...(p.decks||[]),...extraDecks])],createdAt:now,v:2,addedAt:now});
  await loadCache();if(session)await topUpNewCards(today).catch(()=>{});sync?.schedule?.();}
const CHEV_REP='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>';
// Ventana de «Repartir la carga» (rehecha el 16/12): se mueve la fecha final y el reparto cambia al momento. Tocando o
// recorriendo el gráfico se lee lo que toca cada día. Si hay mazos nuevos fuera del reparto, la misma ventana los añade sin
// rehacerlo, y dice cuánto era antes el día más cargado.
// Con más de 500 días, cada barra del gráfico es una semana (media de sus días de estudio): una por día no cabe en el móvil.
function porSemanas(serie,span){const marca=serie.map((x,i)=>({...x,despues:i>=span}));if(marca.length<=500)return marca;const out=[];
  for(let i=0;i<marca.length;i+=7){const s=marca.slice(i,i+7),en=s.filter(x=>x.factor>0),m=k=>en.reduce((a,x)=>a+x[k],0)/(en.length||1);out.push({...s[0],semana:true,factor:en.length?1:0,nuevas:m('nuevas'),repasos:m('repasos')});}return out;}
function openReparto(){if(!root)return;$('.mk-sheet-wrap',root)?.remove();const today=todayKey(),t0=dayNumber(today),p=cache.settings.loadPlan,activo=planActive(),examen=cache.settings.examDate>today?cache.settings.examDate:null,fuera=activo?parkedNew():{n:0},titulo=fuera.n?'Añadir al reparto':'Repartir la carga';
  const fmt=n=>Math.round(n).toLocaleString('es-ES',{useGrouping:'always'}),fecha=n=>keyFromDayNumber(t0+n-1),diasHasta=k=>dayNumber(k)-t0+1,TOPE=Math.max(365,diasHasta(LIMITE_REPARTO),activo?diasHasta(p.end):0)/* tope de Pedro (16/12): septiembre de 2028 */,preparar=()=>fuera.n?planConMazos(fuera.decks):planDesdeCero(techo);let techo=Number(cache.settings.techoDia)||0,ultimoTecho=techo||tarjetasDia()||800;
  const inicio=Math.min(TOPE,activo?diasHasta(p.end):studySpan(today,16,cache.settings.week)||16);let largo=Math.min(TOPE,Math.max(inicio+365,examen?diasHasta(examen):0));// la barra deja siempre un año por delante; sin pasar del tope
  const w=document.createElement('div');w.className='mk-sheet-wrap';
  w.innerHTML=`<div class="mk-sheet mk-rep" role="dialog" aria-modal="true" aria-label="${titulo}" data-noswipe><div class="mk-rep-cab"><h3>${titulo}</h3>${activo?'<button type="button" class="mk-rep-off" data-r="off">Quitar reparto</button>':''}</div>
    <div class="mk-rep-cab"><p class="mk-sheet-text mk-rep-que">&nbsp;</p>${examen?'<button type="button" class="mk-chip" data-examen>Antes del examen</button>':''}</div>
    <div class="mk-rep-fecha"><button type="button" class="mk-rep-paso" data-paso="-1" aria-label="Un día antes">${CHEV_REP}</button>
      <label class="mk-rep-dia"><small>Todas empezadas para el</small><b></b><input type="date" min="${today}" max="${fecha(TOPE)}" aria-label="Fecha final"></label>
      <button type="button" class="mk-rep-paso sig" data-paso="1" aria-label="Un día después">${CHEV_REP}</button></div>
    <input class="mk-rep-barra" type="range" min="1" max="${largo}" value="${inicio}" aria-label="Fecha final">
    <div class="mk-rep-techo"><button type="button" class="mk-rep-sw" role="switch" data-techo="sw"><i aria-hidden="true"></i><span>No pasar de</span></button><div><button type="button" class="mk-rep-paso" data-techo="-50" aria-label="50 menos">−</button><output></output><button type="button" class="mk-rep-paso" data-techo="50" aria-label="50 más">+</button></div></div>
    <p class="mk-rep-cifra"><b>&nbsp;</b><span>tarjetas al día de media</span></p>
    <div class="mk-rep-stats mk-rep-dos"><div><small>Hoy</small><b>&nbsp;</b></div><div><small>Día más cargado</small><b>&nbsp;</b></div></div>
    <div class="mk-rep-legend"><span><i class="n"></i>Nuevas</span><span><i class="r"></i>Repasos</span><span class="mk-rep-lee"></span></div>
    <div class="mk-rep-chart mk-rep-toca" aria-hidden="true"></div><div class="mk-rep-axis"></div>
    <div class="mk-rep-err" role="alert" hidden></div>
    <div class="mk-rep-actions"><button type="button" class="quiet mk-rep-re" data-r="preguntas" hidden>Con preguntas</button><button type="button" class="quiet" data-r="cancel">Cancelar</button><button type="button" class="primary" data-r="apply" disabled>Aplicar</button></div></div>`;
  const q=x=>w.querySelector(x),barra=q('.mk-rep-barra'),cal=q('.mk-rep-dia input'),chart=q('.mk-rep-chart'),lee=q('.mk-rep-lee'),err=q('.mk-rep-err'),apply=q('[data-r=apply]'),[hoy,pico]=w.querySelectorAll('.mk-rep-stats b');
  let n=inicio,plan=null,antes=0,last=null,ser=[],cuadro=0;const total=x=>x.nuevas+x.repasos;
  const poner=v=>{n=Math.max(1,Math.min(TOPE,v));if(n>largo)barra.max=largo=n;barra.value=n;pintar();};
  const pintar=()=>{q('.mk-rep-dia b').textContent=fmtFin(fecha(n));barra.setAttribute('aria-valuetext',fmtFin(fecha(n)));cal.value=fecha(n);q('[data-paso="-1"]').disabled=n<=1;q('[data-paso="1"]').disabled=n>=TOPE;if(!cuadro)cuadro=requestAnimationFrame(()=>{cuadro=0;calcular();});};
  const fallo=t=>{err.textContent=t;err.hidden=false;last=null;ser=[];chart.innerHTML=lee.textContent=q('.mk-rep-axis').innerHTML='';for(const b of [q('.mk-rep-cifra b'),hoy,pico])b.textContent='–';apply.disabled=true;};
  const calcular=()=>{if(!plan)return;let r;try{r=plan(n,false,techo);}catch(e){console.warn('[Monkey] reparto',e);fallo('No se ha podido calcular el reparto.');return;}
    if(!r.ok){fallo(r.reason==='techo'?'Con ese techo no da tiempo a empezarlas todas para esa fecha. Elige una más tarde o sube el techo.':'No hay días de estudio hasta esa fecha. Elige una más tarde.');return;}
    err.hidden=!(r.exceso>1.75);if(!err.hidden)err.textContent='Muchas esperarán demasiado y las irás olvidando. Acaba más tarde o sube el techo.';apply.disabled=false;last=r;lee.textContent='';ser=porSemanas(r.series.slice(0,r.span+16),r.span);
    const en=r.series.slice(0,r.span).filter(x=>x.factor>0),mx=Math.max(1,...ser.map(total));
    q('.mk-rep-cifra b').textContent=fmt(en.reduce((a,x)=>a+total(x),0)/en.length);
    const h=r.series[0];hoy.textContent=h.factor>0?`${fmt(h.nuevas)} nuevas + ${fmt(h.repasos)} repasos`:'Descanso';pico.innerHTML=antes?`${fmt(r.peak)} <span class="mk-muted">antes ${fmt(antes)}</span>`:`${fmt(r.peak)} tarjetas`;
    chart.classList.toggle('denso',ser.length>60);
    chart.innerHTML=ser.map(x=>`<div class="b${x.despues?' after':''}"><i class="n" style="height:${x.nuevas/mx*100}%"></i><i class="r" style="height:${x.repasos/mx*100}%"></i></div>`).join('');
    q('.mk-rep-axis').innerHTML=`<span>hoy</span><span>${fmtFin(r.series.at(-1).day)}</span>`;};
  const pintaTecho=()=>{const b=q('[data-techo=sw]');b.setAttribute('aria-checked',String(techo>0));b.classList.toggle('on',techo>0);q('.mk-rep-techo output').textContent=fmt(ultimoTecho);q('.mk-rep-techo').classList.toggle('on',techo>0);};
  const cambiaTecho=x=>{const habia=techo>0;if(x==='sw')techo=techo?0:ultimoTecho;else{ultimoTecho=Math.max(100,Math.min(5000,ultimoTecho+Number(x)));techo=ultimoTecho;}pintaTecho();
    if(habia!==(techo>0)&&!fuera.n){q('.mk-rep-cifra b').textContent='…';setTimeout(()=>{if(!w.isConnected)return;plan=preparar();calcular();},30);}else calcular();};
  const leer=e=>{const c=chart.getBoundingClientRect(),i=Math.max(0,Math.min(ser.length-1,Math.floor((e.clientX-c.left)/c.width*ser.length))),x=ser[i];if(!x)return;
    chart.querySelector('.ve')?.classList.remove('ve');chart.children[i]?.classList.add('ve');lee.textContent=`${x.semana?'sem. '+fmtFin(x.day).split(', ').pop():fmtFin(x.day)}: ${x.factor>0?`${fmt(x.nuevas)} + ${fmt(x.repasos)}`:'descanso'}`;};
  const done=()=>{cancelAnimationFrame(cuadro);document.removeEventListener('keydown',key,true);sheetHistoryDone(w);w.classList.remove('in');setTimeout(()=>w.remove(),200);};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();done();}};
  barra.addEventListener('input',()=>poner(+barra.value));cal.addEventListener('change',()=>{if(cal.value)poner(diasHasta(cal.value));else pintar();});
  cal.addEventListener('click',()=>{try{cal.showPicker();}catch{/* sin selector propio: el campo se abre solo */}});
  chart.addEventListener('pointerdown',leer);chart.addEventListener('pointermove',leer);
  w.addEventListener('click',e=>{if(e.target===w){done();return;}const paso=e.target.closest('[data-paso]');if(paso){poner(n+ +paso.dataset.paso);return;}
    const tc=e.target.closest('[data-techo]');if(tc){cambiaTecho(tc.dataset.techo);return;}
    if(e.target.closest('[data-examen]')){poner(studySpan(today,Math.max(1,Math.round(countStudyDays(today,examen,cache.settings.week)*.6)),cache.settings.week)||n);return;}
    const b=e.target.closest('[data-r]');if(!b)return;
    if(b.dataset.r==='cancel'){done();return;}
    if(b.dataset.r==='preguntas'){done();setTimeout(()=>abrirFormularioMazos().catch(showError),220);return;}
    if(b.dataset.r==='off'){b.disabled=true;undoLoadPlan().then(()=>{done();renderView();}).catch(e=>{b.disabled=false;showError(e);});return;}
    if(b.dataset.r==='apply'){if(!last)return;const mismoTecho=techo===(Number(cache.settings.techoDia)||0);if(!last.fresh&&!last.late&&mismoTecho){done();return;}apply.disabled=true;
      // Se rehace con las tarjetas de ahora mismo, por si han cambiado (otro dispositivo) con la ventana abierta.
      const orden=p?.orden?.length?p.orden:flattenDeckTree(buildTree(cache.decks)).filter(id=>cache.cards.some(c=>c.deckId===id&&c.phase==='new'&&classifyCard(c,today)));
      (mismoTecho?Promise.resolve():ajustar({techoDia:techo})).then(()=>{const r=preparar()(n,false,techo);if(!r.ok)throw new Error('No se ha podido calcular el reparto.');return fuera.n?applyAddPlan(r,fuera.decks):applyLoadPlan(r,{modo:p?.modo,orden});}).then(()=>{done();renderView();}).catch(e=>{apply.disabled=false;showError(e);});}});
  document.addEventListener('keydown',key,true);root.append(w);sheetHistory(w);pintar();
  requestAnimationFrame(()=>{w.classList.add('in');setTimeout(()=>{if(!w.isConnected)return;
    pintaTecho();try{plan=preparar();plan(largo);if(fuera.n)antes=planConMazos()(inicio).peak;}catch(e){console.warn('[Monkey] reparto',e);plan=null;fallo('No se ha podido calcular el reparto.');return;}// el plazo más largo primero: así mover la fecha ya no espera
    calcular();const {fresh,late}=last||plan(largo);
    q('.mk-rep-que').textContent=fuera.n?`${fmt(fuera.n)} nueva${fuera.n===1?'':'s'} de ${fuera.decks.length===1?'1 mazo':`${fuera.decks.length} mazos`}`:fresh||late?[fresh&&`${fmt(fresh)} sin empezar`,late&&`${fmt(late)} atrasada${late===1?'':'s'}`].filter(Boolean).join(' · '):'No tienes tarjetas sin empezar';
    q('[data-r=preguntas]').hidden=!fresh;if(!fresh&&!late)apply.textContent='Listo';},40);});}
// Días sueltos (3/12): fechas concretas que cambian el tipo de día (Navidad, un viaje…). Se aplican al momento.
const DAY_KIND={0:'Descanso',0.5:'Media jornada',1:'Jornada entera'};
function upcomingDates(c=cache.settings){const t=todayKey();return Object.entries(c.week?.dates||{}).filter(([k])=>k>=t).sort(([a],[b])=>a<b?-1:1);}
// Una fecha final a más de medio año lleva el año, para que no se confunda (16/12).
function fmtFin(k){return fmtDay(k)+(dayNumber(k)-dayNumber(todayKey())>180?' '+k.slice(0,4):'');}
function fmtDay(k){return new Date(k+'T12:00:00Z').toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});}
function datesHTML(c){const list=upcomingDates(c);return `<div class="mk-dates"><span class="mk-dates-title">Días sueltos</span><div class="mk-dates-add"><input id="mk-date" type="date" min="${todayKey()}" aria-label="Fecha"><select id="mk-date-kind" aria-label="Tipo de día"><option value="0">Descanso</option><option value="0.5">Media jornada</option><option value="1">Jornada entera</option></select><button class="mk-secondary" data-action="add-date">Añadir</button></div>${list.length?`<ul class="mk-dates-list">${list.map(([k,v])=>`<li><span>${fmtDay(k)}</span><span class="mk-muted">${DAY_KIND[v]??v}</span><button class="mk-icon-btn" data-action="del-date" data-id="${k}" aria-label="Quitar ${fmtDay(k)}">×</button></li>`).join('')}</ul>`:''}</div>`;}
async function setDayOverride(day,val){const t=todayKey(),dates=Object.fromEntries(Object.entries(cache.settings.week?.dates||{}).filter(([k])=>k>=t));
  if(val==null)delete dates[day];else dates[day]=val;
  const week={...cache.settings.week};if(Object.keys(dates).length)week.dates=dates;else delete week.dates;
  if(Object.entries(week).filter(([k])=>k!=='dates').every(([,v])=>Number(v)===0)){showError(new Error('Deja al menos un día de estudio en la semana.'));return;}
  await coleccion.ajustar({week,calendarConfigVersion:(cache.settings.calendarConfigVersion||1)+1});
  await capStrict();await rebalanceAll();if(cache.settings.loadPlan)await refreshLoadPlan(true);sync?.schedule?.();renderView();}
// Al importar, la primera vez: ¿más de 12.000 tarjetas? No → método Monkey. Sí → FSRS con el tope de días que diga la persona.
// Configuración guiada (11/12): la primera vez, unas preguntas sencillas en lugar de «¿más de 12.000 tarjetas?».
async function askScheduler(){if(cache.settings.schedulerChosen)return true;return abrirConfigGuiada();}
async function abrirConfigGuiada(){const n=cache.cards.filter(c=>!c.deletedAt).length;
  const p=await abrirGuiado(root,{preguntarMetodo:!!cache.settings.schedulerChosen,metodo:cache.settings.scheduler==='fsrs'?'fsrs':'monkey',tope:cache.settings.scheduler==='fsrs'?cache.settings.fsrsMaxInterval:cache.settings.maxInterval,temario:await temarioImportado(),cartas:n||null,tarjetas:cache.settings.tarjetasDia||null,semana:cache.settings.schedulerChosen?cache.settings.week:{...cache.settings.week,0:0}/* la primera vez se propone solo el domingo libre (Pedro, 16/12) */,examen:cache.settings.examDate||''});if(!p)return false;
  const before=maxGap(),week={...p.semana,...(cache.settings.week?.dates?{dates:cache.settings.week.dates}:{})},calendarChanged=[1,2,3,4,5,6,0].some(k=>Number(week[k])!==Number(cache.settings.week?.[k]??1));
  const fsrs=p.metodo==='fsrs';await coleccion.ajustar({scheduler:fsrs?'fsrs':'monkey',schedulerChosen:true,maxInterval:fsrs?cache.settings.maxInterval:p.tope,fsrsMaxInterval:fsrs?p.tope:cache.settings.fsrsMaxInterval,week,globalNewLimit:p.nuevas,examDate:p.examen,tarjetasDia:p.tarjetas,calendarConfigVersion:(cache.settings.calendarConfigVersion||1)+(calendarChanged?1:0)});
  if(calendarChanged||maxGap()!==before)await capStrict();if(calendarChanged)await rebalanceAll();sync?.schedule?.();return true;}
// Confirmación al guardar (3/12): el propio botón dice «Guardado» un momento, sin mensajes flotantes.
function savedFeedback(){const e=$('.mk-cfg-ok',root);if(!e)return;e.textContent='Guardado ✓';e.classList.add('on');clearTimeout(savedFeedback.t);savedFeedback.t=setTimeout(()=>{if(e.isConnected)e.classList.remove('on');},1800);}
// El botón pulsado confirma la acción un momento (verde con ✓) y vuelve a su texto.
function flashBtn(sel,text,ms=1800){const b=$(sel,root);if(!b)return;const orig=b.dataset.orig||b.textContent;b.dataset.orig=orig;b.disabled=false;b.textContent=text;b.classList.add('mk-saved');clearTimeout(b._ft);b._ft=setTimeout(()=>{if(b.isConnected){b.textContent=orig;b.classList.remove('mk-saved');}},ms);}
function busyBtn(sel,text){const b=$(sel,root);if(!b)return;b.dataset.orig=b.dataset.orig||b.textContent;b.disabled=true;b.textContent=text;}
// Cuando el botón desaparece al terminar (recuperar, eliminar, restaurar), la confirmación sale en su sitio un momento.
let doneFlash=null;
function setFlash(where,text,ms=2200){doneFlash={where,text,until:Date.now()+ms};clearTimeout(setFlash.t);setFlash.t=setTimeout(()=>{doneFlash=null;root?.querySelectorAll('[data-flash]').forEach(e=>{if(e.dataset.restore!=null){e.textContent=e.dataset.restore;e.removeAttribute('data-flash');e.classList.remove('mk-done-title');}else e.remove();});},ms);}
function flashFor(where){return doneFlash&&doneFlash.where===where&&Date.now()<doneFlash.until?doneFlash.text:null;}
async function exportBackup(){const blob=await withProfileLock(db,'maintenance',()=>exportMonkeyBackup(db));const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Monkey-${localDayKey()}.monkey`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function restoreFile(file){const choice=(await sheet({title:'Restaurar copia',text:'¿Qué hago con los datos de la copia?',options:[{label:'Añadirlos a lo que ya tengo',value:'new',primary:true},{label:'Sustituir todo lo de este dispositivo',value:'replace',danger:true},{label:'Cancelar',value:null,quiet:true}]}))?.value;if(!choice)return;const mode=choice;if(mode==='replace'&&(await sheet({title:'¿Sustituir todo?',text:'Se cambiarán los mazos, el progreso, la configuración y las estadísticas de Monkey de este dispositivo por los de la copia. Solo se hace si la copia está completa.',options:[{label:'Sustituir',value:'ok',danger:true},{label:'Cancelar',value:null,quiet:true}]}))?.value!=='ok')return;const r=await withProfileLock(db,'maintenance',()=>restoreMonkeyBackup(db,file,{mode}));await loadCache();if(root){setFlash('library',mode==='new'?`Copia añadida ✓ · ${r.restoredCards} tarjetas`:`Copia restaurada ✓ · ${r.restoredCards} tarjetas`,3000);view='library';renderView();}}
async function undoDeleted(id){await undoDelete(db,'card',id);await loadCache();renderView();}
async function undoDeleteBatch(){const b=recentDeleteBatch.slice();recentDeleteBatch=[];await undoDeleteMany(db,b.map(x=>({entityType:x.type,id:x.id})));recentDeleteBatch=[];await loadCache();renderView();}
async function createDeck(){const name=await askText({title:'Mazo nuevo',placeholder:'Nombre del mazo',okText:'Crear'});if(!name?.trim())return;const collectionId=cache.activeCollections[0]||'manual',d={id:uid(),name:name.trim(),fullName:name.trim(),parentId:null,order:cache.decks.length,source:'manual',collectionId,revision:1,contentRevision:1},device=(await getOne(db,'meta','deviceId'))?.value||'device',operationId=`${device}:${uid()}`,tx=db.transaction(['decks','meta','operations'],'readwrite');tx.objectStore('decks').put(d);const r=tx.objectStore('meta').get('activeCollectionIds');r.onsuccess=()=>{const ids=new Set(r.result?.value||[]);ids.add(collectionId);tx.objectStore('meta').put({key:'activeCollectionIds',value:[...ids]});};const q=tx.objectStore('meta').get('operationSequence');q.onsuccess=()=>{const sequence=(q.result?.value||0)+1;tx.objectStore('meta').put({key:'operationSequence',value:sequence});tx.objectStore('operations').put({operationId,sequence,deviceId:device,type:'create',entityType:'deck',entityId:d.id,revision:d.revision,createdAt:Date.now(),payload:{name:d.name,parentId:null}});};await txComplete(tx);await loadCache();renderView();if(bloques().some(l=>l.some(x=>posTema(x)<1e6)))toast(`«${d.name}» creado. Saldrá en Bomberil con su primera tarjeta`);}
async function createCard(){const all=cache.decks.filter(d=>!d.deletedAt),decks=all.filter(d=>!isEmptyDefault(d)).length?all.filter(d=>!isEmptyDefault(d)):all;if(!decks.length)throw new Error('Crea primero un mazo para guardar la tarjeta.');let last='';try{last=localStorage.getItem('mk-last-deck')||'';}catch{}const pick=decks.find(d=>d.id===(deckId||last))||decks.find(d=>d.id===last)||decks[0];const id=uid(),tipo=lastTipo();abrirBorrador({tipo,campos:{},card:{id,noteId:uid(),deckId:pick.id,collectionId:pick.collectionId||'manual',source:'manual',frontHtml:'',backHtml:'',tags:[],revision:0,contentRevision:0},nuevo:true});view='editor';renderView();}
let buscaT=0;document.addEventListener('input',e=>{if(e.target?.id==='mk-search-q'&&root?.contains(e.target)){searchQuery=e.target.value;clearTimeout(buscaT);buscaT=setTimeout(()=>buscarAhora(),searchResults.length>2000?140:70);}});
// Al abrir el buscador, el texto de las tarjetas se prepara en trozos de 150 sin bloquear la pantalla (1,4 s de una vez con 6000 tarjetas).
function calentarBusqueda(){let i=0;const paso=()=>{if(view!=='search')return;const fin=Math.min(cache.cards.length,i+150);for(;i<fin;i++)prepararTexto(cache.cards[i]);if(i<cache.cards.length)setTimeout(paso,0);};setTimeout(paso,60);}
function buscarAhora(){const q=searchQuery;buscaMostrados=BUSCA_PAGINA;if(view!=='search'||!root)return;{try{ponResultados(q?searchCards(cache.cards.filter(c=>!faltaTexto(c)),q,{timezone:cache.settings.timezone}):[]);pintaBusqueda();$('.mk-search-hint',root).textContent='';}catch(err){$('.mk-search-hint',root).textContent=err.message;}}}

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
function miaBoton(c){const on=!!laMia(c);return `<button class="mk-icon mk-icon-sm${on?' mk-con-mia':''}" data-action="mia" aria-label="${on?'Cambiar o quitar tu imagen':'Añadir tu imagen'}" title="Tu imagen">${ICON.foto}</button>`;}
let miaUrl='',miaK='';
async function pintaMia(){const c=tarjetaVista(),area=root&&$('.mk-card-area',root),se=c&&!editing&&(view==='search'||(view==='study'?revealed:previewRevealed)),f=se?laMia(c):null,vieja=root&&$('.mk-mia',root),k=f?c.id+'|'+f.key:'';
  if(vieja&&(vieja.dataset.k!==k||vieja.parentElement!==area))vieja.remove();else if(vieja)return;miaK=k;if(!f||!area)return;
  const m=cache.media.find(x=>x.id===f.key.slice(2))||cache.media.find(x=>x.name===f.name),blob=m&&await mediaBlob(m).catch(()=>null);   // por nombre: al restaurar una copia cambia el id
  if(miaK!==k||!area.isConnected||$('.mk-mia',area)||(!blob&&!f.id))return;const b=document.createElement('button');b.type='button';b.className='mk-mia';b.dataset.k=k;
  if(blob){if(miaUrl)URL.revokeObjectURL(miaUrl);miaUrl=URL.createObjectURL(blob);b.dataset.action='mia-ver';b.setAttribute('aria-label','Ampliar tu imagen');const i=new Image();i.alt='';i.src=miaUrl;b.append(i);}
  else{b.dataset.action='drive-sync';b.classList.add('falta');b.title='Traer tu imagen de Google Drive';b.setAttribute('aria-label',b.title);b.innerHTML=ICON.foto;}
  area.append(b);}
// Crece desde la esquina hasta ocupar la pantalla. Se cierra tocando, con Escape, espacio o Intro, o con el botón atrás.
function verMia(b){const src=b.querySelector('img');if(!src||$('.mk-sheet-wrap',root))return;const w=document.createElement('div'),img=new Image();w.className='mk-sheet-wrap mk-mia-ver';w.tabIndex=-1;w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-label','Tu imagen ampliada. Toca para cerrar');img.alt='Tu imagen';img.src=src.src;w.append(img);
  const pie=document.createElement('div');pie.innerHTML='<button type="button">Cambiar</button><button type="button">Quitar</button>';const [cambia,quita]=pie.children,c=tarjetaVista();w.append(pie);
  pie.onclick=e=>{e.stopPropagation();const x=e.target.closest('button');if(!x)return;fin();setTimeout(()=>{const f=laMia(c);if(x===cambia)hojaMia(true).catch(showError);else if(f)quitaMia(c,f).catch(showError);},220);};   // tras el cierre, para que el paso atrás del historial no cierre la hoja nueva
  const quieto=matchMedia('(prefers-reduced-motion:reduce)').matches,vuela=inv=>{const a=b.getBoundingClientRect(),z=img.getBoundingClientRect();if(quieto||!z.width||!b.isConnected)return null;
    const de={transform:`translate(${a.left+a.width/2-z.left-z.width/2}px,${a.top+a.height/2-z.top-z.height/2}px) scale(${Math.max(a.width/z.width,a.height/z.height)})`,opacity:.3},L=[de,{transform:'none',opacity:1}];return img.animate(inv?L.reverse():L,{duration:inv?180:260,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});};
  const fin=()=>{document.removeEventListener('keydown',key,true);sheetHistoryDone(w);vuela(true);w.classList.remove('in');b.style.visibility='';setTimeout(()=>w.remove(),200);if(b.isConnected)b.focus({preventScroll:true});};
  const key=e=>{if(e.key==='Tab'){e.preventDefault();e.stopPropagation();(document.activeElement===cambia?quita:cambia).focus();}else if(e.key!=='Escape'&&pie.contains(e.target))e.stopPropagation();else if(['Escape',' ','Enter'].includes(e.key)){e.preventDefault();e.stopPropagation();fin();}};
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
// shortcut: al eliminar una tarjeta para siempre, su imagen se queda guardada; limpiarla si llegan a ocupar demasiado.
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
    const ids=sessionTasks.filter(t=>t.status==='pending'&&t.cardId!==c.id).slice(0,3).map(t=>t.cardId);for(const id of ids){if(run!==precargaRun)return;const n=cache.cards.find(x=>x.id===id);if(n)await manda(n);}};
  (window.requestIdleCallback||(f=>setTimeout(f,60)))(()=>{go().catch(()=>{});});}
function blobToDataURL(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});}

// ---- Avisos y menús propios (2/12): sustituyen a alert/confirm/prompt del navegador ----
function toast(msg,{action,onAction,ms=6000}={}){if(!root)return;$('.mk-toast',root)?.remove();const t=document.createElement('div');t.className='mk-toast';t.setAttribute('role','status');t.innerHTML=`<span></span>${action?'<button type="button"></button>':''}`;t.querySelector('span').textContent=msg;root.append(t);/* estudiando: el aviso va justo encima de los botones, sin taparlos */if(view==='study'){const c=$('.mk-study-controls',root)?.getBoundingClientRect();if(c&&c.top<innerHeight)t.style.bottom=`${Math.max(18,Math.round(innerHeight-c.top+10))}px`;}const close=()=>{t.classList.remove('in');setTimeout(()=>t.remove(),250);};const timer=setTimeout(close,ms);if(action){const b=t.querySelector('button');b.textContent=action;b.onclick=()=>{clearTimeout(timer);close();onAction?.();};}requestAnimationFrame(()=>t.classList.add('in'));}
function sheet({title='',text='',options=[],input=null}={}){return new Promise(resolve=>{if(!root)return resolve(null);$('.mk-sheet-wrap',root)?.remove();const w=document.createElement('div');w.className='mk-sheet-wrap';w.innerHTML=`<div class="mk-sheet" role="dialog" aria-modal="true">${title?'<h3></h3>':''}${text?'<p class="mk-sheet-text"></p>':''}${input?'<input class="mk-sheet-input">':''}<div class="mk-sheet-options">${options.map((o,i)=>`<button type="button" data-i="${i}" class="${o.danger?'danger':''}${o.primary?' primary':''}${o.quiet?' quiet':''}"></button>`).join('')}</div></div>`;
  if(title)w.querySelector('h3').textContent=title;if(text)w.querySelector('.mk-sheet-text').textContent=text;const inp=w.querySelector('.mk-sheet-input');if(inp){inp.value=input.value||'';inp.placeholder=input.placeholder||'';if(input.type)inp.type=input.type;if(input.type==='number'){inp.inputMode='numeric';inp.min='0';}}
  w.querySelectorAll('.mk-sheet-options button').forEach(b=>{const o=options[+b.dataset.i];b.textContent=o.label;b.onclick=()=>done({value:o.value,input:inp?inp.value:undefined});});
  const done=v=>{document.removeEventListener('keydown',key,true);sheetHistoryDone(w);w.classList.remove('in');setTimeout(()=>w.remove(),200);resolve(v);};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();done(null);}else if(e.key==='Enter'&&inp&&document.activeElement===inp){e.preventDefault();const p=options.find(o=>o.primary);if(p)done({value:p.value,input:inp.value});}};
  w.addEventListener('click',e=>{if(e.target===w)done(null);});document.addEventListener('keydown',key,true);root.append(w);sheetHistory(w);requestAnimationFrame(()=>{w.classList.add('in');if(inp){inp.focus();inp.select();}});});}
async function askText({title,text='',value='',placeholder='',type='text',okText='Guardar'}){const r=await sheet({title,text,input:{value,placeholder,type},options:[{label:okText,value:'ok',primary:true},{label:'Cancelar',value:null,quiet:true}]});return r?.value==='ok'?r.input:null;}
// Anki trae siempre un mazo «Default»; si está vacío no se enseña (Anki hace lo mismo).
function isEmptyDefault(d){return /^(default|predeterminado)$/i.test(d.name||'')&&!d.parentId&&!cache.cards.some(c=>c.deckId===d.id&&!c.deletedAt)&&!cache.decks.some(x=>x.parentId===d.id&&!x.deletedAt);}

// Papelera (en ⋯ Configuración): mazos eliminados con sus tarjetas, y tarjetas sueltas.
function trashGroups(){const deckT=cache.tombstones.filter(t=>t.entityType==='deck');const deckIds=new Set(deckT.map(t=>t.entityId));const loose=cache.tombstones.filter(t=>t.entityType==='card'&&!deckIds.has(cache.cards.find(c=>c.id===t.entityId)?.deckId));return {deckT,deckIds,loose};}
function trashHTML(){const {deckT,loose}=trashGroups(),f=flashFor('trash'),fl=f?`<p class="mk-done" data-flash>${esc(f)}</p>`:'';if(!deckT.length&&!loose.length)return f?`<section class="mk-trash" data-flash><h3>Papelera</h3><p class="mk-done">${esc(f)}</p></section>`:'';
  return `<section class="mk-trash"><h3>Papelera</h3>${deckT.map(t=>{const d=cache.decks.find(x=>x.id===t.entityId);const n=cache.cards.filter(c=>c.deckId===t.entityId&&c.deletedAt).length;return `<div class="mk-trash-row"><span><b>${esc(d?.name||'Mazo')}</b><small>${n===1?'1 tarjeta':n+' tarjetas'}</small></span><div class="mk-trash-btns"><button class="mk-secondary" data-action="restore-deck" data-id="${esc(t.entityId)}">Recuperar</button><button class="mk-danger-quiet" data-action="purge-deck" data-id="${esc(t.entityId)}">Eliminar</button></div></div>`;}).join('')}${loose.length?`<div class="mk-trash-row"><span><b>Tarjetas</b><small>${loose.length}</small></span><div class="mk-trash-btns"><button class="mk-secondary" data-action="restore-cards">Recuperar</button><button class="mk-danger-quiet" data-action="purge-cards">Eliminar</button></div></div><details class="mk-trash-lista"><summary>${loose.length===1?'Ver la tarjeta':'Verlas una a una'}</summary>${loose.slice(0,100).map(t=>`<div class="mk-trash-row"><span><b>${esc(plain(cache.cards.find(c=>c.id===t.entityId)?.frontHtml)||'(Sin pregunta)')}</b></span><div class="mk-trash-btns"><button class="mk-secondary" data-action="restore-card" data-id="${esc(t.entityId)}">Recuperar</button><button class="mk-danger-quiet" data-action="purge-card" data-id="${esc(t.entityId)}">Eliminar</button></div></div>`).join('')}</details>`:''}${deckT.length+(loose.length?1:0)>1?`<button class="mk-danger-quiet mk-trash-all" data-action="purge-all">Vaciar papelera</button>`:''}${fl}</section>`;}
async function restoreDeck(id){const d=cache.decks.find(x=>x.id===id);const ids=new Set([id,...cache.decks.filter(x=>x.deletedAt&&(x.fullName||'').startsWith(((d?.fullName)||'')+'::')).map(x=>x.id)]);
  for(const x of ids)await undoDelete(db,'deck',x);for(const c of cache.cards.filter(c=>ids.has(c.deckId)&&c.deletedAt))await undoDelete(db,'card',c.id);await loadCache();setFlash('trash',`«${d?.name||'Mazo'}» recuperado ✓`);renderView();}
async function restoreLooseCards(){const {loose}=trashGroups();for(const t of loose)await undoDelete(db,'card',t.entityId);await loadCache();setFlash('trash',loose.length===1?'Tarjeta recuperada ✓':`${loose.length} tarjetas recuperadas ✓`);renderView();}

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
async function restoreEditSnapshot(u){const tx=db.transaction(['notes','cards'],'readwrite');tx.objectStore('notes').put({...u.noteBefore,revision:(u.noteBefore.revision||0)+2});for(const c of u.cardsBefore){const cur=cache.cards.find(x=>x.id===c.id)||{};tx.objectStore('cards').put({...cur,...pickContent(c),revision:(cur.revision||0)+1});}await txDone(tx);await loadCache();sync?.schedule();}
async function restoreEditBatchSnapshot(u){
  const notes=new Map(),cards=new Map();
  for(const entry of u.entries||[]){if(entry.noteBefore)notes.set(entry.noteBefore.id,entry.noteBefore);for(const card of entry.cardsBefore||[])cards.set(card.id,card);}
  const tx=db.transaction(['notes','cards'],'readwrite');
  for(const note of notes.values())tx.objectStore('notes').put({...note,revision:(note.revision||0)+2});
  for(const card of cards.values()){const cur=cache.cards.find(x=>x.id===card.id)||{};tx.objectStore('cards').put({...cur,...pickContent(card),revision:(cur.revision||0)+1});}
  await txDone(tx);await loadCache();sync?.schedule();
}
async function undoLastAnswer(){if(busy)return;let u=undoStack[undoStack.length-1];if(!u)return;
  if(u.type==='edit'){if(view!=='study'&&view!=='card'&&view!=='spell')return;undoStack.pop();saveUndo();busy=true;try{await restoreEditSnapshot(u);if(view==='spell'){spellReview.hechas--;await refreshSpellCard(u.cardId);busy=false;renderView();return;}const back=cache.cards.find(c=>c.id===currentCard?.id);if(back)currentCard=back;busy=false;renderView();}catch(e){busy=false;undoStack.push(u);saveUndo();throw e;}return;}
  if(u.type==='edit-batch'){if(view!=='study'&&view!=='card'&&view!=='spell')return;undoStack.pop();saveUndo();busy=true;try{await restoreEditBatchSnapshot(u);if(view==='spell'){const {filter,hechas}=spellReview;await openSpellReview(filter,true);spellReview.hechas=hechas-1;busy=false;renderView();return;}const back=cache.cards.find(c=>c.id===currentCard?.id);if(back)currentCard=back;busy=false;renderView();}catch(e){busy=false;undoStack.push(u);saveUndo();throw e;}return;}
  if(view!=='study'||!session)return;if(u.sessionId!==session.id){undoStack=undoStack.filter(x=>x.type==='edit');saveUndo();return;}undoStack.pop();saveUndo();busy=true;u={...u,card:vigente(u.card)};
  try{await new Promise((resolve,reject)=>{const tx=db.transaction(['cards','reviews','daily','tasks','operations'],'readwrite');tx.objectStore('cards').put(u.card);tx.objectStore('reviews').delete(u.opId);tx.objectStore('operations').delete(u.opId);const t=tx.objectStore('tasks');if(u.waitingId!==u.task.id)t.delete(u.waitingId);t.put(u.task);if(u.daily)tx.objectStore('daily').put(u.daily);else tx.objectStore('daily').delete(u.day);tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||new Error('No se ha podido deshacer'));});
    const idx=cache.cards.findIndex(c=>c.id===u.card.id);if(idx>=0)cache.cards[idx]=u.card;else cache.cards.push(u.card);cache.daily=await getAll(db,'daily');cache.reviews=cache.reviews.filter(x=>x.id!==u.opId);if(u.combo)Object.assign(combo,u.combo);
    sessionTasks=await getSessionTasks(db,session.id,[...currentDeckScope]);currentCard=u.card;currentTask=u.task;revealed=false;editing=false;busy=false;renderView();void 0;sync?.schedule();
  }catch(e){busy=false;undoStack.push(u);saveUndo();throw e;}}

// El límite de nuevas que traen los mazos de Anki no se aplica (2/12): solo cuenta el que pongas tú en Monkey.
function deckLimitOf(d){return d?.newLimitUser?d.newLimit??null:null;}
function migrateSettings(c){let toca=false;if(!c.modeEffV1){c.modeEffV1=true;if(c.calendarMode!=='effective'&&c.calendarMode!=='strict'){c.calendarMode='effective';}toca=true;}if(!c.noCapV1){c.noCapV1=true;c.capacityTarget=Infinity;c.capacityAdaptive=Infinity;c.needsRebalance=true;toca=true;}if(c.globalNewLimit===20&&!c.newLimitV2){c.globalNewLimit=null;c.newLimitV2=true;toca=true;}if(!c.strictV1){c.strictV1=true;c.calendarMode='strict';c.maxInterval=16;c.needsStrictCap=true;toca=true;}if(toca&&db)putOne(db,'settings',{key:'config',value:c}).catch(()=>{});return c;}
// Con «todas las nuevas», la sesión del día se completa con las nuevas que aún no tenga (p. ej., tras importar otro mazo).
const NEW_BATCH=40;let sessionCardIds=new Set();
function scopeNewFresh(){const pd=planQuota()!=null?planDecks():null;return cache.cards.filter(c=>c.phase==='new'&&(!pd||pd.has(c.deckId))&&!c.deletedAt&&!c.suspended&&!c.orphan&&!c.conflict&&!sessionCardIds.has(c.id)&&(!currentDeckScope.size||currentDeckScope.has(c.deckId)));}
// Con «todas las nuevas», mantiene siempre unas cuantas nuevas preparadas en la lista de hoy (del mazo que estás estudiando).
// Devuelve true si ha añadido tarjetas. «filas»: la lista de hoy, si ya está leída.
async function topUpNewCards(day=todayKey(),filas=null){const pq=planQuota(day);if((newCfg(day).globalNewLimit!=null&&pq==null)||!session||restDayToday()&&!(session.extended>0))return;const all=filas||await getTasksForSession(db,session.id);sessionCardIds=new Set(all.map(t=>t.cardId));
  const pendingNew=all.filter(t=>t.status==='pending'&&t.kind==='new'&&(!currentDeckScope.size||currentDeckScope.has(t.deckId))).length,need=pq!=null?Math.min(NEW_BATCH,pq-introducedToday())-pendingNew:NEW_BATCH-pendingNew;if(need<=0)return;
  const fresh=scopeNewFresh();if(!fresh.length)return;
  const plan=allocateDay({cards:fresh,day,config:pq!=null?{...cache.settings,globalNewLimit:null}:newCfg(day),deckLimits:pq!=null?{}:Object.fromEntries(cache.decks.map(x=>[x.id,deckLimitOf(x)])),deckPriority:planSeq()?planOrden(flattenDeckTree(treeSnapshot.length?treeSnapshot:buildTree(cache.decks))):flattenDeckTree(treeSnapshot.length?treeSnapshot:buildTree(cache.decks)),observedCosts:cache.observedCosts,proportionalNew:pq!=null?(planSeq()?'seq':true):false});
  const news=plan.tasks.filter(t=>t.kind==='new').slice(0,need);if(!news.length)return;let base=Math.max(0,...all.map(t=>t.order??0))+1;const tx=db.transaction('tasks','readwrite'),now=Date.now();
  for(const t of news){tx.objectStore('tasks').put({...t,sourceTaskId:t.id,id:`${session.id}:${t.cardId}:${t.dueAt||t.dueDay||'new'}`,sessionId:session.id,day,status:'pending',order:base++,createdAt:now});sessionCardIds.add(t.cardId);}await txDone(tx);return true;}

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
async function moveDeck(d,parentId,order){if(!d)return;const siblings=cache.decks.filter(x=>(x.parentId||null)===(parentId||null)&&x.id!==d.id);d.parentId=parentId||null;d.order=order??(siblings.length?Math.max(...siblings.map(x=>x.order||0))+1:0);d.revision=(d.revision||0)+1;d.localContentOverride=true;
  treeSnapshot=buildTree(cache.decks);const names=new Map();const walk=n=>{for(const x of n){names.set(x.id,x.fullName);walk(x.children);}};walk(treeSnapshot);
  const moved=[d.id,...collectDesc(d.id)],filas=[];for(const id of moved){const x=cache.decks.find(y=>y.id===id);if(!x)continue;x.fullName=names.get(id)||x.name;x.parts=x.fullName.split('::');if(x!==d){x.revision=(x.revision||0)+1;x.localContentOverride=true;}filas.push(x);}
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
function restDayToday(){return effectiveFactor(todayKey(),cache.settings.week)<=0;}
// Reparte las fechas ya programadas (al empezar a usar el reparto y cada vez que cambias la jornada del sábado o el domingo).
// Tarjetas que vienen de Anki con intervalos largos (2/12): ninguna puede quedar a más de 16 días de estudio de su último repaso.
// Si Anki la tenía para dentro de 60 días, sale el día en que se cumplen 16 desde que la viste (hoy, si ya han pasado); el intervalo queda en 16 como máximo.
const MAX_GAP=16;
// Calendario estricto (3/12): ninguna tarjeta programada puede quedar a más de «tope» días de CALENDARIO de su último repaso.
// Si se pasa (o cae en descanso), se adelanta al último día de estudio que cumpla el tope (hoy, si ya no hay otro).
async function capStrict(){const tz=cache.settings.timezone,week=cache.settings.week,today=todayKey(),tn=dayNumber(today),MAX=maxGap(),changes=[];
  for(const c of cache.cards){if(c.deletedAt||c.phase==='new'||c.dueKind!=='calendar'||!c.dueDay)continue;const longI=(c.nominalInterval||0)>MAX||(c.frozenInterval||0)>MAX;
    const cur=dayNumber(c.dueDay),last=c.lastAnsweredAt?dayNumber(localDayKey(c.lastAnsweredAt,tz)):tn-Math.max(0,(c.nominalInterval||0)-(cur-tn)),limit=Math.max(last+MAX,c.catchUp&&dayNumber(c.catchUp)>=cur?dayNumber(c.catchUp):0);
    let target=null;if(cur>tn&&(cur>limit||effectiveFactor(c.dueDay,week)<=0)){let d=Math.min(cur,limit);while(d>tn&&effectiveFactor(keyFromDayNumber(d),week)<=0)d--;target=keyFromDayNumber(Math.max(d,tn));}
    if(target||longI)changes.push([c,target,last]);}
  if(!changes.length)return 0;
  const tx=db.transaction('cards','readwrite'),st=tx.objectStore('cards');
  for(const [c,target,last] of changes){const q=st.get(c.id);q.onsuccess=()=>{const b=q.result||structuredClone(c);if(target){b.dueDay=target;b.dueAt=instantForDayStart(target,tz);b.dueGap=dayNumber(target)-last;}
    if((b.nominalInterval||0)>MAX)b.nominalInterval=MAX;if((b.frozenInterval||0)>MAX)b.frozenInterval=MAX;b.revision=(b.revision||0)+1;st.put(b);};}
  await txDone(tx);await loadCache();await rebalanceAll().catch(e=>console.warn('[Monkey] reparto',e));sync?.schedule();return changes.length;}
async function capLongIntervals(){const tz=cache.settings.timezone,week=cache.settings.week,today=todayKey(),tn=dayNumber(today),changes=[];
  if(isStrict())return capStrict();
  for(const c of cache.cards){if(c.deletedAt||c.phase==='new')continue;const longI=(c.nominalInterval||0)>MAX_GAP||(c.frozenInterval||0)>MAX_GAP;
    let target=null;if(c.dueKind==='calendar'&&c.dueDay&&c.dueDay>today){
      const last=c.lastAnsweredAt?localDayKey(c.lastAnsweredAt,tz):null,elapsed=last?elapsedEffectiveDays(c.lastAnsweredAt,Date.now(),week,tz):Math.max(0,(c.nominalInterval||0)-(dayNumber(c.dueDay)-tn));
      const t=addEffectiveDays(today,Math.max(0,MAX_GAP-elapsed),week);if(c.dueDay>t)target=t;}
    if(target||longI)changes.push([c,target]);}
  if(!changes.length)return 0;
  const tx=db.transaction('cards','readwrite'),st=tx.objectStore('cards');
  for(const [c,target] of changes){const q=st.get(c.id);q.onsuccess=()=>{const b=q.result||structuredClone(c);if(target){b.dueDay=target;b.dueAt=instantForDayStart(target,tz);b.dueGap=MAX_GAP;}
    if((b.nominalInterval||0)>MAX_GAP)b.nominalInterval=MAX_GAP;if((b.frozenInterval||0)>MAX_GAP)b.frozenInterval=MAX_GAP;b.revision=(b.revision||0)+1;st.put(b);};}
  await txDone(tx);await loadCache();await rebalanceAll().catch(e=>console.warn('[Monkey] reparto',e));sync?.schedule();return changes.length;}
const isFsrs=()=>cache.settings.scheduler==='fsrs',isStrict=()=>cache.settings.calendarMode==='strict'||isFsrs(),maxGap=()=>isFsrs()?Math.max(2,Math.round(Number(cache.settings.fsrsMaxInterval)||365)):Math.max(2,Math.round(Number(cache.settings.maxInterval)||16));
async function rebalanceAll(){const tz=cache.settings.timezone,changes=rebalanceSchedule(cache.cards,todayKey(),cache.settings.week,{strict:isStrict(),max:maxGap(),timezone:tz});
  if(changes.length){const tx=db.transaction('cards','readwrite'),st=tx.objectStore('cards');for(const ch of changes){const c=cache.cards.find(x=>x.id===ch.id);if(!c)continue;const base=await new Promise(r=>{const q=st.get(c.id);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null);})||structuredClone(c);base.dueDay=ch.dueDay;base.dueAt=instantForDayStart(ch.dueDay,tz);base.dueGap=base.lastAnsweredAt?elapsedEffectiveDays(base.lastAnsweredAt,base.dueAt,cache.settings.week,tz,isStrict()):null;base.revision=(base.revision||0)+1;st.put(base);}await txDone(tx);}
  if(cache.settings.needsRebalance)await coleccion.ajustar({needsRebalance:false});if(changes.length)await loadCache();return changes.length;}
// «Ampliar jornada»: en media jornada o en descanso, adelanta repasos que ya están casi maduros (≥ 85 % de su intervalo).
function extendRoom(){const f=effectiveFactor(todayKey(),cache.settings.week);return Math.max(0,Math.round((1-f-(session?.extended||0))*100)/100);}
// Qué se añade: repasos casi maduros (los más maduros primero) y, como en un día normal, nuevas según tu límite.
// share = parte de lo que queda por ampliar hoy (descanso: media = la mitad, entera = todo; sábado a media: completar = todo).
function extendPlan(amount){const scope=currentDeckScope.size?currentDeckCardsFor(deckId):cache.cards,today=todayKey(),inSession=new Set(sessionTasks.map(t=>t.cardId));
  const room=extendRoom(),share=room>0?Math.min(1,amount/room):0;
  const ripe=safeAdvanceCandidates(scope,today,{timezone:cache.settings.timezone,excludeIds:[...inSession]});
  const fresh=scope.filter(c=>c.phase==='new'&&!c.deletedAt&&!c.suspended&&!c.orphan&&!c.conflict&&!inSession.has(c.id)).sort((a,b)=>(a.sourceOrder??0)-(b.sourceOrder??0));
  const lim=newCfg(today).globalNewLimit,introduced=cache.cards.filter(c=>empezada(c,today)).length;
  const newCount=lim==null?Math.ceil(fresh.length*share):Math.max(0,Math.ceil(lim*amount)-introduced);
  return {cand:[...ripe.slice(0,Math.ceil(ripe.length*share)),...fresh.slice(0,newCount)]};}
function extendHTML(){const room=extendRoom();if(room<=0||!session)return '';const opts=room>=1?[[.5,'Estudiar media jornada'],[1,'Estudiar jornada entera']]:[[room,'Ampliar a jornada entera']];
  const btns=opts.map(([a,l])=>{const n=extendPlan(a).cand.length;return n?`<button class="mk-secondary" data-action="extend-day" data-amount="${a}">${l} · ${n} tarjeta${n===1?'':'s'}</button>`:'';}).join('');
  return btns?`<div class="mk-extend">${btns}</div>`:'<p class="mk-muted">Ahora mismo no hay repasos que se puedan adelantar sin perjudicar el aprendizaje.</p>';}
async function extendDay(amount){if(!session||!(amount>0))return;const {cand}=extendPlan(amount);if(!cand.length){toast('No hay repasos que adelantar ahora mismo');return;}
  const now=Date.now(),tx=db.transaction('tasks','readwrite');let i=0;for(const c of cand){const cat=classifyCard(c)||'review';tx.objectStore('tasks').put({id:`${session.id}:extend:${c.id}`,sessionId:session.id,cardId:c.id,deckId:c.deckId,category:cat,originCategory:cat,kind:c.phase==='new'?'new':'advanced',dueAt:0,dueDay:c.dueDay||null,order:now+i++,status:'pending',createdAt:now});}await txDone(tx);
  session.extended=Math.min(1,(session.extended||0)+amount);session.status='active';delete session.completedAt;await putOne(db,'sessions',session);
  sessionTasks=await getSessionTasks(db,session.id,[...currentDeckScope]);await nextTask();renderView();if(currentCard)attachFrameBridge();}

// ---- Sincronización entre dispositivos (ver sync.js) ----
let sync=null,syncWait=null,syncState='off',syncTries=0,leaseActive=false;
function remoteDailySum(v){const out={};for(const [k,x] of Object.entries(v||{})){const day=k.split('|')[0];out[day]=(out[day]||0)+(Number(x?.r)||0);}return out;}
// Firebase arranca a la vez que la web: se espera a que esté lista (y a que hayas entrado con tu nombre y PIN).
function startSyncWhenReady(){clearTimeout(syncWait);if(sync||!root)return;const ctx=window.MonkeyContext?.()||{};
  // Si Monkey se abrió antes de saber quién eres (base «local») y ahora ya se sabe, se vuelve a abrir con tus datos.
  if(ctx.pid&&dbUser&&dbUser!==scopedUser(ctx)){const t=root;mount(t).catch(showError);return;}
  if(!ctx.fs||!ctx.db||!ctx.pid||(dbUser&&dbUser!==scopedUser(ctx))){setSyncState(ctx.pid?'waiting':'off');if(syncTries++<120)syncWait=setTimeout(startSyncWhenReady,5000);return;}
  (async()=>{const deviceId=(await getOne(db,'meta','deviceId'))?.value||'device';
    sync=createSync({getDb:()=>db,ctx,deviceId,getCache:()=>cache,reload:loadCache,onStatus:setSyncState,onRemote:onRemoteChanges});await sync.start();})().catch(e=>{console.warn('[Monkey] sincronización:',e);setSyncState('error');}).then(()=>alDiaPlataforma()).catch(e=>console.warn('[Monkey] mazos de la plataforma:',e));}
window.MonkeySyncNow=()=>sync?.flushNow();
// Pestaña «Monkey» pulsada estando ya en Monkey: a la biblioteca. Si estás editando, primero pregunta.
async function goHome(){if(!root)return;{const sw=$('.mk-sheet-wrap',root);if(sw)closeSheetEsc(sw);}if(view==='library'){if(extOpen){extOpen=null;renderView();}else if(bloque){bloque=0;renderView();}return;}
  const leave=()=>{if(isFs())toggleFullscreen(false);editing=false;editingHtml=false;editingCard=null;editingNewCard=false;draft=null;goLibrary();};
  if(view==='editor'||((view==='study'||view==='card')&&editing)){const inline=view!=='editor';
    const r=await sheet({title:'¿Salir de la edición?',options:[{label:'Guardar',value:'save',primary:true},{label:'Salir sin guardar',value:'discard',danger:true},{label:'Seguir editando',value:null,quiet:true}]});
    if(!r?.value||!root)return;if(r.value==='save'){if(draft&&!inline){await guardarBorrador();return;}await saveNoteEditor(inline);}else await discardEditorMedia().catch(()=>{});leave();return;}
  leave();}
window.MonkeyHome=()=>{goHome().catch(showError);};
function setSyncState(st,err){if(st==='error'&&/permission|denied|insufficient/i.test(String(err?.code||err?.message||'')))st='denied';syncState=st;if(root)root.dataset.sync=st;const el=$('#mk-sync-state',root);if(el)el.textContent=syncStateText();const sub=$('.mk-sync-sub',root);if(sub)sub.textContent=syncCorto();const cl=$('.mk-cloud',root);if(cl)cl.title='Sincronización: '+(syncCorto()||'sin activar');}
function syncCorto(){return {ok:'Al día',syncing:'Sincronizando…',waiting:'Conectando…',error:'Sin conexión: se guarda en este dispositivo',denied:'Aún no está activada',off:'Sin activar: entra con tu nombre y PIN'}[syncState]||'';}
function syncStateText(){return {ok:'Sincronizado',syncing:'Sincronizando…',error:'Sin conexión: se enviará en cuanto vuelva',denied:'La sincronización aún no está activada en el servidor',waiting:'Conectando…',off:'Entra con tu nombre y PIN para sincronizar'}[syncState]||'';}
function syncInfoHTML(){return `<h3 class="mk-sub">Sincronización automática</h3><p class="mk-sync-line"><span class="mk-sync-dot"></span><span id="mk-sync-state">${syncStateText()}</span></p>${driveSettingsHTML()}<p class="mk-muted" id="mk-sync-stats"></p><button class="mk-secondary" data-action="resync">Sincronizar ahora</button>`;}
// ---- Google Drive (2/12): los .apkg importados y las imágenes añadidas aquí viajan solos a tus otros dispositivos ----
// Cada archivo se sube una vez a la carpeta oculta de la app en tu Drive; su id viaja por la sincronización (f:…) y los demás dispositivos lo descargan e importan.
let driveBusy=false,driveMsg='';
const saveDriveFiles=()=>putOne(db,'settings',{key:'driveFiles',value:cache.driveFiles}),saveDriveLocal=()=>putOne(db,'settings',{key:'driveLocal',value:cache.driveLocal});
function drivePending(){const L=cache.driveLocal||{applied:{},out:{},rm:{}},F=cache.driveFiles||{};
  return {down:Object.entries(F).filter(([k,v])=>v&&v.id&&!v.del&&!L.applied[k]).sort((a,b)=>(a[1].t||0)-(b[1].t||0)),up:Object.keys(L.out||{}).filter(k=>F[k]&&!F[k].del&&!F[k].id),rm:Object.keys(L.rm||{})};}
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
async function driveWork(){if(!drive.configured()||!drive.isOn()||!drive.hasToken()||driveBusy||importState||!db)return;const {down,up,rm}=drivePending();if(!down.length&&!up.length&&!rm.length)return;
  driveBusy=true;let uploaded=0,decks=0,media=0;
  try{
    for(const k of rm){await drive.remove(cache.driveLocal.rm[k]);delete cache.driveLocal.rm[k];await saveDriveLocal();}
    for(const k of up){const f=cache.driveFiles[k];driveNote(f.k==='a'?`Subiendo «${f.name}» a tu Google Drive…`:'Subiendo imágenes a tu Google Drive…');
      const blob=f.k==='a'?(await getOne(db,'settings','driveBlob:'+k))?.value:await getMedia(db,k.slice(2)).catch(()=>null);
      if(!blob){delete cache.driveLocal.out[k];delete cache.driveFiles[k];await saveDriveFiles();await saveDriveLocal();continue;}
      const id=await drive.upload(blob,{name:f.k==='a'?`mazo-${k.slice(2,14)}-${f.name}`:`media-${f.name}`,props:{k:f.k}});
      cache.driveFiles[k]={...f,id,t:Date.now()};delete cache.driveLocal.out[k];await saveDriveFiles();await saveDriveLocal();if(f.k==='a')await deleteOne(db,'settings','driveBlob:'+k).catch(()=>{});uploaded++;}
    if(uploaded)sync?.schedule();
    for(const [k,f] of down){driveNote(f.k==='a'?`Trayendo «${String(f.name||'mazo').replace(/\.(apkg|colpkg)$/i,'')}» de tu Google Drive…`:'Trayendo imágenes de tu Google Drive…');const blob=await drive.download(f.id);
      if(f.k==='a'){await driveReplay(new File([blob],f.name||'mazo.apkg'),f);decks++;}
      else{const id=k.slice(2);if(!(await getOne(db,'media',id))){const mime=f.mime||blob.type||'application/octet-stream';await putMedia(db,{id,blob:new Blob([blob],{type:mime}),mime,name:f.name,sha256:f.sha||'',collectionId:f.col||'manual'});}media++;}
      cache.driveLocal.applied[k]=1;await saveDriveLocal();}
    if(decks){await loadCache();treeSnapshot=buildTree(cache.decks);await sync?.applyPending().catch(e=>console.warn('[Monkey]',e));await loadCache();await capLongIntervals().catch(e=>console.warn('[Monkey] tope 16 días',e));}
    if(decks||media)await loadCache();
  }finally{driveBusy=false;driveMsg='';}
  if(decks||media){if(view==='study'){renderView();if(currentCard)attachFrameBridge();}else if(view==='library')renderView();}else if(view==='library')renderView();
  if(decks)toast(decks===1?'Mazo traído de tu Google Drive, con tu progreso':`${decks} mazos traídos de tu Google Drive, con tu progreso`);
  const p=drivePending();if(p.down.length||p.up.length||p.rm.length)setTimeout(()=>driveWork().catch(driveFail),1000);}
// Erratas (12/12): se cuentan en segundo plano como mucho una vez al día y el aviso sale solo si hay alguna.
function erratasLeer(){try{return JSON.parse(localStorage.getItem('mk-erratas')||'null')||{};}catch{return {};}}
function erratasGuardar(o){try{localStorage.setItem('mk-erratas',JSON.stringify({...erratasLeer(),...o}));}catch{}pintarErratas();}
function erratasHTML(){const e=erratasLeer();if(!(e.n>0)||e.cerrado===e.n)return '';return `<p class="mk-erratas"><span><b>${e.n.toLocaleString('es-ES')} posible${e.n===1?'':'s'} errata${e.n===1?'':'s'}</b> en tus tarjetas</span><button data-action="spell-review">Revisar</button><button class="x" data-action="erratas-close" aria-label="Cerrar el aviso">×</button></p>`;}
function pintarErratas(){const n=erratasLeer().n||0,b=$('[data-erratas]',root);if(b){b.hidden=!(n>0);b.textContent=n>0?n.toLocaleString('es-ES'):'';}}
async function contarErratas(){const e=erratasLeer(),cards=cache.cards.filter(c=>!c.deletedAt);if(!cards.length||(e.dia===todayKey()&&e.cartas===cards.length&&e.pal===BASE_WHITELIST.size))return;
  const token=spellReview.token,items=await revisarColeccion(false);if(token!==spellReview.token)return;   // si mientras tanto se ha abierto la revisión, manda ella
  erratasGuardar({n:items.length,dia:todayKey(),cartas:cards.length,pal:BASE_WHITELIST.size});if(view==='library')renderView();}
const tengoMazo=f=>cache.cards.some(c=>c.collectionId===f.src&&!c.deletedAt);
function driveLista(){const n=f=>String(f.name||'mazo').replace(/\.(apkg|colpkg)$/i,'').replace(/ \(\d+\)$/,'').replace(/ α$/,''),L=[...new Set(drivePending().down.filter(([,f])=>f.k==='a'&&!tengoMazo(f)).map(([,f])=>n(f)))].sort((a,b)=>a.localeCompare(b,'es'));
  return sheet({title:'No están en este dispositivo',text:L.join('\n'),options:[{label:'Cerrar',value:null,quiet:true}]});}
async function driveCopiasNo(){for(const [k,f] of drivePending().down)if(f.k==='a'&&tengoMazo(f))cache.driveLocal.applied[k]=1;await saveDriveLocal();renderView();}
function driveNoticeHTML(){if(root)root.dataset.drivePend='';if(!drive.configured())return '';if(driveBusy)return `<p class="mk-notice mk-drive-notice" id="mk-drive-note">${esc(driveMsg||'Sincronizando con Google Drive…')}</p>`;
  const {down,up}=drivePending(),btn=label=>`<button class="mk-secondary" data-action="drive-sync">${label}</button>`,nm=f=>`«${esc(String(f.name||'mazo').replace(/\.(apkg|colpkg)$/i,''))}»`;
  if(down.length){const mz=down.filter(([,f])=>f.k==='a'),sin=mz.filter(([,f])=>!tengoMazo(f)),a=[...new Set((sin.length?sin:mz).map(([,f])=>nm(f)))],n=down.length;   // con varios mazos, solo cuántos: la lista entera llenaba la pantalla
    // Otra copia de un mazo que ya está aquí (importado a mano en los dos sitios, o una versión anterior) no es un mazo que falte.
    if(down.every(([,f])=>f.k==='a'&&tengoMazo(f)))return `<p class="mk-erratas mk-drive"><span><b>${a.length===1?a[0]:a.length+' mazos'}</b> que ya tienes, también en tu Drive</span><button data-action="drive-sync">${drive.isOn()?'Traer':'Conectar'}</button><button class="x" data-action="drive-copias-no" aria-label="No hace falta: cerrar el aviso">×</button></p>`;
    const what=a.length?`${a.length===1?`<b>${a[0]}</b>`:`<button class="mk-cuales" data-action="drive-lista" title="Ver cuáles son"><b>${a.length} mazos</b></button>`} en otro dispositivo`:`<b>${n===1?'1 imagen':n+' imágenes'}</b> en otro dispositivo`;
    return `<p class="mk-erratas mk-drive"><span>${what}</span><button data-action="drive-sync">${drive.isOn()?'Traer aquí':'Conectar Google Drive'}</button></p>`;}
  if(up.length&&!(drive.isOn()&&drive.hasToken())){if(root)root.dataset.drivePend='1';return '';const a=up.map(k=>cache.driveFiles[k]).filter(f=>f.k==='a');
    return `<div class="mk-notice mk-drive-notice"><span>${a.length?`${[...new Set(a.map(nm))].join(', ')} aún no está en tu Google Drive`:'Hay imágenes nuevas que aún no están en tu Google Drive'}: tus otros dispositivos no lo tienen.</span>${btn(drive.isOn()?'Subir ahora':'Conectar Google Drive')}</div>`;}
  return '';}
function driveSettingsHTML(){if(!drive.configured())return `<p class="mk-muted">Cada dispositivo necesita importar una vez el mismo archivo de Anki: el contenido de los mazos importados y las imágenes no viajan, solo tu progreso.</p>`;
  return `<h3 class="mk-sub">Google Drive</h3>${drive.isOn()?`<p>Conectado en este dispositivo.</p><button class="mk-quiet" data-action="drive-off">Desconectar Google Drive</button>`:`<p>Los mazos que importes pasan solos a tus otros dispositivos.</p><button class="mk-primary" data-action="drive-sync">Conectar Google Drive</button><p class="mk-muted">Usa la misma cuenta de Google en todos tus dispositivos.</p>`}`;}
// Cambios llegados de otro dispositivo: recargar y ajustar la lista de hoy (lo ya respondido allí sale de la lista; lo que vence entra).
async function onRemoteChanges(r){await loadCache();if(r.files){driveWork().catch(driveFail);if(view==='library')renderView();}if(!treeSnapshot.length||view==='library')treeSnapshot=buildTree(cache.decks);await reconcileSession(r.touched);
  if(view==='study'){if(!currentCard||r.touched.has(currentCard.id)){await nextTask();renderView();if(currentCard)attachFrameBridge();}}
  else if(view==='library'||view==='settings'||view==='statistics'||view==='transfer')renderView();}
async function reconcileSession(touched){if(!session||!touched?.size)return;const all=await getTasksForSession(db,session.id),open=new Map(),now=Date.now(),today=todayKey(),tx=db.transaction('tasks','readwrite'),st=tx.objectStore('tasks');let order=Math.max(0,...all.map(t=>t.order??0))+1;
  for(const t of all)if(t.status==='pending'||t.status==='waiting'){const c=cache.cards.find(x=>x.id===t.cardId);if(touched.has(t.cardId)&&respondidaTrasTarea(c,t)){t.status='done';t.doneElsewhere=true;st.put(t);}else open.set(t.cardId,t);}
  for(const id of touched){if(open.has(id))continue;const c=cache.cards.find(x=>x.id===id);if(!c||c.deletedAt||c.suspended||c.conflict||c.phase==='new')continue;const short=c.dueKind==='short';
    if(short&&c.dueDay===today||(!short&&c.dueDay&&c.dueDay<=today)){const cat=classifyCard(c)||'review';st.put({id:`${session.id}:sync:${c.id}:${c.dueAt||c.dueDay}`,sessionId:session.id,cardId:c.id,deckId:c.deckId,category:cat,originCategory:cat,kind:short?'short':'due',dueAt:short?c.dueAt:0,dueDay:c.dueDay,order:order++,status:short&&c.dueAt>now?'waiting':'pending',createdAt:now});}}
  await txDone(tx);sessionTasks=await getSessionTasks(db,session.id,[...currentDeckScope]);}
if(typeof document!=='undefined'&&!window.__mkSyncHide){window.__mkSyncHide=1;const hide=()=>{if(document.visibilityState==='hidden'){const s=sync;s?.flushNow().finally(()=>{if(document.visibilityState==='hidden')s?.pause?.();});}else sync?.resume?.();};document.addEventListener('visibilitychange',hide);addEventListener('pagehide',()=>sync?.flushNow());}

function newAwareCounts(){const ids=currentDeckScope.size?currentDeckScope:new Set(cache.decks.map(d=>d.id)),c=dueCountsFor(ids);for(const t of sessionTasks)if(t.status==='pending'&&t.kind==='advanced')c.review++;return c;}
// Contadores iguales en la biblioteca y al estudiar (2/12): azul = nuevas que tocan hoy; rojo = en aprendizaje que vencen hoy
// (incluidas las de 15 min); verde = repasos que vencen hoy o atrasados.
function dueCountsFor(ids){const day=todayKey(),rest=restDayToday()&&!(session?.day===day&&session?.extended>0),out={new:0,learning:0,review:0};
  // Las de pasos cortos (10-15 min) cuentan por el día de su vencimiento aunque no tengan dueDay (las importadas de Anki
  // en aprendizaje no lo traían): si no, al pulsar «Otra vez» el rojo subía en 1 aunque la tarjeta ya era roja (3/12).
  const tz=cache.settings.timezone,pd=planDecks();
  for(const c of cache.cards){if(!ids.has(c.deckId)||c.conflict)continue;const k=classifyCard(c,day);if(!k)continue;if(k==='new'){if(!rest&&(!pd||pd.has(c.deckId)))out.new++;continue;}
    const due=c.dueKind==='short'?(c.dueAt?localDayKey(c.dueAt,tz):c.dueDay||day):c.dueDay;if(due&&due<=day&&!espera(c))out[k]++;}
  const lim=newCfg(day).globalNewLimit;if(lim!=null&&!rest){const f=effectiveFactor(day,cache.settings.week);
    if(planQuota(day)!=null){// Con reparto, el cupo de hoy es de toda la colección: cada mazo enseña su parte (en proporción a sus nuevas).
      // (8/12) El reparto usa un «pozo» estable: nuevas que quedan + las ya empezadas hoy. Así, al estudiar una azul y
      // convertirla en roja, el contador baja de una en una en vez de quedarse clavado por el redondeo proporcional.
      const totalQuota=Math.ceil(lim*f),intro=cache.cards.filter(c=>empezada(c,day)),introAll=intro.filter(c=>!pd||pd.has(c.deckId)).length;
      let all=0;for(const c of cache.cards)if(c.phase==='new'&&classifyCard(c,day)&&(!pd||pd.has(c.deckId)))all++;
      const poolAll=all+introAll,introScope=intro.filter(c=>ids.has(c.deckId)&&(!pd||pd.has(c.deckId))).length;
      const quotaScope=poolAll?Math.round(totalQuota*(out.new+introScope)/poolAll):0;
      out.new=Math.max(0,Math.min(out.new,quotaScope-introScope));}
    else{const done=cache.cards.filter(c=>empezada(c,day)&&ids.has(c.deckId)).length;out.new=Math.min(out.new,Math.max(0,Math.ceil(lim*f)-done));}}
  return out;}
async function dailyCleanup(){const last=(await getOne(db,'settings','cleanupDay'))?.value;const today=todayKey();if(last===today)return;await pruneOperations(db);await putOne(db,'settings',{key:'cleanupDay',value:today});}

// ---- Edición directa sobre la tarjeta (2/12) ----
// Con el lápiz, cada campo de la nota se vuelve editable en la propia tarjeta: pulsas donde quieras, escribes y Ctrl+Enter guarda.
let editingHtml=false;const mediaBack=new Map();
const EDIT_CSS='#mk-fmt{position:fixed;z-index:99;display:flex;gap:4px;padding:5px;border-radius:10px;background:#262626;border:1px solid rgba(255,255,255,.14);box-shadow:0 6px 20px rgba(0,0,0,.45)}#mk-fmt button{font:700 15px system-ui,sans-serif;min-width:34px;height:32px;border:0;border-radius:7px;background:#333;cursor:pointer}#mk-fmt button:last-child{color:#ddd;font-weight:400}mk-f{cursor:text;border-radius:3px;outline:none;transition:background .15s}mk-f:hover{background:rgba(143,203,203,.08)}mk-f:focus{background:rgba(143,203,203,.16);outline:none;caret-color:#8fcbcb}mk-f:empty{display:inline-block;min-width:7em}mk-f:empty::before{content:attr(data-ph);opacity:.42;pointer-events:none}.cloze[data-cloze]::after{content:attr(data-cloze);font-size:.6em;vertical-align:super;margin-left:1px;opacity:.65;font-weight:400}';
const EDIT_BRIDGE=nonce=>`<script nonce="${nonce}">(()=>{let fs=[];const orig=new Map();const MU=new Map(),MT=new Map();const medios=m=>{for(const k in (m||{})){if(!MU.has(k)){const u=URL.createObjectURL(m[k]);MU.set(k,u);MT.set(u,k);}}const falta=new Set();for(const el of document.querySelectorAll('[src^="monkey-media:"],[poster^="monkey-media:"]')){for(const a of ['src','poster']){const v=el.getAttribute(a);if(!v||v.indexOf('monkey-media:')!==0)continue;const u=MU.get(v);if(u){el.setAttribute(a,u);if(el.tagName==='SOURCE'&&el.parentElement&&el.parentElement.load)el.parentElement.load();}else falta.add(v);}}return [...falta];};const pide=()=>{const f=medios({});if(f.length)parent.postMessage({monkeyNeedMedia:f},'*');};const vuelta=h=>{for(const [u,k] of MT)if(h.indexOf(u)>=0)h=h.split(u).join(k);return h;};if(document.readyState==='loading')addEventListener('DOMContentLoaded',pide);else pide();addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.monkeyMedia&&!e.data.monkeyRender)medios(e.data.monkeyMedia);});const init=()=>{fs=[...document.querySelectorAll('mk-f')];fs.forEach(f=>{f.contentEditable='true';f.spellcheck=true;orig.set(f,f.innerHTML);});};if(document.readyState==='loading')addEventListener('DOMContentLoaded',init);else init();let ti=0;const send=()=>{clearTimeout(ti);parent.postMessage({monkeyFields:Object.fromEntries(fs.map(f=>[f.dataset.f,vuelta(f.innerHTML)]))},'*');};addEventListener('input',()=>{clearTimeout(ti);ti=setTimeout(send,120);},true);addEventListener('focusout',send,true);let lr=null;document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&!s.isCollapsed){const a=s.getRangeAt(0),n=a.commonAncestorContainer,el=n.nodeType===1?n:n.parentElement;if(el&&el.closest('mk-f'))lr=a.cloneRange();}});const cloze=modo=>{const s=getSelection();const r=s.rangeCount&&!s.isCollapsed?s.getRangeAt(0):lr;if(!r||r.collapsed)return;const n=r.commonAncestorContainer,el=n.nodeType===1?n:n.parentElement,host=el&&el.closest('mk-f');if(!host)return;host.focus();s.removeAllRanges();s.addRange(r);const ns=[...document.querySelectorAll('span.cloze[data-cloze]')].map(x=>+x.dataset.cloze||0),mx=ns.length?Math.max.apply(null,ns):0,num=modo==='mismo'?Math.max(1,mx):mx+1;const d=document.createElement('div');d.append(r.cloneContents());document.execCommand('insertHTML',false,'<span class="cloze" data-cloze="'+num+'">'+d.innerHTML+'</span>');lr=null;send();};addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.monkeyCloze)cloze(e.data.monkeyCloze);});addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(e.key==='C'||e.key==='c')){e.preventDefault();cloze(e.altKey?'mismo':'nuevo');}},true);setTimeout(()=>{if(fs.length&&!fs.some(f=>f.textContent.trim()||f.querySelector('img')))fs[0].focus();},120);
const collect=()=>{const out={},changed={};for(const f of fs){const k=f.dataset.f,v=vuelta(f.innerHTML);if(v!==vuelta(orig.get(f)||'')){out[k]=v;changed[k]=1;}}return out;};
addEventListener('keydown',e=>{if(!e.isTrusted)return;const mk=e.ctrlKey||e.metaKey,lk=(e.key||'').toLowerCase();if(mk&&!e.shiftKey&&!e.altKey&&(lk==='u'||lk==='b'||lk==='i')){e.preventDefault();document.execCommand('styleWithCSS',false,false);document.execCommand(lk==='u'?'underline':lk==='b'?'bold':'italic');return;}if(mk&&e.key==='7'){e.preventDefault();parent.postMessage({monkeySpell:1,fields:Object.fromEntries(fs.map(f=>[f.dataset.f,vuelta(f.innerHTML)]))},'*');return;}if(mk&&e.key==='Enter'){e.preventDefault();parent.postMessage({monkeyEdit:'save',fields:collect()},'*');}else if(e.key==='Escape'){e.preventDefault();esc();}},true);const esc=()=>parent.postMessage({monkeyEdit:Object.keys(collect()).length?'dirty':'cancel'},'*');addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.monkeyEscape)esc();});
const FC=[['rgb(255, 255, 127)','amarillo'],['rgb(170, 255, 255)','azul'],['rgb(255, 170, 255)','morado']];const bar=document.createElement('div');bar.id='mk-fmt';FC.forEach(([c,n])=>{const b=document.createElement('button');b.type='button';b.textContent='N';b.title='Negrita en '+n;b.style.color=c;b.dataset.c=c;bar.append(b);});const x=document.createElement('button');x.type='button';x.textContent='Aa';x.title='Quitar negrita y color';x.dataset.c='';bar.append(x);${fmtRango.toString()};const fmt=c=>fmtRango(c,'mk-f');bar.addEventListener('pointerdown',e=>e.preventDefault());bar.addEventListener('mousedown',e=>e.preventDefault());bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;fmt(b.dataset.c);place();});const place=()=>{const s=getSelection();const a=s.rangeCount&&!s.isCollapsed?s.getRangeAt(0):null;const inF=a&&(a.commonAncestorContainer.nodeType===1?a.commonAncestorContainer:a.commonAncestorContainer.parentElement)?.closest('mk-f');if(!inF){bar.remove();return;}if(!bar.isConnected)document.body.append(bar);const r=a.getBoundingClientRect();const top=r.top>52?r.top-46:r.bottom+8;bar.style.top=top+'px';bar.style.left=Math.max(6,Math.min(innerWidth-bar.offsetWidth-6,r.left+r.width/2-bar.offsetWidth/2))+'px';};document.addEventListener('selectionchange',place);let pr=null;addEventListener('paste',e=>{const it=[...(e.clipboardData&&e.clipboardData.items||[])].find(i=>i.kind==='file'&&String(i.type).indexOf('image/')===0);if(it){e.preventDefault();const s=getSelection();pr=s.rangeCount?s.getRangeAt(0).cloneRange():null;it.getAsFile().arrayBuffer().then(b=>parent.postMessage({monkeyPasteImage:b},'*',[b]));return;}const t=e.clipboardData?.getData('text/plain');if(t==null)return;e.preventDefault();document.execCommand('insertText',false,t);},true);addEventListener('message',e=>{if(e.source!==parent||!e.data||!e.data.monkeyInsertImage)return;const s=getSelection(),sc=pr&&pr.startContainer,host=sc&&(sc.nodeType===1?sc:sc.parentElement).closest('mk-f');if(host)host.focus();if(pr){s.removeAllRanges();s.addRange(pr);}const html='<img src="'+e.data.monkeyInsertImage+'" alt="">';if(!document.execCommand('insertHTML',false,html)&&host)host.insertAdjacentHTML('beforeend',html);pr=null;});(${setupImgResize.toString()})(document,'mk-f img');
addEventListener('message',e=>{if(e.source!==parent||!e.data)return;if(e.data.monkeyRender){const r=e.data.monkeyRender,st=document.querySelectorAll('style');r.styles.forEach((t,i)=>{if(st[i])st[i].textContent=t;});document.body.className=r.cls;document.body.innerHTML=r.body;if(e.data.monkeyMedia)medios(e.data.monkeyMedia);pide();scrollTo(0,0);orig.clear();init();}if(e.data.monkeySpellFields){for(const f of fs){const v=e.data.monkeySpellFields[f.dataset.f];if(typeof v==='string')f.innerHTML=v;}return;}if(e.data.monkeySpellRequest){parent.postMessage({monkeySpell:1,fields:Object.fromEntries(fs.map(f=>[f.dataset.f,vuelta(f.innerHTML)]))},'*');return;}if(e.data.monkeyCollect)parent.postMessage({monkeyEdit:'save',fields:collect()},'*');if(typeof e.data.monkeyScroll==='number')scrollBy({top:e.data.monkeyScroll,behavior:'smooth'});});})();<\/script>`;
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
function inlineEditBarHTML(){return `<div class="mk-inline-bar"><span class="mk-muted">Editando: pulsa sobre el texto · <b>Ctrl+Enter</b> guarda · <b>Esc</b> cancela</span><div><button class="mk-secondary" data-action="cancel-inline">Cancelar</button><button class="mk-primary" data-action="inline-save">Guardar</button></div></div>`;}
function askFrameSave(){const f=$('.mk-content-frame',root);f?.contentWindow?.postMessage({monkeyCollect:1},'*');}
function askFrameSpell(){const f=[...root.querySelectorAll('.mk-content-frame[data-kind=ed]')].pop();f?.contentWindow?.postMessage({monkeySpellRequest:1},'*');}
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

// ---- Autocorrector ortográfico local (7/12) ----
// El diccionario se descarga solo al usarlo y nunca sale de este dispositivo. Corrige sin
// preguntar lo inequívoco; lo dudoso se muestra para elegir. No toca el progreso de repaso.
function spellWhitelist(){
  const set=new Set(BASE_WHITELIST);
  const add=s=>{for(const m of String(s||'').toLowerCase().matchAll(/[\p{L}\p{M}]{3,}/gu))set.add(m[0]);};
  for(const d of cache.decks){if(d.deletedAt)continue;add(d.name);add(d.fullName);}
  for(const n of cache.notes){for(const t of n.tags||[])add(t);add(n.modelName);}
  try{add(window.MonkeyContext?.()?.name||'');}catch{}
  for(const w of loadSpellWords())set.add(w);
  for(const w of spellTecnicas||[])set.add(w);
  spellVocab();
  return set;
}
// Palabras que diste por buenas (9/12): una decisión vale para todas las tarjetas donde esté escrita igual.
let spellWords=null;
function loadSpellWords(){if(spellWords)return spellWords;try{const v=JSON.parse(localStorage.getItem(`mk-spell-words-${dbUser}`)||'[]');spellWords=new Set(Array.isArray(v)?v:[]);}catch{spellWords=new Set();}return spellWords;}
function acceptSpellWord(word){const w=String(word||'').toLowerCase();if(!w)return;loadSpellWords().add(w);try{localStorage.setItem(`mk-spell-words-${dbUser}`,JSON.stringify([...spellWords].slice(-5000)));}catch{}}
// Vocabulario de la colección (tecnicismos repetidos del manual), recalculado solo cuando cambian las notas.
let spellVocabMemo={firma:'',map:new Map()};
// Corregir una palabra no cambia el vocabulario: no se recuenta toda la colección.
function spellVocab(){const firma=`${dbUser}|${cache.notes.length}|${cache.cards.length}`;
  if(spellVocabMemo.firma!==firma){const textos=cache.notes.length?cache.notes.filter(n=>!n.deletedAt).map(n=>Object.values(n.fields||{}).join(' ')):cache.cards.map(c=>`${c.frontHtml||''} ${c.backHtml||''}`);
    spellVocabMemo={firma,map:contarVocabulario(textos)};setVocabulario(spellVocabMemo.map);}
  return spellVocabMemo;}
// La línea de la tarjeta donde está la palabra, tal como se lee (sin etiquetas, con su puntuación), recortada alrededor.
function spellDonde(text,word){const t=text.toLowerCase(),w=String(word||'').toLowerCase(),letra=c=>/[\p{L}\p{M}]/u.test(c||'');
  for(let i=w?t.indexOf(w):-1;i>=0;i=t.indexOf(w,i+1))if(!letra(t[i-1])&&!letra(t[i+w.length]))return i;return -1;}
function spellContext(html,word){
  const ent={nbsp:' ',amp:'&',lt:'<',gt:'>',quot:'"'};
  for(const l of String(html||'').replace(/<(?:br|hr|\/?(?:p|div|li|ul|ol|h\d|table|tr|td|th))\b[^>]*>/gi,'\n').replace(/<\/?[a-z][^>]*>/gi,'').replace(/\{\{c\d+::|\}\}/g,'').replace(/&(nbsp|amp|lt|gt|quot);/g,(_,e)=>ent[e]).split('\n')){
    const linea=l.replace(/\s+/g,' ').trim(),i=spellDonde(linea,word);if(i<0)continue;
    const n=String(word).length;let a=Math.max(0,i-70),b=Math.min(linea.length,i+n+70);
    if(a)a=linea.indexOf(' ',a)+1;if(b<linea.length)b=Math.max(i+n,linea.lastIndexOf(' ',b));
    return `${a>0?'…':''}${linea.slice(a,b)}${b<linea.length?'…':''}`;
  }
  return '';
}
function spellContextHTML(context,word){
  const text=String(context||''),i=spellDonde(text,word);
  if(i<0)return esc(text)||'<span class="mk-muted">(sin contexto)</span>';
  return `${esc(text.slice(0,i))}<mark>${esc(text.slice(i,i+String(word).length))}</mark>${esc(text.slice(i+String(word).length))}`;
}
function spellCardFields(card){const note=noteForCard(card);const f=note.fields||{};return Object.keys(f).length?{...f}:{Front:card.frontHtml||'',Back:card.backHtml||''};}
function loadSpellIgnores(){if(spellIgnores)return spellIgnores;try{const v=JSON.parse(localStorage.getItem(`mk-spell-ignore-${dbUser}`)||'[]');spellIgnores=new Set(Array.isArray(v)?v:[]);}catch{spellIgnores=new Set();}return spellIgnores;}
function saveSpellIgnores(){try{localStorage.setItem(`mk-spell-ignore-${dbUser}`,JSON.stringify([...loadSpellIgnores()].slice(-500)));}catch{}}
function spellIgnoreKey(cardId,field,word){return `${cardId}|${field}|${String(word).toLowerCase()}`;}
function spellIgnoredForCard(card){
  const out={};
  for(const key of loadSpellIgnores()){
    const [cardId,field,word]=key.split('|');
    if(cardId!==card.id)continue;
    (out[field]??=new Set()).add(word);
  }
  return out;
}
function spellSignature(fields){
  let hash=2166136261;
  for(const [key,value] of Object.entries(fields)){
    const text=`${key}\u0002${String(value??'')}`;
    for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}
  }
  return `${Object.keys(fields).length}:${(hash>>>0).toString(36)}`;
}
// Convierte los fallos por campo (vengan del hilo principal o del worker) en la lista
// que usa la interfaz, con su tarjeta, mazo y contexto.
function spellIssuesForCard(card,byField){
  const fields=spellCardFields(card),out=[];
  for(const [field,issues] of Object.entries(byField||{})){
    const text=String(fields[field]??'');
    for(const issue of issues||[])if(issue.kind!=='duplicate'||!loadSpellIgnores().has(spellIgnoreKey(card.id,field,'='+issue.word)))out.push({...issue,field,cardId:card.id,deckId:card.deckId,deckPath:card.deckPath||'',context:spellContext(text,issue.kind==='duplicate'?`${issue.word} ${issue.word}`:issue.word)});
  }
  return groupIssues(out);
}
function spellAllIssues(card,spell,whitelist){
  const fields=spellCardFields(card),ignored=spellIgnoredForCard(card),byField={};
  for(const [field,value] of Object.entries(fields)){
    byField[field]=analyzeHtml(String(value??''),{spell,whitelist,ignoredWords:ignored[field]||new Set()}).issues;
  }
  return spellIssuesForCard(card,byField);
}
function spellWorkerUrl(){
  const version=new URL(import.meta.url).search;
  return new URL(`./spell-worker.js${version}`,import.meta.url);
}
function getSpellWorker(){
  if(spellWorker||spellWorkerFailed||typeof Worker!=='function')return spellWorker;
  try{
    spellWorker=new Worker(spellWorkerUrl(),{type:'module'});
    spellWorker.onmessage=event=>{
      const message=event.data||{},pending=spellWorkerPending.get(message.id);
      if(!pending)return;
      spellWorkerPending.delete(message.id);
      if(message.type==='progress'){spellWorkerPending.set(message.id,pending);pending.progress?.(message.done,message.total);return;}
      if(message.type==='result')pending.resolve(message.issues||{});
      else pending.reject(new Error(message.message||'No se pudo revisar la ortografía.'));
    };
    spellWorker.onerror=()=>{
      spellWorkerFailed=true;try{spellWorker.terminate();}catch{}
      spellWorker=null;
      for(const pending of spellWorkerPending.values())pending.reject(new Error('No se pudo iniciar el corrector ortográfico.'));
      spellWorkerPending.clear();
    };
  }catch{spellWorker=null;spellWorkerFailed=true;}
  return spellWorker;
}
function analyzeInSpellWorker(fields,ignored,whitelist){
  const worker=getSpellWorker();
  if(!worker)return Promise.reject(new Error('Sin worker de ortografía.'));
  const id=++spellWorkerSeq;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{spellWorkerPending.delete(id);reject(new Error('El corrector ortográfico tardó demasiado.'));},15000);
    spellWorkerPending.set(id,{
      resolve:value=>{clearTimeout(timer);resolve(value);},
      reject:error=>{clearTimeout(timer);reject(error);}
    });
    try{const v=spellVocab();worker.postMessage({type:'analyze',id,fields,ignored,whitelist:[...whitelist],vocab:[...v.map],vocabFirma:v.firma});}
    catch(error){spellWorkerPending.delete(id);clearTimeout(timer);reject(error);}
  });
}
// Toda la colección en el worker, con progreso (9/12). Devuelve {cardId: {campo: [fallos]}}.
function analyzeManyInSpellWorker(cards,whitelist,progress){
  const worker=getSpellWorker();if(!worker)return Promise.reject(new Error('Sin worker de ortografía.'));
  const id=++spellWorkerSeq,v=spellVocab();
  return new Promise((resolve,reject)=>{let timer=null;const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>{spellWorkerPending.delete(id);reject(new Error('El corrector ortográfico tardó demasiado.'));},30000);};arm();
    spellWorkerPending.set(id,{progress:(d,t)=>{arm();progress?.(d,t);},resolve:x=>{clearTimeout(timer);resolve(x);},reject:e=>{clearTimeout(timer);reject(e);}});
    try{worker.postMessage({type:'analyzeMany',id,cards,whitelist:[...whitelist],vocab:[...v.map],vocabFirma:v.firma});}catch(e){spellWorkerPending.delete(id);clearTimeout(timer);reject(e);}});
}
function spellSuggestionButtons(issue,action){
  const attrs=`data-action="${action}" data-id="${esc(issue.cardId||'')}" data-f="${esc(issue.field||'')}" data-word="${esc(issue.word||'')}"`;
  if(issue.kind==='duplicate')return `<button type="button" class="mk-secondary" ${attrs} data-repl="">Quitar palabra repetida</button>`;
  const list=issue.safe&&issue.replacement?[issue.replacement,...(issue.suggestions||[]).filter(s=>s!==issue.replacement)]:(issue.suggestions||[]);
  // 10/12: además de las sugerencias, se puede escribir la corrección a mano por si el motor no da la buena.
  const own=`<form class="mk-spell-own" data-own="${action}" data-id="${esc(issue.cardId||'')}" data-f="${esc(issue.field||'')}" data-word="${esc(issue.word||'')}"><input type="text" value="${esc(issue.word||'')}" aria-label="Escribe tú la corrección de ${esc(issue.word||'')}" spellcheck="false" autocomplete="off" autocapitalize="off"><button type="submit" class="mk-secondary">Cambiar</button></form>`;
  return (list.map(s=>`<button type="button" class="mk-secondary" ${attrs} data-repl="${esc(s)}">${esc(s)}</button>`).join('')||'<span class="mk-muted">Sin sugerencias</span>')+own;
}
if(typeof document!=='undefined'&&!window.__mkSpellOwn){window.__mkSpellOwn=1;document.addEventListener('submit',e=>{const f=e.target.closest?.('.mk-spell-own');if(!f)return;e.preventDefault();
  const v=f.querySelector('input').value.trim(),{id,f:fld,word,own}=f.dataset;if(!v||v===word)return;
  const run={'spell-fix':()=>fixSpellGroups(spellGroups().filter(g=>g.k===f.dataset.k),v),'study-spell-fix':()=>applyStudySpellFix(id,fld,word,v),'spell-editor-fix':()=>applyEditorSpellFix(fld,word,v)}[own];run?.().catch(showError);});}
function studySpellSlotHTML(){return '<span class="mk-spell-slot" id="mk-study-spell"></span>';}
function studySpellPanelHTML(){return '<div class="mk-spell-panel" id="mk-study-spell-panel" hidden></div>';}
function spellStudyCard(){return view==='study'?currentCard:view==='card'?previewCard:null;}
// Se revisa poco después de pintar la tarjeta: así responder o pasar de tarjeta
// nunca espera al diccionario. Si el usuario avanza antes, el aviso se reprograma.
function scheduleStudySpell(delay=700){
  if(studySpellTimer)clearTimeout(studySpellTimer);
  studySpellTimer=setTimeout(()=>{
    studySpellTimer=null;
    if(view!=='study'&&view!=='card')return;
    if(busy||editing)return scheduleStudySpell(delay);
    refreshStudySpell().catch(()=>{});
  },delay);
}
async function refreshStudySpell(){
  const card=spellStudyCard(),slot=$('#mk-study-spell',root),panel=$('#mk-study-spell-panel',root);
  if(!card||!slot||!panel||editing||busy)return;
  if(spellStudy.cardId!==card.id){spellStudy.cardId=card.id;spellStudy.items=[];spellStudy.open=false;}
  const token=++spellStudy.token,fields=spellCardFields(card);
  const key=`${card.id}|${spellSignature(fields)}`;
  let items=spellStudy.cache.get(key);
  if(!items){
    try{
      const ignored=spellIgnoredForCard(card),ignoredArrays={};
      for(const [field,words] of Object.entries(ignored))ignoredArrays[field]=[...words];
      const whitelist=spellWhitelist();
      let byField;
      try{byField=await analyzeInSpellWorker(fields,ignoredArrays,whitelist);}
      catch{
        // Sin worker (navegador antiguo o fallo al cargarlo): se hace aquí, solo como reserva.
        const spell=await loadSpell();byField={};
        for(const [field,value] of Object.entries(fields))byField[field]=analyzeHtml(String(value??''),{spell,whitelist,ignoredWords:ignored[field]||new Set()}).issues;
      }
      if(token!==spellStudy.token||(view!=='study'&&view!=='card'))return;
      items=spellIssuesForCard(card,byField);
      if(spellStudy.cache.size>60)spellStudy.cache.clear();
      spellStudy.cache.set(key,items);
    }catch(e){console.warn('[Monkey] No se pudo revisar la ortografía de la tarjeta:',e);items=[];}
  }
  if(token!==spellStudy.token)return;
  spellStudy.items=items;paintStudySpell();
}
function paintStudySpell(){
  const slot=$('#mk-study-spell',root),panel=$('#mk-study-spell-panel',root);
  if(!slot||!panel)return;
  const items=spellStudy.items||[];
  slot.innerHTML=items.length?`<button type="button" class="mk-spell-chip" data-action="study-spell" aria-expanded="${spellStudy.open?'true':'false'}" aria-label="Ortografía: ${items.length} posible${items.length>1?'s':''} falta${items.length>1?'s':''}" title="Revisar la ortografía de esta tarjeta">${ICON.spell}<b>${items.length}</b></button>`:'';
  if(!items.length||!spellStudy.open){panel.hidden=true;panel.innerHTML='';return;}
  panel.hidden=false;
  panel.innerHTML=`<div class="mk-spell-head"><b>Ortografía</b><button type="button" class="mk-quiet" data-action="study-spell">Cerrar</button></div><p class="mk-muted">La tarjeta conserva su progreso.</p><div class="mk-spell-list">${items.map(it=>`<div class="mk-spell-row"><div><b>${esc(it.word)}</b>${it.count>1?` <small>${it.count} veces</small>`:''}<small>${esc(it.field)} · ${it.safe?'Corrección segura':'Revisar'}</small><p class="mk-spell-context">${spellContextHTML(it.context,it.word)}</p></div><div class="mk-spell-sugg">${spellSuggestionButtons(it,'study-spell-fix')}<button type="button" class="mk-quiet" data-action="study-spell-ignore" data-id="${esc(it.cardId)}" data-f="${esc(it.field)}" data-word="${esc(it.word)}" title="Deja de marcarla en todas las tarjetas">No es una falta</button></div></div>`).join('')}</div>`;
}
async function applyStudySpellFix(cardId,field,word,replacement){
  const card=cache.cards.find(c=>c.id===cardId);if(!card)return;
  const note=noteForCard(card),current=String((note.fields||{})[field]??'');
  const spell=await loadSpell();
  const issue=analyzeHtml(current,{spell,whitelist:spellWhitelist(),ignoredWords:spellIgnoredForCard(card)[field]||new Set()}).issues.find(x=>(x.kind==='word'||x.kind==='duplicate')&&x.word.toLowerCase()===String(word).toLowerCase());
  if(!issue){toast('Esa palabra ya no está en la tarjeta.');spellStudy.cache.clear();await refreshStudySpell();return;}
  const fixed=applyCorrections(current,[{...issue,replacement:String(replacement)}]);
  if(!fixed.applied){toast('No se ha podido aplicar la corrección.');return;}
  let n=1;
  if(issue.kind==='word'){// (9/12) también en las demás tarjetas donde está escrita igual
    const re=new RegExp(`(^|[^\\p{L}])${word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}($|[^\\p{L}])`,'u'),seen=new Set(),cands=[card];seen.add(note.id);
    for(const c of cache.cards){if(c.deletedAt)continue;const nt=noteForCard(c);if(seen.has(nt.id))continue;if(re.test(Object.values(nt.fields||{}).join(' ')||`${c.frontHtml||''} ${c.backHtml||''}`)){seen.add(nt.id);cands.push(c);}}
    n=await fixWordInCards(cands,word,replacement,false);if(!n){toast('No se ha podido aplicar la corrección.');return;}}
  else await saveSpellFields(card,{[field]:fixed.text});
  const fresh=cache.cards.find(c=>c.id===cardId);
  if(view==='study'&&currentCard?.id===cardId&&fresh)currentCard=fresh;
  if(view==='card'&&previewCard?.id===cardId&&fresh)previewCard=fresh;
  spellStudy.cache.clear();spellStudy.open=true;
  toast(n>1?`Corregido en ${n} tarjetas: ${word} → ${replacement}`:`Corregido: ${word} → ${replacement||'(palabra repetida)'}`,{action:'Deshacer',onAction:()=>undoLastAnswer().catch(showError)});
  renderView();
}
function ignoreStudySpellItem(cardId,field,word){
  const w=String(word).toLowerCase();acceptSpellWord(w);
  spellStudy.items=(spellStudy.items||[]).filter(it=>it.word.toLowerCase()!==w);
  spellStudy.cache.clear();paintStudySpell();
}
function spellPanelEl(){return $('#mk-spell-panel',root);}
function spellEditorCard(){return view==='card'?previewCard:view==='study'?currentCard:editingCard;}
function spellEditorElements(){return $$('[data-note-field]',root);}
function renderSpellPanel({applied=null,pending=[]}={}){
  const panel=spellPanelEl();if(!panel)return;panel.hidden=false;
  const items=pending||[];
  let note='';
  if(applied)note=`${applied} ${applied===1?'corrección':'correcciones'} sin guardar.`;
  else if(!items.length)note='Sin faltas.';
  panel.innerHTML=`<div class="mk-spell-head"><b>Ortografía</b><button type="button" class="mk-quiet" data-action="spell-close">Cerrar</button></div>${note?`<p class="mk-muted">${note}</p>`:''}${items.length?`<div class="mk-spell-list">${items.map(it=>`<div class="mk-spell-row"><div><b>${esc(it.word)}</b>${it.count>1?` <small>${it.count} veces</small>`:''}<small>${esc(it.field)}</small></div><div class="mk-spell-sugg">${spellSuggestionButtons({...it,cardId:''},'spell-editor-fix')}</div></div>`).join('')}</div>`:''}${spellEditorUndo?`<div class="mk-spell-actions"><button type="button" class="mk-secondary" data-action="spell-undo">Deshacer correcciones</button></div>`:''}`;
}
async function runEditorSpellcheck(){
  if(spellEditorBusy)return;
  const els=spellEditorElements();
  if(!els.length){
    if(root?.querySelector('.mk-content-frame[data-kind=ed]')){askFrameSpell();return;}
    toast('La corrección está disponible en el editor de campos: pulsa «Editar HTML» para verlos.');return;
  }
  const panel=spellPanelEl();
  if(panel){panel.hidden=false;panel.innerHTML='<p class="mk-muted">Cargando diccionario…</p>';}
  spellEditorBusy=true;
  try{
    const spell=await loadSpell();
    const before=els.map(el=>({field:el.dataset.noteField,value:fieldValue(el)}));
    const fields=Object.fromEntries(before.map(x=>[x.field,x.value]));
    const result=correctFields(fields,{spell,whitelist:spellWhitelist()});
    const card=spellEditorCard();
    if(spellEditorUndo&&spellEditorUndo.cardId!==(card?.id||null))spellEditorUndo=null;
    if(result.applied&&!spellEditorUndo)spellEditorUndo={cardId:card?.id||null,fields:before};
    for(const el of els){
      const next=result.fields[el.dataset.noteField];
      if(next==null||next===fields[el.dataset.noteField])continue;
      if(el.dataset.rich==='1'){el.innerHTML=richFromField(next,spellEditorCard());await hydrateRich();}
      else el.value=next;
    }
    renderSpellPanel({applied:result.applied,pending:groupIssues(result.pending)});
  }catch(e){if(panel)panel.innerHTML=`<p class="mk-error">${esc(e?.message||String(e))}</p>`;else throw e;}
  finally{spellEditorBusy=false;}
}
async function refreshEditorSpellPanel(){
  const els=spellEditorElements();if(!els.length)return;
  const fields=Object.fromEntries(els.map(el=>[el.dataset.noteField,fieldValue(el)]));
  const spell=await loadSpell();
  const result=analyzeFields(fields,{spell,whitelist:spellWhitelist()});
  renderSpellPanel({applied:null,pending:groupIssues(result.pending)});
}
async function applyEditorSpellFix(field,word,replacement){
  const el=spellEditorElements().find(x=>x.dataset.noteField===field);if(!el)return;
  const card=spellEditorCard();
  if(spellEditorUndo&&spellEditorUndo.cardId!==(card?.id||null))spellEditorUndo=null;
  if(!spellEditorUndo)spellEditorUndo={cardId:card?.id||null,fields:spellEditorElements().map(x=>({field:x.dataset.noteField,value:fieldValue(x)}))};
  const current=fieldValue(el),spell=await loadSpell();
  const issue=analyzeHtml(current,{spell,whitelist:spellWhitelist()}).issues.find(x=>x.kind==='word'&&x.word.toLowerCase()===String(word).toLowerCase());
  if(!issue){toast('Esa palabra ya no está en el campo.');await refreshEditorSpellPanel();return;}
  const fixed=applyCorrections(current,[{...issue,replacement:String(replacement)}]);
  if(!fixed.applied){toast('No se ha podido aplicar la corrección.');return;}
  if(el.dataset.rich==='1'){el.innerHTML=richFromField(fixed.text,spellEditorCard());await hydrateRich();}
  else el.value=fixed.text;
  await refreshEditorSpellPanel();
}
async function undoEditorSpellcheck(){
  if(!spellEditorUndo)return;
  for(const {field,value} of spellEditorUndo.fields){
    const el=spellEditorElements().find(x=>x.dataset.noteField===field);if(!el)continue;
    if(el.dataset.rich==='1'){el.innerHTML=richFromField(value,spellEditorCard());await hydrateRich();}
    else el.value=value;
  }
  spellEditorUndo=null;
  const panel=spellPanelEl();if(panel){panel.hidden=false;panel.innerHTML='<p class="mk-muted">Correcciones deshechas. La nota no se ha guardado.</p>';}
}
async function spellCorrectFrame(source,fields){
  try{
    const spell=await loadSpell();
    const result=correctFields(fields||{},{spell,whitelist:spellWhitelist()});
    const changed=Object.keys(result.fields).some(k=>result.fields[k]!==fields[k]);
    source.postMessage({monkeySpellFields:result.fields},'*');
    const pending=groupIssues(result.pending).length;
    const applied=result.applied?`${result.applied} ${result.applied===1?'corrección aplicada':'correcciones aplicadas'}`:'No se han aplicado correcciones automáticas';
    toast(`${applied}.${pending?` ${pending} ${pending===1?'duda pendiente':'dudas pendientes'}: revisa la tarjeta con «Editar HTML».`:' Sin dudas pendientes.'}`,changed?{action:'Deshacer',onAction:()=>source.postMessage({monkeySpellFields:fields},'*'),ms:9000}:{ms:7000});
  }catch(e){showError(e);}
}
// Revisa la colección en el worker y devuelve las dudas. Recuerda qué notas estaban bien (por su texto) para no volver a mirarlas
// mientras no cambien; «Volver a analizar» (completo) las mira todas.
async function revisarColeccion(completo,progress=()=>{}){await cargarTecnicas();
  const porNota=new Map();for(const c of cache.cards)if(!c.deletedAt){const k=c.noteId||c.id;if(!porNota.has(k))porNota.set(k,c);}   // una nota con varias tarjetas se revisa una vez
  const limpias=completo?{}:(await getOne(db,'settings','spellLimpias'))?.value||{},bien={},mirar=[];
  for(const [k,c] of porNota){const f=spellSignature(spellCardFields(c));if(limpias[k]===f)bien[k]=f;else mirar.push([k,c,f]);}
  const payload=mirar.map(([,c])=>{const ig=spellIgnoredForCard(c),ignored={};for(const [f,w] of Object.entries(ig))ignored[f]=[...w];return {id:c.id,fields:spellCardFields(c),ignored};});
  const res=payload.length?await analyzeManyInSpellWorker(payload,spellWhitelist(),progress):{},items=[];
  for(const [k,c,f] of mirar){const L=spellIssuesForCard(c,res[c.id]||{});if(L.length)items.push(...L);else bien[k]=f;}
  await putOne(db,'settings',{key:'spellLimpias',value:bien});return items;}
// Palabras técnicas del temario que ya están revisadas en la web (glosario y parecidos): nunca se marcan.
let spellTecnicas=null;
async function cargarTecnicas(){if(spellTecnicas)return;const set=new Set();
  for(const f of ['glosario.json','laboratorio.json'])try{const t=JSON.stringify(await (await fetch(new URL('../'+f,import.meta.url))).json()).replace(/\\[nt]/g,' ').replace(/<\/?[a-z][^>]*>/gi,'');for(const m of t.toLowerCase().matchAll(/[\p{L}\p{M}]{3,}/gu))set.add(m[0]);}catch{}
  if(set.size)spellTecnicas=set;}
// El aviso de la biblioteca dice siempre lo que queda de verdad, se salga como se salga de la revisión.
function guardarPendientes(){erratasGuardar({n:spellReview.items.length,dia:todayKey(),cartas:cache.cards.filter(c=>!c.deletedAt).length});}
function spellScanCard(card,spell,whitelist){return spellAllIssues(card,spell,whitelist);}
async function openSpellReview(filter='',force=false,completo=false){
  if(!force&&view==='spell'&&!spellReview.loading&&spellReview.items.length)return;
  view='spell';const token=++spellReview.token;
  spellReview={items:[],open:'',filter,loading:true,error:'',token,busy:false,hechas:0};
  renderView();
  try{
    const whitelist=spellWhitelist(),cards=cache.cards.filter(c=>!c.deletedAt),items=[];
    // Una nota con varias tarjetas se revisa una vez (sus campos son los mismos).
    const porNota=new Map();for(const c of cards){const k=c.noteId||c.id;if(!porNota.has(k))porNota.set(k,c);}
    const unicas=[...porNota.values()],status=t=>{const st=$('#mk-spell-status',root);if(st)st.textContent=t;};
    try{
      const nuevas=await revisarColeccion(completo,(d,t)=>{if(token===spellReview.token)status(`Analizando… ${d} de ${t}`);});
      if(token!==spellReview.token||view!=='spell')return;
      spellReview.items=nuevas;spellReview.loading=false;guardarPendientes();renderView();return;
    }catch(e){if(token!==spellReview.token)return;console.warn('[Monkey] ortografía en el worker',e);}
    const spell=await loadSpell();if(token!==spellReview.token||view!=='spell')return;
    for(let i=0;i<unicas.length;i++){const cards=unicas;
      if(token!==spellReview.token||view!=='spell')return;
      items.push(...spellScanCard(cards[i],spell,whitelist));
      if(i%40===0){const st=$('#mk-spell-status',root);if(st)st.textContent=`Analizando… ${Math.min(i+1,cards.length)} de ${cards.length}`;await new Promise(r=>setTimeout(r,0));}
    }
    if(token!==spellReview.token)return;
    spellReview.items=items;spellReview.loading=false;guardarPendientes();renderView();
  }catch(e){if(token!==spellReview.token)return;spellReview.loading=false;spellReview.error=e?.message||String(e);renderView();}
}
function spellVisibleItems(){return spellReview.items.filter(it=>!spellReview.filter||it.deckId===spellReview.filter);}
// Una fila por palabra (escrita igual y con la misma corrección), con todas las tarjetas donde está. Las seguras, primero.
function spellGroups(){
  const map=new Map();
  for(const it of spellVisibleItems()){
    const dup=it.kind==='duplicate',to=dup?it.word:it.safe&&it.replacement||it.suggestions?.[0]||'',k=[dup?'dup':it.safe?'si':'no',it.word,to].join('|');
    let g=map.get(k);if(!g)map.set(k,g={k,dup,safe:!!it.safe,word:it.word,from:dup?`${it.word} ${it.word}`:it.word,to,items:[]});
    g.items.push(it);
  }
  for(const g of map.values())g.n=new Set(g.items.map(it=>it.cardId)).size;
  return [...map.values()].sort((a,b)=>b.safe-a.safe||b.n-a.n||a.word.localeCompare(b.word,'es'));
}
const spellTarjetas=n=>`${n.toLocaleString('es-ES')} ${n===1?'tarjeta':'tarjetas'}`;
// Corrige de una vez los grupos dados; todo se deshace junto.
async function fixSpellGroups(groups,replacement){
  if(!groups.length||spellReview.busy||busy)return;
  const porId=new Map(cache.cards.map(c=>[c.id,c])),fila=$$('.mk-orto-fila',root).findIndex(x=>x.dataset.k===groups[0].k);
  spellReview.busy=true;if(groups.length>1){renderView();await new Promise(r=>setTimeout(r,30));}
  let n=0;try{n=await fixWords(groups.map(g=>({cards:g.items.map(it=>porId.get(it.cardId)).filter(Boolean),word:g.word,replacement:g.dup?'':replacement??g.to,dup:g.dup})));}
  finally{spellReview.busy=false;if(!n&&view==='spell')renderView();}
  if(!n){toast('Esa palabra ya no está en las tarjetas.');await openSpellReview(spellReview.filter,true);return;}
  const fuera=new Set(groups.flatMap(g=>g.items));spellReview.items=spellReview.items.filter(it=>!fuera.has(it));spellReview.hechas++;spellReview.open='';
  guardarPendientes();if(view!=='spell')return;renderView();
  const filas=$$('.mk-orto-fila',root);if(groups.length===1)filas[Math.min(fila,filas.length-1)]?.querySelector('button')?.focus({preventScroll:true});
  toast(groups.length>1?`${groups.length} palabras corregidas en ${spellTarjetas(n)}`:`«${groups[0].from}» → «${groups[0].dup?groups[0].word:replacement??groups[0].to}» en ${spellTarjetas(n)}`,{action:'Deshacer',onAction:()=>undoSpellFix().catch(showError),ms:9000});
}
async function undoSpellFix(){
  if(!/^edit/.test(undoStack[undoStack.length-1]?.type||'')){toast('Ya no se puede deshacer.');return;}
  await undoLastAnswer();
}
let spellDesde='library';
function backFromSpellReview(){if(view!=='spell')return;if(!spellReview.loading&&!spellReview.error)guardarPendientes();spellReview.token++;spellReview.loading=false;view=spellDesde==='search'?'search':'library';renderView();}
function spellFilaHTML(g){
  const abierta=spellReview.open===g.k,it=g.items[0],k=`data-k="${esc(g.k)}"`,otras=(it.suggestions||[]).filter(x=>!g.safe||x!==g.to);
  const txt=g.safe?`<span><s>${esc(g.from)}</s> <b>${esc(g.to)}</b></span>`:`<b>${esc(g.word)}</b>`;
  return `<div class="mk-orto-fila" ${k}><div class="mk-orto-cab"><button type="button" class="mk-orto-pal" data-action="spell-open" ${k} aria-expanded="${abierta}">${txt}<small>${spellTarjetas(g.n)}</small></button>${g.safe?`<button type="button" class="mk-orto-ok" data-action="spell-fix" ${k} aria-label="Cambiar ${esc(g.from)} por ${esc(g.to)}" ${spellReview.busy?'disabled':''}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></button>`:''}</div>${abierta?`<div class="mk-orto-det"><p>${spellContextHTML(it.context,g.from)}</p><small>${esc(String(it.deckPath||'Sin mazo').split('::').join(' › '))}</small>${otras.length?`<div class="mk-orto-op">${otras.map(x=>`<button type="button" data-action="spell-fix" ${k} data-repl="${esc(x)}">${esc(x)}</button>`).join('')}</div>`:''}<div class="mk-orto-op dos"><button type="button" data-action="spell-ignore" ${k}>No es una falta</button>${g.dup?'':`<button type="button" data-action="spell-own" aria-expanded="false">Escribir otra</button>`}</div>${g.dup?'':`<form class="mk-spell-own" data-own="spell-fix" ${k} data-word="${esc(g.word)}" hidden><input type="text" value="${esc(g.word)}" aria-label="Escribe tú la corrección de ${esc(g.word)}" spellcheck="false" autocomplete="off" autocapitalize="off"><button type="submit">Cambiar</button></form>`}</div>`:''}</div>`;
}
function spellReviewHTML(){
  const cab=`<div class="mk-view-head"><button class="mk-back" data-action="spell-review-exit">‹ ${spellDesde==='search'?'Buscar':'Biblioteca'}</button><h2>Ortografía</h2></div>`;
  if(spellReview.loading)return `${cab}<p class="mk-muted" id="mk-spell-status">Cargando diccionario y analizando tarjetas…</p>`;
  if(spellReview.error)return `${cab}<p class="mk-error">${esc(spellReview.error)}</p><button class="mk-secondary" data-action="spell-rescan">Volver a intentarlo</button>`;
  const G=spellGroups(),si=G.filter(g=>g.safe),no=G.filter(g=>!g.safe),deshacer=spellReview.hechas>0&&/^edit/.test(undoStack[undoStack.length-1]?.type||'');
  const mazos=new Map(spellReview.items.map(it=>[it.deckId,it.deckPath||'Sin mazo']));if(spellReview.filter&&!mazos.has(spellReview.filter))mazos.set(spellReview.filter,cache.decks.find(d=>d.id===spellReview.filter)?.fullName||'Sin mazo');
  const filtro=mazos.size>1||spellReview.filter?`<select id="mk-spell-deck" aria-label="Mazo"><option value="">Todos los mazos</option>${[...mazos].sort((a,b)=>a[1].localeCompare(b[1],'es')).map(([id,n])=>`<option value="${esc(id)}" ${id===spellReview.filter?'selected':''}>${esc(n.split('::').join(' › '))}</option>`).join('')}</select>`:'';
  const barra=filtro||deshacer?`<div class="mk-orto-barra">${filtro}${deshacer?`<button type="button" data-action="spell-undo-fix">Deshacer</button>`:''}</div>`:'';
  const lista=(t,L,b='')=>L.length?`<div class="mk-orto-tit"><h3>${t}<small>${L.length.toLocaleString('es-ES')} ${L.length===1?'palabra':'palabras'}</small></h3>${b}</div><div class="mk-orto-lista">${L.map(spellFilaHTML).join('')}</div>`:'';
  return `${cab}<div class="mk-orto">${barra}${G.length?lista('Corrección segura',si,si.length>1?`<button type="button" class="mk-primary" data-action="spell-fix-all" ${spellReview.busy?'disabled':''}>${spellReview.busy?'Corrigiendo…':'Corregir todas'}</button>`:'')+lista('Para decidir',no):`<div class="mk-spell-empty"><b>Sin faltas pendientes</b>${spellReview.filter?'<p class="mk-muted">En este mazo.</p>':''}</div>`}<button type="button" class="mk-quiet mk-orto-re" data-action="spell-rescan">Volver a analizar</button></div>`;
}
function ignoreSpellGroup(g){
  if(g.dup){for(const it of g.items)loadSpellIgnores().add(spellIgnoreKey(it.cardId,it.field,'='+it.word));saveSpellIgnores();const fuera=new Set(g.items);spellReview.items=spellReview.items.filter(it=>!fuera.has(it));}
  else{const w=g.word.toLowerCase();acceptSpellWord(w);spellStudy.cache.clear();spellReview.items=spellReview.items.filter(it=>!(it.kind==='word'&&it.word.toLowerCase()===w));}
  toast(`«${g.from}» ya no se marcará`);spellReview.open='';guardarPendientes();renderView();
}
async function refreshSpellCard(cardId){
  const card=cache.cards.find(c=>c.id===cardId);if(!card||view!=='spell')return;
  const fresh=spellIssuesForCard(card,(await analyzeManyInSpellWorker([{id:card.id,fields:spellCardFields(card),ignored:{}}],spellWhitelist()).catch(()=>({})))[card.id]||{});
  spellReview.items=[...spellReview.items.filter(it=>it.cardId!==cardId),...fresh];
  guardarPendientes();renderView();
}
async function saveSpellFields(card,fieldsPatch){
  const note=noteForCard(card),baseNote=structuredClone(note),fields={...(note.fields||{}),...fieldsPatch};
  const cardsBefore=cache.cards.filter(c=>c.noteId===card.noteId&&!c.deletedAt).map(c=>structuredClone(c));
  const template=findCardTemplate(card,note,cache.templates);
  const mediaNames=cache.media.filter(m=>!m.collectionId||!card.collectionId||m.collectionId===card.collectionId).map(m=>m.name).filter(Boolean);
  const prepared=prepareNoteEdit({note,fields,tags:note.tags||[],cards:cache.cards,notes:cache.notes,templates:cache.templates,mediaNames,templateId:template?.id||null,templateChanges:null});
  const device=(await getOne(db,'meta','deviceId'))?.value||'device',now=Date.now(),opId=`${device}:${uid()}`,tx=db.transaction(['cards','notes','templates','operations','meta'],'readwrite');
  for(const c of prepared.cards)tx.objectStore('cards').put(c);
  tx.objectStore('notes').put(prepared.note);for(const t of prepared.templates)tx.objectStore('templates').put(t);
  const seq=tx.objectStore('meta').get('operationSequence');
  seq.onsuccess=()=>{const sequence=(seq.result?.value||0)+1;tx.objectStore('meta').put({key:'operationSequence',value:sequence});tx.objectStore('operations').put({operationId:opId,sequence,deviceId:device,type:'edit-note',entityType:'note',entityId:prepared.note.id,revision:prepared.note.revision,createdAt:now,payload:{fields:Object.keys(fieldsPatch),spell:true,affectedCards:prepared.cards.length}});};
  await txComplete(tx);
  undoStack.push({type:'edit',noteBefore:baseNote,cardsBefore,cardId:card.id,sessionId:session?.id||null});
  if(undoStack.length>100)undoStack.shift();saveUndo();
  await loadCache();sync?.schedule();
}
// Cambia «word» por «replacement» en todas las apariciones (escritas igual) de esas tarjetas, en una sola operación que
// se deshace de una vez. Devuelve cuántas notas cambió.
function fixWordInCards(cards,word,replacement,dup=false){return fixWords([{cards,word,replacement,dup}]);}
async function fixWords(cambios){
  const plans=[],porNota=new Map(),medios=new Map();   // sin diccionario ni recuentos: ya se sabe qué palabra es y en qué tarjetas está
  for(const x of cambios)for(const card of x.cards){const note=noteForCard(card);let e=porNota.get(note.id);if(!e)porNota.set(note.id,e={card,note,xs:new Set()});e.xs.add(x);}
  for(const {card,note,xs} of porNota.values()){
    const fields=spellCardFields(card),patch={};
    for(const [f,v] of Object.entries(fields)){let t=String(v??'');
      for(const x of xs){const issues=apariciones(t,x.word,x.dup);if(issues.length)t=applyCorrections(t,issues.map(i=>({...i,replacement:String(x.replacement)}))).text;}
      if(t!==String(v??''))patch[f]=t;}
    if(!Object.keys(patch).length)continue;
    const col=card.collectionId||'';if(!medios.has(col))medios.set(col,cache.media.filter(m=>!m.collectionId||!col||m.collectionId===col).map(m=>m.name).filter(Boolean));
    const template=findCardTemplate(card,note,cache.templates),mediaNames=medios.get(col);
    const prepared=prepareNoteEdit({note,fields:{...(note.fields||{}),...patch},tags:note.tags||[],cards:cache.cards,notes:cache.notes,templates:cache.templates,mediaNames,templateId:template?.id||null,templateChanges:null});
    plans.push({cardId:card.id,noteId:note.id,beforeNote:structuredClone(note),cardsBefore:cache.cards.filter(c=>c.noteId===note.id&&!c.deletedAt).map(c=>structuredClone(c)),prepared,changedFields:Object.keys(patch)});}
  if(!plans.length)return 0;
  const device=(await getOne(db,'meta','deviceId'))?.value||'device',now=Date.now(),tx=db.transaction(['cards','notes','templates','operations','meta'],'readwrite');
  for(const p of plans){for(const c of p.prepared.cards)tx.objectStore('cards').put(c);tx.objectStore('notes').put(p.prepared.note);for(const t of p.prepared.templates)tx.objectStore('templates').put(t);}
  const seqReq=tx.objectStore('meta').get('operationSequence');
  seqReq.onsuccess=()=>{let sequence=seqReq.result?.value||0;for(const p of plans){sequence++;tx.objectStore('operations').put({operationId:`${device}:${uid()}`,sequence,deviceId:device,type:'edit-note',entityType:'note',entityId:p.noteId,revision:p.prepared.note.revision,createdAt:now,payload:{fields:p.changedFields,spell:true,batch:plans.length>1,affectedCards:p.prepared.cards.length}});}tx.objectStore('meta').put({key:'operationSequence',value:sequence});};
  await txComplete(tx);
  undoStack.push(plans.length>1?{type:'edit-batch',entries:plans.map(p=>({noteBefore:p.beforeNote,cardsBefore:p.cardsBefore,cardId:p.cardId})),sessionId:session?.id||null}:{type:'edit',noteBefore:plans[0].beforeNote,cardsBefore:plans[0].cardsBefore,cardId:plans[0].cardId,sessionId:session?.id||null});
  if(undoStack.length>100)undoStack.shift();saveUndo();
  // Solo cambian estas notas: se actualizan en memoria, sin releer toda la colección.
  const C=new Map(plans.flatMap(p=>p.prepared.cards.map(c=>[c.id,c]))),N=new Map(plans.map(p=>[p.prepared.note.id,p.prepared.note]));
  cache.cards=cache.cards.map(c=>C.get(c.id)||c);cache.notes=[...cache.notes.filter(n=>!N.has(n.id)),...N.values()];
  spellStudy.cache.clear();sync?.schedule();return plans.length;
}

// ---- Pantalla completa (2/12): botón arriba a la derecha o tecla F; se sale con Esc, con el botón o con «‹». ----
const FS_ICON={on:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  off:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'};
function isFs(){return !!root&&(document.fullscreenElement===root||document.webkitFullscreenElement===root||root.dataset.fs==='1');}
// En el móvil, estudiando ya no se ve la cabecera ni la barra: la pantalla completa solo aporta si esconde la barra del navegador.
// Con la app instalada o sin esa función (iPhone) no cambia nada, así que no se ofrece (4.9, 16/12).
function fsButton(){const on=isFs();if(!on&&matchMedia('(pointer:coarse)').matches&&(matchMedia('(display-mode:standalone)').matches||navigator.standalone||!(root?.requestFullscreen||root?.webkitRequestFullscreen)))return '';return `<button class="mk-icon mk-fs-btn" data-action="fullscreen" aria-label="${on?'Salir de pantalla completa (Esc)':'Pantalla completa (F)'}" title="${on?'Salir de pantalla completa (Esc)':'Pantalla completa (F)'}">${on?FS_ICON.off:FS_ICON.on}</button>`;}
function studyBack(){return isFs()?'<button class="mk-back" data-action="fullscreen" aria-label="Salir de pantalla completa">‹</button>':'<button class="mk-back" data-action="library">‹ Biblioteca</button>';}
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
  el.textContent=`En este dispositivo: ${st.progress.toLocaleString('es-ES')} tarjetas con progreso${st.pending?` · ${st.pending.toLocaleString('es-ES')} esperando a que importes su mazo`:''} · último envío ${t(st.lastSent)} · última recepción ${t(st.lastRecv)}`;}
async function paintConflicts(){const el=$('#mk-conflicts',root);if(!el||!sync)return;let L=[];try{L=await sync.conflicts();}catch(e){}
  if(!L.length){el.innerHTML='';return;}
  const when=s=>{const t=parseInt(s?.la||'0',36)||0;return t?new Date(t).toLocaleString('es-ES',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'sin respuesta reciente'};
  el.innerHTML=`<h3 class="mk-sub">Tarjetas en conflicto</h3><p class="mk-muted">Las respondiste en dos dispositivos antes de que se sincronizaran. Elige qué respuesta vale, la de este dispositivo o la del otro; hasta entonces no salen al estudiar.</p>`+
    L.map(c=>{const card=cache.cards.find(x=>x.id===c.cardId),name=card?plain(card.frontHtml.replace(/&nbsp;/g,' ')):'Tarjeta';return `<div class="mk-notice mk-conf"><p><b>${esc(name||'Tarjeta')}</b></p><div><button class="mk-secondary" data-action="conflict-local" data-id="${esc(c.cardId)}">Este<small>${when(c.local)}</small></button><button class="mk-secondary" data-action="conflict-remote" data-id="${esc(c.cardId)}">El otro<small>${when(c.remote)}</small></button></div></div>`}).join('');}
// Si importas un mazo que antes habías borrado (aquí o en otro dispositivo), vuelve: importar es pedirlo de nuevo.
// Las tarjetas recuperan su progreso anterior; las nuevas del archivo entran como nuevas.
async function restoreImported(generation){if(!generation)return;const genIds=new Set((await getAll(db,'generationCards')).filter(r=>r.generation===generation).map(r=>r.id));const cards=cache.cards.filter(c=>genIds.has(c.id)&&c.deletedAt),gd=new Set(cache.decks.filter(d=>d.generation===generation).map(d=>d.id));
  const used=new Set(cache.cards.filter(c=>genIds.has(c.id)).map(c=>c.deckId)),decks=[];for(const id of used){let d=cache.decks.find(x=>x.id===id);const seen=new Set();while(d&&!seen.has(d.id)){seen.add(d.id);if(d.deletedAt)decks.push(d);d=d.parentId?cache.decks.find(x=>x.id===d.parentId):null;}}
  for(const d of cache.decks)if(gd.has(d.id)&&d.deletedAt&&!decks.includes(d)&&used.has(d.id))decks.push(d);
  if(!cards.length&&!decks.length)return;const items=[...decks.map(d=>({entityType:'deck',id:d.id})),...cards.map(c=>({entityType:'card',id:c.id}))];await undoDeleteMany(db,items);
  // Por si alguna no tenía su registro de borrado: se quita la marca directamente.
  await loadCache();const left=[...cache.cards.filter(c=>genIds.has(c.id)&&c.deletedAt).map(c=>['cards',c]),...cache.decks.filter(d=>decks.some(x=>x.id===d.id)&&d.deletedAt).map(d=>['decks',d])];
  if(left.length){const tx=db.transaction(['cards','decks'],'readwrite');for(const [st,x] of left){const r={...x,deletedAt:null};/* null (no ausente): así anula también la marca que pueda traer la importación */r.revision=(r.revision||0)+1;tx.objectStore(st).put(r);}await txDone(tx);await loadCache();}
  treeSnapshot=buildTree(cache.decks);sync?.schedule();}
// Menú «+» (Crear mazo / Crear tarjeta): se abre y se cierra con el mismo botón, con Esc o pulsando fuera.
let addOff=null;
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
function toggleAddMenu(){const pop=$('.mk-pop',root);if(!pop)return;if(!pop.hidden){closeAddMenu();return;}pop.hidden=false;$('.mk-add',root)?.setAttribute('aria-expanded','true');
  addOff=e=>{if(e.type==='keydown'?e.key==='Escape':!e.target.closest?.('.mk-add-wrap'))closeAddMenu();};setTimeout(()=>{if(addOff){document.addEventListener('pointerdown',addOff,true);document.addEventListener('keydown',addOff,true);}},0);}
function closeAddMenu(){const pop=$('.mk-pop',root);if(pop)pop.hidden=true;$('.mk-add',root)?.setAttribute('aria-expanded','false');if(addOff){document.removeEventListener('pointerdown',addOff,true);document.removeEventListener('keydown',addOff,true);addOff=null;}}

// ---- Eliminar para siempre desde la Papelera (2/12) ----
// Borra del todo las tarjetas (también su historial de respuestas) y los mazos; no se puede deshacer.
async function purgeFromTrash(kind,id){const {deckT,loose}=trashGroups();let deckIds=new Set(),cardIds=new Set(),label='';
  const addDeck=did=>{const d=cache.decks.find(x=>x.id===did);deckIds.add(did);for(const x of cache.decks)if(x.deletedAt&&d?.fullName&&(x.fullName||'').startsWith(d.fullName+'::'))deckIds.add(x.id);};
  if(kind==='deck'){addDeck(id);label=`«${cache.decks.find(x=>x.id===id)?.name||'Mazo'}»`;}
  if(kind==='card'){cardIds.add(id);label='esta tarjeta';}
  if(kind==='cards'||kind==='all'){for(const t of loose)cardIds.add(t.entityId);label=label||(loose.length===1?'1 tarjeta':`${loose.length} tarjetas`);}
  if(kind==='all'){for(const t of deckT)addDeck(t.entityId);label='todo lo que hay en la papelera';}
  for(const c of cache.cards)if(deckIds.has(c.deckId)&&c.deletedAt)cardIds.add(c.id);
  const n=cardIds.size,ok=await sheet({title:'Eliminar para siempre',text:`Se eliminará ${label}${n?` (${n===1?'1 tarjeta':n.toLocaleString('es-ES')+' tarjetas'} con su progreso)`:''}. No se podrá recuperar.`,options:[{label:'Eliminar para siempre',value:'ok',danger:true},{label:'Cancelar',value:null,quiet:true}]});
  if(ok?.value!=='ok')return;
  // Primero se envía que está borrada: si no, otro dispositivo la devolvería. Sin red, Firestore espera para siempre: 4 s como mucho.
  if(sync)await Promise.race([sync.flushNow(),new Promise(r=>setTimeout(r,4000))]);
  await purgeEntities(deckIds,cardIds);await loadCache();treeSnapshot=buildTree(cache.decks);setFlash('trash',kind==='all'?'Papelera vaciada ✓':'Eliminado para siempre ✓');renderView();}
async function purgeEntities(deckIds,cardIds){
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
  if(changes.length){const tx=db.transaction('cards','readwrite'),st=tx.objectStore('cards');for(const [c,due,gap] of changes){const q=st.get(c.id);q.onsuccess=()=>{const b=q.result||{...c};b.dueDay=due;b.dueAt=instantForDayStart(due,tz);b.dueGap=gap;b.revision=(b.revision||0)+1;st.put(b);};}await txDone(tx);}
  await coleccion.ajustar({needsRecount:false,needsRebalance:true});await loadCache();}

// ---- Motivación, en limpio (2/12): racha de aciertos, progreso de los repasos de hoy, resumen del día, racha de días y dominio ----
// Una tarjeta está «dominada» cuando ya va por el tope (16 días en el método Monkey; el que elijas en FSRS).
const dominada=()=>cache?.settings?maxGap():16;
let combo={n:0,best:0,day:''},prevCombo=null,lastMilestone=0;
function comboDay(){const d=todayKey();if(combo.day!==d){let saved=null;try{saved=JSON.parse(localStorage.getItem('mk-combo')||'null');}catch{}combo=saved?.day===d?saved:{n:0,best:0,day:d};}return combo;}
// Racha de tarjetas respondidas seguidas (cuenta cualquier respuesta, también «Otra vez»); se corta tras 10 min sin responder.
// Vibración (solo móviles que la admiten; se puede apagar en Configuración, por dispositivo).
const vibraOn=()=>{try{return localStorage.getItem('mk-vibra')!=='0';}catch{return true;}};
function vibra(p){try{if(vibraOn()&&navigator.vibrate)navigator.vibrate(p);}catch{}}
function noteAnswer(grade,r){const c=comboDay();prevCombo={...c};const now=Date.now();if(c.t&&now-c.t>10*6e4)c.n=0;c.t=now;c.n++;if(c.n>c.best)c.best=c.n;try{localStorage.setItem('mk-combo',JSON.stringify(c));}catch{}
  const hito=c.n>0&&c.n%50===0;if(hito)flashAt=Date.now();   // cada 50 respondidas seguidas, siempre igual
  vibra(hito?[30,80,30,80,70]:[10]);   // elegido el 2/12: toque mínimo en cada respuesta y aviso de hito   // sin vibraciones ni sonidos: con cientos de tarjetas al día cansan
  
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
function progressHTML(counts){const scope=currentDeckScope.size?currentDeckScope:null,day=todayKey(),tz=cache.settings.timezone,dk=currentCard?.deckId;
  const sub=dk&&currentDeckScope.size>1?cache.decks.find(d=>d.id===dk):null,byId=new Map(cache.cards.map(c=>[c.id,c])),first=new Map(),done={new:0,learning:0,review:0};
  for(const r of todayReviews(scope).sort((a,b)=>(a.answeredAt||0)-(b.answeredAt||0)))if(!first.has(r.cardId))first.set(r.cardId,r.fromGroup||GROUP_OF[r.fromPhase]||'review');
  for(const [id,g] of first){const c=byId.get(id);if(!c)continue;const k=classifyCard(c,day);const due=!k||k==='new'?null:c.dueKind==='short'?(c.dueAt?localDayKey(c.dueAt,tz):day):c.dueDay;if(k===g&&due&&due<=day)continue;done[g]++;}
  const cg=curGroup(),now=Date.now();
  // Se dispara una sola vez por bloque (lastBarGroup pasa a cg, también a '' al acabar el mazo: antes, en la pantalla final, cada
  // repintado volvía a lanzar el relleno). Al acabar el mazo la barra se queda llena y brillando suave mientras sigas ahí.
  if(lastBarGroup&&lastBarGroup!==cg&&!(counts?.[lastBarGroup])&&done[lastBarGroup]>0){celebrate=lastBarGroup;celebrateAt=now;if(!cg)finishedGroup=celebrate;clearTimeout(celebrateTimer);celebrateTimer=setTimeout(()=>{celebrate=null;if(view==='study'&&currentCard)updateSessionCounters();},CELEBRATE_MS);}
  lastBarGroup=cg;if(cg)finishedGroup=null;
  const dg=celebrate&&now-celebrateAt<CELEBRATE_MS?celebrate:!cg&&finishedGroup?finishedGroup:null;
  if(dg)return `<div class="mk-progress"><div class="mk-pbar g-${dg} done${!cg?' keep':''}" style="--d:${-(now-celebrateAt)}ms" title="${GROUP_NAME[dg]}: terminadas"><i style="width:100%"></i></div></div>`;
  const bars=(cg?[cg]:[]).map(g=>{const left=counts?.[g]||0,total=done[g]+left,p=total?Math.min(1,done[g]/total):0;
    return `<div class="mk-pbar g-${g}${total?'':' empty'}" title="${GROUP_NAME[g]}: ${done[g]} terminadas hoy, quedan ${left}"><i style="width:${(p*100).toFixed(1)}%"></i></div>`;}).join('');
  return `${sub?`<div class="mk-pdeck">${esc(sub.name)}</div>`:''}<div class="mk-progress">${bars}</div>`;}
function dayNumbers(){const rs=todayReviews(null),n=rs.length+(cache.remoteDaily?.[todayKey()]||0),ok=rs.filter(r=>r.grade==='good').length;/* Difícil también cuenta como fallo en el % de aciertos (8/12) */let t=0;const ts=rs.map(r=>Number(r.answeredAt)).sort((a,b)=>a-b);for(let i=1;i<ts.length;i++){const g=ts[i]-ts[i-1];if(g<5*60e3)t+=g;}
  const dom=rs.filter(r=>(r.intervalMs||0)>=dominada()*DAY_MS&&r.fromPhase!=='new').length;return {n,ok:rs.length?Math.round(100*ok/rs.length):0,min:Math.round(t/60e3),dom};}
// De lo respondido en otro dispositivo solo llega cuántas son: con eso, el % y los minutos de aquí engañarían (Pedro, 16/12: «357 tarjetas, 11 %, 0 min»).
function daySummaryHTML(){const d=dayNumbers(),fuera=cache.remoteDaily?.[todayKey()]>0;if(!d.n)return '';return `<div class="mk-day-summary"><div><b>${d.n.toLocaleString('es-ES')}</b><span>tarjetas</span></div>${fuera?'':`<div><b>${d.ok} %</b><span>aciertos</span></div><div><b>${d.min}</b><span>min</span></div>`}${d.dom&&!fuera?`<div><b>${d.dom}</b><span>en el tope hoy</span></div>`:''}</div>`;}
// Racha de días de estudio: los días de descanso no la rompen; hoy cuenta en cuanto respondes la primera.
function studyStreak(){const tz=cache.settings.timezone,week=cache.settings.week,days=new Set();for(const d of cache.daily)if((d.responses||0)>0)days.add(d.day);for(const [d,n] of Object.entries(cache.remoteDaily||{}))if(n>0)days.add(d);for(const r of cache.reviews)days.add(localDayKey(Number(r.answeredAt)||0,tz));
  let k=todayKey(),n=0;if(days.has(k))n++;for(let i=0;i<800;i++){k=keyFromDayNumber(dayNumber(k)-1);if(effectiveFactor(k,week)<=0)continue;if(days.has(k))n++;else break;}return n;}
function dayBadgeHTML(){const all=new Set(cache.decks.map(d=>d.id)),c=dueCountsFor(all),done=todayReviews(null).length+(cache.remoteDaily?.[todayKey()]||0),total=done+c.learning+c.review,p=total?done/total:0,streak=studyStreak();
  const R=8,L=2*Math.PI*R;return `<span class="mk-day-badge" title="Hoy: ${done} hechas, quedan ${total-done} rojas y verdes${streak?` · ${streak} días seguidos estudiando`:''}"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="${R}" class="bg"/><circle cx="10" cy="10" r="${R}" class="fg${p>=1&&total?' full':''}${p>0?'':' zero'}" stroke-dasharray="${(p*L).toFixed(2)} ${L.toFixed(2)}" transform="rotate(-90 10 10)"/></svg>${streak?`<span>racha de ${streak} ${streak===1?'día':'días'}</span>`:''}</span>`;}
// Línea finísima bajo cada mazo: parte que ya está en el tope de 16 días.
function masteryLine(d){const ids=new Set([d.id,...collectDesc(d)]),domN=dominada();let tot=0,dom=0;for(const c of cache.cards){if(c.deletedAt||c.suspended||!ids.has(c.deckId))continue;tot++;if(c.phase==='review'&&(c.nominalInterval||0)>=domN)dom++;}
  if(!tot)return '';const p=dom/tot;return `<span class="mk-mastery" title="${Math.round(p*100)} % en el tope de ${dominada()} días (${dom.toLocaleString('es-ES')} de ${tot.toLocaleString('es-ES')})"><i style="width:${(p*100).toFixed(2)}%"></i></span>`;}
if(typeof document!=='undefined'&&!window.__mkRichPaste){window.__mkRichPaste=1;document.addEventListener('paste',e=>{const img=[...(e.clipboardData?.items||[])].find(i=>i.kind==='file'&&/^image\//.test(i.type));const ta=e.target?.closest?.('textarea[data-note-field]');if(ta&&img){e.preventDefault();const file=img.getAsFile(),a=ta.selectionStart,z=ta.selectionEnd;(async()=>{const {name}=await storePastedImage(new Uint8Array(await file.arrayBuffer()),view==='study'?currentCard:editingCard);const tag=`<img src="${name}" alt="">`;ta.setRangeText(tag,a,z,'end');ta.focus();})().catch(showError);return;}const el=e.target?.closest?.('.mk-rich');if(!el)return;if(img){e.preventDefault();const file=img.getAsFile(),sl=getSelection(),rg=sl.rangeCount&&el.contains(sl.getRangeAt(0).startContainer)?sl.getRangeAt(0).cloneRange():null;(async()=>{const {name,blob}=await storePastedImage(new Uint8Array(await file.arrayBuffer()),view==='study'?currentCard:editingCard);const html=`<img src="${URL.createObjectURL(blob)}" data-mk-orig="${esc(name)}" alt="">`;el.focus();const s2=getSelection();if(rg){s2.removeAllRanges();s2.addRange(rg);}if(!document.execCommand('insertHTML',false,html))el.insertAdjacentHTML('beforeend',html);await hydrateRich();})().catch(showError);return;}const t=e.clipboardData?.getData('text/plain');if(t==null)return;e.preventDefault();document.execCommand('insertText',false,t);},true);}
// (3/12) Quitado a petición del usuario el aviso «N hoy · esta tanda de 50 en X min» que salía cada 50 tarjetas.

// ---- Destino de la importación (2/12) ----
function retargetAnalysis(analysis,deckId){if(analysis.decks?.some(d=>d.id===deckId))return;   // es uno de los mazos del propio archivo: se deja como viene
  analysis.cards=analysis.cards.map(c=>({...c,deckId,filteredDeckId:null}));analysis.notes=analysis.notes.map(n=>({...n,deckId,deckIds:[deckId]}));analysis.decks=[];}
