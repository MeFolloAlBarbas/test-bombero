// Pestaña Test (17/12/2026): simulacro de 90, preguntas por temas y rápidas. Qué preguntas tocan y cuánto puntúan lo decide el servidor
// (servidor/src/test.js) con las reglas de test-reglas.js; aquí se elige, se responde y se repasa.
// La tanda abierta vive en este navegador y se guarda en cada respuesta; si al acabar no hay conexión, queda en cola y se envía después.
import {EXAMENES,CUANTAS,CUANTAS_RAP,CUANTAS_DEMO,corregir,flojos,duelo,duResponde,duTanda} from './test-reglas.js?v=1';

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
const bloques=(F,c='')=>`<ul class="tt-bl ${c}">${F.map(([g,t,v,c])=>`<li${v===null?' class="sin"':''}>${g}<span>${t}</span>${v===null?'':`<i style="--v:${v}%"></i><b>${c}</b>`}</li>`).join('')}</ul>`;

// Psicotécnico: lo que se aprende de cada tipo. En cada pregunta, `ej` pone el ejemplo de esa (Pedro, 23/12: «ayuda entenderlo si puedes ver a lo que se refiere»).
const TRUCO={
  'Cubo desplegado':['Busca las caras enfrentadas: en línea recta, sáltate una; en una Z, las dos puntas. Si una opción enseña las dos a la vez, fuera','Coge una cara con dirección, como una flecha o una letra, y mira hacia qué cara queda al plegar. Las caras que van seguidas en fila comparten la de arriba y la de abajo','No pliegues el cubo entero de cabeza: ve descartando hasta que quede una'],
  'Serie de figuras':['Sigue un solo elemento y olvida el resto: ¿cuánto salta cada vez y hacia dónde?','Tacha las opciones que ya no cumplen y pasa al siguiente elemento','Si no ves la regla, compara la 1.ª con la 3.ª y la 2.ª con la 4.ª: puede ir alternando'],
  'Comparar cuadros':['Ve fila a fila y no vuelvas atrás','Lee cada casilla en el mismo orden en los dos cuadros','Apunta una raya por cada cambio. No lleves la cuenta de cabeza'],
  'Contar símbolos':['Decide antes qué vale y qué no','Mira solo esa parte de la casilla, no la leas entera','Cuenta por filas, apunta cada una y suma al final'],
  'Deducir de un texto':['Haz una línea por cada cosa que se compara','Coloca primero lo fijo, el primero o el último, y encaja el resto','Responde mirando tus líneas, sin volver al texto'],
  'Piezas giradas':['Elige una parte que destaque y búscala en cada opción','Desde ahí, recorre la pieza: «3 rectos, gira a la derecha, sube uno». Si el recorrido cambia, es esa','Si todas parecen iguales, busca la que está como en un espejo: gira al lado contrario']};
