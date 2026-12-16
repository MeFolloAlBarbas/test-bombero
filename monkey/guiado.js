// Configuración guiada (11/12): unas pocas preguntas para quien empieza y no sabe qué tocar.
// planGuiado() calcula el plan (sin tocar el DOM, con pruebas en tests/guiado.test.js) y abrirGuiado() enseña las pantallas.
// Cifras de la simulación del agente del algoritmo (v8, 10.000 tarjetas, semana L–V entera, sábado media, domingo descanso;
// ver claude/agente-algoritmo-progreso.md):
//  - mientras entran las nuevas, la carga diaria ronda 14 veces las nuevas del día, sea cual sea el tope;
//  - con todas dentro, cada día de estudio se ve 1 de cada DIV[tope] tarjetas;
//  - una hora de estudio da para unas 400 respuestas (unos 9 s cada una).
import '../texto.js?v=1797101773';
export const RESP_HORA=400,CARGA_POR_NUEVA=14,TARJETAS_POR_DEFECTO=300;
// 12/12 (Pedro): la pregunta va en tarjetas al día, no en horas. «minutos» se acepta aún (ajustes antiguos): 1 h ≈ 400 tarjetas.
export const CARTAS={a:2000,b:7000,c:12000,d:5000};
export const TOPES=[16,30,45];
// FALLOS (12/12): en cuántos repasos se falla uno, con todas las tarjetas ya en el tope (simulación de 600 días: 5,1 %, 7,3 % y 7,5 %).
// Modelo general (FSRS), no medido con usuarios de la web: en una oposición, con datos parecidos entre sí, la diferencia real puede ser mayor.
// FSRS (12/12, misma simulación con retención 0,9 y el tope como máximo): con 16 días hace lo mismo que Monkey; con 30 y 45 repasa un 10 % y un 20 % menos y falla algo más (7,9 % y 9,6 % frente a 7,6 % y 8,1 %).
const DIV={16:10.2,30:16.3,45:18.7},FALLOS={16:20,30:14,45:13},DIV_FSRS={16:10.2,30:17.9,45:22.6},FALLOS_FSRS={16:20,30:13,45:11};
const DAY=864e5;
// Consejo de Pedro (12/12): para julio ya hay que sabérselo casi todo. Meta: todas las nuevas dentro antes del 1 de julio siguiente.
export function consejoJulio({nuevas,fin,semana,hoy=new Date()}){const h=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate());
  let j=new Date(h.getFullYear(),6,1);if(j<=h)j=new Date(h.getFullYear()+1,6,1);const julio=clave(j);
  let dias=0;for(let d=new Date(h.getTime()+DAY);d<j;d=new Date(d.getTime()+DAY))dias+=Math.max(0,Number(semana?.[d.getDay()])||0);
  const hace=Math.ceil(Number(nuevas)/Math.max(1,dias));return {julio,aTiempo:!!fin&&fin<julio,nuevasDia:hace,cargaDia:hace*CARGA_POR_NUEVA};}
const peso=s=>[1,2,3,4,5,6,0].reduce((a,k)=>a+Math.max(0,Number(s?.[k])||0),0);
const clave=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const desdeClave=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d);};

