// Mensajes entre participantes, dentro del ranking (17/12/2026). Cada pareja tiene un solo documento, charlas/{pid_pid}, con el último turno:
// quien escribe puede añadir hasta 4 mensajes y, cuando el otro contesta, su respuesta los sustituye. Los límites los ponen las reglas de
// Firestore; aquí se enseñan. Si las reglas no están publicadas, la escucha falla y el ranking se queda como siempre.
export const TOPE=4,LARGO=300,DIAS=7;
export const idCharla=(a,b)=>a<b?a+'_'+b:b+'_'+a;
const ms=t=>t?.toMillis?t.toMillis():+t||Date.now();
const mismo=(a,b)=>a?.de===b?.de&&JSON.stringify(a?.m)===JSON.stringify(b?.m);
// Lo que se guarda al enviar «texto». c: lo que hay ahora en la conversación (o nada).
export function turno(c,yo,otro,texto){const sigue=c?.de===yo;if(sigue&&c.m.length>=TOPE)throw Error('tope');return {de:yo,para:otro,m:[...(sigue?c.m:[]),texto]}}

const I=(d,w,f='none')=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="${f}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const BO='<path d="M20 4H4v12h4v4l5-4h7z"/>',EN=I('<path d="M12 20V5M5.500 11.500 12 5l6.500 6.500"/>',22),CAM='<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 21h4"/>',CA=I(CAM,20),NO=I(CAM+'<path d="M4 3l16 18"/>',20);

