// Desempate de la Comunidad de Madrid, con psicotécnico (25/12/2026). Las reglas, las preguntas y el tiempo los lleva el servidor (servidor/src/desempate-bcm.js);
// aquí solo se pinta. Las piezas son las del desempate del Ayuntamiento (.dsp) y las del psicotécnico de Test (.ps-f, .ps-4).
// h: {app, esc, api(ruta, datos), aviso, sigue() → ¿sigue en esta pantalla?, resultado() → promesa con el HTML de los empatados, salir()}
export function abrir(h){
  const {app,esc}=h,$=q=>app.querySelector(q);let reloj=null,fin=0,E=null;
  const hora=ms=>{const s=Math.ceil(ms/1000);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
  const caja=(v,t,id='')=>`<div class="box"><b class="cond"${id}>${v}</b><span>${t}</span></div>`;
  const para=()=>{clearInterval(reloj);reloj=null};
  const mal=(e,otra)=>{para();app.innerHTML=`<p class="empty" role="alert">${esc(e.message)}</p>${e.estado===403||e.estado===409?'':'<button type="button" class="go" id="g">Volver a intentarlo</button>'}`;const b=$('#g');if(b)b.onclick=otra};
  function portada(){
    app.innerHTML=`<div class="dsp"><h1>Desempate</h1><div class="hero cond"><b>5</b><span>minutos</span></div>
    <p class="regla">15 preguntas de psicotécnico: cubos, series y piezas en 3D.<br>Cada 3 aciertos seguidos, más puntos: ×2, ×3, ×4 y ×5.<br>Un fallo y vuelves a ×1.</p>
    <button class="go" id="g">EMPEZAR</button><p class="intento">Un solo intento. Si sales a mitad, el tiempo sigue corriendo.</p></div>`;
    $('#g').onclick=empieza}
  async function empieza(){const b=$('#g');if(b){b.disabled=true;b.textContent='CARGANDO…'}
    let x;try{x=await h.api('/empezar')}catch(e){if(h.sigue())mal(e,empieza);return}
    if(h.sigue())pon(x)}
  function pon(x){E=x;if(x.fin)return acaba();fin=Date.now()+x.queda;pinta();para();reloj=setInterval(tic,250)}
  function tic(){if(!h.sigue()||!$('.dsp'))return para();const q=Math.max(0,fin-Date.now()),s=$('#dseg');if(s)s.textContent=hora(q);if(!q)acaba()}
  function pinta(){const q=E.sig,L='ABCD';
    app.innerHTML=`<div class="dsp" data-va data-noswipe><h2 class="sr">Desempate</h2><div class="top">${caja(hora(fin-Date.now()),'quedan',' id="dseg" role="timer"')}${caja(E.pts,'puntos')}${caja('×'+Math.min(5,1+Math.floor(E.racha/3)),'racha '+E.racha)}</div>
    <div class="tbar"><i style="width:${100*E.n/E.total}%"></i></div><div class="qhead2"><p class="meta">${E.n+1} de ${E.total} · ${esc(q.t)}</p></div><p class="enun">${esc(q.q)}</p>
    ${q.intro?`<p class="ps-in">${esc(q.intro)}</p>`:''}${q.img?`<div class="ps-f">${q.img}</div>`:''}
    <div id="ops" class="${q.o.every(o=>o.length<7)?'ps-4':''}">${q.o.map((o,i)=>`<button type="button" class="op" data-o="${i}"><span class="ol" aria-hidden="true">${L[i]}</span><span class="ot">${esc(o)}</span></button>`).join('')}</div></div>`;
    scrollTo(0,0);app.querySelectorAll('#ops .op').forEach(b=>b.onclick=()=>responde(b))}
  async function responde(b){const B=[...app.querySelectorAll('#ops .op')];if(b.disabled)return;B.forEach(z=>z.disabled=true);b.classList.add('va');
    let x;try{x=await h.api('/responder',{n:E.n,o:+b.dataset.o})}
    catch(e){if(!h.sigue())return;b.classList.remove('va');if(e.estado===409)return empieza();B.forEach(z=>z.disabled=false);h.aviso(e.estado?e.message:'Sin conexión: inténtalo en un momento');return}
    if(!h.sigue())return;b.classList.remove('va');if(x.c==null)return pon(x);   // se acabó el tiempo mientras iba
    B[x.c]?.classList.add('okc');if(!x.ok)b.classList.add('koc');setTimeout(()=>{if(h.sigue())pon(x)},x.ok?250:700)}
  async function acaba(){para();const pinta=(r='')=>{app.innerHTML=`<div class="dsp"><h1>Desempate</h1><div class="fin"><div class="pts cond">${E.pts}</div><p class="note" style="margin:0 0 12px">puntos</p></div>
    <div class="top">${caja(E.aciertos,'aciertos')}${caja(E.fallos,'fallos')}${caja(E.mejor,'mejor racha')}</div><div id="dspRiv">${r}</div><button class="go" id="g">VOLVER AL INICIO</button></div>`;$('#g').onclick=h.salir};
    pinta();try{const r=await h.resultado();if(h.sigue()&&$('#dspRiv'))$('#dspRiv').innerHTML=r}catch(e){}}
  // Teclas 1 a 4, como en el del Ayuntamiento.
  const tecla=e=>{if(!h.sigue())return removeEventListener('keydown',tecla);if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||!/^[1-4]$/.test(e.key))return;const b=app.querySelector(`.dsp[data-va] .op[data-o="${e.key-1}"]:not(:disabled)`);if(b){e.preventDefault();b.click()}};
  addEventListener('keydown',tecla);
  h.empezado?empieza():portada();
}
