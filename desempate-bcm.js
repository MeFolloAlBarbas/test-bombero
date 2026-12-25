// Desempate de la Comunidad de Madrid, con psicotécnico de un vistazo (25/12/2026). Las piezas son las del desempate del Ayuntamiento (.dsp). Contesta al toque y manda lo
// marcado por detrás; los puntos buenos son los del servidor (servidor/src/desempate-bcm.js).
// h: {app, esc, api(ruta, datos), aviso, sigue() → ¿sigue en esta pantalla?, resultado() → promesa con el HTML de los empatados, salir(), empezado}
import {puntua,mult,SEGUNDOS} from './psico-facil.js?v=1';
export function abrir(h){
  const {app,esc}=h,$=q=>app.querySelector(q);let reloj=null,fin=0,J=null,va=Promise.resolve();
  const caja=(v,t,id='')=>`<div class="box"><b class="cond"${id}>${v}</b><span>${t}</span></div>`,para=()=>{clearInterval(reloj);reloj=null},quedan=()=>Math.max(0,fin-Date.now());
  const mal=(e,otra)=>{para();app.innerHTML=`<p class="empty" role="alert">${esc(e.message)}</p>${e.estado===403||e.estado===409?'':'<button type="button" class="go" id="g">Volver a intentarlo</button>'}`;const b=$('#g');if(b)b.onclick=otra};
  function portada(){
    app.innerHTML=`<div class="dsp"><h1>Desempate</h1><div class="hero cond"><b>${SEGUNDOS}</b><span>segundos</span></div>
    <p class="regla">Figuras muy sencillas: cuál sigue, cuál es distinta, cuántas hay.<br>Cada 3 aciertos seguidos, más puntos: ×2, ×3, ×4 y ×5.<br>Un fallo y vuelves a ×1.</p>
    <p class="regla tecl">Teclas <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd></p>
    <button class="go" id="g">EMPEZAR</button><p class="intento">Un solo intento. Si sales a mitad, el tiempo sigue corriendo.</p></div>`;
    $('#g').onclick=empieza}
  async function empieza(){const b=$('#g');if(b){b.disabled=true;b.textContent='CARGANDO…'}
    let x;try{x=await h.api('/empezar')}catch(e){if(h.sigue())mal(e,empieza);return}
    if(!h.sigue())return;J=x;if(x.fin)return final(x);fin=Date.now()+x.queda;pinta();para();reloj=setInterval(tic,100)}
  function tic(){if(!h.sigue()||!$('.dsp'))return para();const q=quedan(),s=$('#dseg'),b=$('#dbar');if(s)s.textContent=Math.ceil(q/1000);if(b)b.style.width=q/(SEGUNDOS*10)+'%';if(!q)acaba()}
  // Lo marcado, uno detrás de otro: cada envío lleva todo lo anterior, así que si uno se pierde lo arregla el siguiente.
  const manda=fin=>va=va.catch(()=>{}).then(()=>h.api('/va',{a:[...J.a],...(fin&&{fin:true})}));
  function pinta(){const i=J.a.length,q=J.qs[i];if(!q)return acaba();const p=puntua(J.qs,J.a),n=q.o[0][0]!=='<';
    app.innerHTML=`<div class="dsp" data-va data-noswipe><h2 class="sr">Desempate</h2><div class="top">${caja(Math.ceil(quedan()/1000),'segundos',' id="dseg"')}${caja(p.pts,'puntos')}${caja('×'+mult(p.racha),'racha '+p.racha)}</div>
    <div class="tbar"><i id="dbar" style="width:${quedan()/(SEGUNDOS*10)}%"></i></div><p class="enun pq">${esc(q.q)}</p><div class="pf-im">${q.img||''}</div>
    <div id="ops" class="pf-op">${q.o.map((o,k)=>`<button type="button" class="op" data-o="${k}" aria-label="Opción ${k+1}${n?': '+o:''}">${n?`<b>${o}</b>`:o}</button>`).join('')}</div></div>`;
    app.querySelectorAll('#ops .op').forEach(b=>b.onclick=()=>responde(b))}
  function responde(b){if(b.disabled||!quedan())return;const B=[...app.querySelectorAll('#ops .op')],q=J.qs[J.a.length],o=+b.dataset.o,ok=o===q.c;B.forEach(z=>z.disabled=true);
    B[q.c].classList.add('okc');if(!ok)b.classList.add('koc');J.a.push(o);manda().catch(()=>{});setTimeout(()=>{if(h.sigue()&&reloj&&$('.dsp'))pinta()},ok?140:450)}
  async function acaba(){if(!reloj)return;para();const p=puntua(J.qs,J.a);final(p);
    try{const x=await manda(true);if(h.sigue()&&x.pts!==p.pts)final(x);else ponGente()}catch(e){if(h.sigue()){h.aviso('Sin conexión: puede faltar lo último que has marcado');ponGente()}}}
  function final(p){app.innerHTML=`<div class="dsp"><h1>Desempate</h1><div class="fin"><div class="pts cond">${p.pts}</div><p class="note" style="margin:0 0 12px">puntos</p></div>
    <div class="top">${caja(p.aciertos,'aciertos')}${caja(p.fallos,'fallos')}${caja(p.mejor,'mejor racha')}</div><div id="dspRiv"></div><button class="go" id="g">VOLVER AL INICIO</button></div>`;$('#g').onclick=h.salir;if(!reloj&&p===J)ponGente()}
  async function ponGente(){try{const r=await h.resultado();if(h.sigue()&&$('#dspRiv'))$('#dspRiv').innerHTML=r}catch(e){}}
  // Teclas 1 a 4, como en el del Ayuntamiento.
  const tecla=e=>{if(!h.sigue())return removeEventListener('keydown',tecla);if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||!/^[1-4]$/.test(e.key))return;const b=app.querySelector(`.dsp[data-va] .op[data-o="${e.key-1}"]:not(:disabled)`);if(b){e.preventDefault();b.click()}};
  addEventListener('keydown',tecla);
  h.empezado?empieza():portada();
}