// Valor de una tabla por tope (16, 30, 45) para cualquier otro máximo: en línea recta entre los dos más cercanos.
const entre=(T,x)=>{const t=Math.max(16,Math.min(45,x)),[a,b]=t<=30?[16,30]:[30,45];return T[a]+(T[b]-T[a])*(t-a)/(b-a);};
export function planGuiado({cartas=5000,tarjetas=null,minutos=null,semana={1:1,2:1,3:1,4:1,5:1,6:1,0:0},examen=null,tope=null,nuevasDia=null,metodo='monkey',hoy=new Date()}={}){
  const W=peso(semana)||1,cap=Math.round(Number(tarjetas)||(Number(minutos)?Number(minutos)/60*RESP_HORA:TARJETAS_POR_DEFECTO)),hoy0=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate());
  const fs=metodo==='fsrs',alDia=tp=>Math.round(cartas/entre(fs?DIV_FSRS:DIV,tp)*5.5/W),cabe=tp=>alDia(tp)<=cap*.85;
  const opciones=TOPES.map(t=>({tope:t,alDia:alDia(t),fallos:(fs?FALLOS_FSRS:FALLOS)[t],cabe:cabe(t)}));
  const cabe16=cabe(16),elegido=Number(tope)>=2?Number(tope):(cabe16?16:(TOPES.find(cabe)||45));
  // Nuevas al día: con fecha de examen, las justas para tenerlas todas dentro al 60 % del tiempo; sin fecha, las que caben.
  let nuevas,prisa=false;const ex=examen?desdeClave(examen):null;
  if(ex&&ex>hoy0){const dias=Math.round((ex-hoy0)/DAY)*W/7;nuevas=Math.ceil(cartas/Math.max(1,dias*.6));prisa=nuevas*CARGA_POR_NUEVA>cap*1.1;}
  else nuevas=Math.floor(cap/CARGA_POR_NUEVA);
  nuevas=Math.max(5,Math.min(cartas,Number(nuevasDia)||nuevas));if(nuevasDia)prisa=false;
  // Día en que terminan las nuevas, contando la jornada de cada día (media jornada = la mitad de nuevas).
  const finCon=nd=>{let quedan=cartas,d=new Date(hoy0);for(let i=0;i<6000&&quedan>0;i++){d=new Date(d.getTime()+DAY);const f=Math.max(0,Number(semana[d.getDay()])||0);quedan-=nd*f;if(quedan<=0)return clave(d);}return null;};
  const fin=finCon(nuevas),finQueCabe=finCon(Math.max(1,Math.floor(cap/CARGA_POR_NUEVA)));
  const prev=[];for(let i=1;i<=16;i++){const x=new Date(hoy0.getTime()+i*DAY),f=Math.max(0,Number(semana[x.getDay()])||0);
    const n=Math.round(nuevas*f),total=Math.round(nuevas*CARGA_POR_NUEVA*f*Math.min(1,.45+i*.07));prev.push({dia:clave(x),wd:x.getDay(),f,nuevas:n,repasos:Math.max(0,total-n)});}
  return {julio:consejoJulio({nuevas:cartas,fin,semana,hoy:hoy0}),finQueCabe,sinRepasar:Math.max(0,alDia(elegido)-cap),luegoNoCabe:alDia(elegido)>cap*1.1,cartas,tarjetas:cap,cap,semana,examen:ex&&ex>hoy0?examen:null,tope:elegido,cabe16,opciones,nuevas,alDia:Math.round(nuevas*CARGA_POR_NUEVA),despues:alDia(elegido),fallos:Math.round(entre(fs?FALLOS_FSRS:FALLOS,elegido)),fin,prisa,prevision:prev};
}

// ===== Pantallas =====
const ICO_ATRAS='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
const ICO_TIP='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg>';
const consejoHTML=c=>c.aTiempo?`<p class="mk-g-consejo">${ICO_TIP}<span>Antes de julio tendrás todas las nuevas dentro: así llegas sabiéndote casi todo.</span></p>`:`<p class="mk-g-consejo">${ICO_TIP}<span><b>Consejo:</b> para julio deberías sabértelo casi todo. Harían falta ≈ ${fmt(c.nuevasDia)} nuevas al día (≈ ${fmt(c.cargaDia)} tarjetas al día).</span></p>`;
// Temario incompleto (12/12, Pedro): con solo unos pocos de sus mazos, los avisos de «no llegas» y el consejo de julio no dicen
// nada útil (parecería que hay pocas tarjetas). Entonces sale solo esta línea; con todos o casi todos (≥ 80 %), los avisos de siempre.
const parcialHTML=tm=>`<p class="mk-g-consejo">${ICO_TIP}<span>Tienes ${fmt(tm.tengo)} de ${fmt(tm.total)} temas. Cuando tengas todos, el plan te dirá si llegas a julio.</span></p>`;
const ICO_OK='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const LETRA={1:'L',2:'M',3:'X',4:'J',5:'V',6:'S',0:'D'},NOMBRE={1:'lunes',2:'martes',3:'miércoles',4:'jueves',5:'viernes',6:'sábado',0:'domingo'};
const fmt=n=>Number(n).toLocaleString('es-ES',{useGrouping:'always'});
const fecha=k=>k?desdeClave(k).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:desdeClave(k).getFullYear()!==new Date().getFullYear()?'numeric':undefined}):'—';
// «¿Cuántas tarjetas al día puedes hacer?» (Pedro, 16/12): cada respuesta dice cuándo acabas y cada cuánto vuelve una tarjeta.
export const CARGAS=[300,500,800,1200];
const capDe=v=>Number(v)||TARJETAS_POR_DEFECTO;
const mesDe=k=>desdeClave(k).toLocaleDateString('es-ES',{month:'long',year:'numeric'});
// Elige el máximo entre repasos para una carga: el más corto (se olvida menos) con el que se llega a la meta; si con ninguno, el que
// acaba antes, y solo se alarga el máximo si adelanta más de un mes. porTope: Map(tope → Map(carga → {dias,fin}|null)).
export function elegirCarga(porTope,n,meta){let mejor=null;for(const [tope,res] of [...porTope].sort((a,b)=>a[0]-b[0])){const x=res.get(n);if(!x)continue;const o={n,tope,dias:x.dias,fin:x.fin,aTiempo:x.fin<=meta};
    if(o.aTiempo)return o;if(!mejor||o.dias<mejor.dias-30)mejor=o;}return mejor;}
