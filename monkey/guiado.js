// Cuestionario de los mazos (11/12; único desde el 17/12): qué mazos, a la vez o uno detrás de otro y cuántas tarjetas al día. Solo
// propone: al terminar se abre «Tu plan» (main.js) con lo contestado, y ahí se ajusta y se guarda.
import '../texto.js?v=1797101773';
export const TARJETAS_POR_DEFECTO=300,TOPES=[16,30,45];
const clave=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
// Meta de Pedro (12/12): para julio ya hay que sabérselo casi todo; todas las nuevas, dentro antes del 1 de julio siguiente.
export const metaJulio=(hoy=new Date())=>clave(new Date(hoy.getFullYear()+(hoy.getMonth()>5?1:0),6,1));
const ICO_ATRAS='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
const ICO_OK='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const fmt=n=>Number(n).toLocaleString('es-ES',{useGrouping:'always'});
// «¿Cuántas tarjetas al día puedes hacer?» (Pedro, 16/12): cada respuesta dice cuándo acabas y cada cuánto vuelve una tarjeta.
export const CARGAS=[300,500,800,1200];
const mesDe=k=>new Date(k+'T12:00:00').toLocaleDateString('es-ES',{month:'long',year:'numeric'});
// Elige el máximo entre repasos para una carga: el más corto (se olvida menos) con el que se llega a la meta; si con ninguno, el que
// acaba antes, y solo se alarga el máximo si adelanta más de un mes. porTope: Map(tope → Map(carga → {dias,fin,nuevas,pico}|null)).
export function elegirCarga(porTope,n,meta){let mejor=null;for(const [tope,res] of [...porTope].sort((a,b)=>a[0]-b[0])){const x=res.get(n);if(!x)continue;const o={n,tope,dias:x.dias,fin:x.fin,nuevas:x.nuevas,pico:x.pico,aTiempo:x.fin<=meta};
    if(o.aTiempo)return o;if(!mejor||o.dias<mejor.dias-30)mejor=o;}return mejor;}
// «No lo sé»: la carga más pequeña con la que se llega a la meta; si con ninguna, la que antes acaba.
export function cargaSugerida(porTope,meta){const L=CARGAS.map(n=>elegirCarga(porTope,n,meta)).filter(Boolean);return L.find(o=>o.aTiempo)||L.at(-1)||null;}
const cargaOpt=(n,on,linea,detalle,mal)=>`<button type="button" class="mk-g-opt mk-g-carga${on?' on':''}" data-t="${n}"><b>${n?fmt(n):'No lo sé'}</b><span class="mk-g-two"><span class="${mal?'warn':''}">${linea}</span>${detalle?`<small>${detalle}</small>`:''}</span></button>`;

