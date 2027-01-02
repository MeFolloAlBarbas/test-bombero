// El duelo (Pedro, 24/12/2026): los fallos de Hoy y de Test, de cinco en cinco (quien no paga, uno). Un día se compara lo que marcó con lo correcto; al
// siguiente se pregunta otra cosa del mismo apartado del temario. Qué toca lo dice el servidor (servidor/src/duelo.js). Sale en la portada de Hoy y en
// Test, y se abre en su propia dirección (#duelo). Usa las piezas de test-pantalla.css; las suyas son .du-*.
import {crearCola} from './cola.js?v=1';
import {entreVentanas} from './ventanas.js?v=1';
const L='ABCD',svg=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,X=svg('<path d="M6 6l12 12M18 6 6 18"/>'),IZ=svg('<path d="m15 6-6 6 6 6"/>'),AB=svg('<path d="m6 9 6 6 6-6"/>');
const BARRA='<svg class="du-l" viewBox="0 0 70 150" aria-hidden="true"><path pathLength="1" d="M68 2 2 148"/></svg>',limpio=t=>t.trim().replace(/\.$/,'');
// Lo que marcó y lo correcto. Si la dejó en blanco (m: -1), una de las falsas: en la portada solo se pregunta cuál de las dos es.
const par=x=>[x.v.o[x.m]??x.o4??x.v.o.find((_,o)=>o!==x.v.c),x.v.o[x.v.c]].map(limpio);
// El mayor tamaño de letra con el que caben los dos textos en w píxeles de ancho y al de alto.
const talla=(T,w,al,s,min)=>{const n=Math.max(...T.map(t=>t.length)),p=Math.max(...T.join(' ').split(/\s+/).map(t=>t.length));while(s>=min&&!(p*s*.52<=w&&Math.ceil(n*s*.5/w)*s*1.05<=al))s--;return s<min?0:s};

