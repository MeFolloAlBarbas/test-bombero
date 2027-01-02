// Lo de la Comunidad de Madrid en Hoy: su día, su Repaso, su desempate y su ranking (salió de index.html el 31/12: lo bajaba también quien prepara el Ayuntamiento).
// Lo que miran otras pantallas, HB (su día) y RKB (su ranking), vive en index.html. w: lo que la web le presta; FS, PID, OPOID, RK y syncNote cambian, por eso se
// leen siempre de w, y run y CDF también se ponen por ahí. Pruebas: tests/navegador/web.mjs, con el servidor de verdad.
export function crear(w){
const {madrid,dow,HOURS,PIDT,invitado,lsSet,lsGet,quitaAviso,diaApi,cbPon,bcmPon,homeBtn,HB,enBcmHoy,app,esq,avisoUnico,plazoHtml,protVentana,bcmTirada,noAbre,apiFetch,canal,DUELOS,dueloClave,pideCuenta,GARANTIA,testCarta,pulsaGoogle,aviso,ponDuelo,SUGERIR,bindPush,parse,proxMs,madridMs,fmtCuenta,notaHtml,escena,cuentaTick,encajarHome,sugerir,hoja,esc,opsVistas,explCorta,pintaVotos,pintaPreg,barajaFija,chu,comIcons,bindIcons,pintaResp,RKB,testApi,RANKING,go,abrePantalla,BMSVG,FLE,caraFallo,tuError,rpBien,notaBtn,monday,tablaRk,cbDatos,fotos,conTope,sinRed,aLaCola,openLinea}=w;
// Hoy de la Comunidad de Madrid (Pedro, 24/12): la portada y la pregunta del Ayuntamiento, con 4 respuestas y sin Chulito. Su día lo lleva entero el servidor
// (servidor/src/hoy-bcm.js) y nada va a S. HB.q: hay una pregunta abierta (HB.el, su pie) y lo que llegue por detrás no la quita.
// Lo último que mandó se guarda («bcm-hoy», 24/12): al abrir se pinta sin esperar a la red. Con preguntas pendientes se espera a saber cuáles se han respondido en
// otro dispositivo (HB.ok), 4 s como mucho, como en el Ayuntamiento (alDia).
// ¿Vale lo que hay? Del mismo día y sin horas abiertas después.
const bcmVale=()=>{const {key,hour}=madrid();return HB.d?.hoy===key&&(dow(key)===0||!HOURS.some(h=>h>HB.hora&&h<=hour))};
const bcmGuarda=()=>{if(PIDT()&&!invitado())lsSet('bcm-hoy',JSON.stringify({pid:HB.pid,hora:HB.hora,d:HB.d}));quitaAviso()};
function bcmCopia(){const yo=PIDT();if(HB.pid!==yo)Object.assign(HB,{d:null,pid:yo,ok:false,t:0});if(HB.d||invitado())return;
  try{const c=JSON.parse(lsGet('bcm-hoy'));if(c.pid!==yo)return;const {key,hour}=madrid(),dom=dow(key)===0;HB.d=c.d;HB.hora=c.hora;
    if(c.d.hoy<key&&(dom||hour<9)){HB.d={hoy:key,ids:dom?[]:HOURS.map(()=>null),banco:[],e:{},x:c.d.x};HB.hora=hour}}catch(e){}}   // día nuevo y nada abierto: la cuenta atrás ya se sabe
// Lo que llega del servidor. Una respuesta dada mientras venía no se pierde.
const bcmTrae=()=>bcmTrae.va||=(async()=>{const {key,hour}=madrid(),yo=HB.pid,d=invitado()?await bcmSuelto(key):await diaApi('?opo=bcm');if(HB.pid!==yo)return;if(!Array.isArray(d.banco)||!Array.isArray(d.ids))throw new Error('No se han podido cargar las preguntas.');
  if(HB.d?.hoy===d.hoy)for(const h in HB.d.e)if(!d.e[h]&&d.ids[h-9]===HB.d.e[h].id){const q=bcmQ(h);d.e[h]=HB.d.e[h];if(q)d.banco=d.banco.map(z=>z.id===q.id?q:z)}
  Object.assign(HB,{d,hora:hour,ok:true,t:Date.now()});bcmGuarda();cbPon(d.carta);bcmPon(d.x)})().finally(()=>{bcmTrae.va=null});
// Al conectar y al volver a la web: sin esperar al resto de la conexión. Desde otra pestaña, Hoy se va trayendo.
function bcmAlDia(){if(w.OPOID!=='bcm'||invitado()||lsGet('bcm-estreno'))return;if(location.hash==='#bcm/ranking')bcmRanking();else if(location.hash==='#bcm/hoy')bcmHoy();else{bcmCopia();bcmTrae().catch(()=>{})}}
const bcmQ=h=>HB.d.banco.find(q=>q.id===HB.d.ids[h-9]),bcmPend=()=>HOURS.filter(h=>bcmQ(h)&&!HB.d.e[h]);
async function bcmHoy(sal){w.run=null;homeBtn.hidden=true;bcmCopia();if(HB.el?.isConnected&&!sal&&enBcmHoy())return;window.scrollTo(0,0);HB.q=false;
  const inv=invitado(),espera=()=>{if(!app.querySelector('.esq[data-k=hoy]'))app.innerHTML=esq('Cargando preguntas…','hoy')};
  // Si no ha cambiado nada, no se repinta.
  const pinta=()=>{const f=JSON.stringify([{...HB.d,x:0},madrid().hour,avisoUnico()]);if(HB.f===f&&HB.vista?.isConnected)return protVentana();bcmPortada();HB.f=f;HB.vista=app.firstElementChild;protVentana();bcmTirada()};
  if(bcmVale()&&(HB.ok||!inv&&!bcmPend().length))pinta();else{espera();if(bcmVale())setTimeout(()=>{if(enBcmHoy()&&!HB.q&&bcmVale()&&app.querySelector('.esq[data-k=hoy]'))pinta()},4000)}
  if(!inv&&!w.FS?.bound){if(w.syncNote)falla('Hoy necesita conexión.');return}   // al terminar de conectar se vuelve a pintar esta pantalla
  if(HB.ok&&bcmVale()&&Date.now()-HB.t<3000)return;
  try{await bcmTrae();if(enBcmHoy()&&!HB.q)pinta()}catch(e){if(enBcmHoy()&&!HB.q)falla(e.message)}
  function falla(t){if(bcmVale())return pinta();noAbre(t,()=>w.FS?.bound||invitado()?bcmHoy():location.reload())}}
// Sin cuenta (Pedro, 24/12): las de bienvenida, como en el Ayuntamiento. Vienen con su solución; lo respondido vive en este navegador («bcm-inv») y pasa a la cuenta que cree.
const bcmInv=()=>{try{return JSON.parse(lsGet('bcm-inv'))||{}}catch(e){return {}}};
async function bcmSuelto(key){const r=await apiFetch('/dia/invitado?opo=bcm',{cache:'no-store'});if(!r.ok)throw new Error('No se han podido cargar las preguntas.');
  const {nuevo}=await r.json(),{dia,resp={}}=bcmInv(),ids=nuevo?.ids||[],e={};if(dia===key)for(const h in resp)if(ids[h-9])e[h]={id:ids[h-9],a:resp[h]};return {hoy:key,ids,banco:nuevo?.banco||[],e,antes:!!dia&&dia<key}}
function bcmApunta(h,q,o){const {hoy}=HB.d,g=bcmInv(),resp=g.dia===hoy?g.resp:{};resp[h]=o;lsSet('bcm-inv',JSON.stringify({dia:hoy,resp}));canal('responde');return {e:{id:q.id,a:o},q:q.votos&&o!==null?{...q,votos:q.votos.map((n,i)=>n+(i===o))}:q}}
// Recién creada la cuenta: lo de hoy se responde en el servidor; lo de otro día no cuenta, y ya no se le repiten. Si algo falla, se intenta al volver a abrir la web.
async function mandaBcm(){if(!w.PID||lsGet('bcm-estreno')!==w.PID)return;const {dia,resp={}}=bcmInv(),hoy=madrid().key;
  try{if(dia&&dia<hoy)await diaApi('/estreno',{opo:'bcm',dia});else for(const h in resp)await diaApi('/responder',{opo:'bcm',dia,hora:+h,o:resp[h]});
    lsSet('bcm-estreno','');lsSet('bcm-inv','');await bcmTrae.va?.catch(()=>{});HB.t=0;if(enBcmHoy()&&!HB.q)bcmHoy()}catch(e){}}
function bcmPortadaInv(){const {key,hour}=madrid(),{e,ids,antes}=HB.d,P=antes?[]:bcmPend(),hs=HOURS.filter(h=>e[h]),du=`<div id="hoyR">${DUELOS[dueloClave()]?.tarjeta()||''}</div>`;HB.q=false;
  if(P.length)return bcmPregunta(P[0]);
  if(!antes&&!hs.length){app.innerHTML=`<div class="start"><p class="iv-t">Las próximas preguntas salen ${hour<9&&dow(key)!==0?'hoy':dow(key)===6?'el lunes':'mañana'} a las 9:00.<br>Mientras, prueba estas:</p><a class="go go2 iv-a" href="#bcm/test">20 preguntas de prueba</a></div>`;return}
  const cl=h=>Dia.resultado(e[h],bcmQ(h)).clase;
  app.innerHTML=`${antes?du:''}<div class="iv">${antes?'':`<p class="iv-n"><b>${hs.filter(h=>cl(h)==='ok').length}</b> de ${hs.length}</p><div class="tiraw"><ol class="tira" style="--n:12" aria-label="Preguntas de hoy">${HOURS.map(h=>`<li class="${e[h]?cl(h):h===HOURS.find(x=>x>hour)?'sig':'fu'}">${e[h]?`<button type="button" data-h="${h}" aria-label="Pregunta de las ${h}:00"><i></i></button>`:'<i></i>'}${h}</li>`).join('')}</ol></div>`}${pideCuenta(antes,hs.length,dow(key))}${GARANTIA}</div>${antes?'':du}<div class="hoy-n">${testCarta()}</div>${plazoHtml()}`;bindPush();
  app.querySelectorAll('.tira [data-h]').forEach(b=>b.onclick=()=>bcmVer(+b.dataset.h));const b=document.getElementById('gIn');b.onclick=()=>pulsaGoogle(b,aviso);if(lsGet(dueloClave()))ponDuelo()}   // solo si ha hecho la demo
function bcmPortada(){if(invitado())return bcmPortadaInv();const {key,hour}=madrid(),{ids,e}=HB.d,P=bcmPend(),n=P.length,du=`<div id="hoyR">${DUELOS[dueloClave()]?.tarjeta()||bcmFila()}</div>`;HB.q=false;
  if(n){app.innerHTML=`<div class="start"><p>Tienes <b>${n} pregunta${n>1?'s':''}</b> pendiente${n>1?'s':''}</p><button class="go go2" id="bGo">Comenzar</button></div>${du}${avisoUnico()}${SUGERIR}`;bindPush();document.getElementById('bGo').onclick=()=>bcmPregunta(P[0])}
  else{const nxt=ids.length?HOURS.find(h=>h>hour):0;w.CDF=nxt?parse(key)+nxt*36e5:proxMs(key,hour,0,dow(key)===0);const r=w.CDF-madridMs();
    app.innerHTML=`<div id="homeW" style="display:flex;flex-direction:column"><div><div class="cd"><p>Próxima pregunta en</p><b id="cdN" class="${r>=36e5?'lg':''}" role="timer">${fmtCuenta(r)}</b></div>${ids.length?`<div class="tiraw"><ol class="tira" style="--n:12" aria-label="Preguntas de hoy">${HOURS.map(h=>{const q=e[h]&&bcmQ(h);
      return `<li class="${q?Dia.resultado(e[h],q).clase:h===nxt?'sig':'fu'}">${q?`<button type="button" data-h="${h}" aria-label="Pregunta de las ${h}:00"><i></i></button>`:'<i></i>'}${h}</li>`}).join('')}</ol></div>`:''}${notaHtml(HB.d.sem,HB.d.sem?.max,true)}<div class="hoy-n"><a class="cambios" href="#bcm/manuales"><b><span data-viaja="t">Temario</span></b><small>Manuales y novedades</small>${escena('temario')}</a>${openLinea(key)}</div>${du}<div id="dsp"></div>${avisoUnico()}${SUGERIR}</div></div>`;
    bindPush();
    app.querySelectorAll('.tira [data-h]').forEach(b=>b.onclick=()=>bcmVer(+b.dataset.h));cuentaTick();encajarHome();bcmDsp()}
  document.getElementById('bSug').onclick=sugerir;ponDuelo()}
function bcmVer(h){const q=bcmQ(h),e=HB.d.e[h],a=e.wa??e.a;hoja(`Pregunta de las ${h}:00`,el=>{el.innerHTML=`<div class="qhead2" style="padding-right:48px"><p class="meta">${h}:00 · ${esc(q.t)}</p>${invitado()?'':bcmBm(q.id)}</div><p class="enun">${esc(q.q)}</p><div style="display:grid;gap:8px;margin-bottom:12px">${opsVistas(q,a,q.o.length)}</div>${a===null?'<p class="note">La dejaste en blanco.</p>':e.wa!=null?'<p class="note">Te salvó el escudo.</p>':''}${explCorta(q,a,true)}`;pintaVotos(el.querySelectorAll('.op.rv'),q.votos)})}
function bcmPregunta(h){const q=bcmQ(h),{hoy}=HB.d,inv=invitado(),van=Object.keys(HB.d.e).length,hay=van+bcmPend().length;HB.q=true;
  pintaPreg(q,barajaFija([0,1,2,3],q.id+'|'+PIDT()),{arriba:inv?`<p class="iv-l">${van?`${van+1} de ${hay}`:`Tienes <b>${hay===1?'1 pregunta':hay+' preguntas'}</b>, sin cuenta`}</p>`:''});
  const nav=HB.el=document.getElementById('nav'),bs=[...app.querySelectorAll('#ops .op,#blank')],sigue=()=>nav.isConnected&&enBcmHoy();
  // Escudo y 50/50, uno por pregunta. Los gasta el servidor.
  const usado=()=>{const g=HB.d.gasto?.[h];if(g?.t==='esc')document.getElementById('avq').innerHTML=chu('Escudo activado','manc');for(const v of g?.x||[])app.querySelector(`#ops .op[data-o="${v}"]`)?.classList.add('tach');return !!g};
  if(!inv&&!usado()){nav.insertAdjacentHTML('afterend',comIcons(['f50','esc']));bindIcons(async t=>{if(bindIcons.va||bs[0].disabled)return;bindIcons.va=1;
    try{const x=await diaApi('/comodin',{opo:'bcm',dia:hoy,hora:h,t});if(HB.d?.hoy===hoy){HB.d.gasto={...HB.d.gasto,[h]:{t:x.t,x:x.x}};HB.d.com=x.com;bcmGuarda();if(sigue()){usado();document.getElementById('cw')?.remove()}}}
    catch(e){aviso(e.estado?e.message:'Sin conexión: inténtalo en un momento')}bindIcons.va=0})}
  bs.forEach(b=>b.onclick=async()=>{const o=b.id?null:+b.dataset.o,envio={opo:'bcm',dia:hoy,hora:h,id:q.id,o};let x;if(bindIcons.va)return;bs.forEach(z=>z.disabled=true);b.classList.add('va');
    try{x=inv?bcmApunta(h,q,o):await conTope(diaApi('/responder',envio))}
    catch(e){b.classList.remove('va');
      // Sin conexión: queda dada, sin su solución, y se manda sola (aLaCola, en index.html).
      if(sinRed(e)){if(HB.d?.hoy===hoy){if(HB.d.e[h])return;HB.d.e[h]={id:q.id,a:o,cola:1};bcmGuarda()}const P=()=>bcmPend();
        aLaCola({k:hoy,h,b:envio},sigue()&&{boton:()=>P().length?'Siguiente pregunta':'Continuar',sigue:()=>P().length?bcmPregunta(P()[0]):bcmPortada(),fin:llegada});return}
      if(!sigue())return;bs.forEach(z=>z.disabled=false);aviso(e.message);if(e.estado===409)bcmHoy(true);return}
    b.classList.remove('va');bcmPone(hoy,h,x);if(!sigue())return;if(x.ya){aviso('Ya la respondiste en otro dispositivo');bcmPortada();return}
    llegada(x);
    function llegada(x){bcmPone(hoy,h,x);const s=x.q,salva=x.e.wa!=null,P=bcmPend();if(!inv)app.querySelector('.qhead2').insertAdjacentHTML('beforeend',bcmBm(q.id));
    pintaResp(s,o,{gris:o===null||salva,texto:salva?'Escudo: 0 netas':o===null?'0 netas':o===s.c?'+1 neta':'−0,33 netas',votos:els=>{pintaVotos(els,s.votos);bcmPon(x.x,app.querySelector('#ops .okc'))},
      boton:P.length?'Siguiente pregunta':inv?'Ver resultado':'Continuar',sigue:()=>P.length?bcmPregunta(P[0]):bcmPortada()})}})}
const bcmPone=(hoy,h,x)=>{if(HB.d?.hoy!==hoy)return;HB.d.e[h]=x.e;HB.d.banco=HB.d.banco.map(z=>z.id===x.q.id?x.q:z);if(x.sem)HB.d.sem=x.sem;bcmGuarda()};
// Lo respondido sin conexión, ya en el servidor (o rechazado: r.no). fin: pinta la solución en la pregunta, que sigue delante; quita: hay que salir de ella.
function bcmLlega({k,h},r,fin,quita){bcmCopia();if(fin)return fin(r);if(!r.no){bcmPone(k,h,r);bcmPon(r.x)}else if(HB.d?.hoy===k&&HB.d.e[h]?.cola){delete HB.d.e[h];bcmGuarda()}
  if(enBcmHoy()&&(quita||!HB.q))bcmHoy(true)}
// Su desempate: la tarjeta de Hoy, si hay empate y está abierto, y la pantalla (desempate-bcm.js).
const bcmFilas=async()=>{if(!RKB.d||Date.now()-RKB.t>=3000){const d=await testApi('/ranking?opo=bcm');RKB.d=d;RKB.t=Date.now();RKB.pid=PIDT()}return RKB.d.filas};
const bcmEmpate=E=>{const m=RANKING.abierto(),g=RANKING.ganador(E.E,m);return '<div class="dspl">'+RANKING.ordenar(E.E,m).map(r=>`<div class="dspr${r.id===w.PID?' yo':''}"><span>${esc(r.n)}</span>${r.des?.fin?`<span>${r.des.pts} pts</span>`:'<span class="pd">Aún no ha jugado</span>'}</div>`).join('')+'</div>'+
  (g?`<div class="dspres ${g.id===w.PID?'ok':'ko'}">${g.id===w.PID?'¡Vas ganando el desempate!':esc(g.n)+' va ganando el desempate'}</div>`:'')};
async function bcmDsp(){const m=RANKING.abierto();if(!m||!w.FS?.bound||invitado())return;let F;try{F=await bcmFilas()}catch(e){return}
  const el=document.getElementById('dsp'),E=Ranking.empatados(F,m,w.PID);if(!el||!E||!enBcmHoy())return;const mia=E.E.find(r=>r.id===w.PID).des;
  el.innerHTML=`<div class="dspc"><h3>Desempate</h3>${bcmEmpate(E)}${mia?.fin?'':`<button class="go" id="bDsp">${mia?'SEGUIR':'JUGAR'}</button>`}</div>`;const b=document.getElementById('bDsp');if(b)b.onclick=()=>go('bcm/desempate');encajarHome()}
async function bcmDesempate(){w.run=null;homeBtn.hidden=true;const sigue=()=>location.hash==='#bcm/desempate';if(app.querySelector('.dsp[data-va]'))return;app.innerHTML=esq('Cargando…');
  if(!w.FS?.bound){if(w.syncNote)app.innerHTML='<p class="empty" role="alert">El desempate necesita conexión.</p>';return}   // al terminar de conectar se vuelve a pintar
  const m=await abrePantalla(()=>import('./desempate-bcm.js?v='+APPV),sigue,'Cargando…','No se ha podido abrir. Comprueba tu conexión.',bcmDesempate);
  if(!m||!sigue()||app.querySelector('.dsp'))return;const mia=RKB.d?.filas.find(f=>f.id===w.PID)?.w[RANKING.abierto()]?.des;
  m.abrir({app,esc,aviso,sigue,empezado:!!mia,api:(r,d)=>diaApi('/desempate'+r,{opo:'bcm',...d}),salir:()=>go('bcm/hoy'),resultado:async()=>{RKB.t=0;const E=Ranking.empatados(await bcmFilas(),RANKING.abierto(),w.PID);return E?bcmEmpate(E):''}})}
// Su Repaso: solo lo que guarda cada uno. Las erratas, los parecidos y las normas son del temario del Ayuntamiento.
const BR={d:null,pid:''},bcmBm=id=>`<button type="button" class="bm${HB.d?.guard?.[id]?' on':''}" data-bmb="${id}" aria-label="Guardar pregunta">${HB.d?.guard?.[id]?'<span>Guardada</span>':''}${BMSVG}</button>`;
async function bcmGuardaQ(id,si){const x=await diaApi('/guardar',{opo:'bcm',id,si});if(HB.d){HB.d.guard=x.guard;bcmGuarda()}BR.d=null;
  document.querySelectorAll(`[data-bmb="${id}"]`).forEach(b=>{b.classList.toggle('on',si);b.innerHTML=(si?'<span>Guardada</span>':'')+BMSVG})}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-bmb]');if(!b||b.disabled)return;const id=+b.dataset.bmb,va=async si=>{b.disabled=true;try{await bcmGuardaQ(id,si);aviso(si?'Guardada en Repaso':'Quitada de Guardadas');if(location.hash==='#bcm/repaso')bcmRepaso()}catch(x){aviso(x.estado?x.message:'Sin conexión: inténtalo en un momento')}b.disabled=false};
  if(HB.d?.guard?.[id])return va(false);
  if(DUELOS[dueloClave()]?.gratis()&&Object.values(HB.d?.guard||{}).some(t=>new Date(t).toLocaleDateString('sv',{timeZone:'Europe/Madrid'})===madrid().key))return aviso('Hoy ya has guardado una. Mañana podrás guardar otra.');
  va(true)});