// opciones(elección,tope,cargas), de main.js, dice con cuántas nuevas cabe cada carga y cuándo se acaba. Devuelve una promesa con
// {decks,modo,ext (true, false o null: dejarlas como estén),tarjetas,tope,nuevas} o null si se cierra.
// datos: {mazos:[{id,nombre,nuevas,ext:{id,nuevas,on}|null}], tarjetas (al día), tope (si ya lo eligió)}
export function abrirPlanMazos(root,datos,calcular){return new Promise(resolve=>{
  if(!root)return resolve(null);root.querySelector('.mk-sheet-wrap')?.remove();
  const st={paso:'mazos',sel:new Set(datos.mazos.map(m=>m.id)),modo:'vez',ext:null/* apagadas de serie (Pedro, 17/12); null = sin tocar: cada una sigue como esté */,t:CARGAS.includes(datos.tarjetas)?datos.tarjetas:null,fijo:!!datos.tope,porTope:new Map(),calculo:0,listo:false};
  const w=document.createElement('div');w.className='mk-sheet-wrap mk-guiado-wrap';
  w.innerHTML='<div class="mk-sheet mk-guiado" role="dialog" aria-modal="true" aria-label="Cómo quieres estudiar tus mazos"></div>';
  const box=w.firstChild;
  const elegidos=()=>datos.mazos.filter(m=>st.sel.has(m.id)),hayExt=()=>elegidos().some(m=>m.ext);
  const pasos=()=>['mazos',...(st.sel.size>1?['modo']:[]),'tiempo'];
  const puede=()=>({mazos:st.sel.size>0,tiempo:st.t!=null&&(st.listo||!!opcion(st.t)?.aTiempo)}[st.paso]??true);
  const titulo=t=>`<h3 class="mk-g-h">${t}</h3><span class="mk-g-bar" aria-hidden="true"></span>`;
  const esc=globalThis.Texto.esc;
  const opt=(on,html,extra='')=>`<button type="button" class="mk-g-opt${on?' on':''}" ${extra}>${html}<span class="mk-g-ok">${ICO_OK}</span></button>`;
  function pinta(){
    const ps=pasos(),i=ps.indexOf(st.paso);
    const puntos=ps.map((x,j)=>`<span class="mk-g-dot${j===i?' cur':''}${j<=i?' on':''}"></span>`).join('');
    let cuerpo='';
    if(st.paso==='mazos')cuerpo=titulo('¿Qué mazos quieres estudiar?')+`<div class="mk-g-list mk-g-scroll">${datos.mazos.map(m=>opt(st.sel.has(m.id),`<span class="mk-g-two"><b>${esc(m.nombre)}</b><small>${fmt(m.nuevas+(m.ext&&(st.ext??m.ext.on)?m.ext.nuevas:0))} tarjetas</small></span>`,`data-m="${esc(m.id)}"`)).join('')}</div>${datos.mazos.some(m=>m.ext)?`<button type="button" class="mk-g-switch${st.ext?' on':''}" data-ext="${!st.ext}" role="switch" aria-checked="${!!st.ext}"><span>Con extensiones</span><i aria-hidden="true"></i></button>`:''}`;
    else if(st.paso==='modo')cuerpo=titulo('¿Cómo los quieres estudiar?')+`<div class="mk-g-list">${opt(st.modo==='vez','<span class="mk-g-two"><b>A la vez</b><small>Un poco de cada uno cada día; terminan juntos</small></span>','data-modo="vez"')}${opt(st.modo==='seguido','<span class="mk-g-two"><b>Uno detrás de otro</b><small>En el orden de la lista; acabas uno y empiezas el siguiente</small></span>','data-modo="seguido"')}</div>`;
    else if(st.paso==='tiempo'){const s=st.listo?cargaSugerida(st.porTope,metaDe()):null;
      cuerpo=titulo('¿Cuántas tarjetas al día puedes hacer?')+`<div class="mk-g-list">${CARGAS.map(n=>{const o=opcion(n);if(!o&&!st.listo||o&&!o.aTiempo&&!st.listo)return cargaOpt(n,st.t===n,'Calculando…','&nbsp;');
        if(!o)return cargaOpt(n,st.t===n,'No te da tiempo',faltan(),true);
        return cargaOpt(n,st.t===n,`Acabas en ${mesDe(o.fin)}${o.aTiempo?'':', después de julio'}`,[o.pico&&`La semana más cargada, ≈ ${fmt(Math.round(o.pico/10)*10)}`,!st.fijo&&`Repaso, como mucho cada ${o.tope} días`].filter(Boolean).join(' · '),!o.aTiempo);}).join('')}${cargaOpt(0,st.t===0,s?(s.aTiempo?`Con ${fmt(s.n)} al día llegas a julio`:`Te ponemos ${fmt(s.n)}, la que antes acaba`):st.listo?'Ninguna de estas te da tiempo':'Calculando…',!s&&st.listo?faltan():'')}</div>`+
      (datos.tope?`<button type="button" class="mk-g-switch${st.fijo?' on':''}" data-fijo role="switch" aria-checked="${st.fijo}"><span>Mantener mi máximo de ${fmt(datos.tope)} días</span><i aria-hidden="true"></i></button>`:'');}
    box.innerHTML=`<div class="mk-g-top">${i>0?`<button type="button" class="mk-g-back" data-back aria-label="Atrás">${ICO_ATRAS}</button>`:'<span></span>'}<div class="mk-g-dots">${puntos}</div><span></span></div><div class="mk-g-body">${cuerpo}</div><div class="mk-g-foot"><button type="button" class="mk-g-pri" data-next ${puede()?'':'disabled'}>${st.paso==='tiempo'?'Ver tu plan':'Siguiente'}</button></div>`;
  }
  const base=()=>({decks:elegidos().map(m=>m.id),modo:st.sel.size>1?st.modo:'vez',ext:hayExt()?st.ext:null});
  const faltan=()=>{const m=Math.min(...[...st.porTope.values()].map(x=>x.minimo||Infinity));return Number.isFinite(m)?`Harían falta al menos ≈ ${fmt(Math.ceil(m/10)*10)} al día`:'';};
  const metaDe=()=>metaJulio(),opcion=n=>n?elegirCarga(st.porTope,n,metaDe()):cargaSugerida(st.porTope,metaDe());
  // Si no cabe de ninguna forma: el máximo más largo, y «Tu plan» lo avisa (nuevas: null).
  const eleccion=()=>{const o=opcion(st.t)||{n:st.t||TARJETAS_POR_DEFECTO,tope:Math.max(...st.porTope.keys()),nuevas:null};return {...base(),tarjetas:o.n,tope:o.tope,nuevas:o.nuevas};};
  // Las respuestas se van rellenando: primero con el máximo más corto, y solo se prueban los demás si hacen falta.
  const calcularOpciones=()=>{const vez=++st.calculo;st.porTope=new Map();st.listo=false;const topes=st.fijo?[datos.tope]:[...TOPES];
    const sigue=()=>{if(vez!==st.calculo||!w.isConnected)return;const t=topes.shift();
      if(t==null||CARGAS.every(n=>opcion(n)?.aTiempo)){st.listo=true;if(st.paso==='tiempo')pinta();return;}
      try{st.porTope.set(t,calcular.opciones(base(),t,CARGAS));}catch(e){console.warn('[Monkey] opciones de carga',e);st.porTope.set(t,new Map());}
      if(st.paso==='tiempo')pinta();setTimeout(sigue,30);};setTimeout(sigue,60);};
  const ir=d=>{const ps=pasos(),i=ps.indexOf(st.paso);st.paso=ps[Math.max(0,Math.min(ps.length-1,i+d))];
    if(st.paso==='tiempo'&&d>0)calcularOpciones();
    pinta();};
  box.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.m){st.sel.has(b.dataset.m)?st.sel.delete(b.dataset.m):st.sel.add(b.dataset.m);pinta();}
    else if(b.dataset.modo){st.modo=b.dataset.modo;pinta();}else if(b.dataset.ext){st.ext=b.dataset.ext==='true';pinta();}
    else if(b.dataset.t){st.t=Number(b.dataset.t);pinta();}else if(b.hasAttribute('data-fijo')){st.fijo=!st.fijo;calcularOpciones();pinta();}
    else if(b.hasAttribute('data-back'))ir(-1);
    else if(b.hasAttribute('data-next')){if(st.paso==='tiempo')fin(eleccion());else ir(1);}};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();fin(null);}};
  const fin=v=>{document.removeEventListener('keydown',key,true);w.classList.remove('in');setTimeout(()=>w.remove(),200);resolve(v);};
  w.addEventListener('click',e=>{if(e.target===w)fin(null);});
  document.addEventListener('keydown',key,true);
  pinta();root.appendChild(w);requestAnimationFrame(()=>w.classList.add('in'));
});}