// «No lo sé»: la carga más pequeña con la que se llega a la meta; si con ninguna, la que antes acaba.
export function cargaSugerida(porTope,meta){const L=CARGAS.map(n=>elegirCarga(porTope,n,meta)).filter(Boolean);return L.find(o=>o.aTiempo)||L.at(-1)||null;}
// Mandos de «Tu plan» (Pedro, 16/12): barra con − y +. Al moverlos solo se repinta el resultado, para no soltar la barra.
const mando=(id,texto,v,min,max,unidad='')=>`<div class="mk-g-mando"><div><span>${texto}</span><b data-v="${id}">${fmt(v)}${unidad}</b></div><div><button type="button" data-paso="${id}" data-d="-1" aria-label="${texto}: menos">−</button><input type="range" data-mando="${id}" data-unidad="${unidad}" min="${min}" max="${max}" value="${v}" aria-label="${texto}"><button type="button" data-paso="${id}" data-d="1" aria-label="${texto}: más">+</button></div></div>`;
// mover(id,valor) recalcula y devuelve el HTML del resultado.
function ponMandos(box,mover){let t=0;const pon=inp=>{const v=Number(inp.value);box.querySelector(`[data-v="${inp.dataset.mando}"]`).textContent=fmt(v)+inp.dataset.unidad;clearTimeout(t);
    t=setTimeout(()=>{const z=box.querySelector('[data-res]');if(z&&inp.isConnected)z.innerHTML=mover(inp.dataset.mando,v);},inp.dataset.mando==='tope'?160:0);};
  box.querySelectorAll('[data-mando]').forEach(i=>i.oninput=()=>pon(i));
  box.querySelectorAll('[data-paso]').forEach(b=>b.onclick=e=>{e.stopPropagation();const i=box.querySelector(`[data-mando="${b.dataset.paso}"]`);i.value=Number(i.value)+Number(b.dataset.d);pon(i);});}
const TOPE_MIN=14,TOPE_MAX=60;
const cargaOpt=(n,on,linea,detalle,mal)=>`<button type="button" class="mk-g-opt mk-g-carga${on?' on':''}" data-t="${n}"><b>${n?fmt(n):'No lo sé'}</b><span class="mk-g-two"><span class="${mal?'warn':''}">${linea}</span>${detalle?`<small>${detalle}</small>`:''}</span></button>`;

