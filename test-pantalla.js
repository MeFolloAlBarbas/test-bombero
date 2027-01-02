// Pestaña Test (17/12/2026): simulacro de 90, preguntas por temas y rápidas. Qué preguntas tocan y cuánto puntúan lo decide el servidor
// (servidor/src/test.js) con las reglas de test-reglas.js; aquí se elige, se responde y se repasa.
// La tanda abierta vive en este navegador y se guarda en cada respuesta; si al acabar no hay conexión, queda en cola y se envía después.
import {crearCola} from './cola.js?v=1';
import {entreVentanas} from './ventanas.js?v=1';
import * as Tanda from './tanda.js?v=1';
import {EXAMENES,CUANTAS,CUANTAS_RAP,CUANTAS_DEMO,corregir,flojos} from './test-reglas.js?v=1';

const L='ABCD',ic=(d,w=24)=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IZ=ic('<path d="m15 5-7 7 7 7"/>'),DE=ic('<path d="m9 5 7 7-7 7"/>'),X=ic('<path d="M6 6l12 12M18 6 6 18"/>'),OK=ic('<path d="m5 12 5 5 9-10"/>',16),CH=ic('<path d="m9 6 6 6-6 6"/>',18),FL=ic('<path d="M6 21V4h12l-2.5 4L18 12H6"/>'),MP=ic('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',20);
const PA=ic('<path d="M9 5v14M15 5v14"/>',22),CA=ic('<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',18);
const MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],fecha=d=>`${+d.slice(8)} ${MES[d.slice(5,7)-1]}`;
const nota=x=>x.toFixed(2).replace('.',','),reloj=s=>`${Math.floor(s/3600)}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
const tri=(a,k,b)=>`<div class="tt-tri" aria-hidden="true">${[[a,'--okl'],[k,'--kol'],[b,'--line']].map(([v,c])=>v?`<i style="--v:${v};--c:var(${c})"></i>`:'').join('')}</div>`;
const notaDe=x=>Math.max(0,(x.ok-x.ko/3)*10/x.n);
// Cifra grande. Con gira, los números ruedan hasta su sitio (solo al abrir Test).
const cifra=(t,gira)=>`<b class="tt-num${gira?' gira':''}"><span class="sr">${t}</span>${[...t].map(c=>c===','?'<span aria-hidden="true">,</span>':`<span aria-hidden="true" style="--d:${c}"><i></i></span>`).join('')}</b>`;
// La línea de los simulacros, del más antiguo al último. La altura abarca al menos 3 puntos, para no exagerar los cambios pequeños.
function linea(A){const V=A.map(notaDe),lo=Math.min(...V),hi=Math.max(...V),al=Math.max(3,hi-lo),y=v=>100-((v-(lo+hi-al)/2)/al)*100,x=i=>i*100/(V.length-1);
  return `<div class="tt-li" role="img" aria-label="Tus simulacros: ${A.map((a,i)=>`${fecha(a.dia)}, ${nota(V[i])}`).join('; ')}"><div aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${V.map((v,i)=>x(i)+','+y(v)).join(' ')}" vector-effect="non-scaling-stroke"/></svg>${V.map((v,i)=>`<i style="left:${x(i)}%;top:${y(v)}%">${i<V.length-1?`<b>${nota(v)}</b>`:''}</i><span style="left:${x(i)}%">${fecha(A[i].dia)}</span>`).join('')}</div></div>`}
// Los siete bloques. F: [[bloque, texto, tanto por ciento de la barra o null, cifra]]
const bloques=(F,c='')=>`<ul class="tt-bl ${c}">${F.map(([g,t,v,c])=>`<li${v===null?' class="sin"':''}>${g}${t?`<span>${t}</span>`:''}${v===null?'':`<i style="--v:${v}%"></i><b>${c}</b>`}</li>`).join('')}</ul>`;

// Psicotécnico: lo que se aprende de cada tipo. En cada pregunta, `ej` pone el ejemplo de esa (Pedro, 23/12: «ayuda entenderlo si puedes ver a lo que se refiere»).
const TRUCO={
  'Cubo desplegado':['Busca las caras enfrentadas: en línea recta, sáltate una; en una Z, las dos puntas. Si una opción enseña las dos a la vez, fuera','Coge una cara con dirección, como una flecha o una letra, y mira hacia qué cara queda al plegar. Las caras que van seguidas en fila comparten la de arriba y la de abajo','No pliegues el cubo entero de cabeza: ve descartando hasta que quede una'],
  'Serie de figuras':['Sigue un solo elemento y olvida el resto: ¿cuánto salta cada vez y hacia dónde?','Tacha las opciones que ya no cumplen y pasa al siguiente elemento','Si no ves la regla, compara la 1.ª con la 3.ª y la 2.ª con la 4.ª: puede ir alternando'],
  'Comparar cuadros':['Ve fila a fila y no vuelvas atrás','Lee cada casilla en el mismo orden en los dos cuadros','Apunta una raya por cada cambio. No lleves la cuenta de cabeza'],
  'Contar símbolos':['Decide antes qué vale y qué no','Mira solo esa parte de la casilla, no la leas entera','Cuenta por filas, apunta cada una y suma al final'],
  'Deducir de un texto':['Haz una línea por cada cosa que se compara','Coloca primero lo fijo, el primero o el último, y encaja el resto','Responde mirando tus líneas, sin volver al texto'],
  'Piezas giradas':['Elige una parte que destaque y búscala en cada opción','Desde ahí, recorre la pieza: «3 rectos, gira a la derecha, sube uno». Si el recorrido cambia, es esa','Si todas parecen iguales, busca la que está como en un espejo: gira al lado contrario']};