// h: {nube, pid, leer, guardar, visto (hasta cuándo se ha leído a cada uno, en la cuenta), aviso, cambia (repintar el ranking), kit (carga QuikChat)}
export function crear(h){
  const yo=h.pid,mios=new Map(),suyos=new Map();let listo=0,ab=null;
  const ref=otro=>{const {fs,db}=h.nube();return fs.doc(db,'charlas',idCharla(yo,otro))};
  const de=otro=>{const a=mios.get(otro),b=suyos.get(otro);return a&&b?(a.t>b.t?a:b):a||b};
  const mudo=otro=>!!h.leer('mudo-'+otro);   // solo en este navegador, como los favoritos; al otro no se le dice
  const nuevo=(otro,c=de(otro))=>!!c&&c.de===otro&&!mudo(otro)&&c.t>h.visto.leer(otro);
  const otros=()=>[...new Set([...mios.keys(),...suyos.keys()])].filter(o=>de(o).de===yo||!mudo(o));
  function avisa(){document.body.classList.toggle('msj',otros().some(o=>nuevo(o)));h.cambia()}
  function visto(otro){const c=de(otro);if(c?.de===otro)h.visto.guardar(otro,c.t)}
  function escucha(){const {fs,db}=h.nube(),col=fs.collection(db,'charlas');
    for(const [campo,otro,M] of [['de','para',mios],['para','de',suyos]])fs.onSnapshot(fs.query(col,fs.where(campo,'==',yo)),s=>{
      M.clear();for(const d of s.docs){const x=d.data(),c={...x,t:ms(x.t)};if(c.t<Date.now()-DIAS*864e5)fs.deleteDoc(d.ref).catch(()=>{});else M.set(c[otro],c)}
      listo++;if(ab)ponAlDia();avisa()},()=>{})}
  const activa=()=>listo>1;
  function bocadillo(otro){const c=de(otro);if(!c||c.de!==yo&&mudo(otro))return '';
    return c.de===yo?`<span class="bo es" role="img" aria-label="Esperando respuesta">${I(BO,15)}</span>`:nuevo(otro)?`<span class="bo" role="img" aria-label="Mensaje nuevo">${I(BO,17,'currentColor')}</span>`:`<span class="bo" role="img" aria-label="Sin contestar">${I(BO,17)}</span>`}

  // ----- La conversación abierta, debajo de su fila
  const fila=otro=>document.querySelector(`.rkf [data-m="${CSS.escape(otro)}"]`);
  function coloca(){if(!ab)return;const b=fila(ab.otro);if(!b)return cierra();const r=b.closest('.r');b.setAttribute('aria-expanded','true');
    ab.w.classList.toggle('z',r.classList.contains('z'));ab.w.style.setProperty('--fh',r.offsetHeight+'px');if(r.nextElementSibling===ab.w)return;
    const foco=ab.foco;r.after(ab.w);if(foco)foco.focus({preventScroll:true})}
  // El ranking se vuelve a pintar entero con cada cambio: la conversación abierta, con lo que se esté escribiendo, se conserva.
  function guarda(){if(ab)ab.foco=ab.w.contains(document.activeElement)?document.activeElement:null}
  function cierra(){if(!ab)return;fila(ab.otro)?.setAttribute('aria-expanded','false');ab.w.remove();ab=null}
  async function abre(otro,nombre){const ya=ab?.otro===otro;cierra();if(ya)return;
    const w=document.createElement('div');w.className='ch';w.setAttribute('role','group');w.setAttribute('aria-label','Mensajes con '+nombre);const x=ab={otro,nombre,w,m:[],de:''};coloca();
    let Kit;try{Kit=(await h.kit()).default}catch(e){if(ab===x)cierra();return h.aviso('No se ha podido abrir. Comprueba la conexión.')}
    if(ab!==x)return;x.Kit=Kit;monta();visto(otro);avisa();
    if(matchMedia('(hover:hover)').matches)x.tx?.focus({preventScroll:true});
    const y=x.w.getBoundingClientRect().bottom-innerHeight+(document.querySelector('#tabs')?.getBoundingClientRect().top>innerHeight/2?90:16);if(y>0)scrollBy({top:y,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
  function monta(){const x=ab,{w,otro}=x;x.m=[];x.de='';
    // QuikChat pone los mensajes, la caja que crece y el botón; sanitize: lo que escriben los demás es siempre texto, nunca HTML.
    x.chat=new x.Kit(w,(_,t)=>envia(t),{theme:'ch-t',sanitize:true,trackHistory:false,titleArea:{show:false}});
    const tx=x.tx=w.querySelector('textarea'),b=x.b=w.querySelector('.quikchat-input-send-btn');tx.maxLength=LARGO;tx.setAttribute('aria-label','Mensaje para '+x.nombre);b.type='button';b.innerHTML=EN;b.setAttribute('aria-label','Enviar');
    w.querySelector('.quikchat-messages-area').setAttribute('aria-label','Mensajes');
    tx.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();b.click()}else if(e.key==='Escape'){const f=fila(otro);cierra();f?.focus()}});
    b.insertAdjacentHTML('afterend','<button type="button" class="ch-p"></button>');const p=w.querySelector('.ch-p'),ve=()=>{const m=mudo(otro);p.innerHTML=m?NO:CA;p.setAttribute('aria-label',m?'Quitar el silencio':'Silenciar');p.title=p.getAttribute('aria-label')};ve();
    p.onclick=()=>{const m=!mudo(otro);h.guardar('mudo-'+otro,m?'1':'');ve();h.aviso(m?'Silenciado. No te avisará de sus mensajes.':'Ya no está silenciado.');avisa()};
    pinta()}
  const pon=(t,c)=>ab.chat.messageAddNew(t,'',c.de===yo?'right':'left');
  function pinta(){const x=ab,v=de(x.otro)||{de:'',m:[]};
    const sigue=v.de===x.de&&v.m.length>=x.m.length&&x.m.every((t,i)=>t===v.m[i]),faltan=v.m.slice(x.m.length);x.de=v.de;x.m=[...v.m];
    if(sigue){if(!x.tm)faltan.forEach(t=>pon(t,x))}else{const L=[...x.w.querySelectorAll('.quikchat-message')],pone=()=>{x.tm=0;if(ab!==x)return;x.w.querySelectorAll('.quikchat-message').forEach(e=>e.remove());x.m.forEach(t=>pon(t,x))};
      // Lo anterior se desvanece y queda solo la respuesta; si en esos 200 ms llega algo más, sale todo junto al acabar.
      if(L.length&&!matchMedia('(prefers-reduced-motion:reduce)').matches){L.forEach(e=>e.classList.add('va'));clearTimeout(x.tm);x.tm=setTimeout(pone,200)}else pone()}
    const lleno=v.de===yo&&v.m.length>=TOPE;x.tx.disabled=lleno;x.b.disabled=lleno||!!x.envia;x.tx.placeholder=lleno?'Espera su respuesta':'Mensaje'}
  function ponAlDia(){const x=ab;if(!x.Kit)return;pinta();if(document.visibilityState==='visible')visto(x.otro)}
  async function envia(t){const x=ab;t=t.trim().slice(0,LARGO);if(!t||x.envia)return;const antes=de(x.otro),m0=mios.get(x.otro),s0=suyos.get(x.otro);let ya;try{ya={...turno(antes,yo,x.otro,t),t:Date.now()}}catch(e){return}
    // Se ve al momento y se guarda a la vez; si no se puede, se quita y el texto vuelve a la caja.
    x.envia=true;suyos.delete(x.otro);mios.set(x.otro,ya);x.tx.value='';x.tx.style.height='';pinta();
    try{const {fs,db}=h.nube(),r=ref(x.otro);let hay=null;
      // Con transacción: si el otro ha escrito justo antes, su mensaje no se pierde; se enseña y lo tuyo se queda en la caja.
      const n=await fs.runTransaction(db,async tr=>{const d=await tr.get(r);hay=d.exists()?d.data():null;if(hay&&!mismo(hay,antes))throw Error('cambio');const n=turno(hay,yo,x.otro,t);tr.set(r,{...n,t:fs.serverTimestamp()});return n})
        .catch(e=>{if(e.message==='cambio')(hay.de===yo?mios:suyos).set(x.otro,{...hay,t:ms(hay.t)});throw e});
      suyos.delete(x.otro);mios.set(x.otro,{...n,t:Date.now()});
    }catch(e){if(mios.get(x.otro)===ya){m0?mios.set(x.otro,m0):mios.delete(x.otro);if(s0&&!suyos.has(x.otro))suyos.set(x.otro,s0)}
      x.tx.value=x.tx.value?t+'\n'+x.tx.value:t;h.aviso(e.message==='cambio'?'Hay un mensaje nuevo. Léelo antes de enviar.':'No se ha enviado. Inténtalo otra vez.')}
    x.envia=false;if(ab===x){pinta();visto(x.otro);if(!x.tx.disabled)x.tx.focus({preventScroll:true})}avisa()}
  addEventListener('hashchange',cierra);document.addEventListener('visibilitychange',()=>{if(ab&&document.visibilityState==='visible'){visto(ab.otro);avisa()}});
  escucha();return {activa,bocadillo,abre,guarda,coloca,otros,avisa};
}