// h: lo que pone index.html → app, api(ruta,datos), leer(), guardar(x), esc, nota(q), img(q), tuError(q,o), explCorta(q,o), temario(cuerpo), hoy(), fallos() (los que tenía en
//   Fallos, para la primera vez), ruta (su dirección), de() (de dónde se ha abierto: {ir, nombre}), cambia() (hay algo nuevo que pintar en la portada)
export function crear(h){
  const {app,esc}=h,$=s=>app.querySelector(s),aqui=()=>location.hash===h.ruta||!!DU?.fin;let DU=null,pidiendo=null,otra=null,extras=null;   // otra: ha cambiado algo mientras se pedía
  // M: dia, preguntas y parejas, lo de hoy · n: cuántas al día (1, quien no paga) · t: cuándo se pidió · cola: lo que falta por enviar
  const M=h.leer(),guarda=entreVentanas({M,crudo:h.crudo,escribe:h.guardar,listas:['cola','preguntas','parejas'],cambia:()=>{if(!DU)h.cambia()}}),dia=()=>Math.round(Date.parse(h.hoy()+'T00:00:00Z')/864e5);
  // Se pide una vez al día, al cambiar algo (ya) o pasados diez minutos, por si se ha hecho en otro dispositivo.
  function trae(ya){if(pidiendo){otra||=ya;return pidiendo}if(DU||!ya&&!M.cola?.length&&M.dia===h.hoy()&&Date.now()-M.t<6e5)return Promise.resolve();return pidiendo=pide()}
  async function pide(){
    try{await cola.vacia();if(!M.cola?.length){const antes=JSON.stringify([M.preguntas,M.parejas]),r=await h.api('/duelo',M.dia?{}:{fallos:h.fallos()});if(!DU){Object.assign(M,r,{t:Date.now()});guarda();if(JSON.stringify([M.preguntas,M.parejas])!==antes)h.cambia()}}}catch(e){}pidiendo=null;if(otra){otra=null;return trae(true)}}
  // Los fallos que cerró la semana pasada, para el resumen del lunes.
  const semana=async()=>{await trae();return M.dia===h.hoy()&&M.cerrados||0};
  // Lo leído y lo respondido se guarda aquí y se envía; sin conexión, sale al volver.
  const cola=crearCola({ver:()=>M.cola||=[],guarda,envia:x=>h.api(...x),hecho:(x,r)=>{if(x[0]==='/duelo/demo')extras=r.extra}}),manda=(ruta,datos)=>cola.mete([ruta,datos]);
  function tarjeta(){if(M.dia!==h.hoy())return '';const pr=M.preguntas,L=pr.length?pr:M.parejas,n=L.length;if(!n)return '';
    // En grande, la pareja más corta. El orden cambia y no dice cuál es la buena.
    const x=L.reduce((a,b)=>Math.max(...par(b).map(t=>t.length))<Math.max(...par(a).map(t=>t.length))?b:a),T=par(x);if((x.k+dia())%2)T.reverse();const s=talla(['¿'+T[0],T[1]+'?'],172,92,57,17)||16,hace=dia()-x.leida;
    return `<a href="${h.ruta}" class="du-p" style="--s:${s}"><span class="du-a">¿${esc(T[0])}</span>${BARRA}<span class="du-b">${esc(T[1])}?</span><span class="du-pie"><span>${pr.length?(hace===1?'Lo leíste ayer':`Lo leíste hace ${hace} días`):n===1?(x.m<0?'La dejaste en blanco':'Lo has confundido'):n===2?'Tus fallos: esta y otra más':`Tus fallos: esta y otras ${n-1} más`}</span><span>${Math.max(1,Math.ceil(pr.length*.4+M.parejas.length*.5))} min</span></span></a>`}
  const cab=n=>`<div class="tt-rt"><button type="button" id="duX" aria-label="Salir">${X}</button><b aria-label="${DU.i+1} de ${n}">${DU.i+1} <span>/ ${n}</span></b><span></span></div>`;
  const fuera=()=>{const d=DU;if(!d?.fin){location.hash=h.de().ir;return}DU=null;const al=trae(true);d.fin(d.preg.filter(x=>x.ult&&d.v[x.k]).map(x=>x.n),al)};
  // Otras cinco, las veces que quiera (Pedro, 2/1/2027). Primero sale lo que falte por enviar, para que no vuelvan las mismas.
  async function mas(b){b.disabled=true;try{await cola.vacia();if(M.cola?.length)throw 0;const r=await h.api('/duelo',{mas:true});if(!DU)return;M.mas=r.mas;if(!r.preguntas.length&&!r.parejas.length)return fuera();DU={preg:r.preguntas,leer:r.parejas,i:0,ya:null,v:{},paso:r.preguntas.length?'preg':'leer'};pinta()}catch(e){b.textContent='Sin conexión. Probar otra vez';b.disabled=false}}
  const otras=()=>M.mas?`<button type="button" class="btn sec" id="duMas">${M.mas===1?'Otra más':'Otras '+M.mas}</button>`:'';
  // Lo que dice al acertar: la primera vez, cuándo vuelve; la segunda, el fallo se deshace y queda lo correcto.
  const premio=x=>{if(DU.ya!==x.q.c)return '';if(!x.ult)return '<p class="du-ok">Vuelve en una semana</p>';const [a,c]=par(x);return `<div class="du-ya" role="status"><b>Ya no la confundes</b><span><s>${esc(a)}</s></span><span>${esc(c)}</span></div>`};
  const fallaste=x=>x.m<0?(x.q.id===x.k?'Esta la dejaste en blanco':'Dejaste en blanco una como esta'):x.q.id===x.k?'Esta la fallaste':'Fallaste una como esta';
  function pinta(quieta){if(!DU){if(M.dia!==h.hoy()||!M.preguntas.length&&!M.parejas.length)return fuera();DU={preg:M.preguntas,leer:M.parejas,i:0,ya:null,v:{},paso:M.preguntas.length?'preg':'leer'}}
    const {paso,i}=DU,y=scrollY,vuelve='Volver a '+h.de().nombre;let html,si=()=>{};
    if(paso==='preg'){const x=DU.preg[i],q=x.q,n=DU.preg.length,ya=DU.ya!==null;DU.ord||=q.o.map((_,k)=>k).sort(()=>Math.random()-.5);
      html=`${cab(n)}<div class="tt-rp" aria-hidden="true"><i style="transform:scaleX(${(i+ya)/n})"></i></div>${DU.fin?`<p class="du-av">${fallaste(x)}</p>`:''}<div class="tt-en"><p class="enun">${esc(q.q)}${h.nota(q)}</p></div>${h.img(q)}<div class="tt-op" id="duOp">${DU.ord.map((o,k)=>`<button type="button" class="op${ya?' rv'+(o===q.c?' okc':o===DU.ya?' koc':''):''}" data-o="${o}" ${ya?'disabled':''}><span class="ol" aria-hidden="true">${L[k]}</span><span class="ot">${esc(q.o[o])}${ya&&o===DU.ya?h.tuError(q,o):''}</span></button>`).join('')}</div><p class="sr" role="status">${ya?(DU.ya===q.c?'Correcta':'La buena es '+esc(q.o[q.c])):''}</p>${ya?premio(x)+h.explCorta(q,DU.ya)+`<div class="du-n"><button type="button" class="btn" id="duSi">${i<n-1?'Siguiente':DU.fin?'Ver resultado':'Terminar'}</button></div>`:''}`;
      si=()=>{DU.ya=DU.ord=null;if(++DU.i>=n){if(DU.fin)return fuera();DU.i=0;DU.paso='fin'}pinta()}}
    else if(paso==='fin'){const n=DU.preg.length,b=DU.preg.filter(x=>DU.v[x.k]).length,m=n-b,hay=DU.leer.length;
      html=`<h2 class="du-t">${b?`${b} ${b===1?'acertada':'acertadas'}`:''}${b&&m?',<br>':''}${m?`${m} ${m===1?'sigue':'siguen'} en duda`:''}</h2><ul class="du-f">${DU.preg.map(x=>{const [a,c]=par(x);return `<li class="${DU.v[x.k]?'si':''}"><span><s>${esc(a)}</s></span>${BARRA}<span>${esc(c)}</span></li>`}).join('')}</ul><div class="du-n"><button type="button" class="btn" id="duSi">${hay?(hay===1?'Leer la de hoy':`Leer las ${hay} de hoy`):vuelve}</button>${hay?'':otras()}</div>`;
      si=()=>{if(!hay)return fuera();DU.paso='leer';pinta()}}
    else if(paso==='leer'){const x=DU.leer[i],n=DU.leer.length,T=par(x),bl=x.m<0,mal=x.v.fallo?.[x.m],rec=x.v.rec?`<p class="du-r">${x.v.rec}</p>`:'',t=x.x;
      html=`${cab(n)}<p class="enun du-q">${esc(x.v.q)}${h.nota(x.v)}</p>${h.img(x.v)}<div class="du-c" style="--s:${talla([T[1]],340,190,46,20)||20}"><div class="du-m">${bl?'<small>La dejaste en blanco</small>':`<small>Marcaste</small><b>${esc(T[0])}</b>${mal?`<p>${esc(mal)}</p>`:''}`}</div><div class="du-e"><small>Es</small><b>${esc(T[1])}</b></div></div>
        ${t?`<div class="xp du-x"><details${mal?'':' open'}><summary>Ver por qué${AB}</summary>${rec}<div class="te-h"><div class="cu">${h.temario(t[3])}</div>${t[3].includes('~')?'<button type="button" class="en">Ver el párrafo entero</button>':''}<p class="no">${esc(t[4]?t[2]:x.n)}</p></div></details></div>`:`<div class="du-x">${h.explCorta({...x.v,rec:'',porque:rec+x.v.porque},x.m)}</div>`}
        <div class="du-n${n>1?' dos':''}">${n>1?`<button type="button" id="duAn" aria-label="Anterior" ${i?'':'disabled'}>${IZ}</button>`:''}<button type="button" class="btn" id="duSi">${i<n-1?'Siguiente':'Terminar'}</button></div>`;
      si=()=>{if(++DU.i>=n){DU.paso='leidas';M.parejas=[];manda('/duelo/leer',{ids:DU.leer.map(x=>x.k)})}pinta()}}
    else{html=`<h2 class="du-t">${DU.leer.length===1?'Mañana, una pregunta sobre esto':'Mañana, una pregunta de cada una'}</h2><ul class="du-f una">${DU.leer.map(x=>`<li>${esc(x.n)}</li>`).join('')}</ul><div class="du-n"><button type="button" class="btn" id="duSi">${vuelve}</button>${otras()}</div>`;si=fuera}
    document.body.classList.add('tt-r');app.innerHTML=`<div class="tt"><section class="du" aria-label="Lo que confundes">${html}</section></div>`;scrollTo(0,quieta?y:0);
    const b=$('#duSi');if(b)b.onclick=si;const mm=$('#duMas');if(mm)mm.onclick=()=>mas(mm);const s=$('#duX');if(s)s.onclick=fuera;const a=$('#duAn');if(a)a.onclick=()=>{DU.i--;pinta()};const en=$('.du-x .en');if(en)en.onclick=()=>{$('.du-x .cu').classList.add('todo');en.remove()};
    app.querySelectorAll('#duOp .op').forEach(b=>b.onclick=()=>{const x=DU.preg[DU.i],o=+b.dataset.o;DU.ya=o;DU.v[x.k]=o===x.q.c;M.preguntas=M.preguntas.filter(y=>y.k!==x.k);if(DU.fin)M.parejas=M.parejas.filter(y=>y.k!==x.k);manda('/duelo/responde',{k:x.k,id:x.q.id,o,...(DU.fin&&{extra:true})});pinta(true);$('#duSi').focus({preventScroll:true})})}
  document.addEventListener('keydown',e=>{if(!aqui()||!DU||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;const b=/^[1-4]$/.test(e.key)?app.querySelectorAll('#duOp .op:not([disabled])')[e.key-1]:e.key==='ArrowRight'?$('#duSi'):e.key==='ArrowLeft'?$('#duAn'):null;if(b){e.preventDefault();b.click()}});
  addEventListener('hashchange',()=>{if(DU&&(DU.fin||!aqui())){DU=null;document.body.classList.remove('tt-r');trae(true)}},true);   // antes que render(), para que la portada se mida sin la clase
  // render() puede repetirse con el duelo abierto: no se repinta.
  return {trae,semana,tarjeta,pendientes:()=>M.dia===h.hoy()?M.preguntas.length+M.parejas.length:0,gratis:()=>M.n===1,abrir:()=>{if(!DU||!$('.du'))pinta()},demo:(ids,a)=>{extras=null;return manda('/duelo/demo',{ids,a}).then(()=>({extra:extras,al:trae(true)}))},
    // Las dos de más al acabar un test: se responden aquí mismo, sin cambiar de dirección. fin(cerrados, al): sigue el resultado; al: cuando ya se sabe lo que queda.
    extra:(L,fin)=>{DU={preg:L,leer:[],i:0,ya:null,v:{},paso:'preg',fin};pinta()}}}
