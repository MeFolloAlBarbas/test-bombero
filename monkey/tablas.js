// Tablas: las cifras del temario juntas, para consultarlas sin buscar en el manual (Pedro, 31/12). El contenido llega de GET /mazos/tablas, solo con
// acceso a los mazos, y se queda en el dispositivo para verlo sin conexión. Aquí no hay ningún dato: {temas:[{n,t:[{t,c:[columna],f:[[fila]]}]}]};
// la casilla que ya está en una tarjeta empieza por «*».
const GUARDA='mk-tablas';
const deTexto=c=>c.length>2&&!/\d/.test(c);
export function tablaHTML({t,c,f},esc){
  const izq=c.map((_,j)=>j>0&&f.every(r=>!r[j]||deTexto(r[j].replace('*','')))),cel=(x,j)=>{const s=x[0]==='*',k=[s&&'s',izq[j]&&'x'].filter(Boolean).join(' ');return `<td${k?` class="${k}"`:''}>${esc(s?x.slice(1):x)}</td>`;};
  return `<table${c.length>4||f.some(r=>r.join('').length>32&&c.length>3)?' class="w"':''}><caption>${esc(t)}</caption><thead><tr>${c.map((x,j)=>x?`<th scope="col"${izq[j]?' class="x"':''}>${esc(x)}</th>`:'<td></td>').join('')}</tr></thead><tbody>${f.map(r=>`<tr data-action="tablas-fila"><th scope="row">${esc(r[0])}</th>${r.slice(1).map((x,j)=>cel(x,j+1)).join('')}</tr>`).join('')}</tbody></table>`;}
export function crearTablas({pide,esc,pinta,guarda=globalThis.localStorage}){
  let datos=null,tema=0,pedido=null,fallo=false;
  const lee=()=>{if(!datos)try{datos=JSON.parse(guarda.getItem(GUARDA));}catch{}return datos;};
  // Se enseña lo guardado y se mira si hay algo nuevo una vez por visita a Monkey; si no llega y no había nada, se dice.
  const trae=()=>pedido||=pide().then(d=>{if(!d?.temas?.length)throw new Error('sin tablas');const s=JSON.stringify(d),nuevo=s!==JSON.stringify(lee());datos=d;fallo=false;try{guarda.setItem(GUARDA,s);}catch{}if(nuevo)pinta();}).catch(e=>{pedido=null;if(e?.estado===403){datos=null;try{guarda.removeItem(GUARDA);}catch{}}if(!fallo&&!lee()){fallo=true;pinta();}});
  return {
    html(){const d=lee();if(!fallo)trae();if(!d)return `<p class="mk-muted" role="status">${fallo?'No se han podido abrir las tablas. <button class="mk-link" data-action="tablas-otra">Volver a intentarlo</button>':'Abriendo las tablas…'}</p>`;
      const T=d.temas[tema]||d.temas[tema=0];return `<div class="mk-tb"><div class="mk-tb-t" data-noswipe>${d.temas.map((x,i)=>`<button data-action="tablas-tema" data-id="${i}" aria-pressed="${i===tema}">${esc(x.n)}</button>`).join('')}</div><p class="mk-tb-k">En <b>este color</b>, lo que ya está en tus tarjetas.</p>${T.t.map(t=>tablaHTML(t,esc)).join('')}</div>`;},
    pon(i){tema=+i||0;},otra(){fallo=false;}};}
// Con la primera cabecera ya arriba, todas llevan fondo para tapar las filas que pasan por debajo.
globalThis.addEventListener?.('scroll',()=>{const t=document.querySelector('.mk-tb');t?.classList.toggle('baja',t.querySelector('tbody').getBoundingClientRect().top<60);},{passive:true});