const bcmFila=()=>{const n=Object.keys(HB.d?.guard||{}).length;return `<div class="hoy-l"><a href="#bcm/repaso"><span>Repaso<small>Las preguntas que guardas</small></span><small>${n||''}</small>${FLE}</a></div>`};
async function bcmRepaso(){w.run=null;homeBtn.hidden=true;const aqui=()=>location.hash==='#bcm/repaso';if(BR.pid!==PIDT()){BR.d=null;BR.pid=PIDT()}
  const cab=`<a class="rp-vu" href="#bcm/hoy">${FLE.replace('m9 18 6-6-6-6','m15 18-6-6 6-6')}Hoy</a><h2 class="sr">Repaso</h2>`,pinta=()=>{const G=new Map();for(const x of BR.d)G.has(x.q.t)?G.get(x.q.t).push(x):G.set(x.q.t,[x]);
    app.innerHTML=`<div class="rp">${cab}${[...G].sort((a,b)=>parseInt(a[0])-parseInt(b[0])).map(([t,X])=>`<details class="rp-t" open><summary>${esc(t)}<small>${X.length}</small>${FLE.replace('m9 18 6-6-6-6','m6 9 6 6 6-6')}</summary>${X.map(({q,a})=>`<details class="rp-i"><summary><span>${caraFallo({q,tu:a})}</span></summary><div class="rp-c">${a!==null&&a!==q.c?tuError(q,a):''}${rpBien(esc(q.o[q.c]))}${explCorta(q,q.c)}<div class="rp-a"><button type="button" data-bmb="${q.id}">Quitar de Guardadas</button>${notaBtn(q)}</div></div></details>`).join('')}</details>`).join('')||'<p class="rp-m">Aquí irán las preguntas que guardes con el marcador, al responderlas.</p>'}</div>`};
  if(BR.d)pinta();else{window.scrollTo(0,0);app.innerHTML=esq('Cargando…')}if(!w.FS?.bound)return;
  try{const d=await diaApi('/guardadas?opo=bcm');if(!aqui())return;const igual=JSON.stringify(d.guardadas)===JSON.stringify(BR.d);BR.d=d.guardadas;if(!igual)pinta()}
  catch(e){if(aqui()&&!BR.d){app.innerHTML=`<div class="rp">${cab}<p class="empty" role="alert">${esc(e.message)}</p></div>`}}}