const en=(r,a)=>[(180+r*Math.sin(a)).toFixed(1),(125-r*Math.cos(a)).toFixed(1)];
// h: lo que pone index.html → app, api(ruta,datos), leer(), guardar(x), esc, desc(clave,texto,botón,letra), tachada(clave), tachar(clave), expl(q), temario(cuerpo), hoy(), img(q), premia(tanda,x,desde), aviso(t), sinAcceso(),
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
  // M: lo que se guarda → {sim, tema: tandas a medias · envios: acabadas sin enviar · d: última respuesta del servidor · aj: ajustes elegidos}
  // Se entra por «Por temas» (Pedro, 23/12): sin acceso, el simulacro sale bloqueado. Con uno a medias, por el simulacro.
  let M={envios:[],aj:{modo:'practica',n:20},...h.leer()},vista='portada',gira=true,ap=M.sim&&h.acceso()?'sim':'tema',R=null,ocup=false,desde=0,pausada=false;
  // Temas elegidos. MO: 0 todos, 1 los tres bloques más flojos, 2 los de SEL. VE: el bloque que enseña sus temas.
  const SEL=new Set();let MO=0,VE=null,ELI=false;   // ELI: ya ha tocado Empezar en Por temas y elige cómo hacerlo
  // Simulacros empezados cuando el reloj podía seguir corriendo al salir (17/12/2026): les queda el tiempo que les quede ahora.
  if(M.sim?.reloj==='examen')M.sim={...M.sim,s:Math.max(0,(M.sim.fin-Date.now())/1000),reloj:'pausa'};
  const guarda=()=>h.guardar(M),aqui=()=>location.hash===RUTA;

  // ----- Reloj: solo cuenta con el simulacro abierto, a la vista y sin pausar.
  const queda=r=>Math.max(0,Math.ceil(r.s-(r===R&&desde?(Date.now()-desde)/1000:0)));
  const para=()=>{if(R&&desde){R.s-=(Date.now()-desde)/1000;desde=0;guarda()}},anda=()=>{if(R?.tipo==='sim'&&!pausada&&!desde&&vista==='resp'&&!document.hidden)desde=Date.now()};
  setInterval(()=>{const r=M.sim;if(!r||!aqui())return;const q=queda(r),dentro=vista==='resp'&&R===r,e=dentro?$('#ttRj'):$('#ttQ');
    if(e){e.textContent=reloj(q);e.classList.toggle('poco',q<300)}
    if(!q&&(dentro||vista==='portada')){R=r;entrega();h.aviso('Se ha acabado el tiempo')}},500);
  // Cada 20 s se guarda el reloj: si el navegador se cierra de golpe, no se regala ni se pierde tiempo.
  setInterval(()=>{if(desde){para();anda()}},20000);
  document.addEventListener('visibilitychange',()=>document.hidden?para():(anda(),aqui()&&envia()));addEventListener('pagehide',para);
  function deja(){ELI=false;if(RP){apunta();clearTimeout(RP.t);RP=null}DU=null;para();pausada=false;document.body.classList.remove('tt-r','tt-f');document.querySelectorAll('dialog.tt-d').forEach(d=>d.remove());if(vista!=='portada'){vista='portada';R=null}}
  addEventListener('hashchange',()=>{if(!aqui())deja()});

  function ventana(html,titulo){const d=document.createElement('dialog');d.className='tt-d';d.dataset.noswipe='';if(titulo)d.setAttribute('aria-label',titulo);d.innerHTML=html;d.onclick=e=>{if(e.target===d)d.close()};d.onclose=()=>d.remove();document.body.append(d);d.showModal();return d}
  const raiz=(html,c='')=>{app.innerHTML=`<div class="tt ${c}" ${c.includes('re')?'data-noswipe':''}>${html}</div>`;document.body.classList.toggle('tt-r',vista==='resp'||vista==='duelo');document.body.classList.toggle('tt-f',vista==='fin')};
  const contestadas=r=>r.a.filter(x=>x!==null).length,nombre=r=>r.tipo==='sim'?PS?'Psicotécnico':'Simulacro':r.temas.length===1?r.temas[0]:r.temas.length===TEMAS.length?'Todos los temas':r.temas.length+' temas';

  // ----- Portada
  const medias=r=>{const sim=r.tipo==='sim',n=contestadas(r),F=Object.entries(BLOQUES).map(([g,T])=>{const l=r.qs.map((q,i)=>q.t in T?i:-1).filter(i=>i>=0),v=l.filter(i=>r.a[i]!==null).length;return [g,l.length,v]}).filter(f=>f[1]);
    return `<section class="tt-hr"><div>${cifra(String(n),gira)}<p class="tt-su">de ${r.qs.length} contestadas${sim?`, quedan <b id="ttQ">${reloj(queda(r))}</b>`:''}</p>${sim?'':`<p class="tt-su">${esc(nombre(r))}</p>`}</div><div class="tt-co"><button type="button" class="btn" id="ttSigue">Seguir</button><button type="button" class="btn sec" id="ttTira">Descartar</button></div></section>${bloques(F.map(([g,n,v])=>[g,`${n} ${n===1?'pregunta':'preguntas'}`,v*100/n,v+'/'+n]))}`};
  const pct=(T,D=M.d?.temas)=>{let ok=0,n=0;for(const t of T){const x=D?.[t];if(x){ok+=x[0];n+=x[1]}}return n?Math.round(ok*100/n):null};
  const datos=()=>ap==='rap'?M.d?.rap:M.d?.temas,elegidos=()=>{const F=MO===1?flojos(datos(),BLOQUES):null;return MO===0?TEMAS:TEMAS.filter(t=>F?F.some(g=>t in BLOQUES[g]):SEL.has(t))};
  // Pone el anillo, los temas y lo elegido (solo para lectores de pantalla: ya se ve en el anillo) al día sin rehacer la portada, para que los tramos se muevan.
  function ponTemas(){const rap=ap==='rap',D=datos(),E=elegidos(),S=new Set(E),cu=T=>T.filter(t=>S.has(t)).length,demo=!h.acceso(),N=demo?[CUANTAS_DEMO(E.length,rap)]:rap?CUANTAS_RAP:CUANTAS(E.length),k=demo?'nd':rap?'nr':'n';if(!N.includes(M.aj[k]))M.aj[k]=demo?N[0]:rap?25:20;
    $$('[data-mo]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.mo===MO));
    $$('.tt-an g').forEach((e,i)=>{const [g,T]=GR[i],c=cu(T),p=MO===1?pct(T,D):null;e.setAttribute('aria-pressed',c===T.length?'true':c?'mixed':'false');e.setAttribute('aria-label',g+(p===null?'':`, ${p} % de aciertos`));
      e.classList.toggle('no',!c&&p===null);e.querySelector('.f').style.strokeDasharray=`${p??(c?c*100/T.length:100)} 200`;e.querySelector('.p').textContent=p===null?'':p+' %'});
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
  const examen=()=>`<h3 class="tt-h tt-exh">Lo que cae en el examen${pct(TEMAS)===null?'':'<span>Tus aciertos</span>'}</h3>`+bloques(Object.entries(BLOQUES).map(([g,T])=>{const p=pct(Object.keys(T));return [g,Object.values(T).reduce((a,x)=>a+x)+' de '+PREGUNTAS,pct(TEMAS)===null?null:p||0,p===null?'–':p+' %']}),'tt-ex');
  // Sin simulacros hechos, en el sitio de la nota va lo que es un simulacro.
  // Con simulacros hechos, al tocar la nota sale qué es un simulacro, y al revés (Pedro, 23/12).
  let que=false;
  function ultima(A){const u=A[A.length-1],p=A[A.length-2],es=`<span class="tt-no">${PREGUNTAS} preguntas<br>${MINUTOS} minutos</span><span class="tt-su">Cada fallo resta 0,33</span>`;if(!u)return `<h3 class="tt-no">${PREGUNTAS} preguntas<br>${MINUTOS} minutos</h3><p class="tt-su">Cada fallo resta 0,33</p>`;
    const d=p?Math.round(notaDe(u)*100)-Math.round(notaDe(p)*100):0,q=p&&(p.dia===u.dia?'el anterior':'el '+fecha(p.dia));
    return `<button type="button" class="tt-al" id="ttAl" title="${que?'Ver tu última nota':'Ver cómo es el simulacro'}"><span ${que?'':'hidden'}>${es}</span><span ${que?'hidden':''}>${cifra(nota(notaDe(u)),gira)}<span class="tt-su">${!p?fecha(u.dia):d?`<b${d>0?' class="mas"':''}>${nota(Math.abs(d)/100)} ${d>0?'más':'menos'}</b> que ${q}`:'Igual que '+q}</span></span></button>`}
  // ----- Demo (Pedro, 23/12), para quien aún no tiene Test: las tres pestañas de verdad. El simulacro se ve entero y cerrado; Por temas y Rápidas, con los
  // temas que elija y pocas preguntas (CUANTAS_DEMO), que no cuentan para nada. El acceso al pago se ve siempre debajo; al acabar una o
  // salir a medias, en grande (Pedro, 22/12: «no solo si terminan la demo, también si salen a la mitad»).
  const PRECIO='7,90';
  const pago=grande=>grande?`<section class="tt-pg"><h3>Sigue con la Plataforma de Test</h3><p>Simulacros de ${PREGUNTAS} preguntas como el examen y todas las preguntas por temas, con su explicación.</p><p class="tt-pgp"><b>${PRECIO}&nbsp;€</b> al mes · IVA incluido · Baja cuando quieras</p><button type="button" class="btn" data-paga>Ver planes</button></section>`
    :`<button type="button" class="tt-pga" data-paga><span>${window.susAbierta?.()?`Plataforma de Test<small>Simulacros de ${PREGUNTAS} y todas las preguntas por temas</small>`:'Plataforma de Test<small>A la venta el 1 de enero</small>'}</span><b>${PRECIO}&nbsp;€/mes</b>${CH}</button>`;
  const conPago=()=>$$('[data-paga]').forEach(b=>b.onclick=()=>h.pagar('test'));
  const seg=ap=>`<div class="seg" role="group" aria-label="Test">${APS.map(([k,t])=>`<button type="button" data-ap="${k}" class="${ap===k?'on':''}" aria-pressed="${ap===k}">${t}</button>`).join('')}</div>`;
  const cambia=k=>(k==='psi')!==PS?h.otra(k):PS||(deja(),ap=k,portada(),scrollTo(0,0));
  // Psicotécnico: el examen arriba y, debajo, cada tipo para practicarlo de diez en diez con su explicación.
  function portadaPsi(){vista='portada';h.lateral('psi');ap=M.sim?'sim':'tema';const r=M[ap],antes=[...M.d?.antes||[]].reverse();
    raiz(`<h2 class="sr">Psicotécnico</h2>${seg('psi')}${r?medias(r):`<section class="tt-hr"><div>${ultima(antes)}</div><div class="tt-co"><button type="button" class="btn" id="ttEm">Empezar</button></div></section>${antes.length>1?linea(antes):''}
      <h3 class="tt-h tt-exh">Practicar por tipos${pct(TEMAS)===null?'':'<span>Tus aciertos</span>'}</h3><ul class="ps-l">${TEMAS.map(t=>{const p=pct([t]);return `<li><button type="button" data-ti="${t}">${t}<span>${p===null?'':p+' %'}</span>${CH}</button></li>`}).join('')}</ul>`}`);
    if(M.d)gira=false;$$('[data-ap]').forEach(b=>b.onclick=()=>cambia(b.dataset.ap));const al=$('#ttAl');if(al)al.onclick=()=>{que=!que;gira=false;const y=scrollY;portadaPsi();scrollTo(0,y);$('#ttAl').focus({preventScroll:true})};
    const e=$('#ttEm');if(e)e.onclick=()=>empieza(e,true);$$('[data-ti]').forEach(b=>b.onclick=()=>empieza(b,false,[b.dataset.ti]));if(r)conMedias(r)}
  function conMedias(r){$('#ttSigue').onclick=()=>abre(r);const d=$('#ttTira');d.onclick=()=>{if(!d.dataset.s){d.dataset.s=1;d.textContent='¿Descartar?';return}delete M[ap];guarda();portada()}}
  function portada(){if(PS)return portadaPsi();const demo=!h.acceso();vista='portada';h.lateral(ap);delete M.demo;const sim=ap==='sim',rap=ap==='rap',r=M[ap],antes=[...M.d?.antes||[]].reverse();if(MO===1&&!flojos(datos(),BLOQUES))MO=0;
    raiz(`<h2 class="sr">Test</h2>${h.alumno?.()?'<p class="tt-alu">Estás viendo Test como un alumno sin acceso. <button type="button" id="ttAlu">Volver a mi Test</button></p>':''}${seg(ap)}`+
    (sim?(demo?`<section class="tt-hr"><div>${ultima([])}</div><div class="tt-co"><button type="button" class="btn tt-ce1" data-paga>${CA}Empezar</button></div></section>${pago(false)}${examen()}`:r?medias(r):`<section class="tt-hr"><div>${ultima(antes)}</div><div class="tt-co"><button type="button" class="btn" id="ttEm">Empezar</button></div></section>${antes.length>1?linea(antes):''}${examen()}`)
    :r?(demo?medias(r).replace('</section>','</section>'+pago(true)):medias(r)):ELI&&!rap?`<section class="tt-cv" aria-label="Cómo quieres hacerlo"><button type="button" class="tt-at" id="ttAtr" aria-label="Volver a los temas">${IZ}</button><div>${[['practica','Práctica','Ves la respuesta al contestar'],['simulacro','Simulacro','No ves la respuesta hasta terminar']].map(([v,t,d])=>`<button type="button" data-v="${v}">${t}<small>${d}</small></button>`).join('')}</div></section>`:`${duPortada()}<section class="tt-pt" aria-label="Temas">${demo?'':'<div class="tt-mt"><button type="button" data-mo="0">Un poco de todo</button><button type="button" data-mo="1">Lo que peor llevas</button></div>'}
        <div class="tt-ar">${ANILLO}<div class="tt-ce"><div role="group" aria-label="Cuántas preguntas"></div>preguntas</div></div><div class="tt-tb"><span class="sr" role="status"></span><button type="button" class="btn" id="ttEm">${demo?'Probar demo':'Empezar'}</button></div><div class="tt-tm" role="group"></div>${demo?pago(false):''}</section>`));
    {const b=$('#duVa');if(b)b.onclick=duAbre}conPago();{const b=$('#ttAlu');if(b)b.onclick=h.dejaAlumno}if(M.d||demo)gira=false;const re=s=>{const y=scrollY;portada();scrollTo(0,y);$(s)?.focus({preventScroll:true})},con=(a,f)=>$$(`[${a}]`).forEach(b=>b.onclick=()=>f(b.getAttribute(a),b));
    const al=$('#ttAl');if(al)al.onclick=()=>{que=!que;gira=false;re('#ttAl')};con('data-ap',k=>{if(k==='psi')return h.otra(k);ap=k;ELI=false;re(`[data-ap=${k}]`);scrollTo(0,0)});
    if($('.tt-an')){$$('.tt-an g').forEach(e=>{e.onclick=()=>toca(e.dataset.g);e.onkeydown=k=>{if(k.key==='Enter'||k.key===' '){k.preventDefault();toca(e.dataset.g)}}});con('data-mo',m=>modo(+m));ponTemas()}
    const e=$('#ttEm');if(e)e.onclick=()=>rap?rapidas(e):sim?empieza(e,true):(ELI=true,re('[data-v]'));con('data-v',(v,b)=>{M.aj.modo=v;empieza(b,false)});const at=$('#ttAtr');if(at)at.onclick=()=>{ELI=false;re('#ttEm')};if(r)conMedias(r)}
  async function empieza(b,sim,solo){if(ocup)return;ocup=true;b.disabled=true;
    const aj=solo?{modo:'practica',n:10}:{...M.aj},temas=sim?[]:solo||elegidos(),demo=!h.acceso();
    try{const r=await h.api(demo?'/demo':'/empezar',demo?{tipo:'tema',temas}:sim?{tipo:'sim'}:{tipo:'tema',temas,n:aj.n}),n=r.preguntas.length;
      const x={id:r.id,tipo:sim?'sim':'tema',modo:sim?'simulacro':aj.modo,temas,qs:r.preguntas,ord:r.preguntas.map(()=>baraja()),a:Array(n).fill(null),i:0,vis:[],dud:[],...(demo&&{demo}),...(sim&&{s:MINUTOS*60})};
      M[x.tipo]=x;SEL.clear();MO=0;VE=null;ELI=false;guarda();if(aqui())abre(x)}
    catch(e){h.aviso(e.message);b.disabled=false}ocup=false}

  // ----- Rápidas: se responde, se ve la buena y pasa sola. Cada una sale una vez: la fallada se apunta y sale al acabar, en «Para repasar» (Pedro, 23/12). No se guardan a medias.
  let RP=null;
  async function rapidas(b){if(ocup)return;ocup=true;b.disabled=true;const demo=!h.acceso(),temas=MO?elegidos():[],n=M.aj.nr;
    try{const r=await(demo?h.api('/demo',{tipo:'rap',temas:elegidos()}):h.api('/rapidas',{temas,n,peor:MO===1}));RP={demo,temas,qs:r.preguntas,cola:r.preguntas.map((_,i)=>i),v:{},ord:[0,1,2]};if(aqui()){vista='rap';otra()}}
    catch(e){h.aviso(e.message);b.disabled=false}ocup=false}
  const RAP=()=>RP.qs[RP.cola[0]],bien=()=>RP.qs.filter(q=>RP.v[q.id]===1).length;
  function otra(){if(!RP.cola.length)return finRap();RP.ya=null;RP.ord=baraja();pintaRap();scrollTo(0,0)}
  function pintaRap(){const q=RAP(),n=RP.qs.length,hechas=n-new Set(RP.cola).size,ya=RP.ya!==null;
    raiz(`<div class="tt-q"><div class="tt-rt"><button type="button" id="ttX" aria-label="Salir">${X}</button><b aria-label="${hechas} de ${n}">${hechas} <span>/ ${n}</span></b><span></span></div><div class="tt-rp" aria-hidden="true"><i style="transform:scaleX(${hechas/n})"></i></div>
      <div class="tt-en"><p class="enun">${esc(q.q)}</p></div><div class="tt-op" id="ttOp">${RP.ord.map((o,k)=>`<button type="button" class="op${ya?' rv'+(o===q.c?' okc':o===RP.ya?' koc':''):''}" data-o="${o}" ${ya?'aria-disabled="true"':''}><span class="ol" aria-hidden="true">${L[k]}</span><span class="ot">${esc(q.o[o])}</span></button>`).join('')}</div>
      <p class="sr" role="status">${ya?(RP.ya===q.c?'Correcta':'La buena es '+esc(q.o[q.c])):''}</p></div>`,'ra');document.body.classList.add('tt-r');
    $('#ttX').onclick=dejaRap;$$('#ttOp .op').forEach(b=>b.onclick=e=>{e.stopPropagation();RP.ya===null?elige(+b.dataset.o):sigue()});if(ya)$('.tt-q').onclick=sigue}
  // Acertada, pasa casi al momento; fallada, da tiempo a leer la buena. Un toque o cualquier atajo la adelanta.
  function elige(o){const q=RAP(),ok=o===q.c;RP.ya=o;RP.v[q.id]=ok?1:0;pintaRap();RP.t=setTimeout(sigue,ok?450:1800)}
  function sigue(){clearTimeout(RP?.t);if(!RP||vista!=='rap'||RP.ya===null)return;RP.cola.shift();otra()}
  function apunta(){if(RP?.demo)return;if(RP&&Object.keys(RP.v).length){M.vr={...M.vr,...RP.v};guarda()}enviaRap()}
  async function enviaRap(){if(enviaRap.va||!M.vr)return;enviaRap.va=true;const v=M.vr;try{await h.api('/rapidas/vistas',{v});if(M.vr===v)delete M.vr;guarda();refresca()}catch(e){if(e.estado===400){delete M.vr;guarda()}}enviaRap.va=false}
  function dejaRap(){apunta();clearTimeout(RP.t);RP=null;deja();portada();scrollTo(0,0)}
  function finRap(){apunta();vista='fin';const demo=RP.demo,n=RP.qs.length,b=bien(),mal=RP.qs.filter(q=>RP.v[q.id]===0);
    raiz(`<button type="button" class="tt-vu" id="ttVolver">${IZ}Volver a Test</button><section class="tt-hr"><div>${cifra(String(b),true)}<p class="tt-su">de ${n} acertadas</p></div><div class="tt-co"><button type="button" class="btn" id="ttEm">${demo?'Repetir':'Otras '+n}</button></div></section>${demo?pago(true):''}
      ${mal.length?`<h3 class="tt-h">Para repasar</h3><ul class="tt-rl">${mal.map(q=>`<li><span>${esc(q.q)}</span><b>${esc(q.o[q.c])}</b></li>`).join('')}</ul>`:''}`);document.body.classList.remove('tt-r');scrollTo(0,0);
    $('#ttVolver').onclick=()=>{RP=null;portada();scrollTo(0,0)};$('#ttEm').onclick=e=>rapidas(e.currentTarget);conPago()}

  // ----- Respondiendo
  function abre(r){R=r;vista='resp';anda();pregunta()}
  const est=i=>{const a=R.a[i];return a!==null?(R.modo==='practica'||vista==='fin'?(a===R.qs[i].c?'ok':'ko'):'m'):vista==='fin'||R.vis.includes(i)&&i!==R.i?'bl':''};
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
  const psiExp=(q,a)=>`<div class="ps-x">${a!==null&&a!==q.c?`<p><b>${esc(q.o[a].replace(/\.$/,''))}:</b> ${esc(q.fallo[a])}</p>`:''}<p>${esc(q.porque)}</p><div class="ps-f">${q.sol}</div><p class="ps-p">${esc(q.pie)}</p></div>
    <details class="ps-x ps-t" open><summary>Truco para ir más rápido</summary><ol>${TRUCO[q.psi].map((t,i)=>`<li>${t}${q.ej[i]?` <b>(${esc(q.ej[i])})</b>`:''}${t.endsWith('?')&&!q.ej[i]?'':'.'}</li>`).join('')}</ol></details>`;
  function pregunta(quieta){const i=R.i,q=R.qs[i],n=R.qs.length,pr=R.modo==='practica',a=R.a[i],ya=pr&&a!==null,ult=i===n-1,hechas=contestadas(R);if(!R.vis.includes(i))R.vis.push(i);guarda();const y=scrollY;
    raiz(`<div class="tt-q"><div class="tt-rt"><button type="button" id="ttX" aria-label="Salir">${X}</button><b aria-label="Pregunta ${i+1} de ${n}">${i+1} <span>/ ${n}</span></b>${R.tipo==='sim'?`<div><time id="ttRj" role="timer" aria-label="Tiempo que queda">${reloj(queda(R))}</time><button type="button" id="ttPa" aria-label="Pausa">${PA}</button></div>`:'<span></span>'}</div><div class="tt-rp" aria-hidden="true"><i style="transform:scaleX(${hechas/n})"></i></div>
    <div class="tt-en"><p class="enun">${esc(q.q)}${h.nota(q)}</p>${pr?'':`<button type="button" class="tt-du" id="ttDu" aria-pressed="${R.dud.includes(i)}" aria-label="Dudosa">${FL}</button>`}</div>${PS?psiDib(q):h.img(q)}
    <div class="tt-op${psiFila(q)}" id="ttOp">${R.ord[i].map((o,k)=>{const c=`t${q.id}-${o}`,b=`<button type="button" class="op${ya?' rv'+(o===q.c?' okc':o===a?' koc':''):a===o?' sel':''}${!ya&&h.tachada(c)?' des':''}" data-o="${o}" ${ya?'disabled':`aria-pressed="${a===o}"`}><span class="ol" aria-hidden="true">${L[k]}</span><span class="ot">${esc(q.o[o])}${ya&&o===a&&!PS?h.tuError(q,o):''}</span></button>`;return ya||PS?`<div class="opx">${b}</div>`:h.desc(c,q.o[o],b,L[k])}).join('')}</div>${ya?`<div id="ttEx">${PS?psiExp(q,a):h.explCorta(q,a)}</div>`:''}
    <div class="tt-rn${ult?' fin':''}"><button type="button" id="ttAn" aria-label="Anterior" ${i?'':'disabled'}>${IZ}<span>Anterior</span></button><button type="button" class="ma" id="ttMa">${MP}${pr?'Preguntas':`${hechas} de ${n}`}</button><button type="button" id="ttSi" class="sg${ult||a!==null?' si':''}" ${ult?'':'aria-label="Siguiente"'}>${ult?acaba():`<span>Siguiente</span>${DE}`}</button></div></div>
    <aside class="tt-pl${quieta?' ya':''}" aria-label="Preguntas">${hoja()}${cuenta()}<button type="button" class="btn${ult||hechas===n?'':' sec'}" id="ttFin">${acaba()}</button></aside>`,'re');
    scrollTo(0,quieta?y:0);
    $$('#ttOp .op').forEach(b=>b.onclick=()=>responde(+b.dataset.o));$$('.tt-hj button').forEach(b=>b.onclick=()=>ir(+b.dataset.i));pideEntrega($('#ttFin'));
    const d=$('#ttDu');if(d)d.onclick=()=>{R.dud=R.dud.includes(i)?R.dud.filter(x=>x!==i):[...R.dud,i];pregunta(true);$('#ttDu').focus({preventScroll:true})};
    $('#ttX').onclick=salir;const pa=$('#ttPa');if(pa)pa.onclick=pausa;$('#ttAn').onclick=()=>ir(i-1);$('#ttMa').onclick=mapa;$('#ttSi').onclick=()=>!ult?ir(i+1):hechas===n?entrega():mapa()}
  function responde(o){const i=R.i;if(R.modo==='practica'&&R.a[i]!==null)return;R.a[i]=R.a[i]===o?null:o;pregunta(true);$(`#ttOp [data-o="${o}"]:not(:disabled)`)?.focus({preventScroll:true})}
  function ir(i){if(i<0||i>=R.qs.length)return;R.i=i;pregunta()}
  function mapa(){const fin=vista==='fin',d=ventana(hoja()+(fin?'':`<button type="button" class="btn${contestadas(R)<R.qs.length?' sec':''}">${acaba()}</button>`),'Preguntas');d.querySelectorAll('.tt-hj button').forEach(b=>b.onclick=()=>{d.close();fin?mira(+b.dataset.i):ir(+b.dataset.i)});d.querySelector('[aria-current]').scrollIntoView({block:'center'});if(!fin)pideEntrega(d.querySelector('.btn'),()=>d.close())}
  // En pausa no se ve la pregunta: el tiempo parado no sirve para pensarla.
  function pausa(){pausada=true;para();const d=ventana(`<h2>En pausa</h2><p>Quedan ${reloj(queda(R))}</p><button type="button" class="btn">Seguir</button>`,'En pausa');d.classList.add('pa');d.querySelector('.btn').onclick=()=>d.close();d.addEventListener('close',()=>{pausada=false;anda()})}
  function salir(){const d=ventana(`<h2>¿Quieres salir?</h2><p>Se guarda y sigues donde lo dejaste.</p><button type="button" class="btn">Seguir</button><button type="button" class="btn sec">Salir</button>`,'Salir'),[a,b]=d.querySelectorAll('.btn');a.onclick=()=>d.close();b.onclick=()=>{d.close();ap=R.tipo;deja();portada();scrollTo(0,0)}}
  const pasa=k=>vista==='fin'?salta(k):ir(R.i+k);
  // Atajos: los números responden; las flechas cambian de pregunta.
  document.addEventListener('keydown',e=>{if(vista==='portada'||!aqui()||document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||e.repeat&&!e.key.startsWith('Arrow'))return;
    if(vista==='duelo'){const b=/^[1-4]$/.test(e.key)?$$('#duOp .op:not([disabled])')[e.key-1]:e.key==='ArrowRight'?$('#duSi'):e.key==='ArrowLeft'?$('#duAn'):null;if(b){e.preventDefault();b.click()}return}
    if(vista==='rap'){if(RP.ya!==null){if(/^(1|2|3|Enter| |ArrowRight)$/.test(e.key)){e.preventDefault();sigue()}}else if(/^[123]$/.test(e.key)){e.preventDefault();elige(RP.ord[e.key-1])}return}if(RP)return;
    if(e.key==='ArrowLeft')pasa(-1);else if(e.key==='ArrowRight')pasa(1);else if(vista==='fin')return;else if(/^[1-4]$/.test(e.key)&&e.key<=opciones)responde(R.ord[R.i][e.key-1]);else return;e.preventDefault()});
  let t0=null;app.addEventListener('touchstart',e=>{t0=aqui()&&e.target.closest('.tt-q')&&e.touches.length===1?e.touches[0]:null},{passive:true});
  app.addEventListener('touchend',e=>{if(!t0||vista==='portada'||vista==='duelo'||RP)return;const t=e.changedTouches[0],x=t.clientX-t0.clientX;if(Math.abs(x)>70&&Math.abs(t.clientY-t0.clientY)<45)pasa(x<0?1:-1)},{passive:true});

  // ----- Resultado
  function entrega(){const r=R;document.querySelectorAll('dialog.tt-d').forEach(d=>d.close());desde=0;delete M[r.tipo];if(!r.demo)M.envios.push({id:r.id,a:r.a});guarda();vista='fin';r.i=Math.max(0,r.a.findIndex((a,i)=>a!==r.qs[i].c));resultado();scrollTo(0,0);if(r.demo){duPon(duTanda(M.dd||{},r.qs.map(q=>q.id),r.a,r.qs.map(q=>q.c),duDia(),id=>+id).P);duTrae()}else envia(r)}
  // Los puntos llegan cuando el servidor ha corregido la tanda. Si falla la conexión, se reintenta al volver a Test.
  async function envia(r){if(envia.va)return envia.va;envia.va=(async()=>{for(const x of [...M.envios]){
      try{const p=await h.api('/acabar',x);M.envios=M.envios.filter(y=>y!==x);guarda();const mia=r?.id===x.id&&vista==='fin'&&aqui();if(mia&&p.cerrados?.length){r.cerrados=p.cerrados;$('.tt-tri').insertAdjacentHTML('afterend',duCerrados(r))}h.premia(x.id,[p.dia,p.puntuan,p.respondidas],mia?$('.tt-nt>b'):null)}
      catch(e){if(e.estado===400||e.estado===404){M.envios=M.envios.filter(y=>y!==x);guarda();continue}if(r)h.aviso('Sin conexión: tus puntos se sumarán cuando vuelva.');break}}})();
    try{await envia.va}finally{envia.va=null}if(r)refresca()}
  // Arriba, la nota en una franja. Debajo se repasan de una en una las falladas y en blanco (o todas, si no hay ninguna); la hoja abre cualquiera.
  const repaso=()=>{const m=R.qs.map((_,i)=>i).filter(i=>R.a[i]!==R.qs[i].c);return m.length?m:R.qs.map((_,i)=>i)};
  const vecina=k=>{const l=repaso();return k>0?l.find(i=>i>R.i):l.filter(i=>i<R.i).pop()};
  function salta(k){const i=vecina(k);if(i!==undefined)mira(i)}
  function mira(i){R.i=i;const y=scrollY;resultado();const q=$('.tt-q').getBoundingClientRect().top+scrollY-12;scrollTo(0,Math.min(y,q))}
  function resultado(){const r=R,n=r.qs.length,{ok,ko,bl,nota:x}=corregir(r.a,r.qs.map(q=>q.c)),i=r.i,q=r.qs[i],a=r.a[i],T={},l=repaso(),pos=l.indexOf(i),mal=ok<n;
    r.qs.forEach((q,i)=>{const t=T[q.t]||=[0,0];t[1]++;if(r.a[i]===q.c)t[0]++});
    const B=Object.entries(BLOQUES).map(([g,l])=>{const t=Object.keys(l).filter(k=>T[k]).map(k=>[k,...T[k]]).sort((p,q)=>p[1]/p[2]-q[1]/q[2]);return [g,t.reduce((s,y)=>s+y[1],0),t.reduce((s,y)=>s+y[2],0),t]}).filter(b=>b[2]).sort((p,q)=>p[1]/p[2]-q[1]/q[2]);
    const fila=(t,a,b)=>`<span>${t}</span><i style="--v:${a*100/b}%"></i><b>${a}/${b}</b>`,abiertos=$$('.tt-rg[open]').map(d=>d.dataset.g);
    raiz(`<button type="button" class="tt-vu" id="ttVolver">${IZ}Volver a Test</button><section class="tt-nt"><b aria-label="Nota: ${nota(x)} sobre 10">${nota(x)}</b><h2>${esc(nombre(r))}</h2><dl>${[[ok,'Aciertos','ok'],[ko,'Fallos','ko'],[bl,'En blanco','']].map(([v,t,c])=>`<div><dt><i class="${c}"></i>${t}</dt><dd>${v}</dd></div>`).join('')}</dl></section>${tri(ok,ko,bl)}${duCerrados(r)}${r.demo?pago(true):''}
    <div class="tt-fi"><div class="tt-q" data-noswipe><p class="tt-cu" role="status"><b>Pregunta ${i+1}</b>${mal&&pos>=0?`<span>${pos+1} de ${l.length} ${ko&&bl?'por repasar':ko?(l.length===1?'fallo':'fallos'):'en blanco'}</span>`:''}</p>
      <p class="enun">${esc(q.q)}${h.nota(q)}</p>${PS?psiDib(q):h.img(q)}<div class="tt-op${psiFila(q)}">${r.ord[i].map((o,k)=>`<div class="op rv${o===q.c?' okc':o===a?' koc':''}"><span class="ol" aria-hidden="true">${L[k]}</span><span class="ot">${esc(q.o[o])}${o===a&&!PS?h.tuError(q,o):''}</span>${o===a?'<span class="sr"> (tu respuesta)</span>':''}</div>`).join('')}</div><div id="ttEx">${PS?psiExp(q,a):h.expl(q)}</div>
      <div class="tt-rn"><button type="button" id="ttAn" aria-label="${mal?'Fallo anterior':'Anterior'}" ${vecina(-1)===undefined?'disabled':''}>${IZ}<span>Anterior</span></button><button type="button" class="ma" id="ttMa">${MP}Preguntas</button><button type="button" class="sg si" id="ttSi" aria-label="${mal?'Fallo siguiente':'Siguiente'}" ${vecina(1)===undefined?'disabled':''}><span>Siguiente</span>${DE}</button></div></div>
    <aside class="tt-pl" aria-label="Preguntas">${hoja()}</aside></div>
    <h3 class="tt-h">Por temas</h3><section class="tt-pn">${B.map(([g,a,b,t])=>`<details class="tt-rg" data-g="${g}" ${B.length===1||abiertos.includes(g)?'open':''}><summary>${fila(g,a,b)}${CH}</summary><ul>${t.map(y=>`<li>${fila(...y)}</li>`).join('')}</ul></details>`).join('')}</section>`);
    $('#ttAn').onclick=()=>salta(-1);$('#ttSi').onclick=()=>salta(1);$('#ttMa').onclick=mapa;$$('.tt-pl .tt-hj button').forEach(b=>b.onclick=()=>mira(+b.dataset.i));
    $('#ttVolver').onclick=()=>{ap=r.tipo;R=null;portada();scrollTo(0,0)};conPago()}

  // ----- El duelo (Pedro, 24/12/2026): los fallos, de cinco en cinco. Un día se compara lo que marcó con lo correcto; al siguiente se pregunta otra cosa del
  // mismo apartado. Qué toca lo dicen test-reglas.js y el servidor. M.du: lo de hoy · M.duq: por enviar · M.dd: los fallos de la demo, que solo viven aquí.
  let DU=null;
  const duDia=()=>Math.round(Date.parse(h.hoy()+'T00:00:00Z')/864e5),limpio=t=>t.trim().replace(/\.$/,''),duPar=x=>[x.v.o[x.m],x.v.o[x.v.c]].map(limpio);
  const duPon=P=>{const D={...M.dd};for(const k in P)P[k]?D[k]=P[k]:delete D[k];M.dd=D;guarda()};
  // El mayor tamaño de letra con el que caben los dos textos en w píxeles de ancho y al de alto.
  const talla=(T,w,al,s,min)=>{const n=Math.max(...T.map(t=>t.length)),p=Math.max(...T.join(' ').split(/\s+/).map(t=>t.length));while(s>=min&&!(p*s*.52<=w&&Math.ceil(n*s*.5/w)*s*1.05<=al))s--;return s<min?0:s};
  const BARRA='<svg class="du-l" viewBox="0 0 70 150" aria-hidden="true"><path pathLength="1" d="M68 2 2 148"/></svg>';
  async function duTrae(){const demo=!h.acceso(),t=demo?duelo(M.dd||{},duDia()):M.d?.duelo,s=t&&(t.preg.length||t.leer.length)?JSON.stringify([t,h.hoy()]):'';if((M.du?.s||'')===s||M.duq?.length)return;
    try{if(!s)delete M.du;else{const r=await h.api('/duelo',demo?{demo:true,preg:t.preg.map(Number),leer:t.leer.map(Number)}:{});if(demo)for(const x of [...r.preguntas,...r.parejas]){x.m=M.dd[x.k]?.[0]??0;x.leida=M.dd[x.k]?.[3]}M.du={...r,s}}
      guarda();if(aqui()&&vista==='portada'&&!ELI&&!document.querySelector('dialog[open]')&&!ocup){const y=scrollY;portada();scrollTo(0,y)}}catch(e){}}
  // Lo leído y lo respondido se guarda aquí y se envía; sin conexión, sale al volver.
  function duManda(ruta,datos){(M.duq||=[]).push([ruta,datos]);guarda();duEnvia()}
  async function duEnvia(){if(duEnvia.va)return duEnvia.va;return duEnvia.va=(async()=>{while(M.duq?.length){try{await h.api(...M.duq[0])}catch(e){if(e.estado!==400&&e.estado!==404)break}M.duq.shift();guarda()}})().finally(()=>{duEnvia.va=null})}
  function duPortada(){const u=M.du;if(ap==='sim'||!u||u.dia!==h.hoy())return '';const pr=u.preguntas,L=pr.length?pr:u.parejas,n=L.length;if(!n)return '';
    // También en Rápidas: así el anillo no salta al cambiar de apartado.
    // En grande, la pareja más corta. El orden cambia y no dice cuál es la buena.
    const x=L.reduce((a,b)=>Math.max(...duPar(b).map(t=>t.length))<Math.max(...duPar(a).map(t=>t.length))?b:a),T=duPar(x);if((x.k+duDia())%2)T.reverse();const s=talla(['¿'+T[0],T[1]+'?'],172,92,57,17)||16,hace=duDia()-x.leida;
    return `<button type="button" class="du-p" id="duVa" style="--s:${s}"><span class="du-a">¿${esc(T[0])}</span>${BARRA}<span class="du-b">${esc(T[1])}?</span><span class="du-pie"><span>${pr.length?(hace===1?'Lo leíste ayer':`Lo leíste hace ${hace} días`):n===1?'Lo has confundido':n===2?'Y otra que confundes':`Y otras ${n-1} que confundes`}</span><span>${Math.max(1,Math.ceil(pr.length*.4+u.parejas.length*.5))} min</span></span></button>`}
  function duAbre(){const u=M.du;if(!u)return;DU={preg:u.preguntas,leer:u.parejas,i:0,ya:null,v:{},paso:u.preguntas.length?'preg':'leer'};vista='duelo';duPinta()}
  const duCab=n=>`<div class="tt-rt"><button type="button" id="duX" aria-label="Salir">${X}</button><b aria-label="${DU.i+1} de ${n}">${DU.i+1} <span>/ ${n}</span></b><span></span></div>`;
  function duFuera(){DU=null;deja();portada();scrollTo(0,0);refresca()}
  function duPinta(quieta){const {paso,i}=DU,y=scrollY;let html,si=()=>{};
    if(paso==='preg'){const x=DU.preg[i],q=x.q,n=DU.preg.length,ya=DU.ya!==null;DU.ord||=q.o.map((_,k)=>k).sort(()=>Math.random()-.5);
      html=`${duCab(n)}<div class="tt-rp" aria-hidden="true"><i style="transform:scaleX(${(i+ya)/n})"></i></div><div class="tt-en"><p class="enun">${esc(q.q)}${h.nota(q)}</p></div>${h.img(q)}<div class="tt-op" id="duOp">${DU.ord.map((o,k)=>`<button type="button" class="op${ya?' rv'+(o===q.c?' okc':o===DU.ya?' koc':''):''}" data-o="${o}" ${ya?'disabled':''}><span class="ol" aria-hidden="true">${L[k]}</span><span class="ot">${esc(q.o[o])}${ya&&o===DU.ya?h.tuError(q,o):''}</span></button>`).join('')}</div><p class="sr" role="status">${ya?(DU.ya===q.c?'Correcta':'La buena es '+esc(q.o[q.c])):''}</p>${ya?h.explCorta(q,DU.ya)+`<div class="du-n"><button type="button" class="btn" id="duSi">${i<n-1?'Siguiente':'Terminar'}</button></div>`:''}`;
      si=()=>{DU.ya=DU.ord=null;if(++DU.i>=n){DU.i=0;DU.paso='fin'}duPinta()}}
    else if(paso==='fin'){const n=DU.preg.length,b=DU.preg.filter(x=>DU.v[x.k]).length,m=n-b,hay=DU.leer.length;
      html=`<h2 class="du-t">${b?`${b} ${b===1?'aclarada':'aclaradas'}`:''}${b&&m?',<br>':''}${m?`${m} ${m===1?'sigue':'siguen'} en duda`:''}</h2><ul class="du-f">${DU.preg.map(x=>{const [a,c]=duPar(x);return `<li class="${DU.v[x.k]?'si':''}"><span><s>${esc(a)}</s></span>${BARRA}<span>${esc(c)}</span></li>`}).join('')}</ul><div class="du-n"><button type="button" class="btn" id="duSi">${hay?(hay===1?'Leer la de hoy':`Leer las ${hay} de hoy`):'Volver a Test'}</button></div>`;
      si=()=>{if(!hay)return duFuera();DU.paso='leer';duPinta()}}
    else if(paso==='leer'){const x=DU.leer[i],n=DU.leer.length,T=duPar(x),s=talla(T,190,120,56,30),g=s||talla(T,285,125,28,18)||18,t=x.x;
      html=`${duCab(n)}<p class="enun du-q">${esc(x.v.q)}${h.nota(x.v)}</p>${h.img(x.v)}<div class="du-c${s?'':' lg'}" style="--s:${g}"><div class="du-m"><small>Marcaste</small><b>${esc(T[0])}</b>${x.v.fallo?.[x.m]?`<p>${esc(x.v.fallo[x.m])}</p>`:''}</div>${BARRA}<div class="du-e"><small>Es</small><b>${esc(T[1])}</b>${x.v.rec?`<p>${x.v.rec}</p>`:''}</div></div>
        ${t?`<div class="te-h du-x"><div class="cu">${h.temario(t[3])}</div>${t[3].includes('~')?'<button type="button" class="en">Ver el párrafo entero</button>':''}<p class="no">${esc(t[4]?t[2]:x.n)}</p></div>`:`<div class="du-x">${h.explCorta(x.v,x.v.c)}</div>`}
        <div class="du-n dos"><button type="button" id="duAn" aria-label="Anterior" ${i?'':'disabled'}>${IZ}</button><button type="button" class="btn" id="duSi">${i<n-1?'Siguiente':'Terminar'}</button></div>`;
      si=()=>{if(++DU.i>=n){DU.paso='leidas';const ids=DU.leer.map(x=>x.k);M.du.parejas=[];if(h.acceso())duManda('/duelo/leer',{ids});else duPon(Object.fromEntries(ids.filter(k=>M.dd?.[k]).map(k=>[k,[...M.dd[k].slice(0,3),duDia()]])));guarda()}duPinta()}}
    else{html=`<h2 class="du-t">${DU.leer.length===1?'Mañana, una pregunta sobre esto':'Mañana, una pregunta de cada una'}</h2><ul class="du-f una">${DU.leer.map(x=>`<li>${esc(x.n)}</li>`).join('')}</ul><div class="du-n"><button type="button" class="btn" id="duSi">Volver a Test</button></div>`;si=duFuera}
    raiz(`<section class="du" aria-label="Lo que confundes">${html}</section>`);scrollTo(0,quieta?y:0);
    const b=$('#duSi');if(b)b.onclick=si;const s=$('#duX');if(s)s.onclick=duFuera;const a=$('#duAn');if(a)a.onclick=()=>{DU.i--;duPinta()};const en=$('.du-x .en');if(en)en.onclick=()=>{$('.du-x .cu').classList.add('todo');en.remove()};
    $$('#duOp .op').forEach(b=>b.onclick=()=>{const x=DU.preg[DU.i],o=+b.dataset.o,ok=o===x.q.c;DU.ya=o;DU.v[x.k]=ok;M.du.preguntas=M.du.preguntas.filter(y=>y!==x);
      // En la demo, el fallo que se guarda es siempre el suyo: el servidor solo da los de la demo.
      if(h.acceso())duManda('/duelo/responde',{k:x.k,id:x.q.id,o});else{const e=M.dd?.[x.k];if(e)duPon(duResponde(M.dd,x.k,x.k,e[0],ok,duDia()))}guarda();duPinta(true);$('#duSi').focus({preventScroll:true})})}
  const duCerrados=r=>r.cerrados?.length?`<p class="du-k" role="status"><b>${r.cerrados.length===1?'Has cerrado un fallo anterior':`Has cerrado ${r.cerrados.length} fallos anteriores`}</b>${r.cerrados.filter(Boolean).map(esc).join(' · ')}</p>`:'';

  // ----- Datos del servidor: acceso, aciertos por tema y notas anteriores
  async function refresca(){if(!h.acceso())return duTrae();await duEnvia();try{const d=await h.api('');if(!d.acceso){deja();return h.sinAcceso()}const nuevo=JSON.stringify(d)!==JSON.stringify(M.d);M.d=d;guarda();if(nuevo&&aqui()&&vista==='portada'&&!document.querySelector('dialog[open]')&&!ocup){const y=scrollY;portada();scrollTo(0,y)}await duTrae()}catch(e){if(!M.d&&aqui()&&vista==='portada')h.aviso(e.message)}}
  return {
    // Abrir la pestaña. Si ya está puesta (la web se repinta sola al conectar), no se toca lo que se está haciendo; con otra (se acaba de perder el acceso), sí.
    abrir(otra){if(otra)deja();else if($('.tt'))return;portada();scrollTo(0,0);enviaRap();envia().then(refresca)},
    // Desde el menú lateral. cual: el que está abierto.
    cual:()=>PS?'psi':ap,apartado:cambia,
    refresca,
  };
}