// Devuelve una promesa con el plan elegido, o null si se cierra. inicial: {cartas,semana,examen}; con «cartas» (ya importadas) no se pregunta cuántas.
export function abrirGuiado(root,inicial={}){return new Promise(resolve=>{
  if(!root)return resolve(null);root.querySelector('.mk-sheet-wrap')?.remove();
  const temario=inicial.temario&&!inicial.temario.completo?inicial.temario:null;
  // Método (12/12, Pedro): al repetir el cuestionario se pregunta, con el que ya usa marcado; la primera vez, Monkey sin preguntar.
  const preguntaMetodo=!!inicial.preguntarMetodo;
  const st={metodo:inicial.metodo==='fsrs'?'fsrs':'monkey',cartas:Number(inicial.cartas)||0,paso:preguntaMetodo?6:Number(inicial.cartas)>0?2:0,n:inicial.n||null,t:inicial.tarjetas||null,semana:{1:1,2:1,3:1,4:1,5:1,6:1,0:0,...(inicial.semana||{})},examen:inicial.examen||'',sinExamen:false,tope:preguntaMetodo&&TOPES.includes(Number(inicial.tope))?Number(inicial.tope):null/* la primera vez, el que pida la carga elegida */};
  delete st.semana.dates;st.aj={};
  const w=document.createElement('div');w.className='mk-sheet-wrap mk-guiado-wrap';
  w.innerHTML='<div class="mk-sheet mk-guiado" role="dialog" aria-modal="true" aria-label="Configurar Monkey"></div>';
  const box=w.firstChild;
  const plan=()=>planGuiado({cartas:st.cartas||CARTAS[st.n||'d'],tarjetas:capDe(st.t),semana:st.semana,examen:st.examen||null,tope:st.paso===5&&st.aj.tope||st.tope,nuevasDia:st.paso===5?st.aj.nuevas:null,metodo:st.metodo});
  const pasos=()=>{let ps=plan().cabe16||preguntaMetodo?[0,2,1,3,5]:[0,2,1,3,4,5];if(st.cartas)ps=ps.slice(1);return preguntaMetodo?[6,4,...ps]:ps;};
  const puede=()=>[st.n!=null,st.t!=null,peso(st.semana)>0,!!st.examen||st.sinExamen,true,true,true][st.paso];
  const titulo=t=>`<h3 class="mk-g-h">${t}</h3><span class="mk-g-bar" aria-hidden="true"></span>`;
  const opt=(on,html,extra='')=>`<button type="button" class="mk-g-opt${on?' on':''}" ${extra}>${html}<span class="mk-g-ok">${ICO_OK}</span></button>`;
  const resultado=p=>{const mx=Math.max(1,...p.prevision.map(x=>x.nuevas+x.repasos)),h=v=>Math.round(v/mx*92);
      return `<div class="mk-g-glass"><div><b class="mk-g-num">≈ ${fmt(p.alDia)}</b><span>al día</span></div><small>mientras entran las nuevas${p.fin?`, hasta el ${fecha(p.fin)}`:''}</small><div class="mk-g-luego"><b>≈ ${fmt(p.despues)}</b><span>al día después</span></div></div>`+
      (temario?'':(p.prisa?`<p class="mk-g-aviso"><b>No llegas al examen con ${fmt(p.cap)} al día.</b> Harían falta ≈ ${fmt(p.alDia)}. Con ${fmt(p.cap)} terminarías las nuevas el ${fecha(p.finQueCabe)}, después del examen.</p>`:p.luegoNoCabe?`<p class="mk-g-aviso"><b>Cuando estén todas dentro te tocarán ≈ ${fmt(p.despues)} al día.</b> Con ${fmt(p.cap)}, cada día se te quedarían ≈ ${fmt(p.sinRepasar)} sin repasar y las irías olvidando.</p>`:''))+
      `<div class="mk-g-rows">${preguntaMetodo?`<div><span>Método</span><b>${st.metodo==='fsrs'?'FSRS de Anki':'Monkey'}</b></div>`:''}<div><span>Terminas las nuevas</span><b>${fecha(p.fin)}</b></div></div>`+(temario?parcialHTML(temario):consejoHTML(p.julio))+
      `<div class="mk-g-chart" role="img" aria-label="Previsión de los próximos 16 días">${p.prevision.map(x=>x.f>0?`<div><i class="rv" style="height:${h(x.repasos)}px"></i><i class="nw" style="height:${h(x.nuevas)}px"></i></div>`:'<div><i class="rest"></i></div>').join('')}</div><div class="mk-g-days">${p.prevision.map(x=>`<span>${LETRA[x.wd]}</span>`).join('')}</div>`;};
  const mandosGuiado=p=>{const base=planGuiado({cartas:p.cartas,tarjetas:p.cap,semana:st.semana}).julio.nuevasDia,necesarias=p.examen?planGuiado({cartas:p.cartas,tarjetas:1e6,semana:st.semana,examen:p.examen}).nuevas*.6:base,min=Math.max(5,Math.min(p.nuevas,Math.ceil(necesarias)));
    return `<div class="mk-g-mandos">${mando('nuevas','Nuevas al día',p.nuevas,min,Math.max(min,Math.min(p.cartas,Math.max(p.nuevas*2,min*2))))}${mando('tope','Repaso, como mucho cada',p.tope,Math.min(TOPE_MIN,p.tope),Math.max(TOPE_MAX,p.tope),' días')}</div>`;};
  function pinta(){
    const p=plan(),ps=pasos(),i=ps.indexOf(st.paso);
    const puntos=ps.slice(0,-1).map((x,j)=>`<span class="mk-g-dot${j===i?' cur':''}${j<=i||st.paso===5?' on':''}"></span>`).join('');
    let cuerpo='';
    if(st.paso===6)cuerpo=titulo('¿Qué método prefieres?')+`<div class="mk-g-list">${opt(st.metodo==='monkey','<span class="mk-g-two"><b>Monkey <em class="mk-g-lema">Repaso constante</em></b><small>Cada acierto sube la tarjeta un escalón y cada fallo la baja unos pocos, sin volver al principio. Repasas todo a menudo, porque no deja que ninguna pase mucho tiempo sin salir.</small></span>','data-metodo="monkey"')}${opt(st.metodo==='fsrs','<span class="mk-g-two"><b>FSRS de Anki <em class="mk-g-lema">Repaso justo a tiempo</em></b><small>Aprende de tus respuestas y te saca cada tarjeta justo antes de que la olvides. Haces menos repasos, porque deja descansar más las que dominas.</small></span>','data-metodo="fsrs"')}</div>`;
    else if(st.paso===0)cuerpo=titulo('¿Cuántas tarjetas vas a estudiar?')+`<div class="mk-g-list">${[['a','Menos de 3.000'],['b','3.000 – 10.000'],['c','Más de 10.000'],['d','No lo sé']].map(([v,l])=>opt(st.n===v,`<span>${l}</span>`,`data-n="${v}"`)).join('')}</div>`;
    else if(st.paso===1)cuerpo=titulo('¿Cuántas tarjetas al día puedes hacer?')+`<div class="mk-g-list">${CARGAS.map(v=>{const q=planGuiado({cartas:st.cartas||CARTAS[st.n||'d'],tarjetas:v,semana:st.semana,tope:preguntaMetodo?st.tope:null,metodo:st.metodo});
      return cargaOpt(v,st.t===v,q.luegoNoCabe?'No te da para repasarlas todas':`Acabas en ${mesDe(q.fin)}`,q.luegoNoCabe?`Al final te tocarían ≈ ${fmt(q.despues)} al día`:`Repaso, como mucho cada ${q.tope} días`,q.luegoNoCabe);}).join('')}${cargaOpt(0,st.t===0,`Empieza con ${fmt(TARJETAS_POR_DEFECTO)}`,'Lo puedes cambiar cuando quieras')}</div>`;
    else if(st.paso===2)cuerpo=titulo('¿Qué días estudias?')+`<div class="mk-g-week">${[1,2,3,4,5,6,0].map(k=>{const v=Number(st.semana[k]);return `<button type="button" class="mk-g-day ${v===1?'full':v===.5?'half':'rest'}" data-d="${k}" aria-label="${NOMBRE[k]}: ${v===1?'jornada entera':v===.5?'media jornada':'descanso'}">${LETRA[k]}</button>`;}).join('')}</div><div class="mk-g-leg"><span><i class="mk-g-sw full"></i>Entera</span><span><i class="mk-g-sw half"></i>Media</span><span><i class="mk-g-sw rest"></i>Descanso</span></div>`;
    else if(st.paso===3)cuerpo=titulo('¿Tienes fecha de examen?')+`<label class="mk-g-date">Fecha<input type="date" class="mk-sheet-input" value="${st.examen}"></label><button type="button" class="mk-g-opt mk-g-no${st.sinExamen?' on':''}" data-noex>Aún no</button>`;
    else if(st.paso===4)cuerpo=titulo(preguntaMetodo?'¿Cuánto puede tardar una tarjeta en volver?':'¿Qué prefieres?')+(p.cabe16||!st.t?'':`<p class="mk-g-txt">Con ${fmt(capDe(st.t))} tarjetas al día no te cabe ver cada tarjeta cada 16 días.</p>`)+`<div class="mk-g-list">${p.opciones.map(o=>opt(p.tope===o.tope,`<span class="mk-g-two"><b>${{16:'Olvidar menos',30:'Equilibrado',45:'Repasar menos'}[o.tope]}</b><small class="${o.cabe||!st.t?'':'warn'}">Como mucho cada ${o.tope} días · ≈ ${fmt(o.alDia)} al día · fallas 1 de cada ${o.fallos}</small></span>`,`data-tope="${o.tope}"`)).join('')}</div>`;
    else cuerpo=titulo('Tu plan')+mandosGuiado(p)+`<div data-res>${resultado(p)}</div>`;
    box.innerHTML=`<div class="mk-g-top">${i>0?`<button type="button" class="mk-g-back" data-back aria-label="Atrás">${ICO_ATRAS}</button>`:'<span></span>'}<div class="mk-g-dots">${puntos}</div><span></span></div><div class="mk-g-body">${cuerpo}</div><div class="mk-g-foot">${st.paso===5?'<button type="button" class="mk-g-sec" data-again>Cambiar</button>':''}<button type="button" class="mk-g-pri" data-next ${puede()?'':'disabled'}>${st.paso===5?'Empezar':'Siguiente'}</button></div>`;
    ponMandos(box,(id,v)=>{st.aj[id]=v;return resultado(plan());});
    const inp=box.querySelector('input[type=date]');if(inp)inp.oninput=()=>{st.examen=inp.value;st.sinExamen=false;box.querySelector('[data-next]').disabled=!puede();box.querySelector('[data-noex]')?.classList.remove('on');};
  }
  const ir=d=>{const ps=pasos(),i=ps.indexOf(st.paso);st.paso=ps[Math.max(0,Math.min(ps.length-1,i+d))];st.aj={};pinta()};
  box.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.metodo){st.metodo=b.dataset.metodo;pinta();}
    else if(b.dataset.n){st.n=b.dataset.n;pinta();}else if(b.dataset.t){st.t=Number(b.dataset.t);pinta();}
    else if(b.dataset.d){const k=b.dataset.d,v=Number(st.semana[k]);st.semana={...st.semana,[k]:v===1?.5:v===.5?0:1};pinta();}
    else if(b.hasAttribute('data-noex')){st.sinExamen=true;st.examen='';pinta();}
    else if(b.dataset.tope){st.tope=Number(b.dataset.tope);pinta();}
    else if(b.hasAttribute('data-back'))ir(-1);else if(b.hasAttribute('data-again')){st.paso=pasos()[0];pinta();}
    else if(b.hasAttribute('data-next')){if(st.paso===5)fin({...plan(),metodo:st.metodo});else ir(1);}};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();fin(null);}};
  const fin=v=>{document.removeEventListener('keydown',key,true);w.classList.remove('in');setTimeout(()=>w.remove(),200);resolve(v);};
  w.addEventListener('click',e=>{if(e.target===w)fin(null);});
  document.addEventListener('keydown',key,true);
  pinta();root.appendChild(w);requestAnimationFrame(()=>w.classList.add('in'));
});}