// Ranking de la Comunidad de Madrid (23/12): el suyo, con lo que hace cada uno en su Hoy y en su Test esta semana. Lo suma el servidor; aquí solo se ordena y se pinta.
// Como en el del Ayuntamiento, se pinta al momento con lo último que se vio («bcm-rk») y se pone al día al llegar.
async function bcmRanking(){w.run=null;homeBtn.hidden=true;if(!RKB.el?.isConnected){window.scrollTo(0,0);RKB.vista=0}const yo=PIDT();if(RKB.pid!==yo){Object.assign(RKB,{d:null,pid:yo,t:0});try{const c=JSON.parse(lsGet('bcm-rk'));if(c.pid===yo)RKB.d=c.d}catch(e){}}
  if(RKB.d&&RKB.d.sem!==monday(madrid().key))RKB.d=null;   // la de la semana pasada no se enseña
  const aqui=()=>location.hash==='#bcm/ranking'&&RKB.pid===PIDT(),pinta=()=>{if(!aqui())return;const {sem,filas}=RKB.d,{corona,rayas}=RANKING.victorias(filas),F=new Map(filas.map(f=>[f.id,f])),x=id=>F.get(id)?.x||0;
    tablaRk(RKB,{filas:RANKING.filas(filas,sem),docs:[...filas,...w.RK.docs],yo,corona,rayas,vacio:'Todavía nadie ha respondido esta semana.',carta:id=>F.get(id)?.c,nivel:id=>Cartas.nivel(x(id)).n,abre:(id,n)=>({p:F.get(id).c,id,n,da:cbDatos(x(id),rayas.get(id)||0)}),
      pie:'<p class="note" style="text-align:center;margin-top:16px">Cuenta lo que haces en Hoy y en Test. Repetir una pregunta que ya acertaste no suma hasta pasados 21 días.</p>'});RKB.el=app.firstElementChild};RKB.pinta=pinta;
  if(RKB.d)pinta();else app.innerHTML=esq('Cargando ranking…','rk');
  if(!w.FS?.bound){if(w.syncNote&&!RKB.d)falla('El ranking necesita conexión con la base de datos.');return}   // al terminar de conectar se vuelve a pintar esta pantalla
  if(RKB.d&&Date.now()-RKB.t<3000)return;   // recién traído al conectar
  try{const d=await testApi('/ranking?opo=bcm');if(RKB.pid!==PIDT())return;RKB.d=d;RKB.t=Date.now();lsSet('bcm-rk',JSON.stringify({pid:RKB.pid,d}));bcmPon(RKB.d.filas.find(f=>f.id===w.PID)?.x);pinta();fotos().then(pinta)}catch(e){if(aqui()&&!RKB.d)falla(e.message)}
  function falla(t){noAbre(t,()=>w.FS?.bound?bcmRanking():location.reload())}}
return {hoy:bcmHoy,ranking:bcmRanking,desempate:bcmDesempate,repaso:bcmRepaso,alDia:bcmAlDia,estreno:mandaBcm,vale:bcmVale,guarda:bcmGuarda,fila:bcmFila,llega:bcmLlega};
}