const en=(r,a)=>[(180+r*Math.sin(a)).toFixed(1),(125-r*Math.cos(a)).toFixed(1)];
// h: lo que pone index.html → app, api(ruta,datos), leer(), guardar(x), esc, desc(clave,texto,botón,letra), tachada(clave), tachar(clave), expl(q), duelo() (duelo-pantalla.js, cuando está), img(q), premia(tanda,x,desde), aviso(t), sinAcceso(),
//   lateral(apartado) (lo marca en el menú del ordenador), acceso() (si tiene Test; si no, ve la demo), pagar(producto) (abre la suscripción ahí mismo)
export function crear(h){
  const {BLOQUES,TEMAS,PREGUNTAS,MINUTOS,opciones}=EXAMENES[h.opo||'madrid'],RUTA=h.ruta||'#test',PS=h.opo==='psi',APS=[['tema','Por temas'],['sim','Simulacro'],h.opo?['psi','Psicotécnico']:['rap','Rápidas']];   // h.opo: 'bcm', la Comunidad de Madrid; 'psi', su psicotécnico, que es otra pantalla (h.otra)
  // Psicotécnico: las opciones están dibujadas con su letra, así que no se barajan.
  const baraja=()=>PS?[0,1,2,3]:[...Array(opciones).keys()].sort(()=>Math.random()-.5);
  // Selector de temas (Pedro, 23/12): un anillo con un tramo igual por bloque. k: pista, f: lo elegido, z: zona que se toca.
  const GR=Object.entries(BLOQUES).map(([g,T])=>[g,Object.keys(T)]);
  const ANILLO=`<svg class="tt-an" viewBox="0 0 360 250" role="group" aria-label="Bloques">${GR.map(([g],i)=>{const w=2*Math.PI/GR.length,m=i*w,d=`d="M${en(94,m-w/2+.075)}A94 94 0 0 1 ${en(94,m+w/2-.075)}"`,[x,y]=en(105,m),[a,b]=en(74,m);
    return `<g role="button" tabindex="0" data-g="${g}"><path class="k" ${d}/><path class="f" pathLength="100" ${d}/><path class="z" ${d}/><text x="${x}" y="${(+y+4-6*Math.cos(m)).toFixed(1)}" text-anchor="${!i?'middle':m<Math.PI?'start':'end'}">${g}</text><text class="p" x="${a}" y="${+b+4}" text-anchor="middle"></text></g>`}).join('')}</svg>`;
  const {app,esc}=h,$=s=>app.querySelector(s),$$=s=>[...app.querySelectorAll(s)],ancho=()=>matchMedia('(min-width:1180px)').matches;
  // M: lo que se guarda → {sim, tema: tandas a medias · envios: lo acabado sin enviar, tandas {id, a} y Rápidas {v} · d: última respuesta del servidor · aj: ajustes elegidos · que: en vez de la última nota, qué es un simulacro}
  // Se entra por «Por temas» (Pedro, 23/12): sin acceso, el simulacro sale bloqueado. Con uno a medias, por el simulacro.
  let M={envios:[],aj:{modo:'practica',n:20},...h.leer()},vista='portada',gira=true,ap=M.sim&&h.acceso()?'sim':'tema',R=null,ocup=false,pausada=false;const {contestadas}=Tanda,crono=Tanda.crearReloj();
  // Temas elegidos. MO: 0 todos, 1 los tres bloques más flojos, 2 los de SEL. VE: el bloque que enseña sus temas.
  const SEL=new Set();let MO=0,VE=null,ELI=false;   // ELI: ya ha tocado Empezar en Por temas y elige cómo hacerlo
  // Simulacros empezados cuando el reloj podía seguir corriendo al salir (17/12/2026): les queda el tiempo que les quede ahora.
  if(M.sim?.reloj==='examen')M.sim={...M.sim,s:Math.max(0,(M.sim.fin-Date.now())/1000),reloj:'pausa'};
  let vio='';const firma=()=>JSON.stringify([M.aj,M.que,...[M.sim,M.tema].map(t=>t&&[t.id,t.i,t.a,t.dud])]);   // lo que se ve; sin el reloj, que cambia solo
  const aqui=()=>location.hash===RUTA,guarda=entreVentanas({M,crudo:h.crudo,escribe:h.guardar,listas:['envios'],cambia(){
    if(vista==='resp'&&!R.demo&&M[R.tipo]!==R){crono.para();deja();if(aqui()){portada();h.aviso('Este test se ha acabado o descartado en otra ventana')}return}
    if(!aqui()||ocup||document.querySelector('dialog[open]')||vio===(vio=firma()))return;const y=scrollY;if(vista==='resp')pregunta(true);else if(vista==='portada'){portada();scrollTo(0,y)}}});

  // ----- Reloj: solo cuenta con el simulacro abierto, a la vista y sin pausar.
  const queda=crono.queda,para=()=>{if(crono.para())guarda()},anda=()=>{if(!pausada&&vista==='resp'&&!document.hidden)crono.anda(R)};
  setInterval(()=>{const r=M.sim;if(!r||!aqui())return;const q=queda(r),dentro=vista==='resp'&&R===r,e=dentro?$('#ttRj'):$('#ttQ');
    if(e){e.textContent=reloj(q);e.classList.toggle('poco',q<300)}
    if(!q&&(dentro||vista==='portada')){R=r;entrega();h.aviso('Se ha acabado el tiempo')}},500);
  // Cada 20 s se guarda el reloj: si el navegador se cierra de golpe, no se regala ni se pierde tiempo.
  setInterval(()=>{if(crono.tic())guarda()},20000);
  document.addEventListener('visibilitychange',()=>document.hidden?para():anda());addEventListener('pagehide',para);
  // Si lo que hay ya en pantalla es el duelo, la pantalla completa es suya.
  function deja(){ELI=false;if(RP){apunta();clearTimeout(RP.t);RP=null}para();pausada=false;cuerpo(!!$('.du')&&document.body.classList.contains('tt-r'),false);document.querySelectorAll('dialog.tt-d,dialog.tg').forEach(d=>d.remove());if(vista!=='portada'){vista='portada';R=null}}
  addEventListener('hashchange',()=>{if(!aqui())deja()});

  function ventana(html,titulo){const d=document.createElement('dialog');d.className='tt-d';d.dataset.noswipe='';if(titulo)d.setAttribute('aria-label',titulo);d.innerHTML=html;d.onclick=e=>{if(e.target===d)d.close()};d.onclose=()=>setTimeout(()=>d.remove(),220);document.body.append(d);d.showModal();return d}
  // Al responder, el menú lateral recoge los apartados de Test; al acabar, los vuelve a abrir (mueveLateral, en index.html).
  function cuerpo(r,f){const L=document.body.classList,pon=()=>{L.toggle('tt-r',r);L.toggle('tt-f',f)};L.contains('tt-r')!==r&&window.mueveLateral?window.mueveLateral(pon):pon()}
  let vieja='portada';   // la pantalla anterior: al pasar a otra se funde, sin moverse (en el móvil hay botones fijos abajo)
  const raiz=(html,c='')=>{app.innerHTML=`<div class="tt ${c}" data-test ${c.includes('re')?'data-noswipe':''}>${html}</div>`;cuerpo(vista==='resp',vista==='fin');if(vista!==vieja)window.entra?.($('.tt'));vieja=vista};
  // Entre Por temas, Simulacro y Rápidas, la raya se desliza y el contenido entra por su lado.
  function pasaAp(de){const i=k=>APS.findIndex(a=>a[0]===k),d=i(ap)-i(de);if(!d)return;window.desliza?.($(`[data-ap=${de}]`),$(`[data-ap=${ap}]`),'::after');for(const x of $$('.tt>:not(.seg,.sr)'))window.entra?.(x,d>0?28:-28)}
  const nombre=r=>r.tipo==='sim'?PS?'Psicotécnico':'Simulacro':r.temas.length===1?r.temas[0]:r.temas.length===TEMAS.length?'Todos los temas':r.temas.length+' temas';

  // ----- Portada
  const medias=r=>{const sim=r.tipo==='sim',n=contestadas(r),F=Object.entries(BLOQUES).map(([g,T])=>{const l=r.qs.map((q,i)=>q.t in T?i:-1).filter(i=>i>=0),v=l.filter(i=>r.a[i]!==null).length;return [g,l.length,v]}).filter(f=>f[1]);
    return `<section class="tt-hr"><div>${cifra(String(n),gira)}<p class="tt-su">de ${r.qs.length} contestadas${sim?`, quedan <b id="ttQ">${reloj(queda(r))}</b>`:''}</p>${sim?'':`<p class="tt-su">${esc(nombre(r))}</p>`}</div><div class="tt-co"><button type="button" class="btn" id="ttSigue">Seguir</button><button type="button" class="btn sec" id="ttTira">Descartar</button></div></section>${bloques(F.map(([g,n,v])=>[g,`${n} ${n===1?'pregunta':'preguntas'}`,v*100/n,v+'/'+n]))}`};
  // Los fallos de hoy (el duelo), en una línea: en grande solo salen en Hoy.
  const ponFallos=()=>{const e=$('#ttFa'),n=h.duelo?.()?.pendientes()||0;if(!e)return;e.hidden=!n;e.innerHTML=`<b>${n}</b>${n===1?'fallo':'fallos'} por aclarar${CH}`};
  const pct=(T,D=al())=>{let ok=0,n=0;for(const t of T){const x=D?.[t];if(x){ok+=x[0];n+=x[1]}}return n?Math.round(ok*100/n):null};
  const datos=()=>ap==='rap'?M.d?.rap:al(),elegidos=()=>{const F=MO===1?flojos(datos(),BLOQUES):null;return MO===0?TEMAS:TEMAS.filter(t=>F?F.some(g=>t in BLOQUES[g]):SEL.has(t))};
  const brillo=T=>{const d=Math.min(...T.map(t=>M.d?.banco?.[t]?.[1]??99));return d<=3?'':d<=7?.7:.45};
  // Aciertos de los últimos 30 días; un bloque con menos de 20 respuestas en ese tiempo sigue con todo lo contestado.
  function al(){const todo=M.d?.temas,mes=M.d?.mes;if(!mes)return todo;const d={};for(const [,T] of GR){const S=T.reduce((n,t)=>n+(mes[t]?.[1]||0),0)>=20?mes:todo;for(const t of T)d[t]=S?.[t]}return d}
  const porBloques=()=>GR.map(([,T])=>pct(T));
  // Al acabar, los arcos de lo que se ha trabajado: salen como estaban y se mueven a como quedan cuando contesta el servidor.
  function premio(r){if(r.demo||PS||!r.antes)return '';const D=r.desp||r.antes;
    return `<svg class="tt-an tt-pr" viewBox="-26 0 412 250" role="img" aria-label="Tus bloques">${GR.map(([g,T],i)=>{const w=2*Math.PI/GR.length,m=i*w,d=`d="M${en(94,m-w/2+.075)}A94 94 0 0 1 ${en(94,m+w/2-.075)}"`,[x,y]=en(105,m),toca=r.qs.some((q,k)=>T.includes(q.t)&&r.a[k]!=null),a=r.antes[i],b=D[i],n=b!=null&&a!=null?b-a:0;
      return `<g class="${toca?'si':''}"><path class="k" ${d}/><path class="f" pathLength="100" style="stroke-dasharray:${Math.max(b||0,3)} 200" ${d}/>${toca?`<text x="${x}" y="${(+y+4-6*Math.cos(m)).toFixed(1)}" text-anchor="${!i?'middle':m<Math.PI?'start':'end'}">${g}${n?`<tspan class="${n>0?'mas':''}"> ${n>0?'+':'−'}${Math.abs(n)} %</tspan>`:''}</text>`:''}</g>`}).join('')}</svg>`}
  function enciende(r){if(!r.antes||r.desp)return;r.desp=porBloques();if(vista!=='fin'||R!==r||!aqui())return;
    $$('.tt-pr g').forEach((g,i)=>{g.querySelector('.f').style.strokeDasharray=`${Math.max(r.desp[i]||0,3)} 200`});
    const t=document.createElement('template');t.innerHTML=premio(r);const N=[...t.content.firstChild.children];$$('.tt-pr g').forEach((g,i)=>{const x=N[i].querySelector('text');if(x)g.querySelector('text').replaceWith(x)})}
  // Pone el anillo, los temas y lo elegido (solo para lectores de pantalla: ya se ve en el anillo) al día sin rehacer la portada, para que los tramos se muevan.
  function ponTemas(){const rap=ap==='rap',D=datos(),E=elegidos(),S=new Set(E),cu=T=>T.filter(t=>S.has(t)).length,demo=!h.acceso(),N=demo?[CUANTAS_DEMO(E.length,rap)]:rap?CUANTAS_RAP:CUANTAS(E.length),k=demo?'nd':rap?'nr':'n';if(!N.includes(M.aj[k]))M.aj[k]=demo?N[0]:rap?25:20;
    $$('[data-mo]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.mo===MO));
    // Círculo vivo (Pedro, 1/1): cada arco se llena con los aciertos del bloque y se apaga si se deja. Nunca dice cuánto falta.
    const vivo=!demo&&pct(TEMAS,D)!==null;
    $$('.tt-an g').forEach((e,i)=>{const [g,T]=GR[i],c=cu(T),p=vivo||MO===1?pct(T,D):null,f=e.querySelector('.f'),v=vivo&&(!c||c===T.length);e.setAttribute('aria-pressed',c===T.length?'true':c?'mixed':'false');e.setAttribute('aria-label',g+(p===null?'':`, ${p} % de aciertos`));
      e.classList.toggle('no',!c&&p===null&&!vivo);if(v&&!f.style.strokeDasharray){f.style.strokeDasharray='0 200';f.getBoundingClientRect()}
      f.style.strokeDasharray=`${v?Math.max(pct(T,D)||0,3):p??(c?c*100/T.length:100)} 200`;f.style.opacity=v?brillo(T):'';e.querySelector('.p').textContent=p===null?'':p+' %'});
    const ce=$('.tt-ce>div');if(ce.dataset.n!==N+''){ce.dataset.n=N+'';ce.innerHTML=N.map(n=>`<button type="button" data-n="${n}">${n}</button>`).join('');ce.querySelectorAll('button').forEach(b=>b.onclick=()=>{M.aj[k]=+b.dataset.n;guarda();ponTemas()})}
    ce.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===M.aj[k]));
    const tm=$('.tt-tm'),V=GR.find(([g])=>g===VE);if((tm.dataset.g||'')!==(VE||'')){tm.dataset.g=VE||'';tm.setAttribute('aria-label',VE?'Temas de '+VE:'Temas');tm.innerHTML=V?V[1].map(t=>{const p=pct([t],D);return `<button type="button" data-t="${t}">${t}${p===null?'':`<small>${p} %</small>`}</button>`}).join(''):'';
      tm.querySelectorAll('button').forEach(b=>b.onclick=()=>{const t=b.dataset.t,T=V[1];if(T.every(x=>SEL.has(x))&&T.length>1){T.forEach(x=>SEL.delete(x));SEL.add(t)}else{SEL.has(t)?SEL.delete(t):SEL.add(t);if(!T.some(x=>SEL.has(x)))T.forEach(x=>SEL.add(x))}ponTemas()})}
    tm.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',S.has(b.dataset.t)));
    const A=GR.filter(([,T])=>cu(T)),ent=A.every(([,T])=>cu(T)===T.length);
    $('.tt-tb span').innerHTML=(MO===0?'Todos los temas':MO===1?'Tus tres más flojos':E.length===1?esc(E[0]):!ent?E.length+' temas':A.length<3?A.map(x=>x[0]).join(' y ').replace(' y I',' e I'):A.length+' bloques')}
  function modo(m){if(m===1&&!flojos(datos(),BLOQUES))return h.aviso('Aún faltan respuestas para saberlo: al menos 20 en cuatro bloques.');MO=m;VE=null;SEL.clear();ponTemas()}
  // El primer toque deja solo ese bloque; los siguientes suman. En uno ya elegido, primero enseña sus temas y después lo quita.
  function toca(g){const T=GR.find(x=>x[0]===g)[1],con=()=>GR.filter(([,T])=>T.some(t=>SEL.has(t))),hay=MO===2&&T.some(t=>SEL.has(t));if(MO!==2){SEL.clear();MO=2}
    if(hay&&VE===g){T.forEach(t=>SEL.delete(t));VE=con().pop()?.[0]||null}else{if(!hay)T.forEach(t=>SEL.add(t));VE=g}
    if(!SEL.size||SEL.size===TEMAS.length)modo(0);else ponTemas()}
  // Lo que cae en el examen, por bloques, con tu porcentaje de aciertos.
  // «19 de 90»: lo que cae de cada bloque en el examen (Pedro, 18/12: «no se explica sola»).
  // Cuánto llevas de un bloque, solo al tocar su fila y sin total: un «de 175» es una meta que se acaba, y al acabarla se deja de pagar (Pedro, 1/1).
  // Al tocar un porcentaje, o pasar el ratón, el centro del círculo dice qué es.
  function queEs(){const ce=$('.tt-ce');let t;const quita=()=>{clearTimeout(t);ce.classList.remove('dice')};
    $$('.tt-an .p').forEach(p=>{const di=()=>{if(!p.textContent)return false;clearTimeout(t);ce.dataset.dice=`${p.textContent} de aciertos\nen ${p.parentNode.dataset.g}`;ce.classList.add('dice');return true};
      p.onpointerenter=e=>{if(e.pointerType==='mouse')di()};p.onpointerleave=e=>{if(e.pointerType==='mouse')quita()};
      p.onclick=e=>{if(!di())return;e.stopPropagation();if(e.pointerType!=='mouse')t=setTimeout(quita,2500)}})}
  const porTema=()=>$$('.tt-ex li').forEach((li,i)=>{const n=Object.keys(Object.values(BLOQUES)[i]).reduce((s,t)=>s+(M.d?.banco?.[t]?.[0]||0),0);if(!n)return;li.setAttribute('role','button');li.tabIndex=0;li.setAttribute('aria-expanded','false');
    li.onclick=()=>{const ya=li.querySelector('small');$$('.tt-ex li small').forEach(x=>{x.closest('li').setAttribute('aria-expanded','false');x.closest('em').replaceWith(x.closest('em').firstChild)});if(ya)return;
      li.firstChild.replaceWith(Object.assign(document.createElement('em'),{innerHTML:`${li.firstChild.textContent}<small>Llevas ${n.toLocaleString('es-ES')} ${n===1?'pregunta':'preguntas'}</small>`}));li.setAttribute('aria-expanded','true')};
    li.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();li.click()}}});
  const examen=()=>`<h3 class="tt-h tt-exh">${pct(TEMAS)===null?'Lo que cae en el examen':'Por bloques<span>Tus aciertos</span>'}</h3>`+bloques(Object.entries(BLOQUES).map(([g,T])=>{const p=pct(Object.keys(T));return [g,pct(TEMAS)===null?Object.values(T).reduce((a,x)=>a+x)+' de '+PREGUNTAS:'',pct(TEMAS)===null?null:p||0,p===null?'–':p+' %']}),'tt-ex');
  // Sin simulacros hechos, en el sitio de la nota va lo que es un simulacro.
  // Con simulacros hechos, al tocar la nota sale qué es un simulacro, y al revés (Pedro, 23/12). Se recuerda lo elegido (M.que; Pedro, 24/12).
  function ultima(A){const u=A[A.length-1],p=A[A.length-2],es=`<span class="tt-no">${PREGUNTAS} preguntas<br>${MINUTOS} minutos</span><span class="tt-su">Cada fallo resta 0,33</span>`;if(!u)return `<h3 class="tt-no">${PREGUNTAS} preguntas<br>${MINUTOS} minutos</h3><p class="tt-su">Cada fallo resta 0,33</p>`;
    const d=p?Math.round(notaDe(u)*100)-Math.round(notaDe(p)*100):0,q=p&&(p.dia===u.dia?'el anterior':'el '+fecha(p.dia));
    return `<button type="button" class="tt-al" id="ttAl" title="${M.que?'Ver tu última nota':'Ver cómo es el simulacro'}"><span ${M.que?'':'hidden'}>${es}</span><span ${M.que?'hidden':''}>${cifra(nota(notaDe(u)),gira)}<span class="tt-su">${!p?fecha(u.dia):d?`<b${d>0?' class="mas"':''}>${nota(Math.abs(d)/100)} ${d>0?'más':'menos'}</b> que ${q}`:'Igual que '+q}</span></span></button>`}
  // Repasar el último simulacro. shortcut: solo se guarda en este aparato; para verlo en otro haría falta guardar las respuestas en el servidor.
  const repasa=A=>{const u=A[A.length-1],U=M.ult;if(!u||!U)return '';const c=corregir(U.a,U.qs.map(q=>q.c));return c.ok===u.ok&&c.ko===u.ko?'<button type="button" class="btn sec" id="ttRep">Repasar el último</button>':''};
  // ----- Demo (Pedro, 23/12), para quien aún no tiene Test: las tres pestañas de verdad. El simulacro se ve entero y cerrado; Por temas y Rápidas, con los
  // temas que elija y pocas preguntas (CUANTAS_DEMO), que no cuentan para nada. El acceso al pago se ve siempre debajo; al acabar una o
  // salir a medias, en grande (Pedro, 22/12: «no solo si terminan la demo, también si salen a la mitad»).
  const PRECIO='7,90';
  const pago=grande=>grande?`<section class="tt-pg"><h3>Sigue con la Plataforma de Test</h3><p>${h.opo?'Simulacros de 140 preguntas como el examen, el psicotécnico':`Simulacros de ${PREGUNTAS} preguntas como el examen`} y todas las preguntas por temas, con su explicación.</p><p class="tt-pgp"><b>${PRECIO}&nbsp;€</b> al mes · IVA incluido · Baja cuando quieras</p><button type="button" class="btn" data-paga>Ver planes</button></section>`
    :`<button type="button" class="tt-pga" data-paga><span>${window.susAbierta?.()?`Plataforma de Test<small>${h.opo?'Simulacros de 140, psicotécnico y todas las preguntas':`Simulacros de ${PREGUNTAS} y todas las preguntas por temas`}</small>`:'Plataforma de Test<small>A la venta el 1 de enero</small>'}</span><b>${PRECIO}&nbsp;€/mes</b>${CH}</button>`;
  const conPago=()=>$$('[data-paga]').forEach(b=>b.onclick=()=>h.pagar('test'));
  const seg=ap=>`<div class="seg" role="group" aria-label="Test">${APS.map(([k,t])=>`<button type="button" data-ap="${k}" class="${ap===k?'on':''}" aria-pressed="${ap===k}">${t}</button>`).join('')}</div>`;
  const cambia=k=>{if((k==='psi')!==PS)return h.otra(k);if(PS)return;const de=ap;deja();ap=k;portada();scrollTo(0,0);pasaAp(de)};
  const alumno=()=>h.alumno?.()?'<p class="tt-alu">Estás viendo Test como un alumno sin acceso. <button type="button" id="ttAlu">Volver a mi Test</button></p>':'',dejaAlu=()=>{const b=$('#ttAlu');if(b)b.onclick=h.dejaAlumno};
  // Psicotécnico: el examen arriba y, debajo, cada tipo para practicarlo de diez en diez con su explicación.
  function portadaPsi(){const demo=!h.acceso();vista='portada';h.lateral('psi');ap=M.sim?'sim':'tema';const r=M[ap],antes=[...M.d?.antes||[]].reverse();
    const examen=r?medias(r)+(r.demo?pago(true):''):`<section class="tt-hr"><div>${ultima(antes)}</div><div class="tt-co"><button type="button" class="btn${demo?' tt-ce1" data-paga>'+CA:'" id="ttEm">'}Empezar</button></div></section>${demo?pago(false):''}${antes.length>1?linea(antes):''}`,
      tipos=`${demo?'<section class="tt-hr"><div><h3 class="tt-no">10 ejercicios de prueba</h3><p class="tt-su">Dos de cada tipo, con su solución</p></div><div class="tt-co"><button type="button" class="btn" id="ttPrueba">Probar demo</button></div></section>':''}<h3 class="tt-h tt-exh">${demo?'O un solo tipo':'Practicar por tipos'}${pct(TEMAS)===null?'':'<span>Tus aciertos</span>'}</h3><ul class="ps-l">${TEMAS.map(t=>{const p=pct([t]);return `<li><button type="button" data-ti="${t}">${t}<span>${p===null?'':p+' %'}</span>${CH}</button></li>`}).join('')}</ul>`;
    raiz(`<h2 class="sr">Psicotécnico</h2>${alumno()}${seg('psi')}${demo&&!r?tipos+examen:examen+tipos}`);   // sin acceso, primero lo que se puede probar
    conPago();dejaAlu();if(M.d)gira=false;$$('[data-ap]').forEach(b=>b.onclick=()=>cambia(b.dataset.ap));const al=$('#ttAl');if(al)al.onclick=()=>{M.que=!M.que;guarda();gira=false;const y=scrollY;portadaPsi();scrollTo(0,y);$('#ttAl').focus({preventScroll:true})};
    const e=$('#ttEm'),pr=$('#ttPrueba');if(e)e.onclick=()=>empieza(e,true);if(pr)pr.onclick=()=>empieza(pr,false,TEMAS);$$('[data-ti]').forEach(b=>b.onclick=()=>empieza(b,false,[b.dataset.ti]));if(r)conMedias(r)}
  function conMedias(r){$('#ttSigue').onclick=()=>abre(r);const d=$('#ttTira');d.onclick=()=>{if(!d.dataset.s){d.dataset.s=1;d.textContent='¿Descartar?';return}delete M[ap];guarda();portada()}}
  // La guía de Test (1/1/2027): sola la primera vez a quien tiene acceso, y siempre en el enlace de la portada. Solo en la oposición del Ayuntamiento.
  const guia=()=>import('./test-guia.js?v=1').then(m=>{if(aqui()&&vista==='portada'&&!document.querySelector('dialog[open]')){try{localStorage.setItem('tt-guia','1')}catch(e){}m.abrirGuia()}}).catch(()=>{});
  const sinVer=()=>{try{return !localStorage.getItem('tt-guia')}catch(e){return false}};
  function portada(){if(PS)return portadaPsi();const demo=!h.acceso();vista='portada';h.lateral(ap);delete M.demo;const sim=ap==='sim',rap=ap==='rap',r=M[ap],antes=[...M.d?.antes||[]].reverse();if(MO===1&&!flojos(datos(),BLOQUES))MO=0;
    raiz(`<h2 class="sr">Test</h2>${alumno()}${seg(ap)}${demo?'':`<a class="tt-fa" id="ttFa" href="${h.opo?'#bcm/duelo':'#duelo'}" hidden></a>`}`+
    (sim?(demo?`<section class="tt-hr"><div>${ultima([])}</div><div class="tt-co"><button type="button" class="btn tt-ce1" data-paga>${CA}Empezar</button></div></section>${pago(false)}${examen()}`:r?medias(r):`<section class="tt-hr"><div>${ultima(antes)}</div><div class="tt-co"><button type="button" class="btn" id="ttEm">Empezar</button>${repasa(antes)}</div></section>${antes.length>1?linea(antes):''}${examen()}`)
    :r?(demo?medias(r).replace('</section>','</section>'+pago(true)):medias(r)):ELI&&!rap?`<section class="tt-cv" aria-label="Cómo quieres hacerlo"><button type="button" class="tt-at" id="ttAtr" aria-label="Volver a los temas">${IZ}</button><div>${[['practica','Práctica','Ves la respuesta al contestar'],['simulacro','Simulacro','No ves la respuesta hasta terminar']].map(([v,t,d])=>`<button type="button" data-v="${v}">${t}<small>${d}</small></button>`).join('')}</div></section>`:`<section class="tt-pt" aria-label="Temas"><p class="tt-qe">${rap?'Preguntas de una línea, una detrás de otra':'Preguntas tipo examen, con su explicación'}</p>${demo?'':'<div class="tt-mt"><button type="button" data-mo="0">Un poco de todo</button><button type="button" data-mo="1">Lo que peor llevas</button></div>'}
        <div class="tt-ar">${ANILLO}<div class="tt-ce"><div role="group" aria-label="Cuántas preguntas"></div>preguntas</div></div><div class="tt-tb"><span class="sr" role="status"></span><button type="button" class="btn" id="ttEm">${demo?'Probar demo':'Empezar'}</button></div><div class="tt-tm" role="group"></div>${demo?pago(false):''}</section>`));
    porTema();
    ponFallos();const rp=$('#ttRep');if(rp)rp.onclick=()=>{R=M.ult;vista='fin';R.i=Tanda.repaso(R)[0];resultado();scrollTo(0,0)};
    if(!demo&&RUTA==='#test'&&sinVer())guia();
    conPago();dejaAlu();if(M.d||demo)gira=false;const re=s=>{const y=scrollY;portada();scrollTo(0,y);$(s)?.focus({preventScroll:true})},con=(a,f)=>$$(`[${a}]`).forEach(b=>b.onclick=()=>f(b.getAttribute(a),b));
    const al=$('#ttAl');if(al)al.onclick=()=>{M.que=!M.que;guarda();gira=false;re('#ttAl')};con('data-ap',k=>{if(k==='psi')return h.otra(k);const de=ap;ap=k;ELI=false;re(`[data-ap=${k}]`);scrollTo(0,0);pasaAp(de)});
    if($('.tt-an')){$$('.tt-an g').forEach(e=>{e.onclick=()=>toca(e.dataset.g);e.onkeydown=k=>{if(k.key==='Enter'||k.key===' '){k.preventDefault();toca(e.dataset.g)}}});con('data-mo',m=>modo(+m));queEs();ponTemas()}
    const e=$('#ttEm');if(e)e.onclick=()=>rap?rapidas(e):sim?empieza(e,true):(ELI=true,re('[data-v]'));con('data-v',(v,b)=>{M.aj.modo=v;empieza(b,false)});const at=$('#ttAtr');if(at)at.onclick=()=>{ELI=false;re('#ttEm');window.entra?.($('.tt-pt'),-28)};if(r)conMedias(r)}
  async function empieza(b,sim,solo){if(ocup)return;ocup=true;b.disabled=true;
    const aj=solo?{modo:'practica',n:10}:{...M.aj},temas=sim?[]:solo||elegidos(),demo=!h.acceso();
    try{const r=await h.api(demo?'/demo':'/empezar',demo?{tipo:'tema',temas}:sim?{tipo:'sim'}:{tipo:'tema',temas,n:aj.n});
      const x=Tanda.nueva(r,{tipo:sim?'sim':'tema',modo:sim?'simulacro':aj.modo,temas,demo,baraja,segundos:sim&&MINUTOS*60});
      M[x.tipo]=x;SEL.clear();MO=0;VE=null;ELI=false;guarda();if(aqui())abre(x);if(r.repasa)h.aviso('Esta semana ya has visto 1.000 preguntas nuevas. Toca repasar: en unos días vuelven a salir nuevas.')}
    catch(e){h.aviso(e.message);b.disabled=false}ocup=false}

  // ----- Rápidas: se responde, se ve la buena y pasa sola. Cada una sale una vez: la fallada se apunta y sale al acabar, en «Para repasar» (Pedro, 23/12). No se guardan a medias.
  let RP=null;
  async function rapidas(b){if(ocup)return;ocup=true;b.disabled=true;const demo=!h.acceso(),temas=MO?elegidos():[],n=M.aj.nr;
    try{const r=await(demo?h.api('/demo',{tipo:'rap',temas:elegidos()}):h.api('/rapidas',{temas,n,peor:MO===1}));RP={demo,temas,qs:r.preguntas,cola:r.preguntas.map((_,i)=>i),v:{},ord:[0,1,2],hist:[],atras:0};if(aqui()){vista='rap';otra()}}
    catch(e){h.aviso(e.message);b.disabled=false}ocup=false}
  const RAP=()=>RP.qs[RP.cola[0]],cuentan=()=>RP.qs.filter(q=>!q.ex),bien=()=>cuentan().filter(q=>RP.v[q.id]===1).length;   // ex: las dos de más, falladas otro día; van al final y no cuentan
  function otra(){if(!RP.cola.length)return finRap();RP.ya=null;RP.ord=baraja();pintaRap();scrollTo(0,0)}
  // Se puede ir atrás (solo para mirar), y adelante sin contestar deja la pregunta en blanco: no se apunta como vista (Pedro, 1/1/2027).
  const porque=q=>{if(!q.porque&&!q.rec)return '';return `<details class="tt-pq"><summary>Ver por qué</summary>${q.rec?`<p class="rec">${q.rec}</p>`:''}${q.porque?`<p>${q.porque}</p>`:''}</details>`};
  const avisa=q=>RP.demo?'':`<button type="button" class="tt-avi" data-av="${q.id}">Avisar de un error</button>`;
  const ataAvisos=()=>$$('[data-av]').forEach(b=>b.onclick=e=>{e.stopPropagation();h.avisar(RP.qs.find(q=>q.id===+b.dataset.av))});
  function pintaRap(){const w=RP.atras?RP.hist[RP.hist.length-RP.atras]:null,q=w?w.q:RAP(),base=q.ex?cuentan().length:0,n=(q.ex?RP.qs.length:cuentan().length)-base,hechas=(w?RP.hist.length-RP.atras+1:RP.hist.length)-base,ya=!!w||RP.ya!==null,marca=w?w.o:RP.ya,ord=w?w.ord:RP.ord;
    raiz(`<div class="tt-q"><div class="tt-rt"><span class="tt-ri"><button type="button" id="ttX" aria-label="Salir">${X}</button>${RP.hist.length>RP.atras?`<button type="button" id="ttAn" aria-label="Pregunta anterior">${IZ}</button>`:''}</span><b aria-label="${hechas} de ${n}">${hechas} <span>/ ${n}</span>${!w&&!RP.demo&&M.seg>1?`<small class="tt-sg">${M.seg} seguidas</small>`:''}</b><span class="tt-ri d"><button type="button" id="ttSg" aria-label="${ya?'Siguiente':'Dejar en blanco'}">${DE}</button></span></div><div class="tt-rp" aria-hidden="true"><i style="transform:scaleX(${hechas/n})"></i></div>
      ${q.ex?'<p class="du-av">Esta la fallaste</p>':''}<div class="tt-en"><p class="enun">${esc(q.q)}${w?h.nota(q):''}</p></div><div class="tt-op" id="ttOp">${ord.map((o,k)=>`<button type="button" class="op${ya?' rv'+(o===q.c?' okc':o===marca?' koc':''):''}" data-o="${o}" ${ya?'aria-disabled="true"':''}><span class="ol" aria-hidden="true">${L[k]}</span><span class="ot">${esc(q.o[o])}</span></button>`).join('')}</div>
      ${w?porque(q)+avisa(q):''}<p class="sr" role="status">${ya?(marca===q.c?'Correcta':'La buena es '+esc(q.o[q.c])):''}</p></div>`,'ra');document.body.classList.add('tt-r');
    $('#ttX').onclick=dejaRap;$$('#ttOp .op').forEach(b=>b.onclick=e=>{e.stopPropagation();if(!w)RP.ya===null?elige(+b.dataset.o):sigue()});if(ya&&!w)$('.tt-q').onclick=sigue;
    const an=$('#ttAn');if(an)an.onclick=e=>{e.stopPropagation();atras()};$('#ttSg').onclick=e=>{e.stopPropagation();adelante()};ataAvisos()}
  function atras(){if(RP.hist.length<=RP.atras)return;clearTimeout(RP.t);RP.atras++;pintaRap()}
  function adelante(){if(RP.atras){RP.atras--;if(RP.atras||RP.ya===null)return pintaRap()}if(RP.ya!==null)return sigue();if(!RP.demo){M.seg=0;guarda()}rapPasa(null)}
  function rapPasa(o){RP.hist.push({q:RAP(),ord:RP.ord,o});RP.cola.shift();otra()}
  // Acertada, pasa casi al momento; fallada, da tiempo a leer la buena. Un toque o cualquier atajo la adelanta.
  // Aciertos seguidos, también de una tanda a la siguiente. shortcut: el récord se guarda solo en este aparato; para todos, en el servidor.
  function elige(o){const q=RAP(),ok=o===q.c;RP.ya=o;if(!RP.demo){M.seg=ok?(M.seg||0)+1:0;if(M.seg>(M.rec||0)){M.rec=M.seg;RP.nuevo=true}guarda()}RP.v[q.id]=ok?1:0;pintaRap();RP.t=setTimeout(sigue,ok?450:1800)}
  function sigue(){clearTimeout(RP?.t);if(!RP||vista!=='rap'||RP.ya===null||RP.atras)return;rapPasa(RP.ya)}
  function apunta(){if(!RP||RP.demo||RP.enviada||!Object.keys(RP.v).length)return;RP.enviada=true;envia({v:RP.v})}
  function dejaRap(){apunta();clearTimeout(RP.t);RP=null;deja();portada();scrollTo(0,0)}
  function finRap(){apunta();vista='fin';const demo=RP.demo,n=cuentan().length,b=bien(),ce=RP.qs.filter(q=>q.ex&&RP.v[q.id]===1).length,mal=RP.qs.filter(q=>RP.v[q.id]!==1);if(demo)h.probada?.(false);
    raiz(`<button type="button" class="tt-vu" id="ttVolver">${IZ}Volver a Test</button><section class="tt-hr"><div>${cifra(String(b),true)}<p class="tt-su">de ${n} acertadas</p>${!demo&&M.rec>1?`<p class="tt-su tt-rc${RP.nuevo?' nuevo':''}">${RP.nuevo?'Récord nuevo':'Tu récord'}: <b>${M.rec} seguidas</b></p>`:''}</div><div class="tt-co"><button type="button" class="btn" id="ttEm">${demo?'Repetir':'Otras '+n}</button></div></section>${ce?`<p class="du-k"><b>${cerrado(ce)}</b></p>`:''}${demo?pago(true):''}
      ${mal.length?`<h3 class="tt-h">Para repasar</h3><ul class="tt-rl">${mal.map(q=>`<li><span>${esc(q.q)}${q.id in RP.v?'':'<small>En blanco</small>'}</span><b>${esc(q.o[q.c])}</b>${porque(q)?porque(q).replace('</details>',avisa(q)+'</details>'):avisa(q)}</li>`).join('')}</ul>`:''}`);document.body.classList.remove('tt-r');scrollTo(0,0);
    $('#ttVolver').onclick=()=>{RP=null;portada();scrollTo(0,0)};$('#ttEm').onclick=e=>rapidas(e.currentTarget);ataAvisos();conPago()}

  // ----- Respondiendo
  function abre(r){R=r;vista='resp';anda();pregunta()}
  const est=i=>Tanda.estado(R,i,vista==='fin');
  const DICE={ok:', acertada',ko:', fallada',m:', contestada',bl:', en blanco'};
  function hoja(){const n=R.qs.length,cd=n>90?4:n>45?3:2;return `<div class="tt-hj${n>90?' gr':n>45?'':' po'}" style="--rm:${Math.ceil(n/2)};--rd:${Math.ceil(n/cd)};--cd:${cd};--op:${opciones}">${R.a.map((a,i)=>{const e=est(i);
    return `<button type="button" data-i="${i}" class="${e==='bl'&&vista!=='fin'?'bl':''}${R.dud.includes(i)?' d':''}" ${i===R.i?'aria-current="true"':''} aria-label="Pregunta ${i+1}${DICE[e]||''}${R.dud.includes(i)?', dudosa':''}"><b>${i+1}</b>${R.ord[i].map(o=>`<i class="${o===a?e:(e==='ko'||e==='bl'&&vista==='fin')&&o===R.qs[i].c?'bu':''}"></i>`).join('')}</button>`}).join('')}</div>`}
  function cuenta(){const c={};R.a.forEach((_,i)=>{const e=est(i)||'q';c[e]=(c[e]||0)+1});const pr=R.modo==='practica';
    return `<ul class="tt-ct">${[...(pr?[['ok','Aciertos'],['ko','Fallos']]:[['m','Contestadas']]),['bl','En blanco'],['q','Por hacer']].map(([k,t])=>`<li><i class="${k}"></i>${t}<b>${c[k]||0}</b></li>`).join('')}${pr?'':`<li><i class="d"></i>Dudosas<b>${R.dud.length}</b></li>`}</ul>`}
  const acaba=()=>R.modo==='practica'?'Terminar':'Entregar';
  // Con preguntas sin responder, el propio botón pide confirmarlo.
  function pideEntrega(b,antes=()=>{}){b.onclick=()=>{const f=R.qs.length-contestadas(R);if(f&&!b.dataset.s){b.dataset.s=1;b.textContent=`${f===1?'Queda 1':'Quedan '+f} sin responder. ¿${acaba()}?`;b.classList.remove('sec');b.classList.add('ask');return}antes();entrega()}}
  // Psicotécnico: el dibujo a todo lo ancho; las opciones cortas, en una fila; y debajo, qué falla, la solución dibujada y el truco.
  const psiDib=q=>(q.intro?`<p class="ps-in">${esc(q.intro)}</p>`:'')+(q.img?`<div class="ps-f">${q.img}</div>`:''),psiFila=q=>PS&&q.o.every(o=>o.length<7)?' ps-4':'';
  const psiExp=(q,a)=>`<div class="ps-x">${a!==null&&a!==q.c?`<p><b>${esc(q.o[a].replace(/\.$/,''))}:</b> ${esc(q.fallo[a])}</p>`:''}<p>${esc(q.porque)}</p><div class="ps-f" data-mueve="${q.id}">${q.sol}</div><p class="ps-p">${esc(q.pie)}</p></div>
    <details class="ps-x ps-t" open><summary>Truco para ir más rápido</summary><ol>${TRUCO[q.psi].map((t,i)=>`<li>${t}${q.ej[i]?` <b>(${esc(q.ej[i])})</b>`:''}${t.endsWith('?')&&!q.ej[i]?'':'.'}</li>`).join('')}</ol></details>`;
  // La solución, en movimiento. Si no llega o no se entiende el dibujo, se queda el plano.
  const mueve=q=>{const c=q&&$(`[data-mueve="${q.id}"]`);if(c)(q.t==='Cubos'?import('./cubo3d.js?v=1'):import('./psico-mueve.js?v=1')).then(m=>{if(c.isConnected)m.monta(c,q)}).catch(()=>{})};
  // Lo importante (Pedro, 25/12): claves acertadas. Al responder, la barra del tema; antes: lo que había sin la que se acaba de acertar. En el resultado, una línea con lo sumado (1/1/2027).
  const gana=t=>R.qs.filter((q,i)=>q.cl&&R.a[i]===q.c&&(!t||q.t===t)).length;
  function avance(t,antes){const[a,n]=R.av?.[t]||[],v=a+gana(t);
    return n?`<div class="tt-av"><p><span>Lo importante de ${esc(t)}</span><b>${v} de ${n}</b></p><i style="--v:${v/n};--w:${(antes??v)/n}"></i></div>`:''}
  function sumado(){const L=Object.values(R.av||{}),n=L.reduce((s,x)=>s+x[1],0),g=gana(),v=L.reduce((s,x)=>s+x[0],g);
    return n?`<p class="tt-sum"><span>${g?`<b>+${g}</b> de lo importante`:'Lo importante'}</span><span>${v} de ${n}</span></p>`:''}
  // Cuántos fallan esta pregunta, contando la respuesta propia. Solo se dice si falla la mitad o más.
  const conMia=(q,a)=>q.votos&&a!=null?q.votos.map((n,o)=>n+(o===a?1:0)):q.votos;
  function dificil(q,a){const V=conMia(q,a);if(!V)return '';const p=100-Math.round(V[q.c]*100/V.reduce((s,n)=>s+n,0));return p<50?'':`<p class="tt-df">${a===q.c?`La has acertado y falla el ${p} %`:`Es de las que más se fallan: ${p} %`}</p>`}
  const votos=(q,a)=>q.votos&&h.votos?.($$('.tt-op .op'),conMia(q,a));
  const AVISA=r=>r.demo?'':`<button type="button" class="tt-avt" data-err>${ic('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v6M12 16.5v.01"/>',18)}Avisar de un error</button>`,conAvisa=q=>{const b=$('[data-err]');if(b)b.onclick=()=>h.avisar(q,'Pregunta')};
  function pregunta(quieta,nueva){const i=R.i,q=R.qs[i],n=R.qs.length,pr=R.modo==='practica',a=R.a[i],ya=pr&&a!==null,enc=ya&&!PS,ult=i===n-1,hechas=contestadas(R);if(!R.vis.includes(i))R.vis.push(i);guarda();const y=scrollY;
    raiz(`<div class="tt-q"><div class="tt-rt"><button type="button" id="ttX" aria-label="Salir">${X}</button><b aria-label="Pregunta ${i+1} de ${n}">${i+1} <span>/ ${n}</span></b>${R.tipo==='sim'?`<div><time id="ttRj" role="timer" aria-label="Tiempo que queda">${reloj(queda(R))}</time><button type="button" id="ttPa" aria-label="Pausa">${PA}</button></div>`:'<span></span>'}</div><div class="tt-rp" aria-hidden="true"><i style="transform:scaleX(${hechas/n})"></i></div>
    <div class="tt-en"><p class="enun${enc?' breve':''}">${enc?h.claves(q):esc(q.q)}${h.nota(q)}</p>${pr?'':`<button type="button" class="tt-du" id="ttDu" aria-pressed="${R.dud.includes(i)}" aria-label="Dudosa">${FL}</button>`}</div>${PS?psiDib(q):h.img(q)}
    <div class="tt-op${psiFila(q)}${enc?' breve':''}" id="ttOp">${R.ord[i].map((o,k)=>{if(enc&&o!==q.c&&o!==a)return '';const c=`t${q.id}-${o}`,b=`<button type="button" class="op${ya?' rv'+(o===q.c?' okc':o===a?' koc':''):a===o?' sel':''}${!ya&&h.tachada(c)?' des':''}" data-o="${o}" ${ya?'disabled':`aria-pressed="${a===o}"`}><span class="ol" aria-hidden="true">${L[k]}</span><span class="ot">${esc(q.o[o])}${ya&&o===a&&!PS?h.tuError(q,o):''}</span></button>`;return ya||PS?`<div class="opx">${b}</div>`:h.desc(c,q.o[o],b,L[k])}).join('')}</div>${ya?`${dificil(q,a)}<div id="ttEx">${PS?psiExp(q,a):h.explCorta(q,a,false,true)}</div>${AVISA(R)}${avance(q.t,nueva&&q.cl&&a===q.c?R.av?.[q.t]?.[0]+gana(q.t)-1:undefined)}`:''}
    <div class="tt-rn${ult?' fin':''}"><button type="button" id="ttAn" aria-label="Anterior" ${i?'':'disabled'}>${IZ}<span>Anterior</span></button><button type="button" class="ma" id="ttMa">${MP}${pr?'Preguntas':`${hechas} de ${n}`}</button><button type="button" id="ttSi" class="sg${ult||a!==null?' si':''}" ${ult?'':'aria-label="Siguiente"'}>${ult?acaba():`<span>Siguiente</span>${DE}`}</button></div></div>
    <aside class="tt-pl${quieta?' ya':''}" aria-label="Preguntas">${hoja()}${cuenta()}<button type="button" class="btn${ult||hechas===n?'':' sec'}" id="ttFin">${acaba()}</button></aside>`,'re'+(nueva?' nu':''));if(ya){votos(q,a);mueve(PS&&q);conAvisa(q)}
    scrollTo(0,quieta?y:0);
    $$('#ttOp .op').forEach(b=>b.onclick=()=>responde(+b.dataset.o));$$('.tt-hj button').forEach(b=>b.onclick=()=>ir(+b.dataset.i));pideEntrega($('#ttFin'));
    const d=$('#ttDu');if(d)d.onclick=()=>{Tanda.duda(R);pregunta(true);$('#ttDu').focus({preventScroll:true})};
    $('#ttX').onclick=salir;const pa=$('#ttPa');if(pa)pa.onclick=pausa;$('#ttAn').onclick=()=>ir(i-1);$('#ttMa').onclick=mapa;$('#ttSi').onclick=()=>!ult?ir(i+1):hechas===n?entrega():mapa()}
  function responde(o){if(!Tanda.responde(R,o))return;if(R.modo==='practica'&&o===R.qs[R.i].c)h.vibra?.(15);const p=()=>pregunta(true,true);R.modo==='practica'&&!PS?h.deslizar(p):p();$(`#ttOp [data-o="${o}"]:not(:disabled)`)?.focus({preventScroll:true})}
  function ir(i){if(Tanda.ve(R,i))pregunta()}
  function mapa(){const fin=vista==='fin',d=ventana(hoja()+(fin?'':`<button type="button" class="btn${contestadas(R)<R.qs.length?' sec':''}">${acaba()}</button>`),'Preguntas');d.querySelectorAll('.tt-hj button').forEach(b=>b.onclick=()=>{d.close();fin?mira(+b.dataset.i):ir(+b.dataset.i)});d.querySelector('[aria-current]').scrollIntoView({block:'center'});if(!fin)pideEntrega(d.querySelector('.btn'),()=>d.close())}
  // En pausa no se ve la pregunta: el tiempo parado no sirve para pensarla.
  function pausa(){pausada=true;para();const d=ventana(`<h2>En pausa</h2><p>Quedan ${reloj(queda(R))}</p><button type="button" class="btn">Seguir</button>`,'En pausa');d.classList.add('pa');d.querySelector('.btn').onclick=()=>d.close();d.addEventListener('close',()=>{pausada=false;anda()})}
  function salir(){const d=ventana(`<h2>¿Quieres salir?</h2><p>Se guarda y sigues donde lo dejaste.</p><button type="button" class="btn">Seguir</button><button type="button" class="btn sec">Salir</button>`,'Salir'),[a,b]=d.querySelectorAll('.btn');a.onclick=()=>d.close();b.onclick=()=>{d.close();ap=R.tipo;deja();portada();scrollTo(0,0)}}
  const pasa=k=>vista==='fin'?salta(k):ir(R.i+k);
  // Atajos: los números responden; las flechas cambian de pregunta.
  document.addEventListener('keydown',e=>{if(vista==='portada'||vista==='extra'||!aqui()||document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||e.repeat&&!e.key.startsWith('Arrow'))return;
    if(vista==='rap'){if(e.key==='ArrowLeft'){e.preventDefault();atras()}else if(RP.atras||RP.ya===null&&e.key==='ArrowRight'){if(/^(Enter| |ArrowRight)$/.test(e.key)){e.preventDefault();adelante()}}else if(RP.ya!==null){if(/^(1|2|3|Enter| |ArrowRight)$/.test(e.key)){e.preventDefault();sigue()}}else if(/^[123]$/.test(e.key)){e.preventDefault();elige(RP.ord[e.key-1])}return}if(RP)return;
    if(e.key==='ArrowLeft')pasa(-1);else if(e.key==='ArrowRight')pasa(1);else if(vista==='fin')return;else if(/^[1-4]$/.test(e.key)&&e.key<=opciones)responde(R.ord[R.i][e.key-1]);else return;e.preventDefault()});
  let t0=null;app.addEventListener('touchstart',e=>{t0=aqui()&&e.target.closest('.tt-q')&&e.touches.length===1?e.touches[0]:null},{passive:true});
  app.addEventListener('touchend',e=>{if(!t0||vista==='portada'||vista==='extra'||RP)return;const t=e.changedTouches[0],x=t.clientX-t0.clientX;if(Math.abs(x)>70&&Math.abs(t.clientY-t0.clientY)<45)pasa(x<0?1:-1)},{passive:true});

  // ----- Resultado
  // Antes del resultado, las dos de más (Pedro, 2/1/2027): fallos de otros días, que no cuentan en la nota. Las pinta el duelo; en la demo las manda el servidor
  // al apuntar los fallos, y si tarda se pasa al resultado.
  function entrega(){const r=R,du=h.duelo?.();document.querySelectorAll('dialog.tt-d,dialog.tg').forEach(d=>d.close());crono.para();delete M[r.tipo];if(!r.demo&&r.tipo==='sim')M.ult=r;if(!r.demo&&!PS&&M.d)r.antes=porBloques();if(!r.demo)h.respondidas?.(r.qs.filter((q,i)=>r.a[i]!=null).map(q=>q.t));vista='extra';
    const sigue=()=>vista==='extra'&&R===r&&aqui(),fin=()=>{vista='fin';r.i=Tanda.repaso(r)[0];if(r.demo)h.probada?.(r.qs.some((q,i)=>r.a[i]!=null&&r.a[i]!==q.c));resultado();scrollTo(0,0);if(r.listo)setTimeout(()=>enciende(r),60)},
      pone=()=>{if(r.demo&&vista==='fin'&&R===r&&aqui()){const y=scrollY;resultado();scrollTo(0,y)}},   // en la demo, el duelo sale en el propio resultado (Pedro, 24/12)
      dos=L=>{if(sigue())L?.length&&du?du.extra(L,(c,al)=>{r.cerrados=(r.cerrados||[]).concat(c);fin();al.then(pone)}):fin()};
    if(!r.demo){envia({id:r.id,a:r.a,bl:r.vis.filter(i=>r.a[i]===null)}).then(()=>{if(M.envios.length)return;r.listo=true;if(vista==='fin')enciende(r)});return dos(r.extra)}
    guarda();if(!du)return fin();$$('#ttFin,#ttSi').forEach(b=>b.disabled=true);const va=du.demo(r.qs.map(q=>q.id),r.a);Promise.race([va,new Promise(z=>setTimeout(z,2500))]).then(x=>dos(x?.extra));va.then(x=>x.al).then(pone)}
  // Los puntos llegan cuando el servidor ha corregido la tanda. Lo que no llega espera en la cola (cola.js).
  const cola=crearCola({ver:()=>M.envios,guarda,envia:x=>x.v?h.api('/rapidas/vistas',x):h.api('/acabar',x),hecho(x,p){if(x.v)return;const mia=R?.id===x.id&&vista==='fin'&&aqui();if(R?.id===x.id&&p.cerrados?.length)R.cerrados=(R.cerrados||[]).concat(p.cerrados);
    if(mia&&p.cerrados?.length){$('.du-k')?.remove();$('.tt-tri').insertAdjacentHTML('afterend',duCerrados(R))}h.duelo?.()?.trae(true);h.premia(x.id,[p.dia,p.puntuan,p.respondidas],mia?$('.tt-nt>b'):null,p)}});
  if(M.vr){M.envios.push({v:M.vr});delete M.vr}   // Rápidas sin enviar guardadas por una versión anterior al 24/12
  async function envia(x){await cola.mete(x);if(x.a&&M.envios.includes(x))h.aviso('Sin conexión: tus puntos se sumarán cuando vuelva.');await refresca()}
  // Arriba, la nota en una franja. Debajo se repasan de una en una las falladas y en blanco (o todas, si no hay ninguna); la hoja abre cualquiera.
  const vecina=k=>Tanda.vecina(R,k);
  function salta(k){const i=vecina(k);if(i!==undefined)mira(i)}
  function mira(i){R.i=i;const y=scrollY;resultado();const q=$('.tt-q').getBoundingClientRect().top+scrollY-12;scrollTo(0,Math.min(y,q))}
  function resultado(){const r=R,n=r.qs.length,{ok,ko,bl,nota:x}=corregir(r.a,r.qs.map(q=>q.c)),i=r.i,q=r.qs[i],a=r.a[i],T={},l=Tanda.repaso(r),pos=l.indexOf(i),mal=ok<n;
    r.qs.forEach((q,i)=>{const t=T[q.t]||=[0,0];t[1]++;if(r.a[i]===q.c)t[0]++});
    const B=Object.entries(BLOQUES).map(([g,l])=>{const t=Object.keys(l).filter(k=>T[k]).map(k=>[k,...T[k]]).sort((p,q)=>p[1]/p[2]-q[1]/q[2]);return [g,t.reduce((s,y)=>s+y[1],0),t.reduce((s,y)=>s+y[2],0),t]}).filter(b=>b[2]).sort((p,q)=>p[1]/p[2]-q[1]/q[2]);
    const fila=(t,a,b)=>`<span>${t}</span><i style="--v:${a*100/b}%"></i><b>${a}/${b}</b>`,abiertos=$$('.tt-rg[open]').map(d=>d.dataset.g);
    raiz(`<button type="button" class="tt-vu" id="ttVolver">${IZ}Volver a Test</button><section class="tt-nt"><b aria-label="Nota: ${nota(x)} sobre 10">${nota(x)}</b><h2>${esc(nombre(r))}</h2><dl>${[[ok,'Aciertos','ok'],[ko,'Fallos','ko'],[bl,'En blanco','']].map(([v,t,c])=>`<div><dt><i class="${c}"></i>${t}</dt><dd>${v}</dd></div>`).join('')}</dl></section>${tri(ok,ko,bl)}${duCerrados(r)}${sumado()}${premio(r)}${r.demo?(h.duelo?.()?.tarjeta()||'')+pago(true):''}
    <div class="tt-fi"><div class="tt-q" data-noswipe><p class="tt-cu" role="status"><b>Pregunta ${i+1}</b>${mal&&pos>=0?`<span>${pos+1} de ${l.length} ${ko&&bl?'por repasar':ko?(l.length===1?'fallo':'fallos'):'en blanco'}</span>`:''}</p>
      <p class="enun">${esc(q.q)}${h.nota(q)}</p>${PS?psiDib(q):h.img(q)}<div class="tt-op${psiFila(q)}">${r.ord[i].map((o,k)=>`<div class="op rv${o===q.c?' okc':o===a?' koc':''}" data-o="${o}"><span class="ol" aria-hidden="true">${L[k]}</span><span class="ot">${esc(q.o[o])}${o===a&&!PS?h.tuError(q,o):''}</span>${o===a?'<span class="sr"> (tu respuesta)</span>':''}</div>`).join('')}</div>${dificil(q,a)}<div id="ttEx">${PS?psiExp(q,a):h.expl(q)}</div>${AVISA(r)}
      <div class="tt-rn"><button type="button" id="ttAn" aria-label="${mal?'Fallo anterior':'Anterior'}" ${vecina(-1)===undefined?'disabled':''}>${IZ}<span>Anterior</span></button><button type="button" class="ma" id="ttMa">${MP}Preguntas</button><button type="button" class="sg si" id="ttSi" aria-label="${mal?'Fallo siguiente':'Siguiente'}" ${vecina(1)===undefined?'disabled':''}><span>Siguiente</span>${DE}</button></div></div>
    <aside class="tt-pl" aria-label="Preguntas">${hoja()}</aside></div>
    <h3 class="tt-h">Por temas</h3><section class="tt-pn">${B.map(([g,a,b,t])=>`<details class="tt-rg" data-g="${g}" ${B.length===1||abiertos.includes(g)?'open':''}><summary>${fila(g,a,b)}${CH}</summary><ul>${t.map(y=>`<li>${fila(...y)}</li>`).join('')}</ul></details>`).join('')}</section>`);
    votos(q,a);mueve(PS&&q);conAvisa(q);$('#ttAn').onclick=()=>salta(-1);$('#ttSi').onclick=()=>salta(1);$('#ttMa').onclick=mapa;$$('.tt-pl .tt-hj button').forEach(b=>b.onclick=()=>mira(+b.dataset.i));
    $('#ttVolver').onclick=()=>{ap=r.tipo;R=null;portada();scrollTo(0,0)};conPago()}

  const cerrado=n=>n===1?'Has cerrado un fallo anterior':`Has cerrado ${n} fallos anteriores`;
  const duCerrados=r=>r.cerrados?.length?`<p class="du-k" role="status"><b>${cerrado(r.cerrados.length)}</b>${r.cerrados.filter(Boolean).map(esc).join(' · ')}</p>`:'';

  // ----- Datos del servidor: acceso, aciertos por tema y notas anteriores
  async function refresca(){if(!h.acceso())return;try{const d=await h.api('');if(!d.acceso){deja();return h.sinAcceso()}const nuevo=JSON.stringify(d)!==JSON.stringify(M.d);M.d=d;guarda();if(nuevo&&aqui()&&vista==='portada'&&!document.querySelector('dialog[open]')&&!ocup){const y=scrollY;portada();scrollTo(0,y)}}catch(e){if(!M.d&&aqui()&&vista==='portada')h.aviso(e.message)}}
  return {
    // Abrir la pestaña. Si ya está puesta (la web se repinta sola al conectar), no se toca lo que se está haciendo; con otra (se acaba de perder el acceso), sí.
    abrir(otra){if(otra)deja();else if(vista==='extra'||$('.tt[data-test]'))return;/* el Open y el duelo también usan .tt */portada();scrollTo(0,0);cola.vacia().then(refresca)},
    // Desde el menú lateral. cual: el que está abierto.
    cual:()=>PS?'psi':ap,apartado:cambia,
    refresca,envia:cola.vacia,ponFallos,
  };
}