// ===== Formulario de tus mazos (11/12) =====
// Para quien estudia los mazos de Pedro (temario.html, y más adelante los de pago). Sencillo (decisión de Pedro, 11/12): qué mazos
// (con un interruptor para las extensiones), a la vez o uno detrás de otro si son varios, y el tiempo y la fecha de examen solo
// si Monkey aún no los sabe; los días de estudio son los de Configuración. «calcular» lo pone main.js con el reparto real: plan(elección) devuelve
// {ok,series,span,fin,hoy,semana,noCabe} y opciones(elección,tope,cargas), en cuántos días caben; aquí solo se enseña. Devuelve una promesa con lo elegido o null.
// datos: {mazos:[{id,nombre,nuevas,ext:{id,nuevas}|null}], tarjetas (al día), semana, examen}
export function abrirPlanMazos(root,datos,calcular){return new Promise(resolve=>{
  const temario=datos.temario&&!datos.temario.completo?datos.temario:null;
  if(!root)return resolve(null);root.querySelector('.mk-sheet-wrap')?.remove();
  const st={paso:'mazos',sel:new Set(datos.mazos.map(m=>m.id)),modo:'vez',ext:true,t:CARGAS.includes(datos.tarjetas)?datos.tarjetas:null,semana:{1:1,2:1,3:1,4:1,5:1,6:1,0:0,...(datos.semana||{})},examen:datos.examen||'',sinExamen:false,res:null,fijo:!!datos.tope,porTope:new Map(),calculo:0,listo:false,aj:{},ritmo:null,techo:!!datos.techo};
  delete st.semana.dates;
  const w=document.createElement('div');w.className='mk-sheet-wrap mk-guiado-wrap';
  w.innerHTML='<div class="mk-sheet mk-guiado" role="dialog" aria-modal="true" aria-label="Cómo quieres estudiar tus mazos"></div>';
  const box=w.firstChild;
  const elegidos=()=>datos.mazos.filter(m=>st.sel.has(m.id)),hayExt=()=>elegidos().some(m=>m.ext);
  const pasos=()=>['mazos',...(st.sel.size>1?['modo']:[]),...(datos.examen?[]:['examen']),'tiempo','plan'];
  const puede=()=>({mazos:st.sel.size>0,tiempo:st.t!=null&&(st.listo||!!opcion(st.t)?.aTiempo),examen:!!st.examen||st.sinExamen}[st.paso]??true);
  const titulo=t=>`<h3 class="mk-g-h">${t}</h3><span class="mk-g-bar" aria-hidden="true"></span>`;
  const esc=globalThis.Texto.esc;
  const opt=(on,html,extra='')=>`<button type="button" class="mk-g-opt${on?' on':''}" ${extra}>${html}<span class="mk-g-ok">${ICO_OK}</span></button>`;
  const resultado=()=>{const r=st.res;if(!r||!r.ok)return '<p class="mk-g-txt warn">'+(st.res?.techo?'Con ese techo no da tiempo a empezarlas todas. Baja las nuevas al día o quita el techo.':'No se ha podido calcular el plan. Revisa los días de estudio.')+'</p>';
    const ser=r.series.slice(0,Math.min(r.series.length,32)),mx=Math.max(1,...ser.map(x=>x.nuevas+x.repasos)),h=v=>Math.round(v/mx*92);
        const aviso=!st.techo&&(r.noCabe||r.semana>(elegida().n||0)*1.06)&&!temario,espera=st.techo&&r.exceso>1.75;return `<div class="mk-g-glass"><div><b class="mk-g-num">${fmt(r.semana)}</b><span>al día, la semana más cargada</span></div>${r.hoy?`<small>Hoy, ${fmt(r.hoy.nuevas)} nuevas</small>`:''}</div>`+
        (aviso?`<p class="mk-g-aviso"><b>Acabarás con ≈ ${fmt(r.semana)} al día, más de las ${fmt(elegida().n)} que puedes.</b> Lo que no hagas se irá quedando sin repasar y lo irás olvidando.</p>`:'')+
        (espera?'<p class="mk-g-aviso"><b>Muchas esperarán demasiado.</b> Las irás olvidando: baja las nuevas al día para acabar más tarde.</p>':'')+
        `<div class="mk-g-rows"><div><span>Terminas las nuevas</span><b class="${r.fin>metaDe()?'warn':''}">${fecha(r.fin)}</b></div><div><span>Con todas aprendidas</span><b>≈ ${fmt(planGuiado({cartas:r.cartas,semana:st.semana,tope:eleccion().tope,metodo:r.metodo}).despues)} al día</b></div></div>`+(temario?parcialHTML(temario):'')+(temario||aviso||espera?'':consejoHTML(consejoJulio({nuevas:elegidos().reduce((a,m)=>a+m.nuevas+(st.ext&&m.ext?m.ext.nuevas:0),0),fin:r.fin,semana:st.semana})))+
        `<div class="mk-g-chart" style="grid-template-columns:repeat(${ser.length},minmax(0,1fr))" role="img" aria-label="Carga de los próximos ${ser.length} días">${ser.map(x=>x.factor>0?`<div><i class="rv" style="height:${h(x.repasos)}px"></i><i class="nw" style="height:${h(x.nuevas)}px"></i></div>`:'<div><i class="rest"></i></div>').join('')}</div><div class="mk-g-days" style="grid-template-columns:repeat(${ser.length},minmax(0,1fr))">${ser.map(x=>`<span>${LETRA[desdeClave(x.day).getDay()]}</span>`).join('')}</div>`;};
  function pinta(){
    const ps=pasos(),i=ps.indexOf(st.paso);
    const puntos=ps.slice(0,-1).map((x,j)=>`<span class="mk-g-dot${j===i?' cur':''}${j<=i||st.paso==='plan'?' on':''}"></span>`).join('');
    let cuerpo='';
    if(st.paso==='mazos')cuerpo=titulo('¿Qué mazos quieres estudiar?')+`<div class="mk-g-list mk-g-scroll">${datos.mazos.map(m=>opt(st.sel.has(m.id),`<span class="mk-g-two"><b>${esc(m.nombre)}</b><small>${fmt(m.nuevas+(st.ext&&m.ext?m.ext.nuevas:0))} tarjetas</small></span>`,`data-m="${esc(m.id)}"`)).join('')}</div>${datos.mazos.some(m=>m.ext)?`<button type="button" class="mk-g-switch${st.ext?' on':''}" data-ext="${!st.ext}" role="switch" aria-checked="${st.ext}"><span>Con extensiones</span><i aria-hidden="true"></i></button>`:''}`;
    else if(st.paso==='modo')cuerpo=titulo('¿Cómo los quieres estudiar?')+`<div class="mk-g-list">${opt(st.modo==='vez','<span class="mk-g-two"><b>A la vez</b><small>Un poco de cada uno cada día; terminan juntos</small></span>','data-modo="vez"')}${opt(st.modo==='seguido','<span class="mk-g-two"><b>Uno detrás de otro</b><small>En el orden de la lista; acabas uno y empiezas el siguiente</small></span>','data-modo="seguido"')}</div>`;
    else if(st.paso==='tiempo'){const meta=st.examen?'el examen':'julio',s=st.listo?cargaSugerida(st.porTope,metaDe()):null;
      cuerpo=titulo('¿Cuántas tarjetas al día puedes hacer?')+`<div class="mk-g-list">${CARGAS.map(n=>{const o=opcion(n);if(!o&&!st.listo||o&&!o.aTiempo&&!st.listo)return cargaOpt(n,st.t===n,'Calculando…','&nbsp;');
        if(!o)return cargaOpt(n,st.t===n,'No te da tiempo',faltan(),true);
        return cargaOpt(n,st.t===n,`Acabas en ${mesDe(o.fin)}${o.aTiempo?'':`, después ${meta==='julio'?'de julio':'del examen'}`}`,st.fijo?'':`Repaso, como mucho cada ${o.tope} días`,!o.aTiempo);}).join('')}${cargaOpt(0,st.t===0,s?(s.aTiempo?`Con ${fmt(s.n)} al día llegas ${meta==='julio'?'a julio':'al examen'}`:`Te ponemos ${fmt(s.n)}, la que antes acaba`):st.listo?'Ninguna de estas te da tiempo':'Calculando…',!s&&st.listo?faltan():'')}</div>`+
      (datos.tope?`<button type="button" class="mk-g-switch${st.fijo?' on':''}" data-fijo role="switch" aria-checked="${st.fijo}"><span>Mantener mi máximo de ${fmt(datos.tope)} días</span><i aria-hidden="true"></i></button>`:'');}
    else if(st.paso==='examen')cuerpo=titulo('¿Tienes fecha de examen?')+`<label class="mk-g-date">Fecha<input type="date" class="mk-sheet-input" value="${st.examen}"></label><button type="button" class="mk-g-opt mk-g-no${st.sinExamen?' on':''}" data-noex>Aún no</button>`;
    else cuerpo=titulo('Tu plan')+(st.ritmo?`<div class="mk-g-mandos">${mando('nuevas','Nuevas al día',Math.max(st.ritmo.min,Math.min(st.ritmo.max,st.ritmo.n)),st.ritmo.min,st.ritmo.max)}${mando('tope','Repaso, como mucho cada',elegida().tope,Math.min(TOPE_MIN,elegida().tope),Math.max(TOPE_MAX,elegida().tope),' días')}<button type="button" class="mk-g-switch${st.techo?' on':''}" data-techo role="switch" aria-checked="${st.techo}"><span class="mk-g-two"><span>No pasar nunca de ${fmt(elegida().n)} al día</span><small>Si tocan más, esperan las que mejor te sabes</small></span><i aria-hidden="true"></i></button></div>`:'')+`<div data-res>${resultado()}</div>`;
    box.innerHTML=`<div class="mk-g-top">${i>0?`<button type="button" class="mk-g-back" data-back aria-label="Atrás">${ICO_ATRAS}</button>`:'<span></span>'}<div class="mk-g-dots">${puntos}</div><span></span></div><div class="mk-g-body">${cuerpo}</div><div class="mk-g-foot">${st.paso==='plan'?'<button type="button" class="mk-g-sec" data-again>Cambiar</button>':''}<button type="button" class="mk-g-pri" data-next ${puede()&&(st.paso!=='plan'||st.res?.ok)?'':'disabled'}>${st.paso==='plan'?'Empezar':'Siguiente'}</button></div>`;
    ponMandos(box,(id,v)=>{if(id==='tope')st.aj.tope=v;else st.aj.dias=st.ritmo.dias(v);try{st.res=calcular.plan(eleccion());}catch(e){console.warn('[Monkey] plan de mazos',e);st.res=null;}return resultado();});
    const inp=box.querySelector('input[type=date]');if(inp)inp.oninput=()=>{st.examen=inp.value;st.sinExamen=false;box.querySelector('[data-next]').disabled=!puede();box.querySelector('[data-noex]')?.classList.remove('on');};
  }
  const base=()=>({decks:elegidos().map(m=>m.id),modo:st.sel.size>1?st.modo:'vez',ext:hayExt()&&st.ext,semana:st.semana,examen:st.examen||null});
  const faltan=()=>{const m=Math.min(...[...st.porTope.values()].map(x=>x.minimo||Infinity));return Number.isFinite(m)?`Harían falta al menos ≈ ${fmt(Math.ceil(m/10)*10)} al día`:'';};
  const metaDe=()=>st.examen||consejoJulio({nuevas:0,semana:st.semana}).julio,opcion=n=>n?elegirCarga(st.porTope,n,metaDe()):cargaSugerida(st.porTope,metaDe());
  // Si no cabe de ninguna forma: el máximo más largo y la fecha más lejana, y el plan lo avisa.
  const elegida=()=>opcion(st.t)||{n:st.t||TARJETAS_POR_DEFECTO,tope:Math.max(...st.porTope.keys()),dias:null};
  const eleccion=()=>{const o=elegida();return {...base(),tarjetas:o.n,techo:st.techo?o.n:0,tope:st.aj.tope||o.tope,dias:st.aj.dias||o.dias};};
  // Las respuestas se van rellenando: primero con el máximo más corto, y solo se prueban los demás si hacen falta.
  const calcularOpciones=()=>{const vez=++st.calculo;st.porTope=new Map();st.listo=false;const topes=st.fijo?[datos.tope]:[...TOPES];
    const sigue=()=>{if(vez!==st.calculo||!w.isConnected)return;const t=topes.shift();
      if(t==null||CARGAS.every(n=>opcion(n)?.aTiempo)){st.listo=true;if(st.paso==='tiempo')pinta();return;}
      try{st.porTope.set(t,calcular.opciones(base(),t,CARGAS));}catch(e){console.warn('[Monkey] opciones de carga',e);st.porTope.set(t,new Map());}
      if(st.paso==='tiempo')pinta();setTimeout(sigue,30);};setTimeout(sigue,60);};
  const ir=d=>{const ps=pasos(),i=ps.indexOf(st.paso);st.paso=ps[Math.max(0,Math.min(ps.length-1,i+d))];
    if(st.paso==='tiempo'&&d>0)calcularOpciones();
    if(st.paso==='plan'){box.querySelector('.mk-g-body').innerHTML='<p class="mk-g-txt">Calculando…</p>';setTimeout(()=>{try{st.aj={};st.res=calcular.plan(eleccion());st.ritmo=calcular.ritmo(eleccion(),metaDe());}catch(e){console.warn('[Monkey] plan de mazos',e);st.res=null;}pinta();},20);return;}
    pinta();};
  box.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.m){st.sel.has(b.dataset.m)?st.sel.delete(b.dataset.m):st.sel.add(b.dataset.m);pinta();}
    else if(b.dataset.modo){st.modo=b.dataset.modo;pinta();}else if(b.dataset.ext){st.ext=b.dataset.ext==='true';pinta();}
    else if(b.dataset.t){st.t=Number(b.dataset.t);pinta();}else if(b.hasAttribute('data-techo')){st.techo=!st.techo;b.classList.toggle('on',st.techo);b.setAttribute('aria-checked',st.techo);try{st.res=calcular.plan(eleccion());}catch(e){console.warn('[Monkey] plan de mazos',e);st.res=null;}box.querySelector('[data-res]').innerHTML=resultado();box.querySelector('[data-next]').disabled=!st.res?.ok;}else if(b.hasAttribute('data-fijo')){st.fijo=!st.fijo;calcularOpciones();pinta();}
    else if(b.hasAttribute('data-noex')){st.sinExamen=true;st.examen='';pinta();}
    else if(b.hasAttribute('data-back'))ir(-1);else if(b.hasAttribute('data-again')){st.paso='mazos';pinta();}
    else if(b.hasAttribute('data-next')){if(st.paso==='plan')fin(eleccion());else ir(1);}};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();fin(null);}};
  const fin=v=>{document.removeEventListener('keydown',key,true);w.classList.remove('in');setTimeout(()=>w.remove(),200);resolve(v);};
  w.addEventListener('click',e=>{if(e.target===w)fin(null);});
  document.addEventListener('keydown',key,true);
  pinta();root.appendChild(w);requestAnimationFrame(()=>w.classList.add('in'));
});}
