// Open (18/12/2026): el examen gratis del último sábado de cada mes. Qué preguntas tocan, el reloj y la nota los lleva el servidor
// (servidor/src/open.js); aquí se apunta uno, hace el examen y ve el ranking. Usa las piezas de test-pantalla.css.
// Las respuestas se guardan en este navegador en cada toque y en el servidor cada 2 minutos; si se acaba el tiempo, se entrega solo.
const L='ABCD',ic=(d,w=24)=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IZ=ic('<path d="m15 5-7 7 7 7"/>'),DE=ic('<path d="m9 5 7 7-7 7"/>'),X=ic('<path d="M6 6l12 12M18 6 6 18"/>'),MP=ic('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',20),SH=ic('<path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',21);
const BA=ic('<path d="M6 21V4M6 4h11l-2.500 4L17 12H6"/>',20);
// La impugnable (Pedro, 30/12/2026): en cada Open, una de las que puntúan está mal a propósito. Se avisa antes, sin decir cuál; al entregar se señala, y a las 21:00 se ve cuál era. No cuenta.
const AVISO=n=>`Una de las ${n} primeras preguntas está mal hecha a propósito y no cuenta para la nota. Al terminar te preguntaremos cuál es.`;
const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],mes=f=>MESES[f.slice(5,7)-1];
const nota=x=>x.toFixed(2).replace('.',','),mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`,dd=n=>String(n).padStart(2,'0');
// La mascota (Pedro, 30/12/2026): solo al entregar y con la nota. Nunca durante el examen. Dos posturas: la segunda entra sola al poco de verla.
const casa=(n,t,gr='')=>`<div class="opn-ca ${gr}"><span aria-hidden="true">${['a','b'].map(p=>`<img class="${p}" src="img/open-${n}-${p}.webp?v=1" alt="" width="${ANCHO[n]}" height="330">`).join('')}</span><p>${t}</p></div>`;
const ANCHO={entrega:615,copa:384,barra:453,escalera:583,mochila:475};
const segun=y=>y.p===1?casa('copa','La copa es tuya.'):y.nota>=7?casa('barra','Muy buena nota. No aflojes.'):y.nota>=5?casa('escalera','Vas bien. Repasa los fallos y subirás.'):casa('mochila','Arriba. Toca repasar los fallos.');
export const ENLACE='https://mefollolaviga.es/open';

// La Comunidad de Madrid tiene el suyo (h.bcm): 140 preguntas y 6 de reserva, 4 opciones, 146 minutos, y sin dúos ni tríos.
// h: lo que pone index.html → app, esc, admin() (ve la lista de apuntados), reglas() (las de dúos y tríos), inicio() (al inicio tras apuntarse; Pedro, 18/12), api(ruta,datos), publico() (sin sesión), sesion(), entrar(), expl(q), img(q), aviso(t), leer(k), guardar(k,x)
export function crear(h){
  const {app,esc}=h,$=s=>app.querySelector(s),{bcm}=h,P=bcm?140:90,RES=bcm?6:5,OPS=bcm?[0,1,2,3]:[0,1,2],RUTA=bcm?'#bcm/open':'#open',OPND=bcm?'opnD-bcm':'opnD',CLAVE=f=>'open-'+(bcm?'bcm-':'')+f,aqui=()=>location.hash===RUTA;
  let D=null,R=null,vista='portada',reloj=0,subido='';
  const raiz=(html,c='')=>{app.innerHTML=`<div class="tt ${c}">${c==='opn'?`<a class="cruz" href="${bcm?'#bcm/hoy':'#inicio'}" aria-label="Cerrar">${X}</a>`:''}${html}</div>`;document.body.classList.toggle('tt-r',c==='re')/* en el examen y en el repaso, sin el menú: tapaba «Siguiente» */};
  const deja=()=>{clearInterval(reloj);reloj=0;if(R){h.fuera?.sale(1);sube()}R=null;vista='portada';document.body.classList.remove('tt-r');document.querySelectorAll('dialog.tt-d').forEach(d=>d.remove())};
  addEventListener('hashchange',()=>{if(!aqui())deja()});
  function ventana(html,titulo){const d=document.createElement('dialog');d.className='tt-d';d.setAttribute('aria-label',titulo);d.innerHTML=html;d.onclick=e=>{if(e.target===d)d.close()};d.onclose=()=>setTimeout(()=>d.remove(),220);document.body.append(d);d.showModal();return d}
  async function comparte(){const f=D?.fecha,t=`Open gratis${bcm?' de la Comunidad de Madrid':''}${f?`${bcm?',':''} el sábado ${+f.slice(8)} de ${mes(f)}`:''}, ${bcm?'146 preguntas en 146':'con los temas nuevos: 95 preguntas en 95'} minutos, como el examen oficial. Apúntate:`;
    try{if(navigator.share)return await navigator.share({title:'Open gratis',text:t,url:h.enlace?.()||ENLACE});await navigator.clipboard.writeText(h.enlace?.()||ENLACE);h.aviso('Enlace copiado',true)}catch(e){}}

  // ----- Portada: como el cartel (Pedro, 18/12: «demasiado cargada» la versión larga)
  // Sale al momento con lo último que se vio (en memoria o guardado) y se rehace al llegar el servidor (Pedro, 18/12: «que cargue más rápido»).
  let pedido=0;async function portada(){vista='portada';pedido=Date.now();const ses=h.sesion(),viejo=D||h.leer(OPND);
    if(viejo?.fecha&&viejo.ses===ses&&!(viejo.estado==='ranking'&&viejo.intento)){D=viejo;pinta();app.querySelectorAll('.opn-pie button').forEach(b=>b.disabled=true)}
    try{const n=ses?await h.api(''):await h.publico();if(!aqui()||vista!=='portada')return;D={...n,ses};h.guardar(OPND,D)}
    catch(e){if(!aqui()||vista!=='portada')return;if(!D)return falla(e,portada)}
    pinta()}
  function falla(e,otra){app.innerHTML=`<p class="empty" role="alert">${esc(e.message)}</p><button type="button" class="go">Volver a intentarlo</button>`;const b=$('.go');b.onclick=()=>{b.disabled=true;otra()}}
  function pinta(){
    if(D.estado==='ranking'&&D.intento)return ranking(D.fecha);
    const f=D.fecha,dia=+f.slice(8),i=D.intento,hecho=i&&(i.entregado||Date.now()>=i.limite),boton=(t,id,dis)=>`<button type="button" class="btn opn-b" id="${id}" ${dis?'disabled':''}>${t}</button>`;
    const accion=!h.sesion()?boton('Apuntarme','opIn'):D.estado==='antes'?(D.apuntado?boton('Apuntado','',1):boton('Apuntarme','opAp'))
      :D.estado==='abierto'&&!i?boton('Empezar','opEm'):i&&!i.entregado&&Date.now()<i.limite?boton('Seguir','opEm')
      :`<p class="opn-m">${i?'Entregado. ':''}El ranking sale a las 21:00</p>${D.impugnable&&hecho?i.senalada==null?boton('Señalar la que estaba mal','opSn'):`<p class="opn-h">Has señalado la ${i.senalada+1}.</p>`:''}`;
    raiz(`<button type="button" class="opn-sh" id="opSh">${SH}<span>Compartir</span></button>
      <h2 class="opn-t"><span data-viaja="o1">Open</span><span data-viaja="o2">Gratis</span></h2><p class="opn-s">${bcm?'Comunidad de Madrid':'Con los temas nuevos'}</p>
      <p class="opn-f"><span data-viaja="o3">Sábado ${dia} de ${mes(f)}</span></p><p class="opn-h">${D.estado==='abierto'?'Abierto hasta las 20:00':'De 10:00 a 20:00'}</p>
      ${D.estado==='antes'?`<div class="opn-cd" role="timer" aria-label="Falta para que empiece" id="opCd"></div>`:''}
      <div class="opn-pie">${D.impugnable&&D.estado!=='cerrado'&&!hecho?`<p class="opn-im">${BA}<span>${AVISO(P)}</span></p>`:''}<p class="opn-l">${P+RES} preguntas · ${D.minutos} minutos · fallo −0,33</p>${accion}${h.admin?.()?`<button type="button" class="opn-n opn-ve" id="opVe">${D.apuntados} ${D.apuntados===1?'apuntado':'apuntados'} · ver quiénes</button>`:`<p class="opn-n">${D.apuntados} ${D.apuntados===1?'apuntado':'apuntados'}</p>`}
      ${h.equipo?.()?`<a class="opn-a" href="#equipo">${h.equipo()}</a>`:''}
      ${D.anterior&&D.estado==='antes'&&h.sesion()?`<button type="button" class="opn-a" id="opAnt">Resultados de ${mes(D.anterior)}</button>`:''}</div>`,'opn');
    llegaViaje(app,app.querySelectorAll('.opn>:not(.opn-t,.opn-f,.cruz)'));
    const cd=()=>{const e=$('#opCd');if(!e)return clearInterval(reloj);let m=Math.max(0,Math.floor((D.abre-Date.now())/6e4));if(!m&&aqui()&&Date.now()-pedido>15e3)return portada();   // si se acaba de preguntar, se espera: lo guardado puede seguir diciendo «antes»
     
      e.innerHTML=[[Math.floor(m/1440),'días'],[Math.floor(m/60)%24,'horas'],[m%60,'minutos']].map(([v,t])=>`<div><b>${dd(v)}</b><span>${t}</span></div>`).join('')};
    clearInterval(reloj);cd();reloj=setInterval(cd,2e4);
    $('#opSh').onclick=comparte;const on=(id,f)=>{const b=$(id);if(b)b.onclick=()=>f(b)};
    on('#opIn',h.entrar);on('#opVe',apuntados);on('#opAnt',()=>ranking(D.anterior));
    on('#opAp',async b=>{b.disabled=true;try{Object.assign(D,await h.api('/apuntar',{}));apuntado()}catch(e){h.aviso(e.message);b.disabled=false}});
    on('#opSn',async b=>{b.disabled=true;try{const r=await h.api('/senalar'),m=h.leer(CLAVE(f))||{};vista='senala';senala({preguntas:r.preguntas,ord:m.ord||r.preguntas.map(()=>OPS),s:m.s||[]},portada)}catch(e){h.aviso(e.message);b.disabled=false}});
    on('#opEm',b=>i?empieza(b):confirma(b))}
  // Al apuntarse, directo a Hoy, donde espera cómo va a competir; invitar va en el propio aviso (Pedro, 30/12: «tu propuesta»).
  function apuntado(){h.guardar(OPND,D);h.inicio();h.aviso(`Estás dentro. Te avisamos el sábado ${+D.fecha.slice(8)}.`,true,{t:'Invitar',va:comparte})}
  // Solo el administrador: quién se ha apuntado, por orden de llegada.
  async function apuntados(b){b.disabled=true;let r;try{r=await h.api('/apuntados?fecha='+D.fecha)}catch(e){h.aviso(e.message);b.disabled=false;return}b.disabled=false;
    const hora=t=>new Date(t).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    const d=ventana(`<h2>Apuntados al Open del ${+D.fecha.slice(8)} de ${mes(D.fecha)}</h2><p>${r.lista.length} ${r.lista.length===1?'persona':'personas'}</p><ol class="opn-ap">${r.lista.map(x=>`<li><span>${esc(x.nombre)}</span><small>${x.entrego?'Entregado':x.empezo?'Haciéndolo':hora(x.t)}</small></li>`).join('')}</ol><button type="button" class="btn sec">Cerrar</button>`,'Apuntados');
    d.querySelector('.btn').onclick=()=>d.close()}
  function confirma(b){const d=ventana(`<h2>¿Empiezas el Open?</h2><p>Tienes ${D.minutos} minutos desde ahora. El reloj no se para, aunque cierres la web. Solo se puede hacer una vez.</p>${D.impugnable?`<p>${AVISO(P)}</p><p class="opn-im">${BA}<span>Si sospechas de alguna, márcala con la bandera y sigue: al final las verás juntas.</span></p>`:''}<button type="button" class="btn">Empezar</button><button type="button" class="btn sec">Ahora no</button>`,'Empezar el Open'),[a,c]=d.querySelectorAll('.btn');
    a.onclick=()=>{d.close();empieza(b)};c.onclick=()=>d.close()}

  // ----- Examen
  async function empieza(b){b.disabled=true;
    try{const r=await h.api('/empezar',{ap:h.aparato?.()}),k=CLAVE(r.fecha),m=h.leer(k)||{};
      R={...r,k,a:m.a||r.a||Array(r.preguntas.length).fill(null),ord:m.ord||r.preguntas.map(()=>[...OPS].sort(()=>Math.random()-.5)),i:m.i||0,s:m.s||[]};subido=JSON.stringify([r.a,fuera()]);
      vista='examen';clearInterval(reloj);reloj=setInterval(tic,500);pregunta()}
    catch(e){h.aviso(e.message);b.disabled=false}}
  // Juego limpio (31/12): en qué preguntas se ha salido de la página, y cuánto (FUERA, en index.html). Salir a otra pantalla de la web también cuenta.
  const fk=()=>`${h.cuenta?.()}|${bcm?'bcm-':''}${R.fecha}|o`,fuera=()=>h.fuera?.todas(fk());
  const guarda=()=>h.guardar(R.k,{a:R.a,ord:R.ord,i:R.i,s:R.s});
  // Cada 2 minutos y al salir, lo que haya cambiado va al servidor: si el móvil se apaga, cuenta lo guardado.
  async function sube(){const f=fuera(),a=JSON.stringify([R.a,f]);if(a===subido)return;try{await h.api('/guardar',{a:R.a,f});subido=a}catch(e){}}
  let ultima=0;function tic(){if(!R)return;const s=Math.max(0,Math.ceil((R.limite-Date.now())/1e3)),e=$('#opRj');if(e){e.textContent=mmss(s);e.classList.toggle('poco',s<300)}
    if(!s){entrega(true);return}if(Date.now()-ultima>12e4){ultima=Date.now();sube()}}
  const hechas=()=>R.a.filter(x=>x!==null).length;
  function hoja(){return `<div class="tt-hj${bcm?' gr':''}" style="${bcm?'--rm:73;--rd:37;--cd:4;--op:4':'--rm:48;--rd:32;--cd:3'}">${R.a.map((a,i)=>`<button type="button" data-i="${i}" ${i===R.i?'aria-current="true"':''} aria-label="Pregunta ${i+1}${a!==null?', contestada':''}${i>=P?', de reserva':''}"><b>${i+1}</b>${R.ord[i].map(o=>`<i class="${o===a?'m':''}"></i>`).join('')}</button>`).join('')}</div>`}
  // «La intervención» (Pedro, 24/12): cinco seguidas sobre un mismo aviso, que se lee encima de cada una.
  const escena=(L,i)=>{const s=L[i].escena;if(!s)return '';const g=L.map((q,k)=>q.escena===s?k:-1).filter(k=>k>=0);return `<div class="opn-es"><b>La intervención <span>${g.indexOf(i)+1} de ${g.length}</span></b><p>${esc(s)}</p></div>`};
  function pregunta(){const i=R.i,q=R.preguntas[i],n=R.preguntas.length,a=R.a[i],ult=i===n-1;guarda();h.fuera?.mira(fk()+i);
    raiz(`<div class="tt-q"><div class="tt-rt"><button type="button" id="opX" aria-label="Salir">${X}</button><b aria-label="Pregunta ${i+1} de ${n}">${i+1} <span>/ ${n}</span></b><div>${D.impugnable&&i<P?`<button type="button" id="opSo" class="opn-so" aria-pressed="${R.s.includes(i)}" aria-label="Me parece la que está mal" title="Me parece la que está mal">${BA}</button>`:''}<time id="opRj" role="timer" aria-label="Tiempo que queda">${mmss(Math.max(0,Math.ceil((R.limite-Date.now())/1e3)))}</time></div></div><div class="tt-rp" aria-hidden="true"><i style="transform:scaleX(${hechas()/n})"></i></div>
      ${i>=P?'<p class="opn-r">De reserva: solo cuenta si se anula alguna</p>':''}${escena(R.preguntas,i)}<div class="tt-en"><p class="enun">${esc(q.q)}</p></div>${h.img(q)}
      <div class="tt-op">${R.ord[i].map((o,k)=>`<button type="button" class="op${a===o?' sel':''}" data-o="${o}" aria-pressed="${a===o}"><span class="ol" aria-hidden="true">${L[k]}</span><span class="ot">${esc(q.o[o])}</span></button>`).join('')}</div>
      <div class="tt-rn${ult?' fin':''}"><button type="button" id="opAn" aria-label="Anterior" ${i?'':'disabled'}>${IZ}<span>Anterior</span></button><button type="button" class="ma" id="opMa">${MP}${hechas()} de ${n}</button><button type="button" id="opSi" class="sg${ult||a!==null?' si':''}">${ult?'Entregar':`<span>Siguiente</span>${DE}`}</button></div></div>
      <aside class="tt-pl" aria-label="Preguntas">${hoja()}<button type="button" class="btn sec" id="opFin">Entregar</button></aside>`,'re');
    scrollTo(0,0);app.querySelectorAll('.tt-op .op').forEach(b=>b.onclick=()=>{const o=+b.dataset.o;R.a[i]=R.a[i]===o?null:o;pregunta();$(`[data-o="${o}"]`)?.focus({preventScroll:true})});
    $('#opAn').onclick=()=>ir(i-1);$('#opSi').onclick=()=>ult?pideEntrega():ir(i+1);$('#opMa').onclick=mapa;$('#opX').onclick=salir;const so=$('#opSo');if(so)so.onclick=()=>{R.s=R.s.includes(i)?R.s.filter(x=>x!==i):[...R.s,i];so.setAttribute('aria-pressed',R.s.includes(i));guarda()};$('#opFin').onclick=pideEntrega;app.querySelectorAll('.tt-pl .tt-hj button').forEach(b=>b.onclick=()=>ir(+b.dataset.i))}
  function ir(i){if(i<0||i>=R.preguntas.length)return;R.i=i;pregunta()}
  function mapa(){const d=ventana(hoja()+'<button type="button" class="btn sec">Entregar</button>','Preguntas');d.querySelectorAll('.tt-hj button').forEach(b=>b.onclick=()=>{d.close();ir(+b.dataset.i)});d.querySelector('[aria-current]')?.scrollIntoView({block:'center'});d.querySelector('.btn').onclick=()=>{d.close();pideEntrega()}}
  function pideEntrega(){const f=R.a.slice(0,P).filter(x=>x===null).length,d=ventana(`<h2>¿Entregas el Open?</h2><p>${f?`${f===1?'Queda 1 pregunta':`Quedan ${f} preguntas`} sin responder. `:''}Después ya no se puede cambiar.</p><button type="button" class="btn">Entregar</button><button type="button" class="btn sec">Seguir</button>`,'Entregar'),[a,b]=d.querySelectorAll('.btn');
    a.onclick=()=>{d.close();entrega()};b.onclick=()=>d.close()}
  function salir(){const d=ventana(`<h2>¿Quieres salir?</h2><p>El reloj sigue corriendo. Puedes volver y seguir mientras te quede tiempo.</p><button type="button" class="btn">Seguir</button><button type="button" class="btn sec">Salir</button>`,'Salir'),[a,b]=d.querySelectorAll('.btn');a.onclick=()=>d.close();b.onclick=()=>{d.close();deja();portada()}}
  async function entrega(solo){if(entrega.va||!R)return;entrega.va=1;clearInterval(reloj);reloj=0;document.querySelectorAll('dialog.tt-d').forEach(d=>d.remove());
    try{h.fuera?.mira('');await h.api('/guardar',{a:R.a,f:fuera(),entregar:true});const min=Math.max(1,Math.round((Date.now()-R.inicio)/6e4));h.guardar(R.k,D?.impugnable?{ord:R.ord,s:R.s}:null);h.entregado?.();const ex=R;R=null;vista='fin';const fin=k=>{
      raiz(`<h2 class="opn-f">Entregado</h2><p class="opn-h">${solo?'Se ha acabado el tiempo.':`Has tardado ${min} ${min===1?'minuto':'minutos'}.`}</p>${k>=0?`<p class="opn-h">Has señalado la ${k+1}.</p>`:''}<p class="opn-m">El ranking sale a las 21:00, cuando hayan acabado todos.</p>${casa('entrega','Buen trabajo. Ahora, a descansar.','gr')}<button type="button" class="btn sec opn-b" id="opVu">Volver</button>`,'opn');$('#opVu').onclick=portada};D?.impugnable?senala(ex,fin):fin()}
    catch(e){h.aviso(e.message);if(R&&Date.now()<R.limite){reloj=setInterval(tic,500);pregunta()}else{vista='fin';raiz(`<p class="opn-m" role="alert">${esc(e.message)}</p><button type="button" class="btn opn-b" id="opOt">Volver a intentarlo</button>`,'opn');$('#opOt').onclick=()=>entrega(solo)}}
    finally{entrega.va=0}}

  // Cuál estaba mal: las marcadas durante el examen salen delante. El examen ya está entregado: se puede dejar para luego, hasta las 21:00, desde la portada.
  function senala(ex,fin){let k=ex.s.length===1?ex.s[0]:null;scrollTo(0,0);
    raiz(`<h2 class="opn-f">Entregado</h2><p class="opn-se">¿Cuál era la que estaba mal?</p>${ex.s.length?`<div class="opn-ms"><span>Las que marcaste</span>${ex.s.map(i=>`<button type="button" data-k="${i}">${i+1}</button>`).join('')}</div>`:''}
      <div class="opn-nu" role="group" aria-label="Número de la pregunta">${Array.from({length:P},(_,i)=>`<button type="button" data-k="${i}">${i+1}</button>`).join('')}</div>
      <form class="opn-el"><div></div><button type="submit" class="btn opn-b" id="opSe" disabled>Elige una</button><button type="button" class="opn-a" id="opNo">No la he encontrado</button></form>`,'opn');
    const pinta=()=>{app.querySelectorAll('[data-k]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.k===k));if(k===null)return;const q=ex.preguntas[k],v=$('#opPq')?.value||'';$('.opn-el>div').innerHTML=`${escena(ex.preguntas,k)}<p class="opn-eq"><b>${k+1}</b>${esc(q.q)}</p><ol>${ex.ord[k].map(o=>`<li>${esc(q.o[o])}</li>`).join('')}</ol><label for="opPq">¿Qué le pasa? <small>Puedes dejarlo vacío</small></label><input id="opPq" maxlength="140" autocomplete="off" value="${esc(v)}">`;const b=$('#opSe');b.disabled=false;b.textContent=`Es la ${k+1}`};
    app.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{k=+b.dataset.k;pinta();$('.opn-el').scrollIntoView({block:'nearest',behavior:'smooth'})});pinta();$('#opNo').onclick=()=>fin();
    $('.opn-el').onsubmit=async e=>{e.preventDefault();const b=$('#opSe');b.disabled=true;try{fin((await h.api('/senalar',{i:k,por:$('#opPq').value.trim()})).i)}catch(x){h.aviso(x.message);b.disabled=false}}}

  // ----- Ranking y repaso
  // Tres clasificaciones (Pedro, 25/12): Solo, donde están todos, y dúos y tríos aparte. Se abre por la del equipo, si se fue en uno.
  async function ranking(f){vista='ranking';clearInterval(reloj);let r;try{r=await h.api(`/ranking?fecha=${f}${h.admin?.()?'&jefe':''}`)}catch(e){if(!aqui())return;if($('.opn'))h.aviso(e.message);else falla(e,()=>ranking(f));return}if(!aqui())return;h.guardar(CLAVE(f),null);
    const I=r.impugnable,E=r.equipos||{},T={1:r,2:E[2],3:E[3]};tabla(E[3]?.yo?3:E[2]?.yo?2:1);
    function tabla(n){const {yo:y,lista,total}=T[n]||{lista:[],total:0},fila=x=>`<li class="${y&&x.p===y.p?'yo':''}"><b>${x.p}</b><span>${esc(x.nombre)}${x.mismos?`<small>${x.mismos} ${x.mismos===1?'fallo calcado':'fallos calcados'}</small>`:''}</span>${x.caza?`<i role="img" aria-label="Encontró la que estaba mal" title="Encontró la que estaba mal">${BA}</i>`:''}<em>${nota(x.nota)}</em></li>`;
    raiz(`<button type="button" class="opn-sh" id="opSh">${SH}<span>Compartir</span></button><p class="opn-s">Open de ${mes(f)}${bcm?' · Comunidad':''}</p>
      ${bcm?'':`<div class="opn-tb">${['Solo','Dúos','Tríos'].map((t,i)=>`<button type="button" data-n="${i+1}" aria-pressed="${n===i+1}">${t}</button>`).join('')}</div>`}
      ${y?`<b class="opn-p" aria-label="Puesto ${y.p}">${y.p}</b><p class="opn-h">de ${total} · nota ${nota(y.nota)}</p><dl class="opn-ok"><div><dt>Aciertos</dt><dd>${y.ok}</dd></div><div><dt>Fallos</dt><dd>${y.ko}</dd></div><div><dt>En blanco</dt><dd>${y.bl}</dd></div></dl>${n===1?segun(y):''}`:`<p class="opn-m">${n===1?`No hiciste este Open. Se presentaron ${total}.`:total?`No fuiste en ${n===2?'dúo':'trío'}. Se ${total===1?'presentó 1':`presentaron ${total}`}.`:`No se presentó ningún ${n===2?'dúo':'trío'}.`}</p>`}
      ${y?.voto?`<div class="opn-vt">${y.voto.map((v,i)=>`<div><b>${v}</b><span>${(n===3?['te salvó el equipo','salvó tu voto','acertabas y no valió']:['sabíais los dos','sabías solo tú','sabía solo tu pareja'])[i]}</span></div>`).join('')}</div>`:''}
      ${n===1&&I?`<div class="opn-la"><p><b>La que estaba mal era la ${I.i+1}</b><span class="opn-qb">${BA}<span>${I.n?`La ${I.n===1?'encontró 1':`encontraron ${I.n}`} de ${total}.`:'No la encontró nadie.'} ${I.yo===I.i?'Tú también.':I.yo==null?'':`Tú señalaste la ${I.yo+1}.`}</span></span></p><button type="button" class="btn sec" id="opPo">Ver por qué</button></div>`:''}
      <ol class="opn-ls${n>1?' eqs':''}">${lista.map(fila).join('')}${y&&y.p>10?`<li class="hueco" aria-hidden="true">…</li>${fila(y)}`:''}</ol>
      ${n===1?y&&(y.ko||y.bl)?`<button type="button" class="btn sec opn-b" id="opRe">Repasar ${y.ko?`los ${y.ko} fallos`:'las de en blanco'}</button>`:'':`${y?'<button type="button" class="btn sec opn-b" id="opRe">Ver en qué no coincidisteis</button>':''}<button type="button" class="opn-a" id="opRg">Cómo funciona</button>`}`,'opn');
    $('#opSh').onclick=comparte;app.querySelectorAll('.opn-tb button').forEach(b=>b.onclick=()=>{tabla(+b.dataset.n);$('.opn-tb [aria-pressed=true]').focus({preventScroll:true})});const po=$('#opPo');if(po)po.onclick=()=>{const d=ventana(`<div class="opn-el"><p class="opn-eq"><b>${I.i+1}</b>${esc(I.q)}</p><ol>${I.o.map(o=>`<li>${esc(o)}</li>`).join('')}</ol></div><p class="opn-pq">${esc(I.porque)}</p><p>Anulada para todos: cuenta la ${P+1}.</p>${I.dicen?.length?`<h3>Qué ha señalado cada uno</h3><ol class="opn-ap">${I.dicen.map(x=>`<li><span>${esc(x.nombre)}${x.por?`: ${esc(x.por)}`:''}</span><small>La ${x.i+1}</small></li>`).join('')}</ol>`:''}<button type="button" class="btn sec">Cerrar</button>`,'La que estaba mal');d.querySelector('.btn').onclick=()=>d.close()};const g=$('#opRg');if(g)g.onclick=h.reglas;
    const b=$('#opRe');if(b)b.onclick=async()=>{b.disabled=true;try{repaso(await h.api(`/ranking?fecha=${f}&repaso=1`),f,n>1)}catch(e){h.aviso(e.message);b.disabled=false}}}}
  // Con equipo: las preguntas en las que no marcaron todos lo mismo, quién marcó cada una y qué valió.
  function repaso(r,f,eq){const G=eq&&r.equipo?.gente,I=r.impugnable,l=r.preguntas.map((_,i)=>i).filter(i=>(I?i<=P&&i!==I.i:i<P)&&(G?G.some(x=>x.a[i]!==G[0].a[i]):r.a[i]!==r.preguntas[i].c));let k=0;
    if(!l.length){h.aviso('Marcasteis lo mismo en todas.',true);return ranking(f)}
    const pinta=()=>{const i=l[k],q=r.preguntas[i],a=r.a[i],v=G&&r.equipo.hoja[i],blanco=G?G.filter(x=>x.a[i]===null).map(x=>x.nombre):[];
      raiz(`<div class="tt-q"><p class="tt-cu" role="status"><b>Pregunta ${i+1}</b><span>${k+1} de ${l.length}</span></p>${G?`<p class="opn-vo ${v===null?'':v===q.c?'si':'no'}">${v===null?'Se queda en blanco':v!==q.c?'El equipo falló':a===q.c?'El equipo acertó':'Te salvó el equipo'}</p>`:''}${escena(r.preguntas,i)}<p class="enun">${esc(q.q)}</p>${h.img(q)}
        <div class="tt-op">${OPS.map(o=>`<div class="op rv${o===q.c?' okc':(G?v!==null&&v!==q.c&&G.some(x=>x.a[i]===o):o===a)?' koc':''}"><span class="ol" aria-hidden="true">${L[o]}</span><span class="ot">${esc(q.o[o])}</span>${G?`<span class="opn-qn">${G.filter(x=>x.a[i]===o).map(x=>`<i>${esc(x.nombre)}</i>`).join('')}</span>`:o===a?'<span class="sr"> (tu respuesta)</span>':''}</div>`).join('')}</div>${blanco.length?`<p class="opn-n">En blanco: ${esc(blanco.join(', '))}</p>`:''}<div id="opEx">${q.porque?h.expl(q):`<p class="src">Fuente: ${esc(q.f)}</p>`}</div>
        <div class="tt-rn"><button type="button" id="opAn" ${k?'':'disabled'}>${IZ}<span>Anterior</span></button><button type="button" class="ma" id="opVu">Ranking</button><button type="button" class="sg si" id="opSi" ${k<l.length-1?'':'disabled'}><span>Siguiente</span>${DE}</button></div></div>`,'re');
      scrollTo(0,0);$('#opAn').onclick=()=>{k--;pinta()};$('#opSi').onclick=()=>{k++;pinta()};$('#opVu').onclick=()=>ranking(f)};
    pinta()}

  return {abrir(){if(vista==='examen'&&R)return pregunta();portada()}};
}
